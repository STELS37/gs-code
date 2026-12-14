// Compare resident immutable IR editing with cold validation of equivalent IR.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNative,nativeValidationStats,nativeProgramGraphStats,evaluateNative,evaluateNativeFunctionBody} from "../src/native-language.mjs";
import {encodeProgramObjects,decodeProgramObjects} from "../src/native-program-codec.mjs";
import {nativeNode,applyNativeEdits} from "../src/native-edit-session.mjs";
const shared=process.argv.find(arg=>arg.startsWith("--shared-expressions="));
if(shared!==undefined){
  const count=Number(shared.split("=")[1]),depth=Number(process.argv.find(a=>a.startsWith("--depth="))?.split("=")[1]??6);
  const iterations=Number(process.argv.find(a=>a.startsWith("--iterations="))?.split("=")[1]??10000);
  if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(depth)||depth<0||
    !Number.isSafeInteger(iterations)||iterations<1)throw new Error("Expected valid benchmark dimensions");
  let expression="(x+1)";
  for(let i=0;i<depth;i++)expression="("+expression+"+"+expression+")";
  const source=Array.from({length:count},(_,i)=>"fn f"+i+"(x:int)->int="+expression+";").join("\n");
  const program=compileNative(source),fn=program.functions[0];
  const other=compileNative("fn independent(x:int)->int="+expression+";");
  assert.equal(other.functions[0].body,fn.body);
  assert.ok(program.functions.every(f=>f.body===fn.body));
  const graph=nativeProgramGraphStats(program),objects=new Map();
  const {saved}=encodeProgramObjects(program,(id,value)=>{objects.set(id,value);return true;});
  const restored=decodeProgramObjects({root:saved.root,revision:0,parent:null,semanticHash:program.semanticHash},
    id=>objects.get(id)).program;
  assert.equal(restored.semanticHash,program.semanticHash);
  assert.ok(restored.functions.every(f=>f.body===fn.body));
  const functions=new Map([["f0",fn]]),inputs=Array.from({length:64},(_,i)=>new Map([["x",BigInt(i-32)]]));
  const methods=[env=>evaluateNative(fn.body,env,functions),env=>evaluateNativeFunctionBody(fn,env,functions)];
  const times=[[],[]],rounds=9;
  for(const env of inputs)assert.equal(methods[0](env),methods[1](env));
  for(const run of methods)for(let i=0;i<2000;i++)run(inputs[i%64]);
  let checksum;
  for(let i=0;i<rounds;i++)for(const index of i%2?[1,0]:[0,1]){
    const started=performance.now();let value=0n;
    for(let j=0;j<iterations;j++)value+=methods[index](inputs[j%64]);
    times[index].push(performance.now()-started);
    checksum??=value;assert.equal(value,checksum);
  }
  const median=xs=>xs.toSorted((a,b)=>a-b)[Math.floor(xs.length/2)];
  const treeMs=median(times[0]),graphMs=median(times[1]);
  console.log(JSON.stringify({functions:count,depth,graph,sourceNodesReused:graph.source.occurrences-graph.source.uniqueNodes,
    expressionObjectsHashed:saved.expressionObjectsHashed,expressionReferenceHits:saved.expressionReferenceHits,
    objectCount:objects.size,restoredValidation:nativeValidationStats(restored),
    runtime:{iterations,rounds,treeMs,graphMs,speedup:treeMs/graphMs,checksum:String(checksum)},
    scope:"Synthetic repeated integer expression. Reference interpreter evaluates expanded occurrences in the same validated program; graph dispatch reuses values within one call. Excludes parse, hashing, storage I/O and model inference. Node counts are not total heap bytes."
  },null,2));
}else{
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
}
