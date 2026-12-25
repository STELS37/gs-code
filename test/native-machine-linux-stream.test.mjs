import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {compileNativeLinuxBorrowed} from "../src/native-machine-linux-borrowed.mjs";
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
  const concat=cases(dir,"fn f(a:ints,b:ints)->ints=ints_concat(a,b);",
    arrays.flatMap(a=>[[],[lo,hi]].map(b=>({a,b}))),"segments");
  assert.deepEqual(concat.a.manifest.output.segments,["a","b"]);
  assert.equal(concat.a.manifest.output.bufferBytes,undefined);
  cases(dir,"fn f(a:ints,b:ints,c:ints)->ints=ints_concat(ints_concat(c,a),b);",
    arrays.map(a=>({a,b:[hi],c:[lo]})),"segments");
  cases(dir,"fn f(a:ints)->ints=ints_concat(a,ints());",arrays.map(a=>({a})),"borrowed");
  cases(dir,"fn f(a:ints,b:ints,c:bool)->ints=c?ints_concat(a,b):ints_set(b,0,7);",
    arrays.flatMap(a=>[true,false].map(c=>({a,b:[lo,hi],c}))));
  cases(dir,"fn f(a:ints)->ints=g(a);fn g(a:ints)->ints=ints_concat(a,a);",
    arrays.map(a=>({a})), "segments",nativeGraphSchema);
  const noRegions=cases(dir,"fn f(x:int)->ints=ints(x,2,x);",edges.map(x=>({x})));
  assert.equal(noRegions.a.manifest.runtime.arenaMappings,0);
  assert.deepEqual(noRegions.a.manifest.runtime.systemCalls,["read","write","exit"]);
  const noInputs=cases(dir,"fn f()->ints=ints(1,2);",[{}]);
  assert.deepEqual(noInputs.a.manifest.runtime.systemCalls,["write","exit"]);
  cases(dir,"fn f()->ints=ints();",[{}],"segments");
}));
test("GS text output preserves UTF-16 code units across direct, concatenated, conditional and clipped views",{skip:!linux},()=>temp(dir=>{
  const texts=["","a","a\u0000\ud800\udfff\uffff",...([2047,2048,2049,4097].map(n=>"a\ud800\uffff".repeat(Math.ceil(n/3)).slice(0,n)))];
  cases(dir,"fn f(a:text)->text=a;",texts.map(a=>({a})),"borrowed");
  cases(dir,'fn f()->text="";',[{}],"segments");
  cases(dir,'fn f(a:text)->text=text_concat(a,"");',texts.map(a=>({a})),"borrowed");
  cases(dir,'fn f(a:text,c:bool)->text=c?a:"";',texts.flatMap(a=>[false,true].map(c=>({a,c}))),"spans");
  const concat=cases(dir,"fn f(a:text,b:text)->text=text_concat(a,b);",
    texts.flatMap(a=>["","\u0000\udfff"].map(b=>({a,b}))),"segments");
  assert.deepEqual(concat.a.manifest.output.segments,["a","b"]);
  cases(dir,"fn f(a:text,b:text,c:text)->text=text_concat(text_concat(c,a),b);",
    texts.map(a=>({a,b:"\u0000",c:"\udfff"})),"segments");
  cases(dir,"fn f(a:text,b:text,c:bool)->text=c?a:b;",
    texts.flatMap(a=>[true,false].map(c=>({a,b:"\u0000\uffff",c}))),"spans");
  cases(dir,"fn f(a:text,i:int,j:int)->text=text_slice(a,i,j);",
    ["","a","a\u0000\ud800\udfff\uffff"].flatMap(a=>edges.flatMap(i=>edges.map(j=>({a,i,j}))))
      .concat(texts.slice(3).map(a=>({a,i:1n,j:hi}))),"spans");
  cases(dir,"fn f(a:text,b:text,i:int)->text=text_slice(text_concat(a,b),i,text_len(text_concat(a,b)));",
    edges.map(i=>({a:"a\ud800",b:"\u0000\uffff",i})),"spans");
}));
test("native text literals and finite text equality execute actual string-routing application behavior",{skip:!linux},()=>temp(dir=>{
  const sample="A\n\r\t\b\f/\\\"\u0000\ud800\udfff\uffff";
  const texts=["","note","contact","location","audio","file","text","NOTE","notes","not","audio\u0000","中","😀",sample,"a\ud800", "x".repeat(4097)];
  const literal=JSON.stringify(sample);
  cases(dir,"fn f()->text="+literal+";",[{}],"segments");
  cases(dir,'fn f(a:text)->text=text_concat("prefix:",text_concat(a,"!"));',texts.map(a=>({a})),"segments");
  cases(dir,'fn f(a:text)->text=a=="note" || a=="contact" || a=="location" ? "text" : a=="audio" ? "file" : a;',texts.map(a=>({a})));
  cases(dir,'fn f(a:text,b:bool)->text=a!='+literal+' ? (b?"different":"") : '+literal+';',texts.flatMap(a=>[false,true].map(b=>({a,b}))));
  cases(dir,'fn f(a:text)->text=field(record(payload:a=="note"?"text":a),"payload");',texts.map(a=>({a})));
  const scalar='fn f(a:text)->int=a=='+literal+'?1:0;', {p,a}=build(scalar);
  for(const text of texts){
    const r=execute(dir,a.image,input(p,"f",{a:text}));
    assert.equal(r.status,0);
    assert.equal(r.stdout.readBigInt64LE(),runNativeProgram(p,"f",{a:text}));
  }
}));
test("ordered borrowed spans intersect nested views and select immutable regions without element kernels",{skip:!linux},()=>temp(dir=>{
  const texts=["","a","a\u0000\ud800\udfff\uffff","中😀".repeat(1400)],
    pairs=texts.flatMap(a=>texts.map(b=>({a,b})));
  const joined=cases(dir,"fn f(a:text,b:text,i:int,j:int)->text=text_slice(text_concat(a,b),i,j);",
    pairs.flatMap(({a,b})=>edges.flatMap(i=>edges.map(j=>({a,b,i,j})))),"spans");
  assert.deepEqual(joined.a.manifest.output.spans,["a","b"]);
  assert.equal(joined.a.manifest.output.bufferBytes,undefined);
  assert.equal(joined.a.manifest.coordinates.length,4);
  assert.ok(joined.a.manifest.coordinates.every(c=>c.evidence.status==="verified"));
  assert.equal(joined.a.manifest.input.lanes.length,6);
  const nested=cases(dir,"fn f(a:text,i:int,j:int,k:int,l:int)->text=text_slice(text_slice(a,i,j),k,l);",
    texts.flatMap(a=>edges.flatMap(i=>edges.map(j=>({a,i,j,k:1n,l:hi}))))
      .concat(texts.flatMap(a=>edges.flatMap(k=>edges.map(l=>({a,i:lo,j:hi,k,l}))))),"spans");
  assert.deepEqual(nested.a.manifest.output.spans,["a"]);
  assert.equal(nested.a.manifest.coordinates.length,1);
  // The wire ABI and previously emitted, fully verified element streams
  // remain compatible with the more economical direct-span projection.
  const legacySource="fn f(a:text,i:int,j:int)->text=text_slice(a,i,j);",
    legacyProgram=compileNative(legacySource),
    legacy=compileNativeLinuxBorrowed(legacyProgram,"f",{source:legacySource,enableSpans:false});
  assert.equal(legacy.manifest.output.mode,"stream");
  assert.deepEqual(verifyNativeLinuxExecutable(legacyProgram,"f",legacy.image,{selfhost:true}),legacy.manifest);
  assert.equal(output("text",execute(dir,legacy.image,input(legacyProgram,"f",{a:"abc",i:1n,j:hi}))),"bc");
  const badLegacy=Buffer.from(legacy.image);badLegacy[legacy.manifest.element.offset]=0xc3;
  assert.throws(()=>verifyNativeLinuxExecutable(legacyProgram,"f",badLegacy,{selfhost:true}));
  cases(dir,"fn f(a:text,i:int,j:int)->text=text_slice(text_concat(a,a),i,j);",
    texts.flatMap(a=>edges.flatMap(i=>edges.map(j=>({a,i,j})))),"spans");
  cases(dir,"fn f(a:text,b:text,c:bool,i:int)->text=c?text_slice(a,i,text_len(a)):text_slice(b,0,i);",
    pairs.flatMap(({a,b})=>edges.flatMap(i=>[false,true].map(c=>({a,b,i,c})))),"spans");
  cases(dir,"fn f(a:text,i:int,c:bool)->text=c?text_slice(a,0,i):text_slice(a,i,text_len(a));",
    texts.flatMap(a=>edges.flatMap(i=>[false,true].map(c=>({a,i,c})))),"spans");
  cases(dir,"fn f(a:text,b:text,c:text)->text=text_slice(text_concat(c,text_concat(b,a)),2,5000);",
    pairs.map(({a,b})=>({a,b,c:"\ud800abc"})),"spans");
  cases(dir,"fn f(a:text,i:int,j:int)->text=clip(a,i,j); fn clip(t:text,x:int,y:int)->text=text_slice(t,x,y);",
    texts.flatMap(a=>edges.flatMap(i=>edges.map(j=>({a,i,j})))),"spans",nativeGraphSchema);
  cases(dir,"fn f(a:ints,b:ints,c:bool)->ints=c?a:b;",
    [[],[lo,hi],Array.from({length:1025},(_,i)=>BigInt(i))].flatMap(a=>
      [[],[9n,0n]].flatMap(b=>[false,true].map(c=>({a,b,c})))),"spans");
  // All coordinates, bounds and the complete count are admitted before
  // the first result byte is written, including on precondition failure.
  const source="fn f(a:text,i:int,j:int)->text requires i>=0=text_slice(a,i,j);",
    {p,a}=build(source),failed=execute(dir,a.image,input(p,"f",{a:"abc",i:-1n,j:1n}));
  assert.equal(failed.status,3);assert.equal(failed.stdout.length,0);
  const isolated=compileNativeLinuxExecutable(p,"f",{source,selfhost:true,isolate:true});
  assert.equal(isolated.manifest.output.mode,"spans");
  assert.deepEqual(verifyNativeLinuxExecutable(p,"f",isolated.image,{selfhost:true,isolate:true}),isolated.manifest);
  assert.equal(output("text",execute(dir,isolated.image,input(p,"f",{a:"abc",i:1n,j:hi}))),"bc");
  const entry=joined.a.image.subarray(joined.a.manifest.entry.offset,joined.a.manifest.entry.offset+joined.a.manifest.entry.bytes);
  for(const [pattern,at,value] of [
    [[0x48,0x39,0xd0,0x0f,0x87],4,0x86],
    [[0x48,0x39,0xd1,0x0f,0x87],4,0x86],
    [[0x48,0x01,0x8c,0x24],1,0x29],
    [[0x48,0x8d,0x34,0x46],3,0xc6]
  ]){
    const i=entry.indexOf(Buffer.from(pattern));assert.ok(i>=0);
    const bad=Buffer.from(joined.a.image);bad[joined.a.manifest.entry.offset+i+at]=value;
    assert.throws(()=>verifyNativeLinuxExecutable(joined.p,"f",bad,{selfhost:true}));
  }
  for(const coordinate of joined.a.manifest.coordinates){
    const bad=Buffer.from(joined.a.image);bad[coordinate.offset]=0xc3;
    assert.throws(()=>verifyNativeLinuxExecutable(joined.p,"f",bad,{selfhost:true}));
  }
}));
test("nested dynamic local values share text and integer regions through records, sequences and active alternatives",{skip:!linux},()=>temp(dir=>{
  const text="A\u0000\ud800\uffff",long="中\udfff".repeat(2050);
  const texts=[[],[text,""],["",text],[long,text],[text,long]].filter(pair=>pair.length);
  const choices=texts.flatMap(([a,b])=>[false,true].map(c=>({a,b,c})));
  const indices=texts.flatMap(([a,b])=>edges.flatMap(i=>[{a,b,i},{a,b,i:1n}]));
  cases(dir,'fn f(a:text,b:text,c:bool)->text=field(c?record(payload:a):record(payload:b),"payload");',choices);
  cases(dir,'fn f(a:text,b:text,c:bool)->text=field(field(record(outer:record(payload:c?a:b)),"outer"),"payload");',choices);
  cases(dir,'fn f(a:text,b:text,i:int)->text=seq_get(seq(text,a,b),i,a);',indices);
  cases(dir,'fn f(a:text,b:text,i:int)->text=seq_get(seq_set(seq(text,a,b),i,b),0,a);',indices);
  const R="record(payload:text)",C="choice(error:text,ok:"+R+")";
  const choiceSource='fn f(a:text,b:text,c:bool)->text=match(c?variant('+C+',"ok",record(payload:a)):variant('+C+',"error",b),ok(r):field(r,"payload"),error(t):t);';
  const choice=cases(dir,choiceSource,choices);
  // Canonical graph input must compile as well as original authored text.
  // Its lowered match contains synthetic empty text fallbacks.
  const ir=compileNativeLinuxExecutable(choice.p,"f",{selfhost:true});
  assert.deepEqual(verifyNativeLinuxExecutable(choice.p,"f",ir.image,{selfhost:true}),ir.manifest);
  for(const args of choices)assert.equal(output("text",execute(dir,ir.image,input(choice.p,"f",args))),runNativeProgram(choice.p,"f",args));
  cases(dir,'fn f(a:text,b:text,i:int)->text=field(seq_get(seq('+R+',record(payload:a),record(payload:b)),i,record(payload:b)),"payload");',indices);
  cases(dir,'fn f(a:ints,b:ints,i:int)->ints=seq_get(seq(ints,a,b),i,a);',
    edges.map(i=>({a:[lo,hi],b:[3n,0n],i})));
  const source='fn f(a:text,b:text,i:int)->int=text_len(seq_get(seq(text,a,b),i,a));',
    {p,a}=build(source);
  for(const args of indices){
    const result=execute(dir,a.image,input(p,"f",args));
    assert.equal(result.status,0);
    assert.equal(result.stdout.readBigInt64LE(),runNativeProgram(p,"f",args));
  }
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
  const concat=build("fn f(a:ints,b:ints)->ints=ints_concat(b,a);");
  assert.deepEqual(concat.a.manifest.output.segments,["b","a"]);
  const wrong=Buffer.from(concat.a.image),entryEnd=concat.a.manifest.entry.offset+concat.a.manifest.entry.bytes;
  // Find the second actual bulk transfer and replace its count lane
  // with the other region's count. A same-width opcode is not evidence.
  const shifts=[];for(let at=concat.a.manifest.entry.offset;at<entryEnd-4;at++)
    if(wrong.subarray(at,at+4).equals(Buffer.from([0x48,0xc1,0xe2,3])))shifts.push(at);
  assert.equal(shifts.length,2);
  const countAt=shifts[1]-8;
  assert.deepEqual([...wrong.subarray(countAt,countAt+4)],[0x48,0x8b,0x94,0x24]);
  wrong.writeUInt32LE(wrong.readUInt32LE(countAt+4)+16,countAt+4);
  assert.throws(()=>verifyNativeLinuxExecutable(concat.p,"f",wrong,{selfhost:true}));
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
