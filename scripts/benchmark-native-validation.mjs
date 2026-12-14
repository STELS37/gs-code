// Compare resident immutable IR editing with cold validation of equivalent IR.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNative,nativeValidationStats} from "../src/native-language.mjs";
import {nativeNode,applyNativeEdits} from "../src/native-edit-session.mjs";
const count=Number(process.argv[2]??1000),rounds=Number(process.argv[3]??15);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive count and rounds");
const term=(lo,hi)=>hi-lo===1?"(x + "+lo+")":"("+term(lo,(lo+hi)>>1)+" + "+term((lo+hi)>>1,hi)+")";
let head=compileNative(Array.from({length:count},(_,i)=>"fn f"+i+"(x:int) -> int ensures result >= 0 = "+term(0,16)+";").join("\n"));
const rows=[];
for(let i=0;i<rounds;i++){
  const target={function:"f"+i%count,section:"body",path:[1,1,1,1,1]},node=nativeNode(head,target);
  const ops=[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value:100+i}}];
  const coldInput=structuredClone(head);
  const timed=input=>{const start=performance.now(),program=applyNativeEdits(input,ops);return {program,ms:performance.now()-start,stats:nativeValidationStats(program)};};
  let cold,hot;
  if(i%2===0){hot=timed(head);cold=timed(coldInput);}else{cold=timed(coldInput);hot=timed(head);}
  assert.deepEqual(hot.program,cold.program);
  assert.equal(hot.stats.functionsValidated,1);
  assert.equal(hot.stats.functionsReused,count-1);
  assert.equal(cold.stats.functionsValidated,count);
  rows.push({hotMs:hot.ms,coldMs:cold.ms,hot:hot.stats,cold:cold.stats});
  head=hot.program;
}
const median=arr=>{const s=[...arr].sort((a,b)=>a-b),i=Math.floor(s.length/2);return s.length%2?s[i]:(s[i-1]+s[i])/2;};
console.log(JSON.stringify({functions:count,rounds,
  medianMs:{resident:median(rows.map(r=>r.hotMs)),cold:median(rows.map(r=>r.coldMs))},
  medianSpeedup:median(rows.map(r=>r.coldMs/r.hotMs)),
  resident:rows[0].hot,cold:rows[0].cold,
  parity:"All edited programs and hashes match fresh validation.",
  scope:"Synthetic structured edits; excludes cloning the cold input, proof, persistence and agent time. Resident checks still enumerate function summaries and hash canonical program bytes."
},null,2));
