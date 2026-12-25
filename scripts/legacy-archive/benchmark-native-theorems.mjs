import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {performance} from "node:perf_hooks";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {compileNative} from "../src/native-language.mjs";
const width=Number(process.argv[2]??48),variants=Number(process.argv[3]??24),rounds=Number(process.argv[4]??5);
if([width,variants,rounds].some(n=>!Number.isSafeInteger(n)||n<1)||width<16||width>96)
  throw new Error("Expected 16 <= width <= 96 and positive variants and rounds");
const names=Array.from({length:width},(_,i)=>"x"+i),params=names.map(n=>n+":int").join(",");
const terms=names.slice(1).map((n,i)=>names[i]+"<="+n);
const fn=(name,pre,limit)=>"fn "+name+"("+params+")->int requires "+pre+" && "+names.at(-1)+"<=10 ensures result<="+limit+"=x0;";
const seed=compileNative(fn("seed",terms.join(" && "),10));
const program=compileNative(Array.from({length:variants},(_,i)=>fn("variant"+i,terms.join(" && "),11+i)).join("\n"));
const extended=compileNative(Array.from({length:variants},(_,i)=>fn("extended"+i,"x"+Math.floor(width/2)+">=-100 && "+terms.slice().reverse().join(" && "),11+i)).join("\n"));
function size(dir){return readdirSync(dir).reduce((n,f)=>n+statSync(path.join(dir,f)).size,0);}
async function run(theoremTransfer,program){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-theorems-bench-"));
  let v;
  try{
    v=await createNativeVerifier({solver:"native",proofSpace:dir,theoremAbstraction:false,theoremTransfer,coordination:{nativeGroups:false}});
    const initial=await v.checkProgram(seed);assert.equal(initial.status,"proven");
    const t=performance.now(),cpu=process.cpuUsage();
    const result=await v.checkProgram(program),wallMs=performance.now()-t,used=process.cpuUsage(cpu);
    assert.equal(result.status,"proven");assert.equal(result.checked,variants);
    const diff=k=>result.knowledge[k]-initial.knowledge[k];
    return {wallMs,cpuMs:(used.user+used.system)/1000,sourceChecks:result.checked,
      searches:diff("searches"),theoremChecks:diff("theoremChecks"),shapeHits:diff("theoremShapeHits"),
      coreHits:diff("theoremCoreHits"),planHits:diff("theoremPlanHits"),exactHits:diff("hits"),formulaWrites:diff("writes"),
      referenceWrites:diff("theoremWrites"),storedBytes:size(dir)};
  }finally{await v?.close();rmSync(dir,{recursive:true,force:true});}
}
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const summarize=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,median(rows.map(r=>r[k]))]));
const output=[];
for(const [scenario,p] of [["weaker-conclusion",program],["added-and-reordered-premises",extended]]){
  const before=[],after=[];
  for(let i=0;i<rounds;i++){
    const a=await run(!!(i%2),p),b=await run(!(i%2),p);
    before.push(i%2?b:a);after.push(i%2?a:b);
  }
  const baseline=summarize(before),transfer=summarize(after);
  output.push({scenario,baseline,transfer,wallSpeedup:baseline.wallMs/transfer.wallMs,cpuSpeedup:baseline.cpuMs/transfer.cpuMs});
}
console.log(JSON.stringify({width,variants,rounds,output,
  scope:"Both policies use exact formula knowledge and the same seed theorem. The transfer policy replays a derivation on genuinely different inequalities; the other policy solves them. All source contracts checked and proven. Compilation, seed and cleanup excluded; cache writes included. Median of alternating runs. Stored bytes include exact source contracts, formula evidence and small theorem references."},null,2));
