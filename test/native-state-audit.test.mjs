import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {openNativeStateBlocks} from "../src/native-state-blocks.mjs";
import {persistentNativeSequence,nativeSequenceSet} from "../src/native-persistent-sequence.mjs";
import {persistentNativeSequenceValue} from "../src/native-values.mjs";
import {hashObject} from "../src/snapshot.mjs";
function fixture(t){
  const root=mkdtempSync(path.join(tmpdir(),"gs-state-audit-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));return root;
}
test("cold historical anchor audit reads each distinct immutable block exactly once",t=>{
  const root=fixture(t),writer=openNativeStateBlocks(root),reader=openNativeStateBlocks(root,{cacheNodes:0});
  try{
    let value=persistentNativeSequence(Array.from({length:65536},(_,i)=>BigInt(i*17+3))),
      ref=writer.persist(value,undefined,undefined,"anchored");
    const roots=[ref];
    for(let i=1;i<=20;i++){
      const next=nativeSequenceSet(value,313n,-BigInt(i));
      ref=writer.persist(next,value,ref,"anchored");value=next;roots.push(ref);
    }
    const seen=new Map(),start=performance.now();
    for(const r of roots)reader.traceValue("ints",{sequence:r},seen,"anchored");
    const metrics=reader.metrics();
    assert.equal(metrics.readNodes,seen.size);
    assert.equal(metrics.cacheHits,0);
    assert.ok(seen.size<roots.reduce((sum,r)=>sum+r.chunks,0)/5);
    reader.traceValue("ints",{sequence:roots[0]},seen,"anchored");
    assert.equal(reader.metrics().readNodes,metrics.readNodes);
    t.diagnostic(JSON.stringify({roots:roots.length,uniqueBlocks:seen.size,elapsedMs:performance.now()-start,...metrics}));
  }finally{reader.close();writer.close();}
});
test("terminal boundary evidence cannot be reused at a nonterminal position",t=>{
  const root=fixture(t),writer=openNativeStateBlocks(root),reader=openNativeStateBlocks(root,{cacheNodes:0});
  try{
    const first=writer.persist(persistentNativeSequence([1n,2n]),undefined,undefined,"anchored"),
      second=writer.persist(persistentNativeSequence([3n,4n]),undefined,undefined,"anchored");
    const seen=new Map();
    reader.traceValue("ints",{sequence:first},seen,"anchored");
    const invalid={schema:"gs-code/native-state-anchor-branch-v1",children:[first,second]},
      ref={hash:hashObject(invalid),length:4,first:"1",last:"4",order:"ascending",chunks:2};
    writeFileSync(path.join(root,ref.hash+".json"),JSON.stringify(invalid));
    assert.throws(()=>reader.traceValue("ints",{sequence:ref},seen,"anchored"),/noncanonical anchored boundary/);
  }finally{reader.close();writer.close();}
});
test("recursive typed aliases share the same cold audit certificate",t=>{
  const root=fixture(t),writer=openNativeStateBlocks(root),reader=openNativeStateBlocks(root,{cacheNodes:0});
  try{
    const type="seq(record(id:int,keys:ints))",keys=persistentNativeSequence(Array.from({length:32},(_,i)=>BigInt(i))),
      value=persistentNativeSequenceValue(type,Array.from({length:1500},(_,i)=>Object.freeze({id:BigInt(i),keys})));
    const ref=writer.persist(value,undefined,undefined,"anchored"),seen=new Map();
    reader.traceValue(type,{sequence:ref},seen,"anchored");
    assert.equal(reader.metrics().readNodes,seen.size);
    assert.ok(seen.size>1);
    reader.traceValue(type,{sequence:ref},seen,"anchored");
    assert.equal(reader.metrics().readNodes,seen.size);
  }finally{reader.close();writer.close();}
});
