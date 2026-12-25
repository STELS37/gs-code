import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {compileNativeLinuxBorrowed} from "../src/native-machine-linux-borrowed.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";

const linux=process.platform==="linux"&&process.arch==="x64";
const temp=fn=>{const dir=mkdtempSync(join(tmpdir(),"gs-borrowed-linux-"));try{return fn(dir)}finally{rmSync(dir,{recursive:true,force:true})}};
const word=value=>{const b=Buffer.alloc(8);b.writeBigInt64LE(BigInt(value));return b;};
function input(p,name,args){
  const fn=p.functions.find(f=>f.name===name),regions=fn.parameters.filter(p=>p.type==="ints"||p.type==="text"),
    scalars=fn.parameters.filter(p=>p.type==="int"||p.type==="bool"),chunks=[];
  for(const r of regions)chunks.push(word(args[r.name].length));
  for(const s of scalars)chunks.push(word(args[s.name]));
  for(const r of regions){
    const v=args[r.name];
    if(r.type==="text")chunks.push(Buffer.from(v,"utf16le"));
    else{const b=Buffer.alloc(v.length*8);v.forEach((x,i)=>b.writeBigInt64LE(BigInt(x),i*8));chunks.push(b);}
  }
  return Buffer.concat(chunks);
}
function run(dir,image,data){
  const file=join(dir,"run");writeFileSync(file,image,{mode:0o700});
  return spawnSync(file,[],{input:data,env:{PATH:""},timeout:5000,maxBuffer:1024});
}
function result(r){assert.equal(r.status,0,r.signal??r.stderr.toString());assert.equal(r.stdout.length,8);return r.stdout.readBigInt64LE();}
const min=-(1n<<63n),max=(1n<<63n)-1n,edges=[min,-1n,0n,1n,2n,max];

test("source-owned region ELF borrows one mapped heterogeneous extent with native guard and scalar kernels",{skip:!linux},()=>temp(dir=>{
  const cases=[
    ["fn f(a:ints)->int=ints_len(a);",[{a:[]},{a:[min,max]},{a:Array(8193).fill(1n)}]],
    ["fn f(a:ints,i:int)->int=ints_get(a,i,99);",edges.flatMap(i=>[{a:[],i},{a:[min,max],i}])],
    ["fn f(i:int,t:text,a:ints,b:bool)->int=b?text_at(t,i):ints_get(a,i,99);",
      edges.flatMap(i=>[true,false].map(b=>({i,t:"\u0000\ud800\udfff\uffff",a:[min,max],b})))],
    ["fn f(t:text,i:int,a:ints)->int=text_at(t,i)==ints_get(a,i,-1)?1:0;",
      edges.flatMap(i=>[{t:"",i,a:[]},{t:"\ud800\uffff",i,a:[0xd800n,0xffffn]}])],
    ["fn f(a:ints,i:int)->int=ints_get(ints_concat(a,ints(7)),i,99);",edges.map(i=>({a:[min,max],i}))],
    ["fn f(a:ints,i:int)->int=ints_get(ints_set(a,i,7),i,99);",edges.map(i=>({a:[min,max],i}))],
    ["fn f(a:ints,i:int)->int requires -100<=i<=100=ints_get(a,i+1,99);",[-100n,-2n,-1n,0n,1n,100n].map(i=>({a:[min,max],i}))],
    ["fn g(a:ints,i:int)->int=ints_get(a,i,99); fn f(a:ints,i:int)->int requires i>=0 requires i<ints_len(a) requires ints_get(a,i,99)>0=g(a,i);",
      [{a:[1n,2n],i:0n},{a:[1n,2n],i:1n}]],
  ];
  for(const [source,samples] of cases){
    const p=compileNative(source),a=compileNativeLinuxExecutable(p,"f",{selfhost:true,source});
    assert.equal(a.manifest.status,"verified",source);
    assert.equal(a.manifest.options.backend,"source");
    assert.equal(a.manifest.runtime.arenaMappings,1);assert.equal(a.manifest.runtime.intermediateCopies,0);
    assert.equal(a.manifest.runtime.interpreter,false);assert.equal(a.manifest.runtime.libc,false);
    assert.deepEqual(verifyNativeLinuxExecutable(p,"f",a.image,{regionOptions:{backend:"source"}}),a.manifest);
    assert.deepEqual(verifyNativeLinuxExecutable(p,"f",a.image,{selfhost:true}),a.manifest);
    for(const args of samples)assert.equal(result(run(dir,a.image,input(p,"f",args))),runNativeProgram(p,"f",args),source);
  }
}));
test("source region ELF rejects bad counts, partial frames, Boolean lanes and failed source admission before computation",{skip:!linux},()=>temp(dir=>{
  const source="fn f(i:int,a:ints,t:text,b:bool)->int requires i>=0 requires i<ints_len(a) requires ints_get(a,i,0)>0=b?ints_get(a,i,0):text_at(t,i);",
    p=compileNative(source),a=compileNativeLinuxBorrowed(p,"f");
  assert.ok(a.manifest.admission?.evidence.status==="verified");
  const cases=[
    [input(p,"f",{i:0n,a:[7n],t:"a",b:true}),0],
    [input(p,"f",{i:-1n,a:[7n],t:"a",b:true}),3],
    [input(p,"f",{i:1n,a:[7n],t:"a",b:true}),3],
    [input(p,"f",{i:0n,a:[0n],t:"a",b:true}),3],
    [input(p,"f",{i:0n,a:[],t:"",b:false}),3],
    [Buffer.concat([word(536870912n),word(0),word(0),word(1)]),3],
    [Buffer.concat([word(536870911n),word(4),word(0),word(1)]),3],
    [Buffer.concat([word(-1n),word(0),word(0),word(1)]),3],
    [Buffer.concat([word(0),word(0),word(0),word(2)]),3],
    [Buffer.alloc(31),2],
    [Buffer.concat([word(1),word(1),word(0),word(1),word(7)]),2]
  ];
  for(const [data,status] of cases){const r=run(dir,a.image,data);assert.equal(r.status,status,r.signal??r.stderr.toString());assert.equal(r.stdout.length,status?0:8);}
  const bad=Buffer.from(a.image);bad[a.manifest.computation.offset+1]^=0x01;
  assert.throws(()=>verifyNativeLinuxExecutable(p,"f",bad,{selfhost:true}));
  const badGuard=Buffer.from(a.image);badGuard[a.manifest.admission.offset]=0xc3;
  assert.throws(()=>verifyNativeLinuxExecutable(p,"f",badGuard,{selfhost:true}));
  const badEntry=Buffer.from(a.image);badEntry[a.manifest.entry.offset+3]^=0x01;
  assert.throws(()=>verifyNativeLinuxExecutable(p,"f",badEntry,{selfhost:true}));
  assert.throws(()=>compileNativeLinuxBorrowed(p,"f",{source:source.replace("i>=0","i>=1")}),/differs from the original program/);
}));
test("standard CLI selects and independently checks the native source region backend",{skip:!linux},()=>temp(dir=>{
  const source="fn f(t:text,i:int)->int=text_at(t,i);",p=compileNative(source),file=join(dir,"source.gs"),exe=join(dir,"app");
  writeFileSync(file,source);
  const cli=(...args)=>{const r=spawnSync(process.execPath,["src/cli.mjs",...args],{encoding:"utf8",timeout:30000,maxBuffer:4*1024*1024});assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
  const a=cli("native-linux",file,"f",exe,"--selfhost");
  assert.equal(a.status,"verified");assert.equal(a.options.backend,"source");
  assert.deepEqual(cli("native-linux-check",file,"f",exe,"--selfhost"),a);
  assert.equal(result(run(dir,readFileSync(exe),input(p,"f",{t:"\ud800",i:0n}))),0xd800n);
  const options=join(dir,"options.json");writeFileSync(options,JSON.stringify({backend:"source"}));
  assert.deepEqual(cli("native-linux-check",file,"f",exe,"--region-options",options),a);
}));

test("MCP export uses the native source region executable without changing the canonical revision",{skip:!linux},async()=>{
  const {Client}=await import("../src/zero-dep-mcp-client.mjs");
  const {StdioClientTransport}=await import("../scripts/dev-js-tests/stdio-fixture.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-borrowed-export-"));
  const client=new Client({name:"gs-borrowed-export-test",version:"1"});
  const source="fn f(t:text,i:int)->int requires i>=0=text_at(t,i);",file=join(dir,"source.gs"),p=compileNative(source,{schema:nativeGraphSchema});
  writeFileSync(file,source);
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      new URL("../src/mcp-stdio.mjs",import.meta.url).pathname,"--native-graph",file,
      "--evolution-store",join(dir,"research")]}));
    const r=await client.callTool({name:"gs_native_export",arguments:{expectedRevision:0,
      format:"linux-executable",function:"f",reuseResearch:false,regionOptions:{backend:"source"}}});
    assert.notEqual(r.isError,true,JSON.stringify(r));
    const out=r.structuredContent,image=Buffer.from(out.image,"base64");
    assert.equal(out.revision,0);
    assert.equal(out.manifest.status,"verified");
    assert.equal(out.manifest.options.backend,"source");
    assert.deepEqual(verifyNativeLinuxExecutable(p,"f",image,{regionOptions:{backend:"source"}}),out.manifest);
    assert.equal(result(run(dir,image,input(p,"f",{t:"\ud800",i:0n}))),0xd800n);
  }finally{await client.close();rmSync(dir,{recursive:true,force:true});}
});
