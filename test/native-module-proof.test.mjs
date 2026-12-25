import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../src/zero-dep-mcp-client.mjs";
import {openNativeProgramJournal} from "../src/native-program-journal.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {compileNativeModules} from "../src/native-source.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {prepareNativeModuleCohort} from "../src/native-module-cohort.mjs";
import {verifyNativeModuleProofReceipt} from "../src/native-program-journal.mjs";
import {migrateNativeStore} from "../src/native-store.mjs";
import {hashObject} from "../src/snapshot.mjs";

function fixture(t,schema=nativeGraphSchema){
  const scratch=mkdtempSync(join(tmpdir(),"gs-module-proof-test-"));
  t.after(()=>rmSync(scratch,{recursive:true,force:true}));
  const dir=join(scratch,"store"),open=()=>openNativeProgramJournal(dir,{autoCompact:false,indexCheckpointMinRecords:1});
  const store=open();
  const {program,moduleLayout}=compileNativeModules([{path:"core.gs",source:"fn inc(x:int)->int=x+1;"}],{schema});
  const g=store.initialize(program,{moduleLayout});
  const commits=()=>readdirSync(join(dir,"commits")).sort().filter(x=>x.endsWith(".json"))
    .map(x=>readFileSync(join(dir,"commits",x),"utf8"));
  return {scratch,dir,store,open,g,commits};
}
const variable=name=>({op:"var",name}),literal=value=>({op:"literal",value:String(value),type:"int"});
const add=(a,b)=>({op:"add",args:[a,b]});
const equality=(a,b)=>({op:"eq",args:[a,b]});
function request(g,name="next",n=3,code=n-1){
  return {expectedRevision:g.revision,expectedRoot:g.root,
    modules:[{path:"agents/"+name+".gs",source:"fn "+name+"(x:int)->int=inc(x)+"+code+";",dependsOn:["core.gs"]}],
    goals:[{function:name,domain:"inputs",ensures:[equality(variable("after.result"),add(variable("arg.x"),literal(n)))]}]};
}
const publish=(req,p)=>({...req,publish:true,expectedCandidate:p.semanticHash,expectedGoalsHash:p.goalsHash,
  expectedOwnership:p.ownership,expectedReleaseIntent:p.releaseIntent});
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
async function client(t,fx,name){
  const c=new Client({name,version:"1"});
  t.after(()=>c.close());
  await c.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-store",fx.dir,
    "--proof-cache",join(fx.scratch,"proof"),"--evolution-store",join(fx.scratch,"evolution")],
    env:{GS_CODE_EVOLUTION_PEERS:"[]",GS_CODE_EVOLUTION_KNOWLEDGE_PEERS:"[]",GS_CODE_EVOLUTION_KNOWLEDGE_CATALOG:""}}));
  return (op,args)=>c.callTool({name:op,arguments:args},undefined,{timeout:45000});
}
function toolResult(r){
  assert.notEqual(r.isError,true,JSON.stringify(r.content));
  return r.structuredContent;
}

test("proof first, then exact typed goal + new owner + acceptance receipt at one native revision",async t=>{
  const f=fixture(t),{store:s,g}=f,session=await createNativeEditSession({store:s,solver:"native",proofSpace:false});
  t.after(()=>session.close());
  const req=request(g),before=f.commits();
  await assert.rejects(session.verifyModules({...req,expectedRoot:"0".repeat(64)}),/pinned parent root mismatch/);
  await assert.rejects(session.verifyModules({...req,publish:true}),/requires exact candidate/);
  await assert.rejects(session.verifyModules({...req,goals:[{...req.goals[0],function:"inc"}]}),/appended declaration/);
  await assert.rejects(session.verifyModules({...req,goals:[{...req.goals[0],domain:"baseline"}]}),/domain inputs/);
  await assert.rejects(session.verifyModules({...req,goals:[{...req.goals[0],
    ensures:[equality(variable("after.result"),variable("before.result"))]}]}),/cannot reference before.result/);
  const erroneous=await session.verifyModules(request(g,"next",3,3));
  assert.equal(erroneous.status,"unproven-module-goal");assert.ok(erroneous.goals.some(goal=>goal.status==="failed"&&goal.counterexample));
  const noWitness=await session.verifyModules({...req,goals:[{...req.goals[0],when:{op:"literal",value:false}}]});
  assert.equal(noWitness.status,"unproven-module-goal");
  assert.deepEqual(f.commits(),before);
  const checked=await session.verifyModules(req);assert.equal(checked.status,"verified");
  assert.equal(checked.replay.status,"verified");
  assert.equal(checked.receipt.schema,"gs-code/native-ownership-publication-v1");
  assert.equal(checked.releaseIntent,hashObject(checked.receipt));
  assert.equal(checked.activeGoals.status,"not-required");
  assert.equal(s.agentMemory().get(checked.receipt.acceptance.handoffId),undefined);
  assert.deepEqual(f.commits(),before);
  await assert.rejects(session.verifyModules({...publish(req,checked),expectedReleaseIntent:"9".repeat(64)}),/release intent identity mismatch/);
  await assert.rejects(session.verifyModules({...publish(req,checked),expectedReleaseIntent:undefined}),/exact candidate.*release intent/);
  await assert.rejects(session.verifyModules({...publish(req,checked),expectedOwnership:"0".repeat(64)}),/identity mismatch/);
  await assert.rejects(session.verifyModules(publish({...req,goals:request(g,"next",9).goals},checked)),/identity mismatch/);
  const pair=prepareNativeModuleCohort(req.modules,{baseline:s.head().program,moduleLayout:s.moduleLayout(0)});
  for(const counterfeit of [
    change=>{change.acceptance.moduleProof.certificates[0].obligationHash="0".repeat(64);},
    change=>{change.acceptance.moduleProof.programSchema="gs-code/native-wrong";},
    change=>{delete change.acceptance.moduleProof.activeGoals;},
    change=>{change.acceptance.moduleProof.activeGoals.count=1;},
    change=>{change.ownerLayoutHash="0".repeat(64);},
    change=>{change.resultSemanticHash="0".repeat(64);},
    change=>{change.acceptance.moduleProof.activeGoals.lifecycleHash="0".repeat(64);}
  ]){
    const forged=structuredClone(checked.receipt);counterfeit(forged);
    assert.throws(()=>s.commit(0,pair.program,forged,{moduleLayout:pair.moduleLayout}),
      /independent certificate rejected|does not identify|active goals evidence|publication envelope/);
  }
  assert.deepEqual(f.commits(),before);

  const outcome=await session.verifyModules(publish(req,checked));
  assert.equal(outcome.status,"accepted");assert.equal(outcome.revision,1);assert.equal(outcome.semanticHash,checked.semanticHash);
  assert.equal(f.commits().length,before.length+1);
  assert.equal(s.moduleLayoutRevision(1),1);assert.equal(s.moduleLayoutRevision(0),0);
  const rec=s.revisionReceipt(1),original=s.revisionAcceptanceReceipt(1);
  assert.deepEqual(rec,checked.receipt);assert.deepEqual(rec,outcome.receipt);
  assert.deepEqual(original,rec.acceptance);
  assert.equal(original.handoffId,outcome.handoffId);
  assert.equal(s.ownershipPublicationStatus().firstRevision,1);
  assert.equal(s.handoffStates([outcome.handoffId]).get(outcome.handoffId).state,"integrated");
  assert.equal(verifyNativeModuleProofReceipt(original,s.checkout(0),s.checkout(1),s.moduleLayout(1),{fenced:true}).status,"verified");
  const replay=await session.moduleProofReceipt({revision:1});
  assert.equal(replay.replay.status,"verified");assert.equal(replay.root,outcome.root);
  s.compact();
  const cold=f.open();t.after(()=>cold.close());
  assert.deepEqual(cold.revisionReceipt(1),rec);
  const copy=join(f.scratch,"migrated");
  assert.equal(migrateNativeStore(f.dir,copy).migratedRevisions,2);
  const migration=openNativeProgramJournal(copy,{autoCompact:false});t.after(()=>migration.close());
  assert.equal(verifyNativeModuleProofReceipt(migration.revisionAcceptanceReceipt(1),migration.checkout(0),migration.checkout(1),migration.moduleLayout(1),{fenced:true}).status,"verified");
});

test("two independently verified MCP writers at one pin leave exactly one owner and checked receipt",async t=>{
  const f=fixture(t),a=await client(t,f,"writer-A"),b=await client(t,f,"writer-B");
  t.after(()=>f.store.close());
  const verify="gs_native_verify_modules",prove="gs_native_module_proof";
  const requests=[request(f.g,"left",7),request(f.g,"right",8)];
  const peers=[a,b];
  const checked=(await Promise.all(peers.map((call,i)=>call(verify,requests[i])))).map(toolResult);
  assert.deepEqual(checked.map(x=>x.status),["verified","verified"]);
  const receipts=await Promise.all(peers.map((call,i)=>call(verify,publish(requests[i],checked[i]))));
  const wins=receipts.flatMap((r,i)=>r.isError?[]:[{i,result:r.structuredContent}]);
  assert.equal(wins.length,1,JSON.stringify(receipts));
  assert.equal(wins[0].result.status,"accepted");assert.equal(wins[0].result.revision,1);
  const loser=1-wins[0].i;
  assert.match(JSON.stringify(receipts[loser].content),/stale/i);
  const observed=toolResult(await peers[loser](prove,{revision:1}));
  assert.equal(observed.replay.status,"verified");
  const s=f.store,paths=s.moduleLayout(1).modules.map(m=>m.path);
  assert.deepEqual(paths,["core.gs",requests[wins[0].i].modules[0].path]);
  assert.deepEqual(s.moduleLayout(0).modules.map(m=>m.path),["core.gs"]);
  assert.equal(s.stats().revisions,2);
  assert.equal(s.revisionAcceptanceReceipt(1).moduleProof.candidate,checked[wins[0].i].semanticHash);
  assert.notEqual(s.revisionAcceptanceReceipt(1).moduleProof.candidate,checked[loser].semanticHash);
});

test("verified cohort does not silently translate a legacy program into graph schema",async t=>{
  const f=fixture(t,"gs-code/native-v0");
  const session=await createNativeEditSession({store:f.store,solver:"native",proofSpace:false});
  t.after(()=>session.close());
  await assert.rejects(session.verifyModules(request(f.g)),/schema/i);
  assert.equal(f.store.stats().revisions,1);
});

test("verified addition honors existing active goals and nests evidence in the original lifecycle",async t=>{
  const {store:s,g}=fixture(t);
  const session=await createNativeEditSession({store:s,solver:"native",proofSpace:false});
  t.after(()=>session.close());
  const task=await session.defineTask({expectedRevision:g.revision,goals:["inc = x+1"]});
  await session.updateGoals({expectedRevision:g.revision,goalChanges:{activate:[task.taskId]}});
  const pin=s.head();
  assert.equal(pin.revision,1);assert.equal(s.activeGoals(1).items[0].taskId,task.taskId);
  const req=request(pin),checked=await session.verifyModules(req);
  const accepted=await session.verifyModules(publish(req,checked));
  assert.equal(accepted.status,"accepted");assert.equal(accepted.revision,2);
  const rec=s.revisionReceipt(2);
  assert.equal(rec.schema,"gs-code/native-ownership-publication-v1");
  assert.match(rec.acceptance.schema,/^gs-code\/native-goal-lifecycle-v/);
  assert.equal(rec.acceptance.acceptance.moduleProof.baseRevision,1);
  assert.equal(rec.acceptance.acceptance.moduleProof.activeGoals.status,"proven");
  assert.equal(rec.acceptance.acceptance.moduleProof.activeGoals.count,1);
  assert.deepEqual(accepted.receipt,checked.receipt);
  assert.equal(s.activeGoals(2).items[0].taskId,task.taskId);
  assert.equal((await session.moduleProofReceipt({revision:2})).replay.status,"verified");
});
