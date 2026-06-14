## ADDED Requirements

### Requirement: 场景注册表
系统 SHALL 通过一个集中的注册表（`lib/scenes/registry.ts`）声明所有可用场景，新增/删除场景仅需修改该注册表与对应资源 manifest 条目，无需改动其它代码。

#### Scenario: 注册表暴露场景列表
- **WHEN** 任意 UI 组件需要枚举可用场景
- **THEN** 该组件 SHALL 从 `lib/scenes/registry.ts` 导入 `SCENES` 常量并获得一个 `Scene[]` 数组
- **AND** 每个 `Scene` 对象包含字段：`id`(kebab-case 唯一)、`name`(中文显示名)、`theme`(主题色对象，含 primary/accent/textOnGlass)、`background`(图片路径)、`audio`(音频路径)、`animation`(动效类型枚举)

#### Scenario: 新增场景的开发体验
- **GIVEN** 开发者要新增"咖啡馆"场景
- **WHEN** 开发者在 `registry.ts` 追加一个 `Scene` 对象，在 `scenes.manifest.json` 添加该场景的图/音 URL
- **THEN** 运行 `pnpm scenes:download` 后该场景立即在场景切换器中可用，无需修改其它源文件

### Requirement: 内置场景
V1 系统 SHALL 内置至少 4 个场景：雨夜书房、星空篝火营地、海边景色、雪夜小屋。

#### Scenario: 默认场景集合可用
- **WHEN** 用户首次打开应用
- **THEN** 场景切换器 SHALL 列出至少这 4 个场景
- **AND** 任一场景被选中时，对应的背景图、音频、动效组件均能正常加载与运行

### Requirement: 动态视觉层
系统 SHALL 在每个场景上叠加一层 Canvas 粒子动效，动效类型与场景绑定（雨/雪/篝火/星空），帧率目标 60fps，单层粒子数不超过 200。

#### Scenario: 雨夜书房显示雨滴动效
- **WHEN** 用户选择"雨夜书房"场景
- **THEN** 系统 SHALL 在背景图之上挂载 `<RainCanvas>` 组件
- **AND** 该 canvas 以 requestAnimationFrame 驱动粒子运动，模拟雨滴下落
- **AND** 粒子总数 ≤ 200

#### Scenario: 低性能设备降级
- **WHEN** `navigator.hardwareConcurrency < 4`
- **THEN** 动效组件 SHALL 将粒子数上限降至 100
- **AND** 仍保持视觉连续性（不停止动画）

### Requirement: 环境音循环
系统 SHALL 在场景被激活后自动循环播放该场景绑定的环境音频；切换场景时音频平滑淡出淡入。

#### Scenario: 选择场景后开始播放音频
- **WHEN** 用户选择"雨夜书房"场景且浏览器已获得音频自动播放许可（用户已发生过交互）
- **THEN** 系统 SHALL 通过 `<audio loop>` 元素加载 `/scenes/rainy-study/ambient.mp3` 并开始播放

#### Scenario: 切换场景时音频淡入淡出
- **GIVEN** 当前正在播放"雨夜书房"音频
- **WHEN** 用户切换到"海边景色"
- **THEN** 旧音频 SHALL 在 800ms 内线性淡出至 0 并停止
- **AND** 新音频 SHALL 同时从 0 淡入至原音量

#### Scenario: 浏览器自动播放被拦截
- **WHEN** 用户首次打开应用，尚未发生任何交互
- **THEN** 系统 SHALL 不主动尝试播放音频
- **AND** 在用户首次点击任意按钮（如"开始"）之后再触发当前场景的音频播放

### Requirement: 场景资源管理
系统 SHALL 通过 manifest + 下载脚本方式管理场景资源，使代码仓库不携带大文件，但任何使用者运行一条命令即可获得完整可用的场景资源。

#### Scenario: 仓库不包含场景大文件
- **WHEN** 检查 `.gitignore`
- **THEN** `public/scenes/` 目录 SHALL 被忽略
- **AND** `lib/scenes/scenes.manifest.json` SHALL 进入 git

#### Scenario: 一键下载场景资源
- **WHEN** 开发者首次 clone 仓库后运行 `pnpm scenes:download`
- **THEN** 脚本 SHALL 读取 `scenes.manifest.json` 中每个场景的 `bgUrl` 与 `audioUrl`
- **AND** 下载并保存到 `public/scenes/<scene-id>/bg.jpg` 与 `public/scenes/<scene-id>/ambient.mp3`
- **AND** 如果文件已存在则跳过下载（幂等）

#### Scenario: 用户替换自定义资源
- **GIVEN** 用户希望用自己的"雨夜书房"图替换默认 CC0 图
- **WHEN** 用户将自定义图保存为 `public/scenes/rainy-study/bg.jpg`（直接覆盖）
- **THEN** 应用下次加载时 SHALL 使用用户的图，注册表无需修改

### Requirement: 场景切换器 UI
系统 SHALL 在专注画布上提供一个场景切换入口（如左右箭头或下拉），切换不导致计时中断、不改变路由。

#### Scenario: 专注中切换场景
- **GIVEN** 用户正在 25 分钟专注会话中
- **WHEN** 用户点击场景切换器选中"雪夜小屋"
- **THEN** 系统 SHALL 立即更新背景图、动效组件、音频
- **AND** 计时器持续运行，剩余时间不变
- **AND** 切换的新场景 id 不写回当前 session 记录（当前 session 的 scene_id 保持开始时的值）

### Requirement: 性能护栏
系统 SHALL 限制同屏 `backdrop-filter` 层数，并允许覆盖层打开时降低底层 canvas 透明度以减轻渲染压力。

#### Scenario: 打开统计覆盖层时降低粒子可见度
- **WHEN** 用户打开统计覆盖层
- **THEN** 底层场景 canvas 元素的 opacity SHALL 降至不超过 0.4
- **AND** 此时同屏 backdrop-filter 总层数 SHALL 不超过 2
