import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {specializeNativeRecordConstants} from "../src/native-record-constants.mjs";
import {compileNativeRecordBuffer} from "../src/native-record-buffer.mjs";
import {compileNativeLinuxRegions} from "../src/native-machine-linux-regions.mjs";

const text=`
fn lookup(a:ints,i:int)->int=ints_get(a,i,97);
fn nested(a:ints,i:int)->int=lookup(a,i);
fn put(s:ints,i:int,table:ints)->ints=ints_set(s,i,lookup(table,i));
fn fold_step(n:int,i:int,table:ints)->int=u32_add(n,lookup(table,i));
fn literal_write(s:ints,i:int)->ints=ints_set(s,0,nested(ints(0,255,65535,4294967295),i));
fn literal_loop(s:ints)->ints=iterate(put,4,s,ints(17,19,23,29));
fn literal_fold(s:ints)->ints=ints_set(s,0,iterate(fold_step,4,0,ints(17,19,23,29)));
fn literal_empty(s:ints)->ints=ints_set(s,0,lookup(ints(),1));
fn scalar_constants(s:ints)->int=lookup(ints(-17,u32_add(4294967295,1),1+2*3),0)+lookup(ints(3),0);
fn duplicate(s:ints)->ints=ints_set(s,0,lookup(ints(7,11),0)+lookup(ints(7,11),1));
fn gs_record_constant_0(s:ints)->ints=s;
`;
const program=compileNative(text),fields=[{base:0,stride:4,offset:0,kind:"u32"}];
const zeros=()=>Array(8).fill(0n);
const params=(name,i=0)=>({s:zeros(),...(name==="literal_write"?{i:BigInt(i)}:{})});
const names=["literal_write","literal_loop","literal_fold","literal_empty","scalar_constants","duplicate"];

test("constant-region specialization preserves source values, declarations and public signatures",()=>{
  const before=JSON.stringify(program),a=specializeNativeRecordConstants(program);
  assert.ok(a.specializations>0);assert.equal(specializeNativeRecordConstants(program),a);
  assert.equal(JSON.stringify(program),before);
  assert.equal(new Set(a.program.functions.map(f=>f.name)).size,a.program.functions.length);
  for(const name of names){
    assert.deepEqual(a.program.functions.find(f=>f.name===name).parameters,program.functions.find(f=>f.name===name).parameters);
    for(let i=-1;i<=6;i++)assert.deepEqual(runNativeProgram(a.program,name,params(name,i)),runNativeProgram(program,name,params(name,i)));
  }
  assert.deepEqual(runNativeProgram(a.program,"gs_record_constant_0",{s:[42n]}),[42n]);
});

test("constant capture keys share exact declarations without reifying the mutable owner",()=>{
  const p=compileNative("fn read(a:ints,i:int)->int=ints_get(a,i,0); fn f(s:ints)->ints=ints_set(s,0,read(ints(7,11),0)+read(ints(1+2*3,22-11),1));");
  const a=specializeNativeRecordConstants(p);assert.equal(a.specializations,1);
  const ordinary=compileNative("fn identity(s:ints)->ints=s; fn f(s:ints)->ints=identity(s);");
  const same=specializeNativeRecordConstants(ordinary);assert.equal(same.program,ordinary);assert.equal(same.specializations,0);
  const owner=compileNative("fn mutate(s:ints)->ints=ints_set(s,0,1); fn f(s:ints)->ints=mutate(ints(0));");
  assert.equal(specializeNativeRecordConstants(owner).specializations,0);
});

test("WASM record lowering executes literal tables and captures with the original ABI",()=>{
  const a=compileNativeRecordBuffer(program,{fields,entries:names,relocatable:true,multiRegion:true,
    entryDomains:{literal_write:{i:[-1,6]}}});
  assert.equal(a.semanticHash,program.semanticHash);assert.ok(a.optimization.constantRegionSpecializations>0);
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(a.bytes),{env:{memory}}).exports;
  const view=new Uint32Array(memory.buffer,0,8);
  for(const name of names)for(let i=-1;i<=6;i++){
    view.fill(0);const result=run[name](8,0,...(name==="literal_write"?[BigInt(i)]:[]));
    const expected=runNativeProgram(program,name,params(name,i));
    if(Array.isArray(expected))assert.deepEqual([...view].map(BigInt),expected);
    else assert.equal(BigInt(result),expected);
  }
});

test("freestanding Linux record entries execute constant regions with no host callbacks",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-record-constants-"));
  try{
    for(const name of names.filter(n=>n!=="scalar_constants")){
      const a=compileNativeLinuxRegions(program,name,{kind:"u32",entryDomains:name==="literal_write"?{i:[-1,6]}:{},isolate:true});
      const file=join(dir,name);writeFileSync(file,a.image,{mode:0o700});
      for(let i=-1;i<=6;i++){
        const input=Buffer.alloc(8+(name==="literal_write"?8:0)+32);input.writeBigUInt64LE(8n);
        if(name==="literal_write")input.writeBigInt64LE(BigInt(i),8);
        const r=spawnSync(file,[],{input,env:{PATH:""},timeout:5000});assert.equal(r.status,0,String(r.signal)+String(r.stderr));
        const actual=Array.from({length:r.stdout.length/4},(_,j)=>BigInt(r.stdout.readUInt32LE(j*4)));
        assert.deepEqual(actual,runNativeProgram(program,name,params(name,i)));
      }
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
