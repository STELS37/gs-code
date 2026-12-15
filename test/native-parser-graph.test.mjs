import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,validateNativeProgram,validateNativeExpression} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {renderNativeDeclaration} from "../src/native-source.mjs";
import {nativeFunctions as gs} from "../src/generated/native-parser-graph.mjs";
import {nativeExpressionGrammarTable,nativeExpressionTokenBuffer,nativeExpressionWorkspace,
  decodeNativeExpressionGraph,parseNativeExpressionGraph} from "../src/native-parser-graph.mjs";
import {selfhostModules} from "../src/selfhost/modules.mjs";

const linux=process.platform==="linux"&&process.arch==="x64";
const sourceRoot=new URL("../src/",import.meta.url);
const program=compileNative(readFileSync(new URL("selfhost/parser-graph.gs",sourceRoot),"utf8"));
const lexical=compileNative(readFileSync(new URL("selfhost/lexical.gs",sourceRoot),"utf8"));
const grammar=nativeExpressionGrammarTable();
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
function packed(arrays){
  const b=Buffer.alloc(8*arrays.length+4*arrays.reduce((sum,a)=>sum+a.length,0));
  let at=8*arrays.length;
  arrays.forEach((v,i)=>{
    b.writeBigUInt64LE(BigInt(v.length),i*8);
    for(const x of v){b.writeInt32LE(Number(x),at);at+=4;}
  });
  return b;
}
function temporary(run){
  const dir=mkdtempSync(join(tmpdir(),"gs-native-parser-"));
  try{return run(dir);}finally{rmSync(dir,{recursive:true,force:true});}
}
function pipeline(dir){
  function exe(p,name){
    const a=compileNativeLinuxExecutable(p,name),file=join(dir,name);
    assert.deepEqual(verifyNativeLinuxExecutable(p,name,a.image),a.manifest);
    writeFileSync(file,a.image,{mode:0o700});
    return (...arrays)=>{
      const r=spawnSync(file,[],{input:packed(arrays),env:{PATH:""},timeout:10000,maxBuffer:64*1024*1024});
      assert.equal(r.status,0,name+": "+String(r.error??r.signal));
      assert.equal(r.stdout.length,4*arrays[0].length);
      return Array.from({length:r.stdout.length/4},(_,i)=>r.stdout.readInt32LE(i*4));
    };
  }
  const trace=exe(lexical,"lexical_trace_units"),tokenize=exe(program,"pg_tokens"),parse=exe(program,"pg_parse");
  function lex(s,capacity=Number(gs.pg_token_capacity(BigInt(s.length)))){
    const u=units(s),m=trace(Array(u.length+1).fill(777),u);
    return tokenize(Array(capacity).fill(555),m,u,grammar);
  }
  function expression(s){
    const t=lex(s),expected=nativeExpressionTokenBuffer(s),n=expected[1];
    assert.equal(t[0],1,s);assert.equal(t[1],n,s);
    assert.deepEqual(t.slice(8,8+7*(n+1)),expected.slice(8),s);
    const w=parse(nativeExpressionWorkspace(t),t);
    return {decoded:decodeNativeExpressionGraph(s,t,w),tokens:t,workspace:w};
  }
  return {trace,tokenize,parse,lex,expression};
}
function declarationBody(f){
  const declaration=renderNativeDeclaration(f,{bindings:false,inferReturn:false,maxCharacters:100000});
  const index=declaration.lastIndexOf("\n  = ");
  assert.ok(index>=0);
  return declaration.slice(index+5,-1);
}
function canonicalBody(p,f,expression){
  const replacement={name:f.name,parameters:f.parameters,resultType:f.resultType,
    requires:f.requires,ensures:f.ensures,body:expression};
  const r=validateNativeProgram({schema:p.schema,functions:p.functions.map(x=>x===f?replacement:x)});
  return r.functions.find(x=>x.name===f.name).body;
}
test("native parser continuation graph has the exact canonical typed expression semantics",()=>temporary(dir=>{
  const examples=[
    "fn f(a:int,b:int,c:int)->int=-a+b*c-a;",
    "fn f(a:int,b:int,c:int)->int=a-(b-c);",
    "fn f(a:int,b:int,c:int)->bool=a+b*c>=c && !(a==b) || a!=c;",
    "fn f(a:int,b:int,c:int,d:int)->bool=a < b+1 <= c*2 > d;",
    "fn f(a:bool,b:bool,c:bool)->bool=a?b:b?c:a;",
    "fn f(a:bool,b:bool,c:bool)->bool=(a?b:c)?b:a;",
    "fn h()->int=7; fn g(x:int,y:int)->int=x*y; fn f(a:int,b:int)->int=g(h(),g(a,b));",
    "fn f(a:int,b:int)->ints=ints(int(-123),a+b,ints_get(ints(1,2,3),2,-1));",
    "fn step(a:int,i:int,x:int)->int=a+x; fn f(n:int,x:int)->int=iterate(step,n,0,x);",
    "fn f(s:text)->text=text_concat(text_slice(s,0,2),\"\\ud800\");"
  ];
  for(const source of examples){
    const p=compileNative(source),f=p.functions.at(-1),body=declarationBody(f),native=parseNativeExpressionGraph(body);
    assert.deepEqual(canonicalBody(p,f,native.expression),f.body,body);
  }
  if(linux){
    const native=pipeline(dir);
    for(const source of examples){
      const p=compileNative(source),f=p.functions.at(-1),body=declarationBody(f);
      const {decoded}=native.expression(body);
      assert.deepEqual(canonicalBody(p,f,decoded.expression),f.body,body);
    }
  }
}));
test("all canonical bootstrap module bodies round-trip through GS syntax graph",()=>temporary(dir=>{
  const native=linux?pipeline(dir):null;
  let functions=0;
  for(const {source} of selfhostModules){
    const p=compileNative(readFileSync(new URL(source,sourceRoot),"utf8"));
    for(const f of p.functions){
      const body=declarationBody(f);
      const decoded=native?native.expression(body).decoded:parseNativeExpressionGraph(body);
      assert.deepEqual(canonicalBody(p,f,decoded.expression),f.body,source+" "+f.name);
      functions++;
    }
  }
  assert.ok(functions>100,functions);
}));
test("native token spans match all real self-host source files including comments and UTF-16",{skip:!linux},()=>temporary(dir=>{
  const {lex}=pipeline(dir),root=new URL("selfhost/",sourceRoot);
  for(const name of readdirSync(root).filter(n=>n.endsWith(".gs"))){
    const s=readFileSync(new URL(name,root),"utf8"),t=lex(s),expected=nativeExpressionTokenBuffer(s),n=expected[1];
    assert.equal(t[0],1,name);assert.equal(t[1],n,name);
    assert.deepEqual(t.slice(8,8+7*(n+1)),expected.slice(8),name);
  }
  const s='  // comment\n f(1, "a\\\"b", a.b, "\\ud800")';
  const t=lex(s),expected=nativeExpressionTokenBuffer(s);
  assert.deepEqual(t.slice(8,8+7*(expected[1]+1)),expected.slice(8));
}));
test("native expression graph preserves shared middle operands and rejects malformed continuations",{skip:!linux},()=>temporary(dir=>{
  const {lex,parse,expression}=pipeline(dir);
  const {decoded}=expression("a<b+1<=c");
  assert.equal(decoded.expression.op,"and");
  assert.strictEqual(decoded.expression.args[0].args[1],decoded.expression.args[1].args[0]);
  const malformed=["","x+","(x","x)","x y","f(,x)","f(x,)","f(x,,y)","f(x y)","a?b","a?b:","a:b","a==","*x","()","a?b:c d"];
  for(const s of malformed){
    const t=lex(s),w=parse(nativeExpressionWorkspace(t),t);
    assert.equal(w[0],2,s);
    assert.throws(()=>decodeNativeExpressionGraph(s,t,w),/syntax error/);
  }
  for(const s of ["a.","&","\"unterminated","\"escape\\"]){
    const t=lex(s);assert.equal(t[0],2,s);
  }
  const good=lex("f(1,2)");
  const small=parse(Array(8).fill(0),good);assert.equal(small[0],3);
  const bad=good.slice();bad[1]=2147483647;
  assert.equal(parse(Array(32).fill(0),bad)[0],3);
  const noSentinel=good.slice();noSentinel[8+7*good[1]]=1;
  assert.equal(parse(nativeExpressionWorkspace(good),noSentinel)[0],3);
  assert.equal(lex("a+b",8)[0],3);
}));
test("native continuation storage scales linearly and deeply nested groups add no expression nodes",{skip:!linux},()=>temporary(dir=>{
  const {expression}=pipeline(dir),deep="(".repeat(300)+"x"+")".repeat(300);
  const grouped=expression(deep).decoded;
  assert.deepEqual(grouped.expression,{op:"var",name:"x"});assert.equal(grouped.nodes.length,1);
  assert.equal(grouped.maxDepth,300);
  const n=4096,s=Array(n).fill("x").join("+"),{decoded,workspace}=expression(s);
  assert.equal(decoded.nodes.length,2*n-1);
  assert.equal(decoded.maxDepth,1);
  assert.equal(workspace.length,23+20*(2*n-1));
}));
test("length proof composes total nested mutations and rejects growth or partial dependencies",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const source="fn put(s:ints,i:int)->ints ensures ints_len(result)==ints_len(s)=ints_set(s,i,1); "+
      "fn step(s:ints,i:int)->ints ensures ints_len(result)==ints_len(s)=i<0?s:put(put(s,i),i+1); "+
      "fn f(s:ints)->ints ensures ints_len(result)==ints_len(s)=iterate(step,ints_len(s),put(s,0));";
    const good=await v.check(source);assert.equal(good.status,"proven");
    const wrong=await v.check(source.replace("i<0?s:","i<0?ints_concat(s,ints(1)):"));
    assert.notEqual(wrong.functions.find(x=>x.name==="step").status,"proven");
    assert.notEqual(wrong.functions.find(x=>x.name==="f").status,"proven");
    const partial=await v.check(source.replace("fn put(s:ints,i:int)->ints ensures","fn put(s:ints,i:int)->ints requires i<2 ensures"));
    assert.notEqual(partial.functions.find(x=>x.name==="f").status,"proven");
  }finally{await v.close();}
});
