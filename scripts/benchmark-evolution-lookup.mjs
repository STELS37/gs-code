// Reproducible synthetic catalog benchmark: actual native compiler identities,
// durable journal, cold semantic index, repeated lookup, incremental append.
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {performance} from "node:perf_hooks";
import {openEvolutionStore} from "../src/evolution.mjs";

const [families=64,variants=4,queries=200]=process.argv.slice(2).map(Number);
if(![families,variants,queries].every(n=>Number.isSafeInteger(n)&&n>0))
  throw new Error("Expected positive integer family, variant and query counts");
const dir=mkdtempSync(path.join(tmpdir(),"gs-evolution-lookup-"));
const baseline=(k,name)=>"fn "+name+"(x:int)->int=x*x+"+(2*k)+"*x+"+(k*k)+";";
const factored=(k,name)=>"fn "+name+"(y:int)->int=(y+"+k+")*(y+"+k+");";
const percentile=(samples,p)=>[...samples].sort((a,b)=>a-b)[Math.min(samples.length-1,Math.ceil(samples.length*p)-1)];
try{
  const writer=openEvolutionStore(dir);
  const proposal=writer.propose({area:"compiler",problem:"Equivalent polynomial representations",
    hypothesis:"Canonical computation families locate related native tasks"}).record.id;
  const expected=new Map();
  for(let k=1;k<=families;k++){
    const ids=[];
    for(let i=0;i<variants;i++){
      const name="f"+k+"_"+i;
      ids.push(writer.experiment({proposal,baseline:baseline(k,name),candidate:factored(k,name)}).record.id);
    }
    expected.set(k,ids.sort());
  }
  const openStart=performance.now(),reader=openEvolutionStore(dir),openMs=performance.now()-openStart;
  function lookup(k){
    const start=performance.now();
    const result=reader.related({baseline:factored(k,"query"),limit:variants+1});
    const elapsed=performance.now()-start;
    assert.deepEqual(result.items.map(r=>r.experiment).sort(),expected.get(k));
    assert.equal(result.total,expected.get(k).length);
    assert.ok(result.items.every(r=>r.relation==="computation-family"));
    return elapsed;
  }
  const coldMs=lookup(1),samples=[];
  for(let i=0;i<queries;i++)samples.push(lookup(i%families+1));
  expected.get(1).push(writer.experiment({proposal,baseline:baseline(1,"new_entry"),candidate:factored(1,"new_entry")}).record.id);
  expected.get(1).sort();
  const incrementalMs=lookup(1);
  console.log(JSON.stringify({families,variants,experiments:families*variants,queries,
    openMs,coldIndexAndQueryMs:coldMs,warmMedianMs:percentile(samples,.5),warmP95Ms:percentile(samples,.95),
    incrementalAppendAndQueryMs:incrementalMs,correctLookups:queries+2,
    scope:"Synthetic polynomial families with renamed functions; includes local query compilation, journal refresh and result construction. Open is lazy. Excludes population, verification, AI inference and networking."},null,2));
}finally{rmSync(dir,{recursive:true,force:true});}
