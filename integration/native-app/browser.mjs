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
  console.log(JSON.stringify({status:"passed",browser:"Chromium",scenarios:["generated controls from both semantic models","exact large integer values","preview without mutation","durable apply","rejected operation","revision conflict","refresh","new model without UI edits","derived view delta","stable DOM identity","unchanged dependency propagation stops"],models:2,scenariosPassed:11}));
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
