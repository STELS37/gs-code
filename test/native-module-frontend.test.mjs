import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,validateNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxFrontend} from "../src/native-machine-linux-frontend.mjs";
import {verifyNativeLinuxFrontend} from "../src/native-machine-linux-frontend-verify.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {selfhostModules,readSelfhostSource} from "../src/selfhost/modules.mjs";
import {bootstrapTargets} from "../src/selfhost/bootstrap-targets.mjs";
import {renderNativeDeclaration} from "../src/native-source.mjs";
import {decodeNativeModuleOutput,indexNativeModule} from "../src/native-module-index.mjs";
import {readNativeFrontendOutput,nativeExpressionWorkspace,decodeNativeExpressionGraph,
  nativeExpressionTokenBuffer,parseNativeExpressionWindow} from "../src/native-parser-graph.mjs";
import {prepareNativeIndexedTypes,decodeNativeIndexedTypes,inferNativeIndexedTypes} from "../src/native-type-graph.mjs";

const linux=process.platform==="linux"&&process.arch==="x64";
const root=new URL("../src/",import.meta.url);
const moduleSource=name=>readSelfhostSource(selfhostModules.find(m=>m.source==="selfhost/"+name+".gs"));
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
function packed(regions,scalars=[]){
  const header=8*(regions.length+scalars.length),b=Buffer.alloc(header+4*regions.reduce((n,a)=>n+a.length,0));
  let offset=header;
  regions.forEach((a,i)=>{b.writeBigUInt64LE(BigInt(a.length),8*i);for(const v of a){b.writeInt32LE(Number(v),offset);offset+=4;}});
  scalars.forEach((v,i)=>b.writeBigInt64LE(BigInt(v),8*(regions.length+i)));
  return b;
}
const words=b=>Array.from({length:b.length/4},(_,i)=>b.readInt32LE(4*i));
function temporary(run){const d=mkdtempSync(join(tmpdir(),"gs-module-native-"));try{return run(d);}finally{rmSync(d,{recursive:true,force:true});}}
function exe(dir,name,artifact){
  const file=join(dir,name);writeFileSync(file,artifact.image,{mode:0o700});
  return input=>spawnSync(file,[],{input,env:{PATH:""},timeout:15000,maxBuffer:64*1024*1024});
}
function frontend(dir){
  const artifact=compileNativeLinuxFrontend(undefined,{mode:"module"});
  assert.deepEqual(verifyNativeLinuxFrontend(undefined,artifact.image,{mode:"module"}),artifact.manifest);
  const run=exe(dir,"module",artifact);
  return {artifact,run,source(s){
    const r=run(packed([units(s)]));assert.equal(r.status,0,String(r.signal??r.error));
    return {bytes:r.stdout,...decodeNativeModuleOutput(s,r.stdout)};
  }};
}
function region(dir,module,name,entryDomains){
  const p=compileNative(moduleSource(module)),options={regionOptions:{kind:"s32",entryDomains}},
    artifact=compileNativeLinuxExecutable(p,name,options);
  assert.deepEqual(verifyNativeLinuxExecutable(p,name,artifact.image,options),artifact.manifest);
  const run=exe(dir,name,artifact);
  return (regions,scalars=[])=>{const r=run(packed(regions,scalars));assert.equal(r.status,0,String(r.signal??r.error));return words(r.stdout);};
}
function spelling(source,t,i){const at=8+7*i;return source.slice(t[at+5],t[at+6]);}

test("one freestanding module frontend indexes every registered source and interns exact UTF-16 identifier spellings",{skip:!linux},()=>temporary(dir=>{
  const {artifact,source}=frontend(dir);
  assert.equal(artifact.manifest.runtime.processes,1);
  assert.equal(artifact.manifest.runtime.arenaMappings,1);
  assert.equal(artifact.manifest.runtime.recordEntries,4);
  assert.equal(artifact.manifest.runtime.intermediateTransfers,0);
  let total=0;
  for(const module of new Map(bootstrapTargets.map(t=>[t.source,t])).values()){
    const s=readFileSync(new URL(module.source,root),"utf8"),m=source(s),p=compileNative(readSelfhostSource(module));
    const known=new Map(p.functions.map(f=>[f.name,f]));
    const expected=nativeExpressionTokenBuffer(s);
    assert.deepEqual(m.tokenBuffer.slice(8),expected.slice(8),module.source);
    for(const d of m.declarations){
      const f=known.get(d.name);assert.ok(f,d.name);
      assert.deepEqual(d.parameters.map(p=>p.name),f.parameters.map(p=>p.name),d.name);
      assert.equal(d.clauses.filter(c=>c.kind==="requires").length,f.requires.length,d.name);
      assert.equal(d.clauses.filter(c=>c.kind==="ensures").length,f.ensures.length,d.name);
      total++;
    }
    const byName=new Map(),byId=new Map();
    for(let i=0;i<m.tokenCount;i++){
      const name=spelling(s,m.tokenBuffer,i),id=m.symbols[i];
      if(/^[A-Za-z_]/.test(name)){
        assert.ok(id>1,name);
        if(byName.has(name))assert.equal(byName.get(name),id,name);
        if(byId.has(id))assert.equal(byId.get(id),name,name);
        byName.set(name,id);byId.set(id,name);
      }else assert.equal(id,0,name);
    }
  }
  assert.ok(total>250,total);
}));
test("module index retains structural types, contextual lexical bindings, and trailing contracts",()=>temporary(dir=>{
  const source="fn f(in:int,p:record(z:seq(bool),a:int))->int requires in>=0 "+
    "ensures let a=in, b=let q=a+1 in q in result==b = in+1 ensures result>0;";
  const result=indexNativeModule(source),f=result.declarations[0];
  assert.equal(f.name,"f");assert.deepEqual(f.parameters.map(p=>p.name),["in","p"]);
  assert.equal(source.slice(f.parameters[1].type.sourceStart,f.parameters[1].type.sourceEnd),"record(z:seq(bool),a:int)");
  assert.deepEqual(f.clauses.map(c=>[c.kind,source.slice(c.sourceStart,c.sourceEnd)]),
    [["requires","in>=0"],["ensures","let a=in, b=let q=a+1 in q in result==b"],
      ["body","in+1"],["ensures","result>0"]]);
  assert.equal(compileNative(source).functions[0].resultType,"int");
  if(linux)assert.deepEqual(frontend(dir).source(source).declarations,result.declarations);
}));
test("module native diagnostics distinguish syntax, duplicate symbols, and malformed streams",{skip:!linux},()=>temporary(dir=>{
  const {run,source,artifact}=frontend(dir);
  assert.equal(source("").declarations.length,0);
  const duplicate="fn a(x:int)=x; fn a(y:int)=y;",r=run(packed([units(duplicate)]));
  assert.equal(r.status,0);
  assert.equal(readNativeFrontendOutput(duplicate,r.stdout,{mode:"module"}).lookup[0],2);
  assert.throws(()=>decodeNativeModuleOutput(duplicate,r.stdout),/duplicate/);
  for(const s of ["fn a(x:int)=x","fn f(x:int","fn x(a:)=1;","x+1;"]){
    const q=run(packed([units(s)]));assert.equal(q.status,0,s);
    assert.throws(()=>decodeNativeModuleOutput(s,q.stdout),/diagnostic/,s);
  }
  const invalid=run(Buffer.alloc(7));assert.equal(invalid.status,2);
  const good=source("fn x()->int=1;");
  assert.throws(()=>decodeNativeModuleOutput("fn x()->int=1;",good.bytes.subarray(0,-4)),/extent/);
  for(const offset of [176,artifact.manifest.kernel.offset,artifact.manifest.grammar.offset]){
    const changed=Buffer.from(artifact.image);changed[offset]^=1;
    assert.throws(()=>verifyNativeLinuxFrontend(undefined,changed,{mode:"module"}),/GS Linux/);
  }
}));
test("native expression windows use the original module token buffer and preserve absolute source offsets",{skip:!linux},()=>temporary(dir=>{
  const s="fn f(x:int)=g(x)+2*x; fn g(x:int)->int requires x>=0 = x+1;";
  const m=frontend(dir).source(s),parse=region(dir,"parser-graph","pg_parse_window",{start:[0,1000000],end:[0,1000000]});
  const p=compileNative(s);
  for(const d of m.declarations){
    for(const clause of d.clauses){
      const result=parse([nativeExpressionWorkspace(m.tokenBuffer,clause.start,clause.end),m.tokenBuffer],[clause.start,clause.end]),
        a=decodeNativeExpressionGraph(s,m.tokenBuffer,result,{start:clause.start,end:clause.end}),
        b=parseNativeExpressionWindow(s,m.tokenBuffer,clause.start,clause.end);
      assert.deepEqual(a,b);
      assert.ok(a.nodes.every(n=>n.token>=clause.start&&n.token<clause.end));
      if(clause.kind==="body"){
        const f=p.functions.find(f=>f.name===d.name),q=validateNativeProgram({schema:p.schema,functions:p.functions.map(x=>x===f?{
          name:f.name,parameters:f.parameters,resultType:f.resultType,requires:f.requires,ensures:f.ensures,body:a.expression}:x)});
        assert.deepEqual(q.functions.find(x=>x.name===d.name).body,f.body);
      }
    }
  }
}));
test("native type dependency graph infers forward signatures, constructive equations and named recurrences",{skip:!linux},()=>temporary(dir=>{
  const {source}=frontend(dir),solve=region(dir,"type-graph","tg_solve",{n:[0,50000000]});
  const cases=[
    "fn f(x:int)=g(x)+1; fn g(x:int)=x*2;",
    'fn label(s:text) ensures result==text_concat(s,"!"); fn ok(s:text)=text_len(label(s))>0;',
    "fn step(a:int,v:int,i:int)=a+v; fn sum(xs:ints)=fold(step,xs,0);",
    "fn step(a:int,i:int,v:int)=a+v; fn repeat(n:int,v:int)=iterate(step,n,0,v);",
    "fn f(x:int) ensures result==x+1; fn g(x:int) requires x>=0 = f(x)>0;",
    "fn f(xs:ints,i:int)=ints_get(xs,i,-1); fn g(x:int)=ints(x,f(ints(x),0));",
    "fn g(x:bool)=x?1:0; fn f(x:int)->bool=g(x>0)==x;"
  ];
  for(const s of cases){
    const m=source(s),plan=prepareNativeIndexedTypes(s,m),state=solve([Array(plan.workspace).fill(99),plan.graph],[plan.count]),
      actual=decodeNativeIndexedTypes(plan,state),expected=Object.fromEntries(compileNative(s).functions.map(f=>[f.name,f.resultType]));
    assert.deepEqual(actual,expected,s);assert.deepEqual(inferNativeIndexedTypes(s,m).types,expected);
  }
  for(const s of ["fn f(x:int)=true+x;","fn f(x:int)->bool=x;","fn f(x:int)=g(true); fn g(x:int)=x;",
    "fn f(x:int)=g(x); fn g(x:int)=f(x);"]){
    const p=prepareNativeIndexedTypes(s,source(s)),state=solve([Array(p.workspace).fill(0),p.graph],[p.count]);
    assert.throws(()=>decodeNativeIndexedTypes(p,state),/inconsistent type|cyclic type dependency/,s);
  }
  // A forward dependency chain is resolved once per node, without
  // repeating the entire type table to convergence.
  const count=12000,graph=[];
  for(let i=1;i<count;i++)graph.push(2,i+1,0,0);
  graph.push(1,1,0,0);
  const state=solve([Array(8+4*count).fill(77),graph],[count]);
  assert.equal(state[0],1);assert.equal(state[3],count);
  assert.equal(state[9],1);assert.equal(state[9+2*(count-1)],1);
}));
test("native primitive typing agrees with the canonical compiler on rendered self-host functions",{skip:!linux},()=>temporary(dir=>{
  const {source}=frontend(dir),solve=region(dir,"type-graph","tg_solve",{n:[0,50000000]});
  let functions=0;
  for(const name of ["types","linear","lexical","syntax","semantics","parser","graph","elf-record","type-graph"]){
    const p=compileNative(moduleSource(name)),s=p.functions.map(f=>renderNativeDeclaration(f,{bindings:false,inferReturn:false,maxCharacters:100000})).join("\n");
    const plan=prepareNativeIndexedTypes(s,source(s)),state=solve([Array(plan.workspace).fill(0),plan.graph],[plan.count]);
    assert.deepEqual(decodeNativeIndexedTypes(plan,state),Object.fromEntries(p.functions.map(f=>[f.name,f.resultType])),name);
    functions+=p.functions.length;
  }
  assert.ok(functions>100,functions);
}));
test("existing frontend CLI supports the module projection",{skip:!linux},()=>temporary(dir=>{
  const cli=new URL("../src/cli.mjs",import.meta.url).pathname,file=join(dir,"module-cli");
  const call=c=>spawnSync(process.execPath,[cli,c,file,"--module"],{timeout:30000,env:{PATH:""}});
  const built=call("native-linux-frontend"),checked=call("native-linux-frontend-check");
  assert.equal(built.status,0,built.stderr.toString());assert.equal(checked.status,0,checked.stderr.toString());
  assert.deepEqual(JSON.parse(built.stdout),JSON.parse(checked.stdout));
  const typeSource=new URL("../src/selfhost/type-graph.gs",import.meta.url).pathname,typeFile=join(dir,"type-cli");
  const typeCall=c=>spawnSync(process.execPath,[cli,c,typeSource,"tg_solve",typeFile],{timeout:30000,env:{PATH:""}});
  const emitted=typeCall("native-linux"),verified=typeCall("native-linux-check");
  assert.equal(emitted.status,0,emitted.stderr.toString());assert.equal(verified.status,0,verified.stderr.toString());
  assert.deepEqual(JSON.parse(emitted.stdout),JSON.parse(verified.stdout));
}));
