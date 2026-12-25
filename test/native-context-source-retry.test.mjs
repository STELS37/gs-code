import test from "node:test";
import assert from "node:assert/strict";
import fs,{mkdtempSync,rmSync,readFileSync,writeFileSync,renameSync} from "node:fs";
import {syncBuiltinESMExports} from "node:module";
import path from "node:path";
import {tmpdir} from "node:os";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";
const semantic=({storageRead,...r})=>r;
function setup(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-source-retry-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const resources=createNativeResourcePool({maxBytes:1024*1024});
  const store=openNativeStore(dir,{backend:"native",autoCompact:false,indexCheckpoints:false,resources});
  t.after(()=>store.close());
  const source=Array.from({length:48},(_,i)=>{
    let e="x";for(let j=0;j<8;j++)e=`(${e}+${100+i*32+j})`;
    return `fn f${i}(x:int)->int ensures result>=x = ${e};`;
  }).join("\n");
  store.initialize(compileNative(source,{schema:nativeGraphSchema}));
  const file=path.join(dir,"commits","0000000000000000.json"),original=readFileSync(file);
  return {store,file,original,resources};
}
function statHook(file,hook,work){
  const saved=fs.statSync;let calls=0;
  fs.statSync=function(p,...args){
    if(String(p)===file&&args[0]?.bigint)hook(++calls);
    return saved.call(this,p,...args);
  };
  syncBuiltinESMExports();
  try{return {result:work(),calls};}finally{fs.statSync=saved;syncBuiltinESMExports();}
}
function replace(file,original){writeFileSync(file+".stage",original);renameSync(file+".stage",file);}

test("one concurrent physical repacking retries once and reports wasted reads",t=>{
  const {store,file,original}=setup(t),expected=store.context({names:["f17"]});
  const {result,calls}=statHook(file,n=>{if(n===2)replace(file,original);},()=>store.context({names:["f17"]}));
  assert.equal(calls,4);assert.deepEqual(semantic(result),semantic(expected));
  assert.equal(result.storageRead.sourceRetries,1);
  assert.equal(result.storageRead.abortedRead.length,1);
  assert.equal(result.storageRead.abortedRead[0].programPageReads,0);
  assert.ok(result.storageRead.abortedRead[0].programPageHits>0);
  assert.ok(result.storageRead.programPageReads>0);
  assert.equal(store.context({names:["f17"]}).storageRead.sourceRetries,undefined);
});

test("a cold interrupted demand reports its discarded I/O instead of silently resetting work",t=>{
  const {store,file,original}=setup(t);
  const {result,calls}=statHook(file,n=>{if(n===2)replace(file,original);},()=>store.context({names:["f17"]}));
  assert.equal(calls,4);assert.equal(result.storageRead.sourceRetries,1);
  assert.ok(result.storageRead.abortedRead[0].programPageReads>0);
  assert.ok(result.storageRead.abortedRead[0].programPageRawBytes>0);
  assert.ok(result.storageRead.programPageReads>0);
});

test("repeated physical changes cannot create an unbounded retry loop",t=>{
  const {store,file,original,resources}=setup(t);let calls=0;
  assert.throws(()=>statHook(file,n=>{calls=n;if(n%2===0)replace(file,original);},()=>store.context({names:["f17"]})),/source changed during demand/);
  assert.equal(calls,4);assert.equal(resources.stats().estimatedBytes,0);
  assert.ok(store.context({names:["f17"]}).storageRead.programPageReads>0);
});

test("an integrity failure is never classified as a retryable physical replacement",t=>{
  const {store,file,original,resources}=setup(t),damaged=Buffer.from(original);damaged[0]^=1;
  writeFileSync(file,damaged);let calls=0;
  try{
    assert.throws(()=>statHook(file,n=>{calls=n;},()=>store.context({names:["f17"]})));
    assert.equal(calls,1);assert.equal(resources.stats().estimatedBytes,0);
  }finally{writeFileSync(file,original);}
});

test("corruption during a successful first projection is rejected on the retry",t=>{
  const {store,file,original,resources}=setup(t),damaged=Buffer.from(original);damaged[0]^=1;
  store.context({names:["f17"]});let calls=0;
  try{
    assert.throws(()=>statHook(file,n=>{calls=n;if(n===2)writeFileSync(file,damaged);},()=>store.context({names:["f17"]})));
    assert.equal(calls,3);assert.equal(resources.stats().estimatedBytes,0);
  }finally{writeFileSync(file,original);}
});
