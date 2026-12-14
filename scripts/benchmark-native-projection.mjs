// Compare full projection recomputation and incremental propagation on the
// same compiled graph, then measure full vs delta application response bytes.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNativeApplicationModel,createNativeProjection} from "../src/native-projection.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
const count=Number(process.argv[2]??1000),rounds=Number(process.argv[3]??200);
if(!Number.isSafeInteger(count)||count<3||!Number.isSafeInteger(rounds)||rounds<3)throw new Error("Expected at least three views and rounds");
const source=[
  "state x:int; state y:int; invariant before.x >= 0;",
  "view active:int = state.x + 1;",
  "view doubled:int = view.active * 2;",
  ...Array.from({length:count-2},(_,i)=>"view stable"+i+":int = state.y + "+i+";"),
  "op advance() set x = before.x + 1 ensures after.x > before.x;"
].join("\n");
const {graph}=compileNativeApplicationModel(source);
const initial={x:"0",y:"100"},incremental=createNativeProjection(graph,initial);
const samples=[];
for(let i=1;i<=rounds;i++){
  const next={...initial,x:String(i)};
  const run=f=>{const t=performance.now();const result=f();return {result,ms:performance.now()-t};};
  let full,delta;
  if(i%2===0){
    full=run(()=>createNativeProjection(graph,next).snapshot());
    delta=run(()=>incremental.apply({x:next.x}));
  }else{
    delta=run(()=>incremental.apply({x:next.x}));
    full=run(()=>createNativeProjection(graph,next).snapshot());
  }
  assert.equal(delta.result.evaluated,2);
  assert.equal(delta.result.reused,count-2);
  assert.deepEqual(full.result,incremental.snapshot());
  samples.push({fullMs:full.ms,incrementalMs:delta.ms});
}
const apps=[];
try{
  for(let i=0;i<2;i++)apps.push(await createNativeApplication({model:source,storePath:":memory:",initialState:initial,solver:"native"}));
  const [a,b]=apps,base=a.snapshot();
  assert.deepEqual(b.snapshot(),base);
  const request={contractHash:a.contract.contractHash,expectedRevision:base.revision,expectedStateHash:base.stateHash,operation:"advance",arguments:{}};
  const full=a.invoke("apply",{...request,response:"full"}),delta=b.invoke("apply",{...request,response:"delta"});
  assert.equal(delta.projection.evaluated,2);
  assert.deepEqual(a.snapshot(),b.snapshot());
  assert.deepEqual({...base.state,...delta.delta.state},full.state);
  assert.deepEqual({...base.views,...delta.delta.views},full.views);
  const fullBytes=Buffer.byteLength(JSON.stringify(full)),deltaBytes=Buffer.byteLength(JSON.stringify(delta));
  const median=xs=>{const a=[...xs].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
  console.log(JSON.stringify({views:count,rounds,viewEvaluations:{full:count,incremental:2,reused:count-2},
    medianMs:{full:median(samples.map(s=>s.fullMs)),incremental:median(samples.map(s=>s.incrementalMs))},
    medianSpeedup:median(samples.map(s=>s.fullMs/s.incrementalMs)),
    responseBytes:{full:fullBytes,delta:deltaBytes,reduction:fullBytes/deltaBytes},
    parity:"Every projected state and reconstructed application response matches full recomputation.",
    scope:"Synthetic resident scalar projection graph, full result reconstruction vs incremental patch; timings exclude compilation, persistence, browser and proof; response sizes are UTF-8 JSON bytes, not model tokens."
  },null,2));
}finally{for(const app of apps)app.close();}
