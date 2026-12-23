# Windows x64 换机指南

[六页安装手册 PDF](docs/Windows%20视频工作流安装手册.pdf)　·　[可复制命令的 Markdown](docs/Windows%20视频工作流安装手册.md)　·　[可编辑 Word](docs/Windows%20视频工作流安装手册.docx)　·　[Codex 分步指令](templates/prompts.md)

**从 [Releases](https://github.com/ZYC99/video-workflow-kit/releases/latest) 下载 VideoKit-Windows-x64.zip 和同名 .sha256 文件。** 本目录的源码不含平台专用二进制依赖。安装包适用于原生 Windows x64，建议 Windows 11。桌面应用、登录授权和项目文件另备。

## 选装视频特效

完整包已附带 Remotion 工程与 video_effects MCP。装好下方列出的 Node.js 24、Python 3.12 和 FFmpeg 后，在解压根目录依次执行 `.\setup.cmd effects install` 和 `.\setup.cmd effects check`。首次需要联网获取 npm 依赖。执行 `.\setup.cmd effects demo` 生成 16 秒《日蚀》样片。原版 PDF 与 Word 讲解基础工作流，新增图层、独立安装和回退请看包内 `video_effects/README.md` 或 [在线特效手册](https://github.com/ZYC99/video-workflow-kit/tree/main/video_effects)。

## 1　准备软件

安装 [Rhino 8](https://www.rhino3d.com/download/rhino-for-windows/8/latest/)、[Blender 5.2 x64](https://www.blender.org/download/previous-versions/) 和 [国内剪映专业版](https://www.capcut.cn/)。分别启动一次，完成授权，创建本地测试工程，保存并退出。只用剪辑功能时可先装剪映。安装器能在未启动桌面应用时注册服务。

在本机 PowerShell 中执行。已有相应版本可跳过。

```powershell
winget install -e --id Python.Python.3.12
winget install -e --id OpenJS.NodeJS.24
winget install -e --id Gyan.FFmpeg
```

重新打开 PowerShell，检查 `py -3.12 --version`、`node -v`、`ffmpeg -version` 和 `ffprobe -version`。没有 py 启动器时，安装器会尝试 PATH 中的 python，必须是 3.12 x64。用 `npm.cmd install -g @openai/codex` 安装 [Codex CLI](https://developers.openai.com/codex/cli/)。运行 `codex.cmd` 登录后退出。

## 2　安装并启用 MCP

在两个下载文件所在目录执行下列命令。若主目录已有 VideoKit-Windows 文件夹，请将新版本解压到不同目录。

```powershell
$z = 'VideoKit-Windows-x64.zip'
if ((Get-FileHash $z).Hash -ne (Get-Content "$z.sha256").Split(' ')[0]) { throw 'Checksum mismatch' }
Expand-Archive $z -DestinationPath $HOME
Set-Location "$HOME\VideoKit-Windows"
.\setup.cmd plan
.\setup.cmd install
.\setup.cmd check
codex.cmd mcp list
```

脚本自动解析本机用户名、临时目录、应用目录、Python、Node 和 FFmpeg。默认读取 `$HOME\.codex\config.toml`，支持 CODEX_HOME。首次改动前备份旧文件。脚本跳过已有同名项，不覆盖其他服务。程序用本机登录用户安装，勿切换成管理员。已有同名旧工具时先用 `codex.cmd mcp get 服务名 --json` 对照 `.\setup.cmd config`。

| 服务 | 如何启用 | 检查内容 |
| --- | --- | --- |
| rhino | 在 Rhino 8 打开米制模型，输入 `_MCPStart` | 32 个工具。`list_slots` 有实例，`get_context` 读到模型 |
| blender | 偏好设置启用 MCP for Blender，三维视图按 N，在侧栏按需连接 | 13 个工具。回环地址端口 9876，协议 22 |
| jianying_draft | 首次使用前在剪映创建一次本地草稿，随后退出剪映 | 2 个工具。只在指定根目录创建全新草稿 |
| jianying_plus | 剪映保持运行，返回首页，确保目标草稿已关闭 | 7 个工具。实验版，还要做原生握手与实机测试 |

安装后重开 Codex。运行 `.\setup.cmd live` 分别检查连接。如果 Blender 没有发现插件，在偏好设置的“从磁盘安装”中选 `tools\blender\blender_mcp.py`。若 Rhino 未加载，检查 `_PackageManager` 中的 [Rhino-MCP-Platform 0.4.1](https://github.com/mcneel/RhinoAI/releases/tag/plugin-v0.4.1)。Blender 的 Python 服务端为 [2.6.7](https://pypi.org/project/mcp-for-blender/2.6.7/)，与应用内插件 2.9 成对使用。仅向本机开放插件端口。

## 3　用 7.6 秒参考样片验收

**本地草稿方式**。先彻底退出剪映，再执行下方命令。第二行是直接调用脚本，也可以让 Codex 调用 `jianying_draft.draft_create`，参数为 JSON 绝对路径 plan_path 和新草稿名 name。二选一，避免重复创建。

```powershell
.\setup.cmd demo offline
.\setup.cmd draft .\demo-offline.json "晨风归舟-本地01"
```

重新启动剪映，核对两段主轨、两条字幕、一条配乐、缩放关键帧和叠化。此路径用 [pyJianYingDraft 0.3.1](https://pypi.org/project/pyjianyingdraft/0.3.1/) 生成新草稿，丢失素材时先核实引用路径，不覆盖旧项目。部分剪映版本可能无法显示或打开生成的草稿。可以把视频和 SRT 手动导入剪映，选择字幕使用文本朗读并导出。此路径不调用在线音色，不修改已有草稿，也不自动导出。

**实验性原生方式**。启动剪映并返回首页，执行 `.\setup.cmd doctor`。组件齐全且编辑器有响应时执行 `.\setup.cmd doctor --engine`。后者临时启动剪映随附的本地编辑服务检查协议，不修改工程。若握手失败，不要在已有工程上测试。出现多个兼容目录时请指定当前使用的版本文件夹。

1. 运行 `.\setup.cmd demo basic`，请 Codex 将 demo-basic.json 整体传给 `jianying_plus` 的 `jianying_run_create_edit_and_export`。该工具会创建并打开新的草稿，请先保存其他编辑内容。先检查没有朗读和转场的基础版输出。
2. 退出目标草稿回到首页。用 `jianying_search_assets` 和刚才的 projectId 搜索“小姐姐”与“叠化”。运行 `.\setup.cmd demo full`，核实资源 ID、音色使用权益和费用。授权后再让 Codex 使用 demo-full.json 另建新草稿。原生朗读可能联网传送字幕，未经过剪映 AI 助手。
3. 已有字幕可先用 `speak_subtitles` 并传入第一句 segmentIds，核对 overrunMs 与下一句起点。工具会分步写入，失败后先检查时间线。手动打开目标草稿，用 `jianying_get_preview_state` 确认 ID 后再用 `jianying_export` 导出。外部录音不能自动判重。

三个 demo 命令都只生成新 JSON，文件已存在时会停止。参考成片来自 Mac 的先前验证，含两句朗读。它不代表 Windows 原生配音通过实机验证。

## 4　制作自己的项目

在工具包目录运行 `.\setup.cmd new "$HOME\Videos\BlockFilm"`，按手册第 5 页处理模型、分镜、PNG 和视频。项目建立后请修改 00_plan 的模板。`assemble` 通过 ffprobe 复核分镜中的同尺寸 30 fps 视频以及 SRT，要求连续时间码、1–48 段镜头。已有 rough-cut.json 时请先另存。无 projectId 的参数用于新建本地草稿。指定真实 projectId 后的文件才交给 Plus 的 jianying_edit_task。

## 5　路径和撤销

- `.\setup.cmd config` 只打印本机路径。请勿把打印结果或配置备份、个人草稿和生成的 JSON 上传到 GitHub。
- 默认草稿目录为 `%LOCALAPPDATA%\JianyingPro\User Data\Projects\com.lveditor.draft`。自定义时，在同一终端、安装前设置 `$env:JIANYING_DRAFTS_ROOT = 'D:\Video\Drafts'`，应指向实际存放各草稿子目录的文件夹。
- 原生编辑组件默认从 `%LOCALAPPDATA%\JianyingPro\Apps` 探测。自定义时设置 `$env:JIANYING_APP_PATH` 为含 JianyingPro.exe 的版本目录。使用自定义环境变量时，命令行复查也要在设置过这些变量的终端执行。
- `.\setup.cmd remove` 只移除本工具新增且未被手改的配置。撤销会保留本地插件、独立 Python 环境和工程文件。若移动应用或更改路径，可撤销后再安装。无需删除原有的剪映官方 MCP。

