import {existsSync} from 'node:fs';
import {isWin,findWindowsRuntime} from '../tools/jianying_plus/src/win-platform.mjs';
import {DraftRuntimeClient, NativeBridgeClient,defaultDraftsRoot} from '../tools/jianying_plus/src/index.mjs';
if(!isWin) {console.error('请在 Windows x64 本机运行。');process.exit(1);}
const b=new NativeBridgeClient();
console.log('草稿目录',existsSync(defaultDraftsRoot())?'已发现':'未找到');
let ready=false,connected=false;
try {findWindowsRuntime();ready=true;console.log('编辑组件齐全，仍需测试协议。');}
catch(e){console.warn(e.message);}
try {
  await b.getEditorState();connected=true;
  console.log('剪映本地桥接已响应。');
} catch(e){console.warn('剪映未连接',e.code??'无法确认。');}
if(!(ready&&connected)) process.exitCode=1;
else if(process.argv.includes('--engine')){
  const c=new DraftRuntimeClient();
  try{
    const result=await c.start();
    console.log('本地编辑服务握手通过，协议',result.health.editOperationProtocol);
  }catch(e){
    console.warn('服务未就绪',e.code||'启动失败');process.exitCode=1;
  }finally{await c.close();}
}

