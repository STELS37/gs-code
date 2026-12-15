// Portable local renderer protocol. The child owns only presentation; the
// application, exact integers, proofs, persistence and replica stay here.
import {spawn} from "node:child_process";
import {createInterface} from "node:readline";
import {fileURLToPath} from "node:url";
import {createNativeLocalAppSession} from "./native-app-session.mjs";
import {classifyNativeApplicationError} from "./native-application.mjs";
import {createNativeRasterBridge} from "./native-raster-bridge.mjs";
const schema="gs-code/native-renderer-v1";
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const exact=(x,keys)=>object(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function createNativeRendererProtocol(app,{reduced=process.env.GS_CODE_REDUCED_MOTION==="1",clock=()=>Math.floor(performance.now()),adaptive=false}={}){
  const session=createNativeLocalAppSession(app);
  const initial=session.describe();
  const raster=createNativeRasterBridge(app.contract.presentation,session.value,{reduced,adaptive,collections:initial.collections??[]});
  function frames(updates,collections){
    const changed=raster.collections(collections),painted=raster.size&&updates.length?raster.update(updates,clock()):[];
    return {...(collections.length?{collections}:{}),...(changed.length||painted.length?{raster:[...changed,...painted]}:{})};
  }
  let refreshRequired=false,lastRequest=0,lastReceipt;
  return Object.freeze({
    initialize:()=>({type:"init",schema,...session.describe(),...(raster.size?{raster:raster.initialize()}: {})}),
    receive(message){
      const id=message?.id;
      const reply=(status,extra={})=>({type:"response",id:Number.isSafeInteger(id)?id:null,
        status,revision:session.revision(),updates:[],refreshRequired,detailAvailable:lastReceipt!==undefined,...extra});
      if(!Number.isSafeInteger(id)||id<=lastRequest)return reply("invalid",{message:"Invalid or repeated request identity"});
      lastRequest=id;
      if(message.type==="raster-frame"){
        try{
          if(typeof message.reduced!=="boolean"||
            !(exact(message,["id","type","reduced"])||exact(message,["id","type","reduced","sizes"])))throw new Error("Invalid raster frame request");
          return {type:"raster-frame",id,revision:session.revision(),raster:raster.tick(clock(),message.reduced,message.sizes)};
        }catch(error){
          return {type:"raster-frame",id,revision:session.revision(),error:String(error.message),raster:[]};
        }
      }
      try{
        if(message.type==="collection-window"&&exact(message,["id","type","revision","collection","start"])){
          if(refreshRequired||message.revision!==session.revision()){
            refreshRequired=true;return reply("conflict",{message:"Refresh the current application state before retrying"});
          }
          if(typeof message.collection!=="string"||!session.collectionWindow(message.collection)||
             !Number.isSafeInteger(message.start)||message.start<0)return reply("invalid",{message:"Invalid collection window"});
          return reply("window",{...frames([],[session.demandWindow(message.collection,message.start)])});
        }
        if(message.type==="details"&&exact(message,["id","type"]))
          return reply("details",{receipt:lastReceipt??null});
        if(message.type==="refresh"&&exact(message,["id","type"])){
          const {updates,collections}=session.refresh();refreshRequired=false;
          return reply("refreshed",{updates,...frames(updates,collections)});
        }
        if(message.type!=="invoke"||!exact(message,["id","type","revision","mode","action","arguments"])||
          !["preview","apply"].includes(message.mode)||typeof message.action!=="string"||!object(message.arguments)||
          !Number.isSafeInteger(message.revision)||message.revision<0)
          return reply("invalid",{message:"Invalid renderer request"});
        if(refreshRequired||message.revision!==session.revision()){
          refreshRequired=true;return reply("conflict",{message:"Refresh the current application state before retrying"});
        }
        // Reject hidden actions at the presentation boundary without changing
        // the underlying runtime's authorization/contract semantics.
        if(!session.actionVisible(message.action))return reply("invalid",{message:"Unknown or currently hidden action"});
        const {result,updates,preview,collections}=session.invoke(message.mode,message.action,message.arguments);
        lastReceipt=result;
        return reply(result.status==="rejected"?"rejected":message.mode==="preview"?"preview":"applied",
          {updates,...frames(updates,collections),...(preview.length?{preview}:{}),...(result.status==="rejected"?{message:result.reason??"Operation rejected"}:{})});
      }catch(error){
        const classified=classifyNativeApplicationError(error);
        if(classified.status===409){refreshRequired=true;return reply("conflict",{message:classified.message});}
        if(classified.status===400)return reply("invalid",{message:classified.message});
        // A failure after a durable commit must never silently retry it.
        refreshRequired=true;return reply("error",{message:"Application execution failed; refresh before retrying"});
      }
    }
  });
}
export async function runNativeDesktop(app,{python=process.env.GS_CODE_DESKTOP_PYTHON??(process.platform==="win32"?"python":"python3"),
  renderer=fileURLToPath(new URL("./native-app-desktop.py",import.meta.url)),rendererArgs=[]}={}){
  const protocol=createNativeRendererProtocol(app,{adaptive:true});
  const child=spawn(python,["-X","utf8","-B","-u",renderer,...rendererArgs],{stdio:["pipe","pipe","inherit"],windowsHide:true});
  const lines=createInterface({input:child.stdout,crlfDelay:Infinity});
  return await new Promise((resolve,reject)=>{
    let failure,closed=false;
    function fail(error){failure??=error;if(!closed)child.kill();}
    child.on("error",fail);
    child.stdin.on("error",error=>{if(error.code!=="EPIPE")fail(error);});
    lines.on("error",fail);
    function send(message){if(!child.stdin.destroyed)child.stdin.write(JSON.stringify(message)+"\n");}
    child.once("spawn",()=>send(protocol.initialize()));
    lines.on("line",line=>{
      if(failure)return;
      let event;
      try{event=JSON.parse(line);}catch{fail(new Error("Invalid desktop renderer message"));return;}
      try{send(protocol.receive(event));}catch(error){fail(error);}
    });
    const stop=()=>child.kill();
    process.once("SIGINT",stop);process.once("SIGTERM",stop);
    child.once("close",(code,signal)=>{
      closed=true;lines.close();process.removeListener("SIGINT",stop);process.removeListener("SIGTERM",stop);
      if(failure)reject(failure);
      else if(code!==0)reject(new Error("Desktop renderer exited: "+(signal??code)));
      else resolve({status:"closed",revision:app.snapshot().revision});
    });
  });
}
