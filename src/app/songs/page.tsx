import { Music } from "lucide-react";
import { SongTable } from "@/components/SongTable";
import { SITE_CONFIG } from "@/lib/constants";

export default function SongsPage() {
  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-frost bg-surface p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-ribbon text-primary">
              <Music className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-bold text-ink">
                {SITE_CONFIG.streamerName} 的直播歌单
              </h1>
              <p className="text-xs text-secondary">
                支持多维筛选、随机抽歌、一键复制弹幕点歌指令与歌切播放
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {SITE_CONFIG.clipsCollectionUrl && (
              <a
                href={SITE_CONFIG.clipsCollectionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-ribbon px-3.5 py-1.5 text-xs font-semibold text-primary shadow-sm transition hover:opacity-90"
              >
                B 站歌切合集
              </a>
            )}
            {SITE_CONFIG.starbotUrl && (
              <a
                href={SITE_CONFIG.starbotUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-frost px-3.5 py-1.5 text-xs font-medium text-primary hover:border-highlight"
              >
                打开 StarBot 原页
              </a>
            )}
          </div>
        </div>
      </div>

      <SongTable />
    </div>
  );
}
