# Windows 视频工作流安装手册

01 / 06    适用范围与软件清单

本手册面向 Windows 11 x64 和原生 PowerShell。先完成安装和只读检查，再用 7.6 秒样片验证剪映，最后换成自己的建筑项目。Windows ARM64、WSL 和国际版 CapCut 均未适配。

## 从哪里下载

打开 [VideoKit 发行页](https://github.com/ZYC99/video-workflow-kit/releases/latest)，下载 VideoKit-Windows-x64.zip 和同名 .sha256 校验文件。GitHub 的 Source code 压缩包不带安装依赖。系统应用、许可证、登录信息和私人项目都需另行准备。

|软件|建议版本|在流程中的分工|
|---|---|---|
|[Codex CLI](https://developers.openai.com/codex/cli/)|Windows 原生|把脚本拆成分镜，调用 MCP，记录输入和输出，检查镜头时长、字幕和声音。|
|[Rhino](https://www.rhino3d.com/download/rhino-for-windows/8/latest/)|8.19 或更高的 8 系列|整理可修改的 3DM 模型、分层、单位和坐标，导出几何副本给 Blender。|
|[Blender](https://www.blender.org/download/previous-versions/)|5.2 系列 x64|制作材质、光照和相机动画。按镜头渲染 PNG 序列。|
|[剪映专业版](https://www.capcut.cn/)|国内 Windows 版|读取本地草稿、编辑轨道、试听朗读和导出。原生 Plus 的兼容性需单独检测。|
|[FFmpeg](https://ffmpeg.org/download.html)|含 ffprobe 与 libx264|把 PNG 编成 MP4，用相同帧率拼接。验证交付文件的音视频流。|
|[Python](https://www.python.org/downloads/release/python-31210/) 与 [Node.js](https://nodejs.org/en/download/)|3.12 x64 和 24 x64|Python 负责安装、Blender 服务和本地草稿。Node 负责剪映 Plus 和参数校验。|

## 剪映有两种接法

建议先用 jianying_draft 测试生成全新草稿。它能创建画面、字幕、配乐、缩放动画和叠化。此时没有自动朗读，需在剪映界面试听和导出。

实验版 jianying_plus 尝试调用剪映随附的本地编辑服务，保留原生字幕朗读、时间线检查和导出入口。只有第 4 页的检测通过后再尝试。切换路径时始终新建草稿。

# 安装软件与 MCP

02 / 06    在 PowerShell 中按顺序操作

## 先准备软件

从第 1 页下载三个桌面应用。打开 Rhino 8 并完成授权，启动 Blender 5.2 保存偏好，登录剪映并新建一次本地草稿。保存工程并退出三个应用。

在 PowerShell 中用 [WinGet](https://learn.microsoft.com/en-us/windows/package-manager/winget/install) 安装其余软件。已有对应版本可跳过。没有 winget 时，从第 1 页各软件官网安装，勾选加入 PATH 和安装 Python Launcher。

```powershell
winget install -e --id Python.Python.3.12
winget install -e --id OpenJS.NodeJS.24
winget install -e --id Gyan.FFmpeg
```

安装后关闭终端再打开，依次检查命令。启动 codex 并按提示登录，然后退出。使用系统原生终端，MCP 要访问同一个 Windows 账号下的应用。

```powershell
py -3.12 --version
node -v
ffmpeg -version
ffprobe -version
npm.cmd install -g @openai/codex
codex.cmd --version
```

## 解压并安装

在 ZIP 和校验文件所在目录打开 PowerShell。校验结果为 True 后再解压。目标默认为用户主目录下的 VideoKit-Windows。若同名目录已存在，换一个空目录解压。

```powershell
$z = 'VideoKit-Windows-x64.zip'
(Get-FileHash $z).Hash -eq (Get-Content "$z.sha256").Split(' ')[0]
Expand-Archive $z -DestinationPath $HOME
Set-Location "$HOME\VideoKit-Windows"
.\setup.cmd plan
.\setup.cmd install
.\setup.cmd check
codex.cmd mcp list
```

> 请用普通账号运行安装脚本。安装会校验包内摘要，部署插件和独立 Python 环境，保留同名 MCP 配置。运行 install 前可用 config 命令查看生成的绝对路径。若命令缺失，先修正 PATH 再安装。

# 启用四个服务并检查连接

03 / 06    把工具清单与应用状态分开检查

## 先确认 Codex 能启动工具

重新打开 Codex。check 通过表示服务进程完成握手并返回了工具清单。它无法证明已打开有效模型，也无法证明剪映内置音色可用。安装器使用本机用户名、应用数据目录和解释器路径，勿复制旧电脑的 config.toml。

|服务|工具数|首次操作与通过标准|
|---|---|---|
|rhino|32|在 Rhino 打开米制测试模型，输入 _MCPStart。让 Codex 调用 list_slots 和 get_context，能读到目标模型信息才通过。|
|blender|13|在偏好设置的插件列表勾选 MCP for Blender。三维视图按 N，按需点击 Connect to MCP server。检查 127.0.0.1、9876 端口和协议 22。|
|jianying_draft|2|draft_status 应能找到本地草稿目录。draft_create 只新建草稿。它不会向剪映 AI 助手提交请求。|
|jianying_plus|7|剪映保持运行，目标草稿回到首页并关闭。预览查询应有响应，首页未打开编辑器时 ready 可以为 false。|

## 再检查应用

```powershell
.\setup.cmd live
```

各服务独立报告结果。Rhino 欢迎页没有模型实例。若未加载插件，用 _PackageManager 搜索 Rhino-MCP-Platform 并核对 0.4.1。Blender 找不到插件时，在偏好设置中选择“从磁盘安装”，选 tools\blender\blender_mcp.py，再启用并保存。

> 随包提供 [McNeel 官方 Windows 插件](https://github.com/mcneel/RhinoAI/releases/tag/plugin-v0.4.1)、[Blender MCP 2.6.7](https://pypi.org/project/mcp-for-blender/2.6.7/) 及匹配插件 2.9。Python 的 39 个安装包包含 [pyJianYingDraft 0.3.1](https://pypi.org/project/pyjianyingdraft/0.3.1/) 及其依赖。运行安装无需另行下载这些包。

## 连接后给 Codex 的第一句话

“先只读检查当前模型、相机、单位与帧率。分别汇报 rhino、blender、jianying_draft 和 jianying_plus 能做什么，保留现有工程，先不要写草稿、朗读或导出。”

# 用样片测试剪映

04 / 06    本地草稿与原生朗读

先观看 demo\参考成片.mp4。这是 macOS 版此前完成的双句配音样片。视频为 1280×720、30 fps、7.6 秒。下列命令都在解压目录中执行。

## 第一步，创建独立的本地草稿

在剪映创建过一次本地工程后，完全退出剪映。下列命令生成参数文件，再由 Python 写入新草稿目录。已有同名文件或草稿时会停止，请保留旧版并换名。

```powershell
.\setup.cmd demo offline
.\setup.cmd draft .\demo-offline.json "晨风归舟-本地01"
```

重开剪映，检查新草稿有两段画面、两条字幕、配乐、首段缩放和叠化。这里没有自动朗读。可在剪映选择字幕并使用文本朗读，再试听导出。若草稿未显示，先核对剪映设置中的草稿目录。新版本也可能无法识别此类草稿。

## 第二步，检查实验版 Plus

启动剪映并返回首页。第一行检查应用目录、组件和本地连接。第二行还会尝试启动剪映自带的编辑服务进行握手。两者都不改草稿。失败时沿用第一步。

```powershell
.\setup.cmd doctor
.\setup.cmd doctor --engine
```

两项通过后，先运行下面一行。它只生成参数文件。保存其他工程，在同目录打开 Codex 并发送下一段指令。

```powershell
.\setup.cmd demo basic
```

“请将 demo-basic.json 作为参数交给 jianying_plus 的 jianying_run_create_edit_and_export。仅在新草稿里测试两段主轨、缩放、配乐和字幕。报告 projectId、时长和成片路径，失败时先回读进度。”

## 第三步，按需测试剪映音色

```powershell
.\setup.cmd demo full
```

关闭刚才的测试草稿，保持剪映运行。请 Codex 用 jianying_search_assets 检索“小姐姐”和“叠化”，核对 demo-full.json 的字符串资源 ID。确认账号可用、费用及字幕可联网处理后，才将完整参数交给同一工具另建草稿。预期人声起点在 0.4 和 4.0 秒。

> 已有字幕可用 speak_subtitles 加 segmentIds 先试一句。用 jianying_inspect_timeline 查轨道和关联，结合朗读结果检查 overrunMs，避免压住下一句。请勿重复导入同一 SRT。

# 从建筑模型到 30 秒成片

05 / 06    五镜头项目练习

## 建立项目目录

```powershell
$P = Join-Path $HOME 'Videos\BlockFilm'
.\setup.cmd new "$P"
```

让 Codex 先读 00_plan 中的 shots.csv、narration.srt 和 prompts.md，换成项目实际信息。示例包含鸟瞰、沿街、穿堂、雨棚和街角五个镜头。时长依次为 5、6、6、7 和 6 秒。

|目录|交接内容|
|---|---|
|01_rhino|只改 3DM 副本。把建筑、道路、地面和植被分层，记录原工程单位、局部原点和正北方向。|
|02_exchange|导出 OBJ、MTL 与纹理。先放一个 10 × 4 × 3 米校验体，在 Blender 复核大小和 Z 轴，再导入整组网格。|
|03_frames|在项目根目录另存 BLEND。固定光照，检查相机首、中、末帧和穿墙情况。按镜头建立 S01 到 S05 子目录，各从 0001.png 开始。|
|04_clips 和 05_audio|按下方命令编码镜头。音乐、录音和授权信息单独保存。剪映草稿会引用素材路径，请勿随意移动。|
|06_edit 到 08_qc|分别保存粗剪参数与操作记录、成片、检查记录。原生草稿仍在剪映设置指定的目录中。|

## 编码并生成粗剪

建议 1920×1080、30 fps、共 900 帧。下面的命令按镜头表逐段编码，保留已有文件。

```powershell
$shots = Import-Csv "$P\00_plan\shots.csv" -Encoding UTF8
foreach ($s in $shots) {
  $id = $s.镜头
  .\setup.cmd frames "$P\03_frames\$id" $($s.帧数_30fps) "$P\04_clips\$id.mp4"
  if ($LASTEXITCODE) { throw "Check $id" }
}
.\setup.cmd assemble "$P"
.\setup.cmd draft "$P\06_edit\rough-cut.json" "街区漫游-01"
```

最后一行使用本地路径，执行前退出剪映。改用 Plus 时，新建并关闭测试草稿，在 assemble 命令最后加其 projectId，把生成的 JSON 交给 jianying_edit_task。两种方法任选其一。

> 导出后用 .\setup.cmd qc "成片路径" 检查解码，再试听句尾、核对切点。每批最多 48 段。

# 路径、排错与撤销

06 / 06    换机时保留旧配置

## 先确认读写位置

脚本在目标电脑生成 TOML 字符串，自动处理盘符、反斜杠、中文和空格。不要原样粘贴 config\servers.toml.in。查看本机配置用 .\setup.cmd config。Windows 环境变量在 PowerShell 中用 $env:变量名 读取。

|内容|默认位置或处理办法|
|---|---|
|Codex|%USERPROFILE%\.codex\config.toml。设置过 CODEX_HOME 时使用其目录。修改前的备份与原文件在同一处。|
|插件和服务|Rhino 与 Blender 插件在 %APPDATA% 下各自的用户目录。独立环境与脚本位于 %LOCALAPPDATA%\CodexVideoKit\v1。|
|剪映草稿|%LOCALAPPDATA%\JianyingPro\User Data\Projects\com.lveditor.draft。实际位置以剪映设置为准。|
|原生服务|默认在 %LOCALAPPDATA%\JianyingPro\Apps 内查找版本文件夹。多版本或自定义安装时，指定含 JianyingPro.exe 的实际版本目录。|

## 自定义路径

在安装前设置需要改动的变量。下面为示例，若沿用默认位置请跳过。使用本机绝对路径。切换用户或移动应用后需重新核对配置。

```powershell
$env:JIANYING_DRAFTS_ROOT = 'D:\Video\Drafts'
$env:JIANYING_APP_PATH = 'D:\Apps\JianyingPro\Apps\版本号'
.\setup.cmd config
```

若已安装且需改路径，先运行 remove，再在同一终端设置变量并重新 install。改动过配置块时脚本会停止。检查备份后手动合并，避免丢失其他 MCP 设置。

## 出现错误时

check 失败先看命令和同名注册项。live 或 doctor 失败再检查应用、端口和版本。若找不到剪映组件，保持使用备用流程。原生操作可能部分写入，失败后先查时间线。无法识别备用草稿时，将 04_clips 和 SRT 手动导入剪映新工程。

```powershell
.\setup.cmd remove
```

> 撤销只移除脚本写入且未被修改的注册块，会保留插件、虚拟环境、旧配置和素材。GitHub 的 Windows 测试覆盖安装、服务握手和本地草稿结构。桌面插件、朗读和导出需实机验证。
