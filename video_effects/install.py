"""Provision a per-user Remotion and MCP workspace. Never starts a desktop app."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime
import tomllib

ROOT = Path(__file__).resolve().parent
VERSION = "1.1.0"
WIN = sys.platform == "win32"
BASE = (Path(os.environ.get("LOCALAPPDATA", Path.home() / "AppData/Local")) / "CodexVideoKit"
        if WIN else Path.home() / ".local/share/codex-video-kit")
TARGET = BASE / "effects" / VERSION
CONFIG = Path(os.environ.get("CODEX_HOME", Path.home() / ".codex")).expanduser().resolve() / "config.toml"
RECORD = TARGET / "installed.toml"
START = "# BEGIN VideoKit video_effects"
END = "# END VideoKit video_effects"
FILES = ["package.json", "package-lock.json", "assets/eclipse.m4a", "assets/beats.json",
         "src/art.mjs", "src/audio.mjs", "src/client.mjs", "src/eclipse.mjs", "src/paint.mjs",
         "src/render.mjs", "src/server.mjs", "src/studio.jsx", "test/render.test.mjs"]


def need(ok, message):
    if not ok:
        raise RuntimeError(message)


def which(name):
    path = shutil.which(name)
    need(path, "找不到 " + name + "，请确认 PATH 后重开终端。")
    return os.path.abspath(path)


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        f.write(data)
    os.replace(f.name, path)


def read_config():
    need(not CONFIG.is_symlink(), "请先检查配置文件的符号链接。")
    return CONFIG.read_bytes() if CONFIG.exists() else b""


def parse(raw):
    return tomllib.loads(raw.decode("utf-8-sig"))


def update(old, new):
    # The operation must preserve every setting other than this one MCP.
    def other(raw):
        doc = parse(raw)
        servers = doc.setdefault("mcp_servers", {})
        servers.pop("video_effects", None)
        return doc

    need(other(old) == other(new), "检测到其它设置变化，已停止写入。")
    if new == old:
        return
    need(read_config() == old, "配置刚被其他程序修改，请重试。")
    if old:
        backup = CONFIG.with_name("config.toml.before-effects-" + datetime.now().strftime("%Y%m%d-%H%M%S-%f"))
        write(backup, old)
        print("配置备份", backup)
    write(CONFIG, new)


def npm(*args):
    exe = which("npm.cmd" if WIN else "npm")
    subprocess.run([exe, *args], cwd=TARGET, check=True)


def check_runtime(node):
    code = "import('remotion').then(r=>{if(r.VERSION!=='4.0.551')process.exit(1)});" \
           "require('@napi-rs/canvas').createCanvas(2,2);require('@rspack/core');" \
           "require('@modelcontextprotocol/sdk/server/mcp.js');require('zod')"
    return subprocess.run([node, "-e", code], cwd=TARGET, capture_output=True).returncode == 0


def provision(node):
    need(int(subprocess.check_output([node, "-p", "process.versions.node.split('.')[0]"])) >= 22,
         "请安装 Node.js 24。")
    lock = TARGET / "package-lock.json"
    reuse = lock.exists() and lock.read_bytes() == (ROOT / lock.name).read_bytes()
    for rel in FILES:
        src, dest = ROOT / rel, TARGET / rel
        need(src.is_file() and not src.is_symlink(), "源文件缺失或不是普通文件 " + rel)
        need(dest.resolve().is_relative_to(TARGET.resolve()), "安装目录异常。")
        write(dest, src.read_bytes())
    if not reuse or not check_runtime(node):
        need(not (TARGET / "node_modules").is_symlink(), "依赖目录不能是符号链接。")
        npm("ci", "--include=optional", "--ignore-scripts", "--no-audit", "--no-fund")
    need(check_runtime(node), "缺少本平台原生依赖。请核对 Node 架构及 npm 网络后重试安装。")


def invoke(config, *args):
    node = config["command"]
    server = Path(config["args"][0])
    need(server == TARGET / "src/server.mjs", "请检查同名服务路径。")
    subprocess.run([node, str(server.with_name("client.mjs")), *args], check=True,
                   env={**os.environ, **config["env"]})


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", nargs="?", default="plan",
                        choices=["plan", "install", "check", "demo", "browser", "remove"])
    parser.add_argument("output", nargs="?")
    args = parser.parse_args()
    old = read_config()
    current = parse(old).get("mcp_servers", {}).get("video_effects")
    if args.action == "plan":
        print("安装位置", TARGET, "\n配置文件", CONFIG, "\n已有同名服务", current is not None)
        return
    if args.action == "remove":
        if current is None:
            return
        block = RECORD.read_bytes() if RECORD.is_file() else b""
        need(block and old.count(block) == 1, "同名配置不是原始安装块，已保留。")
        new = old.replace(block, b"", 1)
        need("video_effects" not in parse(new).get("mcp_servers", {}), "仍存在同名配置。")
        update(old, new)
        print("已移除注册，保留本地依赖和素材。")
        return
    if args.action == "browser":
        need((TARGET / "package.json").exists(), "请先安装。")
        npm("run", "browser")
        return
    if args.action in ("check", "demo"):
        need(current and RECORD.is_file() and RECORD.read_bytes() in old, "找不到匹配的注册，请先 install。")
        if args.action == "check":
            invoke(current, "check")
        else:
            invoke(current, "demo", str(Path(args.output or "Eclipse.mp4").expanduser().absolute()))
        return

    node = which("node")
    env = {"VIDEO_EFFECTS_FFMPEG": which("ffmpeg"), "VIDEO_EFFECTS_FFPROBE": which("ffprobe")}
    spec = {"command": node, "args": [str(TARGET / "src/server.mjs")],
            "tool_timeout_sec": 1200, "startup_timeout_sec": 45}
    lines = [START, "[mcp_servers.video_effects]"]
    lines += [f"{k} = {json.dumps(v, ensure_ascii=False)}" for k, v in spec.items()]
    lines += ["[mcp_servers.video_effects.env]"]
    lines += [f"{k} = {json.dumps(v, ensure_ascii=False)}" for k, v in env.items()]
    block = ("\n".join(lines + [END, ""])).encode("utf8")
    spec["env"] = env
    if current is not None:
        need(RECORD.is_file() and RECORD.read_bytes() == block and block in old and current == spec,
             "已有其它 video_effects 配置，已原样保留。")
        new = old
    else:
        need(START.encode() not in old and END.encode() not in old, "存在不完整的旧配置块。")
        new = old + (b"\n" if old and not old.endswith(b"\n") else b"") + block
    need(parse(new)["mcp_servers"]["video_effects"] == spec, "配置检查失败。")
    provision(node)
    invoke(spec, "check")
    write(RECORD, block)
    update(old, new)
    print("安装成功", TARGET, "\n请新开 Codex 会话加载 video_effects。")


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit("未完成。" + str(error))
