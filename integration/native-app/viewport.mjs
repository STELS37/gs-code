// Exercise actual bounded graphical materialization over large durable data.
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync} from "node:fs";
import {rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createNativeHttpServer} from "../../src/native-http.mjs";
import {createNativeApplication} from "../../src/native-application.mjs";
import {runNativeDesktop} from "../../src/native-app-desktop.mjs";
import {createChromiumSession} from "./chromium.mjs";
const model=readFileSync(new URL("../../examples/native-keyed-app.gs",import.meta.url),"utf8")
  .replace("view.entities gap 12;","view.entities gap 12 viewport 480 estimate 220;")
  .replace("op toggle(value:bool)","op append(key:int) set keys = ints_concat(before.keys, ints(arg.key));\nop toggle(value:bool)")
  .replace('action edit_keys "Change membership" replace;','action append_key "Add entity" append;\naction edit_keys "Change membership" replace;');
const tree=process.argv.includes("--tree"),remote=tree||process.argv.includes("--remote");
const count=100000,keys=Array.from({length:count},(_,i)=>String(i));
const initial={keys,chosen:"0",total:"0",available:true};
const dir=mkdtempSync(path.join(tmpdir(),"gs-viewport-ui-"));
let app,browser;
try{
  if(tree){
    const options={model,storePath:path.join(dir,"tree"),stateBackend:"tree",solver:"native"};
    const initialized=await createNativeApplication({...options,initialState:initial});initialized.close();
    app=await createNativeHttpServer(options);
    assert.equal(app.storageMetrics().readNodes,0);
  }else app=await createNativeHttpServer({model,initialState:initial,storePath:":memory:",solver:"native"});
  await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(0,"127.0.0.1",resolve);});
  const origin="http://127.0.0.1:"+app.server.address().port;
  browser=await createChromiumSession(path.join(dir,"chromium"));
  const {command,evaluate,wait}=browser;
  await command("Emulation.setDeviceMetricsOverride",{width:1100,height:900,deviceScaleFactor:1,mobile:false});
  await command("Page.navigate",{url:origin+"/#resolution=logical"+(remote?"":"&demand=full")});
  const viewport="document.querySelector('.virtual-viewport')";
  await wait("document.getElementById('status')?.textContent==='Application loaded'&&"+viewport+"?.dataset.count==='100000'");
  const snapshot=async()=>await evaluate("(()=>{const v="+viewport+";return {count:Number(v.dataset.count),start:Number(v.dataset.start),end:Number(v.dataset.end),origin:Number(v.dataset.origin),logicalTop:Number(v.dataset.logicalTop),physicalHeight:v.scrollHeight,mounted:v.querySelectorAll('.collection-item').length,canvases:v.querySelectorAll('canvas').length,residentKeys:Number(v.dataset.residentKeys)||0}})()");
  const initialWindow=await snapshot(),coldTree=tree?app.storageMetrics():undefined;
  if(tree)assert.ok(coldTree.decodedCells<=2048);
  const resources=await evaluate("performance.getEntriesByType('resource').filter(r=>r.name.includes('/api/')).map(r=>({path:new URL(r.name).pathname,bytes:r.decodedBodySize}))");
  if(remote){
    assert.ok(!resources.some(r=>r.path==="/api/state"));
    assert.ok(initialWindow.residentKeys>0&&initialWindow.residentKeys<100);
  }
  const initialDataBytes=resources.filter(r=>r.path==="/api/state"||r.path==="/api/demand").reduce((n,r)=>n+r.bytes,0);
  assert.ok(initialWindow.mounted>0&&initialWindow.mounted<25);
  assert.equal(initialWindow.canvases,initialWindow.mounted);
  const seek=async i=>{
    await evaluate("document.querySelector('.viewport-navigation input').value="+JSON.stringify(String(i+1))+";document.querySelector('.viewport-navigation button').click()");
    await wait("!!document.querySelector('[data-node=\"choose:"+i+"\"]')");
  };
  await evaluate("window.oldForm=document.querySelector('[data-node=\"choose:0\"]');window.oldInput=oldForm.querySelector('input');oldInput.value='19';oldInput.focus();oldInput.setSelectionRange(1,2)");
  await seek(count-5);
  await wait("Number("+viewport+".dataset.origin)>1000000");
  const far=await snapshot();assert.ok(far.mounted<25);assert.ok(far.physicalHeight<=1048576);assert.ok(far.logicalTop>20000000);
  assert.equal(await evaluate("oldForm.isConnected"),false);
  // Scroll without seeking, and retain a stable logical mapping when the
  // bounded physical segment is rebased.
  await evaluate(viewport+".scrollTop-=1800");
  await wait("Number("+viewport+".dataset.start)<"+far.start+(remote?"&&"+viewport+".dataset.loading==='false'":""));
  const scrolled=await snapshot();assert.ok(scrolled.mounted<25);
  await seek(0);
  await wait("document.querySelector('[data-node=\"choose:0\"] input')?.value==='19'");
  assert.equal(await evaluate("oldForm!==document.querySelector('[data-node=\"choose:0\"]')"),true);
  assert.equal(await evaluate("document.querySelector('[data-node=\"choose:0\"] input').selectionStart"),1);
  const state=async()=>tree?await(await fetch(origin+"/api/demand",{method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({contractHash:app.contract.contractHash,presentation:true})})).json():await(await fetch(origin+"/api/state")).json();
  const apply=async(operation,args)=>{
    const s=await state();
    const response=await fetch(origin+"/api/apply",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({
      contractHash:s.contractHash,expectedRevision:s.revision,expectedStateHash:s.stateHash,operation,arguments:args,...(tree?{response:"presentation"}:{})})});
    assert.equal(response.status,200);
  };
  await evaluate("oldForm.querySelector('[data-mode=apply]').click()");
  assert.equal((await state()).revision,0);
  await seek(count-5);
  const farKey=String(count-5);
  await evaluate("document.querySelector('[data-node=\"choose:"+farKey+"\"] input').value='7';document.querySelector('[data-node=\"choose:"+farKey+"\"] [data-mode=apply]').click()");
  await wait("document.getElementById('status').textContent==='Applied successfully.'");
  assert.equal((await state()).state.chosen,farKey);
  assert.equal((await state()).state.total,"7");
  const sparseMutation=tree?app.storageMetrics():undefined;
  if(tree){assert.equal(sparseMutation.writtenNodes,0);assert.ok(sparseMutation.decodedCells<10000);}
  // Retire an edited occurrence while it is outside the mounted window.
  await apply("replace",{next:keys.slice(1),total:"12"});
  await evaluate("document.getElementById('refresh').click()");
  await wait(viewport+".dataset.count==='99999'");
  await apply("replace",{next:keys,total:"12"});
  await evaluate("document.getElementById('refresh').click()");
  await wait(viewport+".dataset.count==='100000'");
  await seek(0);
  assert.equal(await evaluate("document.querySelector('[data-node=\"choose:0\"] input').value"),"0");
  assert.equal(await evaluate("document.querySelector('[data-node=\"total_copy:0\"] .value').textContent"),"12");
  await command("Emulation.setDeviceMetricsOverride",{width:390,height:820,deviceScaleFactor:1,mobile:false});
  await wait("window.innerWidth===390");
  const narrow=await snapshot();assert.ok(narrow.mounted<25);
  assert.equal(await evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"),true);
  // The actual browser negotiates and applies the compact response.
  await evaluate("window.appendResponse=null;const originalFetch=window.fetch;window.fetch=async(...args)=>{const r=await originalFetch(...args);if(args[0]==='/api/apply')window.appendResponse=await r.clone().json();return r}");
  await evaluate("document.querySelector('[data-node=append_key] input').value='-123';document.querySelector('[data-node=append_key] [data-mode=apply]').click()");
  await wait(viewport+".dataset.count==='100001'&&document.getElementById('status').textContent==='Applied successfully.'");
  const compact=await evaluate("({bytes:new TextEncoder().encode(JSON.stringify(appendResponse)).length,compact:!!appendResponse.delta?.sequences?.state.keys||!!appendResponse.snapshot?.windows?.length})");
  assert.equal(compact.compact,true);assert.ok(compact.bytes<3000);
  await evaluate("document.querySelector('.viewport-navigation input').value='100001';document.querySelector('.viewport-navigation button').click()");
  try{await wait(`!!document.querySelector('[data-node="choose:-123"]')`);}catch(e){
    console.error(JSON.stringify({tail:await snapshot(),status:await evaluate("document.getElementById('status').textContent"),result:await evaluate("document.getElementById('result').textContent.slice(0,1500)"),keys:await evaluate("Array.from(document.querySelectorAll('.collection-item'),r=>r.dataset.key)"),resources:await evaluate("performance.getEntriesByType('resource').filter(r=>r.name.includes('/api/demand')).slice(-8).map(r=>({bytes:r.decodedBodySize,status:r.responseStatus}))")}));
    throw e;
  }
  assert.equal((await(await fetch(origin+"/api/state")).json()).state.keys.at(-1),"-123");
  console.log(JSON.stringify({status:"passed",target:tree?"Chromium-tree-viewport":remote?"Chromium-remote-viewport":"Chromium-viewport",logicalItems:count,initialDataBytes,coldTree,sparseMutation,initialWindow,far,scrolled,narrow,compact,
    scenarios:["bounded real mount","far seek and segment rebase","native scroll","draft restoration and stale control retirement","far exact operation","offscreen deletion clears drafts","narrow viewport and current state","compact collection response and far insertion"],scenariosPassed:8}));
  await browser.close();browser=null;await app.close();app=null;
  if(!remote){
  const native=await createNativeApplication({model,initialState:{...initial,keys:keys.slice(0,10000)},storePath:path.join(dir,"native.sqlite"),solver:"native"});
  try{
    const result=await runNativeDesktop(native,{renderer:fileURLToPath(new URL("./desktop.py",import.meta.url)),rendererArgs:["viewport"]});
    assert.equal(result.revision,2);assert.equal(native.snapshot().state.chosen,"9999");
  }finally{native.close();}
  }
}finally{
  try{await browser?.close();}finally{try{await app?.close();}finally{await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});}}
}
