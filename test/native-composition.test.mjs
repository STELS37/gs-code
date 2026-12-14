import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {createNativeVerifier} from "../src/native-proof.mjs";

test("constructive substitution and forwarding need no solver",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const source="fn f(x:int) -> int ensures result == x+1 = x+1; fn g(x:int) -> int ensures result == x+1 = f(x);";
    const a=await v.check(source);
    assert.equal(a.status,"proven");
    assert.equal(a.constructionChecked,2);assert.equal(a.nativeChecked,0);
    assert.deepEqual(a.functions.map(f=>f.proofMethod),["structural-construction","contract-forwarding"]);
    const b=await v.check(source.replace("= x+1;","= x-1;"));
    assert.equal(b.status,"failed");
    assert.equal(b.functions.filter(f=>f.status==="failed").length,2);
  }finally{await v.close();}
});

test("abstract countermodels fall back to actual execution, not false regressions",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const source="fn f(x:int) -> int ensures result >= x = x+1; fn g(x:int) -> int ensures result == x+1 = f(x); fn h(x:int) -> int ensures result >= x = f(x);";
    const a=await v.check(source);assert.equal(a.status,"proven");
    assert.equal(a.compositionFallback,1);
    const b=await v.check(source.replace("= x+1;","= x+2;"));
    assert.equal(b.status,"failed");
    assert.equal(b.functions.find(f=>f.name==="g").status,"failed");
    assert.equal(b.functions.find(f=>f.name==="h").status,"proven");
    assert.equal(b.compositionReused,1);
    const c=await v.check(source.replace("= x+1;","= x-1;"));
    assert.equal(c.compositionReused,0);
    assert.equal(c.functions.filter(f=>f.status==="failed").length,3);
  }finally{await v.close();}
});

test("conditional theorems survive a separate process without repeating caller proofs",t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-composition-test-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url)),file=path.join(dir,"source.gs"),cache=path.join(dir,"proof");
  const source="fn f(x:int) -> int ensures result >= x = x+1; fn g(x:int) -> int ensures result >= x+3 = f(x)+3;";
  const run=text=>{
    writeFileSync(file,text);
    return JSON.parse(execFileSync(process.execPath,[cli,"native-check",file,"--solver","native","--proof-cache",cache],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}));
  };
  const a=run(source),b=run(source.replace("= x+1;","= x+2;"));
  assert.equal(a.status,"proven");assert.equal(a.checked,2);
  assert.equal(b.status,"proven");assert.equal(b.checked,1);assert.equal(b.compositionReused,1);
  assert.equal(b.persistent.hits,1);assert.equal(b.persistent.writes,1);
  assert.equal(a.functions[1].obligationHash,b.functions[1].obligationHash);
  assert.notEqual(a.functions[1].executionHash,b.functions[1].executionHash);
});
