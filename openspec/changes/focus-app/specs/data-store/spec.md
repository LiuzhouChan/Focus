## ADDED Requirements

### Requirement: SQLite 持久化
系统 SHALL 使用 `better-sqlite3` 作为本地 SQLite 数据库驱动；数据库文件路径默认 `./data/focus.db`，可通过 `DATABASE_PATH` 环境变量覆盖。

#### Scenario: 默认数据库路径
- **GIVEN** 环境变量 `DATABASE_PATH` 未设置
- **WHEN** 应用启动
- **THEN** 系统 SHALL 在 `./data/focus.db` 打开或创建数据库
- **AND** 如 `./data/` 目录不存在则自动创建

#### Scenario: 自定义数据库路径
- **GIVEN** 环境变量 `DATABASE_PATH=/var/lib/focus/focus.db`
- **WHEN** 应用启动
- **THEN** 系统 SHALL 在 `/var/lib/focus/focus.db` 打开或创建数据库

### Requirement: Drizzle ORM 与 schema-as-code
系统 SHALL 使用 Drizzle ORM 定义 schema、执行查询、生成迁移；schema 定义文件位于 `lib/db/schema.ts`。

#### Scenario: Schema 推导 TS 类型
- **WHEN** 应用代码需要 Session / Category 的类型定义
- **THEN** 类型 SHALL 从 Drizzle schema 自动推导（`typeof sessions.$inferSelect`）
- **AND** 不存在手写的、与 schema 不同步的 TypeScript 类型

### Requirement: 自动迁移
系统 SHALL 在应用启动时自动执行所有待运行的 Drizzle migrations；migrate 之前自动备份当前数据库文件。

#### Scenario: 启动时检测并运行待执行的迁移
- **GIVEN** `lib/db/migrations/` 目录有新的迁移文件未运行
- **WHEN** 应用启动
- **THEN** 系统 SHALL 在打开数据库连接后立即运行待执行的迁移
- **AND** 在运行迁移前 SHALL 先将当前 db 文件复制一份到 `./data/backups/focus.<timestamp>.db`

#### Scenario: 无待执行迁移时跳过
- **WHEN** 应用启动且所有迁移已运行
- **THEN** 系统 SHALL 跳过迁移与备份步骤

### Requirement: 数据库连接生命周期
系统 SHALL 使用进程级单例管理 better-sqlite3 连接；开发环境（Next.js HMR）使用全局变量持有以避免热重载时连接泄漏。

#### Scenario: 开发环境 HMR 单例
- **WHEN** Next.js 开发服务器发生热重载，`lib/db/client.ts` 模块被重新求值
- **THEN** 系统 SHALL 复用挂在 `globalThis.__focusDb__` 上的现有连接
- **AND** 不创建新连接

#### Scenario: 生产环境模块单例
- **WHEN** 生产环境首次访问 db 客户端
- **THEN** 系统 SHALL 创建单一连接并缓存到模块作用域
- **AND** 后续所有访问复用该连接

### Requirement: 核心表结构
数据库 SHALL 至少包含三个核心表：`sessions`、`categories`、`scenes`（或在代码侧维护场景而不用表）；表结构需要预留 `user_id` 列以支持未来多用户扩展。

#### Scenario: sessions 表结构
- **WHEN** 检查 `sessions` 表
- **THEN** 该表 SHALL 包含字段：`id` (INTEGER PRIMARY KEY)、`user_id` (INTEGER NOT NULL DEFAULT 1)、`category_id` (INTEGER NOT NULL REFERENCES categories(id))、`scene_id` (TEXT NOT NULL)、`planned_duration_seconds` (INTEGER NULL)、`actual_duration_seconds` (INTEGER NULL)、`start_at` (INTEGER NOT NULL, unix ms)、`end_at` (INTEGER NULL, unix ms)、`status` (TEXT NOT NULL CHECK status IN ('running','completed','abandoned'))、`created_at` (INTEGER NOT NULL DEFAULT NOW)

#### Scenario: categories 表结构
- **WHEN** 检查 `categories` 表
- **THEN** 该表 SHALL 包含字段：`id` (INTEGER PRIMARY KEY)、`user_id` (INTEGER NOT NULL DEFAULT 1)、`name` (TEXT NOT NULL)、`color` (TEXT NOT NULL, hex)、`sort_order` (INTEGER NOT NULL DEFAULT 0)、`created_at` (INTEGER NOT NULL DEFAULT NOW)、`deleted_at` (INTEGER NULL)

### Requirement: 单一活跃会话数据库约束
数据库 SHALL 通过 partial unique index 在数据层强制"任意时刻最多一个 `status = 'running'` 的 session"。

#### Scenario: Partial unique index 存在
- **WHEN** 检查 sessions 表的索引
- **THEN** SHALL 存在索引：`CREATE UNIQUE INDEX idx_active_session ON sessions(user_id) WHERE status = 'running'`

#### Scenario: 应用层 bug 导致并发插入也被拦截
- **GIVEN** 数据库已有一条 `status = 'running'` 的 session
- **WHEN** 代码尝试插入第二条 running session
- **THEN** SQLite SHALL 抛出唯一约束错误
- **AND** API 层将其转为 HTTP 409 Conflict

### Requirement: 备份命令
系统 SHALL 提供 `pnpm db:backup` 命令，一键将当前 db 文件复制到 `./data/backups/focus.<ISO-timestamp>.db`。

#### Scenario: 手动备份成功
- **WHEN** 用户在项目根目录运行 `pnpm db:backup`
- **THEN** 系统 SHALL 在 `./data/backups/` 目录创建一份带时间戳的副本
- **AND** 输出实际路径到 stdout

### Requirement: 环境变量配置
系统 SHALL 通过环境变量驱动所有运行时可变配置；不硬编码端口、数据库路径、监听地址。

#### Scenario: 端口配置
- **WHEN** 环境变量 `PORT=4000` 被设置
- **THEN** Next.js 服务 SHALL 监听 4000 端口
- **AND** 未设置时默认 3000

#### Scenario: 监听地址
- **WHEN** 应用启动
- **THEN** 系统 SHALL 监听 `0.0.0.0`（依赖 Next.js 默认行为，不通过代码限制为 `127.0.0.1`）

### Requirement: 日志输出策略
系统 SHALL 将所有运行时日志输出到 stdout / stderr，不写入本地日志文件；日志格式为人类可读的纯文本（不强制 JSON）。

#### Scenario: API 请求日志
- **WHEN** 任意 API route 处理请求
- **THEN** 系统 SHALL 通过 `console.log` 输出请求方法、路径、状态码与耗时
- **AND** 不创建或写入任何本地日志文件

### Requirement: Standalone 构建
系统 SHALL 配置 Next.js 启用 `output: 'standalone'`，生产构建产出可独立运行的 `.next/standalone/server.js`。

#### Scenario: 生产构建产物
- **WHEN** 运行 `pnpm build`
- **THEN** 构建 SHALL 产出 `.next/standalone/server.js` 与最小化的依赖目录
- **AND** `pnpm start` 调用 `node .next/standalone/server.js` 即可启动生产服务
