import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeBundle,describeNativeBundle} from "../src/native-codegen.mjs";

const load=source=>import("data:text/javascript,"+encodeURIComponent(source));
const left=`
fn wrapper(_gs0:int)->int = guard(_gs0);
fn guard(x:int)->int requires x>=0 = price(x,2);
fn price(x:int,y:int)->int ensures result>=0 = x*x+2*x*y+y*y;
fn __proto__(x:int)->int = x+1;
fn step(value:int,i:int)->int = value+i;
fn items(xs:ints)->ints = map_ints(step,xs);
`;
const right=`
fn price(u:int,v:int)->int ensures result<0 = (v+u)*(u+v);
fn guard(y:int)->int requires y>0 = price(1,y);
fn wrapper(z:int)->int = guard(z);
fn __proto__(v:int)->int = v-1;
fn bump(n:int,j:int)->int = j+n;
fn transform(xs:ints)->ints = map_ints(bump,xs);
`;

test("static linking shares typed computations across units, preserving independent entry names and errors",async()=>{
  const a=compileNative(left),b=compileNative(right);
  const compiled=compileNativeBundle([a,b]),report=compiled.optimization;
  assert.deepEqual(report,describeNativeBundle([a,b]));
  assert.equal(report.crossProgramShares,3);
  assert.deepEqual(report.programHashes,[a.semanticHash,b.semanticHash]);
  assert.notEqual(compileNativeBundle([b,a]).optimization.semanticHash,report.semanticHash);
  const price=report.changes.find(r=>r.method==="computation-sharing"&&r.function==="price");
  assert.equal(price.programIndex,0);assert.equal(price.implementationProgramIndex,1);
  assert.equal(price.implementation,"price");
  assert.equal(JSON.stringify(report).includes("_gs"),false);
  const mod=await load(compiled.source);
  assert.equal(mod.semanticHash,report.semanticHash);
  assert.equal(mod.nativeFunctions,undefined);
  assert.ok(Object.isFrozen(mod.nativePrograms));
  assert.deepEqual(mod.nativePrograms.map(u=>u.semanticHash),report.programHashes);
  const [f,g]=mod.nativePrograms.map(u=>u.nativeFunctions);
  assert.equal(f.price,g.price);assert.equal(f.items,g.transform);
  assert.equal(f.step,g.bump);assert.notEqual(f.guard,g.guard);
  assert.equal(Object.getPrototypeOf(f),null);assert.ok(Object.isFrozen(g));
  assert.equal(f.__proto__(3n),4n);assert.equal(g.__proto__(3n),2n);
  assert.equal(f.wrapper(0n),4n);
  assert.throws(()=>f.wrapper(-5n),e=>e instanceof mod.NativeCompiledPreconditionError&&
    e.callee==="guard"&&e.argumentsMap.get("x")===-5n&&e.programIndex===0);
  assert.throws(()=>g.wrapper(0n),e=>e.callee==="guard"&&e.argumentsMap.get("y")===0n&&e.programIndex===1);
  for(const x of [1n,17n,10n**70n]){
    assert.equal(f.wrapper(x),runNativeProgram(a,"wrapper",{_gs0:x}));
    assert.equal(g.wrapper(x),runNativeProgram(b,"wrapper",{z:x}));
    assert.deepEqual(f.items([x,-x]),[x,1n-x]);
    assert.deepEqual(g.transform([x,-x]),[x,1n-x]);
  }
  const plain=compileNativeBundle([a,b],{sharing:false});
  assert.equal(plain.optimization.crossProgramShares,0);
  const original=await load(plain.source);
  assert.notEqual(original.nativePrograms[0].nativeFunctions.price,original.nativePrograms[1].nativeFunctions.price);
  assert.equal(plain.optimization.semanticHash,report.semanticHash);
});

test("bundled collection contracts bind their own iteration and ordinary call dependencies",async()=>{
  const source=k=>[
    "fn enrich(xs:ints)->ints ensures result==map(xs,fn(v)=>v*"+k+");",
    "fn total(xs:ints)->int ensures result==sum(enrich(xs),fn(v)=>v);",
    "fn stats(xs:ints)->record(total:int,n:int)=record(total:total(xs),n:ints_len(filter(enrich(xs),fn(v)=>v>0)));"
  ].join("\n");
  for(const schema of ["gs-code/native-v0","gs-code/native-v1"]){
    const programs=[compileNative(source(2),{schema}),compileNative(source(3),{schema})],
      compiled=compileNativeBundle(programs),mod=await load(compiled.source);
    const rows=compiled.optimization.changes.filter(r=>r.function==="stats"&&r.callComposition);
    assert.equal(rows.length,2);
    assert.deepEqual(rows.map(r=>r.programIndex),[0,1]);
    for(const [i,unit] of mod.nativePrograms.entries())
      assert.deepEqual(unit.nativeFunctions.stats([2n,-1n,4n]),{total:5n*BigInt(i+2),n:2n});
  }
});

test("a unit never resolves an absent declaration through its neighbor or a fabricated fingerprint",()=>{
  const p=compileNative(left);
  const invalid=structuredClone(compileNative(right));
  delete invalid.semanticHash;
  invalid.functions=invalid.functions.filter(f=>f.name!=="price");
  assert.throws(()=>compileNativeBundle([p,invalid]),/unknown function/);
  const fake=structuredClone(p);fake.semanticHash="0".repeat(64);
  assert.throws(()=>compileNativeBundle([p,fake]),/fingerprint/);
  assert.throws(()=>compileNativeBundle([]),/nonempty/);
});

test("command line emits the same bundle and source-level optimization report as the API",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-link-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const files=[left,right].map((text,i)=>{
    const file=path.join(dir,"part"+i+".gs");writeFileSync(file,text);return file;
  });
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
  const run=command=>execFileSync(process.execPath,[cli,command,...files],{encoding:"utf8"});
  const expected=compileNativeBundle([compileNative(left),compileNative(right)]);
  assert.equal(run("native-emit-js"),expected.source);
  assert.deepEqual(JSON.parse(run("native-optimization")),expected.optimization);
  const result=await load(expected.source);
  assert.equal(result.nativePrograms.length,2);
});
