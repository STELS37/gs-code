import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeRendererProtocol} from "../src/native-app-desktop.mjs";
import {createNativeLocalAppSession} from "../src/native-app-session.mjs";

const model=readFileSync(new URL("../examples/native-ledger-app.gs",import.meta.url),"utf8");
const initial={balance:"120000",savings:"80000",frozen:false};
const request=(id,revision,action,args,mode="apply")=>({type:"invoke",id,revision,mode,action,arguments:args});

test("portable renderer receives only bound slots and exact typed action metadata",async()=>{
  const app=await createNativeApplication({model,storePath:":memory:",initialState:initial,solver:"native"});
  try{
    const protocol=createNativeRendererProtocol(app),init=protocol.initialize();
    assert.equal(init.schema,"gs-code/native-renderer-v1");
    assert.equal(init.revision,0);
    assert.ok(!Object.hasOwn(init,"state"));
    assert.deepEqual(init.slots.find(s=>s.id==="total"),{id:"total",slot:"value",value:"200000"});
    assert.equal(init.slots.find(s=>s.id==="move").value,true);
    assert.equal(init.slots.find(s=>s.id==="notice").value,false);
    const preview=protocol.receive(request(1,0,"move",{amount:"1000"},"preview"));
    assert.equal(preview.status,"preview");assert.deepEqual(preview.updates,[]);
    assert.equal(app.snapshot().revision,0);
    assert.deepEqual(preview.preview,[{id:"cash",slot:"value",value:"119000"},{id:"savings",slot:"value",value:"81000"}]);
    assert.equal(preview.detailAvailable,true);
    assert.ok(!Object.hasOwn(preview,"result"));
    const receipt=protocol.receive({id:2,type:"details"});
    assert.equal(receipt.status,"details");
    assert.equal(receipt.receipt.status,"ok");
    assert.equal(app.snapshot().revision,0);
    const apply=protocol.receive(request(3,0,"move",{amount:"1000"}));
    assert.equal(apply.status,"applied");assert.equal(apply.revision,1);
    assert.deepEqual(apply.updates,[{id:"cash",slot:"value",value:"119000"},{id:"savings",slot:"value",value:"81000"}]);
    assert.equal(protocol.receive(request(3,1,"move",{amount:"1000"})).status,"invalid");
    assert.equal(app.snapshot().revision,1);
    const frozen=protocol.receive(request(4,1,"freeze",{value:true}));
    assert.equal(frozen.status,"applied");
    assert.equal(frozen.updates.find(s=>s.id==="move").value,false);
    assert.equal(frozen.updates.find(s=>s.id==="notice").value,true);
    assert.equal(protocol.receive(request(5,2,"move",{amount:"1000"})).status,"invalid");
    assert.equal(protocol.receive(request(6,2,"total",{})).status,"invalid");
    assert.equal(app.snapshot().revision,2);
  }finally{app.close();}
});

test("renderer conflict requires explicit refresh and preserves an independent writer's commit",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-renderer-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const storePath=join(dir,"state.sqlite");
  const app=await createNativeApplication({model,storePath,initialState:initial,solver:"native"});
  const other=await createNativeApplication({model,storePath,solver:"native"});
  try{
    const protocol=createNativeRendererProtocol(app);
    createNativeLocalAppSession(other).invoke("apply","move",{amount:"1"});
    const conflict=protocol.receive(request(1,0,"move",{amount:"2"}));
    assert.equal(conflict.status,"conflict");assert.equal(conflict.refreshRequired,true);
    assert.equal(protocol.receive(request(2,0,"move",{amount:"2"})).status,"conflict");
    const refreshed=protocol.receive({id:3,type:"refresh"});
    assert.equal(refreshed.status,"refreshed");assert.equal(refreshed.revision,1);
    assert.equal(refreshed.refreshRequired,false);
    assert.equal(refreshed.updates.find(s=>s.id==="cash").value,"119999");
    assert.equal(protocol.receive(request(4,1,"move",{amount:"2"})).status,"applied");
    assert.equal(app.snapshot().state.balance,"119997");
  }finally{app.close();other.close();}
});

test("hidden ancestor is inherited by an action without modifying backend contracts",async()=>{
  const nested=model.replace('grid activity "Manage account" 2;','grid activity "Manage account" 2 when view.available;')
    .replace('action move "Move funds" transfer when view.available;','action move "Move funds" transfer;');
  const app=await createNativeApplication({model:nested,storePath:":memory:",initialState:initial,solver:"native"});
  try{
    const protocol=createNativeRendererProtocol(app);
    assert.equal(protocol.receive(request(1,0,"freeze",{value:true})).status,"applied");
    assert.equal(protocol.receive(request(2,1,"move",{amount:"1"})).status,"invalid");
    assert.equal(app.snapshot().revision,1);
  }finally{app.close();}
});
