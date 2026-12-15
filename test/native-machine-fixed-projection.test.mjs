import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {machineFunction} from "../src/native-machine-domain.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {compileNativeIntegerArena,packNativeIntegerArena,unpackNativeIntegerArena} from "../src/native-integer-arena.mjs";
const linux=process.platform==="linux"&&process.arch==="x64";
const targets=["x86_64-sysv","armv7m-thumb","riscv32-ilp32"];
const temp=fn=>{const dir=mkdtempSync(join(tmpdir(),"gs-fixed-coordinate-"));try{return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}};
function verifyTargets(p){
  const results=targets.map(target=>compileNativeMachine(p,"f",{target}));
  for(const [i,a] of results.entries()){
    assert.equal(a.evidence.status,"verified");assert.ok(a.evidence.fixedProjection);
    assert.equal(verifyNativeMachine(p,"f",Buffer.from(a.hex,"hex"),{target:targets[i],width:a.evidence.width,interpretation:a.evidence.interpretation}).status,"verified");
  }
  return results;
}
function execute(dir,p,rows,expected=args=>runNativeProgram(p,"f",args),options={}){
  const file=join(dir,"f"),a=compileNativeLinuxExecutable(p,"f",options);
  writeFileSync(file,a.image,{mode:0o700});
  for(const args of rows){
    const ordered=p.functions.find(f=>f.name==="f").parameters.map(q=>args[q.name]),b=Buffer.alloc(8*ordered.length);
    ordered.forEach((v,i)=>b.writeBigInt64LE(BigInt(v),8*i));
    const r=spawnSync(file,[],{input:b,env:{PATH:""},timeout:5000});
    assert.equal(r.status,0,JSON.stringify(args,(_,v)=>typeof v==="bigint"?String(v):v));
    assert.equal(r.stdout.readBigInt64LE(),expected(args));
  }
  return a;
}
test("fixed record and variant coordinates disappear into the shared scalar machine graph",{skip:!linux},()=>temp(dir=>{
  const C="choice(error:int,ok:record(n:int,valid:bool))";
  const cases=[
    "fn f(x:int,y:int)->int=pick(record(a:x,b:y)); fn pick(r:record(a:int,b:int))->int=r.a;",
    "fn f(x:int,y:int)->int=let r=x<y?record(a:x,b:y):record(a:y,b:x) in r.a;",
    "fn f(x:int,y:int)->int=record(a:x,b:y)==record(a:y,b:x)?1:0;",
    "fn f(x:int,y:int)->int=let c=x<y?variant("+C+',"ok",record(n:x,valid:true)):variant('+C+',"error",y) in match(c,ok(r):r.n,error(v):v);',
    "fn f(x:int,y:int)->int requires -10<=x<=10 && -10<=y<=10 = g(record(a:x,b:y*y)); fn g(r:record(a:int,b:int))->int requires r.b>=0=r.b;"
  ];
  const rows=[{x:-10n,y:10n},{x:0n,y:0n},{x:10n,y:-10n},{x:1n,y:2n}];
  for(const source of cases){
    const p=compileNative(source),a=verifyTargets(p);
    for(const selfhost of [false,true])execute(dir,p,rows,undefined,{selfhost});
    if(source.includes("fn pick"))assert.equal(a[0].evidence.bytes,4);
  }
}));
test("local finite sequence views implement exact fallback, replacement and concatenation without a region",{skip:!linux},()=>temp(dir=>{
  const cases=[
    "fn f(x:int,i:int)->int=ints_get(ints(x,2,x),i,99);",
    "fn f(x:int,i:int)->int=ints_get(ints_set(ints(x,2,x),i,7),i,99);",
    "fn f(x:int,i:int,j:int)->int=ints_get(ints_set(ints_concat(ints(x),ints(2,x)),i,7),j,99);",
    "fn f(x:int,i:int)->int=get(choose(x),i); fn choose(x:int)->ints=x<0?ints(1):ints(2,3); fn get(xs:ints,i:int)->int=ints_get(xs,i,99);",
    "fn f(x:int,i:int)->int=let r=seq(record(a:int,b:bool),record(a:x,b:true),record(a:2,b:false)),v=seq_get(r,i,record(a:0,b:false)) in v.a;",
    "fn f(x:int,i:int)->int=ints_len(x<0?ints():ints(x,2,x));"
  ];
  const edges=[-(1n<<63n),-1n,0n,1n,2n,3n,(1n<<63n)-1n];
  for(const source of cases){
    const p=compileNative(source);verifyTargets(p);
    const rows=[-3n,0n,7n].flatMap(x=>edges.map(i=>({x,i,...(source.includes("j:int")?{j:i===1n?0n:1n}:{})})));
    execute(dir,p,rows);
  }
}));
test("a trillion equal logical cells reduce to one interval and one value using the canonical DAG",{skip:!linux},()=>temp(dir=>{
  const n=40,body="let s0=ints(x),"+Array.from({length:n},(_,i)=>"s"+(i+1)+"=ints_concat(s"+i+",s"+i+")").join(",")+" in ",
    p=compileNative("fn f(x:int,i:int)->int="+body+"ints_get(s"+n+",i,99);",{schema:nativeGraphSchema}),
    m=machineFunction(p,"f"),a=compileNativeMachine(p,"f");
  assert.equal(m.fixedProjection.structuralNodes,n+2);
  assert.ok(a.evidence.bytes<64);
  const count=1n<<BigInt(n),rows=[-1n,0n,count-1n,count,(1n<<63n)-1n].map(i=>({x:42n,i}));
  execute(dir,p,rows,({x,i})=>i>=0n&&i<count?x:99n);
  const length=compileNative("fn f(x:int,i:int)->int="+body+"ints_len(s"+n+");",{schema:nativeGraphSchema});
  execute(dir,length,rows,()=>count);
}));
test("wide integer arena shares structural projection with ordinary machine lowering",()=>{
  const p=compileNative("fn f(x:int,y:int)->record(a:int,b:bool)=let r=record(a:x*y,b:x<y),v=ints_get(ints(r.a,y),0,0) in record(a:v,b:r.b);");
  const artifact=compileNativeIntegerArena(p,"f",{target:"wasm",argumentBits:130}),
    memory=new WebAssembly.Memory({initial:Math.max(1,Math.ceil(artifact.arena.bytes/65536))}),
    region=new Uint8Array(memory.buffer,0,artifact.arena.bytes),
    f=new WebAssembly.Instance(new WebAssembly.Module(artifact.bytes),{env:{memory}}).exports[artifact.entry];
  for(const args of [{x:1n<<129n,y:-(1n<<120n)},{x:0n,y:0n},{x:-1n,y:1n}]){
    region.set(packNativeIntegerArena(artifact,args));
    assert.equal(f(artifact.arena.words),1);
    assert.deepEqual(unpackNativeIntegerArena(artifact,region),runNativeProgram(p,"f",args));
  }
});
