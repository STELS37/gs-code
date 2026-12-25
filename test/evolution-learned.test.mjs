import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawn} from "node:child_process";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative,evaluateNative} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {openEvolutionStore,portableEvolutionKind} from "../src/evolution.mjs";
import {verifyParametricTransition} from "../src/evolution-parametric.mjs";
import {restorationSchema,verifyRestorationRecipe,restorationTarget} from "../src/evolution-algorithm.mjs";
import {compileNativeTask,createNativeVerifier,semanticInterfaceView} from "../src/native-proof.mjs";
import {nativeContractRepairGoals} from "../src/native-repair.mjs";
import {mapNativeExpressionGraph,encodeNativeExpressionGraph} from "../src/native-expression-graph.mjs";
import {hashObject} from "../src/snapshot.mjs";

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

test("declared contract restoration learns a portable relation without retaining the source computation",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  let key;
  await session("fn original(x:int)->int ensures result>=0=x;",research,async s=>{
    const found=await s.repair({expectedRevision:0,maxCandidates:1});
    assert.equal(found.status,"solution");assert.equal(records(research).length,0);
    const accepted=await s.accept({expectedRevision:0,id:found.preview.id});
    assert.equal(accepted.learnedKnowledge.status,"recorded");
    assert.equal(accepted.learnedKnowledge.checks,1);
    key=accepted.learnedKnowledge.records[0];
  });
  const body=research.get(key).body;
  assert.equal(body.schema,restorationSchema);
  assert.equal(await verifyRestorationRecipe(body),true);
  assert.ok(body.template.nodes.some(n=>n.name==="$base"));
  assert.ok(!JSON.stringify(body).includes("original"));
  noPrograms(research);
  const remote=openEvolutionStore(path.join(f.root,"remote")),bundle=research.exportBundle(key);
  assert.equal(bundle.records.length,1);
  const received=await remote.importBundle(bundle);
  assert.equal(received.knowledgeChecked,1);assert.equal(received.inserted,1);
  const source="fn invoice(amount:int)->int ensures 0<=result=amount*amount-9;";
  await session(source,remote,async s=>{
    const found=await s.repair({expectedRevision:0,maxCandidates:1});
    assert.equal(found.status,"solution",JSON.stringify(found));
    assert.equal(found.knowledgeReuse.selected.match,"restoration");
    assert.equal(found.knowledgeReuse.selected.learnedSources[0].record,key);
    assert.equal(found.attempts[0].kind,"research-reuse");
    assert.equal(found.preview.taskGoals.status,"proven");
    const accepted=await s.accept({expectedRevision:0,id:found.preview.id});
    assert.equal(accepted.learnedKnowledge.status,"reused");
    assert.equal(accepted.learnedKnowledge.checks,0);
    for(const [amount,value] of [[-10,"91"],[2,"0"],[3,"0"],[4,"7"]])
      assert.equal((await s.run({expectedRevision:1,function:"invoice",arguments:{amount}})).value,value);
  });
  assert.equal(records(remote).length,1);noPrograms(remote);
  remote.reviewKnowledge({target:key,state:"discarded",reason:"Review relation"});
  await session(source,remote,async s=>{
    const found=await s.repair({expectedRevision:0,maxCandidates:1});
    assert.equal(found.knowledgeReuse?.selected,undefined);
  });
});

test("restoration reuses canonical predicates under stronger admission, not a weaker domain",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  let key;
  await session("fn first(x:int)->int requires x>=0 ensures result>=0 ensures result<=x=x+1;",research,async s=>{
    const found=await s.repair({expectedRevision:0});
    assert.equal(found.status,"solution");
    const accepted=await s.accept({expectedRevision:0,id:found.preview.id});
    assert.equal(accepted.learnedKnowledge.checks,2);
    key=accepted.learnedKnowledge.records[0];
  });
  const recipe=research.get(key).body;
  assert.ok(recipe.admission.nodes.length>1);
  await session("fn second(n:int)->int requires 100>=n && 0<=n ensures n>=result && 0<=result && n>=result=n+9;",research,async s=>{
    const found=await s.repair({expectedRevision:0,maxCandidates:1});
    assert.equal(found.status,"solution",JSON.stringify(found));
    assert.equal(found.knowledgeReuse.selected.learnedSources[0].record,key);
    assert.equal(found.preview.status,"proven");
    const accepted=await s.accept({expectedRevision:0,id:found.preview.id});
    assert.equal(accepted.learnedKnowledge.checks,0);
    assert.equal((await s.run({expectedRevision:1,function:"second",arguments:{n:17}})).value,"17");
  });
  await session("fn impossible(n:int)->int ensures result>=0 ensures result<=n=n+1;",research,async s=>{
    const found=await s.repair({expectedRevision:0,maxCandidates:4});
    assert.notEqual(found.status,"solution");
    assert.equal(found.knowledgeReuse?.selected,undefined);
  });
  assert.equal(records(research).length,1);
});

test("a relation projection is independently checked for correct-input preservation on import",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  let record;
  await session("fn f(x:int)->int ensures result>=0=x;",research,async s=>{
    const found=await s.repair({expectedRevision:0});
    const accepted=await s.accept({expectedRevision:0,id:found.preview.id});
    record=research.get(accepted.learnedKnowledge.records[0]);
  });
  const bundle=research.exportBundle(record.id),forged=structuredClone(record);
  // The constant zero satisfies the output relation but destroys the old
  // correct positive results. Recompute the content IDs: a hash is not proof.
  forged.body.template={...forged.body.template,nodes:[{op:"literal",type:"int",value:"0"}],roots:[0]};
  const b=forged.body;
  b.identity=hashObject([restorationSchema,b.signature,b.pattern,b.admission,b.template]);
  const {id:old,...data}=forged;forged.id=hashObject(data);
  assert.equal(await verifyRestorationRecipe(b),false);
  const remote=openEvolutionStore(path.join(f.root,"remote"));
  await assert.rejects(remote.importBundle({...bundle,records:[record,forged]}),/learned transformation did not reproduce/);
  assert.equal(records(remote).length,0);
});

test("one learned restoration repairs a shared dependency even with more failing consumers than edit sites",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  let key;
  await session("fn f(x:int)->int ensures result>=0=x;",research,async s=>{
    const found=await s.repair({expectedRevision:0,maxCandidates:1});
    const accepted=await s.accept({expectedRevision:0,id:found.preview.id});
    key=accepted.learnedKnowledge.records[0];
  });
  const callers=Array.from({length:32},(_,i)=>"fn client"+i+"(n:int)->int ensures result>=0=shared(n);").join("\n");
  await session("fn shared(n:int)->int ensures 0<=result=n-7;\n"+callers,research,async s=>{
    const found=await s.repair({expectedRevision:0,maxCandidates:1,maxSites:1});
    assert.equal(found.status,"solution",JSON.stringify(found));
    assert.equal(found.contractRepair.targets.length,33);
    assert.equal(found.knowledgeReuse.selected.match,"restoration");
    assert.equal(found.knowledgeReuse.selected.learnedSources[0].record,key);
    assert.deepEqual(found.preview.editedFunctions,["shared"]);
    assert.equal(found.preview.status,"proven");
    assert.equal(found.preview.taskGoals.status,"proven");
  });
});

async function learnRestoration(source,research){
  return session(source,research,async s=>{
    const found=await s.repair({expectedRevision:0,maxCandidates:16});
    assert.equal(found.status,"solution",JSON.stringify(found.attempts));
    const saved=await s.accept({expectedRevision:0,id:found.preview.id});
    assert.equal(saved.learnedKnowledge.status,"recorded",JSON.stringify(saved));
    const key=saved.learnedKnowledge.records[0];
    assert.equal(research.get(key).body.schema,restorationSchema);
    return key;
  });
}

test("independently learned relations compose into a new portable restoration, then reuse without search",async t=>{
  const f=fixture(t),a=openEvolutionStore(path.join(f.root,"a")),b=openEvolutionStore(path.join(f.root,"b")),
    receiver=openEvolutionStore(f.dir);
  const low=await learnRestoration("fn lower(x:int)->int ensures result>=0=x;",a);
  const high=await learnRestoration("fn upper(y:int)->int ensures result<=10=y;",b);
  for(const [source,key] of [[a,low],[b,high]])
    assert.equal((await receiver.importBundle(source.exportBundle(key))).knowledgeChecked,1);
  let composite;
  const source="fn combined(n:int)->int ensures result>=0 ensures result<=10=n*2;";
  await session(source,receiver,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxSites:1,maxIterations:4,maxTopologySteps:128});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.candidatesTried,1);
    assert.equal(r.candidateSites,0);
    assert.equal(r.knowledgeReuse.selected.match,"restoration-composition");
    assert.equal(r.knowledgeReuse.selected.restorationComposition.clauses,2);
    assert.equal(r.knowledgeReuse.selected.restorationComposition.steps,2);
    assert.deepEqual(new Set(r.knowledgeReuse.selected.learnedSources.map(x=>x.record)),new Set([low,high]));
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.status,"proven");
    assert.equal(records(receiver).length,2);
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.inserted,1);
    assert.equal(accepted.learnedKnowledge.checks,1);
    composite=accepted.learnedKnowledge.records[0];
    assert.deepEqual(accepted.learnedKnowledge.compositions[0].sources,r.knowledgeReuse.selected.learnedSources.map(x=>x.record));
    for(const [n,value] of [[-5,"0"],[2,"4"],[5,"10"],[20,"10"]])
      assert.equal((await s.run({expectedRevision:1,function:"combined",arguments:{n}})).value,value);
  });
  assert.equal(records(receiver).length,3);noPrograms(receiver);
  const remote=openEvolutionStore(path.join(f.root,"remote"));
  const bundle=receiver.exportBundle(composite);
  assert.equal(bundle.records.length,1);
  assert.equal((await remote.importBundle(bundle)).knowledgeChecked,1);
  await session("fn different(q:int)->int ensures 10>=result && 0<=result=q-17;",remote,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxIterations:1,maxTopologySteps:1});
    assert.equal(r.status,"solution");
    assert.equal(r.knowledgeReuse.selected.match,"restoration");
    assert.equal(r.knowledgeReuse.selected.learnedSources[0].record,composite);
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.checks,0);
    assert.equal(accepted.learnedKnowledge.status,"reused");
  });
  assert.equal(records(remote).length,1);noPrograms(remote);
});

test("coverage is not proof: interfering restoration order is rejected and only the accepted order is learned",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const low=await learnRestoration("fn low(x:int)->int ensures result>=0=x;",research);
  // Supply a different, independently valid retraction that maps 1 to -1.
  // Applying this after the nonnegative projection breaks its guarantee.
  const p=graph("fn avoid(x:int)->int ensures result!=1=x;");
  const v=await createNativeVerifier({solver:"native",proofSpace:false});
  let target;
  try{
    target=restorationTarget(p.functions[0],compileNativeTask(p,nativeContractRepairGoals(p,await v.checkProgram(p)).definitions).goals);
  }finally{await v.close();}
  assert.ok(target);
  const original=research.get(low),body=structuredClone(original.body);
  const template=graph("fn avoid(base:int)->int=base==1?-1:base;").functions[0].body;
  body.pattern=target.pattern;body.root=target.root;
  body.template=encodeNativeExpressionGraph(mapNativeExpressionGraph([template],(node,args)=>node.op==="var"?
    {...node,name:"$base"}:args===undefined?node:{...node,args}));
  body.identity=hashObject([restorationSchema,body.signature,body.pattern,body.admission,body.template]);
  const {id:old,...base}=original,record={...base,body};record.id=hashObject(record);
  assert.equal(await verifyRestorationRecipe(body),true);
  assert.equal((await research.importBundle({...research.exportBundle(low),records:[record]})).knowledgeChecked,1);
  const source="fn combined(x:int)->int ensures result>=0 ensures result!=1=x;";
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:6,maxReuseCandidates:4});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.candidatesTried,2);
    assert.equal(r.attempts[0].status,"sample-rejected");
    assert.deepEqual(r.attempts[0].learnedSources,[low,record.id]);
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[record.id,low]);
    assert.equal(records(research).length,2);
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.checks,1);
    assert.deepEqual(accepted.learnedKnowledge.compositions[0].sources,[record.id,low]);
    assert.equal(records(research).length,3);
    for(const [x,value] of [[-9,"0"],[0,"0"],[1,"0"],[2,"2"]])
      assert.equal((await s.run({expectedRevision:1,function:"combined",arguments:{x}})).value,value);
  });
});

test("structured relational composition shares one derived recipe across independent failed functions",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const low=await learnRestoration("fn low(x:int)->record(a:int,b:int) ensures result.a>=0=record(a:x,b:x);",research);
  const high=await learnRestoration("fn high(x:int)->record(a:int,b:int) ensures result.b<=10=record(a:x,b:x);",research);
  const source="fn a(n:int)->record(a:int,b:int) ensures result.a>=0 ensures result.b<=10=record(a:n,b:n); "+
    "fn b(q:int)->record(a:int,b:int) ensures result.a>=0 ensures result.b<=10=record(a:q-10,b:q+20);";
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxSites:2,maxCandidates:1,maxTopologySteps:256});
    assert.equal(r.status,"solution",JSON.stringify(r));
    const selected=r.knowledgeReuse.selected;
    assert.equal(selected.match,"restoration-composition");
    assert.equal(selected.restorationCompositions.length,2);
    assert.equal(selected.restorationCompositions[0].identity,selected.restorationCompositions[1].identity);
    assert.deepEqual(new Set(selected.learnedSources.map(x=>x.record)),new Set([low,high]));
    assert.equal(r.preview.status,"proven");assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(records(research).length,2);
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.checks,1);
    assert.equal(accepted.learnedKnowledge.inserted,1);
    assert.equal(records(research).length,3);
    assert.deepEqual((await s.run({expectedRevision:1,function:"a",arguments:{n:-4}})).value,{a:"0",b:"-4"});
    assert.deepEqual((await s.run({expectedRevision:1,function:"b",arguments:{q:15}})).value,{a:"5",b:"10"});
  });
});

test("reviewed fragments and inadequate admission cannot authorize a composed relation",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const low=await learnRestoration("fn low(x:int)->int ensures result>=0=x;",research);
  const high=await learnRestoration("fn high(x:int)->int ensures result<=x=x+1;",research);
  const source="fn combined(x:int)->int requires x>=0 ensures result>=0 ensures result<=x=x+2;";
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxTopologySteps:128});
    assert.equal(r.status,"solution");
    assert.equal(r.knowledgeReuse.selected.match,"restoration-composition");
    assert.ok(r.knowledgeReuse.selected.restorationComposition.searchWork>0);
  });
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxTopologySteps:1});
    assert.equal(r.status,"solution");
    assert.equal(r.knowledgeReuse.selected.match,"restoration-composition");
    assert.equal(r.knowledgeReuse.selected.restorationComposition.searchWork,0);
  });
  research.reviewKnowledge({target:high,state:"discarded",reason:"Review upper constraint"});
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1});
    assert.equal(r.knowledgeReuse?.selected,undefined);
  });
  research.reviewKnowledge({target:high,state:"active",reason:"Restore upper constraint"});
  const impossible=source.replace(" requires x>=0","");
  await session(impossible,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:6});
    assert.notEqual(r.status,"solution");
    assert.equal(r.knowledgeReuse?.selected,undefined);
  });
  assert.equal(records(research).length,2);assert.ok(low);
});

test("product composition removes intermediate constructors before verifying and retaining a four-property algorithm",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const names=["f0","f1","f2","f3"],type="record("+names.map(n=>n+":int").join(",")+")",
    declaration="fn f(x:int)->"+type+" ",body="=record("+names.map(n=>n+":x").join(",")+");",
    clauses=names.map((n,i)=>"ensures result."+n+">="+i);
  const learned=[];
  for(const clause of clauses)learned.push(await learnRestoration(declaration+clause+body,research));
  await session(declaration+clauses.join(" ")+body,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxTopologySteps:512});
    assert.equal(r.status,"solution",JSON.stringify(r));
    const composition=r.knowledgeReuse.selected.restorationComposition,c=composition.compaction;
    assert.equal(composition.steps,4);
    assert.deepEqual(new Set(r.knowledgeReuse.selected.learnedSources.map(x=>x.record)),new Set(learned));
    assert.ok(c.beforeNodes>c.afterNodes,JSON.stringify(c));
    assert.ok(c.beforeOccurrences>c.afterOccurrences*10,JSON.stringify(c));
    assert.equal(r.preview.status,"proven");
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.checks,1);
    assert.equal(accepted.learnedKnowledge.inserted,1);
    const recipe=research.get(accepted.learnedKnowledge.records[0]).body;
    assert.equal(recipe.template.nodes.length,c.afterNodes);
    assert.equal(await verifyRestorationRecipe(recipe),true);
    assert.deepEqual((await s.run({expectedRevision:1,function:"f",arguments:{x:-7}})).value,
      Object.fromEntries(names.map((n,i)=>[n,String(i)])));
    assert.deepEqual((await s.run({expectedRevision:1,function:"f",arguments:{x:123}})).value,
      Object.fromEntries(names.map(n=>[n,"123"])));
    t.diagnostic(JSON.stringify(c));
  });
  assert.equal(records(research).length,5);noPrograms(research);
});

test("one scalar law transports to different argument types and nested independent result coordinates without duplicating knowledge",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const key=await learnRestoration("fn f(x:int)->int ensures result>=0=x;",research);
  const cases=[
    {source:"fn g(note:text,n:int,flag:bool)->int ensures 0<=result=n-7;",name:"g",
      args:{note:"ignored",n:2,flag:true},value:"0",coordinates:1,inputs:3},
    {source:"fn h(x:int,tag:text)->record(balance:record(amount:int,note:text),flag:bool) ensures result.balance.amount>=0=record(balance:record(amount:x,note:tag),flag:true);",
      name:"h",args:{x:-9,tag:"unchanged"},value:{balance:{amount:"0",note:"unchanged"},flag:true},coordinates:1,inputs:2},
    {source:"fn k(x:int)->record(a:int,b:int) ensures result.a>=0 ensures result.b>=0=record(a:x,b:x-10);",
      name:"k",args:{x:5},value:{a:"5",b:"0"},coordinates:2,inputs:1}
  ];
  for(const c of cases)await session(c.source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxSites:1});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.candidateSites,0);
    const selected=r.knowledgeReuse.selected;
    assert.equal(selected.match,"restoration-transport");
    assert.deepEqual(selected.learnedSources.map(x=>x.record),[key]);
    assert.equal(selected.restorationTransport.coordinates,c.coordinates);
    assert.equal(selected.restorationTransport.inputCoordinates,0);
    assert.equal(selected.restorationTransport.receivingInputs,c.inputs);
    assert.equal(r.preview.taskGoals.status,"proven");assert.equal(r.preview.status,"proven");
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.status,"reused");
    assert.equal(accepted.learnedKnowledge.checks,0);
    assert.equal(accepted.learnedKnowledge.inserted,0);
    assert.deepEqual((await s.run({expectedRevision:1,function:c.name,arguments:c.args})).value,c.value);
    assert.equal(records(research).length,1);
  });
  noPrograms(research);
  research.reviewKnowledge({target:key,state:"discarded",reason:"Review transported law"});
  await session(cases[0].source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1});
    assert.equal(r.knowledgeReuse?.selected,undefined);
  });
});

test("record observations project back to scalar laws and preserve input slot roles across reorderings",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const key=await learnRestoration(
    "fn bound(p:record(low:int,high:int,tag:text),x:int)->record(n:int,tag:text) requires p.low<=p.high ensures result.n>=p.low ensures result.n<=p.high=record(n:x,tag:p.tag);",research);
  const source="fn scalar(hi:int,enabled:bool,x:int,lo:int)->int requires lo<=hi ensures hi>=result && lo<=result=x;";
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.knowledgeReuse.selected.match,"restoration-transport");
    assert.equal(r.knowledgeReuse.selected.restorationTransport.inputCoordinates,2);
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[key]);
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.checks,0);
    for(const [x,value] of [[-7,"3"],[5,"5"],[17,"11"]])
      assert.equal((await s.run({expectedRevision:1,function:"scalar",arguments:{hi:11,enabled:true,x,lo:3}})).value,value);
  });
  // Distinct low and high roles cannot be merged merely because they
  // have the same type; the admission must still hold after transport.
  await session(source.replace(" requires lo<=hi",""),research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:8});
    assert.notEqual(r.status,"solution");
    assert.equal(r.knowledgeReuse?.selected,undefined);
  });
  assert.equal(records(research).length,1);
});

test("transport composes different input supports and certifies the new minimal coordinate relation",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const low=await learnRestoration("fn low(x:int)->int ensures result>=0=x;",research);
  const high=await learnRestoration("fn high(x:int,cap:int)->int ensures result<=cap=x;",research);
  const source="fn both(p:record(cap:int,tag:text),x:int)->record(n:int,tag:text) requires p.cap>=0 ensures result.n>=0 ensures result.n<=p.cap=record(n:x,tag:p.tag);";
  let composite;
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxTopologySteps:256});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.knowledgeReuse.selected.match,"restoration-transport");
    assert.equal(r.knowledgeReuse.selected.restorationTransport.composedCoordinates,1);
    assert.equal(r.knowledgeReuse.selected.restorationTransport.steps,2);
    assert.deepEqual(new Set(r.knowledgeReuse.selected.learnedSources.map(x=>x.record)),new Set([low,high]));
    assert.equal(r.preview.status,"proven");assert.equal(r.preview.taskGoals.status,"proven");
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.inserted,1);
    assert.equal(accepted.learnedKnowledge.checks,2);
    composite=accepted.learnedKnowledge.records[0];
    const body=research.get(composite).body;
    assert.deepEqual(body.inputTypes,["int"]);
    assert.equal(body.resultType,"int");
    assert.ok(body.admission.nodes.length>1);
    assert.equal(await verifyRestorationRecipe(body),true);
    assert.deepEqual((await s.run({expectedRevision:1,function:"both",arguments:{p:{cap:7,tag:"kept"},x:99}})).value,{n:"7",tag:"kept"});
  });
  assert.equal(records(research).length,3);
  const remote=openEvolutionStore(path.join(f.root,"remote"));
  assert.equal((await remote.importBundle(research.exportBundle(composite))).knowledgeChecked,1);
  await session("fn other(c:int,flag:bool,x:int)->int requires c>=0 ensures result>=0 && c>=result=x;",remote,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxIterations:1,maxTopologySteps:32});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.knowledgeReuse.selected.match,"restoration-transport");
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[composite]);
    assert.equal(r.knowledgeReuse.selected.restorationTransport.composedCoordinates,undefined);
    assert.equal((await s.accept({expectedRevision:0,id:r.preview.id})).learnedKnowledge.checks,0);
  });
  assert.equal(records(remote).length,1);noPrograms(remote);
});

test("one law can bind distinct mathematical coordinates in a conjunction without conflating them",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const key=await learnRestoration("fn low(x:int,bound:int)->int ensures result>=bound=x;",research);
  const source="fn both(a:int,b:int,x:int,tag:text)->int ensures result>=a ensures result>=b=x;";
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxTopologySteps:256});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.knowledgeReuse.selected.match,"restoration-transport");
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[key]);
    assert.equal(r.knowledgeReuse.selected.restorationTransport.steps,2);
    assert.equal(r.knowledgeReuse.selected.restorationTransport.inputCoordinates,2);
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.inserted,1);
    for(const [a,b,x,value] of [[7,3,0,"7"],[3,7,0,"7"],[3,7,10,"10"]])
      assert.equal((await s.run({expectedRevision:1,function:"both",arguments:{a,b,x,tag:"kept"}})).value,value);
  });
});

test("coupled result coordinates and unrepresented source admission are not mistaken for independent laws",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  await learnRestoration("fn low(x:int)->int ensures result>=0=x;",research);
  await session("fn pair(x:int)->record(a:int,b:int) ensures result.a>=0 ensures result.a<=result.b=record(a:x,b:x-1);",research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:4});
    assert.equal(r.knowledgeReuse?.selected?.match==="restoration-transport",false);
  });
  const other=openEvolutionStore(path.join(f.root,"other"));
  await learnRestoration("fn bounded(x:int,cap:int)->int requires cap>=0 ensures result>=0 ensures result<=cap=x;",other);
  await session("fn impossible(p:record(cap:int,tag:text),x:int)->record(n:int,tag:text) ensures result.n>=0 ensures result.n<=p.cap=record(n:x,tag:p.tag);",other,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:8});
    assert.notEqual(r.status,"solution");assert.equal(r.knowledgeReuse?.selected,undefined);
  });
});

test("Boolean relations transport through products without coercing integer coordinates",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const key=await learnRestoration("fn enabled(x:bool)->bool ensures result==true=x;",research);
  await session("fn status(n:int,enabled:bool,tag:text)->record(ok:bool,tag:text) ensures result.ok==true=record(ok:enabled,tag:tag);",research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.knowledgeReuse.selected.match,"restoration-transport");
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[key]);
    assert.equal((await s.accept({expectedRevision:0,id:r.preview.id})).learnedKnowledge.checks,0);
    assert.deepEqual((await s.run({expectedRevision:1,function:"status",arguments:{n:7,enabled:false,tag:"kept"}})).value,{ok:true,tag:"kept"});
  });
  await session("fn positive(x:int)->int ensures result==1=x;",research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1});
    assert.equal(r.knowledgeReuse?.selected,undefined);
  });
  assert.equal(records(research).length,1);
});

test("semantic predicate identities share exact integer and Boolean laws without changing source syntax",()=>{
  const view=expression=>semanticInterfaceView(graph("fn f(x:int,y:int,flag:bool)->int ensures "+expression+"=x;").functions[0].ensures);
  const equivalents=[
    ["result>=0","2*result>=-1","result+5>4","!(result<0)","result+x-x>=0",
      "(result+1)*(result+1)>=result*result+1","(result>=0 && flag) || (result>=0 && !flag)"],
    ["result==x","result>=x && result<=x","2*(result-x)==0"],
    ["result>=3","result>=3 && result>=2","!(result<3 || result<2)"],
    ["result*result<=x*x","(result+1)*(result+1)<=x*x+2*result+1"],
    ["result>=0 && (flag || x>=3)","(result>=0 && flag) || (result>=0 && x>=3)"],
    ["true","x<=3 || x>=2","flag || !flag"],
    ["false","x>=4 && x<=2","flag && !flag","2*x==1"]
  ];
  const keys=new Set();
  for(const expressions of equivalents){
    const expected=view(expressions[0]).key;
    assert.ok(!keys.has(expected),expressions[0]);keys.add(expected);
    for(const expression of expressions)assert.equal(view(expression).key,expected,expression);
  }
  assert.notEqual(view("2*result>=1").key,view("result>=0").key);
  assert.notEqual(view("x*x<=4").key,view("x*x<4").key);
  assert.notEqual(view("result>=x").key,view("result>=y").key);
  const reduced=view("(result>=0 && flag) || (result>=0 && !flag)");
  assert.equal(reduced.terms.length,1);
  assert.equal(JSON.stringify(reduced.terms),JSON.stringify(view("result>=0").terms));
  // A tiny work budget is an index miss, not an unsupported proof.
  const terms=graph("fn f(x:int)->int ensures 2*result>=-1=x;").functions[0].ensures;
  assert.ok(semanticInterfaceView(terms,{maxWork:1}).key);
});

test("semantic predicate normalization preserves actual values across generated arithmetic and logical expressions",()=>{
  let state=0x328ac671;
  const random=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>8)%n;};
  const atom=()=>["result","x","y","0","1","-1","2","-2"][random(8)];
  const integer=d=>{
    if(!d)return atom();
    const a=integer(d-1);
    if(random(4)===0)return "(-"+a+")";
    return "("+a+["+", "-", "*"][random(3)]+integer(d-1)+")";
  };
  const predicate=d=>{
    if(!d)return random(4)===0?"flag":"("+integer(2)+["<","<=",">",">=","==","!="][random(6)]+integer(2)+")";
    const a=predicate(d-1);
    return random(3)===0?"!("+a+")":"("+a+(random(2)?" && ":" || ")+predicate(d-1)+")";
  };
  const keys=new Map();
  for(let i=0;i<144;i++){
    const expression=predicate(2);
    const roots=graph("fn f(x:int,y:int,flag:bool)->int ensures "+expression+"=x;").functions[0].ensures;
    const view=semanticInterfaceView(roots),values=[];
    for(let x=-2n;x<=2n;x++)for(let y=-2n;y<=2n;y++)for(const flag of [false,true]){
      const env=new Map([["x",x],["y",y],["result",x-y],["flag",flag]]);
      const expected=roots.every(e=>evaluateNative(e,env));
      assert.equal(view.terms.every(e=>evaluateNative(e,env)),expected,expression);
      values.push(expected);
    }
    if(keys.has(view.key))assert.deepEqual(values,keys.get(view.key),expression);
    else keys.set(view.key,values);
  }
  const program=graph("fn p(x:int)->bool requires x>=0=true; fn a(x:int)->bool=x>=0 && p(x); fn b(x:int)->bool=p(x) && x>=0;");
  const a=[program.functions.find(f=>f.name==="a").body],b=[program.functions.find(f=>f.name==="b").body];
  const first=semanticInterfaceView(a),second=semanticInterfaceView(b);
  assert.equal(first.terms,a);assert.equal(second.terms,b);
  assert.notEqual(first.key,second.key,"partial evaluation order is observable");
});

test("equivalent integer formulas and eliminated coordinates reuse one historical mathematical record",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const key=await learnRestoration("fn f(x:int)->int ensures result>=0=x;",research);
  const cases=[
    ["fn g(n:int)->int ensures 2*result>=-1=n-7;","g",{n:2},"0"],
    ["fn g(n:int)->int ensures result*result+2*result>=result*result=n-7;","g",{n:2},"0"],
    ["fn g(n:int)->int ensures result+n-n>=0=n;","g",{n:-2},"0"],
    ["fn g(tag:text,n:int,flag:bool)->record(v:int,note:text) ensures !(result.v+3<3)=record(v:n,note:tag);",
      "g",{tag:"kept",n:-2,flag:true},{v:"0",note:"kept"}],
    ["fn g(n:int,flag:bool)->int ensures (result>=0 && flag) || (result>=0 && !flag)=n;",
      "g",{n:-2,flag:false},"0"]
  ];
  for(const [source,name,args,value] of cases)await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxTopologySteps:256});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.ok(["restoration","restoration-transport"].includes(r.knowledgeReuse.selected.match));
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[key]);
    assert.equal(r.preview.status,"proven");assert.equal(r.preview.taskGoals.status,"proven");
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.checks,0);
    assert.equal(accepted.learnedKnowledge.inserted,0);
    assert.deepEqual((await s.run({expectedRevision:1,function:name,arguments:args})).value,value);
  });
  assert.equal(records(research).length,1);
  await session("fn different(n:int)->int ensures 2*result>=1=n;",research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:8});
    assert.equal(r.knowledgeReuse?.selected,undefined);
    assert.equal(r.status,"solution");
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"different",arguments:{n:0}})).value,"1");
  });
  assert.equal(records(research).length,2);
});

test("semantic equality and stronger proportional admission retain the same learned relation",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const eq=await learnRestoration("fn exact(x:int)->int ensures result==x+1=x;",research);
  await session("fn same(n:int)->int ensures 2*(result-n)>=2 ensures result-n<2=n;",research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[eq]);
    assert.equal((await s.accept({expectedRevision:0,id:r.preview.id})).learnedKnowledge.checks,0);
    assert.equal((await s.run({expectedRevision:1,function:"same",arguments:{n:-8}})).value,"-7");
  });
  const bounded=await learnRestoration("fn cap(x:int,high:int)->int requires high>=0 ensures result>=0 ensures result<=high=x;",research);
  await session("fn stronger(n:int,high:int)->int requires 2*high>=3 ensures 3*result>=-2 ensures !(result-high>0)=n;",research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[bounded]);
    assert.equal((await s.accept({expectedRevision:0,id:r.preview.id})).learnedKnowledge.checks,0);
    assert.equal((await s.run({expectedRevision:1,function:"stronger",arguments:{n:11,high:5}})).value,"5");
  });
  await session("fn weaker(n:int,high:int)->int requires 2*high>=-2 ensures 3*result>=-2 ensures !(result-high>0)=n;",research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:8});
    assert.notEqual(r.status,"solution");
    assert.equal(r.knowledgeReuse?.selected,undefined);
  });
  assert.equal(records(research).length,2);
});

test("semantic clause composition combines algebraically different bounds, then reuses the composite",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const low=await learnRestoration("fn low(x:int)->int ensures result>=0=x;",research);
  const high=await learnRestoration("fn high(x:int)->int ensures result<=10=x;",research);
  let composite;
  await session("fn both(n:int)->int ensures 2*result>=-1 ensures !(3*(result-10)>2)=n;",research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxTopologySteps:256});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.equal(r.knowledgeReuse.selected.match,"restoration-composition");
    assert.deepEqual(new Set(r.knowledgeReuse.selected.learnedSources.map(x=>x.record)),new Set([low,high]));
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.inserted,1);
    composite=accepted.learnedKnowledge.records[0];
  });
  await session("fn other(n:int,flag:bool)->int ensures !(result<0 || result>10)=n;",research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxIterations:1,maxTopologySteps:32});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[composite]);
    assert.equal((await s.accept({expectedRevision:0,id:r.preview.id})).learnedKnowledge.checks,0);
    assert.equal((await s.run({expectedRevision:1,function:"other",arguments:{n:20,flag:false}})).value,"10");
  });
  assert.equal(records(research).length,3);
});

test("equivalent unaccepted compositions share the same disposable topology search",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const low=await learnRestoration("fn low(x:int)->int ensures result>=0=x;",research);
  const high=await learnRestoration("fn high(x:int)->int ensures result<=10=x;",research);
  const cases=[
    "fn first(x:int)->int ensures result>=0 ensures result<=10=x;",
    "fn second(n:int)->int ensures 2*result>=-1 ensures 3*result<33=n;"
  ];
  for(let i=0;i<cases.length;i++)await session(cases[i],research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxTopologySteps:i?1:256});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.equal(r.knowledgeReuse.selected.match,"restoration-composition");
    assert.deepEqual(new Set(r.knowledgeReuse.selected.learnedSources.map(x=>x.record)),new Set([low,high]));
    const work=r.knowledgeReuse.selected.restorationComposition.searchWork;
    if(i)assert.equal(work,0);else assert.ok(work>0);
    assert.equal(r.preview.status,"proven");
  });
  assert.equal(records(research).length,2);
});

test("hybrid repair synthesizes only the uncovered component and learns only its new law",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const low=await learnRestoration("fn low(x:int)->int ensures result>=0=x;",research);
  const source="fn f(x:int)->int ensures result>=0=x; fn g(x:int)->int ensures result>=5=f(x)+5; fn h(x:int)->int ensures result<=17=x;";
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxSites:2});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.equal(r.candidatesTried,1);assert.equal(r.candidateSites,0);
    assert.equal(r.knowledgeReuse.selected.match,"hybrid-composition");
    assert.deepEqual(r.knowledgeReuse.selected.completion,{generatedFunctions:["h"],reusedFunctions:["f"],missingRoles:2});
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[low]);
    assert.deepEqual(r.preview.editedFunctions,["f","h"]);
    assert.equal(r.preview.status,"proven");assert.equal(r.preview.taskGoals.status,"proven");
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.checks,1);
    assert.equal(accepted.learnedKnowledge.inserted,1);
    assert.equal(accepted.learnedKnowledge.reused,1);
    for(const [name,x,value] of [["f",-9,"0"],["g",-9,"5"],["h",30,"17"],["h",4,"4"]])
      assert.equal((await s.run({expectedRevision:1,function:name,arguments:{x}})).value,value);
  });
  assert.equal(records(research).length,2);noPrograms(research);
});

test("a rejected dependent observation refines a hybrid patch without resynthesizing its known components",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const low=await learnRestoration("fn low(x:int)->int ensures result>=0=x;",research);
  const source="fn f(x:int)->int ensures result>=0=x; fn g(x:int)->int ensures result>=1=f(x); fn h(x:int)->int ensures result<=17=x;";
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:6,maxReuseCandidates:4});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.equal(r.candidatesTried,2);assert.equal(r.candidateSites,0);
    assert.equal(r.attempts[0].status,"sample-rejected");
    assert.equal(r.attempts[0].sample.function,"g");
    assert.deepEqual(r.attempts[0].sites.map(x=>x.function),["f","h"]);
    assert.deepEqual(r.attempts[1].sites.map(x=>x.function),["f","h","g"]);
    assert.equal(r.knowledgeReuse.selected.match,"hybrid-composition");
    assert.deepEqual(r.knowledgeReuse.selected.completion.generatedFunctions,["h","g"]);
    assert.deepEqual(r.knowledgeReuse.selected.completion.reusedFunctions,["f"]);
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[low]);
    assert.equal(r.preview.status,"proven");assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal((await s.accept({expectedRevision:0,id:r.preview.id})).revision,1);
    for(const [name,x,value] of [["f",-7,"0"],["g",0,"1"],["g",3,"3"],["h",30,"17"]])
      assert.equal((await s.run({expectedRevision:1,function:name,arguments:{x}})).value,value);
  });
  noPrograms(research);
});

test("hybrid product restoration constructs one missing abstract law for many coordinates and reuses it after publication",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const low=await learnRestoration("fn low(x:int)->int ensures result>=0=x;",research);
  const source="fn f(x:int,tag:text)->record(a:int,b:int,c:int,d:int,tag:text) "+
    "ensures result.a>=0 ensures result.b<=17 ensures result.c<=17 ensures result.d>=0="+
    "record(a:x,b:x,c:x+1,d:x-1,tag:tag);";
  let upper;
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxTopologySteps:512});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.equal(r.knowledgeReuse.selected.match,"restoration-transport");
    const transport=r.knowledgeReuse.selected.restorationTransport;
    assert.equal(transport.coordinates,4);assert.equal(transport.reusedCoordinates,2);
    assert.equal(transport.generatedCoordinates,2);assert.equal(transport.generatedLaws,1);
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[low]);
    assert.equal(r.candidateSites,0);assert.equal(r.preview.status,"proven");
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.checks,1);assert.equal(accepted.learnedKnowledge.inserted,1);
    upper=accepted.learnedKnowledge.records.find(id=>id!==low);
    const law=research.get(upper).body;
    assert.equal(law.resultType,"int");assert.deepEqual(law.inputTypes,[]);
    assert.equal(await verifyRestorationRecipe(law),true);
    for(const [x,value] of [[-4,{a:"0",b:"-4",c:"-3",d:"0",tag:"kept"}],
      [30,{a:"30",b:"17",c:"17",d:"29",tag:"kept"}]])
      assert.deepEqual((await s.run({expectedRevision:1,function:"f",arguments:{x,tag:"kept"}})).value,value);
  });
  // The same resident mixed recipe must give way to the now learned law.
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.deepEqual(new Set(r.knowledgeReuse.selected.learnedSources.map(x=>x.record)),new Set([low,upper]));
    assert.equal(r.knowledgeReuse.selected.restorationTransport.generatedCoordinates,undefined);
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.checks,0);assert.equal(accepted.learnedKnowledge.inserted,0);
  });
  assert.equal(records(research).length,2);noPrograms(research);
});

test("hybrid completion respects explicit site budgets and never learns a partially satisfied task",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const low=await learnRestoration("fn low(x:int)->int ensures result>=0=x;",research);
  const source="fn f(x:int)->int ensures result>=0=x; fn h(x:int)->int ensures result<=17=x;";
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxSites:1,maxCandidates:4});
    assert.notEqual(r.status,"solution");
    assert.equal(r.knowledgeReuse?.selected,undefined);
  });
  await session("fn f(x:int)->int ensures result>=0=x; fn h(x:int)->int ensures result<=x ensures result>x=x;",research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:5});
    assert.notEqual(r.status,"solution");
    assert.equal(r.knowledgeReuse?.selected,undefined);
  });
  assert.deepEqual(records(research).map(x=>x.id),[low]);noPrograms(research);
});

test("repair planning shares recognized requests and forgets search misses when the learned journal changes",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const low=await learnRestoration("fn low(x:int)->int ensures result>=0=x;",research);
  const source=Array.from({length:6},(_,i)=>"fn f"+i+"(x:int)->int ensures result"+
    (i<4?">=0":"<="+(17+i))+"=x-"+(i+1)+";").join("\n");
  const run=()=>session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxTopologySteps:512});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.equal(r.preview.status,"proven");assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.knowledgeReuse.selected.match,"hybrid-composition");
    return r.knowledgeReuse.selected;
  });
  const first=await run(),second=await run();
  assert.deepEqual(first.restorationEconomy,{recognized:3,requestHits:3,negativeHits:0,searchWork:0});
  assert.deepEqual(second.restorationEconomy,{recognized:0,requestHits:6,negativeHits:2,searchWork:0});
  assert.deepEqual(second.completion.generatedFunctions,["f4","f5"]);
  const upper=await learnRestoration("fn upper(x:int)->int ensures result<=21=x;",research);
  const added=await run();
  assert.equal(added.restorationEconomy.negativeHits,0);
  assert.deepEqual(added.completion.generatedFunctions,["f5"]);
  assert.deepEqual(new Set(added.learnedSources.map(x=>x.record)),new Set([low,upper]));
  research.reviewKnowledge({target:upper,state:"discarded",reason:"Review a previously applicable law"});
  const withdrawn=await run(),again=await run();
  assert.deepEqual(withdrawn.completion.generatedFunctions,["f4","f5"]);
  assert.deepEqual(withdrawn.learnedSources.map(x=>x.record),[low]);
  assert.equal(again.restorationEconomy.negativeHits,2);
  research.reviewKnowledge({target:upper,state:"active",reason:"Reconsider the prior review"});
  const restored=await run();
  assert.equal(restored.restorationEconomy.negativeHits,0);
  assert.deepEqual(restored.completion.generatedFunctions,["f5"]);
  assert.deepEqual(new Set(restored.learnedSources.map(x=>x.record)),new Set([low,upper]));
  assert.equal(records(research).length,2);noPrograms(research);
});

test("a budget-truncated knowledge search does not become a durable or resident negative match",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const low=await learnRestoration("fn low(x:int)->int ensures result>=0=x;",research);
  const high=await learnRestoration("fn high(x:int)->int ensures result<=17=x;",research);
  const source="fn f(x:int)->int ensures result>=0 ensures result<=17=x;";
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:4,maxTopologySteps:1});
    assert.equal(r.knowledgeReuse?.selected,undefined);
    assert.equal(r.status,"solution");
  });
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:1,maxTopologySteps:512});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.equal(r.knowledgeReuse.selected.match,"restoration-composition");
    assert.equal(r.knowledgeReuse.selected.restorationEconomy.negativeHits,0);
    assert.deepEqual(new Set(r.knowledgeReuse.selected.learnedSources.map(x=>x.record)),new Set([low,high]));
    assert.equal(r.preview.status,"proven");
  });
  assert.equal(records(research).length,2);noPrograms(research);
});

test("universal proofs assembled during repair certify only the new journal laws without another solver",async t=>{
  const f=fixture(t),research=openEvolutionStore(f.dir);
  const known=await learnRestoration("fn low(x:int)->int ensures result>=0=x;",research);
  const source=Array.from({length:12},(_,i)=>"fn f"+i+"(x:int)->int ensures result"+
    (i<10?">=0":"<="+(17+i))+"=x-"+(i+1)+";").join("\n");
  await session(source,research,async s=>{
    const r=await s.repair({expectedRevision:0,maxCandidates:16,maxSites:12,maxTopologySteps:1024});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.equal(r.knowledgeReuse.selected.match,"hybrid-composition");
    assert.equal(r.preview.status,"proven");assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.taskGoals.checked,6);
    assert.equal(r.preview.taskGoals.universalReused,18);
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.checks,2);
    assert.equal(accepted.learnedKnowledge.proofReused,2);
    assert.equal(accepted.learnedKnowledge.inserted,2);
    assert.ok(accepted.learnedKnowledge.records.includes(known));
    assert.equal((await s.run({expectedRevision:1,function:"f0",arguments:{x:-99}})).value,"0");
    assert.equal((await s.run({expectedRevision:1,function:"f11",arguments:{x:99}})).value,"28");
  });
  assert.equal(records(research).length,3);noPrograms(research);
});
