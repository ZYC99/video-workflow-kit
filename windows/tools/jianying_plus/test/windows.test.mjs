import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {winFilePattern,findWindowsRuntime,winPipe,draftFile} from '../src/win-platform.mjs';
test('Win32 drive paths and pipe isolation',()=>{
 const re=new RegExp(winFilePattern);
 assert.ok(re.test(String.raw`D:\项目 A\001.mp4`));
 assert.ok(re.test('C:/目录/音乐.wav'));
 for(const f of ['C:clip.mp4','/tmp/clip','../../clip','https://example.org']) assert.ok(!re.test(f));
 assert.notEqual(winPipe(),winPipe());
 assert.ok(winPipe().startsWith('\\\\.\\pipe\\videokit-'));
});
test('runtime discovery requires all files in one version; refuses ambiguous draft',()=>{
 const tmp=mkdtempSync(join(tmpdir(),'VideoKit 测试 '));
 try {
   for(const file of ['JianyingPro.exe','Resources/canvas_agent/runtime/agent-runtime-addon-preload.mjs','Resources/canvas_agent/runtime/videoeditor-service.mjs','bun.exe']) {
     mkdirSync(dirname(join(tmp,file)),{recursive:true});writeFileSync(join(tmp,file),'');
   }
   assert.throws(()=>findWindowsRuntime(tmp));
   writeFileSync(join(tmp,'videoeditor_addon.node'),'');
   assert.equal(findWindowsRuntime(tmp).bun,join(tmp,'bun.exe'));
   assert.equal(draftFile(tmp,true),undefined);
   writeFileSync(join(tmp,'draft_content.json'),'{}');
   assert.equal(draftFile(tmp,true),join(tmp,'draft_content.json'));
   writeFileSync(join(tmp,'draft_info.json'),'{}');
   assert.throws(()=>draftFile(tmp,true));
 } finally {rmSync(tmp,{recursive:true,force:true});}
});
