// Actual incremental catalog reconciliation through a loopback HTTP peer.
// Count JSON response and request-body bytes, excluding transport headers.
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {once} from "node:events";
import {performance} from "node:perf_hooks";
import {hashObject,canonical} from "../src/snapshot.mjs";
import {openEvolutionStore,recordSchema,bundleSchema,writeEvolutionCatalog,readEvolutionCatalog} from "../src/evolution.mjs";
import {createEvolutionPeerServer} from "../src/evolution-exchange.mjs";
const n=Number(process.argv[2]??1024);
if(!Number.isSafeInteger(n)||n<64)throw new Error("Benchmark requires at least 64 catalog records");
const root=mkdtempSync(path.join(tmpdir(),"gs-community-sync-")),catalog=path.join(root,"catalog");
const proposal=i=>{
  const base={schema:recordSchema,kind:"proposal",body:{area:"compiler",problem:"Canonical research case "+i,hypothesis:"Measure alternative representation "+i}};
  return {...base,id:hashObject(base)};
};
const bundle=records=>({schema:bundleSchema,records});
const payload=r=>r.descriptorBytes+r.recordBytes+r.requestBodyBytes;
let server;
try{
  const author=openEvolutionStore(path.join(root,"author"));
  const contribution=await author.contribute({proposal:{area:"proof",problem:"Reduce polynomial form",hypothesis:"Equivalent factorization"},
    baseline:"fn f(x:int)->int=x*x+2*x+1;",candidate:"fn f(x:int)->int=(x+1)*(x+1);"});
  assert.equal(contribution.status,"positive");
  const source=[...Array.from({length:n},(_,i)=>proposal(i)),...author.exportBundle(contribution.proposal).records];
  writeEvolutionCatalog(catalog,bundle(source));
  const receiver=openEvolutionStore(path.join(root,"receiver"));
  receiver.recordFriction({stage:"repair",code:"candidate-budget",caseHash:"a".repeat(64),facts:{candidates:1}});
  server=createEvolutionPeerServer(catalog);server.listen(0,"127.0.0.1");await once(server,"listening");
  const peer="http://127.0.0.1:"+server.address().port;
  async function measure(label,store=receiver){
    const start=performance.now(),r=await store.sync({peer});
    return {label,elapsedMs:Math.round((performance.now()-start)*1000)/1000,...r,jsonPayloadBytes:payload(r)};
  }
  const initial=await measure("initial");
  assert.equal(initial.recordsReceived,source.length);
  assert.equal(receiver.get(contribution.evidence).body.report.verdict,"positive");
  const stable=await measure("unchanged");
  assert.equal(stable.recordsReceived,0);assert.equal(stable.requests,1);
  const extra=proposal(n);writeEvolutionCatalog(catalog,bundle([extra]));
  const changed=await measure("one-new-record");
  assert.equal(changed.recordsReceived,1);assert.equal(changed.inserted,1);
  assert.equal(changed.sourceRecords,source.length+1);
  const reopened=await measure("unchanged-after-reopen",openEvolutionStore(path.join(root,"receiver")));
  assert.equal(reopened.recordsReceived,0);
  const fullBytes=Buffer.byteLength(JSON.stringify(canonical(readEvolutionCatalog(catalog))));
  console.log(JSON.stringify({schema:"gs-code/evolution-exchange-benchmark-v1",
    fixture:"Synthetic independent hypotheses plus one actual independently verified native experiment; real files, journals and loopback HTTP.",
    records:source.length+1,fullBundleBytes:fullBytes,
    oneRecordSavingsPct:100*(1-changed.jsonPayloadBytes/fullBytes),
    unchangedSavingsPct:100*(1-stable.jsonPayloadBytes/fullBytes),
    phases:[initial,stable,changed,reopened].map(({scope,...x})=>x),
    notes:"Local loopback; response/request-body JSON bytes, not TCP/TLS or WAN latency. No claims about model inference or automatic publication."},null,2));
}finally{
  if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  rmSync(root,{recursive:true,force:true});
}
