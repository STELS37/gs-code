import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
const count=Number(process.argv[2]??1000);
if(!Number.isSafeInteger(count)||count<33)throw new Error("Expected at least 33 functions");
const names=Array.from({length:count},(_,i)=>"fn_"+String(i).padStart(8,"0"));
const source=names.map(name=>"fn "+name+"(x:int) -> int ensures result >= x = x + 1;").join("\n");
const s=await createNativeEditSession({source});
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
try{
  const t=performance.now(),full=await s.status({limit:count}),fullMs=performance.now()-t;
  const start=performance.now(),summary=await s.status({limit:0}),summaryMs=performance.now()-start;
  const page=await s.status(),focused=await s.status({query:names.at(-1),expectedRevision:0});
  assert.equal(full.functions.length,count);
  assert.equal(summary.functionCount,count);
  assert.equal(summary.functions.length,0);
  assert.equal(page.remainingFunctions,count-32);
  assert.deepEqual(focused.functions,[full.functions.at(-1)]);
  assert.equal(focused.semanticHash,full.semanticHash);
  const target={function:names.at(-1),section:"body",path:[]};
  const node=await s.inspect({expectedRevision:0,target});
  const shared={target,expectedNode:node.nodeHash};
  const replacement={kind:"replace-expression",...shared,expression:{op:"sub",args:node.node.args}};
  const operator={kind:"replace-operator",...shared,operator:"sub"};
  const a=await s.preview({expectedRevision:0,operations:[replacement]}),b=await s.preview({expectedRevision:0,operations:[operator]});
  assert.equal(a.semanticHash,b.semanticHash);assert.equal(a.status,"failed");assert.equal(a.id,b.id);
  const sizes={full:bytes(full),defaultPage:bytes(page),summary:bytes(summary),focused:bytes(focused)};
  console.log(JSON.stringify({functions:count,statusBytes:sizes,
    reduction:{summary:sizes.full/sizes.summary,focused:sizes.full/sizes.focused,defaultPage:sizes.full/sizes.defaultPage},
    editRequestBytes:{replacement:bytes(replacement),operator:bytes(operator)},singleObservationMs:{full:fullMs,summary:summaryMs},
    parity:"Focused function and preview fingerprints match full representation; proof failure remains visible.",
    scope:"UTF-8 JSON payload size, not tokenizer counts or measured model latency. Excludes MCP envelope; synthetic program."
  },null,2));
}finally{await s.close();}
