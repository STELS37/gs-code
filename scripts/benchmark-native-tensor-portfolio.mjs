// Whole-batch economics: compare the same admitted request sequence,
// not separately timed kernels. Reproducible real measurements only.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {compileNativeTensor,runNativeTensor,calibrateNativeTensorLocalPlacement} from "../src/native-tensor.mjs";
import {createNativeTensorBatchPortfolio} from "../src/native-tensor-portfolio.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {openNativeExecutionKnowledge} from "../src/native-execution-knowledge.mjs";
import {createNativeWorkCoordinator} from "../src/native-work.mjs";

const rows=Number(process.argv[2]??256),width=Number(process.argv[3]??256),requests=Number(process.argv[4]??8),rounds=Number(process.argv[5]??7);
if(![rows,width,requests,rounds].every(n=>Number.isSafeInteger(n)&&n>0)||requests<4||rounds<3)throw Error("Usage: [rows] [width] [requests >= 4] [rounds >= 3]");
const model=compileNativeTensor("input x:f32("+rows+","+width+");input w:f32("+width+","+width+");input v:f32("+width+","+width+");let a=matmul(x,w);let b=relu(a);let c=matmul(b,v);output y=relu(c);"),
  values=(n,seed)=>Float32Array.from({length:n},(_,i)=>Math.fround(Math.sin(i*.17+seed)*.125)),
  makeBatch=seed=>{
    const w=values(width*width,seed+1),v=values(width*width,seed+2),
      x=[values(rows*width,seed+3),values(rows*width,seed+4)];
    return Array.from({length:requests},(_,i)=>({x:x[i%2],w,v}));
  },
  raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength),
  median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)],
  timed=fn=>{const start=performance.now(),result=fn();return {result,ms:performance.now()-start};},
  directory=mkdtempSync(join(tmpdir(),"gs-batch-portfolio-benchmark-")),
  pool=createNativeResourcePool({maxBytes:128*1024*1024}),
  work=createNativeWorkCoordinator();
try{
  const calibration=timed(()=>calibrateNativeTensorLocalPlacement(model,makeBatch(1)[0],{resources:pool,samples:5})),
    options={resources:pool,memoBytes:8*1024*1024,samples:3,validationSamples:3,localPlacement:{profile:calibration.result}},
    knowledge=openNativeExecutionKnowledge(directory),portfolio=createNativeTensorBatchPortfolio(model,{...options,knowledge}),
    baseline=createNativeTensorBatchPortfolio(model,{...options,knowledge:false}),
    started=performance.now(),trained=await portfolio.tune(makeBatch(1),makeBatch(29),{work}),
    researchMs=performance.now()-started;
  assert.equal(trained.status,"measured");assert.ok(trained.checkedValues>0);
  const reopened=createNativeTensorBatchPortfolio(model,{...options,knowledge:openNativeExecutionKnowledge(directory)}),
    modes=[["baseline",baseline],["learned",reopened]],records={baseline:[],learned:[]};
  let checkedValues=0;
  function compare(seed,record){
    const cases=makeBatch(seed),expected=cases.map(c=>runNativeTensor(model,c,{backend:"js",reuseBuffers:false,reuseRows:false,outputFormat:"f32"}));
    const order=seed%2?modes:modes.slice().reverse();
    for(const [name,plan] of order){
      const {result:r,ms}=timed(()=>plan.run(cases));
      assert.equal(r.results.length,requests);
      for(let i=0;i<requests;i++){
        assert.ok(raw(r.results[i].outputs.y.data).equals(raw(expected[i].outputs.y.data)),name+" "+seed+" "+i);
        checkedValues+=r.results[i].outputs.y.data.length;
      }
      assert.equal(pool.stats().estimatedBytes,0);
      if(record)records[name].push({wallMs:ms,receipt:r.measurement,metrics:r.metrics,selected:r.selected,selection:r.selection});
    }
  }
  compare(77,false);compare(78,false);
  for(let i=0;i<rounds;i++)compare(i+100,true);
  const summary=Object.fromEntries(Object.entries(records).map(([name,r])=>[name,{
    medianCompleteMs:median(r.map(x=>x.wallMs)),medianExecutionMs:median(r.map(x=>x.receipt.wallNs/1e6)),
    medianCpuMs:median(r.map(x=>x.receipt.cpuNs/1e6)),routes:[...new Set(r.map(x=>x.selected))],
    workspaceBytes:r[0].metrics.workspaceBytes,admittedInputBytes:r[0].metrics.admittedInputBytes,
    inputSnapshotBytesAvoided:r[0].metrics.inputSnapshotBytesAvoided,scalarProductsEliminated:r[0].metrics.scalarProductsEliminated,
    kernelCalls:r[0].metrics.kernelCalls,memoHits:r[0].metrics.memoHits,matmulScalarProducts:r[0].metrics.matmulScalarProducts,
    requestEvaluations:r[0].metrics.requestEvaluations,requestReuses:r[0].metrics.requestReuses,
    requestScalarProductsEliminated:r[0].metrics.requestScalarProductsEliminated
  }]));
  const savings=summary.baseline.medianCompleteMs-summary.learned.medianCompleteMs;
  const replay=await reopened.tune(makeBatch(3),makeBatch(47),{work});
  assert.equal(replay.status,"reused");
  console.log(JSON.stringify({rows,width,requests,rounds,distinctActivationBindings:2,checkedValues,
    calibrationMs:calibration.ms,researchMs,trainingCheckedValues:trained.checkedValues,measurements:trained.measurements,
    trainingSelection:trained.selection.selected,trainingBreakEvenBatches:trained.breakEvenBatches,
    trials:trained.trials.map(t=>({route:t.route,status:t.status,stage:t.decision?.stage,
      baselineNs:t.decision?.baselineNs,candidate:t.decision?.candidates?.[0],validation:t.decision?.validation,reason:t.reason})),
    summary,completeSpeedup:summary.baseline.medianCompleteMs/summary.learned.medianCompleteMs,
    observedBreakEvenBatches:savings>0?Math.ceil((researchMs+calibration.ms)/savings):null,
    replay:{status:replay.status,researchMs:replay.researchMs,records:knowledge.describe().cases},
    scope:"Dense exact request batches with two distinct activation bindings repeated, common weights, disjoint tuning/validation/held-out values. Whole API includes admission, journal lookup, preparation, execution and output copies. CPU and WASM only. Both the learned route and prepared-auto first quotient exactly equal full requests; tuning only measures additional benefit under the same batch lifecycle; not a comparison with a permanently resident externally managed model."},null,2));
}finally{rmSync(directory,{recursive:true,force:true});}
