// Mixed workload: an exact integer fold competes with a live measured
// tensor memo. Compare eager workspace reclamation with utility-aware
// worker admission, using the same declared accounting capacity.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {availableParallelism} from "node:os";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {createNativeWorkCoordinator} from "../src/native-work.mjs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {runNativeAffineFold} from "../src/native-fold-parallel.mjs";
import {createNativeTensorParameter,prepareNativeTensorExecution} from "../src/native-tensor.mjs";
import {createNativeTensorMemo} from "../src/native-tensor-memo.mjs";

const rounds=Number(process.argv[2]??10);
if(!Number.isSafeInteger(rounds)||rounds<3)throw Error("Expected at least three rounds");
if(availableParallelism()<2)throw Error("This experiment needs two available processors");
const workers=2,program=compileNative("fn step(a:int,v:int,i:int)->int=a+v+i; fn f(x:ints)->int=fold(step,x,7);");
const values=n=>Float32Array.from({length:n},(_,i)=>Math.fround(Math.sin(i+1)*.25));
const w=createNativeTensorParameter([256,256],values(65536)),input={x:values(64*256)};
const model="input x:f32(64,256);input w:f32(256,256);output y=matmul(x,w);";
const work=createNativeWorkCoordinator(undefined,{maxConcurrent:Math.max(2,availableParallelism())});
const measure=async fn=>{const t=performance.now(),value=await fn();return {value,ms:performance.now()-t};};
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
async function setup(){
  const pool=createNativeResourcePool({maxBytes:16*1024*1024,policy:"adaptive"}),
    memo=createNativeTensorMemo({policy:"adaptive",resources:pool,maxBytes:4*1024*1024,minGainNs:0}),
    tensor=prepareNativeTensorExecution(model,{w},{backend:"js",resources:pool});
  const first=tensor.run(input,{memo});
  for(let i=0;i<5;i++){
    const r=tensor.run(input,{memo});assert.deepEqual(r.outputs,first.outputs);
  }
  const hot=tensor.run(input,{memo});assert.ok(hot.metrics.memo.hits>0);
  const before=pool.stats(),resident=before.estimatedBytes;
  assert.ok(resident>0&&before.kinds["tensor-computation-memo"].estimatedUtilityNs>0);
  return {pool,memo,tensor,expected:hot.outputs,resident};
}
// Size the fold using the measured copy/metadata estimate from the
// actual worker path. Leave enough accounting capacity to run it, but
// not enough to retain both that workspace and the hot tensor memo.
const fixture=await setup();
let n=Math.max(513,Math.floor(fixture.resident/100)),args,probe;
try{
  for(let i=0;i<6;i++){
    args={x:Array.from({length:n},(_,j)=>BigInt(j%17-8))};
    probe=await runNativeAffineFold(program,"f",args,{workers,resources:false,work});
    assert.equal(probe.execution.strategy,"ordered-affine-workers");
    const bytes=probe.execution.workspace.bytes;
    fixture.pool.setBudget(Math.max(fixture.resident,bytes));
    if(fixture.pool.quoteWorkspace(bytes).evictedUtilityNs>0)break;
    n=Math.ceil(n*1.3);
  }
}finally{fixture.memo.close();}
const expected=runNativeProgram(program,"f",args),workspace=probe.execution.workspace.bytes;
assert.equal(probe.result,expected);
const results=[];
for(let round=0;round<rounds;round++)for(let k=0;k<2;k++){
  const policy=(round+k)%2?"utility":"eager",state=await setup(),{pool,memo,tensor}=state;
  try{
    const budget=Math.max(state.resident,workspace);
    pool.setBudget(budget);
    const quote=pool.quoteWorkspace(workspace);
    assert.ok(quote.feasible&&quote.evictedUtilityNs>0,"expected competition with a measured memo");
    const before=pool.stats(),start=performance.now();
    let run;
    if(policy==="eager"){
      const lease=pool.reserveWorkspace("eager-parallel-workspace",workspace);
      assert.equal(lease.status,"reserved");
      try{run=await runNativeAffineFold(program,"f",args,{workers,resources:false,work});}
      finally{lease.release();}
    }else run=await runNativeAffineFold(program,"f",args,{workers,resources:pool,work});
    const foldMs=performance.now()-start;
    assert.equal(run.result,expected);
    const after=pool.stats();
    const next=await measure(()=>tensor.run(input,{memo}));
    assert.deepEqual(next.value.outputs,state.expected);
    assert.equal(pool.stats().pinnedBytes,0);assert.equal(work.stats().activePermits,0);
    results.push({policy,foldMs,followupMs:next.ms,totalMs:foldMs+next.ms,budget,
      strategy:run.execution.strategy,workers:run.execution.workers,
      displacedBytes:before.estimatedBytes-after.estimatedBytes,
      quotedUtilityNs:quote.evictedUtilityNs,cacheHits:next.value.metrics.memo.hits,
      productsEliminated:next.value.metrics.memo.scalarProductsEliminated});
  }finally{memo.close();}
}
const summaries={};
for(const policy of ["eager","utility"]){
  const runs=results.filter(r=>r.policy===policy);
  summaries[policy]={foldMedianMs:median(runs.map(r=>r.foldMs)),followupMedianMs:median(runs.map(r=>r.followupMs)),
    totalMedianMs:median(runs.map(r=>r.totalMs)),displacedBytes:median(runs.map(r=>r.displacedBytes)),
    cacheHits:runs.reduce((n,r)=>n+r.cacheHits,0),productsEliminated:runs.reduce((n,r)=>n+r.productsEliminated,0),
    strategies:[...new Set(runs.map(r=>r.strategy))],budget:runs[0].budget,quotedUtilityNs:median(runs.map(r=>r.quotedUtilityNs))};
}
console.log(JSON.stringify({rounds,inputLength:args.x.length,workspace,summary:summaries,results,
  scope:"Two exact workloads within the same process-local disposable accounting allowance. Utility policy retains measured tensor computations and may avoid worker startup; eager policy forces the worker copy reservation. Tensor outputs compared exactly on the same backend, fold results compared to independent integer interpretation. Budget accounts selected numerical payloads and caches, not full RSS or the V8 isolate heap."},null,2));
