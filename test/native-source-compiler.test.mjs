import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNativeLinuxFrontend} from "../src/native-machine-linux-frontend.mjs";
import {verifyNativeLinuxFrontend} from "../src/native-machine-linux-frontend-verify.mjs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {linuxExecutableDomain} from "../src/native-machine-linux-domain.mjs";
import {packNativeMachineArguments,nativeMachineOutputLayout} from "../src/native-machine-domain.mjs";
import {typedRecordCoordinate} from "../src/native-value-coordinates.mjs";
import {parseNativeExpressionGraph} from "../src/native-parser-graph.mjs";
import {linkNativeLinuxScalar} from "../src/native-machine-linux-container.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {selfhostModules,readSelfhostSource,nativeSourceCommandModule} from "../src/selfhost/modules.mjs";
import {compileNativeLinuxSourceScalar,NativeSourceProjectionUnsupported,compileNativeSourceInventory,decodeNativeSourceInventory} from "../src/native-machine-linux-source.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
const linux=process.platform==="linux"&&process.arch==="x64";
function temp(fn){
  const dir=mkdtempSync(join(tmpdir(),"gs-source-compiler-"));
  try{return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}
}
function input(source,ordinal=0,observation){
  const header=observation===undefined?16:24,b=Buffer.alloc(header+4*source.length);
  b.writeBigUInt64LE(BigInt(source.length));b.writeBigUInt64LE(BigInt(ordinal),8);
  if(observation!==undefined)b.writeBigUInt64LE(BigInt(observation),16);
  for(let i=0;i<source.length;i++)b.writeInt32LE(source.charCodeAt(i),header+4*i);
  return b;
}
let compiled;
function compiler(dir){
  compiled??=compileNativeLinuxFrontend(undefined,{mode:"compiler"});
  const file=join(dir,"compiler");writeFileSync(file,compiled.image,{mode:0o700});
  const run=b=>spawnSync(file,[],{input:b,env:{PATH:""},timeout:15000,maxBuffer:2*1024*1024});
  return {...compiled,run};
}
function checked(p,name,bytes){
  return verifyNativeMachine(p,name,bytes,{width:64,interpretation:"signed"});
}
test("direct GS source compilation links and verifies complete Linux executables",{skip:!linux},()=>temp(dir=>{
  const cases=[
    {source:"fn answer()->int=42;",name:"answer",samples:[{}]},
    {source:"fn z(x:int)->int=x; fn a(x:int)->int=z(x);",name:"a",samples:[{x:-(1n<<63n)},{x:7n},{x:(1n<<63n)-1n}]},
    {source:"fn square(x:int)->int requires -100<=x<=100 = x*x;",name:"square",samples:[{x:-100n},{x:0n},{x:100n}],reject:[[-101n],[101n]]},
    {source:"fn choose(b:bool,x:int)->int=b?x:0;",name:"choose",samples:[{b:true,x:17n},{b:false,x:17n}],reject:[[-1n,17n],[2n,17n]]},
    {source:"fn field_value(r:record(b:int,a:int))->int=r.a;",name:"field_value",samples:[{r:{a:19n,b:31n}}]}
  ];
  for(const {source,name,samples,reject=[]} of cases){
    const p=compileNative(source),artifact=compileNativeLinuxSourceScalar(p,name,{source});
    assert.deepEqual(verifyNativeLinuxExecutable(p,name,artifact.image),artifact.manifest);
    assert.equal(artifact.manifest.runtime.interpreter,false);
    assert.equal(artifact.manifest.runtime.dynamicLinker,false);
    const file=join(dir,name);
    writeFileSync(file,artifact.image,{mode:0o700});
    const run=lanes=>{
      const data=Buffer.alloc(8*lanes.length);
      lanes.forEach((v,i)=>data.writeBigInt64LE(BigInt(v),8*i));
      return spawnSync(file,[],{input:data,timeout:5000});
    };
    for(const args of samples){
      const result=run(packNativeMachineArguments(p,name,args).lanes);
      assert.equal(result.status,0,source);
      assert.equal(result.stdout.readBigInt64LE(),runNativeProgram(p,name,args));
    }
    for(const lanes of reject){
      const result=run(lanes);assert.equal(result.status,3,source);
      assert.equal(result.stdout.length,0);
    }
  }
  const source="fn f(x:int)->int=x;";
  assert.throws(()=>compileNativeLinuxSourceScalar(compileNative(source),"f",
    {source:"fn f(x:int)->int=x-x;"}),/source transport differs/);
  assert.throws(()=>compileNativeLinuxSourceScalar(source,"absent"),/Unknown GS function/);
  assert.throws(()=>compileNativeLinuxSourceScalar("fn f(x:int)->int=x+1;","f"),/exact result does not fit/);
}));

test("ordinary selfhost executable export prefers original source and retains verified graph lowering only for unsupported projection",{skip:!linux},()=>{
  const source="fn twice(x:int)->int requires -100<=x<=100 = x+x; fn f(x:int)->int requires -100<=x<=100 = twice(x)+1;";
  const program=compileNative(source),options={source,isolate:true};
  const direct=compileNativeLinuxSourceScalar(program,"f",options),
    selected=compileNativeLinuxExecutable(program,"f",{...options,selfhost:true});
  assert.deepEqual(selected.image,direct.image);
  assert.deepEqual(selected.manifest,direct.manifest);
  assert.deepEqual(verifyNativeLinuxExecutable(program,"f",selected.image,{isolate:true}),selected.manifest);
  const recurrence="fn step(s:int,i:int)->int=s+i; fn f(x:int)->int requires 0<=x<=1000000 = iterate(step,x,0);",
    p=compileNative(recurrence);
  assert.throws(()=>compileNativeLinuxSourceScalar(p,"f",{source:recurrence}),NativeSourceProjectionUnsupported);
  const fallback=compileNativeLinuxExecutable(p,"f",{source:recurrence,selfhost:true,isolate:true});
  assert.equal(fallback.manifest.status,"verified");
  assert.deepEqual(verifyNativeLinuxExecutable(p,"f",fallback.image,{isolate:true}),fallback.manifest);
  assert.throws(()=>compileNativeLinuxExecutable(program,"f",{source:"fn f(x:int)->int=x;",selfhost:true}),/source transport differs/);
  assert.throws(()=>compileNativeLinuxExecutable(compileNative("fn f(x:int)->int=x+1;"),"f",{selfhost:true}),/exact result does not fit/);
});

test("GS source owns exact text literal decoding, scalar demands and decoded structural labels",{skip:!linux},()=>temp(dir=>{
  const literal='"A\\n\\r\\t\\b\\f\\/\\\\\\"\\u0000\\uD800\\uDfff\\uFFFF"';
  const value=JSON.parse(literal);
  const cases=[
    ['fn f()->int=text_len('+literal+');',[{}]],
    ['fn f(i:int)->int=text_at('+literal+',i);',[-2,-1,...Array.from({length:value.length+2},(_,i)=>i)].map(i=>({i:BigInt(i)}))],
    ['fn f()->int="\\u0061"=="a"?1:0;',[{}]],
    ['fn f()->int="ab"!="a"?1:0;',[{}]],
    ['fn f(x:int)->int=field(record(a:x),"\\u0061");',[{x:-7n},{x:9n}]],
    ['fn f(x:int)->int=text_len(x<0?"negative":"positive");',[{x:-7n},{x:9n}]]
  ];
  for(const [source,samples] of cases){
    const p=compileNative(source),artifact=compileNativeLinuxSourceScalar(p,"f",{source,isolate:true});
    assert.deepEqual(verifyNativeLinuxExecutable(p,"f",artifact.image,{isolate:true}),artifact.manifest);
    const file=join(dir,"text");
    writeFileSync(file,artifact.image,{mode:0o700});
    for(const args of samples){
      const lanes=packNativeMachineArguments(p,"f",args).lanes,data=Buffer.alloc(8*lanes.length);
      lanes.forEach((v,i)=>data.writeBigInt64LE(BigInt(v),8*i));
      const r=spawnSync(file,[],{input:data,env:{PATH:""},timeout:5000});
      assert.equal(r.status,0,source);
      assert.equal(r.stdout.readBigInt64LE(),runNativeProgram(p,"f",args),source);
    }
  }
  const c=compiler(dir);
  for(const bad of ['"\\q"','"\\u12xz"','"\\u123"','"a\tb"']){
    const r=c.run(input("fn f()->int=text_len("+bad+");"));
    assert.equal(r.status,3,bad);
    assert.equal(r.stdout.length,0,bad);
  }
}));

test("direct GS source compilation builds only the requested typed result coordinate",{skip:!linux},()=>temp(dir=>{
  const cases=[
    {source:"fn f(b:bool,x:int,y:int)->record(a:int,b:int)=record(a:b?x:0,b:y*y);",
      selected:[0],samples:[{b:true,x:7n,y:1n<<62n},{b:false,x:-9n,y:1n<<62n}],reject:[2n,7n,0n]},
    {source:"fn f(x:int)->record(a:int,b:bool)=record(a:x,b:x<0);",
      selected:[0,1],samples:[{x:-(1n<<63n)},{x:0n},{x:(1n<<63n)-1n}]},
    {source:'fn f(x:int)->choice(b:int,a:int)=x<0?variant(choice(b:int,a:int),"a",x):variant(choice(b:int,a:int),"b",x);',
      selected:[0,1,2],samples:[{x:-7n},{x:9n}]}
  ];
  for(const {source,selected,samples,reject} of cases){
    const p=compileNative(source),f=p.functions[0],layout=nativeMachineOutputLayout(f);
    for(const observation of selected){
      const {image,manifest}=compileNativeLinuxSourceScalar(p,"f",{source,observation});
      assert.deepEqual(manifest.output.coordinate,layout[observation]);
      assert.deepEqual(verifyNativeLinuxExecutable(p,"f",image,{observation}),manifest);
      const file=join(dir,"observe");writeFileSync(file,image,{mode:0o700});
      const run=lanes=>{
        const data=Buffer.alloc(8*lanes.length);
        lanes.forEach((v,i)=>data.writeBigInt64LE(BigInt(v),8*i));
        return spawnSync(file,[],{input:data,timeout:5000});
      };
      for(const args of samples){
        const result=run(packNativeMachineArguments(p,"f",args).lanes);
        assert.equal(result.status,0,source);
        assert.equal(result.stdout.readBigInt64LE(),
          BigInt(typedRecordCoordinate(runNativeProgram(p,"f",args),f.resultType,layout[observation].path)??0));
      }
      if(reject){
        const result=run(reject);assert.equal(result.status,3);assert.equal(result.stdout.length,0);
      }
    }
  }
  const source="fn f(x:int,y:int)->record(a:int,b:int)=record(a:x,b:y*y);";
  assert.throws(()=>compileNativeLinuxSourceScalar(source,"f",{observation:1}),/exact result does not fit/);
}));

test("one native GS compiler turns original source units into independently verified arithmetic code",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir);
  assert.equal(c.manifest.runtime.recordEntries,12);
  assert.ok(Object.hasOwn(c.manifest.kernel.entrypoints,"sl_expand_chunk"));
  assert.equal(c.manifest.runtime.processes,1);
  assert.equal(c.manifest.runtime.arenaMappings,1);
  assert.equal(c.manifest.runtime.intermediateTransfers,0);
  assert.equal(c.manifest.output.encoding,"u8");
  assert.deepEqual(verifyNativeLinuxFrontend(undefined,c.image,{mode:"compiler"}),c.manifest);
  const cases=[
    ["fn f()->int=42;","f",0],
    ["fn f(x:int)->int=x;","f",0],
    ["fn f(x:int)->int=x-x;","f",0],
    ["fn f(x:int,y:int)->int requires -100<=x<=100 && -100<=y<=100 = x*y+x-y;","f",0],
    ["fn a(x:int)->int=x; fn b(y:int)->int=y-y;","b",1],
    ["fn f(x:int)->int=(x*18446744073709551616+x)-x*18446744073709551616;","f",0],
    ["fn f()->int=-9223372036854775808;","f",0],
    ["fn f(x:int) ensures result==x;","f",0],
    ["fn f()->int ensures result==1 = 1;","f",0],
    ["fn f(a:int,b:int,c:int,d:int,e:int,f:int)->int requires -10<=a<=10 && -10<=b<=10 && -10<=c<=10 && -10<=d<=10 && -10<=e<=10 && -10<=f<=10 = (a+b)*(c+d)-(e*f);","f",0]
  ];
  for(const [source,name,ordinal] of cases){
    const data=input(source,ordinal),r=c.run(data);
    assert.equal(r.status,0,source);assert.equal(checked(compileNative(source),name,r.stdout).status,"verified");
    assert.deepEqual(c.run(data).stdout,r.stdout,source);
  }
}));
test("native source compiler emits a real GS-owned bootstrap function from its dependency closure",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),target=selfhostModules.find(m=>m.source==="selfhost/frontend.gs"),
    source=readSelfhostSource(target),p=compileNative(source),name="frontend_grammar_words",
    ordinal=p.functions.findIndex(f=>f.name===name),r=c.run(input(source,ordinal));
  assert.ok(ordinal>=0);assert.equal(r.status,0);assert.equal(checked(p,name,r.stdout).status,"verified");
  const image=linkNativeLinuxScalar(0,r.stdout,null),manifest=verifyNativeLinuxExecutable(p,name,image);
  assert.equal(manifest.status,"verified");
  const file=join(dir,"component");writeFileSync(file,image,{mode:0o700});
  const v=spawnSync(file,[],{input:Buffer.alloc(0),env:{PATH:""},timeout:5000});
  assert.equal(v.status,0);assert.equal(v.stdout.readBigInt64LE(),runNativeProgram(p,name,{}));
}));
test("source compiler handles invalid geometry, names and unsupported semantic projections without output",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir);
  for(const [source,ordinal] of [
    ["fn f(x:int)->int=x;",1],["fn f(x:int)->int=y;",0],
    ["fn f(x:ints)->int=ints_len(x);",0],["fn f(x:int)->bool=x;",0],
    ["fn f(x:int,x:int)->int=x;",0],["fn f()->int=1; fn f()->int=2;",0],
    ["fn f(x:int)->int=x?1:2;",0],["fn f(x:int)->int=x<0?1:false;",0],
    ["fn f(x:int)->int=let y=x in y+y",0],["fn f(x:int)->int=let y=z in x;",0],
    ["fn f(x:int)->int=let y=x in (let y=1 in y)+z;",0],["fn f(x:int)->int=x",0],
    ["fn f()->int ensures result>0;",0]
  ]){
    const r=c.run(input(source,ordinal));
    assert.equal(r.status,3,source);assert.equal(r.stdout.length,0,source);
  }
  const good=input("fn f()->int=1;"),short=c.run(good.subarray(0,-1));
  assert.equal(short.status,2);assert.equal(short.stdout.length,0);
  // Native source emission is a candidate: machine proof, not the
  // compiler's success status, establishes exact mathematical fit.
  const source="fn f(x:int)->int=x+1;",r=c.run(input(source));
  assert.equal(r.status,0);assert.throws(()=>checked(compileNative(source),"f",r.stdout),/exact result does not fit/);
}));
test("source compiler image decoder rejects protocol and embedded kernel mutations",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir);
  for(const at of [176,c.manifest.kernel.offset,c.manifest.grammar.offset]){
    const b=Buffer.from(c.image);b[at]^=1;
    assert.throws(()=>verifyNativeLinuxFrontend(undefined,b,{mode:"compiler"}),/GS Linux/);
  }
}));
test("existing CLI builds and verifies the standalone native source compiler",{skip:!linux},()=>temp(dir=>{
  const cli=new URL("../src/cli.mjs",import.meta.url).pathname,compiler=join(dir,"compiler"),
    source=join(dir,"f.gs"),kernel=join(dir,"f.bin"),text="fn f(x:int)->int=x-x;";
  writeFileSync(source,text);
  const call=(...args)=>spawnSync(process.execPath,[cli,...args],{env:{PATH:""},timeout:30000,maxBuffer:8*1024*1024});
  const a=call("native-linux-frontend",compiler,"--compiler"),
    b=call("native-linux-frontend-check",compiler,"--compiler");
  assert.equal(a.status,0,a.stderr.toString());assert.equal(b.status,0,b.stderr.toString());
  assert.deepEqual(JSON.parse(a.stdout),JSON.parse(b.stdout));
  const r=spawnSync(compiler,[],{input:input(text),env:{PATH:""},timeout:10000});
  assert.equal(r.status,0);writeFileSync(kernel,r.stdout);
  const proof=call("native-machine-check",source,"f",kernel,"64","signed");
  assert.equal(proof.status,0,proof.stderr.toString());
  assert.equal(JSON.parse(proof.stdout).status,"verified");
}));

function executeVerifiedCandidate(dir,p,bytes,samples,reference){
  const {fn,guard,guardName}=linuxExecutableDomain(p,"f"),
    admission=guard?Buffer.from(compileNativeMachine(guard,guardName,{target:"x86_64-sysv"}).hex,"hex"):null,
    image=linkNativeLinuxScalar(fn.parameters.length,bytes,admission);
  assert.equal(verifyNativeLinuxExecutable(p,"f",image).status,"verified");
  const file=join(dir,"candidate");writeFileSync(file,image,{mode:0o700});
  for(const values of samples){
    const input=Buffer.alloc(8*values.length);values.forEach((v,i)=>input.writeBigInt64LE(BigInt(v),8*i));
    const r=spawnSync(file,[],{input,env:{PATH:""},timeout:5000});
    assert.equal(r.status,0,String(r.signal??r.error));
    assert.equal(r.stdout.readBigInt64LE(),reference?reference(values):
      runNativeProgram(p,"f",Object.fromEntries(fn.parameters.map((q,i)=>[q.name,values[i]]))));
  }
}
test("native source compiler verifies and executes typed scalar control on signed boundaries",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),edges=[-(1n<<63n),-1n,0n,1n,(1n<<63n)-1n];
  for(const body of [
    "x<y?x:y","x<=y?1:2","x>y?1:2","x>=y?1:2","x==y?1:2","x!=y?1:2",
    "x<0 || y>=1 ? 1 : 2","x<0 && y>=1 ? 1 : 2","!(x==y)?3:4",
    "(x<y?true:false)?1:2","(x<y)==(y<x)?1:2","(x<0?1:2)+(y>0?3:4)",
    "x<0?1:x==0?2:3","-1<x<y?1:2"
  ]){
    const source="fn f(x:int,y:int)->int="+body+";",p=compileNative(source),r=c.run(input(source));
    assert.equal(r.status,0,source);
    const proof=checked(p,"f",r.stdout);assert.equal(proof.status,"verified");
    assert.ok(proof.scalarControl,source);
    executeVerifiedCandidate(dir,p,r.stdout,edges.flatMap(x=>edges.map(y=>[x,y])));
  }
}));
test("source lexical bindings share values, restore nested scopes and remove dead machine rows",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),identity=c.run(input("fn f(x:int)->int=x;")).stdout;
  for(const body of ["let a=x in a","let a=x*x in x","let a=x,b=a in b","let c=x+1<0 in x"]){
    const source="fn f(x:int)->int="+body+";",r=c.run(input(source));
    assert.equal(r.status,0,source);assert.deepEqual(r.stdout,identity,source);
    assert.equal(checked(compileNative(source),"f",r.stdout).status,"verified");
  }
  const graph=parseNativeExpressionGraph("let a=x*x in a+a");
  assert.equal(graph.expression.args[0],graph.expression.args[1]);
  assert.deepEqual(parseNativeExpressionGraph("let a=x in (let a=1 in a)+a").expression,
    {op:"add",args:[{op:"literal",value:"1"},{op:"var",name:"x"}]});
  for(const body of ["let x=1 in x","let a=x, a=1 in a","let a=x in (let a=1 in a)+a-a",
    "let a=x in (let a=a+1 in a)-a","let c=x<0 in c?1:2"]){
    const source="fn f(x:int)->int requires -10<=x<=10 = "+body+";",p=compileNative(source),r=c.run(input(source));
    assert.equal(r.status,0,source);assert.equal(checked(p,"f",r.stdout).status,"verified");
    executeVerifiedCandidate(dir,p,r.stdout,[[-10],[-1],[0],[10]]);
  }
}));
test("shared typed source DAG survives spilled values and repeated conditional consumers",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),names=Array.from({length:24},(_,i)=>"v"+i),
    source="fn f(x:int,y:int)->int requires -10<=x<=10 && -10<=y<=10 = let c=x<y,"+
      names.map((v,i)=>v+"=x*"+(i+1)+"+y").join(",")+" in "+
      names.map((v,i)=>"(c?"+v+":"+names[(i+1)%names.length]+")").join("+")+";";
  const p=compileNative(source),r=c.run(input(source));assert.equal(r.status,0);
  const proof=checked(p,"f",r.stdout);
  assert.ok(proof.stackBytes>0);assert.ok(proof.stackReads>0);assert.ok(proof.scalarControl);
  executeVerifiedCandidate(dir,p,r.stdout,[[-10,10],[10,-10],[0,0],[-7,3],[9,10]]);
}));
test("scalar control proof rejects wrapped comparisons, changed conditions and nonzero high-byte encodings",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),source="fn f(x:int)->int=x<0?1:2;",p=compileNative(source),r=c.run(input(source));
  assert.equal(r.status,0);
  const cc=r.stdout.indexOf(Buffer.from([0x0f,0x9c])),zx=r.stdout.indexOf(Buffer.from([0x0f,0xb6]));
  assert.ok(cc>=0&&zx>=0);
  for(const [offset,value] of [[cc+1,0x9d],[zx+1,0xb7]]){
    const bad=Buffer.from(r.stdout);bad[offset]=value;assert.throws(()=>checked(p,"f",bad));
  }
  const testAt=r.stdout.findIndex((v,i)=>v===0x85&&i>0&&r.stdout[i-1]>=0x48&&r.stdout[i-1]<=0x4f);
  assert.ok(testAt>0);
  const clobber=Buffer.concat([r.stdout.subarray(0,testAt+2),Buffer.from([0x48,0x83,0xc0,0]),r.stdout.subarray(testAt+2)]);
  assert.throws(()=>checked(p,"f",clobber));
  const overflow="fn f(x:int)->int=x+1<0?1:2;",raw=c.run(input(overflow));
  assert.equal(raw.status,0);
  assert.throws(()=>checked(compileNative(overflow),"f",raw.stdout),/comparison operand is not proved exact/);
}));

test("native source linker resolves forward calls, inferred boolean results and typed actual arguments",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir);
  const sources=[
    "fn f(x:int,y:int)->int=pick(x,y); fn pick(a:int,b:int)->int=smaller(a,b)?a:b; fn smaller(a:int,b:int) ensures result==a<b;",
    "fn f(x:int)->int requires -10<=x<=10 = twice(x)+twice(x); fn twice(v:int)->int=square(v)+square(v); fn square(a:int)->int=a*a;",
    "fn f(x:int)->int = choose(x,x<0); fn choose(v:int,b:bool)->int=b?v:0;",
    "fn g(v:int)->int=v; fn f(x:int)->int=g(x);",
    "fn f()->int=g(); fn g()->int=42;"
  ];
  for(const source of sources){
    const p=compileNative(source),ordinal=p.functions.findIndex(f=>f.name==="f"),r=c.run(input(source,ordinal));
    assert.equal(r.status,0,source);
    const proof=checked(p,"f",r.stdout);assert.equal(proof.status,"verified");
    assert.ok(proof.callComposition?.dependencies.length);
    const f=p.functions.find(f=>f.name==="f"),samples=f.parameters.length===0?[[]]:
      f.parameters.length===1?[[-10],[-1],[0],[10]]:[[-5,3],[4,1],[0,0]];
    executeVerifiedCandidate(dir,p,r.stdout,samples);
  }
}));
test("native linker interns identical applications and machine rows across declarations",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),sources=[
    "fn f(x:int)->int requires -10<=x<=10 = let a=x*x in a+a;",
    "fn f(x:int)->int requires -10<=x<=10 = g(x)+g(x); fn g(v:int)->int=v*v;",
    "fn f(x:int)->int requires -10<=x<=10 = g(x)+h(x); fn g(v:int)->int=v*v; fn h(z:int)->int=z*z;"
  ];
  const outputs=sources.map(source=>{
    const r=c.run(input(source));assert.equal(r.status,0,source);
    assert.equal(checked(compileNative(source),"f",r.stdout).status,"verified");return r.stdout;
  });
  assert.deepEqual(outputs[0],outputs[1]);assert.deepEqual(outputs[0],outputs[2]);
}));
test("native link demand excludes unused calls and unrelated non-scalar declarations",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),identity=c.run(input("fn f(x:int)->int=x;")).stdout;
  for(const source of [
    "fn f(x:int)->int=let a=unused(x) in x; fn unused(v:int)->ints=ints(v,v);",
    "fn f(x:int)->int=x; fn unrelated(v:ints)->ints=v;",
    "fn f(x:int)->int=let a=unused(x) in x; fn unused(v:int)->int requires v>0=v;"
  ]){
    const p=compileNative(source),r=c.run(input(source));assert.equal(r.status,0,source);
    assert.deepEqual(r.stdout,identity);assert.equal(checked(p,"f",r.stdout).status,"verified");
  }
}));
test("link continuations traverse deep forward dependency graphs without duplicating machine code",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),n=160,
    source="fn f(x:int)->int=h0(x);"+Array.from({length:n},(_,i)=>
      "fn h"+i+"(v:int)->int="+(i===n-1?"v":"h"+(i+1)+"(v)")+";").join("");
  const r=c.run(input(source));assert.equal(r.status,0);
  assert.equal(r.stdout.length,4);
  const p=compileNative(source),proof=checked(p,"f",r.stdout);
  assert.equal(proof.callComposition.dependencies.length,n);
  executeVerifiedCandidate(dir,p,r.stdout,[[-100],[0],[100]]);
}));
test("native source linker rejects unresolved calls, active cycles, arity and type mismatches",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir);
  for(const source of [
    "fn f(x:int)->int=missing(x);",
    "fn f(x:int)->int=f(x);",
    "fn f(x:int)->int=g(x); fn g(v:int)->int=f(v);",
    "fn f(x:int)->int=g(x); fn g(v:int,w:int)->int=v;",
    "fn f(x:int)->int=g(x); fn g(v:bool)->int=1;",
    "fn f(x:int)->int=g(x); fn g(v:int)->bool=true;",
    // Partial call bodies can produce a candidate. Their admission
    // is checked against the original caller at the machine boundary.
    "fn f(x:int)->int=let g=x in g(x); fn g(v:int)->int=v;",
    "fn f(x:int)->int=g(x); fn g(v:int)->ints=ints(v);",
    "fn f(x:int)->int=ints_get(ints(x),false,0);",
    "fn f(x:int)->int=ints_len(ints(true));",
    "fn f(x:int)->int=seq_len(seq(int,true));",
    "fn f(x:int)->int=seq_len(seq(bool,true,x));",
    "fn f(x:int)->int=ints_len(ints_set(ints(x),0,true));",
    "fn f(x:int)->int=ints_get(ints(x),0,false)?1:0;",
    "fn f(x:int)->int=ints_len(seq(bool,true));",
    "fn f(x:int)->int=ints_len(ints_concat(ints(x),x));",
    "fn f(x:int)->int=ints_get(ints(x),0);",
    "fn f(x:int)->int=ints_len(x);"
  ]){
    const r=c.run(input(source));assert.equal(r.status,3,source);assert.equal(r.stdout.length,0);
  }
}));

test("source compiler emits admitted partial helper candidates, verified against the original domain",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),source="fn f(x:int)->int requires -10<=x<=10 = x<0?g(-x):g(x); fn g(v:int)->int requires v>=0=v*v;",
    p=compileNative(source),r=c.run(input(source));
  assert.equal(r.status,0);
  const proof=checked(p,"f",r.stdout);
  assert.equal(proof.callComposition.admission.claim,"call-safe");
  executeVerifiedCandidate(dir,p,r.stdout,[[-10],[-1],[0],[1],[10]]);
  const bad=source.replace("requires v>=0","requires v>0"),raw=c.run(input(bad));
  assert.equal(raw.status,0);assert.deepEqual(raw.stdout,r.stdout);
  assert.throws(()=>checked(compileNative(bad),"f",raw.stdout),/call-admission-failed/);
}));

test("the freestanding GS source compiler specializes local sequence views and scalar element demand",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),edges=[-(1n<<63n),-1n,0n,1n,2n,3n,4n,(1n<<63n)-1n];
  const cases=[
    "fn f(x:int)->int=ints_len(ints());",
    "fn f(x:int)->int=ints_len(ints(x,x+1,2,3,4,5,6,7,8,9));",
    "fn f(x:int)->int=ints_get(ints(x,2,3),0,99);",
    "fn f(x:int,i:int)->int=ints_get(ints(x,2,3),i,99);",
    "fn f(x:int,i:int)->int=ints_get(ints(x),i,99);",
    "fn f(x:int,i:int)->int=ints_get(ints_concat(ints(x,2),ints(3,4)),i,99);",
    "fn f(x:int,i:int,j:int)->int=ints_get(ints_set(ints(x,2,3),i,42),j,99);",
    "fn f(x:int,i:int)->int=ints_get(x<0?ints(x):ints(2,3),i,99);",
    "fn f(x:int,i:int)->int=read(make(x),i); fn make(v:int)->ints=ints(v,v); fn read(v:ints,i:int)->int=ints_get(v,i,99);",
    "fn f(x:int,i:int)->int=let a=ints(x,2),b=ints_concat(a,a) in ints_get(b,i,99);",
    "fn f(x:int,i:int)->int=let a=ints(x),b=ints_set(a,i,7) in ints_get(b,i,99)+ints_get(b,i,99);"
  ];
  for(const source of cases){
    // The final sum has a bounded result even when a stored element
    // is arbitrary: its selected value is either 7 or 99.
    const p=compileNative(source,{schema:nativeGraphSchema}),r=c.run(input(source));
    assert.equal(r.status,0,source);
    assert.equal(checked(p,"f",r.stdout).status,"verified",source);
    const arity=p.functions[0].parameters.length,
      samples=[-5n,0n,42n].flatMap(x=>arity===1?[[x]]:edges.map(i=>arity===2?[x,i]:[x,i,i===1n?0n:1n]));
    executeVerifiedCandidate(dir,p,r.stdout,samples);
    if(source.includes("ints_get(ints(x,2,3),0,"))assert.equal(r.stdout.length,4);
  }
}));
test("a native source graph of a trillion logical elements compiles without materializing the collection",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),n=40,body="let s0=ints(x),"+Array.from({length:n},(_,i)=>
    "s"+(i+1)+"=ints_concat(s"+i+",s"+i+")").join(",")+" in ",count=1n<<BigInt(n);
  const samples=[-1n,0n,count-1n,count,(1n<<63n)-1n,-(1n<<63n)].map(i=>[42n,i]);
  for(const [expr,expected] of [["ints_get(s"+n+",i,99)",([x,i])=>i>=0n&&i<count?x:99n],["ints_len(s"+n+")",()=>count]]){
    const source="fn f(x:int,i:int)->int="+body+expr+";",p=compileNative(source,{schema:nativeGraphSchema}),r=c.run(input(source));
    assert.equal(r.status,0);assert.equal(checked(p,"f",r.stdout).status,"verified");
    assert.ok(r.stdout.length<80);
    executeVerifiedCandidate(dir,p,r.stdout,samples,expected);
  }
}));
test("independent scalar refinement accepts equivalent integer partitions but rejects a different element result",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),source="fn f(x:int,i:int)->int=ints_get(ints(x,2,3),i,99);",
    equivalent="fn f(x:int,i:int)->int=i==2?3:i==1?2:i==0?x:99;",r=c.run(input(equivalent)),
    p=compileNative(source);
  assert.equal(r.status,0);assert.equal(checked(p,"f",r.stdout).status,"verified");
  assert.throws(()=>checked(compileNative(source.replace(",99)",",98)")),"f",r.stdout),/differs/);
}));

test("native named product interning is order independent, with nested field and helper demands",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),id=c.run(input("fn f(x:int,y:int)->int=x;")).stdout,
    labels=Array.from({length:48},(_,i)=>"m"+i),
    fields=labels.map((name,i)=>name+":"+(i===17?"x":"y")),
    source="fn f(x:int,y:int)->int=let a=record("+fields.join(",")+"),b=record("+fields.slice().reverse().join(",")+") in a==b?a.m17:y;";
  const p=compileNative(source,{schema:nativeGraphSchema}),r=c.run(input(source));
  assert.equal(r.status,0);assert.deepEqual(r.stdout,id);
  assert.equal(checked(p,"f",r.stdout).status,"verified");
  const cases=[
    "fn f(x:int,y:int)->int=let a=record(z:x,b:record(c:y,d:x)),b=record(b:record(d:x,c:y),z:x) in a==b?a.b.c:0;",
    "fn f(x:int,y:int)->int=pick(record(a:x,b:record(c:y)));fn pick(v:record(b:record(c:int),a:int))->int=v.b.c;",
    "fn f(x:int,y:int)->int=let r=make(x,y) in r.a.b;fn make(x:int,y:int)->record(a:record(b:int),c:int)=record(c:y,a:record(b:x));",
    "fn f(x:int,y:int)->int=let r=x<y?record(a:x,b:y):record(b:x,a:y) in r.a;",
    "fn f(x:int,y:int)->int=let a=record(a:x,b:record(c:y)),b=record(a:y,b:record(c:x)) in a!=b?1:2;",
    "fn f(x:int,y:int)->int=let a=record(a:record(b:x)),b=record(a:record(b:y)),r=x<0?a:b in r==a?1:2;",
    'fn f(x:int,y:int)->int=field(record(a:x,b:y),"a");'
  ];
  const edges=[-(1n<<63n),-1n,0n,1n,(1n<<63n)-1n];
  for(const source of cases){
    const p=compileNative(source),r=c.run(input(source));assert.equal(r.status,0,source);
    assert.equal(checked(p,"f",r.stdout).status,"verified");
    executeVerifiedCandidate(dir,p,r.stdout,edges.flatMap(x=>edges.map(y=>[x,y])));
  }
}));
test("record and collection observations compose through the shared source demand continuations",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),cases=[
    "fn f(x:int,i:int)->int=let r=record(a:ints(x,2)) in ints_get(r.a,i,99);",
    "fn f(x:int,i:int)->int=let r=x<0?record(a:ints(x)):record(a:ints(2,3)) in ints_get(r.a,i,99);",
    "fn f(x:int,i:int)->int=read(make(x),i);fn make(x:int)->record(a:record(v:ints))=record(a:record(v:ints(x,2,3)));fn read(r:record(a:record(v:ints)),i:int)->int=ints_get(r.a.v,i,99);",
    "fn f(x:int,i:int)->int=let r=record(a:ints(x,2)),v=ints_set(r.a,i,7) in ints_get(v,i,99);"
  ];
  const samples=[-10n,0n,42n].flatMap(x=>[-(1n<<63n),-1n,0n,1n,2n,3n,(1n<<63n)-1n].map(i=>[x,i]));
  for(const source of cases){
    const p=compileNative(source),r=c.run(input(source));assert.equal(r.status,0,source);
    assert.equal(checked(p,"f",r.stdout).status,"verified");executeVerifiedCandidate(dir,p,r.stdout,samples);
  }
}));
test("native structural alternatives keep only demanded active payloads and compare canonical tags",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),T="choice(a:int,b:int)",C="choice(error:int,ok:record(a:int,b:bool))",
    D="choice(error:int,ok:ints)",cases=[
    ['fn f(x:int)->int=case_get(variant('+T+',"a",x),"a",0);',1],
    ['fn f(x:int)->int=case_get(variant('+T+',"b",x),"a",0);',1],
    ['fn f(x:int)->int=let v=x<0?variant('+T+',"a",x):variant('+T+',"b",x) in is_case(v,"a")?1:2;',1],
    ['fn f(x:int)->int=let v=x<0?variant('+C+',"ok",record(a:x,b:true)):variant('+C+',"error",x),r=case_get(v,"ok",record(a:0,b:false)) in r.a;',1],
    ['fn f(x:int)->int=let v=make(x) in get(v);fn make(x:int)->'+T+'=variant('+T+',"a",x);fn get(v:'+T+')->int=case_get(v,"a",0);',1],
    ['fn f(x:int,y:int)->int=variant('+T+',"a",x)==variant('+T+',"a",y)?1:2;',2],
    ['fn f(x:int)->int=variant('+T+',"a",x)!=variant('+T+',"b",x)?1:2;',1],
    ['fn f(x:int)->int=let v=x<0?variant('+T+',"a",x):variant('+T+',"b",x) in v==variant('+T+',"a",x)?1:2;',1],
    ['fn f(x:int,i:int)->int=let v=x<0?variant('+D+',"ok",ints(x,2)):variant('+D+',"error",x),r=case_get(v,"ok",ints(7)) in ints_get(r,i,99);',2],
    ['fn f(x:int)->int=case_get(variant(choice(a:int,b:text),"a",x),"a",0);',1]
  ];
  const edges=[-(1n<<63n),-1n,0n,1n,2n,(1n<<63n)-1n];
  for(const [source,arity] of cases){
    const p=compileNative(source),r=c.run(input(source));assert.equal(r.status,0,source);
    assert.equal(checked(p,"f",r.stdout).status,"verified",source);
    executeVerifiedCandidate(dir,p,r.stdout,edges.flatMap(x=>arity===1?[[x]]:edges.map(y=>[x,y])));
  }
  const direct=c.run(input('fn f(x:int)->int=case_get(variant('+T+',"a",x),"a",0);'));
  assert.equal(direct.stdout.length,4);
}));
test("native structural source compiler diagnoses unresolved fields, duplicate labels and invalid tag membership",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir);
  for(const source of [
    "fn f(x:int)->int=let r=record(a:x,a:2) in r.a;",
    "fn f(x:int)->int=let r=record(a:x) in r.b;",
    "fn f(x:int)->int=let r=record(x) in r.a;",
    'fn f(x:int)->int=case_get(variant(choice(a:int,b:int),"missing",x),"a",0);',
    "fn f(x:int)->int=let r=record(a:x) in r.a.b;"
  ]){
    const r=c.run(input(source));assert.equal(r.status,3,source);assert.equal(r.stdout.length,0);
  }
}));

test("the shared expression graph decoder preserves named members, lexical field paths and canonical type operands",()=>{
  const graph=parseNativeExpressionGraph("let r=record(a:record(b:x),c:y) in r.a.b");
  assert.equal(graph.expression.op,"field");assert.equal(graph.expression.args[1].value,"b");
  const inner=graph.expression.args[0];
  assert.equal(inner.op,"field");assert.equal(inner.args[1].value,"a");
  assert.equal(inner.args[0].op,"record");
  const variant=parseNativeExpressionGraph('variant(choice(z:seq(record(v:int)),a:int),"a",x)').expression;
  assert.equal(variant.op,"variant");
  assert.equal(variant.args[0].value,"choice(a:int,z:seq(record(v:int)))");
  assert.throws(()=>parseNativeExpressionGraph("f(a:x)"),/unexpected named argument/);
});

function verifyCoordinateKernel(dir,p,bytes,{observation}={}){
  const proof=verifyNativeMachine(p,"f",bytes,{width:64,interpretation:"signed",observation});
  assert.equal(proof.status,"verified");
  const {fn,guard,guardName}=linuxExecutableDomain(p,"f",{observation}),
    admission=guard?Buffer.from(compileNativeMachine(guard,guardName).hex,"hex"):null,
    image=linkNativeLinuxScalar(fn.parameters.length,bytes,admission),
    manifest=verifyNativeLinuxExecutable(p,"f",image,{observation}),
    file=join(dir,"coordinate-kernel");
  assert.equal(manifest.status,"verified");
  writeFileSync(file,image,{mode:0o700});
  function run(lanes){
    const data=Buffer.alloc(8*lanes.length);lanes.forEach((v,i)=>data.writeBigInt64LE(BigInt(v),8*i));
    return spawnSync(file,[],{input:data,env:{PATH:""},timeout:5000});
  }
  return {proof,manifest,run};
}
test("GS source compiler derives canonical fixed structured register arguments and exact admission",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),edges=[-(1n<<63n),-1n,0n,1n,(1n<<63n)-1n],
    cases=[
      ["fn f(r:record(b:int,a:int))->int=r.a;",edges.map(x=>({r:{a:x,b:7n}}))],
      ["fn f(r:record(a:int,b:int))->int=r.b;",edges.map(x=>({r:{a:7n,b:x}}))],
      ["fn f(b:bool,x:int)->int=b?x:0;",edges.flatMap(x=>[true,false].map(b=>({b,x})))],
      ["fn f(r:record(b:record(z:int,a:bool),a:int),x:int)->int=r.b.a?r.b.z:x;",
        edges.flatMap(x=>[true,false].map(a=>({r:{a:1n,b:{a,z:x}},x:7n})))],
      ['fn f(c:choice(b:record(x:int,a:bool),a:int))->int=is_case(c,"a")?case_get(c,"a",0):field(case_get(c,"b",record(a:false,x:0)),"x");',
        edges.flatMap(x=>[{c:{tag:"a",value:x}},{c:{tag:"b",value:{a:true,x}}}])],
      ["fn f(r:record(),x:int)->int=x;",edges.map(x=>({r:{},x}))],
      ["fn f(r:record(x:int,y:int))->int requires -10<=r.x<=10 && -10<=r.y<=10=r.x*r.y;",
        [-10n,0n,10n].flatMap(x=>[-10n,0n,10n].map(y=>({r:{x,y}})))]
    ];
  for(const [source,samples] of cases){
    const p=compileNative(source),candidate=c.run(input(source));assert.equal(candidate.status,0,source);
    const {manifest,run}=verifyCoordinateKernel(dir,p,candidate.stdout);
    for(const args of samples){
      const packed=packNativeMachineArguments(p,"f",args);
      assert.deepEqual(manifest.input.coordinates,packed.layout);
      const r=run(packed.lanes);assert.equal(r.status,0,source);
      assert.equal(r.stdout.readBigInt64LE(),runNativeProgram(p,"f",args),source);
    }
  }
  const source="fn f(r:record(b:int,a:int))->int=r.a;";
  assert.deepEqual(c.run(input(source)).stdout,c.run(input(source.replace("b:int,a:int","a:int,b:int"))).stdout);
  assert.equal(c.run(input(source)).stdout.length,4);
  for(const [source,invalid] of [
    ["fn f(b:bool)->int=b?1:0;",[-1n,2n]],
    ['fn f(c:choice(a:int,b:int))->int=case_get(c,"a",0);',[-1n,2n]]
  ]){
    const p=compileNative(source),{run}=verifyCoordinateKernel(dir,p,c.run(input(source)).stdout);
    for(const value of invalid)assert.equal(run(source.includes("choice")?[value,0n,0n]:[value]).status,3);
  }
  assert.throws(()=>packNativeMachineArguments(compileNative("fn f(r:record(a:int))->int=r.a;"),"f",{r:{a:1n<<63n}}),/does not fit/);
  const excessive=c.run(input("fn f(r:record(a:int,b:int,c:int,d:int,e:int,f:int,g:int))->int=r.a;"));
  assert.equal(excessive.status,3);assert.equal(excessive.stdout.length,0);
}));
test("native result observations select canonical product and tagged coordinates without building unused outputs",{skip:!linux},()=>temp(dir=>{
  const a=compileNativeLinuxFrontend(undefined,{mode:"compiler-observe"}),file=join(dir,"observe");
  assert.deepEqual(verifyNativeLinuxFrontend(undefined,a.image,{mode:"compiler-observe"}),a.manifest);
  writeFileSync(file,a.image,{mode:0o700});
  const compile=(source,ordinal)=>spawnSync(file,[],{input:input(source,0,ordinal),env:{PATH:""},timeout:15000}),
    edges=[-(1n<<63n),-1n,0n,1n,(1n<<63n)-1n],
    cases=[
      ["fn f(x:int,y:int)->record(b:int,a:int)=record(b:y,a:x);",edges.map(x=>({x,y:7n}))],
      ["fn f(x:int)->record(b:record(c:int,a:bool),a:int)=record(a:7,b:record(a:x<0,c:x));",edges.map(x=>({x}))],
      ['fn f(x:int)->choice(b:int,a:int)=x<0?variant(choice(b:int,a:int),"a",x):variant(choice(b:int,a:int),"b",x);',edges.map(x=>({x}))],
      ["fn f(x:int)->bool=x<0;",edges.map(x=>({x}))],
      ["fn f(r:record(b:bool,a:int))->record(b:bool,a:int)=r;",edges.flatMap(x=>[true,false].map(b=>({r:{a:x,b}})))],
      ["fn f(c:choice(b:record(x:int,a:bool),a:int))->choice(b:record(x:int,a:bool),a:int)=c;",
        edges.flatMap(x=>[{c:{tag:"a",value:x}},{c:{tag:"b",value:{a:true,x}}}])],
      ["fn f(x:int,y:int)->record(a:int,b:int)=record(a:x,b:y*y);",edges.map(x=>({x,y:7n}))]
    ];
  for(const [source,samples] of cases){
    const p=compileNative(source),f=p.functions[0],layout=nativeMachineOutputLayout(f);
    // A deliberately unbounded unused multiplication does not have to
    // fit the physical word of another independently observed field.
    const selected=source.includes("y*y")?layout.slice(0,1):layout;
    for(const coordinate of selected){
      const candidate=compile(source,coordinate.ordinal);assert.equal(candidate.status,0,source);
      const {manifest,run}=verifyCoordinateKernel(dir,p,candidate.stdout,{observation:coordinate.ordinal});
      assert.deepEqual(manifest.output.coordinate,coordinate);
      for(const args of samples){
        const r=run(packNativeMachineArguments(p,"f",args).lanes);
        assert.equal(r.status,0,source);
        const value=runNativeProgram(p,"f",args),expected=BigInt(typedRecordCoordinate(value,f.resultType,coordinate.path)??0);
        assert.equal(r.stdout.readBigInt64LE(),expected,source);
      }
      if(source.includes("y*y"))assert.equal(candidate.stdout.length,4);
    }
    const invalid=compile(source,layout.length);assert.equal(invalid.status,3);assert.equal(invalid.stdout.length,0);
  }
  const source="fn f(x:int,y:int)->record(b:int,a:int)=record(b:y,a:x);",p=compileNative(source),
    candidate=compile(source,0);
  assert.throws(()=>verifyNativeMachine(p,"f",candidate.stdout,{width:64,interpretation:"signed",observation:1}),/differs/);
}));

test("GS match binds exact payloads, skips statically absent arms and shares structural demand",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),T="choice(a:int,b:int)",R="choice(error:bool,ok:record(a:int,b:bool))",
    edges=[-(1n<<63n),-1n,0n,1n,(1n<<63n)-1n],
    cases=[
      ['fn f(x:int)->int=match(variant('+T+',"a",x),a(v):v,b(w):w+1);',edges.map(x=>({x})),true],
      ['fn f(x:int)->int=match(variant('+T+',"b",x),a(v):v+1,b(w):w);',edges.map(x=>({x})),true],
      ['fn f(x:int)->int=match(x<0?variant('+T+',"a",x):variant('+T+',"b",x),a(v):v,b(w):0);',edges.map(x=>({x}))],
      ['fn f(x:int,y:int)->int=let v=y in match(variant('+T+',"a",x),a(v):v,b(w):v)==v?1:0;',edges.flatMap(x=>edges.map(y=>({x,y})))],
      ['fn f(c:'+T+')->int=match(c,a(v):v,b(w):w);',edges.flatMap(x=>[{c:{tag:"a",value:x}},{c:{tag:"b",value:x}}])],
      ['fn f(c:'+R+')->int=match(c,error(e):e?1:2,ok(r):r.a);',
        [...edges.map(x=>({c:{tag:"ok",value:{a:x,b:true}}})),{c:{tag:"error",value:true}},{c:{tag:"error",value:false}}]],
      ['fn f(x:int)->int=match(variant('+R+',"ok",record(a:x,b:true)),error(e):e?1:2,ok(r):r.a);',edges.map(x=>({x})),true],
      ['fn f(x:int)->int=match(variant('+T+',"a",x),a(v):match(variant('+T+',"b",v),a(y):0,b(z):z),b(w):w);',edges.map(x=>({x})),true],
      ['fn f(x:int)->int=match(variant('+T+',"a",x),b(w):g(w),a(v):v);fn g(x:int)->int=x*x;',edges.map(x=>({x})),true],
      ['fn f(x:int)->int=match(variant('+T+',"a",x),b(w):g(w),a(v):v);fn g(x:int)->int=iterate(step,3,x);fn step(x:int,i:int)->int=x+1;',edges.map(x=>({x})),true],
      ['fn f(x:int,i:int)->int=match(x<0?variant(choice(a:ints,b:int),"a",ints(x,7)):variant(choice(a:ints,b:int),"b",x),a(v):ints_get(v,i,99),b(w):w);',
        edges.flatMap(x=>[-1n,0n,1n,2n].map(i=>({x,i})))],
      ['fn f(x:int)->int=let r=match(x<0?variant('+T+',"a",x):variant('+T+',"b",x),a(v):record(a:v,b:1),b(w):record(a:w,b:2)) in r.a;',edges.map(x=>({x}))],
      ['fn f(c:choice(a:int,b:int,c:int))->int=match(c,c(v):3,a(v):1,b(v):2);',
        ["a","b","c"].map(tag=>({c:{tag,value:42n}}))],
    ];
  for(const [source,samples,identity] of cases){
    const p=compileNative(source),candidate=c.run(input(source));
    assert.equal(candidate.status,0,source);
    const {run}=verifyCoordinateKernel(dir,p,candidate.stdout);
    for(const args of samples){
      const r=run(packNativeMachineArguments(p,"f",args).lanes);
      assert.equal(r.status,0,source);assert.equal(r.stdout.readBigInt64LE(),runNativeProgram(p,"f",args),source);
    }
    if(identity)assert.equal(candidate.stdout.length,4,source);
  }
  const malformed=[
    'fn f(x:int)->int=match(variant('+T+',"a",x),a(v):v,a(w):w);',
    'fn f(x:int)->int=match(variant('+T+',"a",x),a(v));',
    'fn f(x:int)->int=match(x,a(v):v);',
    'fn f(x:int)->int=match(variant('+T+',"a",x),b(v):v);'
  ];
  for(const source of malformed){
    const r=c.run(input(source));assert.equal(r.status,3,source);assert.equal(r.stdout.length,0);
  }
}));

test("generic native sequence views share the existing typed observation and update machinery",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),R="record(a:int,b:bool)",C="choice(a:int,b:record(v:int))",
    edges=[-(1n<<63n),-1n,0n,1n,2n,3n,(1n<<63n)-1n],
    rows=edges.flatMap(i=>[-3n,0n,7n].map(x=>({x,i}))),
    cases=[
      "fn f(x:int,i:int)->int=let r=seq("+R+",record(a:x,b:true),record(a:2,b:false)),v=seq_get(r,i,record(a:0,b:false)) in v.a;",
      "fn f(x:int,i:int)->int=seq_get(seq(bool,x<0,true),i,false)?1:0;",
      "fn f(x:int,i:int)->int=let r=seq_set(seq("+R+",record(a:x,b:true),record(a:2,b:false)),i,record(a:7,b:false)),v=seq_get(r,i,record(a:99,b:false)) in v.a;",
      "fn f(x:int,i:int)->int=let r=seq_concat(seq("+R+",record(a:x,b:true)),seq("+R+",record(a:2,b:false))),v=seq_get(r,i,record(a:99,b:false)) in v.a;",
      "fn f(x:int,i:int)->int=let r=seq(seq(bool),seq(bool,x<0,true),seq(bool,false)),v=seq_get(r,i,seq(bool)) in seq_len(v);",
      "fn f(x:int,i:int)->int=let r=seq(seq("+R+"),seq("+R+",record(a:x,b:true)),seq("+R+")),v=seq_get(r,i,seq("+R+")),a=seq_get(v,0,record(a:99,b:false)) in a.a;",
      'fn f(x:int,i:int)->int=let r=seq('+C+',variant('+C+',"a",x),variant('+C+',"b",record(v:2))),v=seq_get(r,i,variant('+C+',"a",99)) in match(v,a(a):a,b(b):b.v);',
      "fn f(x:int,i:int)->int=pick(make(x),i);fn make(x:int)->seq("+R+")=x<0?seq("+R+",record(a:x,b:true)):seq("+R+",record(a:2,b:false),record(a:3,b:true));fn pick(r:seq("+R+"),i:int)->int=let a=seq_get(r,i,record(a:99,b:false)) in a.a;",
      "fn f(x:int,i:int)->int=let r=seq_set(seq(seq(bool),seq(bool,true),seq(bool,false,true)),i,seq(bool,x<0)),v=seq_get(r,i,seq(bool)) in seq_get(v,0,false)?1:0;",
      "fn f(x:int,i:int)->int=seq_get(seq(int,x,2),i,99);",
      "fn f(x:int,i:int)->int=seq_len(seq("+R+"));",
      "fn f(x:int,i:int)->int=let r=seq(record(a:ints),record(a:ints(x,2)),record(a:ints(7))),v=seq_get(r,i,record(a:ints())) in ints_get(v.a,0,99);"
    ];
  for(const source of cases){
    const p=compileNative(source),candidate=c.run(input(source));
    assert.equal(candidate.status,0,source);
    let run;
    try{({run}=verifyCoordinateKernel(dir,p,candidate.stdout));}
    catch(e){throw Error(source+": "+e.message,{cause:e});}
    for(const args of rows){
      const r=run(packNativeMachineArguments(p,"f",args).lanes);
      assert.equal(r.status,0,source);
      assert.equal(r.stdout.readBigInt64LE(),runNativeProgram(p,"f",args),source+" "+String(args.x)+","+String(args.i));
    }
  }
  const ints=c.run(input("fn f(x:int,i:int)->int=ints_get(ints(x,2),i,99);")),
    seq=c.run(input("fn f(x:int,i:int)->int=seq_get(seq(int,x,2),i,99);"));
  assert.equal(ints.status,0);assert.equal(seq.status,0);assert.deepEqual(seq.stdout,ints.stdout);
}));

test("finite structural sequence equality observes exact positions, lengths and repeated shared subgraphs",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),R="record(a:int,b:bool)",C="choice(a:int,b:bool)",
    edges=[-(1n<<63n),-1n,0n,1n,2n,(1n<<63n)-1n],
    cases=[
      "fn f(x:int,y:int)->int=ints(x,2)==ints(y,2)?1:0;",
      "fn f(x:int,y:int)->int=ints(x,2)!=ints(y,2)?1:0;",
      "fn f(x:int,y:int)->int=ints_concat(ints(x),ints(2,y))==ints(x,2,y)?1:0;",
      "fn f(x:int,y:int)->int=ints_concat(ints(x),ints(2,y))==ints_concat(ints(x,2),ints(y))?1:0;",
      "fn f(x:int,y:int)->int=ints_set(ints(x,2),y,7)==ints(x,2)?1:0;",
      "fn f(x:int,y:int)->int=(x<0?ints():ints(y,2))==ints()?1:0;",
      "fn f(x:int,y:int)->int=(x<0?ints(x):ints(y,y))==(y<0?ints(y):ints(x,x))?1:0;",
      "fn f(x:int,y:int)->int=seq("+R+",record(a:x,b:true),record(a:y,b:false))==seq("+R+",record(a:y,b:true),record(a:y,b:false))?1:0;",
      "fn f(x:int,y:int)->int=record(a:ints(x,2))==record(a:ints(y,2))?1:0;",
      'fn f(x:int,y:int)->int=seq('+C+',variant('+C+',"a",x),variant('+C+',"b",true))==seq('+C+',variant('+C+',"a",y),variant('+C+',"b",true))?1:0;',
      "fn f(x:int,y:int)->int=seq(seq(bool),seq(bool,x<0),seq(bool,true))==seq(seq(bool),seq(bool,y<0),seq(bool,true))?1:0;",
      "fn f(x:int,y:int)->int=seq_set(seq("+R+",record(a:x,b:true),record(a:y,b:false)),0,record(a:y,b:true))==seq("+R+",record(a:y,b:true),record(a:y,b:false))?1:0;"
    ];
  for(const source of cases){
    const p=compileNative(source),candidate=c.run(input(source));assert.equal(candidate.status,0,source);
    let run;
    try{({run}=verifyCoordinateKernel(dir,p,candidate.stdout));}
    catch(e){throw Error(source+": "+e.message,{cause:e});}
    for(const x of edges)for(const y of edges){
      const args={x,y},r=run(packNativeMachineArguments(p,"f",args).lanes);
      assert.equal(r.status,0,source);assert.equal(r.stdout.readBigInt64LE(),runNativeProgram(p,"f",args),source);
    }
  }
  // Two nonuniform repeated structural blocks. The 2^41 logical cells
  // are never materialized, not even by the reference machine checker.
  const count=40,bindings=["a0=seq(record(v:int),record(v:x),record(v:2))","b0=seq(record(v:int),record(v:y),record(v:2))"];
  for(let i=1;i<=count;i++)bindings.push("a"+i+"=seq_concat(a"+(i-1)+",a"+(i-1)+")","b"+i+"=seq_concat(b"+(i-1)+",b"+(i-1)+")");
  const source="fn f(x:int,y:int)->int=let "+bindings.join(",")+" in a"+count+"==b"+count+"?1:0;",
    p=compileNative(source,{schema:nativeGraphSchema}),candidate=c.run(input(source));
  assert.equal(candidate.status,0);assert.ok(candidate.stdout.length<100,"repeated pair comparison must remain scalar");
  const {run}=verifyCoordinateKernel(dir,p,candidate.stdout);
  for(const x of edges)for(const y of edges){
    const r=run([x,y]);assert.equal(r.status,0);assert.equal(r.stdout.readBigInt64LE(),x===y?1n:0n);
  }
}));

test("point-update equality over enormous shared typed sequences demands only changed indices",{skip:!linux},()=>temp(dir=>{
  const c=compiler(dir),count=40,limit=1n<<BigInt(count),type="record(v:int)",
    bindings=["a0=seq("+type+",record(v:x))"];
  for(let k=1;k<=count;k++)bindings.push("a"+k+"=seq_concat(a"+(k-1)+",a"+(k-1)+")");
  const root="a"+count,
    sources=[
      "fn f(x:int,y:int,i:int)->int=let "+bindings.join(",")+
        ",b=seq_set("+root+",i,record(v:y)) in b=="+root+"?1:0;",
      "fn f(x:int,y:int,z:int,i:int,j:int)->int=let "+bindings.join(",")+
        ",b=seq_set(seq_set("+root+",i,record(v:y)),j,record(v:z)),"+
        "d=seq_set(seq_set("+root+",j,record(v:z)),i,record(v:y)) in b==d?1:0;"
    ],
    edges=[-(1n<<63n),-1n,0n,1n,limit-1n,limit,(1n<<63n)-1n],valid=i=>i>=0n&&i<limit;
  for(const [which,source] of sources.entries()){
    const p=compileNative(source,{schema:nativeGraphSchema}),candidate=c.run(input(source));
    assert.equal(candidate.status,0,source);assert.ok(candidate.stdout.length<4096);
    const {run}=verifyCoordinateKernel(dir,p,candidate.stdout);
    for(const i of edges)for(const j of edges)for(const y of [0n,7n]){
      const x=7n,z=11n,args=which===0?[x,y,i]:[x,y,z,i,j],
        expected=which===0?!valid(i)||x===y:i!==j||!valid(i)||y===z;
      const r=run(args);assert.equal(r.status,0);assert.equal(r.stdout.readBigInt64LE(),expected?1n:0n);
    }
  }
}));

// Exercise the installed native compiler directly: no Node interpreter or
// host parser participates in any of these kernel-emission processes.
test("one checked native compiler accepts exact UTF-8 and UTF-16 in all source projections",{skip:!linux},()=>temp(dir=>{
  const url=new URL("../src/generated/native-source-compiler-linux.elf",import.meta.url),
    image=readFileSync(url),receipt=JSON.parse(readFileSync(new URL("../src/generated/native-source-compiler-linux.json",import.meta.url),"utf8")),
    manifest=verifyNativeLinuxFrontend(undefined,image,{mode:"compiler-unified",isolate:true});
  assert.deepEqual(manifest,receipt.manifest);
  assert.equal(manifest.runtime.interpreter,false);assert.equal(manifest.runtime.dynamicLinker,false);
  assert.equal(manifest.runtime.libc,false);assert.equal(manifest.runtime.processes,1);
  assert.equal(manifest.runtime.recordEntries,15);
  const file=join(dir,"compiler");writeFileSync(file,image,{mode:0o700});
  function frame(source,ordinal,selector,flags){
    const utf8=(flags&1)!==0,bytes=utf8?Buffer.from(source,"utf8"):Buffer.alloc(4*source.length);
    if(!utf8)for(let i=0;i<source.length;i++)bytes.writeInt32LE(source.charCodeAt(i),4*i);
    const head=Buffer.alloc(32);head.writeBigUInt64LE(BigInt(utf8?bytes.length:source.length));
    head.writeBigUInt64LE(BigInt(ordinal),8);head.writeBigInt64LE(BigInt(selector),16);
    head.writeBigUInt64LE(BigInt(flags),24);return Buffer.concat([head,bytes]);
  }
  const run=bytes=>spawnSync(file,[],{input:bytes,env:{PATH:""},timeout:15000,maxBuffer:65536});
  const cases=[
    {mode:"compiler",selector:-1,ordinal:0,source:'// Привет 中文 😀\nfn f()->int=text_at("中文😀",2);'},
    {mode:"compiler-observe",selector:1,ordinal:1,source:"fn helper(x:int)->int=x; fn f(x:int,y:int)->record(b:int,a:int)=record(b:y,a:helper(x));"},
    {mode:"compiler-region",selector:-2,ordinal:0,source:"// Привет 中文 😀\nfn f(t:text,i:int)->int=text_at(t,i);"}
  ];
  for(const {mode,selector,ordinal,source} of cases){
    const a=run(frame(source,ordinal,selector,0)),b=run(frame(source,ordinal,selector,1));
    assert.equal(a.status,0,source);assert.equal(b.status,0,source);assert.ok(a.stdout.length);assert.deepEqual(b.stdout,a.stdout);
    const old=compileNativeLinuxFrontend(undefined,{mode}),legacy=join(dir,"legacy-"+mode);
    writeFileSync(legacy,old.image,{mode:0o700});
    const baseline=spawnSync(legacy,[],{input:input(source,ordinal,selector>=0?selector:undefined),env:{PATH:""},timeout:15000});
    assert.equal(baseline.status,0,source);assert.deepEqual(a.stdout,baseline.stdout);
  }
  // Native ELF linking shares the exact canonical wrapper and reuses
  // the retired specialization arena. No separate linker process.
  for(const isolate of [false,true])for(let arity=0;arity<=6;arity++){
    const names=Array.from({length:arity},(_,i)=>"x"+i),
      source="fn f("+names.map(n=>n+":int").join(",")+")->int="+(arity?names[arity-1]:"42")+";",
      raw=run(frame(source,0,-1,1));
    assert.equal(raw.status,0,source);
    const expected=linkNativeLinuxScalar(arity,raw.stdout,null,{isolate}),
      flags=isolate?4:2,a=run(frame(source,0,-1,flags)),b=run(frame(source,0,-1,flags+1));
    assert.equal(a.status,0,source);assert.equal(b.status,0,source);
    assert.deepEqual(a.stdout,expected);assert.deepEqual(b.stdout,expected);
    const p=compileNative(source),verified=verifyNativeLinuxExecutable(p,"f",a.stdout,{isolate}),
      direct=compileNativeLinuxSourceScalar(p,"f",{source,isolate});
    assert.deepEqual(direct.image,a.stdout);assert.deepEqual(direct.manifest,verified);
    const executable=join(dir,"app");writeFileSync(executable,a.stdout,{mode:0o700});
    const args=Buffer.alloc(arity*8);names.forEach((_,i)=>args.writeBigInt64LE(BigInt(i-3),8*i));
    const result=spawnSync(executable,[],{input:args,env:{PATH:""},timeout:15000});
    assert.equal(result.status,0,source);assert.equal(result.stdout.readBigInt64LE(),arity?BigInt(arity-4):42n);
  }
  const typed=cases[1],observed=run(frame(typed.source,typed.ordinal,typed.selector,5));
  assert.equal(observed.status,0);
  assert.equal(verifyNativeLinuxExecutable(compileNative(typed.source),"f",observed.stdout,{observation:typed.selector,isolate:true}).status,"verified");
  for(const source of ["fn f(x:int)->int requires x>0 = x;","fn f(x:bool)->int=x?1:0;","fn f(x:text)->int=text_len(x);"]){
    const bad=run(frame(source,0,source.includes("text")?-2:-1,5));assert.equal(bad.status,3);assert.equal(bad.stdout.length,0);
  }
  const source="fn f(x:int)->int=x-x;",good=frame(source,0,-1,1);
  for(const selector of [-3n,4294967295n,1n<<32n,BigInt(manifest.input.maximumUnits)+1n]){
    const r=run(frame(source,0,selector,1));assert.equal(r.status,3);assert.equal(r.stdout.length,0);
  }
  const badEncoding=Buffer.from(good);badEncoding.writeBigUInt64LE(8n,24);
  const wrongOrdinal=Buffer.from(good);wrongOrdinal.writeBigUInt64LE(1n,8);
  for(const malformed of [[0xff],[0xc0,0x80],[0xed,0xa0,0x80],[0xf4,0x90,0x80,0x80],[0xe2,0x82]]){
    const head=Buffer.from(good.subarray(0,32));head.writeBigUInt64LE(BigInt(malformed.length));
    const r=run(Buffer.concat([head,Buffer.from(malformed)]));assert.equal(r.status,3);assert.equal(r.stdout.length,0);
  }
  for(const bad of [badEncoding,wrongOrdinal]){const r=run(bad);assert.equal(r.status,3);assert.equal(r.stdout.length,0);}
  const truncated=run(good.subarray(0,-1));assert.equal(truncated.status,2);assert.equal(truncated.stdout.length,0);
  const changed=Buffer.from(image);changed[manifest.grammar.offset]^=1;
  assert.throws(()=>verifyNativeLinuxFrontend(undefined,changed,{mode:"compiler-unified",isolate:true}),/GS Linux/);
}));

test("native compiler collects unprojected source roles and named iterations without host typing",{skip:!linux},()=>temp(dir=>{
  const image=readFileSync(new URL("../src/generated/native-source-compiler-linux.elf",import.meta.url));
  const file=join(dir,"compiler");writeFileSync(file,image,{mode:0o700});
  const framed=(source,ordinal,selector,flags)=>{
    const body=flags&1?Buffer.from(source,"utf8"):Buffer.alloc(4*source.length);
    if(!(flags&1))for(let i=0;i<source.length;i++)body.writeInt32LE(source.charCodeAt(i),4*i);
    const header=Buffer.alloc(32);header.writeBigUInt64LE(BigInt(flags&1?body.length:source.length));
    header.writeBigUInt64LE(BigInt(ordinal),8);header.writeBigInt64LE(BigInt(selector),16);header.writeBigUInt64LE(BigInt(flags),24);
    return spawnSync(file,[],{input:Buffer.concat([header,body]),env:{PATH:""},timeout:15000,maxBuffer:2*1024*1024});
  };
  const source="// Привет 😀\nfn step(s:ints,i:int)->ints=ints_set(s,i,7);fn f(s:ints,n:int)->ints=iterate(step,n,s);";
  const before=compileNativeSourceInventory(source,1),after=compileNativeSourceInventory(source.replace("i,7","i,8"),1);
  assert.equal(before.inventory.definitions,2);assert.equal(before.inventory.edges.length,1);
  assert.equal(before.inventory.edges[0].iteration,true);
  assert.deepEqual(before.inventory,after.inventory);
  const root=before.inventory.declarations.find(d=>d.symbol===before.inventory.root),step=before.inventory.declarations.find(d=>d.symbol!==root.symbol);
  const rows=(x,d)=>x.bytes.subarray(4*d.at,4*(d.at+11*d.count));
  assert.deepEqual(rows(before,root),rows(after,root));assert.notDeepEqual(rows(before,step),rows(after,step));
  for(const flags of [6,7]){
    const r=framed(source,1,-1,flags);assert.equal(r.status,0);assert.deepEqual(r.stdout,before.bytes);
  }
  for(const [bad,selector,flags] of [
    [source.replace("iterate(step,","iterate(absent,"),-1,7],
    [source.replace("step,n,s)","step,n,s,3)"),-1,7],
    [source,-2,7],[source,-1,8],[source,-1,1]
  ]){
    const r=framed(bad,1,selector,flags);assert.equal(r.status,3);assert.equal(r.stdout.length,0);
  }
  const malformed=Buffer.from(before.bytes);malformed.writeInt32LE(1,4*(root.at+1));
  const moved=Buffer.from(before.bytes);moved.writeInt32LE(root.at+1,4*(root.at-11));
  assert.throws(()=>decodeNativeSourceInventory(moved),/invalid inventory declaration/);
  const corrupt=Buffer.from(before.bytes),call=before.inventory.edges[0];
  for(let i=0;i<root.count;i++){
    const at=root.at+11*i;if(corrupt.readInt32LE(4*at)===61)corrupt.writeInt32LE(call.to+10000,4*(at+1));
  }
  assert.throws(()=>decodeNativeSourceInventory(corrupt),/unclosed inventory/);
  const full=readSelfhostSource(nativeSourceCommandModule),
    names=[...full.matchAll(/^fn ([A-Za-z_][A-Za-z_0-9]*)\s*\(/gm)].map(m=>m[1]);
  for(const name of ["sa_fail","cc_select","sl_export_one","sl_inventory_export"]){
    const ordinal=names.indexOf(name);assert.ok(ordinal>=0,name);
    const a=framed(full,ordinal,-1,7);assert.equal(a.status,0,name);assert.equal(a.stderr.length,0);
    const actual=decodeNativeSourceInventory(a.stdout,{sourceUnits:full.length});
    assert.ok(a.stdout.length<32768,name);assert.ok(actual.definitions>0,name);
    assert.deepEqual(framed(full,ordinal,-1,6).stdout,a.stdout,name);
    if(name==="sl_inventory_export"){
      assert.ok(actual.definitions>=8);assert.ok(actual.edges.some(e=>e.iteration));
    }
  }
}));
