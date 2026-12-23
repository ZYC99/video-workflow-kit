"""Windows x64 installer for Codex. No administrator access, no GUI launch."""
import hashlib,json,os,platform,re,shutil,stat,subprocess,sys,tempfile,tomllib,zipfile
from pathlib import Path
from datetime import datetime

ROOT=Path(__file__).resolve().parents[1]
T=ROOT/'tools'
HOME=Path.home()
LOCAL=Path(os.environ.get('LOCALAPPDATA',HOME/'AppData/Local'))
ROAM=Path(os.environ.get('APPDATA',HOME/'AppData/Roaming'))
BASE=LOCAL/'CodexVideoKit/v1'
PY=BASE/'env/Scripts/python.exe'
RH=ROAM/'McNeel/Rhinoceros/packages/8.0/Rhino-MCP-Platform/0.4.1'
ROUTER=RH/'router/win-x64/rhino-mcp-router.exe'
ADDON=ROAM/'Blender Foundation/Blender/5.2/scripts/addons/blender_mcp.py'
CONF=Path(os.environ.get('CODEX_HOME',HOME/'.codex')).expanduser().resolve()/'config.toml'
NAMES=['rhino','blender','jianying_plus','jianying_draft']
START='# BEGIN VideoKit Windows x64 v1'
END='# END VideoKit Windows x64 v1'
RECORD=BASE/'installed.toml'
def need(ok,msg):
    if not ok: raise ValueError(msg)
def sha(f): return hashlib.sha256(f.read_bytes()).hexdigest()
def verify():
    manifest=ROOT/'SHA256SUMS'
    count=0
    for line in manifest.read_text('utf8').splitlines():
        digest,name=line.split('  ',1)
        path=(ROOT/name).resolve()
        need(path.is_relative_to(ROOT) and path.is_file() and sha(path)==digest,'校验失败，请重新解压原始发行包。'+name)
        count+=1
    need(count>40,'校验清单不完整。')
    print('包内校验通过',count)
def write(path,blob):
    path.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as f:
        f.write(blob)
    os.replace(f.name,path)
def read():
    need(not CONF.is_symlink(),'配置是符号链接，请手动核对。')
    b=CONF.read_bytes() if CONF.exists() else b''
    return b,tomllib.loads(b.decode('utf-8-sig')).get('mcp_servers',{})
def update(old,new):
    tomllib.loads(new.decode('utf-8-sig'))
    need(read()[0]==old,'配置已变化，请重新运行。')
    if CONF.exists():
        backup=CONF.with_name('config.toml.before-videokit-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
        write(backup,old)
        print('备份',backup)
    write(CONF,new)
    need(read()[0]==new,'写入后复核失败。')
def generate(names):
    node=shutil.which('node')
    need(node,'请安装 Node.js 24 x64，重新打开终端。')
    need(int(subprocess.check_output([node,'-p','process.versions.node.split(".")[0]'],text=True))>=20,'请安装 Node.js 24。')
    common={k:os.environ[k] for k in ['APPDATA','LOCALAPPDATA','USERPROFILE','SystemRoot','TEMP','TMP'] if os.environ.get(k)}
    custom={k:os.environ[k] for k in ['JIANYING_DRAFTS_ROOT','JIANYING_APP_PATH','JIANYING_NATIVE_BRIDGE_DISCOVERY'] if os.environ.get(k)}
    need(all(Path(v).is_absolute() for v in custom.values()),'自定义剪映目录须使用本机绝对路径。')
    ff=[Path(shutil.which(f)).parent for f in ['node','ffmpeg','ffprobe'] if shutil.which(f)]
    system=Path(os.environ.get('SystemRoot',r'C:\Windows'))
    path=os.pathsep.join(dict.fromkeys(str(p) for p in [*ff,system/'System32',system]))
    benv=dict(common,BLENDER_HOST='127.0.0.1',BLENDER_PORT='9876',DISABLE_TELEMETRY='true',PYTHONUTF8='1')
    denv=dict(common,PYTHONUTF8='1')
    if 'JIANYING_DRAFTS_ROOT' in custom: denv['JIANYING_DRAFTS_ROOT']=custom['JIANYING_DRAFTS_ROOT']
    values=dict(ROUTER=ROUTER,PY=PY,NODE=node,PLUS=BASE/'jianying_plus/src/mcp.mjs',DRAFT=BASE/'draft.py',
                RHENV=common,BENV=benv,JENV=dict(common,**custom,PATH=path),DENV=denv)
    def quote(x):return json.dumps(str(x),ensure_ascii=False)
    def field(m):
        value=values[m[1]]
        if isinstance(value,dict):return '{ '+', '.join(k+' = '+quote(v) for k,v in value.items())+' }'
        return quote(value)
    raw=(ROOT/'config/servers.toml.in').read_text('utf8')
    chunks=re.split(r'(?=^\[mcp_servers\.\w+\]$)',re.sub('@([A-Z]+)@',field,raw),flags=re.M)
    block='\n'.join(c.strip()+'\n' for c in chunks if any(c.startswith('[mcp_servers.'+name+']') for name in names))
    need(set(tomllib.loads(block)['mcp_servers'])==set(names),'配置模板不完整。')
    return block
def install_rhino():
    mark=RH.parent/'manifest.txt'
    need(not mark.exists() or mark.read_text('utf-8-sig').strip()==RH.name,'Rhino 已选择其他插件版本，请核对。')
    archive=next((T/'rhino').glob('*-win.yak'))
    need(sha(archive)=='d1b27f7156e3aefa5c9fd3dc7ce16cf5b8df84f222234650c1cb742b0573fb8b','官方 Rhino 包摘要不符。')
    RH.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(archive) as z:
        if RH.exists():
            for k in ('router/win-x64/rhino-mcp-router.exe','net48/RhinoAI.rhp','net8.0/RhinoAI.rhp'):
                need((RH/k).is_file() and (RH/k).read_bytes()==z.read(k),'现有 Rhino 插件不同，已保留。')
        else:
            need(not any(p.is_dir() for p in RH.parent.iterdir()),'请先核对已有的 Rhino 插件版本。')
            with tempfile.TemporaryDirectory(dir=RH.parent) as tmp:
                package=Path(tmp)/'plugin'
                for m in z.infolist():
                    rel=Path(m.filename)
                    need(not rel.anchor and '..' not in rel.parts and not stat.S_ISLNK(m.external_attr>>16),'Yak 路径异常。')
                    z.extract(m,package)
                package.rename(RH)
    if not mark.exists():write(mark,b'0.4.1\n')
    need(ROUTER.is_file(),'未找到 Rhino 路由器。')
def provision(names):
    BASE.mkdir(parents=True,exist_ok=True)
    if 'rhino' in names:install_rhino()
    if {'blender','jianying_draft'} & set(names):
        if not PY.exists(): subprocess.run([sys.executable,'-m','venv',str(BASE/'env')],check=True)
        need((BASE/'env/pyvenv.cfg').is_file(),'独立 Python 环境异常。')
        pip=[str(PY),'-m','pip','--isolated','--disable-pip-version-check']
        subprocess.run(pip+['install','--quiet','--no-index','--only-binary=:all:','--find-links',str(T/'wheels'),'-r',str(T/'requirements.lock')],check=True)
        subprocess.run(pip+['check'],check=True)
    if 'blender' in names:
        src=T/'blender/blender_mcp.py'
        need(not ADDON.exists() or sha(ADDON)==sha(src),'已有不同版本 Blender 插件，已保留。')
        if not ADDON.exists(): write(ADDON,src.read_bytes())
    if 'jianying_draft' in names:
        src=ROOT/'scripts/draft.py'
        dest=BASE/'draft.py'
        need(not dest.exists() or sha(dest)==sha(src),'保留现有不同版本的草稿脚本。')
        if not dest.exists():write(dest,src.read_bytes())
    if 'jianying_plus' in names:
        src=T/'jianying_plus'
        target=BASE/'jianying_plus'
        if target.exists():
            need(all((target/f.relative_to(src)).is_file() and sha(f)==sha(target/f.relative_to(src)) for f in src.rglob('*') if f.is_file()),'保留已有不同版本 Plus。')
        else:
            with tempfile.TemporaryDirectory(dir=BASE) as tmp:
                tmpcopy=Path(tmp)/'copy'
                shutil.copytree(src,tmpcopy)
                tmpcopy.rename(target)
def main():
    action=sys.argv[1] if len(sys.argv)>1 else 'plan'
    args=sys.argv[2:]
    if action=='verify': verify();return
    if action=='config':print(generate(NAMES));return
    if action in ('new','frames','qc','demo','assemble','draft','doctor'):
        from workflow import execute
        return execute(action,args,PY)
    old,servers=read()
    if action in ('check','live'):
        from probe import run_checks
        return run_checks(servers,action=='live')
    if action=='remove':
        if START.encode() not in old:print('无新增配置。');return
        need(RECORD.is_file() and old.count(START.encode())==old.count(END.encode())==1,'配置标记或记录异常。')
        block=RECORD.read_bytes()
        need(block and old.count(block)==1 and START.encode() in block and END.encode() in block,'配置已修改，请参照备份手动处理。')
        update(old,old.replace(block,b'',1));print('已撤销新增的注册项，保留工具、插件、素材和草稿。');return
    need(action in ('plan','install'),'支持 plan / verify / config / install / check / live / doctor / remove / new / frames / assemble / draft / demo / qc')
    names=[n for n in NAMES if n not in servers]
    print('系统',sys.platform,platform.machine(),sys.version.split()[0])
    for c in ('codex','node','ffmpeg','ffprobe'): print(c,shutil.which(c) or '未找到')
    print('目标配置',CONF,'\n待注册',names,'\n保留同名项',[n for n in NAMES if n in servers])
    print('Rhino',ROUTER,'\nBlender',ADDON,'\n服务目录',BASE)
    if action=='plan':return
    need(sys.platform=='win32' and platform.machine().lower() in ('amd64','x86_64') and sys.maxsize>2**32 and sys.version_info[:2]==(3,12),'请用 Windows x64 的原生 Python 3.12 x64。')
    verify()
    if not names:return
    need(START.encode() not in old and END.encode() not in old,'旧配置块不完整，请先核实。')
    block=(('\n' if old else '')+START+'\n'+generate(names)+END+'\n').encode('utf8')
    new=tomllib.loads((old+block).decode('utf-8-sig'))['mcp_servers']
    need(all(new[n]==v for n,v in servers.items()),'会改变原有配置，已停止。')
    provision(names)
    write(RECORD,block);update(old,old+block)
    print('注册完成。运行 setup.cmd check，再按手册启用应用内插件。')
if __name__=='__main__':
    if sys.argv[1:2] == ['effects']:
        fx = ROOT/'video_effects'/'install.py'
        if not fx.is_file():
            fx = ROOT.parent/'video_effects'/'install.py'
        if not fx.is_file():
            sys.exit('请解压含 video_effects 的新版完整包。')
        sys.exit(subprocess.call([sys.executable, '-X', 'utf8', '-B', str(fx), *sys.argv[2:]]))
    try:sys.exit(main() or 0)
    except (OSError,ValueError,KeyError,RuntimeError,subprocess.CalledProcessError) as e: sys.exit('未完成。'+str(e))

