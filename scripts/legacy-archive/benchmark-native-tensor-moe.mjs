// Real sparse layer experiment using an existing local Qwen4 GGUF. The
// hidden rows are deterministic synthetic activations, not a model prompt.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {nativeResources} from "../src/native-resources.mjs";
import {openNativeGGUFMoE} from "../src/native-tensor-moe-gguf.mjs";
const [path,layerText="0",rowsText="4",roundText="5",capacityText=String(64*1024*1024),backend="auto",...flags]=process.argv.slice(2);
const layer=Number(layerText),rows=Number(rowsText),rounds=Number(roundText),capacityBytes=Number(capacityText);
if(!path||![layer,rows,rounds,capacityBytes].every(Number.isSafeInteger)||layer<0||rows<1||rounds<1||capacityBytes<0||flags.some(f=>f!=="--verify-all"))
  throw Error("Usage: <model.gguf> <layer> <rows> <rounds> <cache bytes> [backend] [--verify-all]");
nativeResources.setBudget(nativeResources.budget()+capacityBytes);
const source=openNativeGGUFMoE(path,{capacityBytes});
try{
  const {config}=source.describe(),h=config.hiddenSize;
  const x=Float32Array.from({length:h},(_,i)=>Math.fround(Math.sin(i*.03)*.3));
  const batch=new Float32Array(rows*h);
  // Repeated rows isolate batching/reuse of an identical expert working set.
  for(let i=0;i<rows;i++)batch.set(x,i*h);
  function run(hidden,options={}){
    const start=performance.now(),result=source.run(layer,hidden,{backend,...options});
    return {ms:performance.now()-start,result};
  }
  const cold=run(x),warm=[];
  for(let i=0;i<rounds;i++){
    const r=run(x);assert.deepEqual(r.result.data,cold.result.data);assert.deepEqual(r.result.routing,cold.result.routing);warm.push(r);
  }
  const grouped=[],individual=[];
  for(let i=0;i<rounds;i++)for(const groupTokens of (i%2?[false,true]:[true,false])){
    const r=run(batch,{groupTokens});
    for(let j=0;j<rows;j++)assert.deepEqual(r.result.data.subarray(j*h,(j+1)*h),cold.result.data);
    (groupTokens?grouped:individual).push(r);
  }
  // Scalar oracle executes the same source blocks independently of
  // vector and worker placement. No model parameters are requantized.
  const reference=run(x,{backend:"js"});
  assert.deepEqual(reference.result.data,cold.result.data);
  assert.deepEqual(reference.result.routing,cold.result.routing);
  const median=xs=>{const a=xs.map(x=>x.ms).sort((a,b)=>a-b),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
  const summary=xs=>({medianMs:median(xs),trials:xs.map(x=>x.ms),metrics:xs.at(-1).result.metrics});
  const d=source.describe();
  let sweep,variedBatch;
  if(flags.includes("--verify-all")){
    const diverse=Float32Array.from({length:rows*h},(_,i)=>Math.fround(Math.sin((i%h)*(.03+.007*Math.floor(i/h))+.05*Math.floor(i/h))*.3));
    const g=run(diverse),u=run(diverse,{groupTokens:false});
    assert.deepEqual(g.result.data,u.result.data);assert.deepEqual(g.result.routing,u.result.routing);
    variedBatch={rows,comparedValues:rows*h,distinctExperts:g.result.metrics.distinctExperts,groupedCalls:g.result.metrics.expertCalls,individualCalls:u.result.metrics.expertCalls};
    source.clear();
    let comparedValues=0,primaryReadBytes=0,referenceReadBytes=0,selectedBytes=0,allFFNBytes=0,peakRetainedBytes=0;
    const start=performance.now();
    for(let l=0;l<d.layerCount;l++){
      const a=source.run(l,x,{backend}),b=source.run(l,x,{backend:"js"});
      assert.deepEqual(a.data,b.data,"layer "+l);assert.deepEqual(a.routing,b.routing,"routing "+l);
      comparedValues+=a.data.length;primaryReadBytes+=a.metrics.placement.readBytes;referenceReadBytes+=b.metrics.placement.readBytes;
      selectedBytes+=a.metrics.selectedParameterBytes;allFFNBytes+=a.metrics.allLayerParameterBytes;
      peakRetainedBytes=Math.max(peakRetainedBytes,a.metrics.placement.residentBytes,b.metrics.placement.residentBytes);
    }
    sweep={layers:d.layerCount,comparedValues,primaryReadBytes,referenceReadBytes,selectedBytes,allFFNBytes,peakRetainedBytes,ms:performance.now()-start,scope:"Independent FFN layers, same synthetic hidden row, exact JS scalar comparison"};
  }
  console.log(JSON.stringify({scope:"Real weights, synthetic identical hidden rows; process-resident cache, not a full model or physical disk/RSS measurement",
    architecture:d.architecture,config:d.config,layer,rows,rounds,backend,capacityBytes,
    cold:{ms:cold.ms,metrics:cold.result.metrics},warm:summary(warm),grouped:summary(grouped),individual:summary(individual),
    allExact:true,comparedValues:(1+rounds+2*rounds*rows)*h,
    routing:{ids:[...cold.result.routing.ids],weights:[...cold.result.routing.weights]},
    finalCache:source.describe().cache,...(sweep?{sweep,variedBatch}:{})},null,2));
}finally{source.close();}
