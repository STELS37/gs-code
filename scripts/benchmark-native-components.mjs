// Compare actual durable semantic composition with separately named
// copies of the same algorithm and identity-based component linking.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative,validateNativeProgram,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {nativeNode,createNativeEditSession} from "../src/native-edit-session.mjs";
import {declarationOperation,exportNativeComponent} from "../src/native-components.mjs";
import {openNativeStore} from "../src/native-store.mjs";

const count=Number(process.argv[2]??32),repeats=Number(process.argv[3]??3);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(repeats)||repeats<1)
  throw new Error("Expected positive role and repeat counts");
const graph=s=>compileNative(s,{schema:nativeGraphSchema}),indices=Array.from({length:count},(_,i)=>i);
const base=graph(indices.map(i=>"fn target"+i+"(n:int)->int requires n>=0 ensures result>=0=0;").join("\n")+
  "\nfn unchanged(x:int)->int ensures result==x+1=x+1;");
const source=(step,entry)=>"fn "+step+"(a:int,i:int)->int ensures result==a+2=a+2; fn "+entry+
  "(n:int)->int requires n>=0 ensures result==2*n=iterate("+step+",n,0);";
const component=exportNativeComponent(graph(source("step","solve")),"solve");
const root=mkdtempSync(path.join(tmpdir(),"gs-components-bench-"));
async function run(mode,round){
  const dir=path.join(root,mode+"-"+round),store=openNativeStore(dir);
  store.initialize(base);store.close();
  const session=await createNativeEditSession({store:openNativeStore(dir),solver:"native",proofSpace:false});
  try{
    const start=performance.now(),handoffs=[];
    for(const i of indices){
      const name="target"+i,target={function:name,section:"body",path:[]},
        expectedNode=nativeNode(base,target).nodeHash,args=[{op:"var",name:"n"}];
      const operations=mode==="linked"?[{kind:"link-component",target,expectedNode,component:component.program,
        entry:component.entry,arguments:args}]:[
        ...graph(source("step_"+i,"solve_"+i)).functions.map(declarationOperation),
        {kind:"replace-expression",target,expectedNode,expression:{op:"call",callee:"solve_"+i,args}}];
      const result=await session.preview({expectedRevision:0,operations,intendedChanges:[name],goals:[name+"=2*n"],limit:0});
      assert.equal(result.status,"proven");assert.equal(result.taskGoals.status,"proven");handoffs.push(result.handoffId);
    }
    const previewsMs=performance.now()-start,t=performance.now();
    const composed=await session.compose({handoffIds:handoffs,limit:0});
    const composeMs=performance.now()-t;
    assert.equal(composed.status,"composed");assert.equal(composed.revision,1);
    assert.equal(composed.taskGoals.length,count);assert.ok(composed.taskGoals.every(g=>g.status==="proven"));
    assert.equal(composed.behaviorImpact.unexpectedChanges,0);
    const exported=await session.export({expectedRevision:1,format:"graph"}),p=validateNativeProgram(exported.program);
    assert.equal(p.functions.length,base.functions.length+(mode==="linked"?2:2*count));
    for(const i of indices)for(const n of [0n,1n,7n,1000000000000n])
      assert.equal(runNativeProgram(p,"target"+i,{n}),2n*n);
    assert.equal(runNativeProgram(p,"unchanged",{x:41n}),42n);
    return {previewsMs,composeMs,functions:p.functions.length,helpers:p.functions.length-base.functions.length,
      graphBytes:Buffer.byteLength(JSON.stringify(exported.program)),storage:await session.storage({})};
  }finally{await session.close();}
}
const median=values=>{const a=values.slice().sort((x,y)=>x-y),i=a.length>>1;return a.length%2?a[i]:(a[i-1]+a[i])/2;};
try{
  const runs={namedCopies:[],linked:[]};
  for(let i=0;i<repeats;i++)for(const mode of i%2?["linked","namedCopies"]:["namedCopies","linked"])
    runs[mode].push(await run(mode,i));
  console.log(JSON.stringify({count,repeats,
    results:Object.fromEntries(Object.entries(runs).map(([mode,rows])=>[mode,{
      ...rows[0],previewsMs:median(rows.map(r=>r.previewsMs)),composeMs:median(rows.map(r=>r.composeMs))}])),
    scope:"Each independent preview is based on revision zero, and the same task conjunction is proved and composed in one durable revision. Named copies explicitly declare fresh helper names; linked components use a canonical closure. Each final program is executed on the same four inputs per function. Times include ordinary preview proof and durable handoff publication; compose time includes verification and durable commit. Storage uses existing journal object sharing, not uncompressed source-size estimates."},null,2));
}finally{rmSync(root,{recursive:true,force:true});}
