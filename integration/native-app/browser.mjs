// Real browser integration against the generated native application.
// Uses Chromium and Node's standard WebSocket client, no browser npm package.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFileSync,mkdtempSync} from "node:fs";
import {rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {once} from "node:events";
import {createNativeHttpServer} from "../../src/native-http.mjs";

const dir=mkdtempSync(path.join(tmpdir(),"gs-app-browser-"));
const apps=[];
let browser,socket,stderr="";
const until=async(fn,description,timeout=12000)=>{
  const end=Date.now()+timeout;
  while(Date.now()<end){
    const value=await fn();
    if(value)return value;
    await delay(50);
  }
  throw new Error("Timed out: "+description);
};
async function launchApp(model,initialState,name){
  const app=await createNativeHttpServer({model,initialState,storePath:path.join(dir,name+".sqlite"),solver:"native"});
  apps.push(app);
  await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(0,"127.0.0.1",resolve);});
  return "http://127.0.0.1:"+app.server.address().port;
}
try{
  const source=readFileSync(new URL("../../examples/native-ledger-state.gs",import.meta.url),"utf8").replace("op transfer",[
    "view double_total:int = view.total * 2;",
    "view total:int = state.balance + state.savings;",
    "view available:int = state.frozen ? 0 : state.balance;",
    "op transfer"
  ].join("\n"));
  const url=await launchApp(source,{balance:"1000000000000000000000",savings:"25",frozen:false},"ledger");
  const profile=path.join(dir,"browser");
  browser=spawn(process.env.CHROMIUM??"chromium",["--headless","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--disable-breakpad","--disable-crash-reporter","--no-first-run","--no-default-browser-check","--remote-debugging-port=0","--remote-debugging-address=127.0.0.1","--user-data-dir="+profile,...(process.getuid?.()===0?["--no-sandbox"]:[]),"about:blank"],{stdio:["ignore","ignore","pipe"],detached:true});
  let launchError;
  browser.on("error",e=>{launchError=e;});
  browser.stderr.on("data",chunk=>{stderr=(stderr+chunk.toString()).slice(-6000);});
  const port=await until(()=>{
    if(launchError)throw launchError;
    if(browser.exitCode!==null)throw new Error("Chromium exited: "+stderr);
    try{return readFileSync(path.join(profile,"DevToolsActivePort"),"utf8").split("\n")[0];}catch{return false;}
  },"Chromium debugging port");
  const page=await until(async()=>{
    try{return (await(await fetch("http://127.0.0.1:"+port+"/json/list")).json()).find(x=>x.type==="page"&&x.webSocketDebuggerUrl);}
    catch{return false;}
  },"browser page");
  socket=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{
    socket.addEventListener("open",resolve,{once:true});
    socket.addEventListener("error",()=>reject(new Error("CDP connection failed")),{once:true});
  });
  let serial=0;
  const pending=new Map();
  socket.addEventListener("message",event=>{
    const m=JSON.parse(event.data);
    if(!m.id||!pending.has(m.id))return;
    const {resolve,reject,timer}=pending.get(m.id);
    pending.delete(m.id);clearTimeout(timer);
    if(m.error)reject(new Error(m.error.message));else resolve(m.result);
  });
  function command(method,params={}){
    return new Promise((resolve,reject)=>{
      const id=++serial,timer=setTimeout(()=>{pending.delete(id);reject(new Error("CDP timeout: "+method));},10000);
      pending.set(id,{resolve,reject,timer});
      socket.send(JSON.stringify({id,method,params}));
    });
  }
  async function evaluate(expression){
    const result=await command("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
    if(result.exceptionDetails)throw new Error(result.exceptionDetails.exception?.description??result.exceptionDetails.text);
    return result.result?.value;
  }
  const wait=expression=>until(()=>evaluate(expression),expression);
  async function open(target,count){
    await command("Page.navigate",{url:target+"/"});
    await wait("document.location.origin === "+JSON.stringify(target)+" && document.querySelectorAll('form[data-operation]').length === "+count+" && document.getElementById('status').textContent === 'Application loaded'");
  }
  await open(url,3);
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('form[data-operation]'),e=>e.dataset.operation)"),["transfer","swap","set_frozen"]);
  assert.equal(await evaluate("document.querySelector('[data-field=balance] span').textContent"),"1000000000000000000000");
  assert.equal(await evaluate("document.querySelector('[data-view=total] span').textContent"),"1000000000000000000025");
  assert.equal(await evaluate("document.querySelector('[data-view=double_total] span').textContent"),"2000000000000000000050");
  await evaluate("window.stableNodes=Array.from(document.querySelectorAll('[data-field] span,[data-view] span'));window.stableText=Array.from(document.querySelectorAll('[data-field=frozen] span,[data-view=total] span,[data-view=double_total] span'),x=>x.firstChild);true");
  await evaluate("document.querySelector('[data-operation=transfer] input').value='999999999999999999999'; document.querySelector('[data-operation=transfer] [data-mode=preview]').click()");
  await wait("document.getElementById('status').textContent.startsWith('Preview only')");
  assert.equal(await evaluate("JSON.parse(document.getElementById('result').textContent).after.balance"),"1");
  assert.equal(await evaluate("JSON.parse(document.getElementById('result').textContent).viewChanges.available"),"1");
  assert.equal(await evaluate("document.querySelector('[data-view=available] span').textContent"),"1000000000000000000000");
  assert.equal((await(await fetch(url+"/api/state")).json()).revision,0);
  await evaluate("document.querySelector('[data-operation=transfer] [data-mode=apply]').click()");
  await wait("document.getElementById('status').textContent==='Applied successfully.'");
  assert.equal(await evaluate("document.querySelector('[data-field=balance] span').textContent"),"1");
  assert.equal(await evaluate("document.querySelector('[data-field=savings] span').textContent"),"1000000000000000000024");
  assert.equal(await evaluate("document.querySelector('[data-view=available] span').textContent"),"1");
  assert.deepEqual(await evaluate("JSON.parse(document.getElementById('result').textContent).delta.views"),{available:"1"});
  assert.equal(await evaluate("JSON.parse(document.getElementById('result').textContent).projection.evaluated"),2);
  assert.equal(await evaluate("JSON.parse(document.getElementById('result').textContent).projection.reused"),1);
  assert.equal(await evaluate("window.stableNodes.every((x,i)=>x===document.querySelectorAll('[data-field] span,[data-view] span')[i])"),true);
  assert.equal(await evaluate("window.stableText.every((x,i)=>x===document.querySelectorAll('[data-field=frozen] span,[data-view=total] span,[data-view=double_total] span')[i].firstChild)"),true);
  await evaluate("document.querySelector('[data-operation=transfer] input').value='2'; document.querySelector('[data-operation=transfer] [data-mode=apply]').click()");
  await wait("document.getElementById('status').textContent.startsWith('Operation rejected')");
  assert.equal((await(await fetch(url+"/api/state")).json()).revision,1);
  const contract=await(await fetch(url+"/api/contract")).json(),snapshot=await(await fetch(url+"/api/state")).json();
  const external=await fetch(url+"/api/apply",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contractHash:contract.contractHash,expectedRevision:snapshot.revision,operation:"set_frozen",arguments:{value:true}})});
  assert.equal(external.status,200);
  await evaluate("document.querySelector('[data-operation=swap] [data-mode=apply]').click()");
  await wait("document.getElementById('status').textContent.startsWith('State or model changed')");
  await evaluate("document.getElementById('refresh').click()");
  await wait("document.getElementById('status').textContent==='Application loaded'");
  assert.equal(await evaluate("document.querySelector('[data-field=frozen] span').textContent"),"true");
  assert.equal(await evaluate("document.querySelector('[data-view=available] span').textContent"),"0");
  assert.equal(await evaluate("window.stableNodes.every((x,i)=>x===document.querySelectorAll('[data-field] span,[data-view] span')[i])"),true);
  const second=await launchApp("state count:int; invariant before.count >= 0; op raise_by(delta:int) requires arg.delta >= 0 set count = before.count + arg.delta ensures after.count >= before.count;",{count:"2"},"counter");
  await open(second,1);
  assert.equal(await evaluate("document.querySelector('form').dataset.operation"),"raise_by");
  assert.equal(await evaluate("document.querySelector('form input').name"),"delta");
  await evaluate("document.querySelector('form input').value='3'; document.querySelector('[data-mode=apply]').click()");
  await wait("document.getElementById('status').textContent==='Applied successfully.'");
  assert.equal(await evaluate("document.querySelector('[data-field=count] span').textContent"),"5");
  const customSource=readFileSync(new URL("../../examples/native-ledger-app.gs",import.meta.url),"utf8");
  const custom=await launchApp(customSource,{balance:"120000",savings:"80000",frozen:false},"designed-ledger");
  await command("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await open(custom,2);
  assert.equal(await evaluate("document.querySelector('h1').textContent"),"Ledger");
  assert.equal(await evaluate("document.querySelector('[data-node=total] span').textContent"),"200000");
  assert.equal(await evaluate("document.querySelector('[data-node=notice]').hidden"),true);
  assert.equal(await evaluate("getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()"),"#176f67");
  const layout="Array.from(document.querySelectorAll('[data-node=summary] .field'),x=>({x:x.getBoundingClientRect().x,y:x.getBoundingClientRect().y,width:x.getBoundingClientRect().width}))";
  const wide=await evaluate(layout);
  assert.equal(await evaluate("document.querySelector('[data-node=summary]>.layout-content').dataset.columns"),"4");
  assert.equal(await evaluate("document.querySelector('[data-node=total]').style.gridColumn"),"1 / span 2");
  assert.ok(wide[0].width>wide[1].width*1.9);
  assert.ok(wide.every(x=>Math.abs(x.y-wide[0].y)<1)&&wide[0].x<wide[1].x&&wide[1].x<wide[2].x);
  assert.ok(wide.every(x=>x.width>200));
  await command("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await wait("window.innerWidth===390 && document.querySelector('[data-node=summary]>.layout-content').dataset.columns==='1'");
  assert.equal(await evaluate("document.querySelector('[data-node=total]').style.gridColumn"),"1 / span 1");
  const narrow=await evaluate(layout);
  assert.ok(narrow.every(x=>Math.abs(x.x-narrow[0].x)<1)&&narrow[0].y<narrow[1].y&&narrow[1].y<narrow[2].y);
  assert.equal(await evaluate("document.documentElement.scrollWidth<=window.innerWidth"),true);
  await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:"dark"},{name:"prefers-reduced-motion",value:"reduce"}]});
  assert.equal(await evaluate("getComputedStyle(document.documentElement).getPropertyValue('--background').trim()"),"#101a1e");
  assert.equal(await evaluate("getComputedStyle(document.querySelector('button')).transitionDuration"),"0s");
  await evaluate("window.customStable=document.querySelector('[data-node=total] span').firstChild; window.cashStable=document.querySelector('[data-node=cash] span').firstChild;document.querySelector('[data-node=move] input').value='3000';document.querySelector('[data-node=move] [data-mode=apply]').click()");
  await wait("document.getElementById('status').textContent==='Applied successfully.'");
  assert.equal(await evaluate("document.querySelector('[data-node=cash] span').textContent"),"117000");
  assert.equal(await evaluate("window.customStable===document.querySelector('[data-node=total] span').firstChild && window.cashStable!==document.querySelector('[data-node=cash] span').firstChild"),true);
  await evaluate("document.querySelector('[data-node=freeze] input').checked=true;document.querySelector('[data-node=freeze] [data-mode=apply]').click()");
  await wait("document.querySelector('[data-node=move]').hidden && !document.querySelector('[data-node=notice]').hidden");
  assert.equal(await evaluate("document.querySelector('[data-node=status] span').textContent"),"true");
  assert.equal(await evaluate("document.querySelector('[data-node=activity]>.layout-content').dataset.columns"),"1");
  const final=await(await fetch(custom+"/api/state")).json();
  assert.equal(final.revision,2);assert.equal(final.state.frozen,true);
  if(process.env.GS_APP_CAPTURE==="1"){
    await command("Emulation.setDeviceMetricsOverride",{width:900,height:720,deviceScaleFactor:0.7,mobile:false});
    await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:"light"}]});
    await evaluate("document.querySelector('[data-node=freeze] input').checked=false;document.querySelector('[data-node=freeze] [data-mode=apply]').click()");
    await wait("!document.querySelector('[data-node=move]').hidden");
    const screenshot=await command("Page.captureScreenshot",{format:"jpeg",quality:30,fromSurface:true});
    console.log("GS_APP_JPEG:"+screenshot.data);
  }
  const vectorSource=readFileSync(new URL("../../examples/native-vector-app.gs",import.meta.url),"utf8");
  const vector=await launchApp(vectorSource,{level:"40",live:true},"vector");
  await command("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:"light"},{name:"prefers-reduced-motion",value:"reduce"}]});
  await open(vector,2);
  const shape=id=>"document.querySelector('[data-shape="+id+"]')";
  assert.equal(await evaluate("document.querySelector('[data-node=signal] svg').getAttribute('viewBox')"),"0 0 320 112");
  assert.equal(await evaluate(shape("fill")+".getAttribute('width')"),"120");
  assert.equal(await evaluate(shape("marker")+".getAttribute('cx')"),"120");
  await evaluate("window.vectorNodes=Array.from(document.querySelectorAll('[data-shape]'));window.vectorChanges=[];window.vectorObserver=new MutationObserver(records=>window.vectorChanges.push(...records.map(r=>r.target.dataset.shape)));window.vectorObserver.observe(document.querySelector('[data-node=signal] svg'),{subtree:true,attributes:true})");
  await evaluate("document.querySelector('[data-node=change] input').value='80';document.querySelector('[data-node=change] [data-mode=preview]').click()");
  await wait("document.getElementById('status').textContent.startsWith('Preview only')");
  assert.equal(await evaluate(shape("fill")+".getAttribute('width')"),"120");
  assert.equal(await evaluate("window.vectorChanges.length"),0);
  await evaluate("document.querySelector('[data-node=change] [data-mode=apply]').click()");
  await wait(shape("fill")+".getAttribute('width')==='240'");
  assert.equal(await evaluate(shape("marker")+".getAttribute('cx')"),"240");
  assert.deepEqual(await evaluate("Array.from(new Set(window.vectorChanges)).sort()"),["fill","marker"]);
  assert.equal(await evaluate("window.vectorNodes.every((n,i)=>n===document.querySelectorAll('[data-shape]')[i])"),true);
  await evaluate("document.querySelector('[data-node=toggle] input').checked=false;document.querySelector('[data-node=toggle] [data-mode=apply]').click()");
  await wait(shape("marker")+".getAttribute('display')==='none'");
  await evaluate("document.querySelector('[data-node=change] input').value='1000000000000000000000';document.querySelector('[data-node=change] [data-mode=apply]').click()");
  await wait(shape("fill")+".getAttribute('width')==='320'");
  await evaluate("window.vectorChanges=[];document.querySelector('[data-node=change] input').value='1000000000000000000001';document.querySelector('[data-node=change] [data-mode=apply]').click()");
  await wait("document.querySelector('[data-node=reading] span').textContent==='1000000000000000000001'");
  assert.equal(await evaluate("window.vectorChanges.length"),0);
  await command("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await wait("window.innerWidth===390");
  assert.equal(await evaluate("document.documentElement.scrollWidth<=window.innerWidth"),true);
  assert.equal(await evaluate(shape("fill")+".getAttribute('width')"),"320");
  assert.equal(await evaluate("window.vectorNodes.every((n,i)=>n===document.querySelectorAll('[data-shape]')[i])"),true);
  assert.equal((await(await fetch(vector+"/api/state")).json()).revision,4);
  // The same compiled model is now exercised with real frame scheduling.
  const submitLevel=async value=>{
    await evaluate("document.querySelector('[data-node=change] input').value="+JSON.stringify(value)+";document.querySelector('[data-node=change] [data-mode=apply]').click()");
    await wait("document.querySelector('[data-node=reading] span').textContent==="+JSON.stringify(value)+" && document.getElementById('status').textContent==='Applied successfully.'");
  };
  await submitLevel("40");
  await evaluate("document.querySelector('[data-node=toggle] input').checked=true;document.querySelector('[data-node=toggle] [data-mode=apply]').click()");
  await wait(shape("marker")+".getAttribute('display')==='inline'");
  await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:"light"},{name:"prefers-reduced-motion",value:"no-preference"}]});
  await wait("!matchMedia('(prefers-reduced-motion: reduce)').matches");
  await evaluate("window.vectorChanges=[]");
  await submitLevel("90");
  const width="Number("+shape("fill")+".getAttribute('width'))";
  await wait(width+">120 && "+width+"<270");
  assert.equal((await(await fetch(vector+"/api/state")).json()).state.level,"90");
  await submitLevel("30");
  await wait(width+"===90");
  assert.equal(await evaluate(shape("marker")+".getAttribute('cx')"),"90");
  assert.deepEqual(await evaluate("Array.from(new Set(window.vectorChanges)).sort()"),["fill","marker"]);
  await evaluate("window.vectorChanges=[]");
  await delay(120);
  assert.equal(await evaluate("window.vectorChanges.length"),0);
  await submitLevel("100");
  await wait(width+">90 && "+width+"<300");
  await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
  await wait(width+"===300");
  assert.equal(await evaluate(shape("marker")+".getAttribute('cx')"),"300");
  assert.equal(await evaluate("window.vectorNodes.every((n,i)=>n===document.querySelectorAll('[data-shape]')[i])"),true);
  assert.equal((await(await fetch(vector+"/api/state")).json()).revision,9);
  const affineSource=readFileSync(new URL("../../examples/native-affine-app.gs",import.meta.url),"utf8");
  const affine=await launchApp(affineSource,{shift:"80",reach:"100",reflected:false},"affine");
  await command("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await open(affine,3);
  const points=id=>shape(id)+".getAttribute('points')";
  const initialArm="60,20 60,100 40,100 40,20";
  assert.equal(await evaluate(points("arm")),initialArm);
  assert.equal(await evaluate(shape("hub")+".tagName"),"polygon");
  assert.equal(await evaluate(points("hub")+".split(' ').length"),128);
  assert.equal(await evaluate(shape("beam")+".getAttribute('x1')"),"80");
  assert.equal(await evaluate(shape("beam")+".getAttribute('x2')"),"200");
  await evaluate("window.affineNodes=Array.from(document.querySelectorAll('[data-shape]'));window.affineChanges=[];window.affineObserver=new MutationObserver(records=>window.affineChanges.push(...records.map(r=>r.target.dataset.shape)));window.affineObserver.observe(document.querySelector('[data-node=drawing] svg'),{subtree:true,attributes:true})");
  const affineSubmit=async(id,value,mode="apply")=>{
    const input="document.querySelector('[data-node="+id+"] input')";
    await evaluate(input+(typeof value==="boolean"?".checked=":".value=")+JSON.stringify(value)+";document.querySelector('[data-node="+id+"] [data-mode="+mode+"]').click()");
    await wait("!document.querySelector('[data-node="+id+"] [data-mode=apply]').disabled && document.getElementById('status').textContent"+(mode==="preview"?".startsWith('Preview only')":"==='Applied successfully.'"));
  };
  await affineSubmit("move_arm","30","preview");
  assert.equal(await evaluate(points("arm")),initialArm);
  assert.equal(await evaluate("window.affineChanges.length"),0);
  await affineSubmit("move_arm","30");
  assert.equal(await evaluate(points("arm")),"0,20 10,20 10,100 0,100");
  assert.deepEqual(await evaluate("Array.from(new Set(window.affineChanges)).sort()"),["arm","beam"]);
  await affineSubmit("move_arm","10");
  assert.equal(await evaluate(shape("arm")+".getAttribute('display')"),"none");
  await evaluate("window.affineChanges=[]");
  await affineSubmit("move_arm","9");
  assert.deepEqual(await evaluate("Array.from(new Set(window.affineChanges))"),["beam"]);
  await affineSubmit("move_arm","80");
  assert.equal(await evaluate(points("arm")),initialArm);
  const hubBefore=await evaluate(points("hub"));
  await evaluate("window.affineChanges=[]");
  await affineSubmit("reflect_hub",true);
  assert.notEqual(await evaluate(points("hub")),hubBefore);
  assert.deepEqual(await evaluate("Array.from(new Set(window.affineChanges))"),["hub"]);
  await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:"light"},{name:"prefers-reduced-motion",value:"no-preference"}]});
  await wait("!matchMedia('(prefers-reduced-motion: reduce)').matches");
  await affineSubmit("resize_arm","120");
  const maxY="Math.max(..."+points("arm")+".split(' ').map(p=>Number(p.split(',')[1])))";
  await wait(maxY+">100 && "+maxY+"<120");
  await affineSubmit("move_arm","100");
  await wait(points("arm")+"==='80,20 80,120 60,120 60,20'");
  await command("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await wait("window.innerWidth===390");
  assert.equal(await evaluate("document.documentElement.scrollWidth<=window.innerWidth"),true);
  assert.equal(await evaluate(points("arm")),"80,20 80,120 60,120 60,20");
  assert.equal(await evaluate("window.affineNodes.every((n,i)=>n===document.querySelectorAll('[data-shape]')[i])"),true);
  assert.equal((await(await fetch(affine+"/api/state")).json()).revision,7);
  const raster=await launchApp(affineSource,{shift:"80",reach:"100",reflected:false},"raster");
  await command("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:"light"},{name:"prefers-reduced-motion",value:"reduce"}]});
  await command("Page.navigate",{url:raster+"/#renderer=raster&resolution=logical"});
  await wait("document.location.origin==="+JSON.stringify(raster)+" && document.querySelector('[data-node=drawing] canvas[data-raster-kernel]') && document.getElementById('status').textContent==='Application loaded'");
  const canvas="document.querySelector('[data-node=drawing] canvas')";
  const pixel=(x,y)=>evaluate("Array.from("+canvas+".getContext('2d').getImageData("+x+","+y+",1,1).data)");
  assert.equal(await evaluate(canvas+".width"),200);assert.equal(await evaluate(canvas+".height"),140);
  assert.equal(await evaluate("document.querySelectorAll('[data-node=drawing] svg').length"),0);
  assert.deepEqual(await pixel(50,30),[23,111,103,255]);
  assert.deepEqual(await pixel(8,8),[83,115,124,255]);
  await evaluate("window.rasterCanvas="+canvas+";window.rasterWrites=[];window.rasterContext=window.rasterCanvas.getContext('2d');window.originalBlit=window.rasterContext.putImageData.bind(window.rasterContext);window.rasterContext.putImageData=(image,x,y)=>{window.rasterWrites.push([x,y,image.width,image.height]);window.originalBlit(image,x,y)}");
  await affineSubmit("move_arm","30","preview");
  assert.equal(await evaluate("window.rasterWrites.length"),0);
  assert.deepEqual(await pixel(50,30),[23,111,103,255]);
  await affineSubmit("move_arm","30");
  assert.deepEqual(await pixel(50,30),[0,0,0,0]);
  assert.deepEqual(await pixel(5,30),[23,111,103,255]);
  const writes=await evaluate("window.rasterWrites");
  assert.ok(writes.length>0&&writes.length<35);
  assert.ok(writes.every(([x,y,w,h])=>x%32===0&&y%32===0&&w<=32&&h<=32));
  await affineSubmit("move_arm","-999");
  await evaluate("window.rasterWrites=[]");
  await affineSubmit("move_arm","-1000");
  assert.equal(await evaluate("window.rasterWrites.length"),0);
  await affineSubmit("move_arm","80");
  assert.deepEqual(await pixel(50,30),[23,111,103,255]);
  await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:"light"},{name:"prefers-reduced-motion",value:"no-preference"}]});
  await wait("!matchMedia('(prefers-reduced-motion: reduce)').matches");
  await evaluate("window.rasterFrames=[];const prior=window.rasterContext.putImageData;window.rasterContext.putImageData=(im,x,y)=>{if(x<=50&&x+im.width>50&&y<=104&&y+im.height>118){const alpha=p=>im.data[((p-y)*im.width+50-x)*4+3];window.rasterFrames.push([alpha(104),alpha(118)]);}prior(im,x,y)}");
  await affineSubmit("resize_arm","120");
  try{await wait("window.rasterFrames.some(([a,b])=>a>0&&b===0)");}
  catch(error){throw new Error(error.message+"; recorded frames: "+JSON.stringify(await evaluate("window.rasterFrames"))+"; state: "+JSON.stringify(await(await fetch(raster+"/api/state")).json()));}
  await evaluate("window.rasterPreferenceApplied=false;matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{if(e.matches)requestAnimationFrame(()=>window.rasterPreferenceApplied=true)},{once:true})");
  await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:"light"},{name:"prefers-reduced-motion",value:"reduce"}]});
  await wait("window.rasterPreferenceApplied && "+canvas+".getContext('2d').getImageData(50,118,1,1).data[3]===255");
  await evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
  await evaluate("window.rasterWrites=[]");
  await delay(120);assert.equal(await evaluate("window.rasterWrites.length"),0);
  assert.equal(await evaluate("window.rasterCanvas==="+canvas),true);
  assert.equal((await(await fetch(raster+"/api/state")).json()).revision,5);
  const materialSource=readFileSync(new URL("../../examples/native-material-app.gs",import.meta.url),"utf8");
  const material=await launchApp(materialSource,{alpha:"128",endpoint:"180",reach:"112"},"material");
  await command("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await command("Page.navigate",{url:material+"/#resolution=logical"});
  await wait("document.location.origin==="+JSON.stringify(material)+" && document.querySelector(\x27[data-node=material] canvas\x27) && document.getElementById(\x27status\x27).textContent===\x27Application loaded\x27");
  const materialCanvas="document.querySelector('[data-node=material] canvas')";
  const readPixel=(x,y)=>evaluate("Array.from("+materialCanvas+".getContext('2d').getImageData("+x+","+y+",1,1).data)");
  const first=await readPixel(24,24);
  assert.equal(first[3],255);
  assert.notDeepEqual(await readPixel(0,0),await readPixel(239,111));
  await evaluate("window.materialCanvas="+materialCanvas+";window.materialWrites=[];const ctx=window.materialCanvas.getContext('2d');const original=ctx.putImageData.bind(ctx);ctx.putImageData=(image,x,y)=>{window.materialWrites.push([x,y,image.width,image.height]);original(image,x,y)}");
  await affineSubmit("change_alpha","255","preview");
  assert.deepEqual(await readPixel(24,24),first);
  assert.equal(await evaluate("window.materialWrites.length"),0);
  await affineSubmit("change_alpha","255");
  assert.notDeepEqual(await readPixel(24,24),first);
  assert.equal(await evaluate("window.materialWrites.length"),8);
  await evaluate("window.materialWrites=[]");
  await affineSubmit("change_alpha","999");
  assert.equal(await evaluate("window.materialWrites.length"),0);
  const axisBefore=await readPixel(80,32);
  await affineSubmit("change_axis","40");
  assert.notDeepEqual(await readPixel(80,32),axisBefore);
  const beforeExtend=await readPixel(145,32);
  await affineSubmit("change_reach","160");
  assert.notDeepEqual(await readPixel(145,32),beforeExtend);
  assert.equal(await evaluate("window.materialCanvas==="+materialCanvas),true);
  assert.equal((await(await fetch(material+"/api/state")).json()).revision,4);
  const adaptive=await launchApp(materialSource,{alpha:"128",endpoint:"180",reach:"112"},"adaptive");
  await command("Emulation.setDeviceMetricsOverride",{width:480,height:900,deviceScaleFactor:1,mobile:false});
  await open(adaptive,3);
  const physical=materialCanvas;
  const dimensions="(()=>{const c="+physical+";return [c.width,c.height,c.clientWidth,c.clientHeight,devicePixelRatio]})()";
  const matched="(()=>{const c="+physical+";return c&&c.width===Math.round(c.clientWidth*devicePixelRatio)&&c.height===Math.round(c.clientHeight*devicePixelRatio)&&c.width>0})()";
  await wait(matched);
  const beforeDensity=await evaluate(dimensions);
  assert.ok(beforeDensity[0]>240);
  await evaluate("window.adaptiveCanvas="+physical+";window.adaptiveWrites=[];const c=window.adaptiveCanvas.getContext('2d');const put=c.putImageData.bind(c);c.putImageData=(im,x,y)=>{window.adaptiveWrites.push([x,y]);put(im,x,y)}");
  await command("Emulation.setDeviceMetricsOverride",{width:480,height:900,deviceScaleFactor:2,mobile:false});
  try{await wait("devicePixelRatio===2 && "+matched);}
  catch(e){throw new Error(e.message+"; dimensions="+JSON.stringify(await evaluate(dimensions))+"; media="+await evaluate("matchMedia('(resolution: 2dppx)').matches")+"; writes="+await evaluate("window.adaptiveWrites.length"));}
  const highDensity=await evaluate(dimensions);
  assert.deepEqual(highDensity.slice(2,4),beforeDensity.slice(2,4));
  assert.equal(highDensity[0],beforeDensity[0]*2);
  assert.equal(highDensity[1],beforeDensity[1]*2);
  await command("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:2,mobile:false});
  await wait("innerWidth===390 && "+matched);
  const narrower=await evaluate(dimensions);
  assert.ok(narrower[0]<highDensity[0]);
  assert.equal(await evaluate("window.adaptiveCanvas==="+physical),true);
  assert.equal((await(await fetch(adaptive+"/api/state")).json()).revision,0);
  await evaluate("window.adaptiveWrites=[]");
  await affineSubmit("change_alpha","255");
  const updatedTiles=await evaluate("window.adaptiveWrites.length");
  assert.ok(updatedTiles>0&&updatedTiles<Math.ceil(narrower[0]/32)*Math.ceil(narrower[1]/32));
  await evaluate("window.adaptiveWrites=[]");
  await affineSubmit("change_alpha","999");
  assert.equal(await evaluate("window.adaptiveWrites.length"),0);
  assert.equal((await(await fetch(adaptive+"/api/state")).json()).revision,2);
  const curveSource=readFileSync(new URL("../../examples/native-curve-app.gs",import.meta.url),"utf8");
  const curve=await launchApp(curveSource,{reach:"128",pose:"0",alpha:"255"},"curve");
  await command("Emulation.setDeviceMetricsOverride",{width:480,height:900,deviceScaleFactor:1,mobile:false});
  await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:"light"},{name:"prefers-reduced-motion",value:"reduce"}]});
  await command("Page.navigate",{url:curve+"/#resolution=logical"});
  await wait("document.location.origin==="+JSON.stringify(curve)+" && document.querySelector('[data-node=drawing] canvas[data-raster-kernel]') && document.getElementById('status').textContent==='Application loaded'");
  const curveCanvas="document.querySelector('[data-node=drawing] canvas')";
  const curvePixel=(x,y)=>evaluate("Array.from("+curveCanvas+".getContext('2d').getImageData("+x+","+y+",1,1).data)");
  const outside=[21,53,74,255];
  assert.deepEqual(await curvePixel(115,30),outside);
  assert.deepEqual(await curvePixel(80,70),[246,173,112,255]);
  await evaluate("window.curveCanvas="+curveCanvas+";window.curveWrites=[];const ctx=window.curveCanvas.getContext('2d');const original=ctx.putImageData.bind(ctx);ctx.putImageData=(im,x,y)=>{window.curveWrites.push([x,y]);original(im,x,y)}");
  await affineSubmit("change_reach","180","preview");
  assert.equal(await evaluate("window.curveWrites.length"),0);
  assert.deepEqual(await curvePixel(115,30),outside);
  await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:"light"},{name:"prefers-reduced-motion",value:"no-preference"}]});
  await wait("!matchMedia('(prefers-reduced-motion: reduce)').matches");
  await affineSubmit("change_reach","180");
  await wait(curveCanvas+".getContext('2d').getImageData(115,30,1,1).data[0]===244");
  await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:"light"},{name:"prefers-reduced-motion",value:"reduce"}]});
  await wait("matchMedia('(prefers-reduced-motion: reduce)').matches");
  await evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
  await affineSubmit("change_pose","20");
  assert.deepEqual(await curvePixel(25,90),outside);
  await evaluate("window.curveWrites=[]");
  await affineSubmit("change_alpha","128");
  assert.deepEqual(await curvePixel(80,70),[134,113,93,255]);
  assert.ok(await evaluate("window.curveWrites.length>0 && window.curveWrites.length<32"));
  assert.equal(await evaluate("window.curveCanvas==="+curveCanvas),true);
  assert.equal((await(await fetch(curve+"/api/state")).json()).revision,3);
  const pathSource=readFileSync(new URL("../../examples/native-path-app.gs",import.meta.url),"utf8");
  const compound=await launchApp(pathSource,{bend:"112",alpha:"255",shift:"0"},"compound");
  await command("Emulation.setDeviceMetricsOverride",{width:480,height:900,deviceScaleFactor:1,mobile:false});
  await command("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:"light"},{name:"prefers-reduced-motion",value:"reduce"}]});
  await command("Page.navigate",{url:compound+"/#resolution=logical"});
  await wait("document.location.origin==="+JSON.stringify(compound)+" && document.querySelector('[data-node=drawing] canvas[data-raster-kernel]') && document.getElementById('status').textContent==='Application loaded'");
  const compoundPixel=(x,y)=>evaluate("Array.from("+curveCanvas+".getContext('2d').getImageData("+x+","+y+",1,1).data)");
  assert.deepEqual(await compoundPixel(56,64),outside);
  assert.deepEqual(await compoundPixel(160,64),outside);
  assert.notDeepEqual(await compoundPixel(220,64),outside);
  await evaluate("window.compoundCanvas="+curveCanvas+";window.compoundWrites=[];const ctx=window.compoundCanvas.getContext('2d');const original=ctx.putImageData.bind(ctx);ctx.putImageData=(im,x,y)=>{window.compoundWrites.push([x,y]);original(im,x,y)}");
  await affineSubmit("change_bend","180","preview");
  assert.deepEqual(await compoundPixel(140,64),outside);
  assert.equal(await evaluate("window.compoundWrites.length"),0);
  await affineSubmit("change_bend","180");
  assert.notDeepEqual(await compoundPixel(140,64),outside);
  assert.deepEqual(await compoundPixel(56,64),outside);
  assert.ok(await evaluate("window.compoundWrites.length>0 && window.compoundWrites.every(([x,y])=>x<192)"));
  await evaluate("window.compoundWrites=[]");
  const materialBefore=await compoundPixel(220,64);
  await affineSubmit("change_alpha","128");
  assert.notDeepEqual(await compoundPixel(220,64),materialBefore);
  assert.deepEqual(await compoundPixel(56,64),outside);
  await affineSubmit("change_shift","8");
  assert.equal(await evaluate("window.compoundCanvas==="+curveCanvas),true);
  assert.equal((await(await fetch(compound+"/api/state")).json()).revision,3);
  const flowSource=readFileSync(new URL("../../examples/native-ledger-flow.gs",import.meta.url),"utf8");
  const flow=await launchApp(flowSource,{balance:"120000",savings:"80000",frozen:false},"flow");
  await command("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await open(flow,2);
  const arrangement="document.querySelector('[data-node=flow] .composition-content').dataset.arrangement";
  await wait(arrangement+"==='650'");
  const bounds=id=>evaluate("(()=>{const r=document.querySelector('[data-occurrence="+id+"]').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()");
  const routeBox=await bounds("route"),moveBox=await bounds("move"),cashBox=await bounds("cash");
  assert.ok(moveBox[0]>routeBox[0]+routeBox[2]-1);
  assert.ok(cashBox[0]>routeBox[0]&&cashBox[0]<routeBox[0]+routeBox[2]);
  await evaluate("window.flowForm=document.querySelector('[data-node=move]');window.flowInput=window.flowForm.querySelector('input');window.flowInput.value='2500';window.flowInput.focus()");
  await command("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});
  await wait(arrangement+"==='0'");
  assert.equal(await evaluate("window.flowForm===document.querySelector('[data-node=move]')&&window.flowInput.value==='2500'&&document.activeElement===window.flowInput"),true);
  const narrowCash=await bounds("cash"),narrowRoute=await bounds("route");
  assert.ok(narrowCash[1]+narrowCash[3]<=narrowRoute[1]);
  await command("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await wait(arrangement+"==='650'");
  await evaluate("window.flowForm.querySelector('[data-mode=preview]').click()");
  await wait("document.getElementById('status').textContent.startsWith('Preview only')");
  assert.equal((await(await fetch(flow+"/api/state")).json()).revision,0);
  await evaluate("window.flowForm.querySelector('[data-mode=apply]').click()");
  await wait("document.getElementById('status').textContent==='Applied successfully.'");
  assert.equal(await evaluate("document.querySelector('[data-node=cash] .value').textContent"),"117500");
  await affineSubmit("freeze",true);
  await wait("document.querySelector('[data-occurrence=move]').hidden && !document.querySelector('[data-occurrence=notice]').hidden");
  await evaluate("window.flowForm.querySelector('[data-mode=apply]').click()");
  assert.equal((await(await fetch(flow+"/api/state")).json()).revision,2);
  await affineSubmit("freeze",false);
  await wait("!document.querySelector('[data-occurrence=move]').hidden && document.querySelector('[data-occurrence=notice]').hidden");
  assert.equal(await evaluate("window.flowForm===document.querySelector('[data-node=move]')"),true);
  assert.deepEqual((await(await fetch(flow+"/api/state")).json()).state,{balance:"117500",savings:"82500",frozen:false});
  console.log(JSON.stringify({status:"passed",browser:"Chromium",scenarios:["generated controls from both semantic models","exact large integer values","preview without mutation","durable apply","rejected operation","revision conflict","refresh","new model without UI edits","derived view delta","stable DOM identity","unchanged dependency propagation stops","custom semantic composition","desktop grid","mobile responsive layout without overflow","dark mode and reduced motion","selective text update","reactive action visibility","canonical spanning and responsive track compaction","vector geometry","vector nonmutating preview","sparse vector attribute updates and identity","vector visibility and saturation","responsive vector scene","animated committed state and sparse frames","retarget and idle completion","live reduced-motion preference","affine scene projection","affine preview and sparse bindings","viewport clipping and hidden path reuse","affine reflection","animated geometry under matrix changes and resize","software framebuffer in Chromium","preview and dirty tile blits","offscreen suppression","software animation and reduced motion","automatic material framebuffer","material preview and sparse opacity","saturated material update suppression","reactive gradient axis and geometry","physical framebuffer follows density","resize retains application revision and identity","sparse updates at adaptive resolution","cubic curve preview isolation","animated control points and affine translation","retained gradient curve with sparse paint updates","compound holes and independent contours","preview isolation and contour-local updates","compound material and transform","free relational composition","resize retains focus and draft input","identical ledger task trace and conditional visibility"],models:11,scenariosPassed:51}));
}finally{
  // Close the browser normally, then reap only its dedicated process group.
  // Waiting for the parent alone can race with child profile writes.
  if(browser&&browser.pid){
    const running=browser.exitCode===null&&browser.signalCode===null;
    const exited=running?once(browser,"exit").catch(()=>{}):Promise.resolve();
    const signal=s=>{try{process.kill(-browser.pid,s);}catch(e){if(e.code!=="ESRCH")throw e;}};
    if(running&&socket?.readyState===WebSocket.OPEN){
      socket.send(JSON.stringify({id:2147483647,method:"Browser.close"}));
      await Promise.race([exited,delay(2000)]);
    }
    signal("SIGTERM");
    if(browser.exitCode===null&&browser.signalCode===null){
      await Promise.race([exited,delay(2000)]);
      if(browser.exitCode===null&&browser.signalCode===null){signal("SIGKILL");await exited;}
    }
    await delay(150);
    signal("SIGKILL");
  }
  if(socket?.readyState===WebSocket.OPEN)socket.close();
  for(const app of apps)await app.close();
  await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});
}
