import { eq } from "drizzle-orm";
import { db, ensureTables } from "../src/db";
import {
  liveStatusCache,
  songs,
  streamStatsSnapshots,
  vstockSnapshots,
} from "../src/db/schema";
import { SITE_CONFIG } from "../src/lib/constants";

const DEMO_SONGS = [
  { title: "Lemon", artist: "米津玄師", language: "日语", genre: "Pop", requestTier: "免费", remark: "热门日文" },
  { title: "晴天", artist: "周杰伦", language: "国语", genre: "Pop", requestTier: "免费", remark: "经典华语" },
  { title: "夜に駆ける", artist: "YOASOBI", language: "日语", genre: "Pop", requestTier: "免费", remark: "高能弹幕" },
  { title: "小幸运", artist: "田馥甄", language: "国语", genre: "Pop", requestTier: "免费", remark: "治愈向" },
  { title: "Fly Me to the Moon", artist: "Frank Sinatra", language: "英语", genre: "R&B", requestTier: "免费", remark: "深夜电台" },
  { title: "鸟之诗", artist: "Lia", language: "日语", genre: "ACG", requestTier: "舰长专属", remark: "经典 ACG" },
];

async function main() {
  ensureTables();
  const nowIso = new Date().toISOString();

  // 1. Live status demo
  const existingLive = db
    .select({ id: liveStatusCache.id })
    .from(liveStatusCache)
    .where(eq(liveStatusCache.id, 1))
    .get();
  if (!existingLive) {
    db.insert(liveStatusCache)
      .values({
        id: 1,
        roomId: SITE_CONFIG.roomId || "0",
        liveStatus: 0,
        title: `${SITE_CONFIG.streamerName} 的晚安电台（演示数据）`,
        coverUrl: null,
        areaName: "虚拟唱见",
        liveStartAt: null,
        onlineCount: 0,
        updatedAt: nowIso,
      })
      .run();
  }

  // 2. Demo songs
  let addedSongs = 0;
  for (const s of DEMO_SONGS) {
    const first = s.title[0]?.toUpperCase() || "#";
    const initial = /^[A-Z]$/.test(first) ? first : "#";
    try {
      db.insert(songs)
        .values({
          title: s.title,
          artist: s.artist,
          language: s.language,
          genre: s.genre,
          requestTier: s.requestTier,
          remark: s.remark,
          initial,
          hasClip: false,
          sourceHash: "demo",
          isActive: true,
          updatedAt: nowIso,
        })
        .run();
      addedSongs++;
    } catch {
      // Already exists
    }
  }

  // 3. Demo stats
  const existingStats = db
    .select({ id: streamStatsSnapshots.id })
    .from(streamStatsSnapshots)
    .where(eq(streamStatsSnapshots.rangeKey, "all"))
    .get();
  if (!existingStats) {
    db.insert(streamStatsSnapshots)
      .values({
        rangeKey: "all",
        followers: 1000,
        following: 20,
        totalSessions: 30,
        totalDanmaku: 18500,
        totalHours: 64.5,
        danmakuPerHour: 286.8,
        recentSessionsJson: JSON.stringify([
          {
            startTime: "2026-11-20 21:00",
            title: "周五歌回杂谈（演示）",
            durationHours: 2.5,
            danmaku: 820,
            interactions: 150,
          },
        ]),
        sourceUrl: SITE_CONFIG.danmakusUrl || "https://danmakus.com/",
        syncedAt: nowIso,
      })
      .run();
  }

  // 4. Demo VStock
  const existingVstock = db
    .select({ id: vstockSnapshots.id })
    .from(vstockSnapshots)
    .where(eq(vstockSnapshots.id, 1))
    .get();
  if (!existingVstock) {
    db.insert(vstockSnapshots)
      .values({
        id: 1,
        name: SITE_CONFIG.streamerName,
        boardTag: "V版",
        category: "虚拟唱见",
        price: 5.2,
        changePct: 2.36,
        changeAmount: 0.12,
        nav: 5.1,
        pb: 1.02,
        pbStatus: "均衡",
        limitLow: 4.16,
        limitHigh: 6.24,
        dps: 0.05,
        dividendYield: 0.96,
        trades24h: 12,
        traders24h: 8,
        longRatio: 62,
        shortRatio: 38,
        emaActivity: 12000,
        lives30d: 14,
        danmaku30d: 6400,
        sparkline7dJson: JSON.stringify([4.95, 5.02, 4.98, 5.05, 5.1, 5.08, 5.2]),
        sourceUrl: SITE_CONFIG.vstockUrl || "https://danmakus.com/vstock",
        syncedAt: nowIso,
      })
      .run();
  }

  console.log(`[seed-demo] Seeded demo data (new songs=${addedSongs}).`);
}

main().catch((err) => {
  console.error("[seed-demo] Error:", err);
  process.exit(1);
});
