import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,validateNativeProgram,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeModule,describeNativeOptimization} from "../src/native-codegen.mjs";
import {nativeConditionalProgram} from "../src/native-condition-opt.mjs";

const load=async compiled=>(await import("data:text/javascript,"+encodeURIComponent(compiled.source))).nativeFunctions;
function outcome(run,entry){
  try{return {value:run()};}catch(e){
    if(!e.callee){
      if(entry&&e.message==="GS precondition failed for "+entry.name)return {callee:entry.name,args:entry.args};
      throw e;
    }
    return {callee:e.callee,args:Object.fromEntries(e.argumentsMap)};
  }
}
const source=`
fn checked(x:int) -> int requires x>=0 = x+1;
fn checked_bool(x:int) -> bool requires x>=0 = x>0;
fn transitive(x:int,y:int) -> int requires x<=y && y<=10 requires x<=10 = x<=10 ? x+1 : checked(-1);
fn nested(x:int) -> int = x>=0 ? (x>=-1 ? checked(x) : checked(-1)) : (x<0 ? -x : checked(-1));
fn negative(x:int) -> int = x<0 ? (x>=0 ? checked(x) : -x) : x;
fn conditional_call(x:int) -> int = x>=0 ? checked(x) : checked(x);
fn argument(x:int) -> int requires x>=1 = checked(x-1);
fn constant_call(x:int) -> int = checked(0)+x;
fn preserve(x:int) -> bool = checked_bool(x) && false;
fn guard(x:int) -> bool = x<0 || checked_bool(x);
fn partial_guard(x:int) -> int = x>=0 && checked_bool(x) ? (x>=-1 ? checked(x) : checked(-1)) : 0;
fn impossible(x:int) -> int requires x*x==2 = checked(x);
fn quadratic(x:int) -> int requires x*x<=25 = x<=5 && x>=-5 ? x : checked(-1);
fn arbitrary(x:int,y:int) -> int requires x*y>=0 = x>=0 ? checked(x) : checked(y);
fn text_context(s:text,x:int) -> int requires x>=0 = x>=-1 ? checked(x) : text_len(s);
fn inner(x:int) -> int = checked(x-1);
fn outer(x:int) -> int requires x>=0 = checked(inner(x));
fn step(value:int,index:int) -> int requires value>=0 = value+index;
fn singleton(x:int) -> int requires x>=0 = step(x,0);
fn collect(xs:ints) -> ints = map_ints(step,xs);
`;
test("path refutations remove only total predicates, retain checked external entries and match original evaluation",async()=>{
  const p=compileNative(source),compiled=compileNativeModule(p),plain=compileNativeModule(p,{conditions:false});
  assert.equal(compiled.optimization.semanticHash,p.semanticHash);
  assert.deepEqual(compiled.optimization,describeNativeOptimization(p));
  const rows=compiled.optimization.changes;
  const has=(name,op)=>rows.some(r=>r.function===name&&r.operation===op);
  assert.ok(rows.some(r=>r.function==="transitive"&&r.method==="path-refutation"&&r.proofSteps>0));
  assert.ok(has("transitive","precondition"));assert.ok(has("transitive","if"));
  assert.ok(has("nested","if"));assert.ok(has("negative","if"));
  assert.ok(has("quadratic","if"));
  assert.ok(has("argument","call-precondition"));assert.ok(has("constant_call","call-precondition"));
  assert.ok(has("guard","call-precondition"));assert.ok(has("partial_guard","call-precondition"));
  assert.equal(has("preserve","call-precondition"),false);
  assert.equal(has("outer","call-precondition"),false);
  assert.equal(rows.filter(r=>r.function==="conditional_call"&&r.operation==="call-precondition").length,1);
  assert.equal(plain.optimization.admittedCalls,0);
  const a=await load(compiled),b=await load(plain);
  for(const f of p.functions){
    const values=[-11n,-6n,-1n,0n,1n,6n,11n,10n**70n];
    const examples=f.parameters.length===2?values.flatMap(x=>values.map(y=>[x,y])):values.map(x=>[x]);
    for(const values of examples){
      const args=values.map((v,i)=>f.parameters[i].type==="text"?"abc":f.parameters[i].type==="ints"?[v,1n]:v);
      const named=Object.fromEntries(f.parameters.map((p,i)=>[p.name,p.type==="int"?String(args[i]):p.type==="ints"?args[i].map(String):args[i]]));
      const reference=outcome(()=>runNativeProgram(p,f.name,named),{name:f.name,args:Object.fromEntries(f.parameters.map((p,i)=>[p.name,args[i]]))});
      assert.deepEqual(outcome(()=>a[f.name](...args)),reference,f.name);
      assert.deepEqual(outcome(()=>b[f.name](...args)),reference,f.name);
    }
  }
  assert.throws(()=>a.checked(-1n),e=>e.callee==="checked");
  assert.throws(()=>a.outer(0n),e=>e.callee==="checked"&&e.argumentsMap.get("x")===-1n);
  assert.deepEqual(a.collect([1n,2n]),[1n,3n]);
  assert.throws(()=>a.collect([-1n]),e=>e.callee==="step");
});
test("admission is tied to the occurrence, not a shared expression object or semantic hash",async()=>{
  const a=compileNative("fn checked(x:int)->int requires x>=0=x; fn f(x:int)->int=x>=0?checked(x):checked(x);");
  const f=a.functions[1],{semanticHash,...fields}=f,call=f.body.args[1];
  const shared=validateNativeProgram({schema:a.schema,functions:[a.functions[0],{...fields,body:{...f.body,args:[f.body.args[0],call,call]}}]});
  assert.equal(shared.functions[1].body.args[1],shared.functions[1].body.args[2]);
  const residual=nativeConditionalProgram(shared),body=residual.program.functions[1].body;
  assert.equal(residual.isAdmitted(body.args[1]),true);
  assert.equal(residual.isAdmitted(body.args[2]),false);
  const m=await load(compileNativeModule(shared));
  assert.equal(m.f(1n),1n);assert.throws(()=>m.f(-1n),e=>e.callee==="checked");
});
test("changes to a callee precondition invalidate the caller admission, but body-only edits reuse the proof",async()=>{
  const a=compileNative("fn checked(x:int)->int requires x>=0=x; fn f(x:int)->int requires x>=0=checked(x);");
  const before=nativeConditionalProgram(a),caller=a.functions[1];
  assert.equal(before.changes.filter(r=>r.operation==="call-precondition").length,1);
  const revised=compileNative("fn checked(x:int)->int requires x>=0=x+1;").functions[0];
  const b=validateNativeProgram({schema:a.schema,functions:[revised,caller]});
  const same=nativeConditionalProgram(b);
  assert.equal(same.program.functions[1],before.program.functions[1]);
  assert.equal((await load(compileNativeModule(b))).f(0n),1n);
  const restricted=compileNative("fn checked(x:int)->int requires x>0=x+1;").functions[0];
  const c=validateNativeProgram({schema:a.schema,functions:[restricted,caller]});
  const changed=nativeConditionalProgram(c);
  assert.equal(changed.changes.filter(r=>r.operation==="call-precondition").length,0);
  const m=await load(compileNativeModule(c));
  assert.throws(()=>m.f(0n),e=>e.callee==="checked");
  assert.equal((await load(compileNativeModule(a))).f(0n),0n);
});

test("canonical predicate extraction eliminates expensive arithmetic with exact integer boundaries",async()=>{
  const source="fn bounded(x:int)->bool=x*x<=25; fn outside(x:int)->bool=x*x>25; "+
    "fn translated(x:int)->bool=x*x-3*x+2<=0; fn inverted(x:int)->bool=-2*x*x+3*x+1>=0; "+
    "fn two(x:int,y:int)->bool=x*x-y*y<=0; fn checked(x:int)->int requires x*x<=25=x;";
  const p=compileNative(source),compiled=compileNativeModule(p);
  const normalized=compiled.optimization.changes.filter(r=>r.operation==="predicate-normalization");
  assert.ok(normalized.some(r=>r.function==="bounded"));
  assert.ok(normalized.some(r=>r.function==="translated"));
  assert.ok(normalized.some(r=>r.function==="checked"));
  assert.equal(normalized.some(r=>r.function==="two"),false);
  assert.ok(normalized.every(r=>r.predicateCostAfter<r.predicateCostBefore&&r.afterOperations===0));
  const functions=await load(compiled);
  for(let x=-30n;x<=30n;x++)for(const name of ["bounded","outside","translated","inverted","checked"]){
    const args={x:String(x)};
    assert.deepEqual(outcome(()=>functions[name](x)),outcome(()=>runNativeProgram(p,name,args),{name,args:{x}}),name);
  }
  const n=10n**100n+13n;
  const large=compileNative("fn f(x:int)->bool=x*x<="+String(n*n)+";");
  const m=await load(compileNativeModule(large));
  for(const x of [-n-1n,-n,-n+1n,0n,n-1n,n,n+1n])assert.equal(m.f(x),x*x<=n*n);
});
