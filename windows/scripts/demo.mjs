// Resolve paths only. There are no network, draft or GUI calls here.
import {readFileSync,existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateOperations} from '../tools/jianying_plus/src/index.mjs';
const dir=resolve(dirname(fileURLToPath(import.meta.url)),'../demo');
const opts=process.argv.slice(2);
const full=opts.includes('--full');
const offline=opts.includes('--offline');
if (opts.length>1||opts.some(x=>!['--full','--offline'].includes(x))) throw Error('Usage: node scripts/demo.mjs [--full|--offline]');
const ops=JSON.parse(readFileSync(join(dir,'operations.relative.json'),'utf8'))
  .filter(x=>full||offline||x.type!=='add_transition')
  .map(x=>{
    if (x.path) x.path=join(dir,x.path);
    if (!full) delete x.voiceId;
    return x;
  });
const name='晨风归舟-'+(full?'配音':offline?'本地':'基础')+'-'+new Date().toISOString().replace(/\D/g,'').slice(0,17);
const directory=join(homedir(),'Videos','VideoKit-Exports');
if (existsSync(join(directory,name+'.mp4'))) throw Error('output exists');
console.log(JSON.stringify({name,operations:validateOperations(ops),directory,title:name,
  resolution:'720P',frameRate:30,format:'MP4',outputs:['video']},null,2));
