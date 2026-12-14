import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawn} from "node:child_process";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "../scripts/stdio-fixture.mjs";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {openEvolutionStore,portableEvolutionKind} from "../src/evolution.mjs";
import {verifyParametricTransition} from "../src/evolution-parametric.mjs";

const graph=source=>compileNative(source,{schema:nativeGraphSchema});
const code=(name="f",body="x+1",args="x:int,k:int")=>"fn "+name+"("+args+")->int = "+body+";";
const fixture=t=>{
  const root=mkdtempSync(path.join(tmpdir(),"gs-learned-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  return {root,dir:path.join(root,"evolution")};
};
async function session(source,research,run){
  const s=await createNativeEditSession({program:graph(source),research,solver:"native",proofSpace:false});
  try{return await run(s);}finally{await s.close();}
}
async function preview(s,source,name,goals,revision=0){
  const target={function:name,section:"body",path:[]},node=await s.inspect({expectedRevision:revision,target});
  return s.preview({expectedRevision:revision,intendedChanges:[name],goals,operations:[{kind:"replace-expression",
    target,expectedNode:node.nodeHash,expression:graph(source).functions.find(f=>f.name===name).body}]});
}
const records=store=>store.find({kind:"learned",limit:100}).items;
function noPrograms(store){
  for(const kind of ["program","experiment","evidence"])assert.equal(store.find({kind,limit:0}).total,0);
}

test("only publication learns one abstract rule, another process reuses it, and different coefficients deduplicate",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  let record;
  await session(code(),research,async s=>{
    const p=await preview(s,code("f","((x+1)+3)*3"),"f",["f=(before.result+3)*3"]);
    assert.equal(p.taskGoals.status,"proven");assert.equal(records(research).length,0);
    const accepted=await s.accept({expectedRevision:0,id:p.id});
    assert.equal(accepted.revision,1);
    assert.equal(accepted.learnedKnowledge.status,"recorded",JSON.stringify(accepted));
    assert.equal(accepted.learnedKnowledge.checks,1);
    assert.equal(accepted.learnedKnowledge.inserted,1);
    record=accepted.learnedKnowledge.records[0];
  });
  assert.equal(records(research).length,1);
  const body=research.get(record).body;
  assert.equal(verifyParametricTransition(body),true);assert.equal(body.parameters,1);
  assert.equal(portableEvolutionKind("learned"),true);
  assert.ok(!JSON.stringify(body).includes("before.result"));noPrograms(research);
  const source=code("invoice","q*q+10","q:int,p:int"),file=path.join(f.root,"other.gs");
  writeFileSync(file,source);
  const client=new Client({name:"local-learning",version:"1"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,
      args:[fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",file,"--evolution-store",f.dir]}));
    const call=async(name,args)=>{
      const result=await client.callTool({name,arguments:args});
      assert.notEqual(result.isError,true,JSON.stringify(result));return result.structuredContent;
    };
    const r=await call("gs_native_repair",{expectedRevision:0,goals:["invoice=(before.result+7)*7"],
      maxCandidates:1,maxIterations:1,maxTopologySteps:1,brief:true});
    assert.equal(r.status,"solution",JSON.stringify(r));assert.equal(r.knowledgeReuse.selected.match,"parametric");
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[record]);
    const accepted=await call("gs_native_accept",{expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.status,"reused");
    assert.equal(accepted.learnedKnowledge.checks,0);
    assert.deepEqual(accepted.learnedKnowledge.records,[record]);
    assert.equal((await call("gs_native_run",{expectedRevision:1,function:"invoice",arguments:{q:2,p:0}})).value,"147");
  }finally{await client.close();}
  const reopened=openEvolutionStore(f.dir);
  assert.equal(records(reopened).length,1);noPrograms(reopened);
  assert.equal(reopened.get(record).body.identity,body.identity);
  const proposal=reopened.propose({area:"agent",problem:"Local recipe",hypothesis:"Only explicit experiments are shared."});
  assert.deepEqual(reopened.exportBundle(proposal.record.id).records.map(r=>r.kind),["proposal"]);
  // Publishing an ordinary proposal never copies unrelated learned rules.
  // An explicitly selected learned identity is independently portable.
  const bundle=reopened.exportBundle(record);
  assert.deepEqual(bundle.records,[reopened.get(record)]);
  const remote=openEvolutionStore(path.join(f.root,"remote"));
  const imported=await remote.importBundle(bundle);
  assert.equal(imported.knowledgeChecked,1);assert.equal(imported.inserted,1);
  assert.deepEqual(records(remote),records(reopened));noPrograms(remote);
});

test("fixed universal identities survive review and a local proof cache is not authority to reuse discarded knowledge",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir),goal=["f=before.result*before.result"];
  await session(code(),research,async s=>{
    const p=await preview(s,code("f","(x+1)*(x+1)"),"f",goal);
    assert.equal(p.taskGoals.status,"proven");
    const accepted=await s.accept({expectedRevision:0,id:p.id});
    assert.equal(accepted.learnedKnowledge.status,"recorded");
  });
  const [record]=records(research);
  assert.equal(record.parameters,0);
  const other=code("g","q*2+10","q:int,p:int");
  const tryReuse=()=>session(other,research,s=>s.repair({expectedRevision:0,goals:["g=before.result*before.result"],
    maxCandidates:1,maxIterations:1,maxTopologySteps:1}));
  assert.equal((await tryReuse()).knowledgeReuse.selected.learnedSources[0].record,record.id);
  research.reviewKnowledge({target:record.id,state:"discarded",reason:"Local experiment on review"});
  assert.equal(records(research).length,0);
  assert.equal((await tryReuse()).knowledgeReuse?.selected,undefined);
  await session(code(),research,async s=>{
    const p=await preview(s,code("f","(x+1)*(x+1)"),"f",goal);
    const accepted=await s.accept({expectedRevision:0,id:p.id});
    assert.deepEqual(accepted.learnedKnowledge.inactive,[record.id]);
    assert.equal(accepted.learnedKnowledge.inserted,0);
  });
  research.reviewKnowledge({target:record.id,state:"active",reason:"Restore the verified rule"});
  assert.equal((await tryReuse()).knowledgeReuse.selected.learnedSources[0].record,record.id);
  noPrograms(research);
});

test("durable composition and integration learn only the final proven historical task solutions",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir),dir=path.join(f.root,"project"),
    initial=[code("f","x+1"),code("g","x+10"),code("h","x+20")].map(s=>s.replace("->int =","->int ensures result>=x =")).join("\n");
  const store=openNativeStore(dir);try{store.initialize(graph(initial));}finally{store.close();}
  const a=await createNativeEditSession({store:openNativeStore(dir),research,solver:"native",proofSpace:false});
  const b=await createNativeEditSession({store:openNativeStore(dir),research:openEvolutionStore(f.dir),solver:"native",proofSpace:false});
  try{
    const x=await preview(a,code("f","(x+1)+3"),"f",["f=before.result+3"]);
    const y=await preview(b,code("g","(x+10)+5"),"g",["g=before.result+5"]);
    const request={handoffIds:[x.handoffId,y.handoffId]};
    assert.equal((await a.compose({...request,previewOnly:true})).status,"composition-preview");
    assert.equal(records(research).length,0);
    const result=await b.compose(request);
    assert.equal(result.status,"composed",JSON.stringify(result));
    assert.equal(result.learnedKnowledge.inserted,1);assert.equal(result.learnedKnowledge.checks,1);
    assert.equal(records(research).length,1);
    assert.equal((await a.compose(request)).status,"already-integrated");
    await a.refresh();
    const z=await preview(a,code("h","(x+20)+7"),"h",["h=before.result+7"],1);
    const integrated=await a.integrate({handoffId:z.handoffId});
    assert.equal(integrated.status,"merged",JSON.stringify(integrated));
    assert.equal(integrated.learnedKnowledge.status,"reused");
    assert.equal(integrated.learnedKnowledge.checks,0);
    assert.equal(records(research).length,1);noPrograms(research);
  }finally{await Promise.all([a.close(),b.close()]);}
});

test("failed preview and advisory storage failure cannot create false learned evidence or undo publication",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  await session(code(),research,async s=>{
    const failed=await preview(s,code("f","x+2"),"f",["f=before.result+3"]);
    assert.notEqual(failed.taskGoals.status,"proven");
    await s.accept({expectedRevision:0,id:failed.id});
    assert.equal(records(research).length,0);
  });
  await session(code(),{...research,learnAccepted(){throw new Error("simulated storage failure");}},async s=>{
    const p=await preview(s,code("f","(x+1)+3"),"f",["f=before.result+3"]);
    const accepted=await s.accept({expectedRevision:0,id:p.id});
    assert.deepEqual(accepted.learnedKnowledge,{status:"unavailable"});
    assert.equal(accepted.revision,1);
    assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:2,k:0}})).value,"6");
  });
  assert.equal(records(research).length,0);noPrograms(research);
});

test("independent processes coalesce the first universal proof and durable publication",{skip:process.platform!=="linux",timeout:20000},async t=>{
  const f=fixture(t),store=openEvolutionStore(f.dir),count=4;
  const imports=["native-edit-session","native-language","native-program-codec","evolution"].map((name,i)=>
    "import {"+["createNativeEditSession","compileNative","nativeGraphSchema","openEvolutionStore"][i]+"} from "+JSON.stringify(new URL("../src/"+name+".mjs",import.meta.url).href)+";").join("\n");
  const workerCode=imports+`
const [dir,index]=process.argv.slice(1),n=Number(index)+3,name="agent"+index;
const prefix="fn "+name+"(x:int,k:int)->int = ",source=prefix+"x+1;";
const graph=s=>compileNative(s,{schema:nativeGraphSchema});
const research=openEvolutionStore(dir),session=await createNativeEditSession({program:graph(source),research,solver:"native",proofSpace:false});
try{
  const target={function:name,section:"body",path:[]},node=await session.inspect({expectedRevision:0,target});
  const preview=await session.preview({expectedRevision:0,intendedChanges:[name],goals:[name+"=(before.result+"+n+")*"+n],
    operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:graph(prefix+"((x+1)+"+n+")*"+n+";").functions[0].body}]});
  if(preview.taskGoals.status!=="proven")throw new Error("Unproved source goal");
  const start=new Promise(resolve=>process.once("message",resolve));process.send({ready:true});await start;
  const accepted=await session.accept({expectedRevision:0,id:preview.id});
  process.send({result:accepted.learnedKnowledge});
}finally{await session.close();process.disconnect();}`;
  const workers=[];
  try{
    for(let i=0;i<count;i++){
      const child=spawn(process.execPath,["--input-type=module","-e",workerCode,f.dir,String(i)],{stdio:["ignore","ignore","pipe","ipc"]});
      let error="",result,readyResolve,readyReject;
      child.stderr.setEncoding("utf8").on("data",s=>error+=s);
      const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
      const done=new Promise((resolve,reject)=>{
        child.on("message",m=>{if(m.ready)readyResolve();if(m.result)result=m.result;});
        child.once("error",e=>{readyReject(e);reject(e);});
        child.once("close",(code,signal)=>{
          if(code!==0||!result){const e=new Error("worker "+code+" "+signal+": "+error);readyReject(e);reject(e);}
          else resolve(result);
        });
      });
      ready.catch(()=>{});done.catch(()=>{});
      workers.push({child,ready,done});
    }
    await Promise.all(workers.map(w=>w.ready));
    for(const w of workers)w.child.send("go");
    const results=await Promise.all(workers.map(w=>w.done));
    assert.equal(results.reduce((n,r)=>n+r.inserted,0),1);
    assert.equal(results.reduce((n,r)=>n+r.checks,0),1);
    assert.equal(results.reduce((n,r)=>n+r.reused,0),count-1);
    assert.equal(new Set(results.flatMap(r=>r.records)).size,1);
    assert.equal(records(store).length,1);noPrograms(store);
  }finally{
    for(const w of workers)if(w.child.exitCode===null&&w.child.signalCode===null)w.child.kill();
    await Promise.allSettled(workers.map(w=>w.done));
  }
});
