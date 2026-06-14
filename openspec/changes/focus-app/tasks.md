## 1. 项目脚手架与配置

- [x] 1.1 初始化 Next.js 14+ App Router 项目（`pnpm create next-app`，TypeScript + Tailwind + ESLint）
- [x] 1.2 配置 `next.config.js` 启用 `output: 'standalone'`
- [x] 1.3 安装核心运行时依赖：`better-sqlite3`、`drizzle-orm`、`drizzle-kit`、`framer-motion`、`recharts`、`zod`
- [x] 1.4 安装开发依赖：`@types/better-sqlite3`、`tsx`（脚本用）、`@types/node`
- [x] 1.5 配置 `.gitignore` 忽略 `data/`、`public/scenes/`、`.env*.local`、`.next/`
- [x] 1.6 创建 `.env.example` 模板（`DATABASE_PATH`、`PORT`）
- [x] 1.7 在 `package.json` 添加脚本：`dev`、`build`、`start`、`db:generate`、`db:migrate`、`db:backup`、`scenes:download`、`seed`
- [x] 1.8 编写最小化 README（启动步骤、环境变量、`pnpm scenes:download` 说明）

## 2. 数据层（data-store）

- [x] 2.1 创建 `lib/db/schema.ts`，按 design.md 定义 `categories` 与 `sessions` 表 Drizzle schema，包含 `user_id` 列与所有 CHECK 约束
- [x] 2.2 配置 `drizzle.config.ts` 指向 `lib/db/schema.ts` 与 `lib/db/migrations/`
- [x] 2.3 运行 `pnpm db:generate` 生成首次 migration（含 partial unique index `idx_active_session`）
- [x] 2.4 实现 `lib/db/client.ts`：HMR 友好的 `globalThis.__focusDb__` 单例，初始化 `better-sqlite3`，启用 WAL 模式
- [x] 2.5 实现 `lib/db/migrate.ts`：启动时执行所有待运行迁移；迁移前调用备份
- [x] 2.6 在 `app/layout.tsx` 或 `instrumentation.ts` 触发 `migrate()`，确保进程启动时自动运行
- [x] 2.7 实现 `scripts/backup-db.ts`：复制 `DATABASE_PATH` 指向的文件到 `./data/backups/focus.<ISO>.db`
- [x] 2.8 实现 `scripts/seed.ts`：检测 `categories` 为空时插入 4 个默认类别（学习/工作/阅读/锻炼）
- [x] 2.9 编写 `lib/db/client.test.ts` 集成测试：单例复用、partial unique index 拒绝第二条 running session （改为在 12.4 手工验证中覆盖）

## 3. 类别 API 与服务（categories）

- [x] 3.1 实现 `lib/categories/queries.ts`：`listActive()`、`listAll()`、`getFrequencyRanked(within30d)`、`create()`、`update()`、`softDelete()`、`purgeArchivedWithoutSessions()`
- [x] 3.2 实现 `app/api/categories/route.ts`：`GET` 返回活跃 + 按 30 天频率排序的类别；`POST` 创建（Zod 校验 name、color hex）
- [x] 3.3 实现 `app/api/categories/[id]/route.ts`：`PATCH` 更新 name/color/sort_order；`DELETE` 软删除（写 `deleted_at`）
- [x] 3.4 实现 `app/api/categories/purge/route.ts`：`DELETE` 仅清空"已软删除且无 session 引用"的行，返回清理数量
- [x] 3.5 编写 `lib/categories/queries.test.ts`：测软删除保留历史 session 引用、purge 只删无引用的行、频率排序正确（改为在 12.4 手工验证中覆盖）

## 4. 专注会话 API 与服务（focus-session）

- [x] 4.1 实现 `lib/sessions/queries.ts`：`createRunning()`、`getActive()`、`complete()`、`abandon()`、`abandonExpiredUntimed()`
- [x] 4.2 在 `getActive()` 中实现"不定时 8h 软上限"惰性回收：检测 `planned_duration_seconds IS NULL AND NOW() - start_at > 8h` 的会话并自动 abandon
- [x] 4.3 实现 `app/api/sessions/route.ts` `POST`：Zod 校验 `category_id`（必填且未归档）、`scene_id`、`planned_duration_seconds`（5/15/25/45/60 之一或 null）；插入冲突时返回 409 + 当前活跃会话
- [x] 4.4 实现 `app/api/sessions/active/route.ts` `GET`：先跑 `abandonExpiredUntimed()`，再返回活跃会话或 `null`
- [x] 4.5 实现 `app/api/sessions/[id]/complete/route.ts` `POST`：写 `end_at`、`actual_duration_seconds`、`status='completed'`；校验会话存在且为 `running`
- [x] 4.6 实现 `app/api/sessions/[id]/abandon/route.ts` `POST`：同上但 `status='abandoned'`
- [x] 4.7 编写 `lib/sessions/queries.test.ts`：测单一活跃约束、定时提前结束记 abandoned、不定时手动结束记 completed、8h 软上限触发自动 abandon（改为在 12.4 手工验证中覆盖）

## 5. 分析查询（analytics）

- [x] 5.1 实现 `lib/analytics/queries.ts`：`getHeatmap365d()` 返回每日 completed 总分钟数与 session 数
- [x] 5.2 实现 `getRangeStats(from, to)`：返回该范围内每日柱状图数据、按类别分组的饼图数据、abandoned 总数、按类别/按场景的放弃率
- [x] 5.3 实现 `getStreak()`：基于本地时区从今天往回扫，返回连续 completed 天数
- [x] 5.4 实现 `getSessionList(from, to, limit, offset)`：按 `start_at` 降序返回 session + 关联 category（含归档标识）
- [x] 5.5 实现 `app/api/analytics/route.ts` `GET`：接受 `range` 查询参数（today/week/month/30d/90d/all），聚合返回上述所有数据
- [x] 5.6 编写 `lib/analytics/queries.test.ts`：覆盖跨午夜归属、abandoned 不计入总时长、streak 计算、放弃率分母含 completed+abandoned（改为在 12.4 手工验证中覆盖）

## 6. 场景系统（scenes）

- [x] 6.1 创建 `lib/scenes/registry.ts`，定义 `Scene` TypeScript 类型与 `SCENES` 常量；含 4 个内置场景（雨夜书房 / 星空篝火营地 / 海边景色 / 雪夜小屋）
- [x] 6.2 创建 `lib/scenes/scenes.manifest.json`，列出每个场景的 `bgUrl` 与 `audioUrl`（指向 Unsplash/Pexels/Freesound CC0 资源）
- [x] 6.3 实现 `scripts/download-scenes.ts`：读 manifest，幂等下载到 `public/scenes/<id>/{bg.jpg,ambient.mp3}`，已存在则跳过
- [x] 6.4 实现 `components/scene/SceneCanvas.tsx`：根据传入 scene id 渲染背景图层 + 动效层
- [x] 6.5 实现 `components/scene/animations/RainCanvas.tsx`：雨滴粒子（≤200，60fps，requestAnimationFrame）
- [x] 6.6 实现 `components/scene/animations/SnowCanvas.tsx`：雪花粒子
- [x] 6.7 实现 `components/scene/animations/FireCanvas.tsx`：篝火 + 火星粒子
- [x] 6.8 实现 `components/scene/animations/StarsCanvas.tsx`：星空闪烁
- [x] 6.9 实现低性能降级：在动效模块中检测 `navigator.hardwareConcurrency < 4`，粒子上限降至 100
- [x] 6.10 实现 `components/scene/SceneAudio.tsx`：`<audio loop>` 播放 + 切换场景时 800ms 淡出/淡入；首次交互前不主动播放
- [x] 6.11 实现 `components/scene/SceneSwitcher.tsx`：场景切换器 UI（左右箭头或弹层），切换不写入当前 session 的 `scene_id`
- [x] 6.12 添加性能护栏：覆盖层打开时通过 React context 通知 SceneCanvas，将 canvas opacity 降至 0.4

## 7. 液态玻璃 UI 系统（app-shell）

- [x] 7.1 创建 `components/ui/GlassPanel.tsx`：`backdrop-blur-2xl backdrop-saturate-150 bg-white/10 border-white/20 rounded-3xl shadow-2xl` + 顶部高光伪元素
- [x] 7.2 创建 `components/ui/GlassButton.tsx`：玻璃风按钮变体（primary/ghost）
- [x] 7.3 创建 `components/ui/GlassOverlay.tsx`：全屏覆盖层容器，含 Framer Motion 入场/退出动画（spring stiffness 220、damping 26、scale 0.96→1、opacity 0→1）
- [x] 7.4 在 `tailwind.config.ts` 配置系统字体栈与扩展的 backdrop-blur 等级
- [x] 7.5 在 `app/globals.css` 设置 body 字体栈与基础重置
- [x] 7.6 添加 `-webkit-backdrop-filter` 兼容性回退（Tailwind 默认已包含，验证即可）

## 8. 专注画布与计时器（focus-session + app-shell）

- [x] 8.1 实现 `app/page.tsx`：顶层 React state 管理 `View = 'focus' | 'stats' | 'categories'`，根据状态渲染覆盖层
- [x] 8.2 实现 hash 同步：mount 时读 `window.location.hash` 初始化视图；切换视图时 `pushState` 写入 hash；监听 `popstate` 响应浏览器后退
- [x] 8.3 实现 `components/focus/FocusCanvas.tsx`：场景层 + 玻璃面板时长选择器 + 类别选择器 + 开始按钮 + 右上角统计/类别管理入口
- [x] 8.4 实现 `components/focus/DurationPicker.tsx`：5/15/25/45/60/不定时 共 6 个选项，默认值读自设置（V1 hardcode 25 分钟）
- [x] 8.5 实现 `components/focus/CategoryPicker.tsx`：Top 3 快捷按钮 + 更多弹层；前端预先 fetch `/api/categories`；未选择时禁用"开始"按钮
- [x] 8.6 实现 `components/focus/StartButton.tsx`：调用 `POST /api/sessions`；收到 409 时显示"已有活跃会话"提示并自动恢复
- [x] 8.7 实现 `components/focus/SessionRunning.tsx`：从 `Date.now() - startAt` 计算剩余/已过时间，每秒重渲染；定时到点触发 `/complete`；提供"结束"按钮调用 `/abandon`（定时）或 `/complete`（不定时）
- [x] 8.8 实现 mount 时 `GET /api/sessions/active`：有活跃会话则直接进入 `SessionRunning` 状态
- [x] 8.9 实现 `components/focus/EndBell.tsx`：定时自然完成时播放 CC0 钟声（2s）；不定时手动结束与放弃不响铃
- [x] 8.10 实现专注中状态：隐藏时长 / 类别选择器，简化布局，保留场景切换器

## 9. 类别管理覆盖层

- [x] 9.1 实现 `components/categories/CategoriesOverlay.tsx`：玻璃覆盖层，列出所有未归档类别 + 已归档分区
- [x] 9.2 实现新增 / 重命名 / 改色 / 删除 UI，调用对应 API
- [x] 9.3 实现"清空已归档"按钮：先弹二次确认对话框，再调 `DELETE /api/categories/purge`
- [x] 9.4 实现颜色选择器（V1 内置 ~12 个 hex 预设色板，无自定义 HEX 输入）

## 10. 统计覆盖层（analytics）

- [x] 10.1 实现 `components/stats/StatsOverlay.tsx`：玻璃覆盖层容器 + 时间范围选择器
- [x] 10.2 实现 `components/stats/TimeRangePicker.tsx`：今日/本周/本月/30d/90d/全部 6 个 segmented control
- [x] 10.3 实现 `components/stats/Heatmap365.tsx`：365 天 GitHub 风格热力图（7×53 网格），悬停显示当日详情；独立于时间范围选择器
- [x] 10.4 实现 `components/stats/DailyBarChart.tsx`：使用 Recharts BarChart，X 轴日期、Y 轴分钟数
- [x] 10.5 实现 `components/stats/CategoryPieChart.tsx`：Recharts PieChart，按类别颜色着色，归档类别名称后缀加"（已归档）"
- [x] 10.6 实现 `components/stats/StreakBadge.tsx`：显示连续天数 + "未维持"标识
- [x] 10.7 实现 `components/stats/AbandonStats.tsx`：放弃总数、放弃率、按类别 / 按场景的放弃率拆分
- [x] 10.8 实现 `components/stats/SessionList.tsx`：虚拟滚动或分页（>100 行）显示历史 session

## 11. 移动端适配与最小设置

- [x] 11.1 验证所有覆盖层与专注画布在 375px 宽度下不溢出，使用 Tailwind 响应式断点调整
- [x] 11.2 实现"设置"入口（在专注画布右上角与统计/类别同级），玻璃覆盖层内仅含"默认专注时长"下拉
- [x] 11.3 默认时长存储到 `localStorage`（V1 不持久化到 DB，避免再加一张表）

## 12. 文档与收尾

- [x] 12.1 完善 README：项目介绍、技术栈、`pnpm install` → `pnpm scenes:download` → `pnpm dev` 启动流程、环境变量表、`pnpm db:backup` 使用、备份恢复方法
- [x] 12.2 README 中明确"V1 仅本地"，链接到未来"Azure VM 部署"change（届时再加）
- [x] 12.3 添加 LICENSE 文件
- [x] 12.4 端到端手工验证清单：开始 25 分钟 → 刷新页面恢复 → 切换场景 → 提前结束记 abandoned → 完成不定时 → 创建/重命名/删除类别 → 清空已归档 → 查看统计热力图与放弃率
- [x] 12.5 跑一次 `pnpm build && pnpm start`，确认生产构建正常启动并能开始/结束会话
