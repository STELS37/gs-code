import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {compileNative,compileNativeDelta,validateNativeProgram,runNativeProgram,NativeArgumentError} from "../src/native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph,importNativeProgramGraph} from "../src/native-program-codec.mjs";
import {renderNativeSource,renderNativeDeclaration} from "../src/native-source.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {nativeRecordFields,nativeValueType,nativeEqual,encodeNativeValue,decodeNativeValue} from "../src/native-values.mjs";
import {createNativeVerifier,createNativeCertificate,verifyNativeCertificate,verifyNativeRelationCertificate} from "../src/native-proof.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {compileVerifiedNativeState} from "../src/native-state.mjs";
import {openNativeStateStore} from "../src/native-state-store.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";

const schemas=["gs-code/native-v0",nativeGraphSchema];
const load=async p=>(await import("data:text/javascript,"+encodeURIComponent(p.source))).nativeFunctions;

test("nested records are first-class typed values with lossless source and graph transport",async()=>{
  const source=[
    'fn make(x:int,b:bool)=record(z:record(n:x,ok:b),name:"GS",values:ints(x,x+1));',
    'fn use(r:record(values:ints,name:text,z:record(ok:bool,n:int)))=r.z.ok?r.z.n:0;',
    'fn same(x:int)=record(b:true,a:x)==record(a:x,b:true);',
    'fn different(x:int)=record(b:true,a:x)!=record(a:x+1,b:true);',
    'fn pick(x:int,b:bool) ensures result.z==x = b?record(z:x,ok:true):record(ok:false,z:x);',
    'fn callmake(x:int)=field(make(x,true),"name");',
    'fn empty()=record();',
    'fn contract(x:int) ensures result==record(a:x,b:true);',
    'fn step(a:record(n:int,ok:bool),v:int,i:int)=record(n:a.n+v,ok:a.ok&&v>=0);',
    'fn total(xs:ints)=fold(step,xs,record(n:0,ok:true));',
    'fn oddkeys(x:int)=record(__proto__:x,constructor:true);',
    'fn forward(x:int)=later(x); fn later(x:int)=record(a:x);',
    'fn aliases(r:record(a:int))=let z=r in z.a;'
  ].join("\n");
  for(const schema of schemas){
    const p=compileNative(source,{schema}),compact=renderNativeSource(p);
    assert.equal(compileNative(compact,{schema}).semanticHash,p.semanticHash);
    assert.equal(validateNativeProgram(JSON.parse(JSON.stringify(p))).semanticHash,p.semanticHash);
    assert.equal(importNativeProgramGraph(exportNativeProgramGraph(p)).semanticHash,p.semanticHash);
    const js=await load(compileNativeModule(p)),huge=10n**80n;
    for(const [name,args,want] of [
      ["make",{x:huge,b:true},{z:{n:huge,ok:true},name:"GS",values:[huge,huge+1n]}],
      ["use",{r:{values:[1n],name:"N",z:{ok:true,n:huge}}},huge],
      ["same",{x:huge},true],["different",{x:huge},true],
      ["pick",{x:huge,b:false},{ok:false,z:huge}],["callmake",{x:huge},"GS"],
      ["empty",{},{}],["contract",{x:huge},{a:huge,b:true}],
      ["total",{xs:[2n,-1n,3n]},{n:4n,ok:false}],
      ["oddkeys",{x:huge},Object.fromEntries([["__proto__",huge],["constructor",true]])],
      ["forward",{x:huge},{a:huge}],["aliases",{r:{a:huge}},huge]
    ]){
      const value=runNativeProgram(p,name,args);
      assert.ok(nativeEqual(value,want),name);
      assert.ok(nativeEqual(js[name](...Object.values(args)),want),name);
      assert.ok(nativeEqual(decodeNativeValue(nativeValueType(value),encodeNativeValue(value)),value),name);
      if(typeof value==="object")assert.ok(Object.isFrozen(value),name);
    }
    assert.equal(p.functions.find(f=>f.name==="make").resultType,"record(name:text,values:ints,z:record(n:int,ok:bool))");
    assert.equal(compileNative("fn f(x:int)=record(a:x,b:true);",{schema}).semanticHash,
      compileNative("fn f(x:int)=record(b:true,a:x);",{schema}).semanticHash);
    assert.deepEqual(nativeRecordFields("record(a:record(),b:int)"),[{name:"a",type:"record()"},{name:"b",type:"int"}]);
    for(const invalid of ["record(b:int,a:int)","record(a:int,a:int)","record(a:unknown)","record(a:int,)","record(a:int)x"])
      assert.equal(nativeRecordFields(invalid),undefined,invalid);
    assert.throws(()=>runNativeProgram(p,"use",{r:{values:[],name:"x",z:{ok:1,n:0}}}),NativeArgumentError);
    assert.throws(()=>runNativeProgram(p,"use",{r:{values:[],name:"x",z:{ok:true,n:0,extra:1}}}),NativeArgumentError);
    const d=compileNativeDelta(p,"make=record(name:\"NEXT\",z:record(n:x,ok:b),values:ints(x,x+1));");
    assert.equal(runNativeProgram(d,"callmake",{x:3}),"NEXT");
  }
  for(const source of [
    "fn f(x:int)=record(a:x,a:true);",
    "fn f(r:record(a:int,a:bool))=r.a;",
    "fn f(r:record(a:int))=r.b;",
    "fn f(r:record(a:int),s:text)=field(r,s);",
    "fn f(x:int)=record(a:x)==record(a:true);",
    "fn f(b:bool)=b?record(a:1):record(b:1);",
    "fn f(x:int)->record(a:bool)=record(a:x);"
  ])assert.throws(()=>compileNative(source),/GS /,source);
});

test("record field equations construct a heterogeneous product and replay independent certificates",async()=>{
  const source='fn split(x:int,y:int)->record(a:int,b:int,ok:bool,info:record(label:text)) ensures result.a+result.b==x ensures 2*result.a+result.b==y ensures result.ok==(result.a>=0) ensures result.info.label=="GS";';
  for(const schema of schemas){
    const p=compileNative(source,{schema}),text=renderNativeDeclaration(p.functions[0],{compact:true});
    assert.doesNotMatch(text,/\n  = /);
    assert.equal(compileNative(text,{schema}).semanticHash,p.semanticHash);
    const certificate=createNativeCertificate(p,"split");
    assert.equal(certificate.status,"proven",JSON.stringify(certificate));
    assert.equal(verifyNativeCertificate(p,"split",certificate.certificate).status,"verified");
    for(const x of [-3n,0n,9n,10n**70n])for(const y of [-20n,0n,14n,10n**72n])
      assert.deepEqual(runNativeProgram(p,"split",{x,y}),{a:y-x,b:2n*x-y,info:{label:"GS"},ok:y-x>=0n});
  }
});

test("record input proofs preserve opaque untouched fields and recover real structured counterexamples",async()=>{
  const source='fn debit(a:record(balance:int,active:bool,name:text),amount:int)->record(balance:int,active:bool,name:text) requires 0<=amount<=a.balance ensures result.balance>=0 ensures result.balance+amount==a.balance ensures result.active==a.active ensures result.name==a.name = record(balance:a.balance-amount,active:a.active,name:a.name);';
  for(const schema of schemas){
    const p=compileNative(source,{schema}),bad=compileNative(source.replace("a.balance-amount,","a.balance-amount-1,"),{schema});
    const v=await createNativeVerifier({solver:"native"});
    try{
      assert.equal((await v.checkProgram(p)).status,"proven");
      const proof=createNativeCertificate(p,"debit");
      assert.equal(proof.status,"proven");
      assert.equal(verifyNativeCertificate(p,"debit",proof.certificate).status,"verified");
      assert.equal(verifyNativeCertificate(bad,"debit",proof.certificate).status,"rejected");
      const wrong=(await v.checkProgram(bad)).functions[0];
      assert.equal(wrong.status,"failed");
      const args=wrong.counterexample.arguments,result=runNativeProgram(bad,"debit",args);
      assert.deepEqual(encodeNativeValue(result),wrong.counterexample.result);
      const behavior=await v.compareBehavior(p,bad);
      assert.equal(behavior.status,"changed");
      const same=compileNative(source.replace("a.balance-amount,","a.balance+0-amount,"),{schema});
      assert.equal((await v.compareBehavior(p,same)).status,"preserved");
    }finally{await v.close();}
  }
  const opaque=compileNative('fn f(r:record(a:text,b:text))->bool ensures result==true=r.a==r.b;');
  const v=await createNativeVerifier({solver:"native"});
  try{assert.notEqual((await v.checkProgram(opaque)).status,"proven");}finally{await v.close();}
});

test("guarded record repair changes only requested fields and retains task evidence",async()=>{
  for(const schema of schemas){
    const initial=compileNative('fn f(x:int)->record(a:int,b:bool,name:text) requires x>=0 ensures result.b==true=record(a:x,b:true,name:"GS");',{schema});
    const s=await createNativeEditSession({program:initial,solver:"native"});
    try{
      const goals=['f when x>0: result.a==x+1','f when x>0: result.name=="NEXT"'];
      const r=await s.repair({expectedRevision:0,goals,maxCandidates:1,reuseResearch:false});
      assert.equal(r.status,"solution",JSON.stringify(r.attempts));
      assert.equal(r.candidatesTried,1);assert.equal(r.candidateSites,0);
      assert.equal(r.preview.taskGoals.status,"proven");assert.equal(r.preview.behaviorImpact.status,"changed");
      await s.accept({expectedRevision:0,id:r.preview.id});
      for(const [x,want] of [[0,{a:"0",b:true,name:"GS"}],[3,{a:"4",b:true,name:"NEXT"}]])
        assert.deepEqual((await s.run({expectedRevision:1,function:"f",arguments:{x}})).value,want);
    }finally{await s.close();}
  }
});

test("named independent reductions share one traversal with heterogeneous outputs",async()=>{
  const p=compileNative([
    "fn checked(x:int)->int requires x>0=x;",
    "fn partial(x:int)->int requires x>=0=x;",
    "fn stats(xs:ints)=let ys=filter_ints(xs,fn(v)=>v>0) in record(total:sum(ys,fn(v)=>v),count:count(ys,fn(v)=>v>2),ok:all(ys,fn(v)=>v<10),name:\"GS\");",
    "fn eager(xs:ints,k:int)=record(a:sum(xs,fn(v)=>v),b:partial(k),c:sum(xs,checked(k),fn(v,i,c)=>v*c));"
  ].join("\n"));
  const compiled=compileNativeModule(p),a=await load(compiled),b=await load(compileNativeModule(p,{collections:false}));
  const row=compiled.optimization.changes.find(x=>x.function==="stats"&&x.strategy==="stream-product-fold");
  assert.equal(row.sharedFolds,3);assert.equal(row.sourceGroups,1);
  for(const xs of [[],[-5n,2n,4n,0n],[10n**70n,3n,-8n]]){
    const ys=xs.filter(v=>v>0n),want={total:ys.reduce((a,v)=>a+v,0n),count:BigInt(ys.filter(v=>v>2n).length),ok:ys.every(v=>v<10n),name:"GS"};
    assert.deepEqual(a.stats(xs),want);assert.deepEqual(b.stats(xs),want);assert.deepEqual(runNativeProgram(p,"stats",{xs}),want);
  }
  for(const m of [a,b])assert.throws(()=>m.eager([], -1n),e=>e.callee==="partial");
});

test("record-valued state is checked, published and recovered through the existing journal",async t=>{
  const source=[
    "state account:record(balance:int,active:bool,name:text);",
    "invariant before.account.balance>=0;",
    "op debit(amount:int) requires 0<=arg.amount<=before.account.balance set account=record(balance:before.account.balance-arg.amount,active:before.account.active,name:before.account.name) ensures after.account.balance+arg.amount==before.account.balance ensures after.account.name==before.account.name;"
  ].join("\n");
  const execution=await compileVerifiedNativeState(source,{solver:"native"});
  const dir=mkdtempSync(join(tmpdir(),"gs-record-state-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const a=openNativeStateStore(dir,execution);
  try{
    a.initialize({account:{balance:"12",active:true,name:"GS"}});
    const req={expectedRevision:0,steps:[{operation:"debit",arguments:{amount:3}}]};
    const preview=a.preview(req);
    assert.equal(preview.execution.invariantsEvaluated,0);
    const next=a.apply(req);
    assert.deepEqual(next.state.account,{active:true,balance:"9",name:"GS"});
    assert.equal(a.apply({expectedRevision:1,operation:"debit",arguments:{amount:10}}).status,"rejected");
    a.checkpoint();
  }finally{a.close();}
  const b=openNativeStateStore(dir,execution);
  try{assert.deepEqual(b.snapshot().state.account,{active:true,balance:"9",name:"GS"});}finally{b.close();}
  const app=compileNativeApplicationModel(source.replace("op debit",'view summary:record(balance:int,name:text)=record(balance:state.account.balance,name:state.account.name);\nop debit'));
  assert.equal(app.graph.views.find(x=>x.name==="summary").type,"record(balance:int,name:text)");
});
