# Windows 适配说明

本目录为 0.5.0-win.1 实验版。在 Windows 上使用盘符绝对路径，支持本机命名管道、草稿目录发现和两种草稿文件名。先读工具包顶层 README，运行 setup.cmd doctor --engine。下方保留的是 macOS 源分支说明，路径、实测数据和终端命令只适用于原分支。Windows 尚需实机验证，不要用重要工程试写。请通过 setup.cmd remove 撤销工具包配置。

# 剪映原生 Plus 使用说明

本地服务名为 `jianying_plus`，版本为 `0.5.0-local.1`。基于 [JianYing-agent-CLI 0.4.0](https://github.com/bear-0329/JianYing-agent-CLI/tree/dcbc8ff1e96c22bdcd3ac28814991316e7273ba8)，沿用 MIT 许可。在 macOS 剪映专业版 12.0.0 上验证。仓库保留上游代码与原始说明，以下内容适用于这个分支。

## 用字幕直接配音

在 Codex 里可以直接说“用 jianying_plus 给这个 SRT 配音，用剪映的小姐姐音色，每句话按原时间码开始，保留字幕、独立人声和配乐，别调用剪映 AI 助手”。

1. 保持剪映专业版运行，关闭目标草稿的编辑窗口。新建可以用 `jianying_create_draft`，它会返回 `projectId`。
2. 用 `jianying_search_assets` 搜索音色，参数例如 `{"projectId":"草稿ID","type":"tone","keyword":"小姐姐","limit":20}`。转场用 `type="transition"`。同名素材可能有多个，选择准确的 `resourceId`，保留字符串格式。
3. 把操作数组传给 `jianying_edit_task`。默认保存后打开草稿。还要继续编辑时传 `openAfter:false`。下面的例子用于已有主轨的草稿，替换路径和草稿 ID 后使用。

```json
{
  "projectId": "草稿ID",
  "openAfter": false,
  "operations": [
    {"type": "add_srt", "path": "/绝对路径/字幕.srt", "voiceId": "6855151419503153672", "speed": 1, "size": 9, "y": -0.68}
  ]
}
```

省略 `voiceId` 时只导入 UTF-8 SRT 字幕。已有字幕时，先用 `jianying_inspect_timeline` 查看 `subtitle`、`text` 和 `audio` 分组，再使用以下操作。

```json
{"type":"speak_subtitles","voiceId":"6855151419503153672","speed":1.05}
```

默认只配没有关联朗读的原生字幕。指定 `segmentIds` 字符串数组可选择特定字幕或普通文字。已有原生配音会跳过，显式选择已配音片段则报错。外部录音没有剪映的原文关联，不能自动识别。重复导入相同时间、相同内容的 SRT 会被拒绝。返回的 `cues` 包含字幕 ID、朗读音频 ID、起点和时长，`overrunMs` 表示朗读超出该句字幕的毫秒数。起点按帧对齐，超长语句不会自动截断或整体平移。

4. 用 `jianying_get_preview_state` 检查已打开的草稿，使用 `jianying_export` 导出至新的绝对路径。新建、编辑和导出可通过 `jianying_run_create_edit_and_export` 合并调用。工具参数以 `tools/list` 返回的 JSON Schema 为准。

## 时间线操作

时间单位为毫秒。分组里的 `index` 从 0 开始，每次新增或重新打开后建议重新检查时间线。下面数组中的路径是示例。实测音色和转场编号可能随账户、地区和剪映版本变化。

```json
[
  {"type":"add_video","path":"/素材/镜头一.mp4"},
  {"type":"set_canvas","width":1280,"height":720},
  {"type":"add_video","path":"/素材/镜头二.mp4"},
  {"type":"add_keyframes","target":"main","index":0,"frames":[{"timeMs":0,"scale":1},{"timeMs":3700,"scale":1.24}]},
  {"type":"add_transition","afterIndex":0,"transitionId":"6724845717472416269","durationMs":600},
  {"type":"add_audio","path":"/素材/配乐.wav","startMs":0,"materialStartMs":0,"durationMs":7600,"volume":55,"fadeInMs":250,"fadeOutMs":1000},
  {"type":"add_srt","path":"/素材/字幕.srt","voiceId":"6855151419503153672","size":9,"y":-0.68}
]
```

- `add_audio` 使用本地音频文件，`startMs` 控制时间线起点，`materialStartMs` 控制源文件入点。省略时长时取剩余部分。音量 100 为原声。
- `add_keyframes` 支持 `main`、`image`、`text`、`subtitle`、`audio` 分组。时间相对片段起点，按升序排列。画面支持 `x`、`y`、`scale`、`rotation`、`alpha`，中心为原点，右和上为正方向。音量用 `volume`，与画面属性分开写。为保护已有动画，仅在无关键帧的片段上添加。
- `add_transition` 的 `afterIndex` 指左侧主轨片段。要求右侧还有一段且该切点没有转场。
- `set_canvas` 显式设置宽高。横屏素材在新建草稿中可能沿用竖屏画布，建议按实际素材指定。
- 原有的 `add_video`、`add_image`、`add_text` 继续可用。首段视频沿用上游整段导入行为。

## 执行边界及验证

分支调用剪映本机的 videoeditor-service、资源检索和原生文本朗读，采用剪映提供的草稿读写功能。MCP 编辑操作不会向 Studio Agent 发送提示词，也不会自动换用其他语音引擎。搜索及合成可能联网，字幕正文可能提交至剪映服务。请仅使用有权处理的文本和素材。音色授权、可用性及费用以剪映账户实际显示为准。

操作逐项写入。失败时前序成功操作可能已经保留，先回读时间线再续做。不要同时用多个客户端编辑同一草稿。剪映更新后建议先在新建草稿测试。第一次实测每次编辑约需 30 秒，含配音的批次约需一分钟。单个 MCP 调用最多传 50 项，单个 `add_srt` 可一次导入多句字幕。未验证长片批量配音和其他系统版本。

本机验证样片《晨风归舟》长 7.6 秒，1280×720，30 fps，H.264 和 AAC。两句人声从 400 和 4000 毫秒开始，时长约 2333 和 2767 毫秒。视频、叠化、缩放、和弦、字幕和朗读由剪映导出，抽帧检查了转场和缩放，试听确认了人声和配乐。另一个测试草稿验证了给已有字幕补配音、重复运行跳过、音量和画面关键帧。

```sh
TMPDIR=$(mktemp -d /tmp/jyplus.XXXXXXXX) node --test test/*.test.mjs
codex mcp get jianying_plus --json
```

开发入口为 `src/plus-schema.mjs`、`src/plus.mjs`、`src/external-workflow.mjs` 和 `src/mcp.mjs`。该目录是本机已注册的服务入口，移动目录后需要同步更新 Codex 中的服务路径。只移除开发版注册可使用 `codex mcp remove jianying_plus`。
