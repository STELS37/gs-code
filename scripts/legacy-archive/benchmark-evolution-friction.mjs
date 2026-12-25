// Measure repeated actual bounded repair with and without local research capture.
// First observation persists; subsequent identical tasks must not grow the journal.
import assert from "node:assert/strict";
import {mkdtempSync,readdirSync,statSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {performance} from "node:perf_hooks";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {openEvolutionStore} from "../src/evolution.mjs";

const repetitions=Number(process.argv[2]??200);
if(!Number.isSafeInteger(repetitions)||repetitions<1)throw new Error("Expected positive repetition count");
const directory=mkdtempSync(path.join(tmpdir(),"gs-research-benchmark-"));
const source=["f","g","h"].map(n=>"fn "+n+"(x:int) -> int ensures result >= x = x+0;").join("\n");
const goals=["f = before.result+3","g = before.result+5","h = before.result+7"];
const request={expectedRevision:0,goals,maxSites:3,maxTopologySteps:1,limit:0};
const percentile=(xs,p)=>[...xs].sort((a,b)=>a-b)[Math.min(xs.length-1,Math.ceil(xs.length*p)-1)];
const commitBytes=()=>readdirSync(path.join(directory,"commits")).filter(n=>n.endsWith(".json"))
  .reduce((n,file)=>n+statSync(path.join(directory,"commits",file)).size,0);
let baseline,observed;
try{
  const store=openEvolutionStore(directory);
  baseline=await createNativeEditSession({source,proofSpace:false});
  observed=await createNativeEditSession({source,proofSpace:false,research:store});
  async function once(session){
    const start=performance.now(),result=await session.repair(request),ms=performance.now()-start;
    assert.equal(result.status,"search-exhausted");
    assert.equal(result.joint.exhausted,true);
    return {result,ms};
  }
  const initialBytes=commitBytes(),a=await once(baseline),b=await once(observed),firstBytes=commitBytes();
  assert.deepEqual(b.result,a.result);
  // Alternate order to reduce systematic warm-up effects. These are wall
  // clock samples, not statistical confidence or whole-system benchmarks.
  const plain=[],capture=[];
  for(let i=0;i<repetitions;i++){
    if(i%2===0){plain.push((await once(baseline)).ms);capture.push((await once(observed)).ms);}
    else{capture.push((await once(observed)).ms);plain.push((await once(baseline)).ms);}
  }
  const afterBytes=commitBytes(),report=await observed.research();
  assert.equal(report.signals,1);
  assert.equal(report.distinctCases,1);
  assert.equal(report.capture.recorded,1);
  assert.equal(report.capture.reused,repetitions);
  assert.equal(report.capture.errors,0);
  assert.equal(afterBytes,firstBytes);
  console.log(JSON.stringify({repetitions,baselineMedianMs:percentile(plain,.5),captureMedianMs:percentile(capture,.5),
    baselineP95Ms:percentile(plain,.95),captureP95Ms:percentile(capture,.95),
    firstObservationMs:b.ms,firstBaselineMs:a.ms,firstObservationBytes:firstBytes-initialBytes,
    subsequentGrowthBytes:afterBytes-firstBytes,signals:report.signals,reused:report.capture.reused,
    scope:"One actual native joint-repair workload under a deliberately exhausted topology budget. Local wall-clock samples; no AI inference or networking."},null,2));
}finally{await observed?.close();await baseline?.close();rmSync(directory,{recursive:true,force:true});}
