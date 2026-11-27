import { eq } from "drizzle-orm";
import { db, ensureTables } from "../src/db";
import { vstockSnapshots } from "../src/db/schema";
import { SITE_CONFIG } from "../src/lib/constants";

async function fetchDanmakusVStock(): Promise<Record<string, unknown> | null> {
  if (!SITE_CONFIG.uid) return null;
  const endpoints = [
    `https://danmakus.com/api/vstock/stock?uid=${SITE_CONFIG.uid}`,
    `https://danmakus.com/api/vstock/list?keyword=${encodeURIComponent(SITE_CONFIG.streamerName)}`,
  ];

  for (const url of endpoints) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          Referer: SITE_CONFIG.vstockUrl || "https://danmakus.com/vstock",
        },
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) {
        console.warn(`[sync-vstock] ${url} returned HTTP ${res.status}`);
        continue;
      }
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) continue;
      const json = (await res.json()) as { data?: Record<string, unknown> };
      if (json.data) return json.data;
    } catch (err) {
      console.warn(`[sync-vstock] Failed fetching ${url}:`, err);
    }
  }
  return null;
}

async function main() {
  ensureTables();
  if (!SITE_CONFIG.features.vstock || !SITE_CONFIG.uid) {
    console.log("[sync-vstock] VStock disabled or bilibili.uid not configured. Skipping.");
    return;
  }

  console.log(`[sync-vstock] Checking Danmakus VStock for ${SITE_CONFIG.streamerName}...`);
  const remote = await fetchDanmakusVStock();
  if (!remote || typeof remote.price !== "number") {
    console.warn(
      "[sync-vstock] Remote Danmakus VStock unavailable (existing snapshot preserved)."
    );
    process.exit(1);
  }

  const nowIso = new Date().toISOString();
  const existing = db
    .select({ id: vstockSnapshots.id })
    .from(vstockSnapshots)
    .where(eq(vstockSnapshots.id, 1))
    .get();

  const payload = {
    id: 1,
    name: String(remote.name || SITE_CONFIG.streamerName),
    boardTag: String(remote.boardTag || "V版"),
    category: String(remote.category || ""),
    price: Number(remote.price),
    changePct: Number(remote.changePct ?? 0),
    changeAmount: Number(remote.changeAmount ?? 0),
    nav: Number(remote.nav ?? remote.price),
    pb: Number(remote.pb ?? 1.0),
    pbStatus: String(remote.pbStatus || "均衡"),
    limitLow: Number(remote.limitLow ?? 0),
    limitHigh: Number(remote.limitHigh ?? 0),
    dps: Number(remote.dps ?? 0),
    dividendYield: Number(remote.dividendYield ?? 0),
    trades24h: Number(remote.trades24h ?? 0),
    traders24h: Number(remote.traders24h ?? 0),
    longRatio: Number(remote.longRatio ?? 50),
    shortRatio: Number(remote.shortRatio ?? 50),
    emaActivity: Number(remote.emaActivity ?? 0),
    lives30d: Number(remote.lives30d ?? 0),
    danmaku30d: Number(remote.danmaku30d ?? 0),
    sparkline7dJson: JSON.stringify(
      Array.isArray(remote.sparkline7d) ? remote.sparkline7d : [Number(remote.price)]
    ),
    sourceUrl: SITE_CONFIG.vstockUrl,
    syncedAt: nowIso,
  };

  if (existing) {
    db.update(vstockSnapshots).set(payload).where(eq(vstockSnapshots.id, 1)).run();
  } else {
    db.insert(vstockSnapshots).values(payload).run();
  }

  console.log(`[sync-vstock] Updated VStock snapshot: price=${payload.price}`);
}

main().catch((err) => {
  console.error("[sync-vstock] Error:", err);
  process.exit(1);
});
