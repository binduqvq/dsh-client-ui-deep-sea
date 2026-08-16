# @deepseek-ai/dsh-client-ui-deep-sea

[English](README.md) | 中文

DeepSeek Harness 的交互式深海主题插件：注册 `deep-sea` 外观选项，把整个应用染成深灰黑色海色并配上略带蓝调的灰色色板，主题激活时在会话背后运行实时 WebGL2 水墨水面。指针尾迹、点击与滚动尾迹会搅动水面，风向雷达可以驱动波锋面，2 分 08 秒的海浪循环直接从 bundle 内播放。外观行下方的紧凑配置区块集中暴露全部控制项。

## 截图

![Deepsea 主题激活后的主界面](docs/screenshots/main-interface-en.png)

![设置面板中的深海主题配置](docs/screenshots/settings-panel-en.png)

![特性总览](docs/screenshots/overview-en.png)

第一张是全新无历史会话的 harness 截图，由随包提供的 `scripts/capture-screenshots.mjs` 捕获（脚本启动一次性 `DSH_HOME`，通过真实的外观行激活主题，并用 Playwright 驱动浏览器）。`docs/mockups/overview.html` 渲染总览卡片，每张截图的中英两种语言版本都保存在 `docs/screenshots/`。

## 特性

- 交互式水墨水面：指针尾迹、点击与会话滚动尾迹驱动 WebGL2 波方程高度场，输入框座位下方还有一面镜像水面遮罩。
- 风向雷达：圆盘方向加风速，在停滞时间设为「不停滞」时驱动最多 12 道同时存在的波锋面。
- 停滞与亮度控制：10-100 秒停滞滑杆带「不停滞」卡位，另含新会话/活跃亮度与海洋背景音音量。
- 内置海洋背景音：2 分 08 秒循环以 base64 data URI 内嵌，没有运行时资源文件，也没有网络请求。
- 完全自包含：着色器、注入样式表、两套语言字典与 MP3 全部位于 `lib/client.js` 内。
- 为流畅度调校：1/60 秒固定物理步长、30 Hz 风力、平均约 90 fps 的分数帧调度器、`R16F` 模拟场与 scissor 裁剪的扰动绘制。

## 安装

仓库内保留预构建的 `lib/`，安装无需构建。前提：harness 已按默认便携布局安装在 `%LOCALAPPDATA%\harness`。

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install-to-harness.ps1
```

脚本会把 `lib/` 同步到 `$DSH_HOME\profiles\node_modules\@deepseek-ai\dsh-client-ui-deep-sea` 和 `%LOCALAPPDATA%\harness\app\node_modules\@deepseek-ai\dsh-client-ui-deep-sea`，并在覆盖前为每个已有 `lib/` 保留 `lib.bak-yyyyMMdd-HHmmss` 备份。之后从托盘完全退出 harness 再启动，若仍加载旧 bundle 就按 Ctrl+Shift+R。启用主题：打开设置 -> 外观，选择 Deepsea 立方体；配置区块会直接出现在该行下方。

## 从源码构建

本包是 `deepseek-ai/deepseek-harness` monorepo 中 `packages/client/ui-deep-sea` 的独立镜像。从源码构建需要该仓库：

```sh
git clone https://github.com/deepseek-ai/deepseek-harness.git
# copy this repository's src/ over packages/client/ui-deep-sea/src
pnpm install
pnpm --filter @deepseek-ai/dsh-client-ui-deep-sea bundle
```

然后再次运行 `scripts/install-to-harness.ps1`。

## 配置

持久化设置存放在 Host 用户设置文档的 `ui-deep-sea` 命名空间下：

| 字段 | 含义 | 范围 | 默认值 |
|---|---|---|---|
| `stall` | 水面静止多少秒后趋于平静，或 `never` | 10-100、`never` | `never` |
| `heroBrightness` | 空白会话平均亮度 | 5-25 | 10 |
| `activeBrightness` | 有文本会话平均亮度 | 5-25 | 8 |
| `windEnabled` | 在 `stall: never` 时风向雷达是否驱动波浪 | boolean | `false` |
| `windDirection` | 风向，0 = 正北顺时针 | 0-360 | 45 |
| `windSpeed` | 风速 | 0-12 m/s | 3 |
| `windMaxFronts` | 同时存在的最大锋面数 | 2-12 | 8 |
| `soundVolume` | 海洋背景音音量 | 0-100 | 40 |

配置区块是一个无分隔的整体：上半部分左右分栏，左栏依次放置新会话平均亮度、活跃会话平均亮度与海洋背景音音量滑杆，右栏是风向雷达；下半部分的停滞时间与锋面数行跨左右两栏整行排布，控制量名在左、实时数值框在右。每个数值框都是可编辑输入：回车或失焦提交，无效文本回退，失焦时数值钳制到所在行的上下界（停滞时间键入 10-100 秒并钳制；键入「不停滞」会回退）。`stall` 为秒数时风向控件保持锁定，引擎只在 `never` 卡位应用已持久化的 `windEnabled`。

## 运行时行为

设置对话框挂载期间，引擎完全暂停模拟与渲染，并忽略面板内外所有指针与滚轮扰动；输入框卡片和菜单/列表浮层同样永远不会扰动水面。在非水面 UI 上滚轮滚动时，引擎会临时以平静渲染率让出 180 ms，原生滚动因此保持顺滑。全速重绘由 calm 标志加指针邻近度决定，空闲水面降到平静帧率。窗口缩放会补种两道轻微涟漪，输入框光标为纯白色并通过共享行高增高 1px，侧边栏选中项以当前亮度派生出的深蓝色呼吸。侧边栏悬停预览小窗（工作区路径/创建时间与会话描述/状态）沿用同一蓝灰色板。引擎需要 `EXT_color_buffer_float`；没有 WebGL2 或处于 `prefers-reduced-motion` 时，注入的 CSS 渐变回退仍会显示。

## 模型体验

无。该插件渲染浏览器主题与设置界面；没有任何内容进入模型请求。

#### KV Cache 影响

无；该包既不组装也不发送提供方请求。

## 已知限制与暂缓事项

- **引擎依赖应用 DOM 结构**——它通过 `[data-conversation-scroll]`、`[data-composer-card]`、`[data-composer-seat]`、带 `data-phase` 的根节点以及扫描 grid div 来定位主框架；应用布局变化可能使水面层失效，但 CSS 回退仍会显示。
- **平静渲染约为 15 fps**——缓慢的墨色扩散动画与约 60 fps 的交互速率并置时可能显得不够顺滑。
- **浏览器阻止自动播放时，音频在首次用户手势后开始**——引擎安装了单次 pointer/key 恢复监听。
- **秒数停滞时间下风力不可用是设计行为**——雷达简述会切换为锁定提示，控件拒绝调整。
- **浏览器级覆盖率**——WebGL2 引擎、DOM 作用域的 apply 世界、音频、语言字典与注入样式表暂不进入 monorepo 逐文件覆盖率门禁，直到浏览器测试通道可以驱动它们。

## 许可证

MIT。内嵌海浪循环遵循 Pixabay Content License；详见 `src/client/OCEAN_AUDIO_LICENSE.txt`。
