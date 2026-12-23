# VideoKit  ·  本机视频工作流

适用于 **Apple Silicon Mac**。Codex 统筹分镜并调用工具，Rhino 提供建筑模型，Blender 制作动态镜头，FFmpeg 编码，jianying_plus 把镜头、字幕、人声和音乐放到剪映可编辑的时间线。已有拍摄素材时可以直接进入剪映阶段。

**首次安装先读 [九页 PDF](docs/建筑视频制作与换机手册.pdf) 的第 2–4 页。** 另有 [Word](docs/建筑视频制作与换机手册.docx)、[可复制命令的 Markdown 版](docs/建筑视频制作与换机手册.md)、[来源、安装路径与验证说明](docs/组件与验证.md) 和 [七段 Codex 指令](templates/prompts.md)。

## 选装视频特效

完整包已附带 Remotion 工程与 video_effects MCP。装好下方列出的 Node.js 24、Python 3.12 和 FFmpeg 后，在解压根目录依次执行 `zsh setup.sh effects install` 和 `zsh setup.sh effects check`。首次需要联网获取 npm 依赖。执行 `zsh setup.sh effects demo` 生成 16 秒《日蚀》样片。原版 PDF 与 Word 讲解基础工作流，新增图层、独立安装和回退请看包内 `video_effects/README.md` 或 [在线特效手册](https://github.com/ZYC99/video-workflow-kit/tree/main/video_effects)。

## 1　装好基础软件

1. 在“终端”执行 `uname -m`，应显示 `arm64`。完整安装脚本面向本机这组应用和版本，Windows、Intel Mac、国际版 CapCut 未适配。
2. 安装 [Rhino 8](https://www.rhino3d.com/download/rhino-for-mac/8/latest/)、[Blender 5.2](https://www.blender.org/download/previous-versions/) 和 [剪映专业版](https://www.capcut.cn/)。分别启动一次，完成自己的授权或登录，测试新建工程，保存工作后退出 Rhino 与 Blender。本机为 Rhino 8.30、Blender 5.2.0、剪映 12.0.0。剪映更新可能更改本地服务，其他版本请先跑样例。
3. 按 [Homebrew 官网](https://brew.sh/) 安装 Homebrew，按其终端提示添加 shellenv。新开终端，依次执行以下命令。已有 Codex CLI 时可跳过 npm 安装行。

```sh
brew install node@24 ffmpeg uv
export PATH="/opt/homebrew/opt/node@24/bin:$HOME/.local/bin:$PATH"
uv python install 3.12
npm install -g --prefix "$HOME/.local" @openai/codex@0.179.0
codex --version
```

新开终端后若找不到命令，重跑 export 行。启动 `codex` 后按提示登录，再退出会话。完整版软件、系统运行库、账号、许可证和原项目均需另行准备。Blender MCP 的 Python 依赖已随包提供。

## 2　部署并验收

把 ZIP 完整解压到 `~/VideoKit`。保留一份原始包，安装时会校验文件。全程使用普通用户，不要用 sudo。若目录不同，请先在终端切换到实际目录。

```sh
cd "$HOME/VideoKit"
zsh setup.sh plan
zsh setup.sh install
zsh setup.sh check
codex mcp list
```

- `plan` 只读。遇到缺少应用或内部组件时先解决缺项。`install` 按目标机路径生成配置，追加缺少的服务并备份原文件。同名项会保留，包括停用项。`config` 只打印配置示例。
- `check` 启动三个服务查询工具清单。本包基准为 Rhino 32 项、Blender 13 项、Plus 7 项。若同名服务来自其他版本，以实际返回为准。
- 在 Rhino 新建模型并输入 `_MCPStart`。在 Blender 偏好设置勾选 MCP for Blender，然后在三维视图按 N，必要时点击 Connect to MCP server。启动剪映，返回首页。
- 运行 `zsh setup.sh live`，再重开 Codex 会话。确认 Rhino 有实例、Blender 协议为 22、剪映已连接。首页没有打开草稿时，剪映就绪标记可以是 False。只读自检不会替你创建模型或修改时间线。

## 3　先复现《晨风归舟》

播放 [7.6 秒参考视频](demo/参考成片.mp4)。保存好其他草稿，确保剪映空闲。

```sh
cd "$HOME/VideoKit"
mkdir -p "$HOME/Movies/VideoKit-Exports"
node scripts/demo.mjs > demo-basic.json
codex
```

**第一轮发给 Codex**

> 读取 demo-basic.json，把整个对象作为参数交给 jianying_plus 的 jianying_run_create_edit_and_export。只新建一个草稿，不调用剪映 AI 助手。完成后给出 projectId、实际成片路径、时长，并核对两段视频、首段缩放、配乐和两句字幕。

**第二轮为可选的剪映原生朗读**。先保存并关闭第一轮草稿，剪映保持运行。在同一目录另开终端执行 `node scripts/demo.mjs --full > demo-full.json`。下面的指令可接着在原会话运行。

> 用第一轮返回的 projectId 调用 jianying_search_assets，分别搜索 tone 的“小姐姐”和 transition 的“叠化”。核对 demo-full.json 内的字符串资源 ID。先告知我资源是否可用和可见的费用信息，等我确认可以把示例字幕交给剪映朗读后，再把 demo-full.json 交给 jianying_run_create_edit_and_export。新建另一份草稿，不能复用原成片名。资源不符时先停下，不要换成外部语音。

两轮 JSON 生成器只读取素材并输出参数。真正提交给 MCP 后才会写入、切换草稿并导出。搜索和朗读可能联网或收费，取决于账号权益。第一轮没有人声和转场。完整样例有两句朗读，起点分别为 0.4、4.0 秒，3.8 秒的切点有叠化。用 `zsh scripts/qc.sh "demo/参考成片.mp4"` 检查参考文件，再改用实际成片绝对路径。请另外试听。

## 4　转入自己的项目

```sh
cd "$HOME/VideoKit"
P="$HOME/Movies/BlockFilm"
zsh scripts/new_project.sh "$P"
```

打开 `00_plan` 的分镜、旁白及指令，按手册第 6–8 页执行。项目模板是 30 秒练习，未包含建筑模型。每段使用单独的 PNG 序列，从 0001.png 开始。以下首行以 S01 为例。五个镜头都编码好后，再运行第二行，把“草稿ID”换成剪映新建空草稿返回的 projectId。

```sh
zsh scripts/frames.sh "$P/03_frames/S01" 150 "$P/04_clips/S01.mp4"
"$(uv python find 3.12)" scripts/assemble.py "$P" "草稿ID"
```

脚本读取模板格式的 UTF-8 CSV，要求从零开始连续排列，镜头帧数和时间按 30 fps 换算一致，1–48 段视频同一画幅，SRT 不重叠且不越过片尾。检查后生成 `06_edit/rough-cut.json`。让 Codex 核对并一次性交给 `jianying_edit_task`，再用 `speak_subtitles` 给已有字幕配音。脚本不会自动提交。旧参数文件需先另存。

## 5　保留旧环境

- `zsh setup.sh remove` 仅撤销本工具新写的完整配置块。已手工改过会停止。插件、依赖、原有服务、模型和草稿均保留。
- 随包的 `tools/jianying_plus/PLUS.md` 是开发版原始说明。部署及撤销请优先使用本文件的命令。无需安装官方剪映 MCP 或 Skill，已有的官方配置会保留。
- 本工具包含能运行本机代码的插件。只启用来源可信的插件和工程，保持监听在本机。不要把自己的 Codex 配置、账号令牌、剪映临时连接文件或无权分发的项目一起转交。
