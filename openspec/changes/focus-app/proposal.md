## Why

我需要一个能记录每次专注时长、并把"开始专注"这件事变成一种沉浸式仪式的本地化网页应用。市面上的番茄/专注 app 要么把数据托管在第三方云上、要么把氛围（场景/音效/动效）做得很弱、要么把功能堆得过载。我希望一次性掌控三件事：**数据永久留在本地 SQLite、UI 用 iOS 液态玻璃风格做出真正好看的沉浸感、场景体系可扩展**。V1 只面向我一个人使用（单用户、local-first），但架构上不绑定任何云平台，方便后续作为独立 change 部署到 Azure Linux VM。

## What Changes

V1 范围聚焦在"一个能用、好看、能记录、能分析"的最小完整闭环：

- **专注会话核心**
  - 计时时长选项：5 / 15 / 25 / 45 / 60 分钟 + 不定时
  - 不定时模式 8 小时软上限，超时自动标记 `abandoned`
  - 后端是计时真相之源：`start_at` 持久化到 SQLite，前端用 `Date.now() - start_at` 渲染，刷新页面可恢复进行中会话
  - 会话状态机：`running` → `completed` / `abandoned`
  - 定时模式提前结束 = `abandoned`；不定时模式手动结束 = `completed`
  - 同时只能有一个进行中的 session（数据库唯一约束）
  - 无暂停功能（设计哲学：避免自欺欺人）

- **场景系统（C 全套：背景图 + Canvas 动效 + 环境音）**
  - 场景注册表模式，新增场景 = 加一个文件 + 注册一行
  - 每个场景 = 背景图（CC0 静态图）+ Canvas 粒子动效（雨/雪/篝火/星空）+ 循环环境音
  - V1 内置 4 个场景：雨夜书房 / 星空篝火营地 / 海边景色 / 雪夜小屋
  - 资源策略：代码里只放 manifest，运行 `pnpm scenes:download` 从 CC0 源（Unsplash/Pexels/Freesound）自动下载到 `public/scenes/`
  - 用户可手动替换 `public/scenes/<id>/` 下的图/音文件
  - 同屏最多 2 层玻璃，限制 backdrop-filter 性能开销

- **类别系统**
  - 用户自定义类别：增/删/改，字段含 `name` / `color` / `sort_order` / `created_at` / `deleted_at`
  - **类别必填**：开始专注前必须选一个，启动时 seed 默认类别（学习/工作/阅读/锻炼）
  - **软删除**：删除后历史 session 中仍可见（标为"已归档"），提供"手动清空已归档类别"按钮（带二次确认）
  - **频率排序 UI**：基于最近 30 天 session 数，Top 3 在专注画布上以快捷按钮直接显示，其余收进"更多…"弹层
  - 单选（一条 session 只属一个类别）

- **数据分析**
  - GitHub 风格 365 天热力图（固定一年视图，独立于时间范围选择器）
  - 时间范围选择器：今日 / 本周 / 本月 / 最近 30 天 / 最近 90 天 / 全部
  - 每日柱状图（专注时长）
  - 按类别的占比饼图
  - Streak（连续专注天数）
  - **abandoned 统计**：放弃次数、放弃率，按类别和场景拆分
  - `abandoned` session 不计入"总专注时长"，但单独展示

- **应用外壳（单页 SPA-style）**
  - 三个视图：专注画布（默认）/ 统计 / 类别管理
  - 视图切换通过全屏覆盖层（modal/overlay）实现，**不发生路由跳转**
  - 浏览器 URL 可选用 hash（`#stats` / `#categories`）以支持前进后退
  - iOS 26 液态玻璃设计语言：`backdrop-filter` + 半透明分层 + 大圆角 + Framer Motion 弹性过渡

- **数据持久化**
  - SQLite via `better-sqlite3` + Drizzle ORM
  - 数据库文件路径可通过 `DATABASE_PATH` 环境变量配置（默认 `./data/focus.db`）
  - 启动时自动跑 Drizzle migrations
  - `pnpm db:backup` 命令一键复制 db 文件到 `./data/backups/`

- **启动方式**
  - `pnpm dev` 一键起开发环境
  - `pnpm build && pnpm start` 跑生产构建（Next.js `output: 'standalone'`）
  - 监听 `0.0.0.0`，端口通过 `PORT` 环境变量配置
  - 所有日志输出到 stdout

- **设置（最小版）**
  - 单一可配置项：默认专注时长
  - 专注结束响铃（CC0 钟声占位音）
  - 音量靠浏览器原生音频控件

- **明确不在 V1 范围（推迟到后续 change）**
  - 多用户 / 注册 / 鉴权
  - 云部署（Azure VM / HTTPS / 反向代理）
  - 桌面打包（Tauri / Electron）
  - Docker / Docker Compose（README 文档形式提及，不强制）
  - Postgres 迁移
  - 数据导出（CSV/JSON）—— 直接备份 sqlite 文件即可
  - 类别 icon 选择器、拖拽排序 UI
  - 键盘快捷键、浏览器通知 API、i18n、暗色模式
  - Lottie 动画升级
  - 移动端深度优化（仅保证不破版）
  - 自动化测试覆盖率扩展（V1 只对关键 API route 写少量集成测试）

## Capabilities

### New Capabilities

- `focus-session`: 专注会话的状态机、计时真相之源、active session 唯一性约束、不定时软上限、`completed` / `abandoned` 语义、刷新恢复
- `scenes`: 场景注册表、背景图层、Canvas 粒子动效引擎、环境音循环播放、CC0 资源下载脚本、运行时切换
- `categories`: 自定义类别 CRUD、软删除与归档清空、最近 30 天频率排序、Top 3 快捷 UI 与"更多…"弹层、必填校验
- `analytics`: 365 天热力图、时间范围筛选、每日柱状/类别饼图、Streak、abandoned 维度分析
- `app-shell`: 单页无跳转布局、覆盖层视图切换、iOS 液态玻璃设计系统、Framer Motion 过渡、专注结束响铃
- `data-store`: better-sqlite3 + Drizzle 集成、自动迁移、`DATABASE_PATH` 配置、备份命令、零云依赖

### Modified Capabilities

None — 仓库当前没有任何 `openspec/specs/` 下的既有 capability，本次完全是新建。

## Impact

- **代码**：全新 Next.js 14+ App Router 项目（TypeScript、Tailwind、Drizzle、Framer Motion、Recharts、better-sqlite3），单仓库 monorepo 风格但只有一个 app
- **依赖**：引入上述运行时与开发依赖；选 pnpm 作为包管理器；Node ≥ 20 LTS
- **构建/部署**：本地 dev + production build；`next.config.js` 启用 `output: 'standalone'` 以备未来云部署
- **数据**：新建 `./data/focus.db` SQLite 文件；备份目录 `./data/backups/`；场景资产目录 `public/scenes/<id>/`（gitignore 大文件，由下载脚本拉取）
- **配置**：新增 `.env` 支持 `DATABASE_PATH` / `PORT`
- **现有系统**：无影响 —— 仓库目前只有 OpenSpec 工作流文件，无任何应用代码
- **未来 change 影响面**：架构按"零成本可迁移"准备（env 变量、监听 `0.0.0.0`、stdout 日志、standalone build），后续添加 Azure 部署、auth、多用户时不需要重写核心层
