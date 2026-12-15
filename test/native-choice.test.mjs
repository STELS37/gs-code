import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {compileNative,runNativeProgram,validateNativeProgram,NativeArgumentError} from "../src/native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph,importNativeProgramGraph} from "../src/native-program-codec.mjs";
import {renderNativeSource} from "../src/native-source.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {nativeValueType,nativeEqual,encodeNativeValue,decodeNativeValue,isNativeType} from "../src/native-values.mjs";
import {createNativeVerifier,createNativeCertificate,verifyNativeCertificate} from "../src/native-proof.mjs";
import {openNativeStateStore} from "../src/native-state-store.mjs";
import {compileVerifiedNativeState} from "../src/native-state.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";

const schemas=["gs-code/native-v0",nativeGraphSchema];
const resultType="choice(error:text,ok:int)";
const code=[
  'fn classify(x:int)='+ 'x>=0?variant('+resultType+',"ok",x):variant('+resultType+',"error","negative");',
  'fn unwrap(x:'+resultType+') ensures result>=0=match(x,ok(v):v>=0?v:0,error(e):0);',
  'fn identity(x:'+resultType+') ensures result==x=x;',
  'fn equal(a:'+resultType+',b:'+resultType+') ensures result==(a==b)=a==b;',
  'fn different(x:int)=variant('+resultType+',"ok",x)!=variant('+resultType+',"error","x");',
  'fn wrong(x:'+resultType+') ensures result==true=is_case(x,"ok");',
  'fn keep(x:int) ensures result==variant('+resultType+',"ok",x);',
  'fn nested(xs:seq(choice(ok:record(n:int),missing:record())))=sum(xs,fn(v)=>match(v,ok(r):r.n,missing(e):0));',
  'fn checked(x:int)->int requires x>0=x;',
  'fn partial(v:'+resultType+',x:int)=match(v,error(e):0,ok(n):checked(x)+n);',
  'fn subject(x:int)->choice(a:int) requires x>0=variant(choice(a:int),"a",x);',
  'fn single(x:int)=match(subject(x),a(v):1);'
].join("\n");
test("alternative types are canonical, nested, and matched lazily across native backends",async()=>{
  for(const schema of schemas){
    const p=compileNative(code,{schema});
    assert.equal(compileNative(renderNativeSource(p),{schema}).semanticHash,p.semanticHash);
    assert.equal(importNativeProgramGraph(exportNativeProgramGraph(p)).semanticHash,p.semanticHash);
    assert.equal(validateNativeProgram(JSON.parse(JSON.stringify(p))).semanticHash,p.semanticHash);
    const fast=(await import("data:text/javascript,"+encodeURIComponent(compileNativeModule(p).source))).nativeFunctions;
    const slow=(await import("data:text/javascript,"+encodeURIComponent(compileNativeModule(p,{optimize:false}).source))).nativeFunctions;
    const large=10n**80n,ok={tag:"ok",value:large},error={tag:"error",value:"bad"};
    for(const [name,args,want] of [
      ["classify",{x:large},{tag:"ok",value:String(large)}],
      ["classify",{x:-1n},{tag:"error",value:"negative"}],
      ["unwrap",{x:ok},String(large)],["unwrap",{x:error},"0"],
      ["identity",{x:error},error],["equal",{a:ok,b:ok},true],
      ["equal",{a:ok,b:error},false],["different",{x:large},true],
      ["keep",{x:large},{tag:"ok",value:String(large)}],
      ["nested",{xs:[{tag:"ok",value:{n:large}},{tag:"missing",value:{}},{tag:"ok",value:{n:-1n}}]},String(large-1n)],
      ["partial",{v:error,x:0n},"0"],["single",{x:1n},"1"]
    ]){
      const actual=runNativeProgram(p,name,args);
      assert.deepEqual(encodeNativeValue(actual),want,name);
      for(const backend of [fast,slow])assert.deepEqual(encodeNativeValue(backend[name](...Object.values(args))),want,name);
      assert.ok(nativeEqual(actual,decodeNativeValue(nativeValueType(actual),want)),name);
    }
    for(const backend of [fast,slow])assert.throws(()=>backend.single(0n),/precondition/);
    assert.throws(()=>runNativeProgram(p,"single",{x:0}),/precondition/);
    assert.throws(()=>runNativeProgram(p,"identity",{x:{tag:"other",value:0}}),NativeArgumentError);
    assert.throws(()=>runNativeProgram(p,"identity",{x:{tag:"ok",value:true}}),NativeArgumentError);
    assert.throws(()=>runNativeProgram(p,"identity",{x:{tag:"ok",value:1,extra:0}}),NativeArgumentError);
    assert.equal(compileNative('fn f(x:'+resultType+')=match(x,ok(v):v,error(e):0);',{schema}).semanticHash,
      compileNative('fn f(x:choice(ok:int,error:text))=match(x,error(e):0,ok(v):v);',{schema}).semanticHash);
  }
  for(const source of [
    'fn f(x:choice())=1;',
    'fn f()=variant(choice(a:int),"a",true);',
    'fn f()=variant(choice(a:int),"bad",1);',
    'fn f(x:choice(a:int,b:bool))=match(x,a(v):v);',
    'fn f(x:choice(a:int,b:bool))=match(x,a(v):v,a(w):w);',
    'fn f(x:choice(a:int,b:bool))=match(x,a(v):v,b(w):w);',
    'fn f(x:choice(a:int))=case_get(x,"a",false);'
  ])assert.throws(()=>compileNative(source),/GS /,source);
  for(const type of ["choice()","choice(b:int,a:bool)","choice(a:int,a:bool)","choice(a:unknown)"])
    assert.equal(isNativeType(type),false);
});

test("sum-type proof layout admits exactly one tag and reconstructs real counterexamples",async()=>{
  for(const schema of schemas){
    const p=compileNative(code,{schema}),v=await createNativeVerifier({solver:"native"});
    try{
      const q=await v.checkProgram(p);
      for(const name of ["unwrap","identity","equal","keep"]){
        const row=q.functions.find(f=>f.name===name);assert.equal(row.status,"proven",JSON.stringify(row));
        const proof=createNativeCertificate(p,name);assert.equal(proof.status,"proven",JSON.stringify(proof));
        assert.equal(verifyNativeCertificate(p,name,proof.certificate).status,"verified");
      }
      const wrong=q.functions.find(f=>f.name==="wrong");
      assert.equal(wrong.status,"failed");
      assert.equal(runNativeProgram(p,"wrong",wrong.counterexample.arguments),false);
      assert.equal(wrong.counterexample.arguments.x.tag,"error");
    }finally{await v.close();}
  }
  const p=compileNative('fn f(x:choice(a:int,b:bool,c:text))->bool ensures result==true=is_case(x,"a")||is_case(x,"b")||is_case(x,"c");');
  const v=await createNativeVerifier({solver:"native"});
  try{assert.equal((await v.checkProgram(p)).status,"proven");}finally{await v.close();}
});
test("choice-valued tasks and state use the existing constructive and durable paths",async t=>{
  const initial=compileNative('fn f(x:int)->'+resultType+'=variant('+resultType+',"ok",x);');
  const session=await createNativeEditSession({program:initial,solver:"native"});
  try{
    const r=await session.repair({expectedRevision:0,goals:['f: result==variant('+resultType+',"ok",x+1)'],maxCandidates:1,reuseResearch:false});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    await session.accept({expectedRevision:0,id:r.preview.id});
    assert.deepEqual((await session.run({expectedRevision:1,function:"f",arguments:{x:3}})).value,{tag:"ok",value:"4"});
  }finally{await session.close();}
  const source='state status:'+resultType+'; invariant is_case(before.status,"ok")||is_case(before.status,"error"); op reject(reason:text) set status=variant('+resultType+',"error",arg.reason) ensures is_case(after.status,"error");';
  const model=await compileVerifiedNativeState(source,{solver:"native"});
  const dir=mkdtempSync(join(tmpdir(),"gs-choice-state-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const a=openNativeStateStore(dir,model);
  try{
    a.initialize({status:{tag:"ok",value:"5"}});
    assert.deepEqual(a.apply({expectedRevision:0,operation:"reject",arguments:{reason:"invalid"}}).state.status,{tag:"error",value:"invalid"});
    a.checkpoint();
  }finally{a.close();}
  const b=openNativeStateStore(dir,model);
  try{assert.deepEqual(b.snapshot().state.status,{tag:"error",value:"invalid"});}finally{b.close();}
});
