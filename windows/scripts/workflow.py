"""Work with the project relative to the current directory, not the install directory."""
import os,sys,json,subprocess,shutil
from pathlib import Path
from datetime import datetime
ROOT=Path(__file__).resolve().parents[1]
def need(flag,why):
    if not flag:raise ValueError(why)
def execute(action,args,py):
    if action=='doctor':
        need(args in ([],['--engine']),'doctor [--engine]')
        subprocess.run(['node',str(ROOT/'scripts/doctor.mjs'),*args],check=True)
    if action=='new':
        need(len(args)==1,'new PROJECT_DIR')
        p=Path(args[0]).resolve()
        p.mkdir(parents=True,exist_ok=False)
        for folder in '00_plan 01_rhino 02_exchange 03_frames 04_clips 05_audio 06_edit 07_exports 08_qc'.split():
            (p/folder).mkdir()
        for name in ['shots.csv','narration.srt','prompts.md']:
            shutil.copyfile(ROOT/'templates'/name,p/'00_plan'/name)
        print('已建立项目',p)
    if action=='frames':
        need(len(args)==3,'frames PNG_FOLDER COUNT OUTPUT.mp4')
        folder=Path(args[0]).resolve();count=int(args[1]);out=Path(args[2]).resolve()
        need(0<count<1000000 and not out.exists() and out.suffix.lower()=='.mp4','请检查帧数和新输出路径。')
        for n in range(1,count+1):
            f=folder/f'{n:04}.png'
            need(f.is_file() and f.stat().st_size>0,'缺少帧 '+str(f))
        subprocess.run(['ffmpeg','-nostdin','-v','error','-n','-xerror','-framerate','30','-start_number','1','-i',
                        str(folder/'%04d.png'),'-frames:v',str(count),'-an','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',str(out)],check=True)
        print('已编码',out)
    if action=='qc':
        need(len(args)==1,'qc VIDEO.mp4')
        f=str(Path(args[0]).resolve(strict=True))
        subprocess.run(['ffprobe','-v','error','-show_entries','format=duration:stream=codec_type,codec_name,nb_frames,width,height,r_frame_rate,sample_rate','-of','compact',f],check=True)
        subprocess.run(['ffmpeg','-nostdin','-v','error','-xerror','-i',f,'-map','0:v:0','-map','0:a:0','-f','null','-'],check=True)
        print('音视频可解码。仍需试听并核对字幕。')
    if action=='demo':
        need(len(args)==1 and args[0] in ['offline','basic','full'],'demo offline | basic | full')
        mode=args[0]
        result=subprocess.check_output(['node',str(ROOT/'scripts/demo.mjs')]+([] if mode=='basic' else ['--'+mode]))
        obj=json.loads(result)
        output=Path.cwd()/('demo-'+mode+'.json')
        with output.open('x',encoding='utf8') as f:json.dump(obj,f,ensure_ascii=False,indent=2)
        print('仅生成新参数文件',output)
    if action=='assemble':
        from assemble import assemble
        need(len(args) in (1,2),'assemble PROJECT_DIR [PROJECT_ID]')
        assemble(Path(args[0]),args[1] if len(args)==2 else None)
    if action=='draft':
        need(len(args)==2,'draft PLAN_JSON NEW_NAME')
        need(py.is_file(),'请先安装本机草稿服务。')
        subprocess.run([str(py),'-B','-X','utf8',str(ROOT/'scripts/draft.py'),str(Path(args[0]).resolve(strict=True)),args[1]],check=True)

