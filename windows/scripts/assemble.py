"""Read shots, clips and subtitles. Emit one edit request. Never contacts Jianying."""
import argparse, csv, json, subprocess, sys
from pathlib import Path
from decimal import Decimal
from fractions import Fraction

def require(ok, message):
    if not ok:
        raise ValueError(message)

def assemble(root, draft):
    root = root.resolve(strict=True)
    require(draft is None or (draft.strip() and draft not in ('草稿ID','替换为草稿ID')), '请用新建测试草稿返回的 projectId。')
    with (root/'00_plan/shots.csv').open(newline='',encoding='utf-8-sig') as f:
        rows = list(csv.DictReader(f))
    require(1 <= len(rows) <= 48, '单次组装支持 1 到 48 段画面。长片请按手册拆分。')
    ops, end, dimensions = [], 0, None
    for row in rows:
        path=(root/row['素材文件']).resolve(strict=True)
        require(path.is_relative_to(root) and path.is_file(), '请使用项目目录下的镜头文件。')
        n=int(row['帧数_30fps'])
        require(n>0 and Decimal(row['开始秒'])*30==end and Decimal(row['结束秒'])*30==end+n,
                f'{path.name} 分镜时间不连续或与帧数不符，请按 30 fps 检查。')
        cmd=['ffprobe','-v','error','-select_streams','v:0','-show_entries',
             'stream=width,height,avg_frame_rate,nb_frames,duration','-of','json',str(path)]
        streams=json.loads(subprocess.check_output(cmd))['streams']
        require(streams, f'{path.name} 未发现画面。')
        info=streams[0]
        require(Fraction(info['avg_frame_rate'])==30 and int(info.get('nb_frames',0))==n and
                abs(Decimal(info['duration'])*30-n)<Decimal('.1'),f'{path.name} 预期 {n} 帧、30 fps，请复查编码结果。')
        size=(info['width'],info['height'])
        require(dimensions in (None,size),f'{path.name} 尺寸与首段不一致。')
        ops.append(dict(type='add_video',path=str(path)))
        if not dimensions:
            dimensions=size
            ops.append(dict(type='set_canvas',width=size[0],height=size[1]))
        end+=n
    srt=(root/'00_plan/narration.srt').resolve(strict=True)
    require(srt.is_relative_to(root),'请将 SRT 放在项目内。')
    ops.append(dict(type='add_srt',path=str(srt),size=9,y=-0.68))
    js="""import {parseSrt,validateOperations} from './tools/jianying_plus/src/index.mjs';
    import {readFileSync} from 'node:fs';
    const ops=validateOperations(JSON.parse(readFileSync(0,'utf8')));
    const cues=parseSrt(readFileSync(ops.at(-1).path,'utf8'));
    if(cues.some((c,i)=>c.startMs+c.durationMs>Number(process.argv[1])+0.01||
       (i>0 && cues[i-1].startMs+cues[i-1].durationMs>c.startMs))) {
       console.error('字幕重叠或越过时间线末尾，请校对 SRT。');process.exit(1);
    }"""
    subprocess.run(['node','--input-type=module','-e',js,str(end*1000/30)],input=json.dumps(ops),
                   text=True,cwd=Path(__file__).resolve().parent.parent,check=True)
    output=root/'06_edit/rough-cut.json'
    with output.open('x', encoding='utf-8') as f:
        json.dump(dict(projectId=draft,openAfter=False,operations=ops) if draft else dict(operations=ops),f,ensure_ascii=False,indent=2)
        f.write('\n')
    print(f'{len(rows)} 个镜头，{dimensions[0]}×{dimensions[1]}，共 {end} 帧，{end/30:g} 秒。')
    print('已写入',output,'。还没有操作剪映。')

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('project_path', type=Path)
    ap.add_argument('projectId')
    args=ap.parse_args()
    try:
        assemble(args.project_path,args.projectId)
    except FileExistsError:
        sys.exit('已存在 06_edit/rough-cut.json，先保存为其他版本。')
    except subprocess.CalledProcessError:
        sys.exit('检查未通过，请核对镜头、字幕与工具安装。')
    except (OSError,ValueError,KeyError,ArithmeticError) as exc:
        sys.exit('未生成粗剪参数。'+str(exc))
