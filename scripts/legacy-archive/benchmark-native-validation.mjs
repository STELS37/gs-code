// Compare resident immutable IR editing with cold validation of equivalent IR.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNative,validateNativeProgram,nativeValidationStats,nativeProgramGraphStats,runNativeProgram,evaluateNative,evaluateNativeFunctionBody} from "../src/native-language.mjs";
import {encodeProgramObjects,decodeProgramObjects,nativeGraphSchema,exportNativeProgramGraph} from "../src/native-program-codec.mjs";
import {nativeNode,applyNativeEdits} from "../src/native-edit-session.mjs";
const shared=process.argv.find(arg=>arg.startsWith("--shared-expressions="));
const graph=process.argv.find(arg=>arg.startsWith("--graph-functions="));
if(graph!==undefined){
  const count=Number(graph.split("=")[1]),depth=Number(process.argv.find(a=>a.startsWith("--depth="))?.split("=")[1]??80);
  const rounds=Number(process.argv.find(a=>a.startsWith("--rounds="))?.split("=")[1]??9);
  if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(depth)||depth<1||!Number.isSafeInteger(rounds)||rounds<1)
    throw new Error("Expected positive graph benchmark dimensions");
  const measure=f=>{const start=performance.now(),value=f();return {value,ms:performance.now()-start};};
  let body={op:"var",name:"x",type:"int"};
  for(let i=0;i<depth;i++)body={op:"add",type:"int",args:[body,body]};
  const raw={schema:nativeGraphSchema,functions:Array.from({length:count},(_,i)=>({
    name:"f"+i,parameters:[{name:"x",type:"int"}],resultType:"int",requires:[],ensures:[],body}))};
  const compiled=measure(()=>validateNativeProgram(raw));
  const first=compiled.value,objects=new Map(),storeObject=(hash,value)=>{
    if(objects.has(hash))return false;
    objects.set(hash,value);return true;
  };
  let publication=encodeProgramObjects(first,storeObject),head=first;
  const wire=exportNativeProgramGraph(first);
  const restored=measure(()=>validateNativeProgram(JSON.parse(JSON.stringify(wire))));
  assert.equal(restored.value.semanticHash,first.semanticHash);
  const edits=[],commits=[],stats=[],insertions=[];
  for(let i=0;i<rounds;i++){
    const index=i%count,target={function:"f"+index,section:"body",path:Array(depth).fill(0)},node=nativeNode(head,target);
    const edit=measure(()=>applyNativeEdits(head,[{kind:"replace-expression",target,expectedNode:node.nodeHash,
      expression:{op:"literal",value:String(i+1)}}]));
    const next=edit.value;
    assert.equal(runNativeProgram(next,target.function,{x:2}),2n**BigInt(depth+1)-2n+BigInt(i+1));
    assert.equal(runNativeProgram(first,target.function,{x:2}),2n**BigInt(depth+1));
    const commit=measure(()=>encodeProgramObjects(next,storeObject,publication.refs));
    publication=commit.value;
    assert.equal(publication.saved.root,next.semanticHash);
    assert.equal(publication.saved.serializedFunctions,1);
    const reopened=decodeProgramObjects({root:next.semanticHash,semanticHash:next.semanticHash,revision:i+1,parent:i},h=>objects.get(h),{prior:head});
    assert.equal(reopened.program.semanticHash,next.semanticHash);
    edits.push(edit.ms);commits.push(commit.ms);stats.push(nativeValidationStats(next));insertions.push(publication.saved.inserted);
    head=next;
  }
  const median=xs=>xs.toSorted((a,b)=>a-b)[Math.floor(xs.length/2)];
  console.log(JSON.stringify({functions:count,depth,rounds,
    logicalExpressionOccurrences:(BigInt(count)*(2n**BigInt(depth+1)-1n)).toString(),
    initialGraph:nativeProgramGraphStats(first),initialIndex:nativeValidationStats(first),
    initialWireBytes:Buffer.byteLength(JSON.stringify(wire)),initialObjects:wire.objects.length,
    compileMs:compiled.ms,restoreMs:restored.ms,medianEditMs:median(edits),medianInMemoryPublicationMs:median(commits),
    firstEdit:stats[0],insertedPerEdit:insertions,finalObjectCount:objects.size,
    parity:"All revisions independently reconstructed from the same graph objects and checked at x=2.",
    scope:"Synthetic structured DAG, not expanded source. Occurrence count is mathematical. Timings exclude filesystem I/O, proof and agent inference; publication uses the production object codec in memory."
  },null,2));
}else if(shared!==undefined){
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
