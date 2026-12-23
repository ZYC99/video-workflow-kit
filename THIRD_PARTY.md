# 组件来源与分发说明

各第三方组件沿用相应项目及分发包所附许可。桌面软件、商业运行库、模型和用户凭据均未打包。样片《晨风归舟》用于验证剪辑、字幕和音轨，内含剪映原生朗读的版本为 Mac 参考成片。使用者须另行确认所用音色、素材、字体和软件的许可与费用。

| 组件 | 固定版本与来源 | 分发说明 |
|---|---|---|
| Rhino MCP | [McNeel RhinoAI 0.4.1](https://github.com/mcneel/RhinoAI/releases/tag/plugin-v0.4.1) | [MIT](windows/tools/rhino/LICENSE.txt)。Windows 发行包附官方 Yak，Mac 发行包从已安装插件的 11 个文件原样重新封装。 |
| MCP for Blender | [2.6.7](https://pypi.org/project/mcp-for-blender/2.6.7/) 及同版内置插件 2.9 | [GPL-3.0-or-later](windows/tools/blender/LICENSE)。随包有 [2.6.7 对应源代码](windows/tools/blender/mcp_for_blender-2.6.7.tar.gz) 和原始插件。LICENSE-MIT 是旧版声明。 |
| JianYing Native Plus | 基于 [JianYing-agent-CLI 0.4.0](https://github.com/bear-0329/JianYing-agent-CLI/tree/dcbc8ff1e96c22bdcd3ac28814991316e7273ba8) | [MIT](windows/tools/jianying_plus/LICENSE)。Mac 版 0.5.0-local.1，Windows 版 0.5.0-win.1 为本仓库的实验性修改。源码和测试位于各平台 tools/jianying_plus。 |
| pyJianYingDraft | [0.3.1](https://pypi.org/project/pyjianyingdraft/0.3.1/) | Windows 本地新建草稿。随包 PyPI wheel 保留 Apache 2.0 许可和第三方信息。 |
| 其他 Python 依赖 | [Windows 版本清单](windows/tools/requirements.lock) 和 [Mac 版本清单](macos/tools/blender/requirements.lock) | 发行 ZIP 包含 PyPI 原始 wheel。各组件的许可文件和项目链接可在相应 wheel 的 dist-info 中查看。 |

## video_effects

[Remotion 4.0.551](https://www.remotion.dev/license) 和 React、MCP TypeScript SDK、Zod、@napi-rs/canvas 等组件由安装器依据 [npm 锁文件](video_effects/package-lock.json) 获取，具体许可见各上游项目。FFmpeg 为本地外部程序，浏览器渲染组件可选，均由使用者自行安装。示例《日蚀》画面由本仓库代码绘制，配乐由 OpenAI Sound 为该示例生成。示例不附带系统字体。《晨风归舟》叠加版沿用原演示素材和人声。

自动化测试通过只代表所覆盖的安装、工具进程、模拟协议和草稿文件通过检查。应用界面的兼容性与服务资源可用性需要单独验证。
