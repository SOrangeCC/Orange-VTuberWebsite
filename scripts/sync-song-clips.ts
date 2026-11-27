import { and, eq } from "drizzle-orm";
import { db, ensureTables } from "../src/db";
import { songClips, songs } from "../src/db/schema";
import { fetchWithRetry } from "../src/lib/bilibili";
import { SITE_CONFIG } from "../src/lib/constants";

interface SeasonArchive {
  bvid: string;
  title: string;
  pubdate: number;
}

function cleanDisplayTitle(raw: string): string {
  return raw
    .replace(/^[【\[][^】\]]+[】\]]\s*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTitle(raw: string): string {
  return cleanDisplayTitle(raw).toLowerCase();
}

function stripParens(raw: string): string {
  return raw
    .replace(/[（(][^）)]*[）)]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function computeInitial(title: string): string {
  const first = title.trim()[0]?.toUpperCase() || "#";
  return /^[A-Z]$/.test(first) ? first : "#";
}

function findMatchingSong(
  videoTitle: string,
  allSongs: Array<{ id: number; title: string }>
) {
  const cleanVideo = normalizeTitle(videoTitle);
  const cleanVideoNoParens = stripParens(cleanVideo);

  for (const s of allSongs) {
    if (normalizeTitle(s.title) === cleanVideo) return s;
  }
  for (const s of allSongs) {
    if (stripParens(normalizeTitle(s.title)) === cleanVideoNoParens) return s;
  }
  if (cleanVideoNoParens.length < 2) return null;

  const candidates = allSongs
    .filter((s) => {
      const st = stripParens(normalizeTitle(s.title));
      return (
        st.length >= 2 &&
        (cleanVideoNoParens.includes(st) || st.includes(cleanVideoNoParens))
      );
    })
    .sort((a, b) => b.title.length - a.title.length);

  return candidates[0] ?? null;
}

async function fetchSeasonArchives(
  mid: string,
  seasonId: string
): Promise<SeasonArchive[]> {
  const all: SeasonArchive[] = [];
  let pageNum = 1;
  const pageSize = 100;

  while (true) {
    const url = `https://api.bilibili.com/x/polymer/web-space/seasons_archives_list?mid=${encodeURIComponent(
      mid
    )}&season_id=${encodeURIComponent(
      seasonId
    )}&sort_reverse=false&page_num=${pageNum}&page_size=${pageSize}`;
    const res = await fetchWithRetry(url, {
      headers: {
        Origin: "https://space.bilibili.com",
        Referer: `https://space.bilibili.com/${mid}/lists/${seasonId}?type=season`,
      },
    });
    if (!res.ok) {
      throw new Error(`Season API returned HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      code: number;
      message?: string;
      data?: {
        archives?: SeasonArchive[];
        page?: { total?: number };
      };
    };
    if (json.code !== 0) {
      throw new Error(`Season API error: ${json.code} ${json.message || ""}`);
    }

    const batch = json.data?.archives || [];
    all.push(...batch);
    const total = json.data?.page?.total ?? batch.length;
    if (all.length >= total || batch.length === 0) break;
    pageNum++;
  }

  return all;
}

async function main() {
  ensureTables();
  const seasons = SITE_CONFIG.clipsSeasons;
  if (!seasons || seasons.length === 0) {
    console.log(
      "[sync-song-clips] No clipsSeasons configured in site.config.ts. Skipping."
    );
    return;
  }

  const allSongs = db
    .select({ id: songs.id, title: songs.title })
    .from(songs)
    .where(eq(songs.isActive, true))
    .all();

  const nowIso = new Date().toISOString();
  let totalVideos = 0;
  let linked = 0;

  for (const season of seasons) {
    console.log(
      `[sync-song-clips] Fetching Bilibili season ${season.seasonId} (mid=${season.mid})...`
    );
    const archives = await fetchSeasonArchives(season.mid, season.seasonId);
    totalVideos += archives.length;

    for (const arc of archives) {
      let matched = findMatchingSong(arc.title, allSongs);
      if (!matched) {
        const fallbackTitle = cleanDisplayTitle(arc.title) || arc.title;
        const insertedSong = db
          .insert(songs)
          .values({
            title: fallbackTitle,
            artist: "",
            language: null,
            genre: null,
            requestTier: "免费",
            remark: "来自 B 站歌切合集",
            initial: computeInitial(fallbackTitle),
            hasClip: true,
            sourceHash: null,
            isActive: true,
            updatedAt: nowIso,
          })
          .returning({ id: songs.id, title: songs.title })
          .get();
        matched = insertedSong;
        allSongs.push(insertedSong);
      }

      const sungAt = arc.pubdate
        ? new Date(arc.pubdate * 1000).toISOString().slice(0, 10)
        : null;

      const existing = db
        .select()
        .from(songClips)
        .where(
          and(eq(songClips.songId, matched.id), eq(songClips.bvid, arc.bvid))
        )
        .get();

      if (!existing) {
        const hasPrimary = db
          .select({ id: songClips.id })
          .from(songClips)
          .where(
            and(eq(songClips.songId, matched.id), eq(songClips.isPrimary, true))
          )
          .get();

        db.insert(songClips)
          .values({
            songId: matched.id,
            sourceType: "bilibili_bv",
            title: arc.title,
            audioUrl: null,
            bvid: arc.bvid,
            page: 1,
            startSec: 0,
            sungAt,
            isPrimary: !hasPrimary,
            status: "published",
            createdAt: nowIso,
          })
          .run();
      }

      db.update(songs)
        .set({ hasClip: true, updatedAt: nowIso })
        .where(eq(songs.id, matched.id))
        .run();

      linked++;
    }
  }

  console.log(
    `[sync-song-clips] Done. Total=${totalVideos}, linked=${linked}.`
  );
}

main().catch((err) => {
  console.error("[sync-song-clips] Error:", err);
  process.exit(1);
});
