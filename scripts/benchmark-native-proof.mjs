// Compare identical proof obligations with and without retained semantic evidence.
// Synthetic independent functions; not an end-to-end agent or runtime benchmark.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeVerifier} from "../src/native-proof.mjs";

const count=Number(process.argv[2]??30),rounds=Number(process.argv[3]??3);
if(!Number.isSafeInteger(count)||count<2||!Number.isSafeInteger(rounds)||rounds<1)
  throw new Error("Usage: node scripts/benchmark-native-proof.mjs [functions>=2] [rounds>=1]");
const program=edit=>Array.from({length:count},(_,i)=>
  `fn f${i}(x:int) -> int requires x >= 0 ensures result == x + ${i+1} ensures result > x = x ${i===edit?"-":"+"} ${i+1};`).join("\n");
const measure=async fn=>{const t=performance.now(),value=await fn();return {ms:performance.now()-t,value};};
const median=xs=>{const s=[...xs].sort((a,b)=>a-b),i=Math.floor(s.length/2);return s.length%2?s[i]:(s[i-1]+s[i])/2;};
const parity=(a,b)=>assert.deepEqual(a.functions.map(({name,semanticHash,status})=>({name,semanticHash,status})),
  b.functions.map(({name,semanticHash,status})=>({name,semanticHash,status})));
const rounded=n=>Number(n.toFixed(3));
const rows=[];
for(let round=0;round<rounds;round++){
  const base=program(-1),edited=program(round%count);
  const startup=await measure(()=>createNativeVerifier());
  const session=startup.value;
  let first,unchanged,changed;
  try{
    first=await measure(()=>session.check(base));
    unchanged=await measure(()=>session.check(base));
    changed=await measure(()=>session.check(edited));
    assert.equal(first.value.status,"proven");
    assert.equal(first.value.checked,count);
    assert.equal(unchanged.value.checked,0);
    assert.equal(unchanged.value.reused,count);
    parity(first.value,unchanged.value);
    assert.equal(changed.value.status,"failed");
    assert.equal(changed.value.checked,1);
    assert.equal(changed.value.reused,count-1);
    assert.equal(changed.value.functions.filter(f=>f.status==="failed").length,1);
  }finally{await session.close();}
  const coldStartup=await measure(()=>createNativeVerifier());
  const cold=coldStartup.value;
  let fresh;
  try{
    fresh=await measure(()=>cold.check(edited));
    assert.equal(fresh.value.checked,count);
    parity(changed.value,fresh.value);
  }finally{await cold.close();}
  rows.push({startupMs:startup.ms,coldStartupMs:coldStartup.ms,firstMs:first.ms,
    unchangedMs:unchanged.ms,changedMs:changed.ms,freshChangedMs:fresh.ms});
}
const summary=Object.fromEntries(Object.keys(rows[0]).map(k=>[k,rounded(median(rows.map(r=>r[k])))]));
console.log(JSON.stringify({schema:"gs-code/native-proof-benchmark-v1",functions:count,rounds,
  medianMs:summary,
  speedup:{unchanged:rounded(median(rows.map(r=>r.firstMs/r.unchangedMs))),
    singleChanged:rounded(median(rows.map(r=>r.freshChangedMs/r.changedMs)))},
  proofWork:{first:count,unchanged:0,changed:1,freshChanged:count},
  parity:"All function fingerprints and proof statuses match fresh verification; every seeded defect is detected.",
  scope:"Synthetic independent integer functions; check times include parsing, proof, and any lazy solver initialization; exclude verifier creation; not a comparison against other languages or agent workflows."
},null,2));

const aliases=prefix=>Array.from({length:100},(_,i)=>{
  const x="x"+i;
  return "fn "+prefix+i+"("+x+":int) -> int requires "+x+
    " >= 0 ensures result > "+x+" = "+x+" + 1;";
}).join("\n");
const aliasSession=await createNativeVerifier();
try {
  const first=await measure(()=>aliasSession.check(aliases("original")));
  const renamed=await measure(()=>aliasSession.check(aliases("renamed")));
  assert.equal(first.value.status,"proven");
  assert.equal(first.value.checked,1);
  assert.equal(first.value.reused,99);
  assert.equal(renamed.value.checked,0);
  assert.equal(renamed.value.reused,100);
  assert.equal(renamed.value.status,"proven");
  assert.equal(new Set(first.value.functions.map(f=>f.proofHash)).size,1);
  assert.equal(new Set(renamed.value.functions.map(f=>f.proofHash)).size,1);
  assert.equal(first.value.functions[0].proofHash,renamed.value.functions[0].proofHash);
  console.log(JSON.stringify({schema:"gs-code/native-obligation-reuse-benchmark-v1",
    functions:100,first:{checked:1,reused:99,ms:rounded(first.ms)},
    renamed:{checked:0,reused:100,ms:rounded(renamed.ms)},
    scope:"Synthetic identical obligations under different names; includes parsing and checking, excludes initialization."},null,2));
} finally {await aliasSession.close();}
