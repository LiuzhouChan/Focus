## ADDED Requirements

### Requirement: 365 天热力图
系统 SHALL 在统计视图中显示一个最近 365 天的 GitHub 风格热力图，每格代表一天，颜色深浅按当日 `completed` session 总时长分级。

#### Scenario: 热力图渲染
- **WHEN** 用户打开统计视图
- **THEN** 系统 SHALL 渲染一个 7 行 × 53 列的网格（按周排列），覆盖从今天往前 365 天的每一天
- **AND** 每格颜色按当日 completed session 总分钟数映射到 5 级（0 / 1-30 / 31-60 / 61-120 / 120+）

#### Scenario: 热力图始终是 365 天，不受时间范围选择器影响
- **GIVEN** 时间范围选择器当前选择"本周"
- **WHEN** 用户查看热力图
- **THEN** 热力图 SHALL 仍显示完整 365 天，与时间范围选择器解耦

#### Scenario: 鼠标悬停显示当日详情
- **WHEN** 用户将鼠标悬停在热力图任一格上
- **THEN** 系统 SHALL 显示该日期、completed 总分钟数、session 数

### Requirement: 时间范围选择器
系统 SHALL 提供一个时间范围选择器，包含预设：今日 / 本周 / 本月 / 最近 30 天 / 最近 90 天 / 全部；选择会影响除热力图外的所有图表与列表。

#### Scenario: 切换时间范围更新所有依赖图表
- **GIVEN** 当前时间范围为"本周"
- **WHEN** 用户切换到"最近 30 天"
- **THEN** 每日柱状图、类别饼图、session 列表、Streak、abandoned 统计 SHALL 全部基于新范围重新计算与渲染
- **AND** 热力图 SHALL 不受影响

### Requirement: 每日专注时长柱状图
系统 SHALL 在统计视图中显示一个柱状图，X 轴为日期，Y 轴为当日 completed 总分钟数；范围由时间范围选择器决定。

#### Scenario: 选择本周显示 7 根柱
- **WHEN** 时间范围为"本周"
- **THEN** 柱状图 SHALL 显示从本周第一天到今天的每天一根柱

### Requirement: 按类别的专注占比饼图
系统 SHALL 在统计视图中显示一个饼图（或环形图），按类别展示 completed session 时长占比。

#### Scenario: 按类别分组
- **WHEN** 时间范围内的 completed sessions 按 `category_id` 分组
- **THEN** 饼图 SHALL 显示每个类别一个扇区，扇区角度按 `SUM(actual_duration_seconds)` 占比
- **AND** 扇区颜色取该类别的 `color` 字段
- **AND** 已归档类别在饼图中标签后追加"（已归档）"

### Requirement: Streak 连续天数
系统 SHALL 计算并显示用户的"当前连续专注天数"（streak），定义为：从今天往前，连续每天至少有 1 条 completed session 的天数。

#### Scenario: 计算今日 streak
- **GIVEN** 用户最近 5 天每天都有至少 1 条 completed session，再往前一天没有
- **WHEN** 用户查看统计视图
- **THEN** 系统 SHALL 显示 `Streak: 5 天`

#### Scenario: 今天无任何 completed session
- **GIVEN** 用户昨天有 completed session，今天还没有
- **WHEN** 用户查看 streak
- **THEN** 系统 SHALL 显示当前未中断的 streak（仍包含昨天为最后一天），但前缀标识为"未维持"
- **AND** 若今天结束（次日 0 点）仍无 session，则次日 streak 归零

### Requirement: 放弃率分析
系统 SHALL 在统计视图中单独展示放弃（abandoned）相关指标，包括：abandoned 总数、abandoned 占比、按类别拆分的放弃率、按场景拆分的放弃率。

#### Scenario: abandoned 不计入总专注时长
- **GIVEN** 时间范围内有 10 条 completed session 共 250 分钟，3 条 abandoned 共 30 分钟
- **WHEN** 系统计算"总专注时长"指标
- **THEN** 显示 250 分钟（不含 abandoned 的 30 分钟）

#### Scenario: 按类别拆分放弃率
- **GIVEN** 时间范围内"学习"类别有 8 completed + 4 abandoned
- **WHEN** 系统计算该类别放弃率
- **THEN** 显示放弃率 = 4 / (8 + 4) = 33.3%

#### Scenario: 按场景拆分放弃率
- **GIVEN** 时间范围内"雨夜书房"场景有 5 completed + 1 abandoned
- **WHEN** 系统计算该场景放弃率
- **THEN** 显示放弃率 = 1 / (5 + 1) = 16.7%

### Requirement: Session 列表
系统 SHALL 在统计视图中提供一个按时间倒序的 session 列表，每行显示：日期时间、类别（含归档标识）、场景、计划时长、实际时长、状态（completed/abandoned）。

#### Scenario: 列表分页/虚拟滚动
- **WHEN** 时间范围"全部"且 session 总数超过 100
- **THEN** 列表 SHALL 使用虚拟滚动或分页，避免一次性渲染所有 DOM

### Requirement: 时区处理
系统 SHALL 使用浏览器本地时区计算所有"日期归属"，不做 UTC 转换。

#### Scenario: 跨午夜的 session 归属
- **GIVEN** 一条 session `start_at = 2026-01-15 23:30`、`end_at = 2026-01-16 00:15`、`status = 'completed'`
- **WHEN** 系统将其归入日期统计
- **THEN** 该 session SHALL 完整归入 `start_at` 的日期（即 2026-01-15）
