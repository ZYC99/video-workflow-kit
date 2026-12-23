# 给 Codex 的分步指令

分别复制使用。以下是练习设定，请按自己的实际模型、资料和目标修改。

## 01 只读检查

如已建项目，先读 00_plan/shots.csv 和 00_plan/narration.srt。用 rhino.list_slots 确认目标实例，用 get_context 读取模型单位、图层与视口。用 blender.get_addon_status 和 get_scene_info 检查场景。调用 jianying_plus.jianying_get_preview_state，告诉我是否有正在编辑的草稿。先报告可用项和缺项，保留所有打开的工程。

## 02 建筑模型交接

只处理我指定的 Rhino 副本。把建筑、地面、植被、标识分开，确认基点和北向。保留原工程坐标记录，导出工作副本到 02_exchange。用一个宽 10 米、深 4 米、高 3 米的校验体测试轴向。把选中的几何网格化，经 OBJ 导入 Blender 新集合。报告两边实测宽深高和建筑数量，有尺度或轴向问题时先修正副本。原模型不要覆盖。

## 03 分镜和动画

按 00_plan/shots.csv 构建 30 秒、1920×1080、30 fps 的建筑短片，先做 S01。用 Blender 建独立场景或副本，固定目标光照，避免把原有的多套灯光状态插值成闪烁。相机从鸟瞰缓推，输出首帧、中帧、末帧供我确认。只使用本机渲染，未经允许不要调用付费生成或云渲染。

## 04 渲染与转换

按确定的分镜单独渲染每个镜头。每个镜头从 0001.png 起，写入 03_frames/S01 等目录。检查连续帧、朝向、缺贴图和时长，调用工具包里的 scripts/frames.sh 合成 04_clips/S01.mp4 等文件，最后列出各段帧数，总计 900 帧。已存在的版本先保留，失败只补缺帧。

## 05 剪映组装

只用 jianying_plus 新建不重名的草稿，保留当前其他草稿。按手册第 8 页用 scripts/assemble.py 和新草稿的 projectId 生成 06_edit/rough-cut.json，复核路径后将其完整交给 jianying_edit_task 一次。五段 MP4 应依次进入主轨，第一段后设置 1920×1080 画布。最后只导入一次 00_plan/narration.srt，先不传 voiceId。各轮编辑保持 openAfter=false，写完后用 jianying_inspect_timeline 检查镜头时长和字幕 ID。只在已经选定且授权的切点和素材上加转场及配乐。不要调用 Studio Agent。

## 06 试音与正式配音

在上一步关闭的测试草稿里搜索音色“小姐姐”。先列出名称和字符串资源 ID，核实服务权益。仅在我确认可以把本次字幕送给剪映朗读后，用 speak_subtitles 配第一条，提供 segmentIds。检查回读的 audioStartMs、audioDurationMs 和 overrunMs。通过后再朗读其余未配音字幕。重新检查每句关联、超时和与下句的重叠，不重复导入 SRT。

## 07 导出和复验

先确认剪映中没有其他未保存工程。手动打开刚才的草稿后，用 jianying_get_preview_state 确认 projectId 和时长，使用 jianying_export 以 1080P、30 fps 导出到 07_exports 的新文件。调用 scripts/qc.sh 检查音视频，在每个切点前后及有声处抽查。保留 3dm、blend、外链资源、镜头、剪映草稿信息、字幕、操作记录和成片。报告未验证之处。
