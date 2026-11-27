"use client";

import { useState } from "react";
import { Sparkles, Snowflake, Heart, Music, MessageCircle } from "lucide-react";
import { SITE_CONFIG } from "@/lib/constants";

export function CharacterHero() {
  const eggs = SITE_CONFIG.easterEggs;
  const [activeId, setActiveId] = useState<string>(eggs[0]?.id ?? "");
  const [imgError, setImgError] = useState(false);

  const activeEgg = eggs.find((item) => item.id === activeId) ?? eggs[0];

  return (
    <section className="relative overflow-hidden rounded-3xl border border-frost bg-gradient-to-br from-surface via-paper to-ice/60 p-6 shadow-sm sm:p-8">
      <div className="grid items-center gap-8 lg:grid-cols-12">
        <div className="relative mx-auto w-full max-w-md lg:col-span-5">
          <div className="relative w-full overflow-hidden rounded-2xl border border-frost bg-ice/20 shadow-md">
            {!imgError ? (
              <img
                src={SITE_CONFIG.portrait}
                alt={`${SITE_CONFIG.streamerName} 立绘`}
                className="block h-auto w-full"
                onError={() => setImgError(true)}
              />
            ) : (
              <div className="flex aspect-[4/3] w-full flex-col items-center justify-center bg-gradient-to-b from-ice/60 via-ribbon/30 to-paper p-6 text-center">
                <Snowflake className="h-14 w-14 text-primary/70" />
                <p className="mt-4 text-lg font-bold text-ink">
                  {SITE_CONFIG.streamerName}
                </p>
                <p className="mt-1 text-xs text-secondary">
                  {SITE_CONFIG.group} · 主播立绘
                </p>
                <p className="mt-3 rounded-full bg-surface/80 px-3 py-1 text-[11px] text-secondary">
                  请在 site.config.ts 中配置 portrait 图片路径
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-7">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-ribbon/80 px-3 py-1 text-xs font-semibold text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {SITE_CONFIG.group} · 粉丝名 {SITE_CONFIG.fanName}
              </span>
            </div>

            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              {SITE_CONFIG.streamerName}
            </h1>

            {SITE_CONFIG.signature && (
              <p className="mt-3 rounded-2xl border border-frost bg-surface/80 px-4 py-3 text-sm italic text-secondary">
                “{SITE_CONFIG.signature}”
              </p>
            )}
          </div>

          {eggs.length > 0 && activeEgg && (
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-secondary">
                人设与立绘设计彩蛋
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {eggs.map((egg, idx) => {
                  const active = egg.id === activeEgg.id;
                  return (
                    <button
                      key={egg.id}
                      type="button"
                      onClick={() => setActiveId(egg.id)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                        active
                          ? "border-highlight bg-ribbon/70 font-semibold text-primary shadow-sm"
                          : "border-frost bg-surface/80 text-secondary hover:border-highlight/60 hover:text-ink"
                      }`}
                    >
                      <div className="text-[10px] opacity-75">
                        0{idx + 1} · {egg.badge}
                      </div>
                      <div className="mt-0.5 truncate">{egg.label}</div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 rounded-2xl border border-frost bg-surface p-4 shadow-sm">
                <div className="flex items-center gap-2 text-sm font-bold text-primary">
                  <Heart className="h-4 w-4" />
                  <span>{activeEgg.label}</span>
                  <span className="rounded-full bg-ice px-2 py-0.5 text-[11px] font-medium">
                    {activeEgg.badge}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-ink">
                  {activeEgg.detail}
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            {SITE_CONFIG.features.songs && (
              <a
                href="/songs"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
              >
                <Music className="h-4 w-4" />
                <span>浏览歌单 & 点歌</span>
              </a>
            )}
            {SITE_CONFIG.liveUrl && (
              <a
                href={SITE_CONFIG.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-frost bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition hover:border-highlight hover:text-primary"
              >
                <MessageCircle className="h-4 w-4 text-primary" />
                <span>进入 B 站直播间</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
