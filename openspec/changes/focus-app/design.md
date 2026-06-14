## Context

`focus-app` 是一个**全新的 greenfield 项目**：仓库当前除 OpenSpec 工作流外没有任何应用代码。目标是一个本地化的"专注计时 + 沉浸场景"网页应用，单用户 local-first，数据永久存 SQLite。grill 阶段已就所有关键决策达成共识（用户范围、技术栈、计时真相之源、类别模型、分析深度、部署形态、UI 风格、场景资源策略）。本文档把这些决策固化为架构图与技术选择的理由记录，让后续 specs 和 tasks 有不可动摇的依据。

**关键约束**：
- 单用户，无 auth
- 本地 SQLite，零云依赖
- 一条命令启动（`pnpm dev`）
- 架构必须"零成本可迁移到 Azure Linux VM"（env 配置、stdout 日志、监听 `0.0.0.0`）
- UI 是核心卖点，必须做到 iOS 26 液态玻璃质感
- 场景资源**美术零参与**：代码 + manifest + 下载脚本

## Goals / Non-Goals

**Goals:**
- 单一 Next.js (App Router) 进程承载前端 + API + DB 访问，无独立后端服务
- 后端持有"计时真相"：刷新页面 / 切换标签页 / 后台节流都不破坏会话完整性
- 场景注册表化，新增/删除场景 = 加一个文件 + 注册一行 + manifest 一条 URL
- Canvas 粒子动效全部手写，可热切换，不依赖外部资源
- 数据模型预留 `user_id` 列（默认 `1`），未来加多用户不需要 schema 迁移
- 单页无路由跳转的 UX：所有视图通过覆盖层切换，浏览器 hash 仅用于前进/后退
- 液态玻璃设计语言贯穿全 UI，但同屏 ≤ 2 层 `backdrop-filter` 控制性能

**Non-Goals:**
- 多用户、注册、OAuth、邮箱验证、密码哈希
- 云端同步、跨设备数据共享
- WebSocket 实时推送（单用户本地，无意义）
- Docker / K8s / Serverless 部署形态
- Postgres / MySQL / 其它数据库支持
- 数据导出 UI（直接备份 `focus.db` 即可）
- 桌面打包（Tauri / Electron）
- i18n（V1 中文写死）
- 暗色/亮色模式切换（场景本身即主题）
- 移动端深度优化（仅保证不破版）
- 自动化测试矩阵（V1 仅关键 API 集成测试）

## Decisions

### 1. 技术栈：Next.js 14+ App Router + TypeScript

**选择**：单一 Next.js 项目，前端用 React Server Components + Client Components，后端 API 用 Route Handlers (`app/api/*/route.ts`)。

**理由**：
- 一个进程、一份 `tsconfig`、一份 lockfile 满足"方便启动"硬约束
- API 与 UI 共享类型定义（Drizzle schema 推导 TS 类型），消除类型同步成本
- App Router 的 Server Actions 可让"开始/结束专注"这类幂等性要求高的写操作直接用表单 + `useTransition`，避免手写 fetch 包装

**否决的备选**：
- Vite + React + 独立 Express/Fastify → 两进程、两配置、两份类型，违反硬约束
- Python/FastAPI + React → 跨语言成本，类型不共享
- SvelteKit / Remix → 同样能胜任，但 Next.js 生态/AI 训练数据最厚，遇坑成本最低
- Pages Router → 已被官方逐步弃用，新项目不应选

### 2. 数据层：better-sqlite3 + Drizzle ORM

**选择**：`better-sqlite3` 作为驱动（同步 API），`drizzle-orm` + `drizzle-kit` 作为 schema 定义和迁移工具。

**理由**：
- 同步 API 在单用户场景下比 async sqlite3 快一个数量级，且代码简单（不用 await）
- Drizzle 的 schema-as-code 模式可推导 TS 类型，迁移文件为可读 SQL（易 review、易手动修复）
- Drizzle 比 Prisma 轻量得多，无独立 query engine 二进制依赖
- SQLite 单文件备份 = 复制一个 `.db` 文件，零成本

**否决的备选**：
- Prisma + SQLite → query engine 二进制、生成步骤、过度抽象
- 裸 SQL + 手写类型 → 易漂移，schema 演化成本高
- Kysely → 也不错，但 Drizzle 的 migrations + studio 工具更成熟
- 文件型 JSON 存储 → 数据增长后查询性能差，无事务

**数据库连接生命周期**：开发环境用全局单例（HMR 友好），生产环境进程级单例。封装在 `lib/db/client.ts`。

### 3. 计时真相之源：后端持久化 `start_at`，前端纯渲染

**选择**：
- `POST /api/sessions` 开始 → 后端写入 `sessions` 行（`start_at = now()`, `status = 'running'`），返回 session
- 前端不维护任何"剩余秒数"状态，每次渲染都现算 `Math.max(0, plannedSeconds - (Date.now() - startAt))`
- `POST /api/sessions/:id/complete` 结束 → 写 `end_at`, `actual_duration_seconds`, `status`
- `GET /api/sessions/active` 启动时查活跃会话恢复 UI

**理由**：
- F5 刷新自动恢复
- 后台标签 setInterval 节流不影响（每次渲染重算）
- 同时只有一个 running session：DB 层用 partial unique index `WHERE status = 'running'` 强约束
- 不定时模式 `planned_duration_seconds = NULL`，渲染显示已过时长而非倒计时

**否决的备选**：
- 纯前端计时 → F5 丢、后台节流
- WebSocket 推送倒计时 → 单用户过度设计

### 4. 提前结束语义

**选择**：
- 定时模式提前结束 → `status = 'abandoned'`，记录实际时长（用于"放弃率"分析）
- 不定时模式手动结束 → `status = 'completed'`（无目标可言）
- 不定时模式超 8 小时自动 abandon（启动时扫描或下次访问时惰性检查）

**理由**：数据要诚实。25 分钟做 10 分钟就停，就是放弃；分析侧能看到"我在哪个类别/场景下最容易放弃"才有反馈意义。

### 5. 类别模型：用户自定义 + 软删除 + 必填 + 单选

**选择**：
- `categories` 表：`id`, `name`, `color` (hex), `sort_order`, `created_at`, `deleted_at`
- `sessions.category_id` 外键，**NOT NULL**
- 删除 = `deleted_at = now()`，历史 session 保留可见（标"已归档"）
- "手动清空已归档"按钮 → 仅删除 `deleted_at IS NOT NULL` 且无任何 session 引用的行；有引用的行不能删
- 首次启动 seed 4 个默认类别：学习 / 工作 / 阅读 / 锻炼

**频率排序策略**：
- 查询：`SELECT category_id, COUNT(*) FROM sessions WHERE start_at > now()-30d AND deleted_at IS NULL GROUP BY ... ORDER BY count DESC`
- 前 3 个 → 专注画布上的快捷按钮
- 其余 → "更多…"弹层（按频率降序）
- 新建类别（30 天内无 session）默认排最后

### 6. 场景系统：注册表模式 + Canvas 粒子 + CC0 资源下载

**选择**：
- `lib/scenes/registry.ts` 导出 `SCENES: Scene[]`，每个 `Scene` 形如：
  ```ts
  {
    id: 'rainy-study',
    name: '雨夜书房',
    theme: { primary: '#...', accent: '#...', textOnGlass: '#...' },
    background: '/scenes/rainy-study/bg.jpg',
    audio: '/scenes/rainy-study/ambient.mp3',
    animation: 'rain', // 'rain' | 'snow' | 'fire' | 'stars'
  }
  ```
- 动效引擎：`components/scene/animations/{Rain,Snow,Fire,Stars}.tsx`，每个组件接收 canvas ref，内部用 `requestAnimationFrame` 跑粒子系统
- 切换场景 = 改 React state，触发主题 CSS variable 重写 + animation 组件替换 + audio src 切换（带淡入淡出）
- 资源下载：`scripts/download-scenes.ts`（用 `node:fs/promises` + `fetch`），读 `scenes.manifest.json`（URL 清单），输出到 `public/scenes/<id>/`
- `public/scenes/` 在 `.gitignore` 中；manifest 与代码进 git

**理由**：
- 注册表 + 文件级动效组件 = 新场景成本固定为 "1 个 manifest 条目 + 1 行 registry"
- Canvas 比 SVG 在数百粒子时性能更好；比视频更省带宽且可参数化
- CC0 资源（Unsplash / Pexels / Freesound）合法且零美术参与

**性能上限**：每个动效组件粒子数 ≤ 200，60fps 目标；低端机检测（`navigator.hardwareConcurrency < 4`）时降到 100 粒子。

### 7. UI：iOS 液态玻璃 (Liquid Glass) 设计系统

**选择**：
- Tailwind CSS 作为基础工具类
- 自定义 `components/ui/glass.tsx` 提供 `<GlassPanel>` `<GlassButton>` `<GlassOverlay>` 三个原子
- 玻璃配方：`bg-white/10 backdrop-blur-2xl backdrop-saturate-150 border border-white/20 shadow-2xl rounded-3xl`
- 内嵌高光：`before:` 伪元素叠加 `bg-gradient-to-b from-white/30 to-transparent` 模拟玻璃边缘折射
- 过渡：Framer Motion `<motion.div>` + spring（`stiffness: 220, damping: 26`）做液态弹性
- 同屏 backdrop-filter 层数 ≤ 2（性能护栏）；统计 / 类别覆盖层打开时，底层场景动效不暂停但 canvas opacity 降到 0.4

**否决的备选**：
- shadcn/ui 直接用 → 默认风格偏中性，改成液态玻璃要 override 大量；从零定义反而更省事
- CSS-in-JS（Emotion/Styled）→ Tailwind 已够用，多一层运行时开销

**字体**：系统字体栈优先（`-apple-system, SF Pro Display, ...`），中文 fallback 到 PingFang SC / 微软雅黑。无自定义 web font 下载。

### 8. 单页无跳转：覆盖层 + Hash 路由

**选择**：
- Next.js 路由层只有一个页面 `app/page.tsx`
- 视图状态由顶层组件持有：`type View = 'focus' | 'stats' | 'categories'`
- 切换视图 = 改 state + `window.history.replaceState(null, '', '#stats')`（仅为可分享 URL，刷新仍回到 focus 视图）
- `<AnimatePresence>` 包裹覆盖层组件，进入/退出用 spring 缩放 + 模糊度过渡（透出底下的场景）

**理由**：用户明确不想跳转；hash 不用 Next.js router 是因为 router 会触发数据重取与组件 unmount，破坏专注中的状态。

### 9. 部署架构：本地 dev/build 优先，云为后续 change

**选择**：
- V1 仅支持 `pnpm dev` 与 `pnpm build && pnpm start`
- `next.config.js` 启用 `output: 'standalone'`，生产构建产出 `.next/standalone/server.js`
- 环境变量：`PORT` (默认 3000)、`DATABASE_PATH` (默认 `./data/focus.db`)
- 监听 `0.0.0.0`（Next.js 默认行为，不要写死 localhost）
- 日志全部 `console.log/error` 到 stdout
- 不引入 PM2/forever 配置，不写 Dockerfile，不写 systemd unit

**未来 change（不在本次范围）**：
- `deploy-azure-vm`：systemd unit + Caddy 反代 + Let's Encrypt
- `add-auth`：单密码访问 → 全功能 auth

### 10. 项目结构

```
focus/
├── app/
│   ├── api/
│   │   ├── sessions/route.ts            # POST create
│   │   ├── sessions/active/route.ts     # GET active
│   │   ├── sessions/[id]/complete/route.ts
│   │   ├── sessions/[id]/abandon/route.ts
│   │   ├── categories/route.ts          # GET list, POST create
│   │   ├── categories/[id]/route.ts     # PATCH, DELETE (soft)
│   │   ├── categories/purge/route.ts    # DELETE archived
│   │   └── analytics/route.ts           # GET aggregated
│   ├── layout.tsx
│   ├── page.tsx                         # 唯一页面
│   └── globals.css
├── components/
│   ├── ui/                              # 液态玻璃原子
│   ├── focus/                           # 计时器、类别选择、时长选择
│   ├── scene/                           # 场景渲染 + 动效组件
│   ├── stats/                           # 热力图、图表
│   └── categories/                      # 类别管理 UI
├── lib/
│   ├── db/
│   │   ├── client.ts                    # better-sqlite3 单例
│   │   ├── schema.ts                    # Drizzle schema
│   │   └── migrations/                  # drizzle-kit 生成
│   ├── scenes/
│   │   ├── registry.ts
│   │   └── scenes.manifest.json
│   ├── analytics/                       # SQL 查询封装
│   └── time/                            # 时区、格式化工具
├── scripts/
│   ├── download-scenes.ts
│   ├── seed.ts                          # 首次启动 seed 默认类别
│   └── backup-db.ts
├── public/
│   └── scenes/                          # gitignored, 由脚本填充
├── data/                                # gitignored
│   ├── focus.db
│   └── backups/
├── drizzle.config.ts
├── next.config.js                       # output: 'standalone'
├── tailwind.config.ts
├── package.json
└── README.md
```

## Risks / Trade-offs

- **[backdrop-filter 性能]** 液态玻璃同屏多层时低端机可能掉帧 → 同屏 ≤ 2 层硬限制；覆盖层打开时降低底层 canvas 透明度并可选择性暂停粒子
- **[Canvas 动效手写质感上限]** 不如 Lottie / 视频精细 → V1 接受；V2 可作为 `scene-quality-upgrade` change 引入 Lottie
- **[better-sqlite3 native module]** Node 升级或跨平台部署需要重新编译 → 本地开发用 `pnpm rebuild`；Azure VM 部署用同版本 Node 即可
- **[SQLite 并发写]** 单进程单用户无问题；未来若加多用户/多 worker 必须切 WAL 模式或迁移到 Postgres → 留作未来 change 处理，schema 层用 user_id 列预留
- **[CC0 资源质量参差]** 自动下载的图/音可能不完美 → manifest 设计允许用户直接替换 `public/scenes/<id>/bg.jpg`；不强制重新下载
- **[场景资源带宽]** 单场景 ~1.5MB（图 800KB + 音 700KB），4 场景 ~6MB；首次加载需 loading 占位 → React Suspense + 骨架屏
- **[不定时模式忘记关闭]** 用户开了不定时然后关电脑过夜 → 8 小时软上限 + 下次启动时 `GET /api/sessions/active` 检测到超期自动 abandon
- **[Hash 路由刷新行为]** 直接访问 `/#stats` 不会打开统计覆盖层 → 启动时读 `window.location.hash` 决定初始视图（小代价，已接受）
- **[时区]** 全部用本地时区，跨时区分析会有偏差 → 单用户场景可接受；如果用户跨时区出差，热力图日期可能"跳格"，V1 不处理
- **[Drizzle migrations 自动跑]** 启动时自动 migrate 节省运维成本但可能在升级时意外修改 schema → 单用户 local-first 可接受；同时 `pnpm db:backup` 在 migrate 前自动跑一次以兜底

## Migration Plan

不适用 —— greenfield 项目，无现有数据。

V1 上线步骤：
1. `pnpm install`
2. `pnpm scenes:download`（拉取 CC0 场景资源到 `public/scenes/`）
3. `pnpm dev` 或 `pnpm build && pnpm start`
4. 首次启动自动跑 Drizzle migrations + seed 默认类别

回滚：删除 `data/focus.db` 即恢复初始状态（备份目录里有副本）。

## Open Questions

V1 范围内无悬而未决项 —— grill 阶段已穷尽。以下记录为"V2 触发条件"，避免重新讨论：

- 当场景超过 8 个时是否需要"场景搜索/分类"？→ 触发后再说
- Streak 是否要"补救日"（允许漏一天不断 streak）？→ 用了再说
- 类别图标选择器（emoji/lucide）→ V2 起步项
- 默认时长之外的设置项（响铃音量、是否启用动效）→ V2
- 移动端 PWA 安装 → V2
- 自动备份策略（每日 cron 复制 db）→ 上云时一起处理
