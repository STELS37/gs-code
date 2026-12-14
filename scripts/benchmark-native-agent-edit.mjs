// Compare equivalent edits over the real stdio transport. Count each tool's
// arguments and one text response once, excluding JSON-RPC and discovery.
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "@modelcontextprotocol/client/stdio";
import {performance} from "node:perf_hooks";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {applyNativeEdits,nativeNode} from "../src/native-edit-session.mjs";
import {compileNativeTask} from "../src/native-proof.mjs";
import {nativeExpressionGraphStats} from "../src/native-expression-graph.mjs";

const expected=compileNative(readFileSync(new URL("../examples/native-posting.gs",import.meta.url),"utf8"));
const target={function:"can_post",section:"body",path:[]};
const variable=name=>({op:"var",name}),op=(op,...args)=>({op,args});
const replace=(expectedNode,expression)=>({kind:"replace-expression",target,expectedNode,expression});
const baseline=applyNativeEdits(expected,[replace(nativeNode(expected,target).nodeHash,variable("confirmed"))]);
const body=(confirmed,bid,offer)=>op("or",variable(confirmed),op("and",
  op("gt",variable(bid),{op:"literal",value:0}),op("lt",variable(bid),variable(offer))));
const structured={function:"can_post",ensures:[op("eq",variable("after.result"),body("before.result","arg.bid","arg.offer"))]};
const compact="can_post=before.result||bid>0&&bid<offer";
assert.deepEqual(compileNativeTask(baseline,[structured]),compileNativeTask(baseline,[compact]));
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const folder=mkdtempSync(join(tmpdir(),"gs-agent-edit-")),file=join(folder,"input.json");
const modes=["manual","repair","shortGoal","shortGoalBrief"];
const messages={},results={};
let previewId;
async function measure(mode,scenario){
  const client=new Client({name:"gs-agent-edit",version:"1.0.0"});
  const log=messages[mode]=[];
  async function call(name,args){
    const reply=await client.callTool({name,arguments:args});
    assert.notEqual(reply.isError,true,JSON.stringify(reply.content));
    const text=reply.content[0].text;
    assert.deepEqual(JSON.parse(text),reply.structuredContent);
    log.push({name,request:JSON.stringify(args),response:text});
    return reply.structuredContent;
  }
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,
      args:[entry,"--native-ir",file],env:{GS_CODE_PROOF_SPACE:join(folder,mode),GS_CODE_EVOLUTION_STORE:join(folder,"research",mode)}}));
    const brief=scenario!==undefined||mode==="shortGoalBrief";
    const goals=scenario?scenario.goals[mode]:[mode.startsWith("shortGoal")?compact:structured];
    const task={expectedRevision:0,goals,...(brief?{brief:true}:{limit:0})};
    const started=performance.now();
    let preview;
    if(mode==="manual"){
      const node=await call("gs_native_inspect",{expectedRevision:0,target});
      preview=await call("gs_native_preview",{...task,intendedChanges:["can_post"],
        operations:[replace(node.nodeHash,body("confirmed","bid","offer"))]});
    }else{
      const solved=await call("gs_native_repair",task);
      assert.equal(solved.status,"solution");
      preview=solved.preview;
    }
    assert.equal(preview.status,"proven");
    assert.equal(preview.taskGoals.status,"proven");
    assert.equal(preview.behaviorImpact.unexpectedChanges,0);
    if(scenario){
      assert.equal(preview.behaviorImpact.changed,scenario.count);
      assert.deepEqual(preview.editedFunctions,["fee"]);
    }
    previewId??=preview.id;
    assert.equal(preview.id,previewId);
    const accepted=await call("gs_native_accept",{expectedRevision:0,id:preview.id,...(brief?{brief:true}:{})});
    assert.equal(accepted.revision,1);
    assert.equal(accepted.semanticHash,(scenario?.expected??expected).semanticHash);
    assert.equal(accepted.taskGoals.status,"proven");
    const size=key=>log.reduce((sum,m)=>sum+Buffer.byteLength(m[key]),0);
    results[mode]={calls:log.length,requestBytes:size("request"),responseBytes:size("response"),
      elapsedMs:Math.round((performance.now()-started)*1000)/1000};
  }finally{await client.close();}
}
async function runtime(program){
  const module=compileNativeModule(program);
  const generated=(await import("data:text/javascript,"+encodeURIComponent(module.source))).nativeFunctions.can_post;
  function reference(confirmed,bid,offer){
    if(bid<0n||offer<=0n)throw new RangeError();
    return confirmed||(bid>0n&&bid<offer);
  }
  let checked=0;
  for(let offer=1n;offer<=128n;offer++)for(let bid=0n;bid<=128n;bid++)for(const confirmed of [false,true]){
    const value=confirmed?true:bid>=1n&&bid<=offer-1n;
    assert.equal(runNativeProgram(program,"can_post",{confirmed,bid,offer}),value);
    assert.equal(generated(confirmed,bid,offer),value);
    assert.equal(reference(confirmed,bid,offer),value);
    checked++;
  }
  const functions=[generated,reference];
  for(const f of functions){
    assert.throws(()=>f(false,-1n,10n));assert.throws(()=>f(false,10n,0n));
    assert.equal(f(false,2n**128n,(2n**128n)+1n),true);
    assert.equal(f(false,2n**128n,2n**128n),false);
  }
  let seed=369295;
  const next=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed>>>4;};
  const samples=Array.from({length:8192},()=>({confirmed:next()%3===0,bid:BigInt(next()%200001),offer:BigInt(1+next()%200000)}));
  function run(f,count){
    let checksum=0;
    for(let i=0;i<count;i++){
      const a=samples[i&8191];
      if(f(a.confirmed,a.bid,a.offer))checksum++;
    }
    return checksum;
  }
  const times=[[],[]],rounds=16,calls=1000000;
  for(let i=0;i<3;i++)for(const f of functions)run(f,200000);
  let checksum;
  for(let i=0;i<rounds;i++)for(const index of i%2?[1,0]:[0,1]){
    const start=performance.now(),value=run(functions[index],calls);
    times[index].push(performance.now()-start);
    checksum??=value;assert.equal(checksum,value);
  }
  const stats=values=>{
    const x=values.toSorted((a,b)=>a-b),n=x.length;
    return {medianMs:(x[n/2-1]+x[n/2])/2,q1Ms:x[n/4],q3Ms:x[3*n/4]};
  };
  return {node:process.version,checked,rounds,calls,checksum,compiledGS:stats(times[0]),referenceJS:stats(times[1])};
}
try{
  const forward=process.argv.find(arg=>arg.startsWith("--forward="));
  const projection=process.argv.find(arg=>arg.startsWith("--projection-depth="));
  if(projection!==undefined){
    const depth=Number(projection.slice("--projection-depth=".length));
    if(!Number.isSafeInteger(depth)||depth<1)throw new Error("Expected a positive projection depth");
    const declarations=["fn fee(x:int) -> int ensures result>=x = x+1;"];
    for(let i=0;i<depth;i++)
      declarations.push("fn p"+i+"(x:int) -> int ensures true = "+(i?"p"+(i-1):"fee")+"(x+x);");
    declarations.push("fn independent(x:int) -> int ensures result>=x = x+1;");
    const source=declarations.join("\n"),old=compileNative(source);
    const candidate=compileNative(source.replace("x+1;","x+2;"));
    const started=performance.now(),task=compileNativeTask(old,["fee=>x+2"]);
    const compileMs=performance.now()-started;
    const goals={explicit:task.goals,forward:["fee=>x+2"]};
    assert.deepEqual(compileNativeTask(old,goals.explicit),task);
    const last=task.goals.at(-1);
    const graphStats=last.graph?nativeExpressionGraphStats(last.graph):undefined;
    writeFileSync(file,JSON.stringify(old));
    for(const mode of ["explicit","forward"])await measure(mode,{count:depth+1,expected:candidate,goals});
    console.log(JSON.stringify({projectionDepth:depth,observations:depth+1,functions:depth+2,
      graphGoals:task.goals.filter(g=>g.graph).length,taskBytes:Buffer.byteLength(JSON.stringify(task)),
      compileMs,expandedLastGoalNodes:(2n**BigInt(depth+1)+4n).toString(),
      ...(graphStats?{lastGraphNodes:graphStats.nodes,lastGraphBytes:graphStats.graphBytes}:{}),
      goal:goals.forward[0],semanticHash:candidate.semanticHash,previewId,results,
      scope:"One synthetic doubling chain; tool time excludes session initialization and model inference. Expanded node count is calculated, not allocated.",
      ...(process.argv.includes("--messages")?{messages}:{})},null,2));
  }else if(forward!==undefined){
    const count=Number(forward.slice("--forward=".length));
    if(!Number.isSafeInteger(count)||count<1)throw new Error("Expected a positive observation count");
    const names=["fee",...Array.from({length:count-1},(_,i)=>"observation"+i)];
    const tail=names.slice(1).map(n=>"fn "+n+"(x:int) -> int ensures result>=x = fee(x);").join("\n")+
      "\nfn independent(x:int) -> int ensures result>=x = x+10;";
    const signature="fn fee(x:int) -> int ensures result>=x = ";
    const old=compileNative(signature+"x+10;\n"+tail);
    const candidate=compileNative(signature+"x>=100?x+5:x+10;\n"+tail);
    const expression="x>=100?x+5:before.result";
    const goals={explicit:names.map(n=>n+"="+expression),forward:["fee=>"+expression]};
    assert.deepEqual(compileNativeTask(old,goals.explicit),compileNativeTask(old,goals.forward));
    writeFileSync(file,JSON.stringify(old));
    for(const mode of ["explicit","forward"])await measure(mode,{count,expected:candidate,goals});
    console.log(JSON.stringify({observations:count,functions:count+1,goal:goals.forward[0],
      semanticHash:candidate.semanticHash,previewId,results,
      ...(process.argv.includes("--messages")?{messages}:{})},null,2));
  }else{
    writeFileSync(file,JSON.stringify(baseline));
    for(const mode of modes)await measure(mode);
    console.log(JSON.stringify({goal:compact,semanticHash:expected.semanticHash,previewId,results,
      ...(process.argv.includes("--runtime")?{runtime:await runtime(expected)}:{}),
      ...(process.argv.includes("--messages")?{messages}:{})},null,2));
  }
}finally{rmSync(folder,{recursive:true,force:true});}
