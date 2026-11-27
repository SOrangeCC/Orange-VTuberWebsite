export type ThemePreset =
  | "winter-ice"
  | "orange"
  | "sakura"
  | "mint"
  | "violet";

export interface EasterEggConfig {
  id: string;
  label: string;
  badge: string;
  detail: string;
}

export interface ClipSeasonConfig {
  mid: string;
  seasonId: string;
  label?: string;
}

export interface SiteConfig {
  streamerName: string;
  group: string;
  fanName: string;
  signature: string;
  theme: ThemePreset;
  avatar: string;
  portrait: string;
  bilibili: {
    uid: string;
    roomId: string;
  };
  sources: {
    starbot: { enabled: boolean };
    danmakus: { enabled: boolean };
    vstock: { enabled: boolean; keyword?: string };
    clipsCollectionUrl: string;
    clipsSeasons: ClipSeasonConfig[];
    fanartTags: string[];
    seedCreationBvids: string[];
  };
  features: {
    liveStatusBar: boolean;
    weeklySchedule: boolean;
    vstock: boolean;
    songs: boolean;
    gallery: boolean;
    creations: boolean;
    stats: boolean;
    audioPlayer: boolean;
  };
  easterEggs: EasterEggConfig[];
}

const siteConfig: SiteConfig = {
  streamerName: "Orange VTuber",
  group: "Independent / Studio",
  fanName: "Listeners",
  signature: "Nice to meet you on stream!",
  theme: "winter-ice",
  avatar: "/images/avatar.svg",
  portrait: "/images/portrait-placeholder.svg",
  bilibili: {
    uid: "",
    roomId: "",
  },
  sources: {
    starbot: { enabled: true },
    danmakus: { enabled: false },
    vstock: { enabled: false, keyword: "" },
    clipsCollectionUrl: "",
    clipsSeasons: [],
    fanartTags: [],
    seedCreationBvids: [],
  },
  features: {
    liveStatusBar: true,
    weeklySchedule: true,
    vstock: false,
    songs: true,
    gallery: true,
    creations: true,
    stats: true,
    audioPlayer: true,
  },
  easterEggs: [
    {
      id: "hair",
      label: "发饰与造型",
      badge: "角色细节",
      detail: "可在 site.config.ts 中自定义主播人设细节、发饰或配色彩蛋。",
    },
    {
      id: "outfit",
      label: "服装设定",
      badge: "立绘元素",
      detail: "将立绘放到 public/images/ 并在 site.config.ts 修改 portrait 路径。",
    },
    {
      id: "greeting",
      label: "粉丝问候",
      badge: "专属记忆",
      detail: "支持自定义粉丝名、签名语与直播间/歌单/周表快捷入口。",
    },
  ],
};

export default siteConfig;
