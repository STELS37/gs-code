import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {performance} from "node:perf_hooks";
import {createNativeVerifier,verifyNativeCertificate} from "../src/native-proof.mjs";
import {compileNative} from "../src/native-language.mjs";

const length=Number(process.argv[2]??8),variants=Number(process.argv[3]??16),rounds=Number(process.argv[4]??7);
const equivalent=process.argv.includes("--equivalent");
const weighted=(process.argv.includes("--weighted")||!equivalent)&&!process.argv.includes("--unit"),canonical=equivalent||process.argv.includes("--canonical");
if([length,variants,rounds].some(n=>!Number.isSafeInteger(n)||n<1)||length<6||length>20)
  throw new Error("Expected path length 6..20 and positive variants and rounds");
function source(name,width,ids,bound,post,extra=false){
  const parameters=Array.from({length:width},(_,i)=>"x"+i+":int").join(",");
  const xs=ids.map(i=>"x"+i),factor=weighted?2n:1n;
  const clauses=xs.slice(1).map((x,i)=>(weighted?"2*":"")+xs[i]+"<="+x);
  clauses.push(xs.at(-1)+"<="+(factor**BigInt(xs.length-1)*BigInt(bound)));
  if(extra){
    const unused=Array.from({length:width},(_,i)=>i).find(i=>!ids.includes(i));
    clauses.unshift("x"+unused+">=-"+(100+bound));
  }
  return "fn "+name+"("+parameters+")->int requires "+clauses.join(" && ")+" ensures result<="+post+"="+xs[0]+";";
}
const seed=compileNative(source("seed",length+10,Array.from({length:length+1},(_,i)=>i),10,11));
let state=712345;
const next=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%n;};
const program=compileNative(Array.from({length:variants},(_,i)=>{
  const width=length+14+i%5,indices=Array.from({length:width},(_,j)=>j);
  for(let j=indices.length-1;j>0;j--){const k=next(j+1);[indices[j],indices[k]]=[indices[k],indices[j]];}
  return source("variant"+i,width,indices.slice(0,length+1),17+i,18+i,!equivalent);
}).join("\n"));
async function run(enabled){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-theorem-pattern-"));
  let initial,v;
  try{
    initial=await createNativeVerifier({solver:"native",proofSpace:dir,coordination:{nativeGroups:false},theoremAbstraction:true,theoremCanonical:canonical});
    assert.equal((await initial.checkProgram(seed)).status,"proven");
    await initial.close();
    v=await createNativeVerifier({solver:"native",proofSpace:dir,coordination:{nativeGroups:false},theoremAbstraction:canonical||enabled,theoremCanonical:canonical&&enabled});
    const cpu=process.cpuUsage(),t=performance.now(),r=await v.checkProgram(program);
    const wallMs=performance.now()-t,used=process.cpuUsage(cpu);
    assert.equal(r.status,"proven",JSON.stringify(r.functions.filter(f=>f.status!=="proven")));
    for(const f of program.functions){
      const c=await v.certificate(program,f.name);
      assert.equal(c.status,"available");
      assert.equal(verifyNativeCertificate(program,f.name,c.certificate).status,"verified");
    }
    return {wallMs,cpuMs:(used.user+used.system)/1000,sourceChecks:r.checked,formulaSearches:r.knowledge.searches,
      abstractHits:r.knowledge.theoremAbstractHits,abstractBranchReuses:r.knowledge.abstractBranchReuses,
      canonicalHits:r.knowledge.theoremCanonicalHits,canonicalBranchReuses:r.knowledge.canonicalBranchReuses,canonicalFormulaHits:r.knowledge.canonicalFormulaHits,canonicalFormulaChecks:r.knowledge.canonicalFormulaChecks,branchChecks:r.knowledge.branchChecks,storedBytes:readdirSync(dir).reduce((n,f)=>n+statSync(path.join(dir,f)).size,0)};
  }finally{await initial?.close();await v?.close();rmSync(dir,{recursive:true,force:true});}
}
const before=[],after=[];
for(let i=0;i<rounds;i++){
  const a=await run(!!(i%2)),b=await run(!(i%2));before.push(i%2?b:a);after.push(i%2?a:b);
}
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const summary=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,median(rows.map(row=>row[k]))]));
const baseline=summary(before),abstraction=summary(after);
console.log(JSON.stringify({length,variants,rounds,weighted,canonical,equivalent,baseline,abstraction,
  cpuSpeedup:baseline.cpuMs/abstraction.cpuMs,wallSpeedup:baseline.wallMs/abstraction.wallMs,
  scope:(equivalent?"Canonical formula reuse versus general incidence embedding. ":canonical?"Direct canonical component placement versus general incidence embedding. ":"Positional versus structural theorem transfer. ")+"One independently proved seed chain. Each new contract changes dimension, permutes variable positions, and changes numeric bounds; non-equivalent variants also add an unrelated premise. Both policies use the same bounded seeded store and differ only in the selected transfer optimization. All portable certificates independently checked outside the timed interval. Seeding, compilation and cleanup excluded; cache work included. Median of alternating runs."},null,2));
