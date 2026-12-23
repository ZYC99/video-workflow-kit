"""Read-only stdio MCP probes. Do not print document names, project IDs or server credentials."""
import json, os, threading, subprocess
from pathlib import Path

TOOLS = {
    'rhino': ('list_slots', 'get_context','get_viewport_image'),
    'jianying_draft': ('draft_status', 'draft_create'),
    'blender': ('get_addon_status','get_scene_info','execute_blender_code'),
    'jianying_plus': ('jianying_get_preview_state','jianying_edit_task','jianying_search_assets','jianying_inspect_timeline')
}
def demand(flag,why):
    if not flag: raise RuntimeError(why)

def probe(name, cfg, live):
    demand(cfg and cfg.get('enabled',True) and cfg.get('command'),'配置不存在，已禁用，或非 stdio')
    proc=subprocess.Popen([cfg['command'],*cfg.get('args',[])], text=True, encoding='utf-8',
        cwd=cfg.get('cwd') or str(Path.home()), env={**os.environ,**cfg.get('env',{})},
        stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
    def request(i,method,params):
        message={'jsonrpc':'2.0','method':method,'params':params}
        if i: message['id']=i
        proc.stdin.write(json.dumps(message)+'\n')
        proc.stdin.flush()
        if not i: return
        for line in proc.stdout:
            if not line.strip(): continue
            reply=json.loads(line)
            if reply.get('id')==i:
                demand('result' in reply,method+' 返回错误')
                return reply['result']
        raise RuntimeError('进程提前结束，请检查程序路径及执行权限')
    try:
        timer=threading.Timer(45,lambda:proc.kill() if proc.poll() is None else None)
        timer.daemon=True
        timer.start()
        resp=request(1,'initialize',{'protocolVersion':'2025-06-18','capabilities':{},'clientInfo':{'name':'VideoKit-check','version':'1'}})
        request(None,'notifications/initialized',{})
        tools=request(2,'tools/list',{})['tools']
        catalog={t['name']:t for t in tools}
        demand(set(TOOLS[name])<=set(catalog),'缺少工作流要求的工具，请核对版本')
        if name=='jianying_plus':
            ops={o['properties']['type']['const'] for o in catalog['jianying_edit_task']['inputSchema']['properties']['operations']['items']['oneOf']}
            demand({'add_audio','set_canvas','add_keyframes','add_transition','add_srt','speak_subtitles'}<=ops,'请切换到 Plus 版')
        print(name,'服务通过',len(tools),'个工具',flush=True)
        if not live: return
        reply=request(3,'tools/call',{'name':TOOLS[name][0],'arguments':{}})
        text=next((i['text'] for i in reply.get('content',[]) if i.get('type')=='text'),'')
        if reply.get('isError'):
            raise RuntimeError('应用未就绪，请参照手册检查插件或本地连接')
        if name=='jianying_draft':
            data=reply.get('structuredContent') or json.loads(text)
            demand(data.get('root_exists'),'未找到草稿根目录。请创建一次本地草稿，或设置 JIANYING_DRAFTS_ROOT。')
            print('  本地草稿目录已就绪')
        elif name=='blender':
            demand('blender_version' in text,'请打开 Blender 并启用插件，检查 9876 端口')
            status=json.JSONDecoder().raw_decode(text.strip())[0]
            demand(status.get('protocol_version')==status.get('expected_protocol_version'),'插件与服务端协议不匹配')
            print('  Blender 已连接，插件协议',status.get('protocol_version'))
        elif name=='rhino':
            data=reply.get('structuredContent') or json.loads(text)
            slots=data.get('payload',data.get('slots',[])) if isinstance(data,dict) else data
            demand(isinstance(slots,list) and slots,'未发现 Rhino 实例，请打开模型并运行 _MCPStart')
            print('  Rhino 已发现实例',len(slots))
        else:
            data=json.loads(text)
            demand(data.get('ok'),'剪映本地连接失败')
            print('  剪映已连接，当前编辑器就绪',data.get('ready',False),'时长（微秒）',data.get('durationUs'))
    finally:
        timer.cancel()
        try: proc.stdin.close()
        except OSError: pass
        try: proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            proc.terminate()
            try: proc.wait(timeout=3)
            except subprocess.TimeoutExpired: proc.kill(); proc.wait()
        proc.stdout.close()

def run_checks(config, live):
    failures=0
    for name in TOOLS:
        try: probe(name,config.get(name),live)
        except (RuntimeError, OSError, ValueError, TypeError, KeyError) as e:
            failures+=1
            print(name,'待检查',str(e)[:180])
    print('检查完成。待检查数量', failures)
    return bool(failures)
