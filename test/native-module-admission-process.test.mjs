import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {fork} from "node:child_process";
import {openNativeStore} from "../src/native-state.mjs";
import {compileNativeModules} from "../src/native-source.mjs";
import {runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";

const moduleFor=n=>({path:"transform.gs",source:"fn transform(x:int)->int=seed(x)+"+n+";"});
const open=where=>openNativeStore(where,{indexCheckpointMinRecords:1});
function startWriter(where,n){
  const child=fork(fileURLToPath(import.meta.url),["--writer",where,String(n)],{silent:true});
  child.stdout.resume();
  let stderr="";
  child.stderr.on("data",chunk=>{stderr=(stderr+chunk).slice(-3000);});
  let ready,completed,rejectReady,rejectCompleted,receipt;
  const started=new Promise((res,rej)=>{ready=res;rejectReady=rej;});
  const finished=new Promise((res,rej)=>{completed=res;rejectCompleted=rej;});
  // Listeners attach before the parent awaits the start barrier.
  finished.catch(()=>{});
  const failed=e=>{rejectReady(e);rejectCompleted(e);};
  child.once("error",failed);
  child.on("message",msg=>{if(msg.ready)ready();else if(msg.receipt)receipt=msg.receipt;});
  child.once("exit",(code,signal)=>{
    if(code===0&&receipt)completed(receipt);
    else failed(new Error("Admission writer exited "+(signal??code)+": "+stderr));
  });
  return {child,started,finished};
}

if(process.argv[2]==="--writer"){
  const store=open(process.argv[3]),n=Number(process.argv[4]);
  assert.equal(store.head().revision,0);
  process.once("message",msg=>{
    let receipt;
    try{
      assert.equal(msg,"commit");
      store.admitModules(0,[moduleFor(n)]);
      receipt={ok:true,n};
    }catch(error){receipt={ok:false,n,code:error.code,message:error.message};}
    finally{store.close();}
    process.send({receipt},()=>process.disconnect());
  });
  process.send({ready:true});
}else test("concurrent conflicting module admissions share one publication boundary for both content and ownership", {timeout:30_000},async t=>{
  const temp=mkdtempSync(path.join(os.tmpdir(),"gs-admission-process-")),location=path.join(temp,"store");
  t.after(()=>rmSync(temp,{recursive:true,force:true}));
  const observer=open(location);
  const {program,moduleLayout}=compileNativeModules([{path:"seed.gs",source:"fn seed(x:int)->int=x+1;"}],{schema:nativeGraphSchema});
  let winning,root;
  try{
    const genesis=observer.initialize(program,{moduleLayout});
    const writers=[startWriter(location,3),startWriter(location,9)];
    try{
      await Promise.all(writers.map(w=>w.started));
      for(const w of writers)w.child.send("commit");
      const results=await Promise.all(writers.map(w=>w.finished));
      const wins=results.filter(r=>r.ok),losses=results.filter(r=>!r.ok);
      assert.equal(wins.length,1,JSON.stringify(results));
      assert.equal(losses.length,1,JSON.stringify(results));
      assert.equal(losses[0].code,"GS_NATIVE_STALE_REVISION",JSON.stringify(results));
      winning=BigInt(6+wins[0].n);
      assert.equal(observer.checkout(0).root,genesis.root);
      assert.equal(observer.stats().revisions,2);
      assert.deepEqual(observer.moduleLayout(0),moduleLayout);
      assert.deepEqual(observer.moduleLayout(1).modules.map(m=>[m.path,m.declarations]),[
        ["seed.gs",["seed"]],["transform.gs",["transform"]]
      ]);
      const head=observer.head();root=head.root;
      assert.equal(head.revision,1);
      assert.equal(runNativeProgram(head.program,"transform",{x:5n}),winning);
      assert.throws(()=>observer.admitModules(1,[moduleFor(losses[0].n)]));
      assert.equal(observer.stats().revisions,2);
      assert.equal(observer.head().root,root);
      observer.compact();
    }finally{for(const w of writers)if(w.child.exitCode===null&&w.child.signalCode===null)w.child.kill();}
  }finally{observer.close();}
  const reopened=open(location);
  try{
    assert.equal(reopened.head().root,root);
    assert.equal(reopened.checkout(0).program.semanticHash,program.semanticHash);
    assert.deepEqual(reopened.moduleLayout(0),moduleLayout);
    assert.deepEqual(reopened.moduleLayout(1).modules[1],{path:"transform.gs",declarations:["transform"]});
    assert.equal(runNativeProgram(reopened.head().program,"transform",{x:5n}),winning);
  }finally{reopened.close();}
});
