// Real-rendering review, using the same Chromium driver as the integration
// suite. Every trial runs in a new in-memory application store.
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from "node:fs";
import {rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {createNativeHttpServer} from "../../src/native-http.mjs";
import {hashObject} from "../../src/snapshot.mjs";
import {prepareNativeVisualReview,nativeVisualSource,expectedNativeVisual,assessNativeVisualObservation,recommendNativeVisualCandidate} from "../../src/native-visual-revision.mjs";
import {createChromiumSession} from "../../integration/native-app/chromium.mjs";
import {observeNativeVisual} from "../../integration/native-app/visual-observation.mjs";
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const fail=m=>{throw new Error("GS visual review "+m);};
const safeName=s=>typeof s==="string"&&/^[A-Za-z_][A-Za-z0-9_-]*$/.test(s);
const integer=x=>Number.isSafeInteger(x)&&x>0;
function reviewCases(input){
  if(!Array.isArray(input)||!input.length)fail("expected nonempty review cases");
  const seen=new Set();
  return input.map(c=>{
    if(!c||!safeName(c.id)||seen.has(c.id)||!integer(c.width)||!integer(c.height)||!c.state||typeof c.state!=="object"||
      !["light","dark"].includes(c.theme??"light")||!Number.isFinite(c.density??1)||(c.density??1)<=0)
      fail("invalid case "+c?.id);
    seen.add(c.id);return {...c,theme:c.theme??"light",density:c.density??1};
  });
}
async function json(url){
  const response=await fetch(url);
  if(!response.ok)fail("HTTP "+response.status+" "+new URL(url).pathname);
  return response.json();
}
async function rendererIdentity(browser,origin){
  const urls=await browser.evaluate("performance.getEntriesByType('resource').map(e=>e.name)");
  const paths=new Set(["/"]);
  for(const value of urls){
    const u=new URL(value);
    if(u.origin===origin&&!u.pathname.startsWith("/api/")&&!u.search)paths.add(u.pathname);
  }
  const assets=[];
  for(const pathname of [...paths].sort()){
    const response=await fetch(origin+pathname);
    if(response.ok)assets.push({path:pathname,sha256:hash(Buffer.from(await response.arrayBuffer()))});
  }
  return {identity:hashObject(assets),assets};
}
export async function runNativeVisualReview({model,compositionId,cases,imageSink,mode="alternatives",session}){
  if(!["alternatives","selected"].includes(mode))fail("invalid review mode");
  const plan=prepareNativeVisualReview(model,compositionId,{alternatives:mode==="alternatives"}),inputs=reviewCases(cases);
  const dir=session?null:mkdtempSync(path.join(tmpdir(),"gs-visual-review-"));
  let browser=session;
  try{
    if(!browser)browser=await createChromiumSession(path.join(dir,"chromium"));
    const version=await browser.command("Browser.getVersion");
    const renderers=new Map(),results=[];
    for(const c of inputs){
      await browser.command("Emulation.setDeviceMetricsOverride",{width:c.width,height:c.height,deviceScaleFactor:c.density,mobile:false});
      await browser.command("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:c.theme},{name:"prefers-reduced-motion",value:"reduce"}]});
      const trials=[];
      const variants=mode==="selected"?[{id:"selected",minWidth:0,score:"0",preferences:[],
        model:nativeVisualSource(model),presentationHash:plan.presentationHash,planHash:plan.presentationHash}]:plan.variants;
      for(const [index,variant] of variants.entries()){
        const app=await createNativeHttpServer({model:variant.model,initialState:c.state,storePath:":memory:",solver:"native"});
        try{
          await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(0,"127.0.0.1",resolve);});
          const origin="http://127.0.0.1:"+app.server.address().port;
          const before=await json(origin+"/api/state");
          if(app.contract.presentation.presentationHash!==variant.presentationHash||before.modelHash!==plan.modelHash)fail("runtime identity changed");
          await browser.command("Page.navigate",{url:origin+"/"});
          await browser.wait("location.origin==="+JSON.stringify(origin)+"&&document.getElementById('status')?.textContent==='Application loaded'");
          await browser.evaluate("(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))));return true})()");
          const windows=await browser.evaluate("Array.from(document.querySelectorAll('.virtual-viewport'),v=>({id:v.parentElement.dataset.node,start:Number(v.dataset.start),end:Number(v.dataset.end),count:Number(v.dataset.count),keys:Array.from(v.querySelectorAll('.collection-item'),r=>r.dataset.key)}))");
          const expected=expectedNativeVisual(app.contract,before,{windows});
          const observation=await browser.evaluate("("+observeNativeVisual.toString()+")("+JSON.stringify(expected)+")");
          if(windows.length){
            observation.windows=windows;
            const sampled=new Set(expected.filter(e=>e.viewportId).map(e=>e.id));
            observation.sampleScope=hashObject([windows,observation.nodes.filter(n=>sampled.has(n.id)).map(n=>
              [n.id,(n.text??[]).map(t=>[t.role,!!t.viewportDeferred]),(n.controls??[]).map(c=>[c.key,!!c.viewportDeferred])])]);
          }
          const assessment=assessNativeVisualObservation(expected,observation,{compositionId});
          const screenshot=await browser.command("Page.captureScreenshot",{format:"png",fromSurface:true,captureBeyondViewport:false});
          const png=Buffer.from(screenshot.data,"base64");
          if(png.length<24||png.subarray(0,8).toString("hex")!=="89504e470d0a1a0a")fail("invalid screenshot");
          const renderer=await rendererIdentity(browser,origin);
          renderers.set(renderer.identity,renderer.assets);
          const after=await json(origin+"/api/state"),stateUnchanged=hashObject(before)===hashObject(after);
          const filename=c.id+"-"+index+".png";
          if(imageSink)await imageSink(filename,png);
          trials.push({id:variant.id,minWidth:variant.minWidth,score:variant.score,preferences:variant.preferences,
            planHash:variant.planHash,presentationHash:variant.presentationHash,contractHash:app.contract.contractHash,
            renderer:renderer.identity,stateHash:before.stateHash,revision:before.revision,stateUnchanged,
            screenshot:{sha256:hash(png),width:png.readUInt32BE(16),height:png.readUInt32BE(20),bytes:png.length,...(imageSink?{filename}:{})},
            observation,assessment});
        }finally{
          // Navigate off the case before closing its listener. The store is
          // always discarded and no experimental browser state is deployed.
          try{
            await browser.command("Page.navigate",{url:"about:blank"});
            await browser.wait("location.href==='about:blank'");
          }finally{await app.close();}
        }
      }
      // Report the mathematically applicable first choice separately
      // from the observed recommendation. The compiler's ranking order
      // is retained in trials; no live presentation is overwritten.
      const mathematical=trials.find(t=>{
        return t.observation.nodes.some(n=>(n.id===compositionId||n.id.startsWith(compositionId+":"))&&n.visible&&n.arrangement!=null&&n.arrangement!=="unresolved");
      });
      const recommendation=recommendNativeVisualCandidate(trials);
      results.push({id:c.id,width:c.width,height:c.height,density:c.density,theme:c.theme,
        mathematicalSelection:mathematical?.id??null,recommendation,
        differsFromMathematicalSelection:recommendation?.id!==(mathematical?.id??undefined),trials});
    }
    const body={schema:"gs-code/native-visual-review-v1",mode,compositionId,modelHash:plan.modelHash,
      presentationHash:plan.presentationHash,sourceHash:plan.sourceHash,semanticHash:plan.semanticHash,searchComplete:plan.searchComplete,
      environment:{browser:version.product,protocol:version.protocolVersion,platform:process.platform,architecture:process.arch},
      renderers:[...renderers].map(([identity,assets])=>({identity,assets})),cases:results,
      scope:"Real Chromium viewport capture and sampled DOM geometry, text and input hit testing. No subjective aesthetic score, full accessibility certification, or production changes."};
    return {...body,identity:hashObject(body)};
  }finally{
    if(!session)try{await browser?.close();}finally{await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
  }
}
async function main(){
  const args=process.argv.slice(2);
  if(args.length!==3&&!(args.length===5&&args[3]==="--images"))fail("usage: model.gs cases.json composition-id [--images directory]");
  const [modelPath,casePath,compositionId,,images]=args;
  const model=readFileSync(modelPath,"utf8"),cases=JSON.parse(readFileSync(casePath==="-"?0:casePath,"utf8"));
  let imageSink;
  if(images){
    mkdirSync(images,{recursive:true});
    imageSink=(name,bytes)=>writeFileSync(path.join(images,name),bytes,{flag:"wx"});
  }
  const result=await runNativeVisualReview({model,compositionId,cases,imageSink});
  console.log(JSON.stringify(result,null,2));
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  await main();
}
