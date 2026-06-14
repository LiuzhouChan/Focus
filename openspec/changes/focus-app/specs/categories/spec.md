## ADDED Requirements

### Requirement: 类别 CRUD
系统 SHALL 允许用户在类别管理视图中创建、查看、修改、删除自定义类别；类别字段包含 `id`、`name`(必填)、`color`(hex 字符串)、`sort_order`(整数)、`created_at`、`deleted_at`(可空)。

#### Scenario: 创建新类别
- **WHEN** 用户在类别管理视图填入名称"复盘"、选择颜色 `#6366f1`，点击"添加"
- **THEN** 后端 SHALL 通过 `POST /api/categories` 创建一条记录：`name='复盘'`、`color='#6366f1'`、`sort_order=MAX(sort_order)+1`、`created_at=NOW()`、`deleted_at=NULL`
- **AND** 该类别立即出现在类别列表中

#### Scenario: 重命名类别
- **WHEN** 用户将"学习"类别重命名为"自学"，前端调用 `PATCH /api/categories/:id`
- **THEN** 后端 SHALL 更新 `name` 字段
- **AND** 所有历史 session 因外键引用自动显示新名称（无数据迁移）

#### Scenario: 修改类别颜色
- **WHEN** 用户修改类别颜色并保存
- **THEN** 后端 SHALL 更新 `color` 字段
- **AND** 所有依赖该颜色渲染的位置（饼图、列表标签、快捷按钮）立即反映新色

### Requirement: 默认类别 Seed
系统 SHALL 在首次启动时（数据库为空）自动 seed 至少 4 个默认类别：学习、工作、阅读、锻炼；后续启动不重复 seed。

#### Scenario: 首次启动 seed
- **GIVEN** `data/focus.db` 不存在或 `categories` 表为空
- **WHEN** 应用启动并跑完 migrations
- **THEN** 系统 SHALL 插入这 4 个默认类别，颜色由开发预设
- **AND** 用户立即能选择其中任一开始专注

#### Scenario: 非首次启动不重复 seed
- **GIVEN** `categories` 表已有任意行
- **WHEN** 应用再次启动
- **THEN** 系统 SHALL 跳过 seed 步骤

### Requirement: 类别必填
系统 SHALL 强制每条专注会话关联一个未被软删除的类别；不允许 NULL，不允许引用已归档类别（除历史记录外）。

#### Scenario: 数据库 NOT NULL 约束
- **WHEN** 检查 `sessions` 表 schema
- **THEN** `category_id` 列 SHALL 声明为 `NOT NULL` 且外键引用 `categories.id`

#### Scenario: 启动专注时类别下拉不显示已归档
- **WHEN** 类别选择 UI 加载列表
- **THEN** 系统 SHALL 仅显示 `deleted_at IS NULL` 的类别
- **AND** 已归档类别不出现在选择项中

### Requirement: 软删除与归档
系统 SHALL 通过设置 `deleted_at` 时间戳的方式删除类别，**不真正删除数据库行**；被软删除的类别在历史 session 中仍可见，标记为"已归档"。

#### Scenario: 删除类别
- **WHEN** 用户在类别管理视图删除"阅读"类别
- **THEN** 后端 SHALL `UPDATE categories SET deleted_at = NOW() WHERE id = ?`
- **AND** 该类别从开始专注的选择列表中消失
- **AND** 历史中所有 `category_id` 指向该类别的 session 仍可正常显示，名称末尾追加"（已归档）"标识

### Requirement: 清空已归档类别
系统 SHALL 提供一个"清空已归档类别"操作，仅删除"已软删除 AND 无任何 session 引用"的类别行；执行前必须二次确认。

#### Scenario: 清空仅删除无引用的归档类别
- **GIVEN** 类别 A 已软删除，且至今有 30 条 session 引用它
- **AND** 类别 B 已软删除，无任何 session 引用
- **WHEN** 用户点击"清空已归档"，在确认弹窗中点击"确认"
- **THEN** 后端 SHALL 仅 DELETE 类别 B
- **AND** 类别 A 保留（继续作为历史 session 的 archived 引用）
- **AND** 响应中返回"已清理 1 个类别"

#### Scenario: 必须二次确认
- **WHEN** 用户点击"清空已归档"
- **THEN** 系统 SHALL 弹出确认对话框说明"此操作不可撤销"
- **AND** 用户必须主动点击"确认"按钮才会发起 DELETE 请求

### Requirement: 基于最近 30 天的频率排序
系统 SHALL 按"最近 30 天该类别被使用的 session 数（含 completed 与 abandoned）"降序排列类别，用于专注画布上的快捷按钮选择。

#### Scenario: 频率查询窗口
- **WHEN** 系统计算类别频率
- **THEN** 查询 SHALL 限定为 `sessions.start_at >= NOW() - 30 days` 且 `categories.deleted_at IS NULL`
- **AND** 按 session count 降序、count 相同时按 `categories.created_at` 升序作为次序

#### Scenario: 新类别 30 天内无 session
- **GIVEN** 用户刚创建新类别"复盘"，无任何 session
- **WHEN** 计算频率排序
- **THEN** 该类别 SHALL 排在所有有 session 的类别之后
- **AND** 仍出现在"更多…"弹层中

### Requirement: Top 3 快捷 + 更多弹层
专注画布 SHALL 将频率前 3 的类别以快捷按钮直接显示；其余类别收进"更多…"弹层，弹层中也按频率降序排列。

#### Scenario: 用户已有 5 个活跃类别
- **GIVEN** 用户有 5 个活跃类别，按 30 天频率排序为 [A:20, B:15, C:8, D:3, E:0]
- **WHEN** 用户进入专注画布
- **THEN** 系统 SHALL 在快捷区显示 A、B、C 三个按钮
- **AND** 提供"更多…"按钮，点击后弹层显示 [D, E]

#### Scenario: 用户只有 2 个活跃类别
- **GIVEN** 用户只有 2 个活跃类别
- **WHEN** 用户进入专注画布
- **THEN** 系统 SHALL 显示这 2 个快捷按钮，不显示"更多…"按钮

### Requirement: 单选约束
系统 SHALL 限制每条会话只关联一个类别；不支持多标签。

#### Scenario: 类别选择 UI 强制单选
- **WHEN** 用户在类别选择 UI 点击新类别
- **THEN** 之前选中的类别 SHALL 自动取消选中
- **AND** `sessions.category_id` 始终为单个外键，不存在中间表
