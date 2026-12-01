import { NextRequest, NextResponse } from "next/server";
import { and, desc, gte, lte, eq, type SQL } from "drizzle-orm";
import { db, ensureTables } from "@/db";
import { guardEvents } from "@/db/schema";
import { verifyAdminToken } from "@/lib/auth";
import {
  getGuardCollectorStatus,
  isGuardCollectorEnabled,
  recordGuardEvent,
  startGuardCollector,
  stopGuardCollector,
  syncCurrentGuardsFromBili,
} from "@/lib/guard-collector";

export const dynamic = "force-dynamic";

function parseBoundary(raw: string | null, endOfDay: boolean): string | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`;
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function escapeCsv(val: unknown): string {
  const str = String(val ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: NextRequest) {
  const authError = verifyAdminToken(req);
  if (authError) return authError;

  const status = getGuardCollectorStatus();
  if (!status.enabled) {
    return NextResponse.json({
      enabled: false,
      collectorStatus: status,
      summary: {
        totalRecords: 0,
        uniqueUsers: 0,
        captainCount: 0,
        admiralCount: 0,
        governorCount: 0,
      },
      items: [],
    });
  }

  ensureTables();
  const { searchParams } = new URL(req.url);
  const startIso = parseBoundary(searchParams.get("start"), false);
  const endIso = parseBoundary(searchParams.get("end"), true);
  const levelParam = searchParams.get("level") || "all";
  const dedupe = searchParams.get("dedupe") === "true";
  const format = searchParams.get("format") || "json";

  const conditions: SQL[] = [];
  if (startIso) conditions.push(gte(guardEvents.happenedAt, startIso));
  if (endIso) conditions.push(lte(guardEvents.happenedAt, endIso));
  if (levelParam === "1" || levelParam === "2" || levelParam === "3") {
    conditions.push(eq(guardEvents.guardLevel, Number(levelParam)));
  }

  const rows = db
    .select()
    .from(guardEvents)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(guardEvents.happenedAt), desc(guardEvents.id))
    .all();

  const uniqueUids = new Set(rows.map((r) => r.uid));
  const summary = {
    totalRecords: rows.length,
    uniqueUsers: uniqueUids.size,
    governorCount: rows.filter((r) => r.guardLevel === 1).length,
    admiralCount: rows.filter((r) => r.guardLevel === 2).length,
    captainCount: rows.filter((r) => r.guardLevel === 3).length,
  };

  let items = rows.map((r) => ({
    id: r.id,
    uid: r.uid,
    username: r.username,
    guardLevel: r.guardLevel,
    guardName: r.guardName,
    num: r.num,
    price: r.price,
    source: r.source,
    happenedAt: r.happenedAt,
  }));

  if (dedupe) {
    const grouped = new Map<string, (typeof items)[number]>();
    for (const row of items) {
      const key = `${row.uid}:${row.guardLevel}`;
      const existing = grouped.get(key);
      if (!existing) {
        grouped.set(key, { ...row });
      } else {
        existing.num += row.num;
        existing.price += row.price;
      }
    }
    items = Array.from(grouped.values());
  }

  if (format === "csv") {
    const header = ["UID", "昵称", "舰种", "数量(月)", "来源", "时间"];
    const lines = [
      header.map(escapeCsv).join(","),
      ...items.map((item) =>
        [
          item.uid,
          item.username,
          item.guardName,
          item.num,
          item.source,
          item.happenedAt,
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];
    const csvContent = "\uFEFF" + lines.join("\r\n");
    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="guards-${new Date()
          .toISOString()
          .slice(0, 10)}.csv"`,
      },
    });
  }

  return NextResponse.json({
    enabled: true,
    collectorStatus: status,
    summary,
    items,
  });
}

export async function POST(req: NextRequest) {
  const authError = verifyAdminToken(req);
  if (authError) return authError;

  if (!isGuardCollectorEnabled()) {
    return NextResponse.json(
      {
        error: "大航海收集功能未开启",
        message: "请在 .env 中设置 ENABLE_GUARD_COLLECTOR=true 后重启服务。",
      },
      { status: 403 }
    );
  }

  const body = (await req.json()) as {
    action?: "sync_toplist" | "start_collector" | "stop_collector" | "import";
    records?: Array<{
      uid?: string | number;
      username?: string;
      guardLevel?: number;
      num?: number;
      price?: number;
      happenedAt?: string;
    }>;
  };

  if (body.action === "sync_toplist") {
    const result = await syncCurrentGuardsFromBili();
    return NextResponse.json({ ok: true, result });
  }

  if (body.action === "start_collector") {
    const collectorStatus = await startGuardCollector();
    return NextResponse.json({ ok: true, collectorStatus });
  }

  if (body.action === "stop_collector") {
    const collectorStatus = stopGuardCollector();
    return NextResponse.json({ ok: true, collectorStatus });
  }

  if (body.action === "import" && Array.isArray(body.records)) {
    let inserted = 0;
    for (const rec of body.records) {
      if (!rec.uid) continue;
      const uid = String(rec.uid);
      const level = Number(rec.guardLevel) || 3;
      const happenedAt = rec.happenedAt || new Date().toISOString();
      const added = recordGuardEvent({
        uid,
        username: rec.username || `UID:${uid}`,
        guardLevel: level,
        num: Number(rec.num) || 1,
        price: Number(rec.price) || 0,
        source: "manual",
        eventKey: `manual:${uid}:${level}:${happenedAt}`,
        happenedAt,
      });
      if (added) inserted += 1;
    }
    return NextResponse.json({ ok: true, inserted });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
