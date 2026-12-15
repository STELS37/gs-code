import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {machineConditionalInterval} from "../src/native-machine-control.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";

const linux=process.platform==="linux"&&process.arch==="x64";
const temp=fn=>{const dir=mkdtempSync(join(tmpdir(),"gs-stream-result-"));try{return fn(dir)}finally{rmSync(dir,{recursive:true,force:true})}};
const lo=-(1n<<63n),hi=(1n<<63n)-1n,edges=[lo,-1n,0n,1n,3n,hi];
function word(x){const b=Buffer.alloc(8);b.writeBigInt64LE(BigInt(x));return b;}
function payload(type,value){
  if(type==="text")return Buffer.from(value,"utf16le");
  const b=Buffer.alloc(8*value.length);
  for(let i=0;i<value.length;i++)b.writeBigInt64LE(BigInt(value[i]),8*i);
  return b;
}
function input(p,name,args){
  const f=p.functions.find(f=>f.name===name),regions=f.parameters.filter(p=>["ints","text"].includes(p.type)),
    scalars=f.parameters.filter(p=>!["ints","text"].includes(p.type));
  return Buffer.concat([...regions.map(r=>word(args[r.name].length)),
    ...scalars.map(r=>word(args[r.name])),...regions.map(r=>payload(r.type,args[r.name]))]);
}
function execute(dir,image,data){
  const file=join(dir,"entry");writeFileSync(file,image,{mode:0o700});
  return spawnSync(file,[],{input:data,env:{PATH:""},timeout:5000,maxBuffer:4*1024*1024});
}
function output(type,r){
  assert.equal(r.status,0,r.signal??r.stderr.toString());
  assert.ok(r.stdout.length>=8);
  const count=r.stdout.readBigUInt64LE(),width=type==="text"?2n:8n;
  assert.equal(BigInt(r.stdout.length),8n+count*width);
  return type==="text"?r.stdout.subarray(8).toString("utf16le"):
    Array.from({length:Number(count)},(_,i)=>r.stdout.readBigInt64LE(8+8*i));
}
function build(source,name="f",schema){
  const p=compileNative(source,schema?{schema}:{}),
    a=compileNativeLinuxExecutable(p,name,{selfhost:true,source});
  assert.equal(a.manifest.status,"verified",source);
  assert.equal(a.manifest.options.backend,"source");
  assert.deepEqual(verifyNativeLinuxExecutable(p,name,a.image,{selfhost:true}),a.manifest);
  return {p,a,fn:p.functions.find(f=>f.name===name)};
}
function cases(dir,source,samples,mode="stream",schema){
  const {p,a,fn}=build(source,"f",schema);
  assert.equal(a.manifest.output.mode,mode,source);
  assert.equal(a.manifest.output.header,"u64-le element count");
  assert.equal(a.manifest.runtime.outputMaterialization,mode==="stream"?"bounded-page":"none");
  if(mode==="stream"){
    assert.equal(a.manifest.output.bufferBytes,4096);
    assert.equal(a.manifest.element.evidence.status,"verified");
  }else assert.equal(a.manifest.element,undefined);
  for(const args of samples){
    const result=runNativeProgram(p,"f",args),r=execute(dir,a.image,input(p,"f",args));
    assert.deepEqual(output(fn.resultType,r),fn.resultType==="ints"?Array.from(result):result,source);
  }
  return {p,a,fn};
}
test("GS streaming result ABI uses fixed pages for computed lengths and directly borrows identity regions",{skip:!linux},()=>temp(dir=>{
  const arrays=[[],[lo],[lo,0n,hi],...([511,512,513,1024,1025].map(n=>Array.from({length:n},(_,i)=>i%3===0?lo:i%3===1?hi:BigInt(i))))];
  cases(dir,"fn f(a:ints)->ints=a;",arrays.map(a=>({a})),"borrowed");
  cases(dir,"fn f(a:ints,b:ints,i:int,j:int)->ints requires i>=0=b;",
    arrays.map(b=>({a:[1n],b,i:0n,j:lo})),"borrowed");
  cases(dir,"fn f(a:ints,i:int)->ints=ints_set(a,i,9);",
    arrays.flatMap(a=>[lo,-1n,0n,BigInt(a.length)-1n,BigInt(a.length),hi].map(i=>({a,i}))));
  cases(dir,"fn f(a:ints,b:ints)->ints=ints_concat(a,b);",
    arrays.map(a=>({a,b:[lo,hi]})));
  cases(dir,"fn f(a:ints,b:ints,c:bool)->ints=c?ints_concat(a,b):ints_set(b,0,7);",
    arrays.flatMap(a=>[true,false].map(c=>({a,b:[lo,hi],c}))));
  cases(dir,"fn f(a:ints)->ints=g(a);fn g(a:ints)->ints=ints_concat(a,a);",
    arrays.map(a=>({a})), "stream",nativeGraphSchema);
  const noRegions=cases(dir,"fn f(x:int)->ints=ints(x,2,x);",edges.map(x=>({x})));
  assert.equal(noRegions.a.manifest.runtime.arenaMappings,0);
  assert.deepEqual(noRegions.a.manifest.runtime.systemCalls,["read","write","exit"]);
  const noInputs=cases(dir,"fn f()->ints=ints(1,2);",[{}]);
  assert.deepEqual(noInputs.a.manifest.runtime.systemCalls,["write","exit"]);
  cases(dir,"fn f()->ints=ints();",[{}]);
}));
test("GS text output preserves UTF-16 code units across direct, concatenated, conditional and clipped views",{skip:!linux},()=>temp(dir=>{
  const texts=["","a","a\u0000\ud800\udfff\uffff",...([2047,2048,2049,4097].map(n=>"a\ud800\uffff".repeat(Math.ceil(n/3)).slice(0,n)))];
  cases(dir,"fn f(a:text)->text=a;",texts.map(a=>({a})),"borrowed");
  cases(dir,"fn f(a:text,b:text)->text=text_concat(a,b);",texts.map(a=>({a,b:"\u0000\udfff"})));
  cases(dir,"fn f(a:text,b:text,c:bool)->text=c?a:b;",
    texts.flatMap(a=>[true,false].map(c=>({a,b:"\u0000\uffff",c}))));
  cases(dir,"fn f(a:text,i:int,j:int)->text=text_slice(a,i,j);",
    ["","a","a\u0000\ud800\udfff\uffff"].flatMap(a=>edges.flatMap(i=>edges.map(j=>({a,i,j}))))
      .concat(texts.slice(3).map(a=>({a,i:1n,j:hi}))));
  cases(dir,"fn f(a:text,b:text,i:int)->text=text_slice(text_concat(a,b),i,text_len(text_concat(a,b)));",
    edges.map(i=>({a:"a\ud800",b:"\u0000\uffff",i})));
}));
test("independent stream decoder rejects corrupt cursor, stores, page geometry and proof bodies",{skip:!linux},()=>temp(dir=>{
  const source="fn f(a:ints,i:int)->ints requires i>=0=ints_set(a,i,9);",{p,a}=build(source);
  const failed=execute(dir,a.image,input(p,"f",{a:[1n],i:-1n}));
  assert.equal(failed.status,3);assert.equal(failed.stdout.length,0);
  const partial=execute(dir,a.image,Buffer.concat([word(2),word(0),word(1)]));
  assert.equal(partial.status,2);assert.equal(partial.stdout.length,0);
  const start=a.manifest.entry.offset,end=start+a.manifest.entry.bytes,entry=a.image.subarray(start,end);
  const corrupt=(pattern,relative,value)=>{
    const at=entry.indexOf(Buffer.from(pattern));assert.ok(at>=0,pattern.join(","));
    const bad=Buffer.from(a.image);bad[start+at+relative]=value;
    assert.throws(()=>verifyNativeLinuxExecutable(p,"f",bad,{selfhost:true}));
  };
  corrupt([0x48,0x3b,0x84,0x24],3,0x25);
  corrupt([0x4a,0x89,0x84,0x14],3,0x24);
  corrupt([0x49,0x81,0xfa,0,0x10,0,0],4,0x20);
  for(const part of ["admission","computation","element"]){
    const bad=Buffer.from(a.image);bad[a.manifest[part].offset]=0xc3;
    assert.throws(()=>verifyNativeLinuxExecutable(p,"f",bad,{selfhost:true}));
  }
  const direct=build("fn f(a:ints)->ints=a;"),bad=Buffer.from(direct.a.image);
  const shift=bad.indexOf(Buffer.from([0x48,0xc1,0xe2,3]),direct.a.manifest.entry.offset);
  assert.ok(shift>direct.a.manifest.entry.offset);bad[shift+3]=2;
  assert.throws(()=>verifyNativeLinuxExecutable(direct.p,"f",bad,{selfhost:true}));
}));
test("conditional interval reasoning proves clamps without narrowing an unguarded arithmetic operand",()=>{
  const int=value=>({op:"literal",type:"int",value:String(value)}),v=name=>({op:"var",type:"int",name}),
    binary=(op,a,b,type="int")=>({op,type,args:[a,b]}),pick=(c,a,b)=>({op:"if",type:"int",args:[c,a,b]}),
    x=v("x"),n=v("n"),zero=int(0),
    low=pick(binary("lt",x,zero,"bool"),zero,x),clamp=pick(binary("gt",low,n,"bool"),n,low),
    domain={box:new Map([["x",[lo,hi]],["n",[0n,2147483647n]]])};
  assert.deepEqual(machineConditionalInterval(clamp,domain),[0n,2147483647n]);
  assert.deepEqual(machineConditionalInterval(binary("add",x,int(1)),domain),[lo+1n,hi+1n]);
  assert.deepEqual(machineConditionalInterval(binary("sub",clamp,clamp),domain),[-2147483647n,2147483647n]);
});
test("existing CLI deploys dynamic result source ELF and verifies the output receipt",{skip:!linux},()=>temp(dir=>{
  const source="fn f(x:int)->ints=ints(x,2);",file=join(dir,"source.gs"),exe=join(dir,"app");
  writeFileSync(file,source);
  function cli(...args){const r=spawnSync(process.execPath,["src/cli.mjs",...args],{encoding:"utf8",timeout:30000,maxBuffer:4*1024*1024});
    assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);}
  const a=cli("native-linux",file,"f",exe,"--selfhost");
  assert.deepEqual(cli("native-linux-check",file,"f",exe,"--selfhost"),a);
  assert.deepEqual(output("ints",execute(dir,readFileSync(exe),word(9))),[9n,2n]);
}));
