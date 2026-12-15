import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync,statSync,openSync,closeSync,writeSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {DatabaseSync} from "node:sqlite";
import {openNativeStateStore} from "../src/native-state-store.mjs";
import {readNativeStateCheckpointRange} from "../src/native-state-journal.mjs";
import {nativeStatePageSize,nativeStatePageMagic} from "../src/native-state-pages.mjs";
import {openNativeJournal} from "../src/native-journal.mjs";
import {establishNativeState,compileNativeState} from "../src/native-state.mjs";
const model=[
  "state keys:ints; state total:int;",
  "invariant before.total >= 0;",
  "op edit(i:int,v:int) set keys = ints_set(before.keys,arg.i,arg.v);",
  "op append(v:int) set keys = ints_concat(before.keys,ints(arg.v));",
  "op set_total(n:int) requires arg.n >= 0 set total = arg.n;"
].join("\n");
const initial={keys:Array.from({length:100000},(_,i)=>String(i)),total:"0"};
const fixture=t=>{const dir=mkdtempSync(path.join(tmpdir(),"gs-state-pages-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;};
test("verified runtime snapshot pages preserve logical state identity and support selective cold reads",t=>{
  const dir=fixture(t),store=openNativeStateStore(dir,model);
  let token,latest;
  try{
    const before=store.initialize(initial);
    const genesis=path.join(dir,"commits","0000000000000000.json");
    assert.deepEqual(readFileSync(genesis).subarray(0,8),nativeStatePageMagic);
    const edit=store.apply({expectedRevision:0,operation:"edit",arguments:{i:"99998",v:"900719925474099312345"}});
    const checkpoint=store.checkpoint();token=checkpoint.pageSnapshot;
    assert.equal(token.revision,1);assert.equal(token.stateHash,edit.stateHash);
    assert.equal(token.headHash,checkpoint.headHash);
    const file=path.join(dir,"checkpoints","0000000000000001.json");
    assert.equal(statSync(file).size,token.storedBytes);
    const small=readNativeStateCheckpointRange(dir,token,{field:"keys",start:99995,count:5});
    assert.deepEqual(small.values,edit.state.keys.slice(-5));
    assert.equal(small.metrics.pages,1);
    assert.ok(small.metrics.readBytes<token.storedBytes/4);
    const boundary=readNativeStateCheckpointRange(dir,token,{field:"keys",start:nativeStatePageSize-2,count:4});
    assert.equal(boundary.metrics.pages,2);
    assert.deepEqual(boundary.values,initial.keys.slice(nativeStatePageSize-2,nativeStatePageSize+2));
    assert.equal(readNativeStateCheckpointRange(dir,token,{field:"keys",start:100000,count:0}).metrics.pages,0);
    assert.throws(()=>readNativeStateCheckpointRange(dir,{...token,directoryHash:"0".repeat(64)},{field:"keys",start:0,count:1}),/identity mismatch/);
    assert.throws(()=>readNativeStateCheckpointRange(dir,token,{field:"keys",start:99999,count:2}),/exceeds/);
    const legacySize=Buffer.byteLength(JSON.stringify(edit.state));
    t.diagnostic(JSON.stringify({keys:initial.keys.length,flatStateBytes:legacySize,pagedCheckpointBytes:token.storedBytes,
      selectiveReadBytes:small.metrics.readBytes,decodedCells:small.metrics.decodedCells,requestedCells:small.values.length}));
    // A corrupt touched page fails verification, while an unrelated
    // page read is not misrepresented as verification of the whole file.
    const bytes=readFileSync(file),modified=Buffer.from(bytes);modified[modified.length-5]^=0xff;
    writeFileSync(file,modified);
    try{
      assert.throws(()=>readNativeStateCheckpointRange(dir,token,{field:"keys",start:99995,count:5}),/decompression|checksum/);
      assert.deepEqual(readNativeStateCheckpointRange(dir,token,{field:"keys",start:0,count:3}).values,["0","1","2"]);
      const damaged=openNativeStateStore(dir,model);
      try{assert.throws(()=>damaged.snapshot(),/decompression|checksum/);}finally{damaged.close();}
    }finally{writeFileSync(file,bytes);}
    latest=store.apply({expectedRevision:1,operation:"append",arguments:{v:"-5"}});
    assert.equal(latest.state.keys.length,100001);
    store.checkpoint();
    assert.throws(()=>readNativeStateCheckpointRange(dir,token,{field:"keys",start:0,count:1}),/ENOENT/);
    assert.notEqual(latest.stateHash,before.stateHash);
  }finally{store.close();}
  const reopened=openNativeStateStore(dir,model);
  try{assert.deepEqual(reopened.snapshot().state,latest.state);assert.equal(reopened.snapshot().stateHash,latest.stateHash);}
  finally{reopened.close();}
});
test("legacy runtime records still reopen and subsequent paged checkpoints retain their exact revision",t=>{
  const dir=fixture(t),m=compileNativeState(model);
  // Small initial state uses the unchanged legacy representation. A
  // legacy full replacement is not required to use the new layout.
  const small={keys:["0","1"],total:"0"};
  const seed={...establishNativeState(m,small),revision:17};
  const journal=openNativeJournal(dir,{kind:"runtime-state",identity:m.modelHash,initial:seed});
  const next={...establishNativeState(m,initial),revision:18};
  journal.append(journal.genesis,{expectedRevision:17,beforeHash:seed.stateHash,stateHash:next.stateHash,
    changed:[{field:"keys",before:small.keys,after:initial.keys}]});
  const store=openNativeStateStore(dir,model);
  try{
    assert.deepEqual(store.snapshot(),next);
    const token=store.checkpoint().pageSnapshot;
    assert.equal(token.revision,18);assert.equal(token.journalRevision,1);
    assert.deepEqual(readNativeStateCheckpointRange(dir,token,{field:"keys",start:50000,count:3}).values,["50000","50001","50002"]);
  }finally{store.close();}
});
test("SQLite resident evidence is reused without trusting same-revision external field mutations",t=>{
  const file=path.join(fixture(t),"state.sqlite"),a=openNativeStateStore(file,model),b=openNativeStateStore(file,model);
  const injected=new DatabaseSync(file);
  try{
    a.initialize(initial);
    const base=a.residentSnapshot(),first=a.storageMetrics();
    const publicCopy=a.snapshot();publicCopy.state.keys[0]="999";
    assert.equal(a.residentSnapshot(),base);
    assert.equal(a.residentSnapshot().state.keys[0],"0");
    assert.equal(a.storageMetrics().loads,first.loads);
    assert.ok(a.storageMetrics().reused>first.reused);
    const other=b.residentSnapshot();
    assert.equal(other.revision,0);
    const applied=b.apply({expectedRevision:0,operation:"edit",arguments:{i:"10",v:"-55"}});
    assert.equal(a.residentSnapshot().revision,1);
    assert.equal(a.residentSnapshot().state.keys[10],"-55");
    assert.equal(a.storageMetrics().loads,first.loads+1);
    const state=a.residentSnapshot();
    const updated=a.apply({expectedRevision:1,operation:"set_total",arguments:{n:"2"}},{resident:true});
    assert.equal(updated.state.keys,state.state.keys);
    assert.equal(a.residentSnapshot().state.keys,state.state.keys);
    assert.equal(applied.state.keys[10],"-55");
    // data_version also invalidates a read after a direct SQL change
    // that leaves the revision and recorded fingerprint untouched.
    injected.prepare("UPDATE gs_state_fields SET value=? WHERE name='total'").run('"3"');
    assert.throws(()=>a.residentSnapshot(),/fingerprint mismatch/);
    injected.prepare("UPDATE gs_state_fields SET value=? WHERE name='total'").run('"2"');
    assert.equal(a.residentSnapshot().state.total,"2");
  }finally{injected.close();a.close();b.close();}
});
