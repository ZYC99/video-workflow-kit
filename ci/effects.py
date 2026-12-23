"""Exercise the public setup commands with a disposable Codex profile on fresh runners."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import tomllib

if os.environ.get("GITHUB_ACTIONS") != "true":
    raise SystemExit("Use on a disposable GitHub Actions runner.")
root = Path(__file__).resolve().parents[1]
win = os.name == "nt"
launcher = [str(root / "windows/setup.cmd")] if win else ["zsh", str(root / "macos/setup.sh")]


def run(*cmd, cwd=root):
    subprocess.run(cmd, cwd=cwd, check=True)


with tempfile.TemporaryDirectory() as temp:
    home = Path(temp) / "独立 Codex"
    home.mkdir()
    os.environ["CODEX_HOME"] = str(home)
    conf = home / "config.toml"
    before = b'[mcp_servers.existing]\ncommand = "keep"\n'
    conf.write_bytes(before)
    run(*launcher, "effects", "install")
    registered = conf.read_bytes()
    config = tomllib.loads(registered.decode())["mcp_servers"]
    assert config["existing"]["command"] == "keep"
    target = Path(config["video_effects"]["args"][0]).parents[1]
    run(*launcher, "effects", "install")
    assert conf.read_bytes() == registered
    run(*launcher, "effects", "check")
    npm = shutil.which("npm.cmd" if win else "npm")
    run(npm, "test", cwd=target)
    run(npm, "run", "bundle", cwd=target)
    assert (target / "build/index.html").is_file()
    run(*launcher, "effects", "remove")
    assert conf.read_bytes() == before
    print("Independent video_effects installation and rollback verified.")
