import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,validateNativeProgram,nativeValidationStats,nativeProgramGraphStats,runNativeProgram,NativePreconditionError} from "../src/native-language.mjs";
import {nativeNode,applyNativeEdits} from "../src/native-edit-session.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {createNativeVerifier,verifyNativeRelationCertificate} from "../src/native-proof.mjs";
import {encodeProgramObjects,decodeProgramObjects} from "../src/native-program-codec.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {nativeConditionalProgram} from "../src/native-condition-opt.mjs";

test("native validation reuses only immutable compiler-owned functions and subtrees",()=>{
  const source="fn f(x:int) -> int requires x >= 0 ensures result >= 0 = (x + 1) + (x + 2);\nfn g(y:int) -> int ensures result == y = y;";
  const initial=compileNative(source);
  const target={function:"f",section:"body",path:[1,1]},node=nativeNode(initial,target);
  const op={kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value:3}};
  const result=applyNativeEdits(initial,[op]);
  const stats=nativeValidationStats(result);
  assert.equal(stats.functionsValidated,1);
  assert.equal(stats.functionsReused,1);
  assert.equal(stats.expressionsValidated,3);
  assert.equal(stats.expressionSubtreesReused,4);
  assert.equal(result.functions[1],initial.functions[1]);
  assert.equal(result.functions[0].body.args[0],initial.functions[0].body.args[0]);
  assert.equal(result.functions[0].requires[0],initial.functions[0].requires[0]);
  assert.ok(Object.isFrozen(result.functions[0].body.args));
  assert.throws(()=>{result.functions[0].body.args[0].type="bool";},TypeError);
  assert.deepEqual(result,applyNativeEdits(structuredClone(initial),[op]));
  const {semanticHash,...body}=result;
  assert.equal(semanticHash,hashObject(body));
  const untrusted=structuredClone(result);
  untrusted.functions[0].body.args[0].type="bool";
  Object.freeze(untrusted.functions[0]);
  assert.throws(()=>validateNativeProgram(untrusted),/type annotation/);
});
test("native validation invalidates retained nodes when bindings or call signatures change",()=>{
  const initial=compileNative("fn f(x:int) -> int = x; fn g(x:int) -> int = f(x);");
  const incompatible=compileNative("fn f(x:bool) -> int = x ? 1 : 0;");
  assert.throws(()=>validateNativeProgram({schema:initial.schema,functions:[incompatible.functions[0],initial.functions[1]]}),/argument types/);
  const changed={...initial.functions[1],parameters:[{name:"x",type:"bool"}]};
  delete changed.semanticHash;
  assert.throws(()=>validateNativeProgram({schema:initial.schema,functions:[initial.functions[0],changed]}),/type annotation|argument types/);
  const removed={schema:initial.schema,functions:[initial.functions[1]]};
  assert.throws(()=>validateNativeProgram(removed),/unknown function/);
  const cyclic={...initial.functions[0],body:{op:"call",callee:"g",args:[{op:"var",name:"x"}]}};
  delete cyclic.semanticHash;
  assert.throws(()=>validateNativeProgram({schema:initial.schema,functions:[cyclic,initial.functions[1]]}),/recursive/);
});
test("cached subtree depth remains checked at its new location",()=>{
  const initial=compileNative("fn f(x:int) -> int = "+"x + ".repeat(70)+"x"+";");
  const original=initial.functions[0];
  let body=original.body;
  for(let i=0;i<60;i++)body={op:"add",args:[body,{op:"literal",value:"1"}]};
  const f={...original,body};delete f.semanticHash;
  assert.throws(()=>validateNativeProgram({schema:initial.schema,functions:[f]}),/nesting exceeds/);
});

test("typed source nodes are physically shared across functions, projects and revisions without merging edit paths",()=>{
  const first=compileNative("fn f(x:int) -> int = (x+1)*(x+1); fn g(x:int) -> int = (x+1)*(x+1);");
  const second=compileNative("fn h(x:int,y:bool) -> int = y ? (x+1)*(x+1) : 0;");
  const [f,g]=first.functions;
  assert.equal(f.body,g.body);
  assert.equal(f.body.args[0],f.body.args[1]);
  assert.equal(f.body,second.functions[0].body.args[1]);
  assert.ok(Object.isFrozen(f.body));
  assert.deepEqual(nativeProgramGraphStats(first),{
    source:{uniqueNodes:4,occurrences:14},computation:{uniqueNodes:4,occurrences:14}});
  const target={function:"f",section:"body",path:[0,1]},node=nativeNode(first,target);
  const revised=applyNativeEdits(first,[{kind:"replace-expression",target,expectedNode:node.nodeHash,
    expression:{op:"literal",value:2}}]);
  assert.equal(revised.functions[0].body.args[1],f.body.args[1]);
  assert.equal(revised.functions[1],g);
  assert.equal(runNativeProgram(revised,"f",{x:3}),20n);
  assert.equal(runNativeProgram(revised,"g",{x:3}),16n);
  assert.equal(runNativeProgram(first,"f",{x:3}),16n);
  const {semanticHash,...fields}=revised;
  assert.equal(semanticHash,hashObject(fields));
  // Compiler provenance cannot authorize an incompatible binding.
  const {semanticHash:ignored,...old}=f;
  assert.throws(()=>validateNativeProgram({schema:first.schema,functions:[{...old,parameters:[{name:"x",type:"bool"}]}]}),
    /type annotation|incompatible operands/);
});

test("resident computation graphs preserve lazy partial calls and keep scope and program values independent",async()=>{
  let repeated="checked(x)";
  for(let i=0;i<4;i++)repeated="("+repeated+"+"+repeated+")";
  const source="fn checked(x:int)->int requires x>=0=x+1; "+
    "fn f(x:int,b:bool)->int=b?(x>=0?checked(x):0):checked(x); "+
    "fn twice(x:int,b:bool)->int=b?checked(x)+checked(x):0; "+
    "fn different(x:int)->int=checked(x)+checked(x+1); "+
    "fn many(x:int,b:bool)->int=b?"+repeated+":0;";
  const p=compileNative(source);
  const q=compileNative(source.replace("requires x>=0=x+1;","requires x>=0=x+9;"));
  // The same shared symbolic call syntax resolves against the actual program,
  // never against a previous invocation's result or callee definition.
  for(const x of [0n,1n,12345678901234567890n]){
    assert.equal(runNativeProgram(p,"twice",{x,b:true}),2n*(x+1n));
    assert.equal(runNativeProgram(q,"twice",{x,b:true}),2n*(x+9n));
    assert.equal(runNativeProgram(p,"different",{x}),2n*x+3n);
    assert.equal(runNativeProgram(p,"many",{x,b:true}),16n*(x+1n));
    assert.equal(runNativeProgram(q,"many",{x,b:true}),16n*(x+9n));
  }
  for(const program of [p,q]){
    assert.equal(runNativeProgram(program,"f",{x:-1,b:true}),0n);
    assert.equal(runNativeProgram(program,"twice",{x:-1,b:false}),0n);
    assert.equal(runNativeProgram(program,"many",{x:-1,b:false}),0n);
    assert.throws(()=>runNativeProgram(program,"many",{x:-1,b:true}),e=>e instanceof NativePreconditionError&&e.callee==="checked");
    assert.throws(()=>runNativeProgram(program,"f",{x:-1,b:false}),e=>e instanceof NativePreconditionError&&e.callee==="checked");
    assert.throws(()=>runNativeProgram(program,"twice",{x:-1,b:true}),e=>e instanceof NativePreconditionError&&e.callee==="checked");
  }
  const residual=nativeConditionalProgram(p);
  const body=residual.program.functions[1].body;
  assert.equal(residual.isAdmitted(body.args[1].args[1]),true);
  assert.equal(residual.isAdmitted(body.args[2]),false);
  const js=await import("data:text/javascript,"+encodeURIComponent(compileNativeModule(p).source));
  assert.equal(js.nativeFunctions.f(-1n,true),0n);
  assert.throws(()=>js.nativeFunctions.f(-1n,false),e=>e.callee==="checked");
  const stats=nativeProgramGraphStats(p);
  assert.ok(stats.computation.uniqueNodes<stats.source.uniqueNodes);
  const v=await createNativeVerifier({solver:"native"});
  try{
    const report=await v.verifyGoals(p,q,["different=before.result+16","twice=b?before.result+16:before.result"]);
    assert.equal(report.status,"proven");
    const selector={kind:"goal",goal:"different=before.result+16"};
    const cert=await v.relationCertificate(p,q,selector);
    assert.equal(cert.status,"available");
    assert.equal(verifyNativeRelationCertificate(p,q,selector,cert.certificate).status,"verified");
    const invalid=await v.verifyGoals(p,p,["different=before.result+16"]);
    assert.equal(invalid.status,"failed");
  }finally{await v.close();}
});

test("content-addressed persistence hashes each shared expression once and revalidates restored bindings",()=>{
  const source=Array.from({length:100},(_,i)=>"fn f"+i+"(x:int)->int=(x+1)*(x+1);").join("\n");
  const p=compileNative(source),objects=new Map();
  const {saved}=encodeProgramObjects(p,(key,value)=>{objects.set(key,value);return true;});
  assert.equal(saved.expressionObjectsHashed,4);
  assert.ok(saved.expressionReferenceHits>=100);
  const restored=decodeProgramObjects({root:saved.root,revision:0,parent:null,semanticHash:p.semanticHash},h=>objects.get(h)).program;
  assert.equal(restored.semanticHash,p.semanticHash);
  assert.equal(restored.functions[0].body,restored.functions[99].body);
  assert.equal(restored.functions[0].body,p.functions[0].body);
  assert.equal(runNativeProgram(restored,"f99",{x:99}),10000n);
  assert.ok(nativeValidationStats(restored).expressionSubtreesReused>=99);
  const copy=structuredClone(restored);
  assert.equal(copy.functions[0].body,copy.functions[99].body);
  copy.functions[0].body.args[0].args[1].type="bool";
  assert.throws(()=>validateNativeProgram(copy),/type annotation/);
});
