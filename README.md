# VideoKit  ·  本机建筑视频工作流

把建筑模型做成一条可以继续修改的剪映时间线。Codex 负责整理分镜和调用工具，Rhino 8 提供几何，Blender 5.2 制作三维镜头，video_effects 制作动态标注、标题和透明特效，FFmpeg 编码，剪映专业版处理字幕、人声、配乐和交付。

[![Windows x64 tests](https://github.com/ZYC99/video-workflow-kit/actions/workflows/windows.yml/badge.svg)](https://github.com/ZYC99/video-workflow-kit/actions/workflows/windows.yml)

[![Video effects MCP](https://github.com/ZYC99/video-workflow-kit/actions/workflows/effects.yml/badge.svg)](https://github.com/ZYC99/video-workflow-kit/actions/workflows/effects.yml)

## 新增 Remotion 与 video_effects

[![《日蚀》节选](video_effects/assets/eclipse.jpg)](https://github.com/ZYC99/video-workflow-kit/releases/download/v1.1.0/Eclipse.mp4)

[16 秒《日蚀》](https://github.com/ZYC99/video-workflow-kit/releases/download/v1.1.0/Eclipse.mp4) · [片头叠加样片](https://github.com/ZYC99/video-workflow-kit/releases/download/v1.1.0/Morning-Tide.mp4) · [透明 MOV](https://github.com/ZYC99/video-workflow-kit/releases/download/v1.1.0/Morning-Tide-Alpha.mov) · [双平台安装、示例和参数](video_effects/README.md)

已有 1.0 的电脑可以单独下载 [VideoKit-Effects.zip](https://github.com/ZYC99/video-workflow-kit/releases/latest/download/VideoKit-Effects.zip) 和 [SHA256](https://github.com/ZYC99/video-workflow-kit/releases/latest/download/VideoKit-Effects.zip.sha256)，无需重装原有三维和剪辑工具。两个完整包都附带此模块。特效用独立入口安装，第一次需要联网下载 npm 依赖。

## 下载与安装

**请下载下表中的完整发行包。** GitHub 绿色 Code 按钮和自动生成的 Source code 缺少插件二进制文件及离线 Python 依赖。

| 目标电脑 | 安装包 | 说明书 | 快速开始 |
| --- | --- | --- | --- |
| Windows x64 | [Windows ZIP](https://github.com/ZYC99/video-workflow-kit/releases/latest/download/VideoKit-Windows-x64.zip) · [SHA256](https://github.com/ZYC99/video-workflow-kit/releases/latest/download/VideoKit-Windows-x64.zip.sha256) | [PDF](windows/docs/Windows%20视频工作流安装手册.pdf) · [Word](windows/docs/Windows%20视频工作流安装手册.docx) | [PowerShell 命令](windows/README.md) |
| macOS Apple Silicon | [Mac ZIP](https://github.com/ZYC99/video-workflow-kit/releases/latest/download/VideoKit-macOS-arm64.zip) · [SHA256](https://github.com/ZYC99/video-workflow-kit/releases/latest/download/VideoKit-macOS-arm64.zip.sha256) | [PDF](macos/docs/建筑视频制作与换机手册.pdf) · [Word](macos/docs/建筑视频制作与换机手册.docx) | [终端命令](macos/README.md) |

安装前准备 [Codex](https://developers.openai.com/codex/cli/)、[Rhino 8](https://www.rhino3d.com/download/)、[Blender 5.2](https://www.blender.org/download/previous-versions/)、[剪映专业版](https://www.capcut.cn/)、Node.js 24、Python 3.12 和 FFmpeg。Mac 还需要 uv。软件、登录账号和授权另备。安装脚本使用当前电脑的用户目录和程序路径，添加缺少的 MCP，保留已存在的同名服务。更新配置前会备份原文件。

## 第一次使用建议先跑样例

1. 阅读相应平台的安装指南，安装后运行 `check`。打开实际模型并启用插件，再运行 `live`。
2. [《晨风归舟》参考成片](windows/demo/参考成片.mp4) 来自 macOS 的剪映实测，包含两段镜头、两句字幕、人声、和弦、缩放和叠化。先用随包素材检查本机剪辑，再决定是否使用在线音色。
3. 进入建筑项目时，按 [30 秒分镜表](windows/templates/shots.csv) 和 [旁白 SRT](windows/templates/narration.srt) 修改五个镜头。使用 [Windows 提示词](windows/templates/prompts.md) 或 [Mac 提示词](macos/templates/prompts.md) 分步交给 Codex。只合成视频素材时可以省略建模与渲染。

| 环节 | 交接文件 | 验收方法 |
| --- | --- | --- |
| Rhino → Blender | 3DM 副本、OBJ、MTL、贴图、坐标说明 | 用 10 × 4 × 3 米校验体检查单位和轴向 |
| Blender → FFmpeg | 每镜头一套连续 PNG | 检查首帧、中帧和尾帧。五段共 900 帧 |
| Blender → video_effects | 素材 MP4、标注坐标、时间和标题 | 用 PNG 预览，导出透明 MOV 或合成 MP4 |
| FFmpeg → 剪映 | 30 fps MP4、字幕与可选音轨 | 按 CSV 核对时长和尺寸，生成粗剪参数 |
| 剪映 → 交付 | 草稿、导出 MP4、素材与字幕备份 | 检查声音同步、转场、黑帧和解码 |

## 剪映兼容性

- **Windows 本地草稿** 使用 `jianying_draft` 新建草稿，支持本地视频、配乐、SRT、主轨缩放和叠化。Windows 自动测试覆盖安装、MCP 握手、草稿生成与回读。剪映桌面能否识别草稿取决于客户端版本。此路径的朗读和导出在剪映界面完成。
- **Windows 原生 Plus 为实验版**。`jianying_plus` 适配了盘符、命名管道和剪映运行库发现。先按手册运行 `doctor --engine` 并用空白工程试验。自动测试没有运行剪映、Rhino 和 Blender 桌面版，无法证明原生配音、导出和插件操作在你的电脑上可用。
- **Mac 原生 Plus** 以剪映专业版 12.0.0 的本机验证为基础。通过原生编辑组件直接处理独立音轨、字幕朗读、关键帧和转场，不经 Studio Agent。原生兼容性可能随剪映更新而改变。

音色检索和朗读可能联网并发送字幕，请先核对素材使用权、费用与账号权益。只在备份或练习副本里试写。同一草稿禁止多个客户端并发写入。MCP 插件能够执行本机代码，建议仅在回环地址监听。

## 仓库与分发

- [发行页](https://github.com/ZYC99/video-workflow-kit/releases) 提供两份完整工具包、校验文件和独立教程。仓库中的 `macos/` 和 `windows/` 用于查看代码、配置模板和文档。
- [Windows 自动化测试](.github/workflows/windows.yml) 在临时目录用公开上游文件重建依赖，严格对比 SHA256SUMS。开发时可在仓库根目录运行 `python ci/restore.py` 还原 Windows 安装文件。
- [组件来源和分发说明](THIRD_PARTY.md) 记录上游项目、版本和许可文件。VideoKit 为独立集成项目。
- 提交问题时请清除私人路径、剪映会话和项目资料。请勿提交 `config.toml`、连接发现文件、日志、字幕正文、草稿和包含个人绝对路径的本地参数文件。
