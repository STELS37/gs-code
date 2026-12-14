// Shared headless Chromium session for real GS renderer experiments.
import {spawn} from "node:child_process";
import {readFileSync} from "node:fs";
import path from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {once} from "node:events";

export const until=async(fn,description,timeout=12000)=>{
  const end=Date.now()+timeout;
  while(Date.now()<end){
    const value=await fn();
    if(value)return value;
    await delay(50);
  }
  throw new Error("Timed out: "+description);
};
export async function createChromiumSession(profile){
  let browser,socket,stderr="",closed=false;
  const pending=new Map();
  async function close(){
    if(closed)return;
    closed=true;
    for(const {reject,timer} of pending.values()){clearTimeout(timer);reject(new Error("Chromium session closed"));}
    pending.clear();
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
  }
  try{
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
    return {command,evaluate,wait,close};
  }catch(error){await close();throw error;}
}
