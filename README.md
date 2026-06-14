# Focus

一个本地化的专注计时网页应用：iOS 液态玻璃风 UI、可拓展的沉浸式场景（雨夜书房、星空篝火营地、海边、雪夜小屋）、自定义类别与持久化数据分析。**单用户 local-first，数据永久存 SQLite，零云依赖。**

## 技术栈

- **Next.js 15+** (App Router) + **TypeScript** + **Tailwind CSS**
- **better-sqlite3** + **Drizzle ORM** 单文件 SQLite 持久化
- **Framer Motion** + 自定义液态玻璃组件
- **Recharts** 数据可视化
- 场景背景 + 环境音从 CC0 源（Unsplash / Pexels / Freesound）一键下载

## 快速开始

```bash
# 1. 安装依赖
pnpm install

# 2. 下载场景素材（CC0 图 + 音）到 public/scenes/
pnpm scenes:download

# 3. 开发模式启动（自动跑迁移 + seed 默认类别）
pnpm dev
```

浏览器打开 http://localhost:3000

## 生产构建

```bash
pnpm build   # 生成 .next/standalone/server.js 并复制 public/ + static
pnpm start   # node .next/standalone/server.js
```

`next.config.mjs` 启用了 `output: 'standalone'`。`pnpm build` 后会调用 `scripts/copy-build-assets.js` 把 `public/` 与 `.next/static` 镜像到 standalone 目录，使产物可单独部署。

> **部署建议**：用绝对路径设置 `DATABASE_PATH`（例如 `DATABASE_PATH=/var/lib/focus/focus.db`），避免数据库被写到 `.next/standalone/data/` 这种构建产物目录。

## 环境变量

| 变量 | 默认值 | 说明 |
|---|---|---|
| `DATABASE_PATH` | `./data/focus.db` | SQLite 数据库文件路径（建议在生产用绝对路径） |
| `PORT` | `3000` | HTTP 监听端口 |

复制 `.env.example` 到 `.env.local` 自行修改。

## 数据备份

```bash
pnpm db:backup
```

会在 `./data/backups/focus.<ISO-时间戳>.db` 生成一份完整副本。所有数据都是这个 sqlite 文件，复制走就是完整备份。每次启动自动迁移前也会先备份一次。

## 验证脚本

```bash
pnpm tsx scripts/verify.ts
```

直接对真实 SQLite 跑一组端到端 spec 验证（约 18 项断言：单一活跃会话、提前结束 abandoned、不定时手动结束 completed、8h 软上限、类别软删除/清空、30 天频率排序、跨午夜归属、放弃率、streak）。会在 `./data/verify.db` 留下隔离数据库。

## 添加新场景

1. 在 `lib/scenes/registry.ts` 追加一个 `Scene` 对象
2. 在 `lib/scenes/scenes.manifest.json` 加上对应图/音 URL
3. 运行 `pnpm scenes:download`

也可以直接覆盖 `public/scenes/<scene-id>/bg.jpg` 与 `ambient.mp3` 使用自己的素材。

## 项目范围（V1）

**包含**：本地单用户、4 个内置场景、Canvas 粒子动效、6 档定时（5/15/25/45/60 + 不定时）、类别 CRUD（软删除 + 频率排序）、365 天热力图 + 图表分析、放弃率统计、Streak。

**不包含**：多用户/auth、云部署、桌面打包、数据导出 UI（备份 sqlite 即可）、PWA、i18n、暗色模式（场景即主题）。

云部署（Azure VM 等）作为独立的 OpenSpec change 处理。

## License

MIT
