"""Exercise setup and the offline draft on Windows. Confine all writes to a disposable profile."""
import os, tempfile, json, pathlib, subprocess, sys, shutil, tomllib
from pathlib import Path
root=Path(__file__).resolve().parents[1]
if sys.platform!='win32':raise SystemExit('Windows test only')
if not __debug__:raise SystemExit('Do not run this validation with python -O.')
with tempfile.TemporaryDirectory(prefix="VideoKit-") as td:
    work=Path(td)/'新 用户'
    kit=work/'视频 工具'
    shutil.copytree(root,kit)
    env=dict(os.environ,USERPROFILE=str(work),APPDATA=str(work/'Roaming'),LOCALAPPDATA=str(work/'Local'),
             CODEX_HOME=str(work/'Codex'),JIANYING_DRAFTS_ROOT=str(work/'测试草稿'),PYTHONUTF8='1',PYTHONDONTWRITEBYTECODE='1')
    config=Path(env['CODEX_HOME'])/'config.toml'
    config.parent.mkdir();Path(env['JIANYING_DRAFTS_ROOT']).mkdir()
    original=b'[mcp_servers.existing]\r\ncommand = "existing-tool"\r\n'
    config.write_bytes(original)
    def cmd(*args, fail=False):
        print('>>',args[0],flush=True)
        r=subprocess.run([sys.executable,'-B','-X','utf8',str(kit/'scripts/manage.py'),*map(str,args)],cwd=kit,env=env)
        assert (r.returncode!=0)==fail, args
    cmd('plan')
    cmd('install')
    config1=config.read_bytes()
    assert next(config.parent.glob('config.toml.before-*')).read_bytes()==original
    assert set(tomllib.loads(config1.decode())['mcp_servers'])=={'existing','blender','rhino','jianying_plus','jianying_draft'}
    cmd('install')
    assert config.read_bytes()==config1
    cmd('check')
    cmd('new',work/'练习')
    cmd('new',work/'练习',fail=True)
    for mode in ['basic','offline','full']:
        cmd('demo',mode)
        data=json.loads((kit/f'demo-{mode}.json').read_text('utf8'))
        assert ('voiceId' in data['operations'][-1])==(mode=='full')
        assert all(Path(op['path']).is_file() for op in data['operations'] if 'path' in op)
    cmd('draft','demo-offline.json','新建样例')
    draft=Path(env['JIANYING_DRAFTS_ROOT'])/'新建样例/draft_content.json'
    raw=draft.read_bytes()
    data=json.loads(raw)
    assert data['duration']==7600000 and len(data['materials']['transitions'])==1
    assert {t['type']:len(t['segments']) for t in data['tracks']}=={'video':2,'text':2,'audio':1}
    assert len(next(t for t in data['tracks'] if t['type']=='video')['segments'][0]['common_keyframes'])==1
    cmd('draft','demo-offline.json','新建样例',fail=True)
    assert draft.read_bytes()==raw
    cmd('draft','demo-full.json','不可朗读',fail=True)
    assert not (draft.parent.parent/'不可朗读').exists()
    cmd('remove')
    assert config.read_bytes()==original
    cmd('install')
    changed=config.read_bytes().replace(b'1800',b'1899')
    assert changed!=config1
    config.write_bytes(changed)
    cmd('remove',fail=True)
    assert config.read_bytes()==changed
    print('PASS install, MCP tools/list, draft, duplicate refusal, rollback and modified-config protection.')

