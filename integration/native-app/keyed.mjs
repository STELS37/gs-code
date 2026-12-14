// Real browser and native desktop task trace for keyed semantic occurrences.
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
const model=readFileSync(new URL("../../examples/native-keyed-app.gs",import.meta.url),"utf8");
const initial=JSON.parse(readFileSync(new URL("../../examples/native-keyed-app.initial.json",import.meta.url),"utf8"));
const huge="9007199254740993";
const dir=mkdtempSync(path.join(tmpdir(),"gs-keyed-ui-"));
let app,browser;
try{
  app=await createNativeHttpServer({model,initialState:initial,storePath:":memory:",solver:"native"});
  await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(0,"127.0.0.1",resolve);});
  const origin="http://127.0.0.1:"+app.server.address().port;
  browser=await createChromiumSession(path.join(dir,"chromium"));
  const {command,evaluate,wait}=browser;
  const state=async()=>await(await fetch(origin+"/api/state")).json();
  const apply=async(operation,args)=>{
    const s=await state();
    const response=await fetch(origin+"/api/apply",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({
      contractHash:s.contractHash,expectedRevision:s.revision,expectedStateHash:s.stateHash,operation,arguments:args})});
    assert.equal(response.status,200);
  };
  const rowSelector="[data-node=entities] > .collection-content > .collection-item";
  const orderExpr="JSON.stringify([...document.querySelectorAll("+JSON.stringify(rowSelector)+")].map(e=>e.dataset.key))";
  const order=async keys=>await wait(orderExpr+"==="+JSON.stringify(JSON.stringify(keys)));
  await command("Emulation.setDeviceMetricsOverride",{width:1100,height:900,deviceScaleFactor:1,mobile:false});
  await command("Page.navigate",{url:origin+"/#resolution=logical"});
  await wait("document.getElementById('status')?.textContent==='Application loaded'");
  await order(initial.keys);
  const pick=id=>"[data-node="+JSON.stringify("choose:"+id)+"]";
  const retained=pick(huge);
  await evaluate("window.savedForm=document.querySelector("+JSON.stringify(retained)+");window.savedInput=savedForm.querySelector('input');savedInput.value='19';savedInput.focus();savedInput.setSelectionRange(1,2);window.savedCanvas=document.querySelector('[data-node=\"marker:"+huge+"\"] canvas')");
  assert.equal(await evaluate("window.savedInput.name"),"amount");
  await apply("replace",{next:["-4",huge,"17","55",huge],total:"12"});
  await evaluate("document.getElementById('refresh').click()");
  await order(["-4",huge,"17","55"]);
  await wait("document.getElementById('status').textContent==='Application loaded'");
  assert.equal(await evaluate("savedForm===document.querySelector("+JSON.stringify(retained)+")&&savedInput.value==='19'&&document.activeElement===savedInput&&savedInput.selectionStart===1&&savedInput.selectionEnd===2&&savedCanvas===document.querySelector('[data-node=\"marker:"+huge+"\"] canvas')"),true);
  assert.equal(await evaluate("document.querySelector('[data-node=\"total_copy:55\"] .value').textContent"),"12");
  assert.equal(await evaluate("document.querySelector('[data-node=\"total_copy:17\"] .value').textContent"),"12");
  await evaluate("savedForm.querySelector('[data-mode=preview]').click()");
  await wait("document.getElementById('status').textContent.startsWith('Preview only')");
  assert.equal((await state()).revision,1);
  await evaluate("savedForm.querySelector('[data-mode=apply]').click()");
  await wait("document.getElementById('status').textContent==='Applied successfully.'");
  assert.equal((await state()).state.chosen,huge);assert.equal((await state()).state.total,"31");
  await apply("replace",{next:["17","55"],total:"7"});
  await evaluate("document.getElementById('refresh').click()");await order(["17","55"]);
  await wait("document.getElementById('status').textContent==='Application loaded'");
  assert.equal(await evaluate("savedForm.isConnected||savedCanvas.isConnected"),false);
  await apply("replace",{next:[huge,"17","55"],total:"7"});
  await evaluate("document.getElementById('refresh').click()");await order([huge,"17","55"]);
  await wait("document.getElementById('status').textContent==='Application loaded'");
  assert.equal(await evaluate("savedForm!==document.querySelector("+JSON.stringify(retained)+")"),true);
  await evaluate("savedForm.querySelector('[data-mode=apply]').click()");
  assert.equal((await state()).revision,4);
  const fresh=await evaluate("document.querySelector("+JSON.stringify(retained)+").querySelector('input').value");
  assert.equal(fresh,"0");
  await apply("toggle",{value:false});
  await evaluate("document.getElementById('refresh').click()");
  await wait("document.querySelector("+JSON.stringify(retained)+").hidden");
  await wait("document.getElementById('status').textContent==='Application loaded'");
  await apply("replace",{next:[],total:"0"});
  await evaluate("document.getElementById('refresh').click()");await order([]);
  await wait("document.getElementById('status').textContent==='Application loaded'");
  assert.equal(await evaluate("document.querySelectorAll('[data-node=entities] canvas').length"),0);
  assert.equal((await state()).revision,6);
  console.log(JSON.stringify({status:"passed",target:"Chromium",scenarios:["exact keys and reorder","retained focus,draft and canvas","sparse global update with insertion","bound preview/apply","retirement and fresh lifetime","empty collection"],scenariosPassed:6}));
  await browser.close();browser=null;await app.close();app=null;
  const native=await createNativeApplication({model,initialState:initial,storePath:path.join(dir,"native.sqlite"),solver:"native"});
  try{
    const result=await runNativeDesktop(native,{renderer:fileURLToPath(new URL("./desktop.py",import.meta.url)),rendererArgs:["keyed"]});
    assert.equal(result.revision,5);assert.deepEqual(native.snapshot().state,{keys:[],chosen:huge,total:"0",available:true});
  }finally{native.close();}
}finally{
  try{await browser?.close();}finally{try{await app?.close();}finally{await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});}}
}
