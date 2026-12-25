import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,statSync,writeFileSync,readFileSync,existsSync,unlinkSync,mkdirSync,copyFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {createInterface} from "node:readline";
import {fileURLToPath} from "node:url";
import {createNativeApplicationHost} from "../src/native-application-host.mjs";
import {createNativeHttpServer} from "../src/native-http.mjs";
import {openNativeStateStore,evolveNativeStateStore,prepareNativeStateStoreEvolution} from "../src/native-state-store.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {acquireNativeStateIntent} from "../src/native-state-intent.mjs";
import {nextGeneration,lockApplicationGeneration,bindApplicationGeneration} from "../src/native-application-publication.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {validateNativeStateEvolutionOrigin} from "../src/native-state.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
const workspace=t=>{const dir=mkdtempSync(path.join(tmpdir(),"gs-versioned-app-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;};
const source="state count:int=0; state history:ints; invariant before.count>=0; "+
  "view doubled:int=state.count*2; op add(n:int) requires arg.n>=0 set count=before.count+arg.n;";
const evolved=source.replace("state history:ints;","state history:ints; state fee:int=3;");
const config={solver:"native",proofSpace:false};
const request=(app,n)=>{const pin=app.publicationIdentity();return {contractHash:app.contract.contractHash,
  expectedRevision:pin.revision,expectedStateHash:pin.stateHash,operation:"add",arguments:{n}};};
const generation=(root,v)=>path.join(root,"generations","g-"+v.generation);
function blockFiles(root){
  const blocks=path.join(root,"state-blocks");
  return new Map(readdirSync(blocks).filter(n=>/^[a-f0-9]{64}\.json$/.test(n)).map(name=>{
    const s=statSync(path.join(blocks,name),{bigint:true});
    return [name,{inode:s.dev+":"+s.ino,allocated:Number(s.blocks)*512}];
  }));
}
function physical(files){
  const inodes=new Map([...files.values()].map(f=>[f.inode,f.allocated]));
  return {inodes:inodes.size,bytes:[...inodes.values()].reduce((a,b)=>a+b,0)};
}

test("online publication includes operations admitted during proof and physically shares packed immutable data",async t=>{
  const root=workspace(t),history=Array.from({length:32768},(_,i)=>String((i*7919)%1000003)),
    options={model:source,storePath:root,initialState:{history},...config};
  let host=await createNativeApplicationHost(options);
  try{
    await assert.rejects(createNativeApplicationHost(options),/live coordinator/);
    const first=host.version(),firstDirectory=generation(root,first);
    const storage=openNativeStateStore(firstDirectory,compileNativeApplicationModel(source).state,{backend:"tree"});
    try{storage.maintain();assert.equal(storage.audit().status,"verified");}finally{storage.close();}
    const before=blockFiles(firstDirectory),oldRequest=request(host,"5"),preparing=host.upgrade(evolved);
    // The old model remains callable while the new proof is being prepared.
    assert.equal(host.invoke("apply",oldRequest).status,"applied");
    assert.equal(host.snapshot().revision,1);
    const result=await preparing;
    assert.equal(result.status,"activated");assert.equal(result.version,1);
    assert.equal(result.origin.source.revision,1);assert.equal(result.activation.revision,2);
    assert.equal(result.proof.status,"proven");
    assert.equal(result.origin.schema,"gs-code/native-state-evolution-origin-v2");
    assert.equal(result.origin.target.stateHash,result.activation.stateHash);
    assert.equal(result.evolutionExecution.flatSnapshotMaterializations,0);
    assert.equal(result.evolutionExecution.invariantsInherited,1);
    assert.equal(result.evolutionExecution.transferValidation.verifiedBlocks,before.size);
    assert.equal(result.reuse.fields,1);assert.equal(result.reuse.linked,before.size);assert.equal(result.reuse.copied,0);
    assert.deepEqual(host.snapshot().state,{count:"5",history,fee:"3"});
    const destination=generation(root,result),after=blockFiles(destination);
    assert.deepEqual(after,before);
    const combined=new Map([...before].map(([n,v])=>["old/"+n,v]).concat([...after].map(([n,v])=>["new/"+n,v])));
    assert.deepEqual(physical(combined),physical(before));
    const nextStore=openNativeStateStore(destination,compileNativeApplicationModel(evolved).state,{backend:"tree"});
    try{nextStore.maintain();assert.equal(nextStore.audit().status,"verified");}finally{nextStore.close();}
    assert.deepEqual(blockFiles(destination),before);
    t.diagnostic(JSON.stringify({cells:history.length,logicalBlocks:before.size,physical:physical(before),
      combined:physical(combined),reuse:result.reuse}));
    assert.throws(()=>host.invoke("apply",oldRequest),/contract has changed/);
    assert.equal(host.invoke("apply",request(host,"7")).status,"applied");
    const changedView=evolved.replace("state.count*2","state.count*3"),viewOnly=await host.upgrade(changedView);
    assert.equal(viewOnly.retainedState,true);assert.equal(viewOnly.generation,result.generation);
    assert.equal(viewOnly.activation.revision,3);assert.equal(host.snapshot().views.doubled,"36");
    const safe=host.version(),pin=host.publicationIdentity(),names=readdirSync(path.join(root,"generations")).sort();
    await assert.rejects(host.upgrade(changedView.replace("before.count>=0","before.count>=100")),/violates invariants/);
    assert.deepEqual(host.version(),safe);assert.deepEqual(host.publicationIdentity(),pin);
    assert.deepEqual(readdirSync(path.join(root,"generations")).sort(),names);
    host.close();host=await createNativeApplicationHost({...options,model:source});
    assert.deepEqual(host.version(),safe);assert.deepEqual(host.publicationIdentity(),pin);
    assert.equal(host.snapshot().state.count,"12");assert.equal(host.snapshot().views.doubled,"36");
    assert.equal((await host.upgrade(changedView)).status,"unchanged");
  }finally{host.close();}
});

test("live publication reuses exact independent state proofs across component addition and edits",async t=>{
  const directory=workspace(t),root=path.join(directory,"app"),proofCacheDir=path.join(directory,"proofs"),
    original="state count:int=0; invariant before.count>=0; op add(n:int) requires arg.n>=0 set count=before.count+arg.n;",
    expanded="state fee:int=7; "+original.replace("op add","invariant before.fee>=7; op add")+
      " op charge(n:int) requires arg.n>=0 set fee=before.fee+arg.n;",
    changed=expanded.replace("before.fee+arg.n;","before.fee+arg.n+1;");
  const options={model:original,storePath:root,proofCacheDir,...config};
  let host=await createNativeApplicationHost(options);
  try{
    const first=host.proof;
    assert.equal(first.checked,2);assert.equal(first.proofScopes.denseMaterialized,false);
    assert.equal(host.invoke("apply",request(host,"5")).status,"applied");
    const activated=await host.upgrade(expanded);
    assert.equal(activated.status,"activated");assert.equal(host.snapshot().state.count,"5");
    assert.equal(host.snapshot().state.fee,"7");
    assert.equal(host.proof.checked,2);assert.equal(host.proof.reused,2);
    assert.equal(activated.proof.checked,1);assert.equal(activated.proof.reused,1);
    assert.equal(activated.proof.proofScopes.inheritedInvariants,1);
    assert.equal(activated.proof.proofScopes.denseMaterialized,false);
    assert.equal(host.proof.operations[0].proofHash,first.operations[0].proofHash);
    const prior=host.proof.operations.map(o=>o.proofHash),next=await host.upgrade(changed);
    assert.equal(next.status,"activated");assert.equal(host.proof.checked,1);assert.equal(host.proof.reused,3);
    assert.equal(next.proof.checked,0);assert.equal(next.proof.reused,2);
    assert.equal(next.proof.proofScopes.inheritedInvariants,2);
    assert.equal(next.proof.proofScopes.transitionObligations,0);
    assert.equal(host.proof.operations[0].proofHash,prior[0]);assert.notEqual(host.proof.operations[1].proofHash,prior[1]);
    const pin=host.publicationIdentity();
    assert.equal(host.invoke("apply",{contractHash:host.contract.contractHash,expectedRevision:pin.revision,
      expectedStateHash:pin.stateHash,operation:"charge",arguments:{n:"3"}}).status,"applied");
    assert.deepEqual(host.snapshot().state,{fee:"11",count:"5"});
    host.close();host=await createNativeApplicationHost(options);
    assert.equal(host.proof.checked,0);assert.equal(host.proof.reused,4);
    assert.deepEqual(host.snapshot().state,{fee:"11",count:"5"});
  }finally{host.close();}
});

test("typed evolution pins lazy products, validates shared blocks once and binds the physical genesis",async t=>{
  const root=workspace(t),old="state keys:ints; state audit:record(rows:ints,active:bool); state count:int; "+
    "invariant before.count>=0; invariant ints_len(before.keys)>=0; op keep();",
    next="state rows:ints; state audit:record(rows:ints,active:bool); state count:int; state first:int; "+
    "invariant before.count>=0; invariant ints_len(before.rows)>=0; invariant before.first>=0; op keep();",
    mapping={rows:"before.keys",first:"ints_get(before.keys,0,0)"},
    values=Array.from({length:65536},(_,i)=>String(i+1)),seed={keys:values,audit:{rows:values,active:true},count:"5"},
    prepared=await prepareNativeStateStoreEvolution(old,next,{mapping,...config});
  for(const layout of ["ordinal","anchored"]){
    const from=path.join(root,layout+"-source"),to=path.join(root,layout+"-typed"),flat=path.join(root,layout+"-flat"),
      opts={sourceBackend:"tree",backend:"tree"},before=openNativeStateStore(from,old,{backend:"tree",treeLayout:layout});
    try{before.initialize(seed);before.maintain();}finally{before.close();}
    const sourceStore=openNativeStateStore(from,old,{backend:"tree"}),destination=openNativeStateStore(to,next,{backend:"tree",treeLayout:layout});
    let token;
    try{
      const pin=sourceStore.currentIdentity(),started=performance.now();
      token=sourceStore.prepareTypedEvolution(prepared.plan,{expectedRevision:pin.revision,expectedStateHash:pin.stateHash});
      assert.deepEqual(token.pin,pin);
      // One demanded cell is enough to compute the added scalar; neither
      // the identity mapping nor the inherited length predicate flattens
      // a collection. The immutable block transfer checks the DAG later.
      const sourceMetrics=sourceStore.storageMetrics();
      assert.ok(sourceMetrics.decodedCells<=1024);
      assert.throws(()=>destination.initializePreparedEvolution(Object.freeze({pin})),/invalid prepared typed evolution/);
      const typed=destination.initializePreparedEvolution(token),typedMs=performance.now()-started;
      assert.equal(typed.origin.schema,"gs-code/native-state-evolution-origin-v2");
      assert.deepEqual(typed.origin.source,pin);assert.equal(typed.origin.target.stateHash,typed.stateHash);
      assert.equal(typed.origin.target.stateIdentity,pin.stateIdentity);
      const {id,...body}=typed.origin,badBody={...body,target:{...body.target,stateHash:"0".repeat(64)}};
      assert.throws(()=>validateNativeStateEvolutionOrigin({...badBody,id:hashObject(badBody)},typed.modelHash,typed.revision,
        undefined,{stateIdentity:typed.stateIdentity,stateHash:typed.stateHash}),/invalid state evolution origin/);
      assert.throws(()=>validateNativeStateEvolutionOrigin(typed.origin,typed.modelHash,typed.revision),/invalid state evolution origin/);
      assert.equal(typed.state,undefined);assert.equal(typed.execution.flatSnapshotMaterializations,0);
      assert.equal(typed.execution.directCoordinates,3);assert.equal(typed.execution.assignmentsEvaluated,1);
      assert.equal(typed.execution.invariantsInherited,2);assert.equal(typed.execution.invariantsEvaluated,1);
      assert.equal(typed.reuse.fields,2);
      assert.equal(typed.execution.transferValidation.verifiedBlocks,typed.reuse.linked);
      assert.equal(typed.execution.transferValidation.decodedCells,values.length);
      assert.equal(typed.execution.transferValidation.additionalSourceChecks,0);
      assert.equal(destination.storageMetrics().writtenNodes,0);
      const again=destination.initializePreparedEvolution(token);
      assert.equal(again.origin.id,typed.origin.id);assert.equal(again.stateHash,typed.stateHash);
      token.close();assert.throws(()=>destination.initializePreparedEvolution(token),/invalid prepared typed evolution/);
      token=undefined;
      assert.throws(()=>sourceStore.prepareTypedEvolution(prepared.plan,{expectedRevision:1}),/Stale native state evolution revision/);
      assert.throws(()=>sourceStore.prepareTypedEvolution(prepared.plan,{expectedStateHash:"0".repeat(64)}),/Stale native state evolution fingerprint/);
      const flatStart=performance.now(),legacy=prepared.stage(from,flat,opts),flatMs=performance.now()-flatStart;
      assert.equal(legacy.origin.schema,"gs-code/native-state-evolution-origin-v1");
      assert.equal(legacy.target.stateHash,typed.stateHash);
      assert.deepEqual(legacy.target.state,{rows:values,audit:seed.audit,count:"5",first:"1"});
      assert.deepEqual(blockFiles(from),blockFiles(to));assert.deepEqual(blockFiles(from),blockFiles(flat));
      assert.deepEqual(destination.snapshot().state,legacy.target.state);
      assert.deepEqual(destination.evolutionOrigin(),typed.origin);
      const stage=prepared.stage(from,to,{...opts,metadataOnly:true});
      assert.equal(stage.origin.id,typed.origin.id);assert.equal(stage.target.state,undefined);
      assert.deepEqual(stage.target,destination.currentIdentity());
      // A preexisting different inode cannot borrow the source's
      // verification just because its content address is the same.
      const retry=path.join(root,layout+"-retry"),retryBlocks=path.join(retry,"state-blocks"),name=[...blockFiles(from).keys()][0];
      mkdirSync(retryBlocks,{recursive:true});copyFileSync(path.join(from,"state-blocks",name),path.join(retryBlocks,name));
      const reused=prepared.stage(from,retry,{...opts,metadataOnly:true});
      assert.equal(reused.target.stateHash,typed.stateHash);
      assert.equal(reused.reuse.reused,1);assert.equal(reused.execution.transferValidation.additionalSourceChecks,1);
      assert.equal(reused.execution.transferValidation.verifiedBlocks,typed.reuse.linked);
      // A token does not extend the lifetime of a closed source handle.
      const closedSource=openNativeStateStore(from,old,{backend:"tree"}),expired=closedSource.prepareTypedEvolution(prepared.plan);
      closedSource.close();
      try{assert.throws(()=>destination.initializePreparedEvolution(expired),/snapshot ownership closed/);}
      finally{expired.close();}
      t.diagnostic(JSON.stringify({layout,cells:values.length,typedMs,flatMs,sourceDecodedCells:sourceMetrics.decodedCells,
        reuse:typed.reuse,execution:typed.execution,physical:physical(blockFiles(to))}));
    }finally{token?.close();destination.close();sourceStore.close();}
    const reopened=openNativeStateStore(to,next,{backend:"tree"});
    try{
      assert.equal(reopened.evolutionOrigin().schema,"gs-code/native-state-evolution-origin-v2");
      assert.equal(reopened.evolutionOrigin().target.stateHash,reopened.currentIdentity().stateHash);
      assert.equal(reopened.audit().status,"verified");
      reopened.apply({expectedRevision:1,operation:"keep",arguments:{}});
      assert.equal(reopened.snapshot().revision,2);
      assert.equal(reopened.evolutionOrigin().target.revision,1);
    }finally{reopened.close();}
    assert.throws(()=>prepared.stage(from,to,{...opts,metadataOnly:true}),/Destination state evolution differs/);
    const stronger=await prepareNativeStateStoreEvolution(old,next.replace("before.first>=0","before.first>=10"),{mapping,...config}),
      rejected=path.join(root,layout+"-invalid");
    assert.throws(()=>stronger.stage(from,rejected,{...opts,metadataOnly:true}),/violates invariants/);
    assert.equal(existsSync(rejected),false);
  }
});

test("typed publication rejects an unread damaged block and releases the old generation",async t=>{
  const root=workspace(t),values=Array.from({length:8192},(_,i)=>String(i+1)),
    old="state rows:ints; op keep();",next="state rows:ints; state added:int=1; op keep();",
    host=await createNativeApplicationHost({model:old,storePath:root,initialState:{rows:values},...config});
  try{
    const pin=host.version(),directory=generation(root,pin),blocks=path.join(directory,"state-blocks"),
      victim=readdirSync(blocks).find(name=>{
        if(!/^[a-f0-9]{64}\.json$/.test(name))return false;
        const node=JSON.parse(readFileSync(path.join(blocks,name),"utf8"));
        return Array.isArray(node.values);
      });
    assert.ok(victim);const filename=path.join(blocks,victim),original=readFileSync(filename);
    try{
      const node=JSON.parse(original);node.values[0]="-999999";writeFileSync(filename,JSON.stringify(node));
      const names=readdirSync(path.join(root,"generations")).sort();
      await assert.rejects(host.upgrade(next),/GS .*state|fingerprint|digest|identity|hash/);
      assert.deepEqual(host.version(),pin);assert.deepEqual(readdirSync(path.join(root,"generations")).sort(),names);
    }finally{writeFileSync(filename,original);}
    const result=await host.upgrade(next);
    assert.equal(result.status,"activated");
    assert.deepEqual(host.snapshot().state,{rows:values,added:"1"});
  }finally{host.close();}
});

test("shared state blocks survive independent retention and both generations can continue using their own history",async t=>{
  const root=workspace(t),from=path.join(root,"source"),to=path.join(root,"destination"),
    old="state keys:ints; op replace(values:ints) set keys=arg.values;",
    next=old.replace("state keys:ints;","state keys:ints; state enabled:bool=true;"),
    values=Array.from({length:4096},(_,i)=>String(i));
  let sourceStore=openNativeStateStore(from,old,{backend:"tree",treeLayout:"ordinal"}),destination;
  try{
    sourceStore.initialize({keys:values});
    sourceStore.maintain();
    const first=blockFiles(from);
    const result=await evolveNativeStateStore(from,to,old,next,{sourceBackend:"tree",backend:"tree",...config});
    assert.equal(result.target.stateIdentity,"gs-code/native-state-tree-v1");
    assert.equal(result.reuse.linked,first.size);assert.equal(result.reuse.copied,0);
    assert.deepEqual(blockFiles(to),first);
    sourceStore.apply({expectedRevision:0,operation:"replace",arguments:{values:["-1"]}});
    sourceStore.close();sourceStore=openNativeStateStore(from,old,{backend:"tree"});
    assert.equal(sourceStore.snapshot().revision,1);
    const retired=sourceStore.prune(1);
    assert.equal(retired.status,"pruned");assert.ok(retired.reclaimedBlocks>0);
    assert.ok([...first.keys()].some(name=>!blockFiles(from).has(name)));
    destination=openNativeStateStore(to,next,{backend:"tree"});
    assert.deepEqual(destination.snapshot().state,{keys:values,enabled:true});
    assert.equal(destination.audit().status,"verified");
    destination.apply({expectedRevision:1,operation:"replace",arguments:{values:["7","8"]}});
    assert.deepEqual(sourceStore.snapshot().state,{keys:["-1"]});
    assert.deepEqual(destination.snapshot().state,{keys:["7","8"],enabled:true});
  }finally{destination?.close();sourceStore.close();}
});

test("adopting an existing tree retains every committed file and a connected MCP agent follows the active generation",async t=>{
  const dir=workspace(t),root=path.join(dir,"state"),file=path.join(dir,"old.gs"),
    history=Array.from({length:4096},(_,i)=>String(i)),model=compileNativeApplicationModel(source).state;
  writeFileSync(file,source);
  const old=openNativeStateStore(root,model,{backend:"tree"});
  const client=new Client({name:"gs-adopted-application-test",version:"1"});
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});
    assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  const step=(revision,n)=>({expectedRevision:revision,operation:"add",arguments:{n}});
  let host,writer;
  try{
    old.initialize({count:"0",history});
    old.apply(step(0,"4"));
    old.checkpoint();const before=old.snapshot(),blocks=blockFiles(root);
    const commits=path.join(root,"commits"),files=readdirSync(commits).sort().map(name=>{
      const stat=statSync(path.join(commits,name),{bigint:true});
      return {name,inode:stat.dev+":"+stat.ino,body:readFileSync(path.join(commits,name))};
    });
    const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      entry,"--native-state",file,"--state-store",root,"--state-backend","tree",
      "--evolution-store",path.join(dir,"research")]}));
    assert.deepEqual(await call("gs_state_snapshot"),before);
    assert.equal((await call("gs_state_describe")).applicationVersion,undefined);
    host=await createNativeApplicationHost({model:source,storePath:root,...config});
    const adopted=host.version();
    assert.equal(adopted.adopted,true);assert.equal(adopted.activation.revision,1);
    assert.equal(adopted.activation.stateHash,before.stateHash);
    assert.equal(adopted.activation.genesisHash,old.genesisHash());
    assert.deepEqual(blockFiles(root),blocks);
    assert.deepEqual(readdirSync(commits).sort(),files.map(f=>f.name));
    for(const f of files){
      const stat=statSync(path.join(commits,f.name),{bigint:true});
      assert.equal(stat.dev+":"+stat.ino,f.inode);assert.deepEqual(readFileSync(path.join(commits,f.name)),f.body);
    }
    assert.equal(existsSync(path.join(root,"generations")),false);
    assert.equal((await call("gs_state_describe")).applicationVersion.id,adopted.id);
    assert.equal((await call("gs_state_apply",step(1,"3"))).revision,2);
    assert.equal(host.snapshot().state.count,"7");

    // A cross-process writer intent cannot overlap the final selector
    // publication. Failed preparation is discarded, not activated.
    writer=acquireNativeStateIntent(path.join(root,"state-intents"),"writer");
    assert.equal(writer.status,"acquired");
    await assert.rejects(host.upgrade(evolved),/concurrent state writer/);
    assert.equal(host.version().id,adopted.id);
    writer.release();writer=undefined;
    assert.equal((await call("gs_state_apply",step(2,"2"))).revision,3);
    const pending=host.upgrade(evolved);
    assert.equal(old.apply(step(3,"5")).revision,4);
    const result=await pending;
    assert.equal(result.origin.source.revision,4);assert.equal(result.activation.revision,5);
    assert.equal(result.reuse.copied,0);assert.deepEqual(blockFiles(generation(root,result)),blocks);
    assert.equal(host.snapshot().state.count,"14");
    // Even an old handle using the exact latest revision of the retired
    // journal cannot append an independent successor to that journal.
    const retired=old.snapshot();
    assert.throws(()=>old.apply(step(retired.revision,"100")),/application generation changed/);
    assert.deepEqual(old.snapshot(),retired);
    const desc=await call("gs_state_describe");
    assert.equal(desc.applicationVersion.id,result.id);
    assert.ok(desc.fields.some(f=>f.name==="fee"));
    const live=await call("gs_state_snapshot");
    assert.equal(live.revision,5);assert.equal(live.state.count,"14");assert.equal(live.state.fee,"3");
    const stale=await client.callTool({name:"gs_state_apply",arguments:step(retired.revision,"100")});
    assert.equal(stale.isError,true);
    assert.equal((await call("gs_state_apply",step(5,"6"))).revision,6);
    assert.equal(host.snapshot().state.count,"20");
    host.close();host=await createNativeApplicationHost({model:source,storePath:root,...config});
    assert.equal(host.version().id,result.id);assert.equal(host.snapshot().state.count,"20");
    assert.throws(()=>old.apply(step(retired.revision,"1")),/application generation changed/);
  }finally{writer?.release();host?.close();await client.close();old.close();}
});

test("initial adoption recovers its generation binding without replacing the existing state",async t=>{
  const root=workspace(t),model="state count:int=0; op add() set count=before.count+1;",store=openNativeStateStore(root,model,{backend:"tree"});
  let host;
  try{
    store.initialize({count:"2"});
    store.apply({expectedRevision:0,operation:"add",arguments:{}});
    host=await createNativeApplicationHost({model,storePath:root,...config});
    const initial=host.version();host.close();host=undefined;
    // This is the crash window after the initial selector genesis is
    // durable but before the binding is linked. The same store is active.
    unlinkSync(path.join(root,"application-generation.json"));
    store.apply({expectedRevision:1,operation:"add",arguments:{}});
    host=await createNativeApplicationHost({model,storePath:root,...config});
    assert.equal(host.version().id,initial.id);
    assert.equal(host.snapshot().state.count,"4");
    assert.equal(existsSync(path.join(root,"application-generation.json")),true);
    const published=await host.upgrade(model.replace("op add","state flag:bool=true; op add"));
    assert.equal(published.origin.source.revision,2);
    assert.throws(()=>store.apply({expectedRevision:2,operation:"add",arguments:{}}),/application generation changed/);
  }finally{host?.close();store.close();}
});

test("an interrupted cutover cannot make its prepared generation writable or replace the active source",async t=>{
  const root=workspace(t),model="state count:int=0; op add(n:int) set count=before.count+arg.n;",
    next=model.replace("op add","state flag:bool=true; op add");
  let host=await createNativeApplicationHost({model,storePath:root,...config}),candidate,sourceStore;
  try{
    const first=host.version(),pin=host.publicationIdentity(),
      prepared=await prepareNativeStateStoreEvolution(model,next,config),
      id=nextGeneration(hashObject(next),first.id,prepared.plan.planHash,pin),directory=path.join(root,"generations","g-"+id);
    const staged=prepared.stage(generation(root,first),directory,{sourceBackend:"tree",backend:"tree",
      expectedRevision:pin.revision,expectedStateHash:pin.stateHash});
    candidate=openNativeStateStore(directory,next,{backend:"tree"});
    const lock=lockApplicationGeneration(directory);
    try{bindApplicationGeneration(lock,root,id,candidate.genesisHash());}finally{lock.release();}
    // Crash boundary: new genesis and binding are durable, but the
    // application-version record has not won publication.
    assert.throws(()=>candidate.apply({expectedRevision:staged.target.revision,operation:"add",arguments:{n:"100"}}),
      /application generation changed/);
    candidate.close();candidate=undefined;
    sourceStore=openNativeStateStore(generation(root,first),model,{backend:"tree"});
    assert.equal(sourceStore.apply({expectedRevision:0,operation:"add",arguments:{n:"9"}}).revision,1);
    host.close();host=await createNativeApplicationHost({model,storePath:root,...config});
    assert.equal(host.version().id,first.id);
    assert.equal(host.snapshot().state.count,"9");
    assert.equal(existsSync(directory),false);
    const activation=await host.upgrade(next);
    assert.equal(activation.origin.source.revision,1);assert.equal(host.snapshot().state.count,"9");
    assert.throws(()=>sourceStore.apply({expectedRevision:1,operation:"add",arguments:{n:"100"}}),/application generation changed/);
  }finally{candidate?.close();sourceStore?.close();host.close();}
});

test("the same HTTP listener switches contracts and retains compiler-derived authority",async t=>{
  const root=workspace(t),model="state count:int=0; invariant before.count>=0; view total:int=state.count; "+
    "op add(n:int) requires arg.n>=0 set count=before.count+arg.n;",
    next=model.replace("invariant","state fee:int=3; invariant").replace("op add","view private_fee:int=state.fee; op collect() set fee=before.fee+1; op add");
  const app=await createNativeHttpServer({model,storePath:root,versioned:true,...config,
    access:{grants:{client:{read:["count"],write:["count"]}},resolvePrincipal:req=>req.headers.authorization==="Bearer fixture"?"client":undefined}});
  try{
    await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(0,"127.0.0.1",resolve);});
    const address=app.server.address(),url="http://127.0.0.1:"+address.port,
      headers={authorization:"Bearer fixture","content-type":"application/json"};
    const get=async route=>{const res=await fetch(url+"/api/"+route,{headers});assert.equal(res.status,200);return res.json();};
    const send=async value=>{const res=await fetch(url+"/api/apply",{method:"POST",headers,body:JSON.stringify(value)});
      return {status:res.status,body:await res.json()};};
    const first=await get("contract"),before=await get("state");
    const old={contractHash:first.contractHash,expectedRevision:before.revision,operation:"add",arguments:{n:"4"}};
    assert.equal((await send(old)).status,200);
    const activated=await app.upgrade(next);
    assert.equal(activated.status,"activated");assert.deepEqual(app.server.address(),address);
    const contract=await get("contract"),state=await get("state");
    assert.equal(contract.contractHash,app.contract.contractHash);assert.notEqual(contract.contractHash,first.contractHash);
    assert.equal(state.revision,2);assert.deepEqual(state.state,{count:"4"});assert.deepEqual(state.views,{total:"4"});
    assert.deepEqual(contract.access.operations,["add"]);
    assert.equal((await send(old)).status,409);
    const fresh={...old,contractHash:contract.contractHash,expectedRevision:state.revision};
    assert.equal((await send({...fresh,operation:"collect",arguments:{}})).status,403);
    assert.equal((await send(fresh)).status,200);
    assert.deepEqual((await get("state")).state,{count:"8"});
    const unauthorized=await fetch(url+"/api/state");assert.equal(unauthorized.status,401);
  }finally{await app.close();}
});

test("CLI reload keeps its listener and a dead coordinator recovers the durable active generation",{skip:process.platform==="win32"},async t=>{
  const root=workspace(t),file=path.join(root,"app.gs"),storePath=path.join(root,"store"),
    initial="state count:int=0; invariant before.count>=0; op add(n:int) requires arg.n>=0 set count=before.count+arg.n;",
    next=initial.replace("invariant","state fee:int=3; invariant");
  writeFileSync(file,initial);
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
  const child=spawn(process.execPath,[cli,"native-app-serve",file,storePath,"0","--versioned","--solver","native"],{stdio:["ignore","pipe","pipe"]});
  let stderr="",buffer="",waiters=[];
  child.stderr.on("data",data=>{stderr+=data.toString();});
  const lines=createInterface({input:child.stdout});
  lines.on("line",line=>{
    // CLI startup is a pretty-printed JSON object; reload is one line.
    buffer+=line+"\n";
    let value;try{value=JSON.parse(buffer);}catch{return;}
    buffer="";const waiter=waiters.shift();if(waiter)waiter(value);
  });
  const wait=()=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error("CLI publication timed out: "+stderr)),30000);
    waiters.push(value=>{clearTimeout(timer);resolve(value);});
  });
  const exit=once(child,"exit");
  try{
    const first=await wait();
    assert.equal(first.reloadSignal,"SIGHUP");
    const get=async route=>(await fetch(first.url+"/api/"+route)).json();
    const state=await get("state"),contract=await get("contract");
    const applied=await fetch(first.url+"/api/apply",{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({contractHash:contract.contractHash,expectedRevision:state.revision,expectedStateHash:state.stateHash,operation:"add",arguments:{n:"9"}})});
    assert.equal(applied.status,200);
    writeFileSync(file,next);
    const reloaded=wait();child.kill("SIGHUP");
    const publication=await reloaded;
    assert.equal(publication.status,"activated");assert.equal(publication.activation.revision,2);
    assert.deepEqual((await get("state")).state,{count:"9",fee:"3"});
    child.kill("SIGKILL");await exit;
    const reopened=await createNativeApplicationHost({model:initial,storePath,...config});
    try{assert.equal(reopened.version().id,publication.id);assert.deepEqual(reopened.snapshot().state,{count:"9",fee:"3"});}
    finally{reopened.close();}
  }finally{lines.close();if(child.exitCode===null&&child.signalCode===null){child.kill("SIGKILL");await exit;}}
});
