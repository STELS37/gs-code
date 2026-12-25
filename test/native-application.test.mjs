import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {request as httpRequest} from "node:http";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeHttpServer} from "../src/native-http.mjs";
import {compileNativeState,compileVerifiedNativeState,describeNativeState,nativeStateInitial} from "../src/native-state.mjs";
import {parseNativeStateSource} from "../src/native-language.mjs";
import {openNativeStateStore} from "../src/native-state-store.mjs";
import {execFile,execFileSync} from "node:child_process";
import {promisify} from "node:util";
import {fileURLToPath} from "node:url";
const model=readFileSync(new URL("../examples/native-ledger-state.gs",import.meta.url),"utf8");
const initial={balance:"1000000000000000000000",savings:"25",frozen:false};
const step=(operation,args={})=>({operation,arguments:args});
const at=(contract,state,action)=>({contractHash:contract.contractHash,expectedRevision:state.revision,expectedStateHash:state.stateHash,...action});

test("application contract is derived from the exact canonical model, independent of representation",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-app-contract-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const a=await createNativeApplication({model,storePath:path.join(dir,"a.sqlite"),initialState:initial,solver:"native"});
  const b=await createNativeApplication({model:readFileSync(new URL("../examples/native-ledger-state.json",import.meta.url),"utf8"),storePath:path.join(dir,"b.sqlite"),initialState:initial,solver:"native"});
  try{
    assert.deepEqual(a.contract,b.contract);
    const execution=await compileVerifiedNativeState(model,{solver:"native"});
    const descriptor=describeNativeState(execution);
    assert.deepEqual(a.contract.fields,descriptor.fields);
    assert.deepEqual(a.contract.operations,descriptor.operations);
    assert.deepEqual(a.contract.optimization,descriptor.optimization);
    assert.equal(a.contract.encoding.int,"decimal-string");
    assert.ok(Object.isFrozen(a.contract.operations));
    const before=a.snapshot();
    const steps=[step("transfer",{amount:"999999999999999999999"}),step("transfer",{amount:"1"})];
    const request=at(a.contract,before,{steps});
    const preview=a.invoke("preview",request);
    assert.deepEqual(a.snapshot(),before);
    assert.deepEqual(preview.after,{balance:"0",savings:"1000000000000000000025",frozen:false});
    const result=a.invoke("apply",request);
    assert.deepEqual(result.state,preview.after);
    assert.equal(result.execution.postconditionsEvaluated,0);
    assert.equal(result.execution.postconditionsProven,6);
    assert.throws(()=>a.invoke("apply",request),/Stale native runtime revision/);
    assert.throws(()=>a.invoke("apply",{...at(a.contract,result,step("swap")),contractHash:"wrong"}),/contract has changed/);
    assert.deepEqual(a.snapshot().state,result.state);
  }finally{a.close();b.close();}
});

test("standard HTTP transports compiled contracts, exact values and atomic failures without duplicated business rules",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-app-http-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const storePath=path.join(dir,"app.sqlite");
  const errors=[];
  const app=await createNativeHttpServer({model,storePath,initialState:initial,solver:"native",onError:e=>errors.push(e.message)});
  let latest;
  try{
    await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(0,"127.0.0.1",resolve);});
    const url="http://127.0.0.1:"+app.server.address().port;
    const get=async path=>{const r=await fetch(url+path);return {status:r.status,body:await r.json()};};
    const send=async (mode,value,headers={})=>{
      const r=await fetch(url+"/api/"+mode,{method:"POST",headers:{"content-type":"application/json",...headers},body:JSON.stringify(value)});
      return {status:r.status,body:await r.json()};
    };
    const contract=(await get("/api/contract")).body;
    const before=(await get("/api/state")).body;
    const proof=(await get("/api/proof")).body;
    assert.equal(proof.status,"proven");assert.equal(proof.externalChecked,0);
    const html=await (await fetch(url+"/")).text();
    const js=await (await fetch(url+"/app.mjs")).text();
    assert.match(html,/src="\/app.mjs"/);
    assert.match(js,/contract\.operations\.map/);
    assert.doesNotMatch(js,/before\.balance|arg\.amount|set_frozen|transfer/);
    const r=at(contract,before,step("transfer",{amount:"999999999999999999999"}));
    const preview=await send("preview",r);
    assert.equal(preview.status,200);assert.equal(preview.body.after.balance,"1");
    assert.deepEqual((await get("/api/state")).body,before);
    const applied=await send("apply",r);
    assert.equal(applied.status,200);assert.equal(applied.body.state.balance,"1");
    assert.equal(applied.body.state.savings,"1000000000000000000024");
    latest=(await get("/api/state")).body;
    assert.equal(latest.revision,1);
    const bad=await send("apply",at(contract,latest,{steps:[step("transfer",{amount:1}),step("transfer",{amount:1})]}));
    assert.equal(bad.status,422);assert.equal(bad.body.failedStep,2);
    assert.equal((await send("apply",r)).body.code,"stale-state");
    const malformed=await send("apply",at(contract,latest,step("transfer",{amount:1.5})));
    assert.equal(malformed.status,400);assert.equal(malformed.body.code,"invalid-arguments");
    const unknown=await send("apply",at(contract,latest,step("nonexistent")));
    assert.equal(unknown.status,400);
    const conflict=await send("apply",{...at(contract,latest,step("swap")),contractHash:"stale"});
    assert.equal(conflict.status,409);assert.equal(conflict.body.code,"contract-changed");
    const staleHash=await send("apply",{...at(contract,latest,step("swap")),expectedStateHash:"0".repeat(64)});
    assert.equal(staleHash.status,409);
    const cross=await send("apply",at(contract,latest,step("swap")),{origin:"https://other.invalid"});
    assert.equal(cross.status,403);
    // Node fetch normalizes the Host header; use the raw HTTP adapter here.
    const rebound=await new Promise((resolve,reject)=>{
      const req=httpRequest(url+"/api/apply",{method:"POST",headers:{Host:"other.invalid",Origin:"http://other.invalid","Content-Type":"application/json"}},res=>{res.resume();res.once("end",()=>resolve(res.statusCode));});
      req.once("error",reject);req.end(JSON.stringify(at(contract,latest,step("swap"))));
    });
    assert.equal(rebound,421);
    assert.equal((await send("state",{})).status,405);
    assert.equal((await get("/api/missing")).status,404);
    assert.deepEqual((await get("/api/state")).body,latest);
    assert.deepEqual(errors,[]);
  }finally{await app.close();}
  const reopened=await createNativeApplication({model,storePath,solver:"native"});
  try{assert.deepEqual(reopened.snapshot(),latest);}finally{reopened.close();}
});

test("constructed application transitions drive one durable HTTP contract, views and atomic rejection",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-app-construct-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const inferred=readFileSync(new URL("../examples/native-ledger-synthesis.gs",import.meta.url),"utf8"),
    named=inferred.replace("set *\n  ensures after.balance","set balance set savings\n  ensures after.balance")
      .replace("set * ensures after.frozen","set frozen ensures after.frozen");
  const storePath=path.join(dir,"tree");
  const app=await createNativeHttpServer({model:inferred,storePath,stateBackend:"tree",initialState:initial,solver:"native"});
  let latest,contract;
  try{
    await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(0,"127.0.0.1",resolve);});
    const url="http://127.0.0.1:"+app.server.address().port;
    const get=async path=>{const r=await fetch(url+path);assert.equal(r.status,200);return r.json();};
    const send=async (mode,value)=>{
      const r=await fetch(url+"/api/"+mode,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(value)});
      return {status:r.status,body:await r.json()};
    };
    contract=await get("/api/contract");
    const proof=await get("/api/proof");
    assert.equal(proof.status,"proven");assert.equal(proof.externalChecked,0);
    assert.deepEqual(contract.operations.find(o=>o.name==="transfer").effects.writes,["balance","savings"]);
    const before=await get("/api/state");
    const request=at(contract,before,step("transfer",{amount:"999999999999999999999"}));
    const preview=await send("preview",request);
    assert.equal(preview.status,200);
    assert.equal(preview.body.after.balance,"1");
    assert.deepEqual(await get("/api/state"),before);
    const applied=await send("apply",request);
    assert.equal(applied.status,200);
    assert.deepEqual(applied.body.state,{balance:"1",savings:"1000000000000000000024",frozen:false});
    assert.equal(applied.body.views.total,"1000000000000000000025");
    assert.deepEqual(applied.body.viewChanges,{});
    const after=await get("/api/state");
    const bad=await send("apply",at(contract,after,{steps:[step("set_frozen",{value:true}),step("transfer",{amount:1})]}));
    assert.equal(bad.status,422);
    assert.equal(bad.body.failedStep,2);
    assert.deepEqual(await get("/api/state"),after);
    const freeze=await send("apply",at(contract,after,step("set_frozen",{value:true})));
    assert.equal(freeze.status,200);
    assert.equal(freeze.body.views.available,false);
    latest=await get("/api/state");
    assert.equal(latest.revision,2);
    assert.equal(latest.views.available,false);
  }finally{await app.close();}
  // The derived and named write specifications have one canonical identity.
  // The same durable journal can reopen without rewriting or migrating it.
  const reopened=await createNativeApplication({model:named,storePath,stateBackend:"tree",solver:"native"});
  try{
    assert.deepEqual(reopened.contract,contract);
    assert.deepEqual(reopened.snapshot(),latest);
  }finally{reopened.close();}
});

test("one GS source initializes a constructed application across durable backends without resetting live state",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-app-genesis-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const source=readFileSync(new URL("../examples/native-ledger-synthesis.gs",import.meta.url),"utf8");
  const defaults={balance:"120000",savings:"80000",frozen:false};
  for(const backend of ["sqlite","native","tree"]){
    const storePath=path.join(dir,backend==="sqlite"?"ledger.sqlite":backend);
    const options={storePath,stateBackend:backend,solver:"native",proofSpace:false};
    const a=await createNativeApplication({model:source,...options});
    let latest,contract;
    try{
      contract=a.contract;
      const before=a.snapshot();
      assert.equal(before.revision,0);
      assert.deepEqual(before.state,defaults);
      assert.equal(before.views.total,"200000");
      const transfer=at(contract,before,step("transfer",{amount:"20000"}));
      assert.equal(a.invoke("preview",transfer).status,"ok");
      assert.deepEqual(a.snapshot(),before);
      assert.equal(a.invoke("apply",transfer).status,"applied");
      latest=a.snapshot();
      assert.deepEqual(latest.state,{balance:"100000",savings:"100000",frozen:false});
      assert.equal(latest.views.total,"200000");
      assert.equal(latest.revision,1);
      const peer=await createNativeApplication({model:source.replace("120000","900000"),...options});
      try{
        assert.deepEqual(peer.contract,contract);
        assert.deepEqual(peer.snapshot(),latest);
        const failed=peer.invoke("apply",at(contract,latest,{steps:[
          step("set_frozen",{value:true}),step("transfer",{amount:"1"})
        ]}));
        assert.equal(failed.status,"rejected");
        assert.deepEqual(peer.snapshot(),latest);
      }finally{peer.close();}
    }finally{a.close();}
    const reopened=await createNativeApplication({model:source.replace("80000","5"),...options});
    try{assert.deepEqual(reopened.snapshot(),latest);assert.deepEqual(reopened.contract,contract);}
    finally{reopened.close();}
    await assert.rejects(createNativeApplication({model:source,...options,initialState:defaults}),/already initialized/);
  }
});

test("typed source defaults, exact structured values and explicit genesis overrides share ordinary state admission",async t=>{
  const source="state amount:int = 1000000000000000000000000+2; state keys:ints = ints(1,2,3); "+
    "state flag:bool = false; invariant before.amount>=0; op set_flag(value:bool) set flag=arg.value;";
  const raw=parseNativeStateSource(source);
  const state=compileNativeState(raw);
  assert.equal(state.modelHash,compileNativeState({...raw,initial:[]}).modelHash);
  assert.deepEqual(nativeStateInitial(state),{amount:"1000000000000000000000002",keys:["1","2","3"],flag:false});
  assert.deepEqual(nativeStateInitial(state,{flag:true}),{amount:"1000000000000000000000002",keys:["1","2","3"],flag:true});
  assert.throws(()=>compileNativeState(source.replace("flag:bool = false","flag:bool = 1")),/initial value type/);
  assert.throws(()=>compileNativeState({...raw,initial:[...raw.initial,raw.initial[0]]}),/duplicate initial field/);
  assert.throws(()=>compileNativeState({...raw,initial:null}),/initial values array/);
  const app=await createNativeApplication({model:source,storePath:":memory:",initialState:{flag:true},solver:"native",proofSpace:false});
  try{assert.equal(app.snapshot().state.flag,true);}finally{app.close();}
  const partial=source.replace("flag:bool = false","flag:bool");
  assert.equal(nativeStateInitial(partial),undefined);
  const supplied=await createNativeApplication({model:partial,storePath:":memory:",initialState:{flag:true},solver:"native",proofSpace:false});
  try{assert.deepEqual(supplied.snapshot().state,nativeStateInitial(state,{flag:true}));}finally{supplied.close();}
  const dir=mkdtempSync(path.join(tmpdir(),"gs-app-genesis-invalid-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const storePath=path.join(dir,"store");
  const bad=source.replace("1000000000000000000000000+2","-1");
  await assert.rejects(createNativeApplication({model:bad,storePath,stateBackend:"native",solver:"native",proofSpace:false}),/initial state violates invariants/);
  const valid=await createNativeApplication({model:source,storePath,stateBackend:"native",solver:"native",proofSpace:false});
  try{assert.equal(valid.snapshot().revision,0);}finally{valid.close();}
});

test("installed application commands derive genesis directly from GS source",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-app-genesis-cli-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
  const file=fileURLToPath(new URL("../examples/native-ledger-synthesis.gs",import.meta.url));
  const call=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,...args],{encoding:"utf8",cwd:dir}));
  const ir=call("native-app-ir",file);
  assert.deepEqual(ir.initialState,{balance:"120000",savings:"80000",frozen:false});
  const first=call("native-app-init",file,"data","--state-backend","tree","--solver","native");
  assert.equal(first.revision,0);
  assert.deepEqual(first.state,ir.initialState);
  assert.deepEqual(call("native-app-init",file,"data","--state-backend","tree","--solver","native"),first);
});

test("concurrent source-owned application genesis adopts one exact committed state across processes",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-app-genesis-race-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
  const source="state count:int = SEED; invariant before.count>=0; op add() set count=before.count+1;";
  const files=["11","29"].map(value=>{
    const file=path.join(dir,"seed-"+value+".gs");
    writeFileSync(file,source.replace("SEED",value));return file;
  });
  const run=promisify(execFile);
  for(const backend of ["sqlite","native","tree"]){
    const storePath=path.join(dir,backend==="sqlite"?"race.sqlite":backend);
    const results=await Promise.all(files.map(file=>run(process.execPath,[cli,"native-app-init",file,storePath,
      "--state-backend",backend,"--solver","native"],{encoding:"utf8",timeout:30000})));
    const [a,b]=results.map(result=>JSON.parse(result.stdout));
    assert.deepEqual(a,b);
    assert.equal(a.revision,0);
    assert.ok(["11","29"].includes(a.state.count));
    const store=openNativeStateStore(storePath,source.replace("SEED","0"),{backend});
    try{
      assert.equal(store.snapshot().state.count,a.state.count);
      assert.equal(store.ensureInitialized({count:"900"}).revision,0);
      assert.equal(store.snapshot().state.count,a.state.count);
    }finally{store.close();}
  }
});

test("new application model automatically changes API and form metadata; undischarged properties remain enforced",async()=>{
  const text="state count:int; invariant before.count >= 0; "+
    "op raise_by(delta:int) requires arg.delta >= 0 set count = before.count + arg.delta ensures after.count >= before.count; "+
    "op corrupt() set count = -1;";
  const app=await createNativeApplication({model:text,storePath:":memory:",initialState:{count:"2"},solver:"native"});
  try{
    assert.deepEqual(app.contract.fields,[{name:"count",type:"int"}]);
    assert.deepEqual(app.contract.operations.map(o=>o.name),["raise_by","corrupt"]);
    assert.deepEqual(app.contract.optimization,{provenOperations:["raise_by"],checkedOperations:["corrupt"]});
    const before=app.snapshot();
    assert.equal(app.invoke("apply",at(app.contract,before,step("corrupt"))).status,"rejected");
    assert.deepEqual(app.snapshot(),before);
    const after=app.invoke("apply",at(app.contract,before,step("raise_by",{delta:3})));
    assert.equal(after.state.count,"5");
  }finally{app.close();}
});

const authorityModel=`
state count:int;
state secret:int;
state items:ints;
state hidden:ints;
invariant before.count >= 0;
invariant before.secret >= 0;
view doubled:int = state.count + state.count;
view public_next:int = view.doubled + 1;
view private_sum:int = state.secret + state.count;
view private_next:int = view.private_sum + 1;
op add(delta:int) requires arg.delta >= 0 set count = before.count + arg.delta;
op conditional() requires before.secret > 0 set count = before.count + 1;
op change_secret(value:int) requires arg.value >= 0 set secret = arg.value;
`;
const authorityInitial={count:"2",secret:"987654321",items:["1","2","3"],hidden:["987654322","987654323"]};
const scopedAt=(contract,revision,action)=>({contractHash:contract.contractHash,expectedRevision:revision,...action});
const denied=error=>error?.code==="access-denied";
const noPrivate=value=>{
  const wire=JSON.stringify(value);
  assert.doesNotMatch(wire,/98765432[123]|"stateHash"|"secret"|"hidden"|"private_(sum|next)"|"execution"|"projection"/);
};

test("compiler-derived authority protects operations and transitive observations",async()=>{
  const app=await createNativeApplication({model:authorityModel,storePath:":memory:",initialState:authorityInitial,solver:"native"});
  try{
    const grant={read:["count","items"],write:["count"]};
    const client=app.bindAuthority(grant);
    // The independent secret invariant is not part of add's effective reads.
    // The explicit secret-dependent guard is, even though both actions write count.
    assert.deepEqual(client.access.operations,["add"]);
    assert.deepEqual(new Set(client.access.views),new Set(["doubled","public_next"]));
    assert.equal(client.contract.contractHash,app.contract.contractHash);
    assert.equal(client.proof,undefined);
    grant.read.push("secret");grant.write.push("secret");
    assert.throws(()=>client.access.read.push("secret"),TypeError);
    assert.deepEqual(client.snapshot().state,{count:"2",items:["1","2","3"]});
    assert.deepEqual(client.snapshot().views,{doubled:"4",public_next:"5"});
    noPrivate(client.snapshot());
    const req=scopedAt(client.contract,0,step("add",{delta:3}));
    const preview=client.invoke("preview",req);
    assert.equal(preview.status,"ok");assert.equal(preview.after.count,"5");
    noPrivate(preview);assert.equal(app.snapshot().revision,0);
    for(const mode of ["preview","apply"]){
      assert.throws(()=>client.invoke(mode,scopedAt(client.contract,0,step("conditional"))),denied);
      assert.throws(()=>client.invoke(mode,scopedAt(client.contract,0,step("change_secret",{value:0}))),denied);
      assert.throws(()=>client.invoke(mode,scopedAt(client.contract,0,{steps:[step("add",{delta:1}),step("change_secret",{value:0})]})),denied);
      assert.throws(()=>client.invoke(mode,{...req,expectedStateHash:app.snapshot().stateHash}),/whole-state fingerprint/);
      assert.throws(()=>client.invoke(mode,{...req,authority:{read:"*",write:"*"}}),/request envelope/);
    }
    assert.equal(app.snapshot().revision,0);assert.deepEqual(app.snapshot().state,authorityInitial);
    const failed=client.invoke("apply",scopedAt(client.contract,0,{steps:[step("add",{delta:1}),step("add",{delta:-1})]}));
    assert.equal(failed.status,"rejected");assert.equal(failed.failedStep,2);
    assert.equal(failed.failedTransition.before.count,"3");noPrivate(failed);
    assert.equal(app.snapshot().revision,0);
    // A hostile in-process request accessor cannot switch the checked operation
    // between admission and execution; the boundary takes one data snapshot.
    let calls=0;
    const applied=client.invoke("apply",{...req,get operation(){return ++calls===1?"add":"conditional";}});
    assert.equal(calls,1);assert.equal(applied.status,"applied");assert.equal(applied.state.count,"5");
    noPrivate(applied);assert.equal(app.snapshot().state.secret,authorityInitial.secret);
    const demand={contractHash:client.contract.contractHash,expectedRevision:1,ranges:[{binding:"state.items",start:1,count:2}]};
    const read=client.demand(demand);
    assert.deepEqual(read.ranges[0].values,["2","3"]);noPrivate(read);
    assert.throws(()=>client.demand({...demand,ranges:[{binding:"state.hidden",start:0,count:1}]}),denied);
    assert.throws(()=>client.demand({...demand,presentation:true}),denied);
    assert.throws(()=>client.demand({...demand,expectedRevision:0}),/Stale/);
    assert.throws(()=>client.demand({...demand,expectedStateHash:"0".repeat(64)}),/request envelope/);
    const owner=app.bindAuthority({read:"*",write:"*",operations:["change_secret"]});
    assert.ok(owner.proof);assert.equal(owner.snapshot().stateHash,app.snapshot().stateHash);
    assert.throws(()=>owner.invoke("apply",scopedAt(owner.contract,1,step("add",{delta:1}))),denied);
    assert.equal(owner.invoke("apply",scopedAt(owner.contract,1,step("change_secret",{value:4}))).state.secret,"4");
    assert.throws(()=>app.bindAuthority({read:["unknown"],write:[]}),/authority/);
    assert.throws(()=>app.bindAuthority({read:"*",write:"*",operations:null}),/authority/);
    assert.deepEqual(app.bindAuthority(Object.create({read:"*",write:"*"})).access.read,[]);
  }finally{app.close();}
});

test("HTTP uses host-issued principals and scoped receipts, not request-supplied grants",async()=>{
  const credentials=new Map([["Bearer fixture-reader","reader"],["Bearer fixture-editor","editor"],["Bearer fixture-owner","owner"]]);
  const app=await createNativeHttpServer({model:authorityModel,storePath:":memory:",initialState:authorityInitial,solver:"native",
    maxRequestBytes:1024,origin:"https://application.invalid",
    access:{resolvePrincipal:req=>credentials.get(req.headers.authorization),grants:{
      reader:{read:["count"],write:[]},editor:{read:["count","items"],write:["count"]},owner:{read:"*",write:"*"}
    }}});
  try{
    await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(0,"127.0.0.1",resolve);});
    const url="http://127.0.0.1:"+app.server.address().port;
    const get=async(path,token,headers={})=>{
      const res=await fetch(url+path,{headers:{...headers,...(token?{authorization:"Bearer fixture-"+token}:{})}});
      return {status:res.status,body:await res.json()};
    };
    const send=async(path,token,value,headers={})=>{
      const res=await fetch(url+path,{method:"POST",headers:{"content-type":"application/json",
        ...(token?{authorization:"Bearer fixture-"+token}:{}),...headers},body:JSON.stringify(value)});
      return {status:res.status,body:await res.json()};
    };
    assert.equal((await get("/api/state")).status,401);
    assert.equal((await get("/api/state",null,{"x-principal":"owner"})).status,401);
    assert.equal((await get("/api/proof","editor")).status,403);
    assert.equal((await get("/api/proof","owner")).status,200);
    const contract=(await get("/api/contract","editor")).body;
    assert.deepEqual(contract.access.operations,["add"]);
    const state=(await get("/api/state","editor")).body;
    noPrivate(state);
    const req=scopedAt(contract,state.revision,step("add",{delta:5}));
    assert.equal((await send("/api/apply","reader",req)).status,403);
    assert.equal((await send("/api/apply","editor",{...req,principal:"owner"})).status,400);
    assert.equal((await send("/api/apply","editor",scopedAt(contract,0,{steps:[step("add",{delta:1}),step("conditional")]}))).status,403);
    assert.equal((await send("/api/apply","editor",req,{origin:"https://other.invalid"})).status,403);
    assert.equal((await get("/api/state","owner")).body.revision,0);
    const preview=await send("/api/preview","editor",req);
    assert.equal(preview.status,200);noPrivate(preview.body);
    const applied=await send("/api/apply","editor",req,{origin:"https://application.invalid"});
    assert.equal(applied.status,200);assert.equal(applied.body.state.count,"7");noPrivate(applied.body);
    assert.equal((await get("/api/state","owner")).body.state.secret,authorityInitial.secret);
    assert.equal((await send("/api/demand","editor",{contractHash:contract.contractHash,ranges:[{binding:"state.hidden",start:0,count:1}]})).status,403);
    assert.equal((await send("/api/apply","editor",{...req,extra:"x".repeat(2048)})).status,413);
    const chunked=await new Promise((resolve,reject)=>{
      const request=httpRequest(url+"/api/apply",{method:"POST",headers:{"Content-Type":"application/json",
        Authorization:"Bearer fixture-editor","Transfer-Encoding":"chunked"}},response=>{
        response.resume();response.once("end",()=>{resolve(response.statusCode);request.destroy();});
      });
      request.once("error",reject);
      request.setTimeout(2500,()=>request.destroy(new Error("Server waited for remainder of oversized stream")));
      // Deliberately leave the body unfinished; the response must arrive immediately.
      request.write("x".repeat(2048));
    });
    assert.equal(chunked,413);
    assert.equal((await get("/api/state","owner")).body.revision,1);
  }finally{await app.close();}
});

test("network publication is an explicit owner choice; trusted local execution remains unchanged",async()=>{
  for(const publicAccess of [false,true]){
    const app=await createNativeHttpServer({model:authorityModel,storePath:":memory:",initialState:authorityInitial,solver:"native",publicAccess});
    try{
      await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(0,"0.0.0.0",resolve);});
      const response=await fetch("http://127.0.0.1:"+app.server.address().port+"/api/state");
      assert.equal(response.status,publicAccess?200:401);await response.text();
    }finally{await app.close();}
  }
});
