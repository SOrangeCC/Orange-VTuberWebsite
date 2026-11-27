import siteConfig from "../../site.config";

export { siteConfig };

const uid = siteConfig.bilibili.uid.trim();
const roomId = siteConfig.bilibili.roomId.trim();

export const SITE_CONFIG = {
  streamerName: siteConfig.streamerName,
  nickname: siteConfig.streamerName,
  group: siteConfig.group,
  fanName: siteConfig.fanName,
  signature: siteConfig.signature,
  theme: siteConfig.theme,
  avatar: siteConfig.avatar,
  portrait: siteConfig.portrait,
  uid,
  roomId,
  spaceUrl: uid ? `https://space.bilibili.com/${uid}` : "",
  liveUrl: roomId ? `https://live.bilibili.com/${roomId}` : "",
  starbotUrl:
    siteConfig.sources.starbot.enabled && uid
      ? `https://bot.starlwr.com/songlist?uid=${uid}`
      : "",
  danmakusUrl:
    siteConfig.sources.danmakus.enabled && uid
      ? `https://danmakus.com/channel/${uid}`
      : "",
  vstockUrl:
    siteConfig.sources.vstock.enabled
      ? `https://danmakus.com/vstock?keyword=${encodeURIComponent(
          siteConfig.sources.vstock.keyword || siteConfig.streamerName
        )}`
      : "",
  clipsCollectionUrl: siteConfig.sources.clipsCollectionUrl,
  clipsSeasons: siteConfig.sources.clipsSeasons,
  fanartTags: siteConfig.sources.fanartTags,
  seedCreationBvids: siteConfig.sources.seedCreationBvids,
  features: siteConfig.features,
  easterEggs: siteConfig.easterEggs,
} as const;
