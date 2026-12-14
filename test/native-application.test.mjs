import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {request as httpRequest} from "node:http";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeHttpServer} from "../src/native-http.mjs";
import {compileVerifiedNativeState,describeNativeState} from "../src/native-state.mjs";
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
