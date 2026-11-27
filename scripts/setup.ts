import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const THEMES = ["winter-ice", "orange", "sakura", "mint", "violet"] as const;

async function main() {
  const rl = readline.createInterface({ input, output });
  console.log("\n=== Orange VTuberWebsite 交互式初始化向导 ===\n");

  try {
    const streamerName =
      (await rl.question("1. 主播名称 (如 Orange VTuber): ")).trim() ||
      "Orange VTuber";
    const group =
      (await rl.question("2. 所属社团/个人势 (默认 Independent): ")).trim() ||
      "Independent";
    const fanName =
      (await rl.question("3. 粉丝名称 (默认 Listeners): ")).trim() ||
      "Listeners";
    const signature =
      (await rl.question("4. 个人签名 (可选): ")).trim() ||
      "Nice to meet you on stream!";
    const themeInput = (
      await rl.question(
        `5. 主题配色 (${THEMES.join(" / ")}，默认 winter-ice): `
      )
    ).trim();
    const theme = (THEMES as readonly string[]).includes(themeInput)
      ? themeInput
      : "winter-ice";

    const uid = (await rl.question("6. B 站 UID (可留空稍后填写): ")).trim();
    const roomId = (
      await rl.question("7. B 站直播间号 (可留空稍后填写): ")
    ).trim();
    const seasonInput = (
      await rl.question(
        "8. B 站歌切合集链接或 season_id（可留空跳过）: "
      )
    ).trim();

    let clipsCollectionUrl = "";
    let clipsSeasons: Array<{ mid: string; seasonId: string }> = [];
    const seasonMatch = seasonInput.match(
      /space\.bilibili\.com\/(\d+)\/lists\/(\d+)/
    );
    if (seasonMatch) {
      clipsCollectionUrl = seasonInput;
      clipsSeasons = [{ mid: seasonMatch[1], seasonId: seasonMatch[2] }];
    } else if (/^\d+$/.test(seasonInput) && uid) {
      clipsCollectionUrl = `https://space.bilibili.com/${uid}/lists/${seasonInput}?type=season`;
      clipsSeasons = [{ mid: uid, seasonId: seasonInput }];
    }

    const siteConfigContent = `export type ThemePreset =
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
  streamerName: ${JSON.stringify(streamerName)},
  group: ${JSON.stringify(group)},
  fanName: ${JSON.stringify(fanName)},
  signature: ${JSON.stringify(signature)},
  theme: ${JSON.stringify(theme)},
  avatar: "/images/avatar.svg",
  portrait: "/images/portrait-placeholder.svg",
  bilibili: {
    uid: ${JSON.stringify(uid)},
    roomId: ${JSON.stringify(roomId)},
  },
  sources: {
    starbot: { enabled: ${Boolean(uid)} },
    danmakus: { enabled: false },
    vstock: { enabled: false, keyword: ${JSON.stringify(streamerName)} },
    clipsCollectionUrl: ${JSON.stringify(clipsCollectionUrl)},
    clipsSeasons: ${JSON.stringify(clipsSeasons, null, 4)},
    fanartTags: ${JSON.stringify([streamerName, fanName, group].filter(Boolean))},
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
`;

    fs.writeFileSync(
      path.resolve(process.cwd(), "site.config.ts"),
      siteConfigContent,
      "utf-8"
    );
    console.log("\n✓ 已生成 site.config.ts");

    const envPath = path.resolve(process.cwd(), ".env");
    if (!fs.existsSync(envPath)) {
      const randomToken = crypto.randomBytes(24).toString("hex");
      const envContent = `DATABASE_URL=file:./data/app.db
CACHE_DIR=./data/cache
ADMIN_TOKEN=${randomToken}
FANART_AUTO_APPROVE=false
SITE_URL=http://localhost:3000
TUNNEL_TOKEN=
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
BILI_SESSDATA=
BILI_BUVID3=
`;
      fs.writeFileSync(envPath, envContent, "utf-8");
      console.log(`✓ 已生成 .env（已自动生成随机 ADMIN_TOKEN: ${randomToken}）`);
    } else {
      console.log("• 已保留现有 .env 文件（未覆盖）");
    }

    console.log("\n下一步：");
    console.log("  1. 将头像与立绘放入 public/images/ 并在 site.config.ts 更新路径");
    console.log("  2. 运行 npm run db:migrate");
    console.log("  3. 运行 npm run seed:demo（预览演示数据）或 npm run dev 启动开发服务器\n");
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error("[setup] Error:", err);
  process.exit(1);
});
