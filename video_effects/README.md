# video_effects · 本地动态设计与视频合成

[![16 秒《日蚀》 · 星轨、日冕、粒子聚字](assets/eclipse.jpg)](https://github.com/ZYC99/video-workflow-kit/releases/download/v1.1.0/Eclipse.mp4)

[下载《日蚀》1080p](https://github.com/ZYC99/video-workflow-kit/releases/download/v1.1.0/Eclipse.mp4) · [查看《晨风归舟》叠加效果](https://github.com/ZYC99/video-workflow-kit/releases/download/v1.1.0/Morning-Tide.mp4) · [下载透明片头](https://github.com/ZYC99/video-workflow-kit/releases/download/v1.1.0/Morning-Tide-Alpha.mov)

Codex 通过 MCP 传入时间、文字、颜色、坐标和本地素材路径。Remotion 计算动画，Canvas 绘制每一帧，FFmpeg 读取音频、合成并编码。渲染期间素材留在本机，不用打开剪映或 AE。交给 Codex 的对话和工具参数仍受所用客户端的数据设置约束。

## 1　安装

[发行版](https://github.com/ZYC99/video-workflow-kit/releases/latest)有两种用法。已有 VideoKit 1.0 的电脑只需下载 [VideoKit-Effects.zip](https://github.com/ZYC99/video-workflow-kit/releases/latest/download/VideoKit-Effects.zip) 和对应的 [.sha256](https://github.com/ZYC99/video-workflow-kit/releases/latest/download/VideoKit-Effects.zip.sha256)。新电脑也可以下载平台完整包。完整包原来的 `install` 入口继续负责三维与剪辑工具，特效安装单独执行。不要将新版覆盖解压到旧目录。

### Apple Silicon Mac

1. 安装 [Homebrew](https://brew.sh/) 和 [Codex](https://developers.openai.com/codex/cli/)。在下载目录执行 `shasum -a 256 -c VideoKit-Effects.zip.sha256` 核对独立包。使用完整包时替换校验文件名。
2. 解压后，切换到含 `video_effects` 文件夹的目录。在终端执行下列命令，已有的软件可跳过。

```sh
brew install node@24 uv ffmpeg
export PATH="/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:$PATH"
uv python install 3.12
uv run --no-project --python 3.12 video_effects/install.py install
uv run --no-project --python 3.12 video_effects/install.py check
uv run --no-project --python 3.12 video_effects/install.py demo "$HOME/Movies/Eclipse.mp4"
```

完整包也可从 `VideoKit` 目录执行 `zsh setup.sh effects install` 和 `zsh setup.sh effects check`。安装位置为 `~/.local/share/codex-video-kit/effects/1.1.0`。

### Windows 11 x64

1. 在下载目录用 `Get-FileHash .\VideoKit-Effects.zip -Algorithm SHA256` 核对下载的 .sha256 内容。使用完整包时替换文件名。解压到简短路径，避免 Node 依赖目录过深。安装 [Codex](https://developers.openai.com/codex/cli/) 及下列依赖。

```powershell
winget install -e --id OpenJS.NodeJS.24
winget install -e --id Python.Python.3.12
winget install -e --id Gyan.FFmpeg
```

2. 重开 PowerShell，切换到含 `video_effects` 文件夹的目录，确认 `node -v`、`py -3.12 --version`、`ffmpeg -version` 和 `ffprobe -version` 可用。执行下列命令。

```powershell
py -3.12 -X utf8 video_effects/install.py install
py -3.12 -X utf8 video_effects/install.py check
py -3.12 -X utf8 video_effects/install.py demo "$HOME\Videos\Eclipse.mp4"
```

完整包可在 `VideoKit-Windows` 目录改用 `.\setup.cmd effects install` 和 `.\setup.cmd effects check`。安装位置为 `%LOCALAPPDATA%\CodexVideoKit\effects\1.1.0`。

### 验收与回退

- 安装时按锁文件在线获取 Node 依赖，含 Remotion 4.0.551。请使用原生架构的 Node 24 和含 libx264、prores_ks、AAC 的 FFmpeg。首次安装需联网并预留约 1 GB，加上视频素材和输出空间。纯特效不依赖 Rhino、Blender 或剪映。
- 安装脚本先启动真实 stdio 服务检查编码器、音轨和工具列表，再写入当前用户的 `CODEX_HOME/config.toml`，默认目录为 `~/.codex`。使用当前电脑的绝对路径，已有配置会在同目录备份。遇到不属于本安装器的同名项目会保留原设置并停止。
- `check` 应列出 5 个工具、Remotion 版本和 16 秒配乐。`demo` 默认 1920 × 1080、30 fps、480 帧。运行 `codex mcp get video_effects` 可核对注册状态。若当前会话尚未加载工具，新开一个 Codex 会话。
- 把 `install` 改成 `plan` 查看目标位置，改成 `remove` 仅撤销本安装器写入且未被改动的配置。依赖、素材和成片保留。迁移 Node 或 FFmpeg 路径时，先移除旧注册再安装。出现原生依赖缺失时，核对 npm 访问和处理器架构后重新执行安装。

## 2　直接对 Codex 说

> 用 video_effects 把《日蚀》片名改成 ORBIT，副标题改为“轨道”。渲染 16 秒带音乐的横版 MP4，在当前项目的 output 目录新建文件，保留原片。

> 给这段 Blender 航拍做一个 4 秒的透明片头。右上角写“滨水公园”，下方用发光线从左到右画出一条细线。先出第 1.5 秒的 PNG 预览，再导出 ProRes 4444 MOV，画幅和帧率跟原片一致。

> 读取我这段视频的原音，在画面下方加一排青色动态频谱。用相同分辨率合成前 10 秒，保留原声，另存 MP4。

| MCP 工具 | 输入及结果 |
| --- | --- |
| `video_effects_status` | 无参数。检查版本、编码器、画布、示例音乐和图层类型 |
| `render_demo` | `outputPath`，可选 `text`、`subtitle`、尺寸和帧率。内置 16 秒配乐 |
| `render_preview` | 场景参数加 `at` 秒，输出一帧 PNG，支持透明背景 |
| `render_effect` | 场景参数和可选 `audioPath`，生成 MP4 或 MOV。透明时用 `background="transparent"` 和 MOV |
| `composite_video` | `sourcePath` 和图层，保留第一条音轨并重新编码为 AAC，输出 MP4。按比例适配画布，必要时加黑边 |

### 场景与图层

`outputPath` 填新的本机绝对路径。默认 1920 × 1080、30 fps、5 秒。`width` 和 `height` 须为偶数，最长边 3840，最多 8294400 像素。支持 1–60 fps，时长最多 60 秒，帧数须为整数。合成从视频开头取指定时长，不能超过源视频。独立音轨过长会截断，过短补静音。推荐 MP4、MOV、M4A、MP3、WAV。

`layers` 按从底到顶的顺序绘制 1–24 层。`start` 和 `duration` 单位为秒。位置 `x,y` 从左上角 0 到右下角 1，默认居中。`color` 为六位十六进制色值，`opacity` 为 0–1，`size` 以画布高 1080 的像素为基准。

| 类型 | 用途 |
| --- | --- |
| `title` | `text` 弹性入场与遮罩揭示 |
| `path` | `points` 传入一组归一化坐标，逐段描线和发光。坐标相对整幅画面时保持默认中心点 |
| `counter` | 整数从 `from` 滚动到 `to`，可加 `prefix` 和 `suffix` |
| `hud` | 带旋转刻度的扫描环 |
| `particles` | 放射粒子，`seed` 控制重复性 |
| `glow` | 横向扫光，低频音量影响光斑 |
| `spectrum` | 48 个对数频段，需要 `audioPath` 或带声音的合成源视频 |
| `eclipse` | 全屏日蚀、星轨与粒子聚字，放在实色背景第一层。`text` 和 `subtitle` 控制结尾文字。内置音乐通过 `render_demo` 使用 |

[透明片头参数](examples/intro.json)对应《晨风归舟》，使用前将 `outputPath` 替换为自己的绝对路径。进入**安装位置**后用 `node src/client.mjs call render_effect 参数文件的绝对路径` 可跳过对话直接调用 MCP。做预览时把扩展名换成 PNG，加上 `"at": 1.2` 并改用 `render_preview`。参数文件里 Windows 路径可写作 `D:/Video/intro.mov`。

## 3　与 Blender、剪映和 Remotion 配合

1. 先在 Blender 或相机端确定画幅、帧率与时长。对于原素材上的定位标注，坐标需自行提供。这一版不做摄像机反求或自动跟踪。
2. 先检查 PNG 的安全边距和中文字体。跨平台字体回退可能改变字宽或粒子轮廓。标题建议用短词。
3. 希望剪映里可以独立挪动片头时，将透明 MOV 放到原片上层。保留 JSON 方便改字重渲染。若剪映版本无法识别 Alpha，用 `composite_video` 先合成为 MP4 再交给剪映。剪映时间线里的 MOV 是素材，内部文字不会自动转成可编辑字幕。
4. 需要编辑动效代码时，进入安装位置运行 `npm run studio`。Windows PowerShell 可用 `npm.cmd run studio`。打开 [Remotion Studio](https://www.remotion.dev/docs/cli/studio) 内的 Eclipse 合成，入口是 [src/studio.jsx](src/studio.jsx)。画面和 MCP 共用绘制函数。Studio 使用配乐预分析的低频曲线，原生渲染实时分析输入音频。改代码前另存工作副本，重装会更新安装目录中的程序文件。
5. MCP 的默认渲染路径无需浏览器。需要 Remotion 自带的浏览器渲染器时，在安装位置运行 `npm run browser` [下载匹配组件](https://www.remotion.dev/docs/cli/browser/ensure)。`npm run bundle` 编译 Studio 工程，`npm test` 执行小尺寸实渲染和协议测试。

安装与商用前核对 [Remotion 授权](https://www.remotion.dev/license) 和所用字体、素材的使用条件。
