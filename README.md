# ui-deep-sea 仓库简介与使用指引

> DeepSeek Harness 深海主题插件：交互式 WebGL2 水墨水面、风向雷达与内置海洋背景音。
> Deep-sea theme plugin for DeepSeek Harness — interactive ink-wash water, wind radar, and embedded ocean ambience.

## 这是什么

本仓库是 `@deepseek-ai/dsh-client-ui-deep-sea` 的独立发布包，对应 monorepo 中的 `packages/client/ui-deep-sea`。全部插件文件位于仓库根目录下的 `ui-deep-sea-load/` 文件夹：源码、预构建 `lib/`、测试、中英截图与 Windows 安装脚本都已包含，可直接手动安装。

## 目录结构（均在 `ui-deep-sea-load/` 下）

| 路径 | 说明 |
|---|---|
| `ui-deep-sea-load/src/` | 插件完整源码：主题 token、WebGL2 水面引擎、风向雷达、海洋音频、中英语言包 |
| `ui-deep-sea-load/lib/` | 预构建产物，`lib/client.js` 可直接安装 |
| `ui-deep-sea-load/tests/` | 42 个组件与设置存储测试 |
| `ui-deep-sea-load/docs/screenshots/` | 中英双界面真实截图（主界面、设置面板、配置区块、特性总览） |
| `ui-deep-sea-load/docs/mockups/` | 特性总览 HTML 描述图源文件 |
| `ui-deep-sea-load/scripts/` | 安装同步脚本、一次性截图服务器与截图脚本 |

## 快速开始

```powershell
powershell -ExecutionPolicy Bypass -File ui-deep-sea-load\scripts\install-to-harness.ps1
```

安装完成后：从托盘完全退出 harness → 重新启动 → 若界面样式未更新按 Ctrl+Shift+R。然后打开 **设置 → 外观**，选择 **Deepsea（深海）** 主题即可启用；外观行下方会显示「深海主题配置」区块。

## 从源码构建

需要先克隆 deepseek-harness monorepo，并把 `ui-deep-sea-load/src/` 覆盖到其 `packages/client/ui-deep-sea/src/`，具体命令见 [ui-deep-sea-load/README.md](ui-deep-sea-load/README.md) 的 Building from source 一节。

## 重新生成截图

```powershell
powershell -ExecutionPolicy Bypass -File ui-deep-sea-load\scripts\start-screenshot-server.ps1
node ui-deep-sea-load\scripts\capture-screenshots.mjs --url http://127.0.0.1:53210
powershell -ExecutionPolicy Bypass -File ui-deep-sea-load\scripts\stop-screenshot-server.ps1
```

## 文档

- 插件完整说明（特性、配置表、运行时行为、已知限制）：[ui-deep-sea-load/README.md](ui-deep-sea-load/README.md) · [中文](ui-deep-sea-load/README.zh.md)
- 海浪素材授权：[ui-deep-sea-load/src/client/OCEAN_AUDIO_LICENSE.txt](ui-deep-sea-load/src/client/OCEAN_AUDIO_LICENSE.txt)

## 许可证

代码遵循 MIT License；内置海浪循环遵循 Pixabay Content License。
