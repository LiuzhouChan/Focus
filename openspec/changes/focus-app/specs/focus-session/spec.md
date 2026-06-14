## ADDED Requirements

### Requirement: 启动专注会话
系统 SHALL 允许用户开始一个新的专注会话，会话起始时间（`start_at`）由后端在写入数据库的瞬间生成，作为整个会话计时的唯一真相之源。

#### Scenario: 选择预设时长并开始
- **WHEN** 用户在主界面选择 `25 分钟`，选择一个类别，点击"开始"
- **THEN** 后端创建一条 `sessions` 记录：`planned_duration_seconds = 1500`、`category_id = <selected>`、`scene_id = <current>`、`start_at = NOW()`、`status = 'running'`
- **AND** 返回该 session 的完整对象给前端
- **AND** 前端进入专注画布状态，倒计时从 25:00 开始递减

#### Scenario: 选择不定时模式并开始
- **WHEN** 用户选择"不定时"并点击"开始"
- **THEN** 后端创建会话：`planned_duration_seconds = NULL`、其余字段同上
- **AND** 前端显示"已专注 00:00"并向上正计时

#### Scenario: 未选择类别就尝试开始
- **WHEN** 用户未选择类别就点击"开始"
- **THEN** 前端 SHALL 阻止提交并高亮类别选择区域
- **AND** 后端 SHALL 在 `category_id IS NULL` 时返回 400 错误（双重防护）

### Requirement: 单一活跃会话约束
系统 SHALL 在任意时刻最多只允许存在一个 `status = 'running'` 的会话，该约束在数据库层强制实现，不依赖应用层校验。

#### Scenario: 已有活跃会话时再次开始
- **WHEN** 数据库已存在一条 `status = 'running'` 的会话，且用户尝试再次 `POST /api/sessions`
- **THEN** 后端 SHALL 返回 409 Conflict，响应体包含当前活跃会话
- **AND** 数据库层的 partial unique index `WHERE status = 'running'` 拒绝该插入

### Requirement: 会话恢复
系统 SHALL 在用户刷新页面或重新打开标签页时，自动检测并恢复进行中的会话状态，无需用户重新操作。

#### Scenario: 刷新页面后恢复倒计时
- **GIVEN** 用户在 `10:23:00` 开始了 25 分钟专注会话
- **WHEN** 用户在 `10:30:00` 刷新页面
- **THEN** 前端 SHALL 调用 `GET /api/sessions/active` 获取活跃会话
- **AND** 渲染剩余时间为 `25:00 - 7:00 = 18:00`
- **AND** 自动恢复对应场景的背景图、音频、动效

#### Scenario: 无活跃会话时返回空
- **WHEN** 数据库中没有 `status = 'running'` 的会话且前端调用 `GET /api/sessions/active`
- **THEN** 后端 SHALL 返回 200 与 `null`
- **AND** 前端进入"待开始"状态

### Requirement: 自然完成定时会话
系统 SHALL 在定时会话到达 `start_at + planned_duration_seconds` 时刻后允许用户完成会话；完成时记录实际持续时长，并将状态置为 `completed`。

#### Scenario: 定时到点用户点击完成
- **GIVEN** 一个 25 分钟会话已运行满 25:00
- **WHEN** 前端检测到倒计时归零并触发完成动作，调用 `POST /api/sessions/:id/complete`
- **THEN** 后端 SHALL 更新该会话：`end_at = NOW()`、`actual_duration_seconds = end_at - start_at`、`status = 'completed'`
- **AND** 前端播放响铃音并显示完成统计

### Requirement: 提前结束定时会话标记为放弃
系统 SHALL 将"用户在定时会话到达计划时长前主动结束"的情形记录为 `status = 'abandoned'`，并保留实际持续时长用于后续分析。

#### Scenario: 25 分钟会话在第 10 分钟被结束
- **GIVEN** 一个 25 分钟会话已运行 10:00
- **WHEN** 用户点击"放弃"按钮，前端调用 `POST /api/sessions/:id/abandon`
- **THEN** 后端 SHALL 更新该会话：`end_at = NOW()`、`actual_duration_seconds ≈ 600`、`status = 'abandoned'`
- **AND** 该会话在统计的"总专注时长"中不计入，但在"放弃记录"中保留

### Requirement: 不定时会话手动结束记为完成
系统 SHALL 将"用户手动结束不定时会话"的情形记录为 `status = 'completed'`，因为不定时模式没有预设目标。

#### Scenario: 不定时会话运行 45 分钟后被结束
- **GIVEN** 一个不定时会话（`planned_duration_seconds IS NULL`）已运行 45:00
- **WHEN** 用户点击"结束"，前端调用 `POST /api/sessions/:id/complete`
- **THEN** 后端 SHALL 更新会话：`end_at = NOW()`、`actual_duration_seconds ≈ 2700`、`status = 'completed'`

### Requirement: 不定时会话 8 小时软上限
系统 SHALL 强制不定时会话的实际持续时长不超过 8 小时；超时会话自动转为 `abandoned` 状态以保护数据完整性。

#### Scenario: 超过 8 小时的不定时会话被惰性回收
- **GIVEN** 一个不定时会话 `start_at = 10:00`，截至当前已 9 小时未结束
- **WHEN** 用户重新打开应用，触发 `GET /api/sessions/active`
- **THEN** 后端 SHALL 检测到 `NOW() - start_at > 8h` 的活跃不定时会话
- **AND** 自动将其更新为 `end_at = start_at + 8h`、`actual_duration_seconds = 28800`、`status = 'abandoned'`
- **AND** 接口返回 `null`（无活跃会话）

### Requirement: 会话数据完整性
系统 SHALL 保证每条会话记录包含足以支撑后续分析的全部字段，且字段在写入后不可篡改（除完成 / 放弃事件外）。

#### Scenario: 会话字段最小集合
- **WHEN** 任意会话被持久化
- **THEN** 该记录 MUST 至少包含字段：`id`, `user_id`(默认 1), `category_id`(NOT NULL), `scene_id`(TEXT, 引用注册表 id), `planned_duration_seconds`(可空), `actual_duration_seconds`(完成后填), `start_at`, `end_at`(可空), `status`(running/completed/abandoned), `created_at`
