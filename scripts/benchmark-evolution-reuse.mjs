// Compare the actual native repair engine, not a synthetic lookup loop.
// Every measured repair starts from a fresh verifier without a proof space.
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {performance} from "node:perf_hooks";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph} from "../src/native-program-codec.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {openEvolutionStore,writeEvolutionCatalog} from "../src/evolution.mjs";

const names=["f","g","h"],increments=[3,5,7],goals=names.map((n,i)=>n+" = before.result+"+increments[i]);
const baseline=names.map(n=>"fn "+n+"(x:int)->int ensures result >= x = x+0;").join("\n");
const expected=names.map((n,i)=>"fn "+n+"(x:int)->int ensures result >= x = x+"+increments[i]+";").join("\n");
const graph=s=>compileNative(s,{schema:nativeGraphSchema}),program=graph(baseline),candidate=graph(expected);
const n=Number(process.argv[2]??60);
if(!Number.isSafeInteger(n)||n<1)throw new Error("Expected positive repeat count");
const root=mkdtempSync(path.join(tmpdir(),"gs-reuse-bench-"));
const median=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
try{
  const author=openEvolutionStore(path.join(root,"author")),peer=openEvolutionStore(path.join(root,"peer"));
  const contribution=await author.contribute({proposal:{area:"agent",problem:"Joint repair reuse",hypothesis:"Transfer three established body edits"},
    baseline:exportNativeProgramGraph(program),candidate:exportNativeProgramGraph(candidate),goals});
  assert.equal(contribution.status,"positive");
  const catalog=path.join(root,"catalog");
  writeEvolutionCatalog(catalog,author.exportBundle(contribution.proposal));
  const receipt=await peer.sync({peer:catalog});assert.equal(receipt.divergentReceipts,0);
  const phases={cold:[],reuse:[]};
  for(let i=0;i<n;i++){
    // Alternate order to avoid measuring only one warm process state.
    for(const mode of i%2?["reuse","cold"]:["cold","reuse"]){
      const session=await createNativeEditSession({program,research:peer,solver:"native",proofSpace:false});
      try{
        const start=performance.now(),r=await session.repair({expectedRevision:0,goals,maxSites:3,maxTopologySteps:200,
          reuseResearch:mode==="reuse",limit:0});
        const elapsedMs=performance.now()-start;
        assert.equal(r.status,"solution");
        assert.equal(r.preview.semanticHash,candidate.semanticHash);
        assert.equal(r.preview.taskGoals.status,"proven");
        assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
        if(mode==="reuse")assert.equal(r.knowledgeReuse.selected.experiment,contribution.experiment);
        phases[mode].push({elapsedMs,candidates:r.candidatesTried,topologySteps:r.joint?.topologySteps??0,
          verified:r.verified,nativeChecked:r.nativeChecked,externalChecked:r.externalChecked});
      }finally{await session.close();}
    }
  }
  const result=Object.fromEntries(Object.entries(phases).map(([mode,rows])=>[mode,
    Object.fromEntries(Object.keys(rows[0]).map(key=>[key,median(rows.map(r=>r[key]))]))]));
  console.log(JSON.stringify({schema:"gs-code/evolution-reuse-benchmark-v1",runsPerMode:n,experiment:contribution.experiment,
    baseline:program.semanticHash,expected:candidate.semanticHash,median:result,
    elapsedSpeedup:result.cold.elapsedMs/result.reuse.elapsedMs,
    scope:"Actual graph-native three-function repair on the same typed task, imported evidence, fresh native-only verifiers, no persistent proof cache. Timings include repair calls but not session creation or initial research import. Results are fixture-specific, not an overall language speed claim."},null,2));
}finally{rmSync(root,{recursive:true,force:true});}
