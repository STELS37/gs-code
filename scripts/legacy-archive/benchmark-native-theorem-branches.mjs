import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,statSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {performance} from "node:perf_hooks";
import {createNativeVerifier,verifyNativeCertificate} from "../src/native-proof.mjs";
import {compileNative} from "../src/native-language.mjs";

const paths=Number(process.argv[2]??4),length=Number(process.argv[3]??10),variants=Number(process.argv[4]??6),rounds=Number(process.argv[5]??5);
if([paths,length,variants,rounds].some(v=>!Number.isSafeInteger(v)||v<1)||paths<2||paths>6||paths*length+1>80)
  throw new Error("Expected 2..6 paths, at most 80 parameters, positive variants and rounds");
const parameters=Array.from({length:paths*length+1},(_,i)=>"x"+i+":int").join(",");
const weighted=process.argv.includes("--weighted"),coefficient=weighted?2n:1n;
function chain(group,bound){
  const names=["x0",...Array.from({length},(_,i)=>"x"+(1+group*length+i))];
  return names.slice(1).map((n,i)=>(weighted?"2*":"")+names[i]+"<="+n).join(" && ")+" && "+names.at(-1)+"<="+coefficient**BigInt(length)*BigInt(bound);
}
function fn(name,pre,limit){
  return "fn "+name+"("+parameters+")->int requires "+pre+" ensures result<="+limit+"=x0;";
}
const clauses=Array.from({length:paths},(_,i)=>chain(i,10));
const seed=compileNative(clauses.map((pre,i)=>fn("seed"+i,pre,10)).join("\n"));
const program=compileNative(Array.from({length:variants},(_,i)=>{
  // Distinct bound and an additional premise in a rotating branch keep
  // the obligations different; the underlying contradiction paths recur.
  const pre=clauses.map((c,j)=>j===i%paths?"("+c+" && x"+(1+j*length)+">="+(-100-i)+")":"("+c+")").join(" || ");
  return fn("variant"+i,"("+pre+")",11+i);
}).join("\n"));
async function run(theoremTransfer){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-theorem-branches-"));
  let before,v;
  try{
    before=await createNativeVerifier({solver:"native",proofSpace:dir,theoremAbstraction:false,coordination:{nativeGroups:false},theoremTransfer:true});
    const initial=await before.checkProgram(seed);
    assert.equal(initial.status,"proven");
    await before.close();
    v=await createNativeVerifier({solver:"native",proofSpace:dir,theoremAbstraction:false,coordination:{nativeGroups:false},theoremTransfer});
    const cpu=process.cpuUsage(),t=performance.now();
    const result=await v.checkProgram(program),wallMs=performance.now()-t,used=process.cpuUsage(cpu);
    assert.equal(result.status,"proven",JSON.stringify(result.functions.filter(f=>f.status!=="proven")));assert.equal(result.checked,variants);
    for(const f of program.functions){
      const cert=await v.certificate(program,f.name);
      assert.equal(cert.status,"available");
      assert.equal(verifyNativeCertificate(program,f.name,cert.certificate).status,"verified");
    }
    return {wallMs,cpuMs:(used.user+used.system)/1000,checks:result.checked,searches:result.knowledge.searches,
      assembled:result.knowledge.theoremAssemblyHits,partial:result.knowledge.theoremPartialHits,
      branchReuses:result.knowledge.branchReuses,branchSearches:result.knowledge.branchSearches,branchChecks:result.knowledge.branchChecks,
      planHits:result.knowledge.theoremPlanHits,storedBytes:readdirSync(dir).reduce((n,f)=>n+statSync(path.join(dir,f)).size,0)};
  }finally{await before?.close();await v?.close();rmSync(dir,{recursive:true,force:true});}
}
const before=[],after=[];
for(let i=0;i<rounds;i++){
  const a=await run(!!(i%2)),b=await run(!(i%2));
  before.push(i%2?b:a);after.push(i%2?a:b);
}
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const summarize=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,median(rows.map(r=>r[k]))]));
const baseline=summarize(before),transfer=summarize(after);
console.log(JSON.stringify({paths,length,variants,rounds,weighted,baseline,transfer,
  cpuSpeedup:baseline.cpuMs/transfer.cpuMs,wallSpeedup:baseline.wallMs/transfer.wallMs,
  scope:"Both modes start with identical independently established single-path theorems in a bounded private memo. Every target has multiple alternative premise paths. Compare exact formula reuse alone with theorem transfer and branch assembly. All resulting portable certificates checked after the measured interval; timing excludes initial proof seeding, compilation, independent final certificate checks, and cleanup."},null,2));
