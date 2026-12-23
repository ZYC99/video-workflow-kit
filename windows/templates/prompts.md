# Windows 制作指令

1. 只读检查。读取 00_plan/shots.csv 和 narration.srt。调用 rhino 的 list_slots、get_context 以及 blender 的 get_addon_status、get_scene_info。列出实例、单位、视口和插件状态，先不要改工程。
2. 在指定 3DM 副本上按建筑、道路、地面、植物分层，保留原单位、坐标和北向。将 OBJ、MTL 和纹理放入 02_exchange。用 10 × 4 × 3 米校验体对照 Rhino 和 Blender，再导入正式模型。
3. 在 BLEND 副本里布置材质、灯光、相机轨迹，冻结用于静帧对比的光照变化。先给我每个镜头的首、中、末帧，确认构图和穿帮后在本地渲染 1080p、30 fps，逐镜从 0001.png 输出到 03_frames。保留原文件。
4. 按分镜运行工具包的 setup.cmd frames，检查画幅、镜头时长、文件名和总帧数。然后运行 assemble。只生成草稿参数。已有版本保留，勿覆盖。
5. 走备用路径时，先确认我已退出剪映。核对 rough-cut.json 的画面和字幕来源，用 jianying_draft 的 draft_create 新建不重名的本地草稿。告诉我实际片段数和路径。暂不朗读、不导出。留在本地，勿提交生成的 JSON 或草稿。
6. 只有原生检查通过后才尝试 Plus。用 jianying_plus 新建测试草稿，核对 projectId，把带此 ID 的 rough-cut.json 交给 jianying_edit_task，保持 openAfter=false。回读时间线再检索音色。先询问我是否可向剪映发送字幕并使用此音色。获准后用 speak_subtitles 加一条试音，检查 overrunMs 和下句起点。不要重新导入字幕，不调用 Studio Agent。
7. 打开目标测试草稿后核对 projectId，再导出 1080P、30 fps 到 07_exports 的新文件。用 qc 检查音轨、帧数和时长，抽查字幕同步、切点和尾帧。保留草稿、场景、外链素材和检查记录。
