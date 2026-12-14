import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Readable,Writable} from "node:stream";
import {parseNativeStateSource} from "../src/native-language.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeAppReplica} from "../src/native-app-client.mjs";
import {createNativeTerminalSession,runNativeTerminal} from "../src/native-app-terminal.mjs";
const source=readFileSync(new URL("../examples/native-ledger-app.gs",import.meta.url),"utf8");
const parsed=()=>parseNativeStateSource(source,{withViews:true});
const initial={balance:"1000000000000000000000",savings:"25",frozen:false};

test("presentation IR is representation-independent, typed, immutable and separate from state identity",()=>{
  const {presentation,state,graph}=compileNativeApplicationModel(source);
  assert.deepEqual(presentation,compileNativeApplicationModel(parsed()).presentation);
  assert.equal(presentation.title,"Ledger");
  assert.deepEqual(presentation.bindings.find(x=>x.binding==="state.frozen").targets,[{id:"status",slot:"value"},{id:"notice",slot:"visible"}]);
  assert.equal(presentation.children[0].children[0].type,"int");
  assert.ok(Object.isFrozen(presentation.children[0].children[0]));
  const changed=compileNativeApplicationModel(source.replace('screen "Ledger"','screen "New design"'));
  assert.equal(changed.state.modelHash,state.modelHash);
  assert.deepEqual(changed.graph,graph);
  assert.notEqual(changed.presentation.presentationHash,presentation.presentationHash);
  const generic=compileNativeApplicationModel("state values:int; op set_value(x:int) set values = arg.x;");
  assert.equal(generic.presentation.children[0].children[0].binding,"state.values");
});
test("presentation compiler rejects unresolved or mistyped links and ambiguous identities",()=>{
  const compile=s=>compileNativeApplicationModel(s);
  assert.throws(()=>compile(source.replace("state.balance;","state.absent;")),/unknown binding/);
  assert.throws(()=>compile(source.replace("when view.available","when view.total")),/must be bool/);
  assert.throws(()=>compile(source.replace("transfer when view.available","missing when view.available")),/unknown operation/);
  assert.throws(()=>compile(source.replace('value cash "Available balance"','value total "Available balance"')),/duplicate node/);
  assert.throws(()=>compile(source.replace('accent "#176f67"','accent "url(bad)"')),/RGB accent/);
  assert.throws(()=>compile(source.replace('grid summary "Portfolio" 4','grid summary "Portfolio" 0')),/column count/);
});
test("portable replica fans one change out to bound slots, validates unrendered fields and atomically rejects bad deltas",async()=>{
  const model=source.replace('value status "Account frozen" state.frozen tone subtle;','value status "Account frozen" state.frozen tone subtle;\n  value second "Account frozen again" state.frozen;');
  const app=await createNativeApplication({model,storePath:":memory:",initialState:initial,solver:"native"});
  try{
    const before=app.snapshot(),replica=createNativeAppReplica(app.contract,before);
    const result=app.invoke("apply",replica.request("set_frozen",{value:true},"apply"));
    assert.throws(()=>replica.applyDelta({...result,delta:{...result.delta,views:{available:"false"}}}),/invalid view value/);
    assert.equal(replica.revision(),0);assert.equal(replica.value("state.frozen"),false);
    assert.deepEqual(replica.applyDelta(result),[
      {id:"status",slot:"value",value:true},{id:"second",slot:"value",value:true},
      {id:"notice",slot:"visible",value:true},{id:"move",slot:"visible",value:false}
    ]);
    assert.equal(replica.revision(),1);
    assert.throws(()=>replica.applyDelta(result),/delta base mismatch/);
    assert.deepEqual(replica.replace(app.snapshot()),[]);
    assert.throws(()=>replica.replace({...app.snapshot(),state:{...initial,balance:2}}),/invalid state value/);
    assert.equal(replica.value("state.balance"),initial.balance);
  }finally{app.close();}
});
test("unrendered state is maintained without scanning or updating presentation nodes",async()=>{
  const model=source.replace("state frozen:bool;","state frozen:bool; state reserve:int;").replace('screen "Ledger";','op set_reserve(v:int) set reserve = arg.v;\nscreen "Ledger";');
  const app=await createNativeApplication({model,storePath:":memory:",initialState:{...initial,reserve:"0"},solver:"native"});
  try{
    const replica=createNativeAppReplica(app.contract,app.snapshot());
    const result=app.invoke("apply",replica.request("set_reserve",{v:"9"},"apply"));
    assert.deepEqual(replica.applyDelta(result),[]);
    assert.equal(replica.value("state.reserve"),"9");
    assert.deepEqual(replica.replace(app.snapshot()),[]);
  }finally{app.close();}
});
test("visual-only edits reopen the same durable database without changing state or proof identity",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-presentation-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const storePath=join(dir,"state.sqlite");
  const a=await createNativeApplication({model:source,storePath,initialState:initial,solver:"native"});
  const before=a.snapshot(),contract=a.contract; a.close();
  const b=await createNativeApplication({model:source.replace('screen "Ledger"','screen "Reimagined"'),storePath,solver:"native"});
  try{
    assert.equal(b.contract.modelHash,contract.modelHash);
    assert.notEqual(b.contract.contractHash,contract.contractHash);
    assert.equal(b.snapshot().stateHash,before.stateHash);
    assert.equal(b.snapshot().revision,before.revision);
  }finally{b.close();}
});
test("terminal and browser use the same canonical operations and visibility dependencies",async()=>{
  const app=await createNativeApplication({model:source,storePath:":memory:",initialState:initial,solver:"native"});
  try{
    const terminal=createNativeTerminalSession(app);
    assert.match(terminal.render(),/Total funds: 1000000000000000000025/);
    assert.match(terminal.render(),/\[move\] Move funds/);
    const preview=terminal.invoke("preview","move",{amount:"3"});
    assert.equal(preview.status,"ok");assert.equal(app.snapshot().revision,0);
    assert.equal(terminal.invoke("apply","move",{amount:"3"}).status,"applied");
    assert.match(terminal.render(),/Available balance: 999999999999999999997/);
    terminal.invoke("apply","freeze",{value:true});
    assert.doesNotMatch(terminal.render(),/\[move\]/);
    assert.match(terminal.render(),/Transfers are unavailable/);
    assert.throws(()=>terminal.invoke("apply","move",{amount:"1"}),/hidden action/);
    assert.match(terminal.refresh(),/Revision 2/);
    let output="";
    await runNativeTerminal(app,{input:Readable.from(['apply freeze {"value":false}\n','apply move {"amount":"1"}\n','quit\n']),output:new Writable({write(chunk,encoding,callback){output+=chunk;callback();}})});
    assert.equal(app.snapshot().revision,4);
    assert.match(output,/Revision 4/);
  }finally{app.close();}
});
