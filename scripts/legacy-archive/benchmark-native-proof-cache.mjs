// End-to-end cold process latency, including CLI startup and cache fingerprinting.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,rmSync,writeFileSync,statSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {performance} from "node:perf_hooks";
const count=Number(process.argv[2]??100),rounds=Number(process.argv[3]??3);
if(!Number.isSafeInteger(count)||count<2||!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected count >= 2 and rounds >= 1");
const dir=mkdtempSync(path.join(tmpdir(),"gs-proof-restart-bench-"));
const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
const source=(changed=false)=>Array.from({length:count},(_,i)=>{
  const n=i===0&&changed?count+1:i+1;
  return "fn f"+i+"(x:int) -> int requires x >= 0 ensures result == x + "+n+" ensures result > x = x + "+n+";";
}).join("\n");
const base=path.join(dir,"base.gs"),edit=path.join(dir,"edited.gs"),cache=path.join(dir,"proof");
writeFileSync(base,source());writeFileSync(edit,source(true));
const run=(file,dir)=>{
  const t=performance.now(),report=JSON.parse(execFileSync(process.execPath,[cli,"native-check",file,...(dir?["--proof-cache",dir]:[])],{encoding:"utf8",maxBuffer:16*1024*1024,stdio:["ignore","pipe","pipe"]}));
  return {ms:performance.now()-t,report};
};
const evidence=r=>r.functions.map(({name,semanticHash,proofHash,status})=>({name,semanticHash,proofHash,status}));
const median=xs=>{const s=xs.slice().sort((a,b)=>a-b),i=Math.floor(s.length/2);return s.length%2?s[i]:(s[i-1]+s[i])/2;};
try{
  const initial=run(base,cache),rows=[];
  assert.equal(initial.report.checked,count);assert.equal(initial.report.status,"proven");
  for(let i=0;i<rounds;i++){
    let fresh,warm;
    if(i%2===0){fresh=run(base);warm=run(base,cache);}else{warm=run(base,cache);fresh=run(base);}
    assert.equal(fresh.report.checked,count);
    assert.equal(warm.report.checked,0);
    assert.equal(warm.report.solverInitialized,false);
    assert.equal(warm.report.persistent.hits,count);
    assert.deepEqual(evidence(fresh.report),evidence(warm.report));
    rows.push({freshMs:fresh.ms,warmMs:warm.ms});
  }
  const changed=run(edit,cache),coldChanged=run(edit);
  assert.equal(changed.report.checked,1);
  assert.equal(changed.report.persistent.hits,count-1);
  assert.deepEqual(evidence(changed.report),evidence(coldChanged.report));
  console.log(JSON.stringify({functions:count,rounds,
    medianMs:{fresh:median(rows.map(x=>x.freshMs)),persistent:median(rows.map(x=>x.warmMs))},
    medianSpeedup:median(rows.map(x=>x.freshMs/x.warmMs)),
    initialCacheFillMs:initial.ms,changedMs:changed.ms,freshChangedMs:coldChanged.ms,
    proofWork:{fresh:count,persistent:0,changed:1},
    storageBytes:readdirSync(cache).filter(n=>n.endsWith(".pack")||n==="key").reduce((sum,n)=>sum+statSync(path.join(cache,n)).size,0),
    parity:"All fingerprints and proof statuses match fresh verification.",
    scope:"Synthetic independent pure integer functions; separate CLI process for each observation; includes startup, parsing and solver/cache initialization; not a real-agent or cross-language benchmark."
  },null,2));
}finally{rmSync(dir,{recursive:true,force:true});}
