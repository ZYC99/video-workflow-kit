"""macOS arm64 migration. Uses an isolated Python environment. Never starts a GUI."""
import argparse, hashlib, json, os, platform, plistlib, re, shutil, stat, subprocess, sys
import tempfile, time, tomllib, zipfile
from pathlib import Path
from datetime import datetime

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT/'tools'
NAMES = ['rhino','blender','jianying_plus']
START = '# BEGIN VideoKit macOS arm64 v1'
STOP = '# END VideoKit macOS arm64 v1'
APPS = {'Rhino 8':'8.30','Blender':'5.2.0','VideoFusion-macOS':'12.0.0'}
def require(ok, message):
    if not ok:
        raise RuntimeError(message)

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def save_atomic(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as f:
        f.write(data)
        os.fchmod(f.fileno(),0o600)
    os.replace(f.name,path)

def write_config(before,after):
    tomllib.loads(after)
    require((CONFIG.read_bytes() if CONFIG.exists() else b'')==before.encode(), '配置已变化，请重试。')
    if CONFIG.exists():
        backup=CONFIG.with_name('config.toml.before-videokit-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
        save_atomic(backup,before.encode())
        print('已备份',backup)
    save_atomic(CONFIG,after.encode())
    require(CONFIG.read_bytes()==after.encode(),'写入后校验失败')
    print('配置已更新',CONFIG)

def existing():
    require(not CONFIG.is_symlink(),'配置文件是符号链接。请改用手动配置，保留现有链接。')
    text=CONFIG.read_bytes().decode('utf-8') if CONFIG.exists() else ''
    return text, tomllib.loads(text).get('mcp_servers',{})

def generate(names):
    node = shutil.which('node')
    ff = shutil.which('ffmpeg')
    require(node and ff and shutil.which('ffprobe'), '找不到 node、ffmpeg 或 ffprobe，请核对 PATH。')
    require(int(subprocess.check_output([node,'-p','process.versions.node.split(".")[0]'],text=True))>=20,
            '安装包推荐使用 Node.js 24。')
    tmp=subprocess.check_output(['/usr/bin/getconf','DARWIN_USER_TEMP_DIR'],text=True).strip()
    vals={'ROUTER':ROUTER,'BLENDER':VENV/'bin/mcp-for-blender','NODE':node,
          'JY':BASE/'jianying_plus/src/mcp.mjs','BRIDGE':Path(tmp)/'infinite-canvas-native-bridge.json',
          'BINPATH':os.pathsep.join(dict.fromkeys([str(Path(node).parent),str(Path(ff).parent),
                  str(Path(shutil.which('ffprobe')).parent),'/opt/homebrew/bin','/usr/local/bin','/usr/bin','/bin','/usr/sbin','/sbin']))}
    raw=(ROOT/'config/servers.toml.in').read_text()
    rendered=re.sub(r'@([A-Z]+)@', lambda m: json.dumps(str(vals[m[1]]),ensure_ascii=False), raw)
    sections=re.split(r'(?=^\[mcp_servers\.\w+\]$)',rendered,flags=re.M)
    code='\n'.join(s for s in sections if any(s.startswith('[mcp_servers.'+n+']') for n in names))
    if names:
        require(set(tomllib.loads(code)['mcp_servers'])==set(names),'配置模板不完整。')
    return code

def software():
    bad=[]
    for app,want in APPS.items():
        info=Path('/Applications')/(app+'.app')/'Contents/Info.plist'
        version=plistlib.loads(info.read_bytes()).get('CFBundleShortVersionString','未知') if info.exists() else '未找到'
        print(app, version, '  参考版本',want)
        if not info.is_file() or (app=='Blender' and not version.startswith('5.2')): bad.append(app)
    for cmd in ['codex','node','ffmpeg','ffprobe','uv']:
        print(cmd,shutil.which(cmd) or '未找到')
    print('Python',platform.python_version(),platform.machine())
    for suffix in ['Frameworks/bun','Frameworks/videoeditor_addon.node','Resources/canvas_agent/runtime/videoeditor-service.mjs',
                   'Resources/canvas_agent/runtime/agent-runtime-addon-preload.mjs']:
        if not (Path('/Applications/VideoFusion-macOS.app/Contents')/suffix).is_file():
            bad.append(suffix)
    return bad

def install_rhino():
    archive=next((TOOLS/'rhino').glob('*.yak'))
    marker=RH.parent/'manifest.txt'
    require(not marker.exists() or marker.read_text().strip()==RH.name,
            'Rhino MCP 已选择其他版本，保留原配置。请通过包管理器核对版本。')
    if RH.exists():
        with zipfile.ZipFile(archive) as z:
            for key in ['RhinoAI.rhp','router/osx-arm64/rhino-mcp-router','router/osx-arm64/libe_sqlite3.dylib']:
                require((RH/key).is_file() and (RH/key).read_bytes()==z.read(key),'已有不同的 Rhino 插件，保留原文件，请手动检查。')
        require(os.access(ROUTER,os.X_OK),'现有 Rhino 路由器缺少执行权限。请通过 Rhino 包管理器重新安装。')
        if not marker.exists(): save_atomic(marker,(RH.name+'\n').encode())
        print('复用 Rhino 插件')
        return
    require(not RH.parent.exists() or not any(f.is_dir() for f in RH.parent.iterdir()),
            '检测到其他版本的 Rhino MCP。请在 Rhino 包管理器确认版本后按手册手动配置。')
    RH.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=RH.parent) as tmp,zipfile.ZipFile(archive) as z:
        unpacked=Path(tmp)/'package'
        for entry in z.infolist():
            p=Path(entry.filename)
            require(not p.is_absolute() and '..' not in p.parts and not stat.S_ISLNK(entry.external_attr>>16),'Yak 路径异常')
            z.extract(entry,unpacked)
        for name in ['manifest.yml','RhinoAI.rhp','router/osx-arm64/rhino-mcp-router','router/osx-arm64/libe_sqlite3.dylib']:
            require((unpacked/name).is_file(),'Yak 缺失 '+name)
        (unpacked/'router/osx-arm64/rhino-mcp-router').chmod(0o755)
        unpacked.rename(RH)
    if not marker.exists(): save_atomic(marker,(RH.name+'\n').encode())
    print('已部署 Rhino 包',RH)

def install_blender():
    src=TOOLS/'blender'
    addon=src/'blender_mcp.py'
    require(not ADDON.exists() or sha(ADDON)==sha(addon),'已有不同的 Blender 插件，未覆盖。请在偏好设置核对版本。')
    if not ADDON.exists():
        ADDON.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(addon,ADDON)
    if not VENV.exists():
        subprocess.run(['uv','venv','--offline','--python',sys.executable,str(VENV)],check=True)
    require((VENV/'pyvenv.cfg').exists(),'虚拟环境目录冲突')
    subprocess.run(['uv','pip','install','--offline','--no-index','--find-links',str(src/'wheels'),
                   '--python',str(VENV/'bin/python'),'-r',str(src/'requirements.lock')], check=True)
    require((VENV/'bin/mcp-for-blender').is_file(),'Blender MCP 安装失败')
    print('请在 Blender 偏好设置中启用 MCP for Blender。')

def install_jy():
    source=TOOLS/'jianying_plus'
    dest=BASE/'jianying_plus'
    if dest.exists():
        require(all((dest/p.relative_to(source)).is_file() and sha(p)==sha(dest/p.relative_to(source))
                    for p in source.rglob('*') if p.is_file()),'已有不同的 Plus 源码，保留原文件。')
    else:
        with tempfile.TemporaryDirectory(dir=BASE) as tmp:
            new=Path(tmp)/'plus'
            shutil.copytree(source,new)
            new.rename(dest)
    print('剪映 Plus',dest)

def main():
    before,old=existing()
    if ARGS.action=='remove':
        if START not in before:
            print('无本工具写入的配置。');return
        require(before.count(START)==before.count(STOP)==1,'标记异常，未改动配置。')
        start=before.index(START)
        end=before.index(STOP,start)+len(STOP)
        section=before[start:end]
        require((BASE/'installed.toml').exists() and section==(BASE/'installed.toml').read_text().strip(),
                '配置块被修改，已停止自动移除。请对照备份手动处理。')
        after=before[:start].removesuffix('\n')+before[end:].removeprefix('\n')
        write_config(before,after)
        print('已移除本工具注册的服务，插件、虚拟环境、用户草稿与素材保持原样。');return
    if ARGS.action in ('check','live'):
        from probe import run_checks
        return run_checks(old,ARGS.action=='live')
    if ARGS.action=='config':
        print(generate(NAMES));return
    bad=software()
    missing=[n for n in NAMES if n not in old]
    print('目标配置',CONFIG,'\n已有同名项将保留', [n for n in NAMES if n in old],'\n待新增',missing)
    if bad:print('请核对软件与文件',bad)
    if ARGS.action=='plan' or not missing: return
    require(not bad, '请按手册安装软件后重试。')
    require(sys.platform=='darwin' and platform.machine()=='arm64' and sys.version_info[:2]==(3,12),
            '自动安装仅支持 Apple Silicon Mac 和 Python 3.12。')
    require(START not in before and STOP not in before,'已有安装标记，先核对配置。')
    block=START+'\n'+generate(missing).strip()+'\n'+STOP
    after=before+('\n' if before else '')+block+'\n'
    parsed=tomllib.loads(after)
    require(all(parsed['mcp_servers'][k]==v for k,v in old.items()),'原有服务将被改变，已停止。')
    BASE.mkdir(parents=True,exist_ok=True)
    if 'rhino' in missing: install_rhino()
    if 'blender' in missing: install_blender()
    if 'jianying_plus' in missing: install_jy()
    save_atomic(BASE/'installed.toml',block.encode())
    write_config(before,after)
    print('请按手册启用插件。先用 check 测服务，再打开三个应用运行 live。')

if __name__ == '__main__':
    if sys.argv[1:2] == ['effects']:
        fx = ROOT/'video_effects'/'install.py'
        if not fx.is_file():
            fx = ROOT.parent/'video_effects'/'install.py'
        if not fx.is_file():
            sys.exit('请解压含 video_effects 的新版完整包。')
        sys.exit(subprocess.call([sys.executable, '-X', 'utf8', '-B', str(fx), *sys.argv[2:]]))
    parser=argparse.ArgumentParser()
    parser.add_argument('action',nargs='?',default='plan',choices=['plan','config','install','check','live','remove'])
    ARGS=parser.parse_args()
    HOME=Path.home()
    CONFIG=Path(os.environ.get('CODEX_HOME',str(HOME/'.codex'))).expanduser().resolve()/'config.toml'
    support=HOME/'Library/Application Support'
    RH=support/'McNeel/Rhinoceros/packages/8.0/Rhino-MCP-Platform/0.4.1'
    ROUTER=RH/'router/osx-arm64/rhino-mcp-router'
    ADDON=support/'Blender/5.2/scripts/addons/blender_mcp.py'
    BASE=HOME/'.local/share/codex-video-kit/v1'
    VENV=BASE/'blender-env'
    try:
        sys.exit(main() or 0)
    except (RuntimeError, OSError, ValueError, subprocess.CalledProcessError) as e:
        sys.exit('未完成。'+str(e))
