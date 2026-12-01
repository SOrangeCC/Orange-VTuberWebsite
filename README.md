# Orange VTuberWebsite

一个开箱即用的 **虚拟主播（VTuber / VUP）个人主页与粉丝应援站开源模板**，基于 Next.js 15 + TypeScript + Tailwind CSS + Drizzle ORM + SQLite 构建，支持低配置云服务器（1 GiB RAM Arm64/x86 VPS）容器化部署。

> An open-source, self-hostable VTuber personal website \& fan hub template built with Next.js 15, SQLite, Tailwind CSS, and Docker.

\---

## 核心特性

* **零代码配置中心（`site.config.ts`）**：统一配置主播名、社团、粉丝名、立绘/头像、B 站 UID/直播间号、人设彩蛋、功能开关与主题配色。
* **5 套内置主题 + 深夜暗色模式**：`winter-ice`（冬日冰蓝）、`orange`（活力暖橘）、`sakura`（樱花粉）、`mint`（薄荷青）、`violet`（星空紫），均支持亮/暗模式切换。
* **直播状态与周表系统**：

  * 顶部实时开播状态条（`/api/live-status`）。
  * 周表展示与往期归档，支持 **B 站动态抓取**、**`/admin` 后台上传**、**本地脚本推送（绕过云主机 412）**。
  * 可选接入 **Gemini Vision** 自动识别周表排期，在首页显示「今晚 / 下场开播预告」横幅。
* **歌单与歌切播放器**：

  * 支持同步 **StarBot 网页歌单**，或在 `/admin` 后台直接 **粘贴 Excel / 腾讯文档 / CSV / JSON 批量导入歌单**。
  * 点击歌曲即可复制「`点歌 <歌名>`」指令，支持语种/曲风/权限/首字母筛选与「随便听听」随机抽歌。
  * 支持关联 **B 站歌切合集（`BV` 视频外链）** 或 **音频直链 / Cloudflare R2** 底部播放器。
* **美图画廊与二创聚合**：

  * `/gallery` 自动扫描 `public/images/gallery/` 本地图片并聚合已审核同人图。
  * `/creations` 收录 B 站二创切片与插画，支持缩略图本地转存防盗链（`/api/media/...`）。
* **低成本云部署方案**：

  * 内置 SQLite（WAL 模式，无需额外数据库容器）。
  * 提供 **Cloudflare Tunnel（零端口暴露）** 与 **Caddy（自动 HTTPS）** 两套 `docker-compose` 配置。
  * 内置 GitHub Actions 自动构建 `linux/amd64` 与 `linux/arm64` 多架构镜像至 GHCR。

\---

## 5 分钟快速开始（本地开发）

### 1\. 安装依赖与交互式初始化

```bash
npm install
npm run init
```

`npm run init` 会引导你填写主播信息、主题色、B 站 UID 与直播间号，并自动生成 `site.config.ts` 和包含随机 `ADMIN\_TOKEN` 的 `.env`。

### 2\. 初始化数据库并预览

```bash
npm run db:migrate

# 可选：写入一份演示数据用于本地预览
npm run seed:demo

# 启动开发服务器
npm run dev
```

打开 `http://localhost:3000` 即可预览，访问 `http://localhost:3000/admin` 进入管理后台。

### 3\. 替换为自己的立绘与美图

* 将主播头像放至 `public/images/avatar.png`（并在 `site.config.ts` 更新 `avatar`）。
* 将主播立绘放至 `public/images/portrait.png`（并在 `site.config.ts` 更新 `portrait`）。
* 将精选插画放入 `public/images/gallery/`，`/gallery` 页面会自动扫描展示。

\---

## 后台管理（`/admin`）

访问 `/admin` 并输入 `.env` 中的 `ADMIN\_TOKEN`（仅保存在当前会话 `sessionStorage`）：

1. **周表管理**：直接从手机或电脑上传周表图片；若 `.env` 配置了 `GEMINI\_API\_KEY`，会自动识别 7 天直播安排生成「今晚/下场开播预告」。
2. **歌单批量导入（Excel / 腾讯文档 / CSV / JSON）**：

   * 从 Excel、腾讯文档或飞书表格直接全选复制粘贴到文本框即可导入。
   * 支持中英文表头：`歌名`、`歌手`、`语种`、`曲风`、`权限`、`备注`、`BV号`。
3. **歌切绑定 / 二创录入 / 统计快照推送**：均可在页面表单内完成，无需手敲 `curl`。

\---

## 服务器部署指南

### 方式 A：Cloudflare Tunnel（推荐，无需开放 80/443 端口）

1. 在 Cloudflare Zero Trust Dashboard 创建 Tunnel，添加 Public Hostname 指向 `http://app:3000`。
2. 在服务器 `.env` 中填入 `TUNNEL\_TOKEN=...` 与强随机 `ADMIN\_TOKEN`。
3. 如使用 1 GiB RAM VPS 在本地构建镜像，建议先开启 2 GB Swap；或直接使用 GitHub Actions 推送到 GHCR 的预构建镜像：

```bash
   docker compose up -d --build
   docker compose exec -T app npm run db:migrate
   ```

### 方式 B：Caddy 自动 HTTPS（独立 VPS 开放 80/443）

1. 修改 `Caddyfile` 中的 `your-domain.com` 为你的域名。
2. 启动编排：

```bash
   docker compose -f docker-compose.caddy.yml up -d --build
   docker compose -f docker-compose.caddy.yml exec -T app npm run db:migrate
   ```

\---

## 常见问题（FAQ）

* **B 站动态同步遇到 HTTP 412**：B 站对海外/数据中心 IP 的 `web-dynamic` 接口有风控限制。可以在本地 PC 的 `.env` 填入 `SITE\_URL=https://你的域名` 与 `ADMIN\_TOKEN`，运行 `npm run push:schedule` 从本地家用网络抓图推送至服务器，或直接通过 `/admin` 上传周表。
* **Danmakus 统计 / V股遇 Cloudflare 403**：由于上游启用了 Cloudflare 人机质询，服务器无法直接拉取时，可通过 `/admin` 的「数据 / V股快照」标签页手动推送 JSON。
* **歌切音频存储**：为避免大量音频流耗尽 VPS 出站带宽，推荐直接关联 B 站 BV 号，或在 `.env` 配置 Cloudflare R2（`R2\_\*`）启用预签名直传。
* **大航海（舰长/提督/总督）收集（可选）**：默认关闭。如需按时间段统计和导出上舰名单，在 `.env` 设置 `ENABLE_GUARD_COLLECTOR=true` 并重启服务，即可在 `/admin` 的「大航海名单」标签页开启实时弹幕监听、拉取当前在舰名单，或单独运行 `npm run collect:guards` 后台采集，并支持按日期区间筛选、去重、复制名单与导出 CSV。

\---

## License

[MIT](./LICENSE)

