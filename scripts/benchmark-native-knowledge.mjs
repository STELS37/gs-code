import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {performance} from "node:perf_hooks";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {compileNative} from "../src/native-language.mjs";
const width=Number(process.argv[2]??48),variants=Number(process.argv[3]??24),rounds=Number(process.argv[4]??5);
if([width,variants,rounds].some(x=>!Number.isSafeInteger(x)||x<1)||width<3||variants>=width||width>96)
  throw new Error("Expected 3 <= width <= 96, 1 <= variants < width, positive rounds");
const names=Array.from({length:width},(_,i)=>"x"+i),params=names.map(n=>n+":int").join(",");
const translate=process.argv.includes("--translate");
const pre=names.slice(1).map((n,i)=>names[i]+"<="+n).join(" && ")+" && "+names.at(-1)+"<=";
const fn=(name,body,limit=10)=>"fn "+name+"("+params+")->int requires "+pre+limit+" ensures result<="+limit+"="+body+";";
const seed=compileNative(fn("seed","x0"));
const program=compileNative(Array.from({length:variants},(_,i)=>translate?fn("variant"+i,"x0",11+i*101):
  fn("variant"+i,"x0+x"+(i+1)+"-x"+(i+1))).join("\n"));
async function run(knowledge){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-knowledge-bench-"));
  let verifier;
  try{
    verifier=await createNativeVerifier({solver:"native",proofSpace:dir,knowledge,coordination:{nativeGroups:false}});
    const initial=await verifier.checkProgram(seed);assert.equal(initial.status,"proven");
    const cpu=process.cpuUsage(),t=performance.now();
    const r=await verifier.checkProgram(program),wallMs=performance.now()-t,used=process.cpuUsage(cpu);
    assert.equal(r.status,"proven");assert.equal(r.checked,variants);assert.equal(r.persistent.hits,0);
    assert.equal(new Set(r.functions.map(f=>f.proofHash)).size,variants);
    const files=readdirSync(dir),bytes=files.reduce((n,f)=>n+statSync(path.join(dir,f)).size,0);
    return {wallMs,cpuMs:(used.user+used.system)/1000,contracts:r.checked,
      formulaSearches:knowledge?r.knowledge.searches-initial.knowledge.searches:2*variants,
      verifiedRefutationHits:knowledge?r.knowledge.refutationHits-initial.knowledge.refutationHits:0,
      verifiedWitnessHits:knowledge?r.knowledge.witnessHits-initial.knowledge.witnessHits:0,
      independentChecks:knowledge?r.knowledge.checks-initial.knowledge.checks:0,
      storedBytes:bytes,files:files.length};
  }finally{await verifier?.close();rmSync(dir,{recursive:true,force:true});}
}
const before=[],after=[];
for(let i=0;i<rounds;i++){
  const a=await run(!!(i%2)),b=await run(!(i%2));
  before.push(i%2?b:a);after.push(i%2?a:b);
}
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const summarize=rows=>Object.fromEntries(Object.keys(rows[0]).map(key=>[key,median(rows.map(r=>r[key]))]));
const baseline=summarize(before),knowledge=summarize(after);
console.log(JSON.stringify({width,variants,rounds,translate,baseline,knowledge,
  cpuSpeedup:baseline.cpuMs/knowledge.cpuMs,wallSpeedup:baseline.wallMs/knowledge.wallMs,
  scope:"Both modes use the same private authenticated store, seeded with one different source contract. The measured program contains distinct source obligations which lower to the same ordered violation formula up to integer translation. Baseline checks both domain feasibility and violation for each contract; knowledge mode independently checks the existing refutation and feasibility witness, then reuses the exact verified formulas within the pass. All contracts proven. Compilation, warmup and cleanup excluded; proof and cache work included. Median of alternating runs."},null,2));
