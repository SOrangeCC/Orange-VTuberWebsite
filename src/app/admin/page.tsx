"use client";

import { useEffect, useState } from "react";
import {
  Upload,
  KeyRound,
  Sparkles,
  Save,
  CheckCircle2,
  Music,
  Calendar,
  BarChart3,
  Film,
  Crown,
  Download,
  Copy,
  RefreshCw,
  Play,
  Square,
} from "lucide-react";

type AdminTab = "schedule" | "songs" | "creations" | "snapshots" | "guards";

interface GuardItem {
  id: number;
  uid: string;
  username: string;
  guardLevel: number;
  guardName: string;
  num: number;
  price: number;
  source: string;
  happenedAt: string;
}

interface GuardResponse {
  enabled: boolean;
  collectorStatus?: {
    running: boolean;
    connected: boolean;
    roomId: string;
    lastEventAt: string | null;
    lastError: string | null;
    eventsRecorded: number;
  };
  summary?: {
    totalRecords: number;
    uniqueUsers: number;
    governorCount: number;
    admiralCount: number;
    captainCount: number;
  };
  items?: GuardItem[];
}

interface ScheduleRow {
  id: number;
  weekLabel: string | null;
  caption: string | null;
  imageUrl: string;
  parsedJson: string | null;
  publishedAt: string;
}

export default function AdminPage() {
  const [tab, setTab] = useState<AdminTab>("schedule");
  const [token, setToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Schedule state
  const [file, setFile] = useState<File | null>(null);
  const [weekLabel, setWeekLabel] = useState("");
  const [caption, setCaption] = useState("");
  const [latest, setLatest] = useState<ScheduleRow | null>(null);
  const [parsedText, setParsedText] = useState("");

  // Songs import & clip bind state
  const [songImportText, setSongImportText] = useState("");
  const [songImportMode, setSongImportMode] = useState<"upsert" | "replace">("upsert");
  const [clipSongId, setClipSongId] = useState("");
  const [clipType, setClipType] = useState<"bilibili_bv" | "audio_url">("bilibili_bv");
  const [clipValue, setClipValue] = useState("");
  const [clipTitle, setClipTitle] = useState("");

  // Creations state
  const [creationType, setCreationType] = useState<"art" | "clip">("clip");
  const [creationTitle, setCreationTitle] = useState("");
  const [creationAuthor, setCreationAuthor] = useState("");
  const [creationSourceUrl, setCreationSourceUrl] = useState("");
  const [creationThumbUrl, setCreationThumbUrl] = useState("");

  // Snapshots state
  const [snapshotTarget, setSnapshotTarget] = useState<"stats" | "vstock">("stats");
  const [snapshotJson, setSnapshotJson] = useState("");

  // Guards state
  const [guardStart, setGuardStart] = useState("");
  const [guardEnd, setGuardEnd] = useState("");
  const [guardLevel, setGuardLevel] = useState<"all" | "1" | "2" | "3">("all");
  const [guardDedupe, setGuardDedupe] = useState(true);
  const [guardData, setGuardData] = useState<GuardResponse | null>(null);
  const [guardLoading, setGuardLoading] = useState(false);

  useEffect(() => {
    const saved = sessionStorage.getItem("orange_admin_token");
    if (saved) setToken(saved);
    loadLatestSchedule();
  }, []);

  const loadLatestSchedule = async () => {
    try {
      const res = await fetch("/api/schedule/latest", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { latest: ScheduleRow | null };
      setLatest(data.latest);
      if (data.latest?.parsedJson) {
        try {
          setParsedText(
            JSON.stringify(JSON.parse(data.latest.parsedJson), null, 2)
          );
        } catch {
          setParsedText(data.latest.parsedJson);
        }
      } else {
        setParsedText("");
      }
    } catch {
      // Ignore
    }
  };

  const handleTokenChange = (val: string) => {
    setToken(val);
    sessionStorage.setItem("orange_admin_token", val);
  };

  const requireToken = () => {
    if (!token.trim()) {
      setError("请先填写 ADMIN_TOKEN");
      return false;
    }
    return true;
  };

  const handleScheduleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!requireToken()) return;
    if (!file) {
      setError("请选择周表图片文件");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      if (weekLabel.trim()) fd.append("week_label", weekLabel.trim());
      if (caption.trim()) fd.append("caption", caption.trim());

      const res = await fetch("/api/admin/schedule", {
        method: "POST",
        headers: { Authorization: `Bearer ${token.trim()}` },
        body: fd,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || `上传失败 (${res.status})`);
        return;
      }
      setMessage("周表上传成功！");
      setFile(null);
      setWeekLabel("");
      setCaption("");
      await loadLatestSchedule();
    } catch (err) {
      setError(err instanceof Error ? err.message : "上传失败");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReparse = async () => {
    if (!latest || !requireToken()) return;
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/schedule", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token.trim()}`,
        },
        body: JSON.stringify({ id: latest.id, reparse: true }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "重新解析失败");
        return;
      }
      setMessage("已重新调用 Gemini Vision 解析周表！");
      await loadLatestSchedule();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveScheduleJson = async () => {
    if (!latest || !requireToken()) return;
    setError(null);
    setMessage(null);
    let parsedObj: unknown;
    try {
      parsedObj = JSON.parse(parsedText);
    } catch {
      setError("JSON 格式无效，请检查后再保存");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/schedule", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token.trim()}`,
        },
        body: JSON.stringify({ id: latest.id, parsed_json: parsedObj }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "保存失败");
        return;
      }
      setMessage("解析 JSON 已保存！");
      await loadLatestSchedule();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSongFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const text = await f.text();
    setSongImportText(text);
  };

  const handleImportSongs = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!requireToken()) return;
    if (!songImportText.trim()) {
      setError("请粘贴歌单表格内容或上传 CSV/JSON 文件");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/songs/import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token.trim()}`,
        },
        body: JSON.stringify({
          format: "auto",
          mode: songImportMode,
          content: songImportText,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        totalParsed?: number;
        inserted?: number;
        updated?: number;
        clipsLinked?: number;
      };
      if (!res.ok) {
        setError(data.error || "导入失败");
        return;
      }
      setMessage(
        `歌单导入成功：解析 ${data.totalParsed} 首（新增 ${data.inserted}，更新 ${data.updated}，绑定歌切 ${data.clipsLinked}）`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBindClip = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!requireToken()) return;
    const id = Number(clipSongId);
    if (!Number.isInteger(id) || id <= 0 || !clipValue.trim()) {
      setError("请填写有效的歌曲 ID 与 BV 号 / 音频链接");
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        clipType === "bilibili_bv"
          ? {
              source_type: "bilibili_bv",
              bvid: clipValue.trim(),
              title: clipTitle.trim() || undefined,
              is_primary: true,
            }
          : {
              source_type: "audio_url",
              audio_url: clipValue.trim(),
              title: clipTitle.trim() || undefined,
              is_primary: true,
            };

      const res = await fetch(`/api/admin/songs/${id}/clips`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token.trim()}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "绑定失败");
        return;
      }
      setMessage(`已为歌曲 #${id} 绑定歌切！`);
      setClipValue("");
      setClipTitle("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddCreation = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!requireToken()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/creations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token.trim()}`,
        },
        body: JSON.stringify({
          type: creationType,
          title: creationTitle.trim(),
          author_name: creationAuthor.trim(),
          source_url: creationSourceUrl.trim(),
          thumb_url: creationThumbUrl.trim(),
          status: "approved",
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "录入失败");
        return;
      }
      setMessage("二创条目已录入并设为展示状态！");
      setCreationTitle("");
      setCreationAuthor("");
      setCreationSourceUrl("");
      setCreationThumbUrl("");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePushSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!requireToken()) return;
    let payload: unknown;
    try {
      payload = JSON.parse(snapshotJson);
    } catch {
      setError("JSON 格式无效");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        snapshotTarget === "stats" ? "/api/admin/stats" : "/api/admin/vstock";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token.trim()}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "推送失败");
        return;
      }
      setMessage(`已更新 ${snapshotTarget === "stats" ? "直播数据" : "V股行情"} 快照！`);
    } finally {
      setSubmitting(false);
    }
  };

  const buildGuardQuery = (format: "json" | "csv" = "json") => {
    const params = new URLSearchParams();
    if (guardStart) params.set("start", guardStart);
    if (guardEnd) params.set("end", guardEnd);
    params.set("level", guardLevel);
    params.set("dedupe", String(guardDedupe));
    params.set("format", format);
    return params.toString();
  };

  const loadGuards = async () => {
    setError(null);
    if (!requireToken()) return;
    setGuardLoading(true);
    try {
      const res = await fetch(`/api/admin/guards?${buildGuardQuery("json")}`, {
        headers: { Authorization: `Bearer ${token.trim()}` },
        cache: "no-store",
      });
      const data = (await res.json()) as GuardResponse & { error?: string };
      if (!res.ok) {
        setError(data.error || "查询大航海失败");
        return;
      }
      setGuardData(data);
    } finally {
      setGuardLoading(false);
    }
  };

  const handleGuardAction = async (
    action: "sync_toplist" | "start_collector" | "stop_collector"
  ) => {
    setError(null);
    setMessage(null);
    if (!requireToken()) return;
    setGuardLoading(true);
    try {
      const res = await fetch("/api/admin/guards", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token.trim()}`,
        },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        result?: { fetched: number; inserted: number; totalActive: number };
      };
      if (!res.ok) {
        setError(data.message || data.error || "操作失败");
        return;
      }
      if (action === "sync_toplist" && data.result) {
        setMessage(
          `同步当前在舰完成：共 ${data.result.totalActive} 人在舰，本次新增 ${data.result.inserted} 条记录`
        );
      } else if (action === "start_collector") {
        setMessage("已启动实时大航海弹幕 WebSocket 监听");
      } else if (action === "stop_collector") {
        setMessage("已停止实时大航海监听");
      }
      await loadGuards();
    } finally {
      setGuardLoading(false);
    }
  };

  const handleExportGuardsCsv = async () => {
    setError(null);
    if (!requireToken()) return;
    const res = await fetch(`/api/admin/guards?${buildGuardQuery("csv")}`, {
      headers: { Authorization: `Bearer ${token.trim()}` },
    });
    if (!res.ok) {
      setError("导出 CSV 失败");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `guards-${guardStart || "all"}-${guardEnd || "now"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyGuardNames = async () => {
    const items = guardData?.items || [];
    if (items.length === 0) return;
    const text = items
      .map((item) => `${item.username} (${item.uid}) - ${item.guardName} x${item.num}`)
      .join("\n");
    await navigator.clipboard.writeText(text);
    setMessage(`已复制 ${items.length} 条大航海名单到剪贴板`);
  };

  const applyDatePreset = (preset: "7d" | "month" | "30d" | "all") => {
    const now = new Date();
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    if (preset === "all") {
      setGuardStart("");
      setGuardEnd("");
      return;
    }
    setGuardEnd(fmt(now));
    if (preset === "month") {
      setGuardStart(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`);
    } else if (preset === "7d") {
      setGuardStart(fmt(new Date(now.getTime() - 6 * 86400_000)));
    } else {
      setGuardStart(fmt(new Date(now.getTime() - 29 * 86400_000)));
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: typeof Calendar }> = [
    { id: "schedule", label: "周表管理", icon: Calendar },
    { id: "songs", label: "歌单导入 & 歌切", icon: Music },
    { id: "creations", label: "二创录入", icon: Film },
    { id: "snapshots", label: "数据 / V股快照", icon: BarChart3 },
    { id: "guards", label: "大航海名单", icon: Crown },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-3xl border border-frost bg-surface p-6 shadow-sm">
        <h1 className="text-xl font-bold text-ink">后台管理控制台</h1>
        <p className="mt-1 text-xs text-secondary">
          支持周表上传解析、Excel/CSV 歌单导入、歌切绑定、二创录入与数据快照推送
        </p>

        <div className="mt-4">
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink">
            <KeyRound className="h-3.5 w-3.5 text-primary" />
            <span>ADMIN_TOKEN（仅保存在当前浏览器会话）</span>
          </label>
          <input
            type="password"
            value={token}
            onChange={(e) => handleTokenChange(e.target.value)}
            placeholder="输入服务器 .env 中的 ADMIN_TOKEN"
            className="w-full rounded-xl border border-frost bg-paper px-3.5 py-2 text-sm text-ink focus:border-highlight focus:outline-none"
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-frost pt-4">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setError(null);
                setMessage(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === id
                  ? "bg-ribbon text-primary shadow-sm"
                  : "border border-frost bg-paper text-secondary hover:text-ink"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {tab === "schedule" && (
        <>
          <form
            onSubmit={handleScheduleUpload}
            className="space-y-4 rounded-3xl border border-frost bg-surface p-6 shadow-sm"
          >
            <h2 className="text-base font-bold text-ink">上传新周表（覆盖本周）</h2>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-secondary">
                周表图片（PNG / JPG / WebP）
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-secondary file:mr-3 file:rounded-full file:border-0 file:bg-ribbon file:px-4 file:py-2 file:text-xs file:font-semibold file:text-primary hover:file:opacity-90"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">
                  周标签（可选，如 2026-W48）
                </label>
                <input
                  type="text"
                  value={weekLabel}
                  onChange={(e) => setWeekLabel(e.target.value)}
                  placeholder="2026-W48"
                  className="w-full rounded-xl border border-frost bg-paper px-3 py-2 text-sm text-ink focus:border-highlight focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">
                  动态摘要（可选）
                </label>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="本周直播安排~"
                  className="w-full rounded-xl border border-frost bg-paper px-3 py-2 text-sm text-ink focus:border-highlight focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              <span>{submitting ? "上传解析中..." : "上传并设为本周周表"}</span>
            </button>
          </form>

          {latest && (
            <div className="space-y-4 rounded-3xl border border-frost bg-surface p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-ink">
                    当前生效周表解析结果 (#{latest.id})
                  </h2>
                  <p className="text-xs text-secondary">
                    {latest.weekLabel || "未命名"} ·{" "}
                    {new Date(latest.publishedAt).toLocaleString("zh-CN")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleReparse}
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-full border border-frost bg-paper px-3.5 py-1.5 text-xs font-semibold text-primary hover:border-highlight disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>重新调用 Gemini 解析</span>
                </button>
              </div>

              <textarea
                rows={10}
                value={parsedText}
                onChange={(e) => setParsedText(e.target.value)}
                placeholder="暂无 parsed_json（配置 GEMINI_API_KEY 后上传可自动生成）"
                className="w-full rounded-2xl border border-frost bg-paper p-3 font-mono text-xs text-ink focus:border-highlight focus:outline-none"
              />

              <button
                type="button"
                onClick={handleSaveScheduleJson}
                disabled={submitting || !parsedText.trim()}
                className="inline-flex items-center gap-1.5 rounded-full bg-ribbon px-4 py-2 text-xs font-semibold text-primary transition hover:opacity-90 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>保存 JSON 修改</span>
              </button>
            </div>
          )}
        </>
      )}

      {tab === "songs" && (
        <div className="space-y-6">
          <form
            onSubmit={handleImportSongs}
            className="space-y-4 rounded-3xl border border-frost bg-surface p-6 shadow-sm"
          >
            <div>
              <h2 className="text-base font-bold text-ink">
                批量导入歌单（支持 Excel / 腾讯文档直接复制粘贴、CSV、JSON）
              </h2>
              <p className="mt-1 text-xs text-secondary">
                支持表头：<code className="rounded bg-ice px-1">歌名</code>{" "}
                <code className="rounded bg-ice px-1">歌手</code>{" "}
                <code className="rounded bg-ice px-1">语种</code>{" "}
                <code className="rounded bg-ice px-1">曲风</code>{" "}
                <code className="rounded bg-ice px-1">权限</code>{" "}
                <code className="rounded bg-ice px-1">备注</code>{" "}
                <code className="rounded bg-ice px-1">BV号</code>
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="file"
                accept=".csv,.tsv,.txt,.json"
                onChange={handleSongFileUpload}
                className="text-xs text-secondary file:mr-3 file:rounded-full file:border-0 file:bg-ribbon file:px-3.5 file:py-1.5 file:text-xs file:font-semibold file:text-primary"
              />

              <select
                value={songImportMode}
                onChange={(e) =>
                  setSongImportMode(e.target.value as "upsert" | "replace")
                }
                className="rounded-xl border border-frost bg-paper px-3 py-1.5 text-xs text-ink"
              >
                <option value="upsert">增量合并（保留现有曲目）</option>
                <option value="replace">全量替换（下架旧表未列曲目）</option>
              </select>
            </div>

            <textarea
              rows={8}
              value={songImportText}
              onChange={(e) => setSongImportText(e.target.value)}
              placeholder={`歌名\t歌手\t语种\t曲风\t权限\t备注\n晴天\t周杰伦\t国语\tPop\t免费\t经典\nLemon\t米津玄师\t日语\tPop\t免费\t`}
              className="w-full rounded-2xl border border-frost bg-paper p-3 font-mono text-xs text-ink focus:border-highlight focus:outline-none"
            />

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              <span>{submitting ? "导入中..." : "导入歌单"}</span>
            </button>
          </form>

          <form
            onSubmit={handleBindClip}
            className="space-y-4 rounded-3xl border border-frost bg-surface p-6 shadow-sm"
          >
            <h2 className="text-base font-bold text-ink">为单曲绑定歌切</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="number"
                value={clipSongId}
                onChange={(e) => setClipSongId(e.target.value)}
                placeholder="歌曲 ID（如 1）"
                className="rounded-xl border border-frost bg-paper px-3 py-2 text-sm text-ink"
              />
              <select
                value={clipType}
                onChange={(e) =>
                  setClipType(e.target.value as "bilibili_bv" | "audio_url")
                }
                className="rounded-xl border border-frost bg-paper px-3 py-2 text-sm text-ink"
              >
                <option value="bilibili_bv">B 站 BV 号</option>
                <option value="audio_url">直链音频 URL (mp3/m4a)</option>
              </select>
              <input
                type="text"
                value={clipValue}
                onChange={(e) => setClipValue(e.target.value)}
                placeholder={
                  clipType === "bilibili_bv"
                    ? "BV1xxxxxxxxx"
                    : "https://cdn.example.com/clip.mp3"
                }
                className="rounded-xl border border-frost bg-paper px-3 py-2 text-sm text-ink"
              />
              <input
                type="text"
                value={clipTitle}
                onChange={(e) => setClipTitle(e.target.value)}
                placeholder="歌切标题（可选）"
                className="rounded-xl border border-frost bg-paper px-3 py-2 text-sm text-ink"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-full bg-ribbon px-4 py-2 text-xs font-semibold text-primary hover:opacity-90 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>绑定歌切</span>
            </button>
          </form>
        </div>
      )}

      {tab === "creations" && (
        <form
          onSubmit={handleAddCreation}
          className="space-y-4 rounded-3xl border border-frost bg-surface p-6 shadow-sm"
        >
          <h2 className="text-base font-bold text-ink">手动录入二创 / 同人图</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={creationType}
              onChange={(e) => setCreationType(e.target.value as "art" | "clip")}
              className="rounded-xl border border-frost bg-paper px-3 py-2 text-sm text-ink"
            >
              <option value="clip">切片 / 二创视频</option>
              <option value="art">同人插画</option>
            </select>
            <input
              type="text"
              value={creationAuthor}
              onChange={(e) => setCreationAuthor(e.target.value)}
              placeholder="原作者昵称"
              required
              className="rounded-xl border border-frost bg-paper px-3 py-2 text-sm text-ink"
            />
          </div>
          <input
            type="text"
            value={creationTitle}
            onChange={(e) => setCreationTitle(e.target.value)}
            placeholder="作品标题"
            required
            className="w-full rounded-xl border border-frost bg-paper px-3 py-2 text-sm text-ink"
          />
          <input
            type="url"
            value={creationSourceUrl}
            onChange={(e) => setCreationSourceUrl(e.target.value)}
            placeholder="原链接 (https://www.bilibili.com/video/...)"
            required
            className="w-full rounded-xl border border-frost bg-paper px-3 py-2 text-sm text-ink"
          />
          <input
            type="url"
            value={creationThumbUrl}
            onChange={(e) => setCreationThumbUrl(e.target.value)}
            placeholder="封面图 URL（将自动转存本地防盗链）"
            required
            className="w-full rounded-xl border border-frost bg-paper px-3 py-2 text-sm text-ink"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            <span>录入并发布</span>
          </button>
        </form>
      )}

      {tab === "snapshots" && (
        <form
          onSubmit={handlePushSnapshot}
          className="space-y-4 rounded-3xl border border-frost bg-surface p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-ink">推送统计 / V股 JSON 快照</h2>
            <select
              value={snapshotTarget}
              onChange={(e) =>
                setSnapshotTarget(e.target.value as "stats" | "vstock")
              }
              className="rounded-xl border border-frost bg-paper px-3 py-1.5 text-xs text-ink"
            >
              <option value="stats">直播数据 (/api/admin/stats)</option>
              <option value="vstock">V股行情 (/api/admin/vstock)</option>
            </select>
          </div>
          <textarea
            rows={10}
            value={snapshotJson}
            onChange={(e) => setSnapshotJson(e.target.value)}
            placeholder={
              snapshotTarget === "stats"
                ? '{"followers": 1000, "total_sessions": 30, "total_danmaku": 18500, "total_hours": 64.5}'
                : '{"price": 6.38, "change_pct": -1.73, "nav": 6.38, "pb": 1.0, "pb_status": "均衡"}'
            }
            className="w-full rounded-2xl border border-frost bg-paper p-3 font-mono text-xs text-ink focus:border-highlight focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>推送快照</span>
          </button>
        </form>
      )}

      {tab === "guards" && (
        <div className="space-y-4 rounded-3xl border border-frost bg-surface p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-ink">B站大航海名单收集（可选功能）</h2>
              <p className="text-xs text-secondary">
                仅收集舰长 / 提督 / 总督记录，支持按任意时间段查询、去重与导出 CSV
              </p>
            </div>
            <button
              type="button"
              onClick={loadGuards}
              disabled={guardLoading}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${guardLoading ? "animate-spin" : ""}`} />
              <span>查询名单</span>
            </button>
          </div>

          {guardData && !guardData.enabled && (
            <div className="rounded-2xl border border-frost bg-paper p-4 text-xs text-secondary">
              当前未启用大航海收集功能。请在服务器 <code className="rounded bg-ice px-1 py-0.5 text-ink">.env</code> 中设置{" "}
              <code className="rounded bg-ice px-1 py-0.5 text-ink">ENABLE_GUARD_COLLECTOR=true</code> 并重启服务后即可开启。
            </div>
          )}

          {(!guardData || guardData.enabled) && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-frost bg-paper px-4 py-3 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      guardData?.collectorStatus?.connected
                        ? "bg-emerald-500"
                        : guardData?.collectorStatus?.running
                          ? "bg-amber-500"
                          : "bg-slate-400"
                    }`}
                  />
                  <span className="font-medium text-ink">
                    实时弹幕监听：
                    {guardData?.collectorStatus?.connected
                      ? "已连接监听中"
                      : guardData?.collectorStatus?.running
                        ? "重连中"
                        : "未启动"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {guardData?.collectorStatus?.running ? (
                    <button
                      type="button"
                      onClick={() => handleGuardAction("stop_collector")}
                      disabled={guardLoading}
                      className="inline-flex items-center gap-1 rounded-full border border-frost bg-surface px-3 py-1 font-medium text-ink hover:bg-ice/60"
                    >
                      <Square className="h-3 w-3" />
                      <span>停止监听</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleGuardAction("start_collector")}
                      disabled={guardLoading}
                      className="inline-flex items-center gap-1 rounded-full border border-frost bg-surface px-3 py-1 font-medium text-primary hover:bg-ribbon"
                    >
                      <Play className="h-3 w-3" />
                      <span>启动实时监听</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleGuardAction("sync_toplist")}
                    disabled={guardLoading}
                    className="inline-flex items-center gap-1 rounded-full border border-frost bg-surface px-3 py-1 font-medium text-ink hover:bg-ice/60"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>拉取当前在舰名单</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <input
                  type="date"
                  value={guardStart}
                  onChange={(e) => setGuardStart(e.target.value)}
                  className="rounded-xl border border-frost bg-paper px-3 py-1.5 text-ink"
                />
                <span className="text-secondary">至</span>
                <input
                  type="date"
                  value={guardEnd}
                  onChange={(e) => setGuardEnd(e.target.value)}
                  className="rounded-xl border border-frost bg-paper px-3 py-1.5 text-ink"
                />
                <select
                  value={guardLevel}
                  onChange={(e) => setGuardLevel(e.target.value as "all" | "1" | "2" | "3")}
                  className="rounded-xl border border-frost bg-paper px-3 py-1.5 text-ink"
                >
                  <option value="all">全部舰种</option>
                  <option value="3">舰长</option>
                  <option value="2">提督</option>
                  <option value="1">总督</option>
                </select>
                <label className="inline-flex items-center gap-1.5 text-ink">
                  <input
                    type="checkbox"
                    checked={guardDedupe}
                    onChange={(e) => setGuardDedupe(e.target.checked)}
                  />
                  <span>同用户去重合并</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["7d", "近 7 天"],
                      ["month", "本月"],
                      ["30d", "近 30 天"],
                      ["all", "全部"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => applyDatePreset(key)}
                      className="rounded-full border border-frost bg-paper px-2.5 py-1 text-secondary hover:text-ink"
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCopyGuardNames}
                    disabled={!guardData?.items?.length}
                    className="inline-flex items-center gap-1 rounded-full border border-frost bg-paper px-3 py-1 font-medium text-ink hover:bg-ice/60 disabled:opacity-40"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>复制名单</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportGuardsCsv}
                    disabled={!guardData?.items?.length}
                    className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 font-medium text-white hover:opacity-90 disabled:opacity-40"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>导出 CSV</span>
                  </button>
                </div>
              </div>

              {guardData?.summary && (
                <div className="grid grid-cols-2 gap-2 text-center text-xs sm:grid-cols-5">
                  <div className="rounded-xl bg-paper p-2.5">
                    <div className="text-secondary">总记录</div>
                    <div className="mt-0.5 text-base font-bold text-ink">
                      {guardData.summary.totalRecords}
                    </div>
                  </div>
                  <div className="rounded-xl bg-paper p-2.5">
                    <div className="text-secondary">去重人数</div>
                    <div className="mt-0.5 text-base font-bold text-ink">
                      {guardData.summary.uniqueUsers}
                    </div>
                  </div>
                  <div className="rounded-xl bg-paper p-2.5">
                    <div className="text-secondary">总督</div>
                    <div className="mt-0.5 text-base font-bold text-ink">
                      {guardData.summary.governorCount}
                    </div>
                  </div>
                  <div className="rounded-xl bg-paper p-2.5">
                    <div className="text-secondary">提督</div>
                    <div className="mt-0.5 text-base font-bold text-ink">
                      {guardData.summary.admiralCount}
                    </div>
                  </div>
                  <div className="rounded-xl bg-paper p-2.5">
                    <div className="text-secondary">舰长</div>
                    <div className="mt-0.5 text-base font-bold text-ink">
                      {guardData.summary.captainCount}
                    </div>
                  </div>
                </div>
              )}

              <div className="max-h-96 overflow-auto rounded-2xl border border-frost">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-paper text-secondary">
                    <tr>
                      <th className="px-3 py-2">昵称</th>
                      <th className="px-3 py-2">UID</th>
                      <th className="px-3 py-2">舰种</th>
                      <th className="px-3 py-2">数量(月)</th>
                      <th className="px-3 py-2">来源</th>
                      <th className="px-3 py-2">时间</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-frost/60">
                    {(guardData?.items || []).map((item) => (
                      <tr key={`${item.id}-${item.uid}-${item.guardLevel}`}>
                        <td className="px-3 py-2 font-medium text-ink">{item.username}</td>
                        <td className="px-3 py-2 font-mono text-secondary">{item.uid}</td>
                        <td className="px-3 py-2 text-primary">{item.guardName}</td>
                        <td className="px-3 py-2 text-ink">{item.num}</td>
                        <td className="px-3 py-2 text-secondary">{item.source}</td>
                        <td className="px-3 py-2 text-secondary">
                          {new Date(item.happenedAt).toLocaleString("zh-CN", { hour12: false })}
                        </td>
                      </tr>
                    ))}
                    {(!guardData?.items || guardData.items.length === 0) && (
                      <tr>
                        <td colSpan={6} className="px-3 py-8 text-center text-secondary">
                          {guardData ? "当前筛选范围内暂无大航海记录" : "点击右上角「查询名单」加载数据"}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
