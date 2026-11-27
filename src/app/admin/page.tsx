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
} from "lucide-react";

type AdminTab = "schedule" | "songs" | "creations" | "snapshots";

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

  const tabs: Array<{ id: AdminTab; label: string; icon: typeof Calendar }> = [
    { id: "schedule", label: "周表管理", icon: Calendar },
    { id: "songs", label: "歌单导入 & 歌切", icon: Music },
    { id: "creations", label: "二创录入", icon: Film },
    { id: "snapshots", label: "数据 / V股快照", icon: BarChart3 },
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
    </div>
  );
}
