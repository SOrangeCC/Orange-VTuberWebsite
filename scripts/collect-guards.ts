import fs from "node:fs";
import path from "node:path";
import { SITE_CONFIG } from "../src/lib/constants";
import {
  isGuardCollectorEnabled,
  startGuardCollector,
  stopGuardCollector,
  syncCurrentGuardsFromBili,
} from "../src/lib/guard-collector";

function loadEnvFile(filename: string) {
  const fullPath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(fullPath)) return;
  const lines = fs.readFileSync(fullPath, "utf-8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!(key in process.env) || !process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvFile(".env");
  loadEnvFile(".env.local");

  if (!isGuardCollectorEnabled()) {
    console.log(
      "[collect-guards] ENABLE_GUARD_COLLECTOR 未开启，请在 .env 中设置 ENABLE_GUARD_COLLECTOR=true 后运行。"
    );
    return;
  }

  console.log(
    `[collect-guards] 正在同步房间 ${SITE_CONFIG.roomId} (UID ${SITE_CONFIG.uid}) 当前在舰名单...`
  );
  try {
    const synced = await syncCurrentGuardsFromBili();
    console.log(
      `[collect-guards] 在舰名单同步完成: 拉取 ${synced.fetched} 人，新增 ${synced.inserted} 条记录`
    );
  } catch (err) {
    console.warn("[collect-guards] 在舰名单拉取失败（将继续开启实时监听）:", err);
  }

  console.log("[collect-guards] 正在启动实时大航海弹幕 WebSocket 监听...");
  await startGuardCollector();

  const shutdown = () => {
    console.log("\n[collect-guards] 正在关闭监听...");
    stopGuardCollector();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[collect-guards] 启动失败:", err);
  process.exit(1);
});
