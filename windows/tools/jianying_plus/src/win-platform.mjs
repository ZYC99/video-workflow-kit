// Windows adapter for the local Jianying installation. No bundled app files.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';

export const isWin = process.platform === 'win32';
export const winFilePattern=String.raw`^[A-Za-z]:[\\/]`;
export const filePattern=isWin ? winFilePattern : '^/';
export const winPipe=()=>String.raw`\\.\pipe\videokit-`+process.pid+'-'+randomUUID();
const isFile=p=>{try{return statSync(p).isFile();}catch{return false;}};
export function localBase() {
  return process.env.LOCALAPPDATA || join(homedir(),'AppData','Local');
}
export function draftFile(dir,win=isWin){
  const names=win ? ['draft_content.json','draft_info.json'] : ['draft_info.json'];
  const found=names.map(n=>join(dir,n)).filter(isFile);
  if (found.length>1) throw new Error('Ambiguous draft. Use a fresh single-timeline test draft.');
  return found[0];
}
export function findWindowsRuntime(override=process.env.JIANYING_APP_PATH) {
  const base=override || join(localBase(),'JianyingPro','Apps');
  if(!isAbsolute(base)) throw new Error('JIANYING_APP_PATH must be absolute');
  const roots=[resolve(base)];
  if(!override && existsSync(base)) {
    for(const entry of readdirSync(base,{withFileTypes:true})){
      if(entry.isDirectory() && /^\d+(\.\d+){1,5}$/.test(entry.name)) roots.push(join(base,entry.name));
    }
  }
  const matches=[];
  for(const root of roots){
    if(!isFile(join(root,'JianyingPro.exe'))) continue;
    const canvasRoot=['canvas_agent','Resources/canvas_agent','resources/canvas_agent','Resources/agent_runtime_env/canvas_agent',''].map(k=>join(root,k)).find(k=>
      isFile(join(k,'runtime','videoeditor-service.mjs')) && isFile(join(k,'runtime','agent-runtime-addon-preload.mjs')));
    if(!canvasRoot) continue;
    const paths=['','Resources','Frameworks','bin','Resources/agent_runtime_env/win-x64/bin','agent_runtime_env/win-x64/bin'].map(k=>join(root,k)).concat([canvasRoot,join(canvasRoot,'runtime'),join(canvasRoot,'bin')]);
    const addon=paths.find(p=>isFile(join(p,'videoeditor_addon.node')));
    const bun=paths.map(p=>join(p,'bun.exe')).find(isFile);
    if(bun && addon) matches.push({root,bun,canvasRoot,addon});
  }
  if(matches.length!==1) throw new Error(matches.length ? 'Multiple versions. Set JIANYING_APP_PATH to the running version folder.' :
    'No complete Jianying Windows runtime. Check JIANYING_APP_PATH, JianyingPro.exe, bun.exe, videoeditor_addon.node, canvas_agent/runtime. Use jianying_draft if unavailable.');
  return matches[0];
}
