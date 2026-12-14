// Compare independent full-model requests with one layer-major batch.
// All persistent weights are original GGUF bytes, and both schedules
// use the same bounded compact cache and native resource pool.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {nativeResources} from "../src/native-resources.mjs";
import {openNativeGGUFQwen4} from "../src/native-tensor-qwen4.mjs";
import {greedyNativeLanguageToken} from "../src/native-language-model.mjs";
const [path,backend="auto",capacityText=String(256*1024*1024)]=process.argv.slice(2),capacityBytes=Number(capacityText);
if(!path||!Number.isSafeInteger(capacityBytes)||capacityBytes<0)throw Error("Usage: <qwen4.gguf> [backend] [capacityBytes]");
nativeResources.setBudget(nativeResources.budget()+capacityBytes);
// Official pinned Qwen4 tokenizer IDs for two unrelated English prompts:
// "The capital of France is" and "Two plus two equals".
const prompts=[[760,6511,314,9338,369],[11280,5346,1330,16327]];
const bits=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const routing=r=>r.metrics.perLayer.map(l=>({ids:[...l.routing.ids],weights:[...l.routing.weights]}));
const sum=(xs,key)=>xs.reduce((n,x)=>n+x[key],0);
const reference=[],runs=[];let checkedLogits=0;
for(const mode of ["sequential","layer-major"]){
  const model=openNativeGGUFQwen4(path,{capacityBytes});
  try{
    const sessions=prompts.map(()=>model.languageSession()),steps=[],generated=prompts.map(()=>[]);
    let inputs=prompts;
    for(let wave=0;wave<3;wave++){
      const before=model.describe().cache,started=performance.now(),cpu=process.cpuUsage();
      let results,layers,tiles;
      if(mode==="sequential"){
        results=sessions.map((session,i)=>session.step(inputs[i],{backend}));
        layers=results.flatMap(r=>r.metrics.perLayer.map(l=>l.metrics));
        tiles=results.reduce((n,r)=>n+r.metrics.head.classifier.tiles,0);
      }else{
        const r=model.stepBatch(sessions.map((session,i)=>({session,tokens:inputs[i]})),{backend});
        results=r.results;layers=r.metrics.layers;tiles=r.metrics.head.classifier.tiles;
      }
      const wallMs=performance.now()-started,used=process.cpuUsage(cpu),after=model.describe().cache;
      const outputs=results.map((r,i)=>{
        if(mode==="sequential")reference.push({data:r.data,routing:routing(r)});
        else{
          const expected=reference[wave*sessions.length+i];
          assert.ok(bits(r.data).equals(bits(expected.data)),"FP32 output mismatch");
          assert.deepEqual(routing(r),expected.routing,"routing mismatch");
          checkedLogits+=r.data.length;
        }
        const token=greedyNativeLanguageToken(r.data);generated[i].push(token);return token;
      });
      steps.push({wave,requests:sessions.length,inputTokens:inputs.reduce((n,x)=>n+x.length,0),wallMs,cpuMs:(used.user+used.system)/1000,
        readBytes:after.readBytes-before.readBytes,cacheHits:after.hits-before.hits,
        classifierTiles:tiles,expertCalls:sum(layers.map(l=>l.moe),"expertCalls"),
        distinctExpertLoads:sum(layers.map(l=>l.moe),"distinctExperts"),tokens:outputs});
      inputs=outputs.map(id=>[id]);
    }
    runs.push({mode,generated,steps,decodeTokensPerSecond:4000/sum(steps.slice(1),"wallMs"),totalReadBytes:sum(steps,"readBytes"),
      peakCompactBytes:model.describe().cache.peakResidentBytes,resourceStats:nativeResources.stats()});
  }finally{await model.close();}
}
console.log(JSON.stringify({scope:"Two independent real prompts, three waves; exact FP32 logits and MoE routing; cold matrix cache for each schedule, not OS file cache",backend,capacityBytes,prompts,checkedLogits,exact:true,runs},null,2));
