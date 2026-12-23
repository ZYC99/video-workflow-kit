"""Create a NEW local draft from a VideoKit plan. No network, no existing project writes."""
import json, os, sys, re, tempfile, shutil
from pathlib import Path

def root_path():
    value=os.environ.get("JIANYING_DRAFTS_ROOT")
    if value: return Path(value)
    return Path(os.environ.get("LOCALAPPDATA",Path.home()/"AppData/Local"))/"JianyingPro/User Data/Projects/com.lveditor.draft"

def need(ok,message):
    if not ok: raise ValueError(message)

def build(plan_path:str,name:str,root:Path):
    import pyJianYingDraft as d
    need(root.is_absolute() and root.is_dir(),"请先在剪映中创建一次本地草稿，或配置 JIANYING_DRAFTS_ROOT。")
    need(0<len(name)<=64 and not re.search(r'[<>:"/\\|?*\x00-\x1f]',name) and name[-1] not in '. ' and
         not re.match(r'^(CON|PRN|AUX|NUL|COM\d|LPT\d)(\.|$)',name,re.I),'请提供有效的新草稿名。')
    dest=root/name
    need(not dest.exists(),'同名草稿已存在，请换名。')
    path=Path(plan_path)
    need(path.is_absolute() and path.suffix.lower()=='.json' and path.stat().st_size<2_000_000,'请指定参数 JSON 的绝对路径。')
    ops=json.loads(path.read_text(encoding='utf-8-sig'))['operations']
    need(0<len(ops)<=50,'需要 1–50 个操作。')
    allowed={'add_video':{'path'},'add_audio':{'path','volume','startMs','durationMs','materialStartMs','fadeInMs','fadeOutMs'},
             'set_canvas':{'width','height'},'add_keyframes':{'target','index','frames'},
             'add_transition':{'afterIndex','durationMs','transitionId'},'add_srt':{'path','size','y'}}
    videos=[]; tracks=[]; captions=[]; width=height=0; duration=0; trans=set(); animated=set()
    for op in ops:
        kind=op['type']
        need(kind in allowed and set(op)-{'type'}<=allowed[kind],'备用路径不支持此操作或参数（包括联网朗读）。请使用 basic、offline 或无声粗剪方案。')
        if 'path' in op:
            f=Path(op['path'])
            need(f.is_absolute() and f.is_file(),'无法读取素材。请用本机绝对路径。')
        if kind=='add_video':
            m=d.VideoMaterial(op['path'])
            need(m.duration>0,'镜头时长无效。')
            videos.append(d.VideoSegment(m,d.Timerange(duration,m.duration)))
            duration+=m.duration
        elif kind=='set_canvas':
            need(not width and 0<op['width']<=16384 and 0<op['height']<=16384,'画布重复或尺寸无效。')
            width,height=op['width'],op['height']
        elif kind=='add_audio':
            m=d.AudioMaterial(op['path'])
            a=op.get('startMs',0)*1000;b=op.get('materialStartMs',0)*1000
            length=op['durationMs']*1000 if 'durationMs' in op else m.duration-b
            fade_in,fade_out=op.get('fadeInMs',0)*1000,op.get('fadeOutMs',0)*1000
            need(min(a,b,fade_in,fade_out)>=0 and length>0 and b+length<=m.duration and fade_in+fade_out<=length,'音频时长或淡入淡出无效。')
            audio=d.AudioSegment(m,d.Timerange(a,length),source_timerange=d.Timerange(b,length),volume=op.get('volume',100)/100)
            if fade_in or fade_out: audio.add_fade(fade_in,fade_out)
            tracks.append(audio)
        elif kind=='add_srt': captions.append(op)
        elif kind=='add_transition':
            i=op['afterIndex']; length=op['durationMs']*1000
            need(i not in trans and 0<=i<len(videos)-1 and op['transitionId']==d.TransitionType.叠化.value.resource_id and
                 0<length<=min(videos[i].duration,videos[i+1].duration),'备用版只支持相邻主轨的叠化。')
            videos[i].add_transition(d.TransitionType.叠化,duration=length); trans.add(i)
        elif kind=='add_keyframes':
            i=op['index']
            need(op['target']=='main' and 0<=i<len(videos) and i not in animated and op['frames'],'备用版只接受主轨缩放关键帧。')
            last=-1
            for frame in op['frames']:
                need(set(frame)=={'timeMs','scale'} and last<frame['timeMs']*1000<videos[i].duration and frame['scale']>0,'缩放关键帧格式或时刻不正确。')
                last=frame['timeMs']*1000
                videos[i].add_keyframe(d.KeyframeProperty.uniform_scale,last,frame['scale'])
            animated.add(i)
    need(videos and width and height,'需要主轨画面和 set_canvas。')
    with tempfile.TemporaryDirectory(prefix='videokit-') as tmp:
        script=d.DraftFolder(tmp).create_draft(name,width,height,fps=30,allow_replace=False)
        main=script.append_track(d.TrackSpec(d.TrackType.video,'主轨'))
        for v in videos: script.add_segment(v,main)
        for n,a in enumerate(tracks,1):
            audio=script.append_track(d.TrackSpec(d.TrackType.audio,'音频'+str(n)))
            script.add_segment(a,audio)
        for n,op in enumerate(captions,1):
            script.import_srt(op['path'],'字幕'+str(n),text_style=d.TextStyle(size=op.get('size',9),align=1),
                              clip_settings=d.ClipSettings(transform_y=op.get('y',-0.68)))
        script.save()
        src=Path(tmp)/name
        data=json.loads((src/'draft_content.json').read_text('utf-8'))
        count={k:sum(len(t['segments']) for t in data['tracks'] if t['type']==k) for k in ('video','audio','text')}
        need(count['video']==len(videos) and count['audio']==len(tracks) and (not captions or count['text']>0),'草稿回读未通过。')
        dest.mkdir(exist_ok=False)
        try:
            for file in ('draft_meta_info.json','draft_content.json'):
                with (src/file).open('rb') as a,(dest/file).open('xb') as b: shutil.copyfileobj(a,b)
        except Exception:
            raise RuntimeError("草稿复制中断。请核对新目录并换新名字，已有文件不会覆盖。")
    return {'draft':str(dest),'counts':count,'durationUs':data['duration'],'narration':False,'exported':False}

def serve():
    from mcp.server.fastmcp import FastMCP
    app=FastMCP("jianying_draft")
    @app.tool()
    def draft_status()->dict:
        """Check whether a local draft directory is present. No draft enumeration."""
        return {'root_exists':root_path().is_dir(),'new_drafts_only':True,'online_voice':False}
    @app.tool()
    def draft_create(plan_path:str,name:str)->dict:
        """Build one NEW editable local draft from a VideoKit basic/ offline/ rough-cut JSON absolute path.
        Quit Jianying first. Local videos, set_canvas, add_srt without voice, audio, main zoom and dissolve only.
        Ignores projectId, never edits an existing draft. Does not render or synthesize speech."""
        return build(plan_path,name,root_path())
    app.run(transport='stdio')

if __name__=='__main__':
    if len(sys.argv)==1: serve()
    elif len(sys.argv)==3: print(json.dumps(build(sys.argv[1],sys.argv[2],root_path()),ensure_ascii=False))
    else: raise SystemExit('draft.py [PLAN_JSON NEW_NAME]')

