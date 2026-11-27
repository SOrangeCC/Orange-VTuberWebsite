import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, ensureTables } from "@/db";
import { songClips, songs } from "@/db/schema";
import { verifyAdminToken } from "@/lib/auth";

interface ParsedImportRow {
  title: string;
  artist: string;
  language: string | null;
  genre: string | null;
  requestTier: string;
  remark: string | null;
  bvid: string | null;
  audioUrl: string | null;
}

function parseDelimitedText(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(cell.trim());
        cell = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.length > 0));
}

function mapHeaderKey(rawHeader: string): keyof ParsedImportRow | null {
  const h = rawHeader.trim().toLowerCase().replace(/\s+/g, "");
  if (["歌名", "曲名", "歌曲", "歌曲名", "title", "name", "song"].includes(h))
    return "title";
  if (["歌手", "原唱", "singer", "artist"].includes(h)) return "artist";
  if (["语种", "语言", "lang", "language"].includes(h)) return "language";
  if (["曲风", "风格", "流派", "genre", "style"].includes(h)) return "genre";
  if (
    ["权限", "点歌权限", "要求", "request_tier", "requesttier", "tier"].includes(h)
  )
    return "requestTier";
  if (["备注", "说明", "remark", "note", "notes"].includes(h)) return "remark";
  if (["bvid", "bv", "bv号", "歌切", "视频"].includes(h)) return "bvid";
  if (["audio_url", "audiourl", "音频", "直链"].includes(h)) return "audioUrl";
  return null;
}

function extractBvid(val: string | null): string | null {
  if (!val) return null;
  const match = val.match(/BV[0-9A-Za-z]{10}/);
  return match ? match[0] : null;
}

function parseRows(
  content: string,
  format: string
): ParsedImportRow[] {
  const trimmed = content.trim();
  if (!trimmed) return [];

  if (
    format === "json" ||
    (format === "auto" && (trimmed.startsWith("[") || trimmed.startsWith("{")))
  ) {
    const parsed = JSON.parse(trimmed) as
      | Array<Record<string, unknown>>
      | { songs?: Array<Record<string, unknown>> };
    const arr = Array.isArray(parsed) ? parsed : parsed.songs || [];
    return arr
      .map((obj) => {
        const title = String(obj.title ?? obj.name ?? obj["歌名"] ?? "").trim();
        if (!title) return null;
        return {
          title,
          artist: String(obj.artist ?? obj.singer ?? obj["歌手"] ?? "").trim(),
          language:
            (obj.language ?? obj["语种"] ?? null)
              ? String(obj.language ?? obj["语种"]).trim()
              : null,
          genre:
            (obj.genre ?? obj.style ?? obj["曲风"] ?? null)
              ? String(obj.genre ?? obj.style ?? obj["曲风"]).trim()
              : null,
          requestTier: String(
            obj.request_tier ??
              obj.requestTier ??
              obj["权限"] ??
              obj["点歌权限"] ??
              "免费"
          ).trim(),
          remark:
            (obj.remark ?? obj.note ?? obj["备注"] ?? null)
              ? String(obj.remark ?? obj.note ?? obj["备注"]).trim()
              : null,
          bvid: extractBvid(
            obj.bvid || obj["BV号"] ? String(obj.bvid ?? obj["BV号"]) : null
          ),
          audioUrl:
            obj.audio_url || obj.audioUrl
              ? String(obj.audio_url ?? obj.audioUrl).trim()
              : null,
        };
      })
      .filter((r): r is ParsedImportRow => r !== null);
  }

  const firstLine = trimmed.split(/\r?\n/)[0] || "";
  const delimiter =
    format === "tsv"
      ? "\t"
      : format === "csv"
      ? ","
      : firstLine.includes("\t")
      ? "\t"
      : ",";

  const matrix = parseDelimitedText(trimmed, delimiter);
  if (matrix.length === 0) return [];

  const firstRowKeys = matrix[0].map(mapHeaderKey);
  const hasHeader = firstRowKeys.some((k) => k === "title");
  const startRow = hasHeader ? 1 : 0;

  const results: ParsedImportRow[] = [];
  for (let r = startRow; r < matrix.length; r++) {
    const cells = matrix[r];
    if (hasHeader) {
      const record: Partial<Record<keyof ParsedImportRow, string | null>> = {};
      firstRowKeys.forEach((key, idx) => {
        if (key && cells[idx] !== undefined) {
          record[key] = cells[idx] || null;
        }
      });
      const title = (record.title || "").trim();
      if (!title) continue;
      results.push({
        title,
        artist: (record.artist || "").trim(),
        language: record.language || null,
        genre: record.genre || null,
        requestTier: record.requestTier || "免费",
        remark: record.remark || null,
        bvid: extractBvid(record.bvid || null),
        audioUrl: record.audioUrl || null,
      });
    } else {
      // Positional fallback: title, artist, language, genre, requestTier, remark
      const title = (cells[0] || "").trim();
      if (!title) continue;
      results.push({
        title,
        artist: (cells[1] || "").trim(),
        language: cells[2] || null,
        genre: cells[3] || null,
        requestTier: cells[4] || "免费",
        remark: cells[5] || null,
        bvid: extractBvid(cells[6] || null),
        audioUrl: null,
      });
    }
  }

  return results;
}

function computeInitial(title: string): string {
  const first = title.trim()[0]?.toUpperCase() || "#";
  return /^[A-Z]$/.test(first) ? first : "#";
}

function computeHash(row: ParsedImportRow): string {
  const payload = [
    row.title,
    row.artist,
    row.language || "",
    row.genre || "",
    row.requestTier,
    row.remark || "",
  ].join("|");
  return crypto.createHash("sha256").update(payload).digest("hex").slice(0, 16);
}

export async function POST(req: NextRequest) {
  const authError = verifyAdminToken(req);
  if (authError) return authError;

  ensureTables();
  const body = (await req.json()) as {
    format?: "auto" | "csv" | "tsv" | "json";
    content?: string;
    mode?: "upsert" | "replace";
  };

  if (!body.content || typeof body.content !== "string") {
    return NextResponse.json(
      { error: "content is required" },
      { status: 400 }
    );
  }

  let parsedRows: ParsedImportRow[];
  try {
    parsedRows = parseRows(body.content, body.format || "auto");
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to parse input" },
      { status: 400 }
    );
  }

  if (parsedRows.length === 0) {
    return NextResponse.json(
      { error: "未解析到有效歌曲行，请检查表头（需包含 歌名/title）或格式" },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  if (body.mode === "replace") {
    db.update(songs).set({ isActive: false, updatedAt: nowIso }).run();
  }

  let inserted = 0;
  let updated = 0;
  let clipsLinked = 0;

  for (const row of parsedRows) {
    const hash = computeHash(row);
    const initial = computeInitial(row.title);

    const existing = db
      .select()
      .from(songs)
      .where(and(eq(songs.title, row.title), eq(songs.artist, row.artist)))
      .get();

    let songId: number;
    if (!existing) {
      const created = db
        .insert(songs)
        .values({
          title: row.title,
          artist: row.artist,
          language: row.language,
          genre: row.genre,
          requestTier: row.requestTier || "免费",
          remark: row.remark,
          initial,
          hasClip: false,
          sourceHash: hash,
          isActive: true,
          updatedAt: nowIso,
        })
        .returning({ id: songs.id })
        .get();
      songId = created.id;
      inserted++;
    } else {
      songId = existing.id;
      if (existing.sourceHash !== hash || !existing.isActive) {
        db.update(songs)
          .set({
            language: row.language,
            genre: row.genre,
            requestTier: row.requestTier || "免费",
            remark: row.remark,
            initial,
            sourceHash: hash,
            isActive: true,
            updatedAt: nowIso,
          })
          .where(eq(songs.id, songId))
          .run();
        updated++;
      }
    }

    if (row.bvid || row.audioUrl) {
      const sourceType = row.audioUrl ? "audio_url" : "bilibili_bv";
      const existingClip = row.bvid
        ? db
            .select({ id: songClips.id })
            .from(songClips)
            .where(
              and(eq(songClips.songId, songId), eq(songClips.bvid, row.bvid))
            )
            .get()
        : null;

      if (!existingClip) {
        const hasPrimary = db
          .select({ id: songClips.id })
          .from(songClips)
          .where(
            and(eq(songClips.songId, songId), eq(songClips.isPrimary, true))
          )
          .get();

        db.insert(songClips)
          .values({
            songId,
            sourceType,
            title: row.title,
            audioUrl: row.audioUrl,
            bvid: row.bvid,
            page: 1,
            startSec: 0,
            isPrimary: !hasPrimary,
            status: "published",
            createdAt: nowIso,
          })
          .run();
        db.update(songs)
          .set({ hasClip: true, updatedAt: nowIso })
          .where(eq(songs.id, songId))
          .run();
        clipsLinked++;
      }
    }
  }

  return NextResponse.json({
    totalParsed: parsedRows.length,
    inserted,
    updated,
    clipsLinked,
  });
}
