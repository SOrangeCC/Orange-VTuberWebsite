import zlib from "node:zlib";
import { db, ensureTables } from "@/db";
import { guardEvents } from "@/db/schema";
import { SITE_CONFIG } from "./constants";
import { fetchWithRetry } from "./bilibili";

export const GUARD_LEVEL_MAP: Record<number, string> = {
  1: "总督",
  2: "提督",
  3: "舰长",
};

export function isGuardCollectorEnabled(): boolean {
  return process.env.ENABLE_GUARD_COLLECTOR?.trim().toLowerCase() === "true";
}

export interface GuardEventInput {
  uid: string;
  username: string;
  guardLevel: number;
  guardName?: string;
  num?: number;
  price?: number;
  source?: "ws" | "toplist" | "manual";
  eventKey: string;
  happenedAt: string;
}

export function recordGuardEvent(input: GuardEventInput): boolean {
  ensureTables();
  const level = Number(input.guardLevel) || 3;
  const guardName = input.guardName || GUARD_LEVEL_MAP[level] || "舰长";
  const nowIso = new Date().toISOString();

  const res = db
    .insert(guardEvents)
    .values({
      uid: String(input.uid),
      username: input.username || `UID:${input.uid}`,
      guardLevel: level,
      guardName,
      num: Math.max(1, Number(input.num) || 1),
      price: Math.max(0, Number(input.price) || 0),
      source: input.source || "ws",
      eventKey: input.eventKey,
      happenedAt: input.happenedAt || nowIso,
      createdAt: nowIso,
    })
    .onConflictDoNothing({ target: guardEvents.eventKey })
    .run();

  return res.changes > 0;
}

interface TopListMember {
  uid?: number | string;
  username?: string;
  guard_level?: number;
}

interface TopListResponse {
  code?: number;
  message?: string;
  data?: {
    info?: { num?: number; page?: number; now?: number };
    top3?: TopListMember[];
    list?: TopListMember[];
  };
}

/**
 * Fetch current active guards (舰长/提督/总督) via Bilibili public topListNew API.
 * Uses a monthly bucket key so repeated syncs within the same month are idempotent.
 */
export async function syncCurrentGuardsFromBili(
  roomId = SITE_CONFIG.roomId,
  ruid = SITE_CONFIG.uid
): Promise<{ fetched: number; inserted: number; totalActive: number }> {
  ensureTables();
  const now = new Date();
  const monthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const nowIso = now.toISOString();

  let page = 1;
  let totalPages = 1;
  let totalActive = 0;
  let fetched = 0;
  let inserted = 0;
  const seen = new Set<string>();

  while (page <= totalPages && page <= 50) {
    const url = `https://api.live.bilibili.com/xlive/app-room/v2/guardTab/topListNew?roomid=${encodeURIComponent(
      roomId
    )}&page=${page}&ruid=${encodeURIComponent(ruid)}&page_size=30`;
    const res = await fetchWithRetry(url);
    if (!res.ok) {
      throw new Error(`guardTab HTTP ${res.status}`);
    }
    const json = (await res.json()) as TopListResponse;
    if (json.code !== 0 || !json.data) {
      throw new Error(`guardTab code ${json.code}: ${json.message || "error"}`);
    }

    totalPages = Math.max(1, json.data.info?.page ?? 1);
    totalActive = json.data.info?.num ?? totalActive;

    const batch: TopListMember[] = [
      ...(page === 1 ? json.data.top3 || [] : []),
      ...(json.data.list || []),
    ];

    for (const member of batch) {
      if (!member.uid) continue;
      const uid = String(member.uid);
      const level = Number(member.guard_level) || 3;
      const dedupeKey = `${uid}:${level}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      fetched += 1;

      const added = recordGuardEvent({
        uid,
        username: member.username || `UID:${uid}`,
        guardLevel: level,
        num: 1,
        price: 0,
        source: "toplist",
        eventKey: `toplist:${uid}:${level}:${monthKey}`,
        happenedAt: nowIso,
      });
      if (added) inserted += 1;
    }

    page += 1;
  }

  return { fetched, inserted, totalActive };
}

// --- Real-time Bilibili Live Danmaku WebSocket Collector ---

function packBiliPacket(op: number, body: Buffer): Buffer {
  const header = Buffer.alloc(16);
  header.writeUInt32BE(16 + body.length, 0);
  header.writeUInt16BE(16, 4);
  header.writeUInt16BE(1, 6);
  header.writeUInt32BE(op, 8);
  header.writeUInt32BE(1, 12);
  return Buffer.concat([header, body]);
}

function parseJsonPackets(buf: Buffer): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [];
  let offset = 0;

  while (offset + 16 <= buf.length) {
    const packetLen = buf.readUInt32BE(offset);
    const headerLen = buf.readUInt16BE(offset + 4);
    const protover = buf.readUInt16BE(offset + 6);
    const op = buf.readUInt32BE(offset + 8);
    if (packetLen < 16 || offset + packetLen > buf.length) break;

    const body = buf.subarray(offset + headerLen, offset + packetLen);
    if (op === 5) {
      if (protover === 0 || protover === 1) {
        try {
          out.push(JSON.parse(body.toString("utf-8")) as Record<string, unknown>);
        } catch {
          // Ignore malformed JSON frame
        }
      } else if (protover === 2) {
        try {
          out.push(...parseJsonPackets(zlib.inflateSync(body)));
        } catch {
          // Ignore inflate errors
        }
      } else if (protover === 3) {
        try {
          out.push(...parseJsonPackets(zlib.brotliDecompressSync(body)));
        } catch {
          // Ignore brotli errors
        }
      }
    }
    offset += packetLen;
  }

  return out;
}

function handleDanmakuMessage(msg: Record<string, unknown>): boolean {
  const cmd = String(msg.cmd || "");
  const data = (msg.data || {}) as Record<string, unknown>;

  if (cmd === "GUARD_BUY") {
    const uid = String(data.uid || "");
    if (!uid) return false;
    const level = Number(data.guard_level) || 3;
    const tsSec = Number(data.start_time) || Math.floor(Date.now() / 1000);
    const bucket = Math.floor(tsSec / 10);
    return recordGuardEvent({
      uid,
      username: String(data.username || `UID:${uid}`),
      guardLevel: level,
      guardName: String(data.gift_name || GUARD_LEVEL_MAP[level] || "舰长"),
      num: Number(data.num) || 1,
      price: Number(data.price) || 0,
      source: "ws",
      eventKey: `ws:${uid}:${level}:${bucket}`,
      happenedAt: new Date(tsSec * 1000).toISOString(),
    });
  }

  if (cmd === "USER_TOAST_MSG") {
    const uid = String(data.uid || "");
    if (!uid) return false;
    const level = Number(data.guard_level) || 3;
    const tsSec = Number(data.start_time) || Math.floor(Date.now() / 1000);
    const bucket = Math.floor(tsSec / 10);
    return recordGuardEvent({
      uid,
      username: String(data.username || `UID:${uid}`),
      guardLevel: level,
      guardName: String(data.role_name || GUARD_LEVEL_MAP[level] || "舰长"),
      num: Number(data.num) || 1,
      price: Number(data.price) || 0,
      source: "ws",
      eventKey: `ws:${uid}:${level}:${bucket}`,
      happenedAt: new Date(tsSec * 1000).toISOString(),
    });
  }

  return false;
}

interface CollectorState {
  running: boolean;
  connected: boolean;
  roomId: string;
  startedAt: string | null;
  lastEventAt: string | null;
  lastError: string | null;
  eventsRecorded: number;
  ws: WebSocket | null;
  heartbeatTimer: ReturnType<typeof setInterval> | null;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
}

const globalForCollector = globalThis as unknown as {
  __guardCollector?: CollectorState;
};

function getState(): CollectorState {
  if (!globalForCollector.__guardCollector) {
    globalForCollector.__guardCollector = {
      running: false,
      connected: false,
      roomId: SITE_CONFIG.roomId,
      startedAt: null,
      lastEventAt: null,
      lastError: null,
      eventsRecorded: 0,
      ws: null,
      heartbeatTimer: null,
      reconnectTimer: null,
    };
  }
  return globalForCollector.__guardCollector;
}

export function getGuardCollectorStatus() {
  const s = getState();
  return {
    enabled: isGuardCollectorEnabled(),
    running: s.running,
    connected: s.connected,
    roomId: s.roomId,
    startedAt: s.startedAt,
    lastEventAt: s.lastEventAt,
    lastError: s.lastError,
    eventsRecorded: s.eventsRecorded,
  };
}

async function resolveDanmuEndpoint(roomId: string): Promise<{
  wsUrl: string;
  token: string;
}> {
  try {
    const res = await fetchWithRetry(
      `https://api.live.bilibili.com/xlive/web-room/v1/index/getDanmuInfo?id=${encodeURIComponent(
        roomId
      )}&type=0`
    );
    if (res.ok) {
      const json = (await res.json()) as {
        code?: number;
        data?: {
          token?: string;
          host_list?: Array<{ host: string; wss_port: number }>;
        };
      };
      const host = json.data?.host_list?.[0];
      if (json.code === 0 && host?.host) {
        return {
          wsUrl: `wss://${host.host}:${host.wss_port || 443}/sub`,
          token: json.data?.token || "",
        };
      }
    }
  } catch {
    // Fall back to default broadcastlv host
  }
  return {
    wsUrl: "wss://broadcastlv.chat.bilibili.com/sub",
    token: "",
  };
}

async function connectOnce(roomId: string) {
  const state = getState();
  if (!state.running) return;

  if (typeof WebSocket === "undefined") {
    state.lastError = "Current Node runtime does not expose global WebSocket (requires Node 22+)";
    state.running = false;
    return;
  }

  try {
    const { wsUrl, token } = await resolveDanmuEndpoint(roomId);
    if (!state.running) return;

    const ws = new WebSocket(wsUrl);
    ws.binaryType = "arraybuffer";
    state.ws = ws;

    ws.onopen = () => {
      state.connected = true;
      state.lastError = null;
      const authPayload = Buffer.from(
        JSON.stringify({
          uid: 0,
          roomid: Number(roomId),
          protover: 3,
          platform: "web",
          type: 2,
          key: token,
        }),
        "utf-8"
      );
      ws.send(packBiliPacket(7, authPayload));

      if (state.heartbeatTimer) clearInterval(state.heartbeatTimer);
      state.heartbeatTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(packBiliPacket(2, Buffer.from("[object Object]", "utf-8")));
        }
      }, 30_000);
    };

    ws.onmessage = (event) => {
      try {
        const raw =
          event.data instanceof ArrayBuffer
            ? Buffer.from(event.data)
            : Buffer.isBuffer(event.data)
              ? event.data
              : null;
        if (!raw) return;
        const packets = parseJsonPackets(raw);
        for (const pkt of packets) {
          if (handleDanmakuMessage(pkt)) {
            state.eventsRecorded += 1;
            state.lastEventAt = new Date().toISOString();
          }
        }
      } catch (err) {
        state.lastError = err instanceof Error ? err.message : String(err);
      }
    };

    ws.onerror = () => {
      state.lastError = "WebSocket connection error";
    };

    ws.onclose = () => {
      state.connected = false;
      if (state.heartbeatTimer) {
        clearInterval(state.heartbeatTimer);
        state.heartbeatTimer = null;
      }
      state.ws = null;
      if (state.running) {
        state.reconnectTimer = setTimeout(() => {
          void connectOnce(roomId);
        }, 5000);
      }
    };
  } catch (err) {
    state.connected = false;
    state.lastError = err instanceof Error ? err.message : String(err);
    if (state.running) {
      state.reconnectTimer = setTimeout(() => {
        void connectOnce(roomId);
      }, 5000);
    }
  }
}

export async function startGuardCollector(roomId = SITE_CONFIG.roomId) {
  if (!isGuardCollectorEnabled()) {
    throw new Error("ENABLE_GUARD_COLLECTOR is not enabled");
  }
  const state = getState();
  if (state.running) return getGuardCollectorStatus();

  state.running = true;
  state.roomId = roomId;
  state.startedAt = new Date().toISOString();
  state.lastError = null;
  await connectOnce(roomId);
  return getGuardCollectorStatus();
}

export function stopGuardCollector() {
  const state = getState();
  state.running = false;
  state.connected = false;
  if (state.reconnectTimer) {
    clearTimeout(state.reconnectTimer);
    state.reconnectTimer = null;
  }
  if (state.heartbeatTimer) {
    clearInterval(state.heartbeatTimer);
    state.heartbeatTimer = null;
  }
  if (state.ws) {
    try {
      state.ws.close();
    } catch {
      // Ignore close error
    }
    state.ws = null;
  }
  return getGuardCollectorStatus();
}
