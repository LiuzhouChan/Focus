## ADDED Requirements

### Requirement: 单页无跳转布局
系统 SHALL 通过单一路由页面（`app/page.tsx`）承载全部功能；所有视图切换通过应用内 state + 覆盖层实现，不触发 Next.js 路由跳转，不导致组件 unmount。

#### Scenario: 三个主视图共存于同一页面
- **WHEN** 用户在三个主视图（专注画布 / 统计 / 类别管理）之间切换
- **THEN** 浏览器 SHALL 不发生页面级跳转
- **AND** 专注画布的场景背景与（如有）正在进行的会话计时持续运行

#### Scenario: 统计覆盖层期间专注计时不中断
- **GIVEN** 用户正在 25 分钟专注会话中
- **WHEN** 用户点击右上角"统计"图标打开统计覆盖层
- **THEN** 计时器 SHALL 继续运行，剩余时间在覆盖层关闭后正确显示
- **AND** 场景音频可继续播放或在覆盖层打开时自动暂停（实现选其一，但 V1 实现 SHALL 不暂停）

### Requirement: Hash 路由用于浏览器前进后退
系统 SHALL 在视图切换时同步更新 `window.location.hash`（如 `#stats`、`#categories`），以支持浏览器前进/后退按钮在视图间导航。

#### Scenario: 切换视图同步 hash
- **WHEN** 用户从专注画布切换到统计
- **THEN** `window.location.hash` SHALL 更新为 `#stats`
- **AND** 该更新使用 `replaceState`/`pushState`，不触发 Next.js 路由

#### Scenario: 浏览器后退按钮关闭覆盖层
- **GIVEN** 用户从专注画布打开了统计覆盖层
- **WHEN** 用户点击浏览器后退按钮
- **THEN** 应用 SHALL 关闭覆盖层并回到专注画布
- **AND** `window.location.hash` 清空

#### Scenario: 直接访问含 hash 的 URL
- **WHEN** 用户在浏览器地址栏直接访问 `/#stats` 或刷新该 URL
- **THEN** 应用启动时 SHALL 读取 `window.location.hash` 并自动打开对应覆盖层

### Requirement: 液态玻璃设计系统
系统 SHALL 实现一套 iOS 26 风格的液态玻璃（Liquid Glass）UI 组件库，至少包含 `<GlassPanel>`、`<GlassButton>`、`<GlassOverlay>` 三个原子组件。

#### Scenario: 玻璃面板视觉规范
- **WHEN** 任意位置使用 `<GlassPanel>`
- **THEN** 该面板 SHALL 应用：`backdrop-filter: blur(40px) saturate(180%)`、半透明白色背景层（`bg-white/10` 或场景适配色）、`border border-white/20`、大圆角（`rounded-3xl` 或更大）、外阴影
- **AND** 顶部 SHALL 有一层从 `white/30` 到 `transparent` 的渐变高光，模拟玻璃边缘折射

#### Scenario: 跨浏览器兼容
- **WHEN** 在 Safari 中渲染玻璃组件
- **THEN** 样式 SHALL 同时提供 `-webkit-backdrop-filter` 前缀

### Requirement: 流体过渡动画
系统 SHALL 使用 Framer Motion 提供 spring 物理动画作为所有视图切换、覆盖层打开/关闭、卡片悬停的默认过渡效果。

#### Scenario: 覆盖层打开使用 spring 动画
- **WHEN** 用户打开统计覆盖层
- **THEN** 系统 SHALL 用 `<motion.div>` 包裹覆盖层
- **AND** 入场动画使用 spring（`stiffness ≈ 220, damping ≈ 26`）
- **AND** 同时叠加缩放（`scale: 0.96 → 1.0`）与不透明度（`opacity: 0 → 1`）变化

### Requirement: 专注画布
专注画布 SHALL 是用户打开应用的默认视图，必须包含：场景层（背景图 + 动效 canvas）、计时器卡片（玻璃面板）、时长选择器、类别选择器（Top 3 快捷 + 更多）、开始/结束按钮、场景切换入口。

#### Scenario: 待开始状态布局
- **WHEN** 无活跃会话
- **THEN** 专注画布 SHALL 显示：当前场景背景与动效、中央或下方的玻璃面板内含时长选项、类别选项、"开始"按钮、右上角统计/类别管理入口、底部或角落的场景切换器

#### Scenario: 专注中状态布局
- **WHEN** 有活跃会话
- **THEN** 专注画布 SHALL 切换为简化布局：突出显示倒计时（或正计时）数字，仅保留"结束"按钮与场景切换器
- **AND** 隐藏时长 / 类别选择器，避免视觉干扰

### Requirement: 专注结束响铃
系统 SHALL 在定时会话自然完成时播放一段简短响铃音（≈2 秒）作为通知。

#### Scenario: 定时到点播放响铃
- **GIVEN** 25 分钟会话倒计时归零
- **WHEN** 系统将该会话标记为 completed
- **THEN** 前端 SHALL 通过 `<audio>` 元素播放一段 CC0 钟声音效

#### Scenario: 不定时手动结束不响铃
- **GIVEN** 不定时会话用户手动结束
- **WHEN** 会话被标记 completed
- **THEN** 系统 SHALL 不播放响铃

#### Scenario: 放弃不响铃
- **WHEN** 任意会话被标记 abandoned
- **THEN** 系统 SHALL 不播放响铃

### Requirement: 最小设置入口
系统 SHALL 提供一个最小化的设置入口，V1 仅暴露一项配置："默认专注时长"（影响打开应用时时长选择器的默认选中项）。

#### Scenario: 设置默认时长
- **WHEN** 用户在设置中将默认时长改为 45 分钟
- **THEN** 下次进入待开始状态时，时长选择器 SHALL 默认高亮"45 分钟"

### Requirement: 字体策略
系统 SHALL 优先使用系统字体栈以匹配 iOS 风格，不下载自定义 web font。

#### Scenario: 字体栈定义
- **WHEN** 浏览器渲染任意文本
- **THEN** 字体栈 SHALL 优先级为：`-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`

### Requirement: 移动端不破版
系统 SHALL 保证在常见移动端视口（≥ 375px 宽度）下布局不溢出、关键操作仍可点击；但不做深度 PWA / 触屏手势优化。

#### Scenario: 375px 宽度下布局
- **WHEN** 视口宽度 = 375px
- **THEN** 所有玻璃面板、按钮、文字 SHALL 不超出视口边界
- **AND** 时长 / 类别选择仍可正常点击
