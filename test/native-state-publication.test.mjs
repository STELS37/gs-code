import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync,readFileSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {openNativeStateStore} from "../src/native-state-store.mjs";
import {compileNativeLinuxPublication} from "../src/native-machine-linux-publication.mjs";
import {createNativeLinuxPublisher} from "../src/native-publication.mjs";
import {nativeSequenceAt} from "../src/native-persistent-sequence.mjs";

const model="state keys:ints; state total:int; invariant before.total>=0; "+
  "op edit(i:int,v:int) set keys=ints_set(before.keys,arg.i,arg.v); "+
  "op set_total(v:int) set total=arg.v;";
const linux=process.platform==="linux"&&process.arch==="x64";
const req=(head,operation,args)=>({expectedRevision:head.revision,expectedStateHash:head.stateHash,operation,arguments:args});
test("GS machine publication and reference host share immutable tree blocks and revision identities",{skip:!linux},t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-state-machine-pub-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const executable=path.join(dir,"publish"),{image}=compileNativeLinuxPublication();
  writeFileSync(executable,image,{mode:0o700});
  const native=createNativeLinuxPublisher(executable),counts={};
  const publisher={publish(directory,destination,bytes){
    const kind=path.basename(directory);counts[kind]=(counts[kind]??0)+1;
    return native.publish(directory,destination,bytes);
  }};
  const mixedPath=path.join(dir,"mixed"),referencePath=path.join(dir,"reference");
  const machine=openNativeStateStore(mixedPath,model,{backend:"tree",publisher}),
    host=openNativeStateStore(mixedPath,model,{backend:"tree"}),
    reference=openNativeStateStore(referencePath,model,{backend:"tree"});
  try{
    const initial={keys:Array.from({length:4096},(_,i)=>String(i)),total:"0"};
    assert.deepEqual(machine.initialize(initial),reference.initialize(initial));
    const historical=host.typedSnapshot();
    for(let i=1;i<=8;i++){
      const writer=i%2?machine:host,current=writer.typedSnapshot();
      const operation=i%3?"edit":"set_total",args=operation==="edit"?{i:i*173,v:-i}:{v:i};
      const expected=reference.apply(req(reference.typedSnapshot(),operation,args));
      const actual=writer.apply(req(current,operation,args));
      assert.deepEqual(actual,expected);
    }
    const machineCheckpoint=machine.checkpoint({maintenance:false}),
      referenceCheckpoint=reference.checkpoint({maintenance:false});
    assert.deepEqual(machineCheckpoint,referenceCheckpoint);
    for(const subdir of ["commits","checkpoints","state-blocks"]){
      const a=path.join(mixedPath,subdir),b=path.join(referencePath,subdir),names=readdirSync(a).sort();
      assert.deepEqual(names,readdirSync(b).sort());
      for(const name of names)assert.deepEqual(readFileSync(path.join(a,name)),readFileSync(path.join(b,name)),subdir+"/"+name);
    }
    assert.ok(counts["state-blocks"]>0);
    assert.equal(counts.commits,5);
    assert.equal(counts.checkpoints,1);
    const report=machine.maintain();
    assert.equal(report.status,"maintained");
    assert.equal(nativeSequenceAt(historical.state.keys,173),173n);
    assert.deepEqual(host.snapshot(),reference.snapshot());
    assert.equal(host.audit().status,"verified");
    const cold=openNativeStateStore(mixedPath,model,{backend:"tree",publisher});
    try{
      assert.deepEqual(cold.snapshot(),reference.snapshot());
      const request=req(cold.typedSnapshot(),"edit",{i:4095,v:-999});
      assert.deepEqual(cold.apply(request),reference.apply(req(reference.typedSnapshot(),"edit",{i:4095,v:-999})));
      assert.equal(cold.audit().status,"verified");
    }finally{cold.close();}
    t.diagnostic(JSON.stringify({machinePublicationCalls:counts,retainedHistory:report.historyRecords,packed:report.after}));
  }finally{machine.close();host.close();reference.close();}
});
