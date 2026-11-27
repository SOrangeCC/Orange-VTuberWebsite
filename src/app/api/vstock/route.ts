import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureTables } from "@/db";
import { vstockSnapshots } from "@/db/schema";
import { SITE_CONFIG } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET() {
  ensureTables();
  const row = db
    .select()
    .from(vstockSnapshots)
    .where(eq(vstockSnapshots.id, 1))
    .get();

  if (!row) {
    return NextResponse.json({
      empty: true,
      name: SITE_CONFIG.streamerName,
      sourceUrl: SITE_CONFIG.vstockUrl,
      syncedAt: null,
    });
  }

  let sparkline7d: number[] = [row.price];
  try {
    const parsed = JSON.parse(row.sparkline7dJson);
    if (Array.isArray(parsed) && parsed.length > 0) {
      sparkline7d = parsed.map(Number).filter((n) => Number.isFinite(n));
    }
  } catch {
    sparkline7d = [row.price];
  }

  return NextResponse.json({
    empty: false,
    id: row.id,
    name: row.name,
    boardTag: row.boardTag,
    category: row.category,
    price: row.price,
    changePct: row.changePct,
    changeAmount: row.changeAmount,
    nav: row.nav,
    pb: row.pb,
    pbStatus: row.pbStatus,
    limitLow: row.limitLow,
    limitHigh: row.limitHigh,
    dps: row.dps,
    dividendYield: row.dividendYield,
    trades24h: row.trades24h,
    traders24h: row.traders24h,
    longRatio: row.longRatio,
    shortRatio: row.shortRatio,
    emaActivity: row.emaActivity,
    lives30d: row.lives30d,
    danmaku30d: row.danmaku30d,
    sparkline7d,
    sourceUrl: row.sourceUrl,
    syncedAt: row.syncedAt,
  });
}
