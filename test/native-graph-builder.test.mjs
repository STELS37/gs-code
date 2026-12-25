import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileNative,runNativeProgram,validateNativeProgram} from "../src/native-language.mjs";
import {compileNativeModule,emitNativeModule} from "../src/native-codegen.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {nativeAppendPlan} from "../src/native-owned-sequence.mjs";
import {prepareNativeExpressionGraph,evaluateNativeGraph,shareNativeExpressionRoots} from "../src/native-expression-graph.mjs";
import {nativeFunctions as graph} from "../scripts/legacy-archive/generated/native-graph.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {nativeResources} from "../src/native-resources.mjs";

const load=async(p,options)=>(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(p,options)))).nativeFunctions;
const source=[
  "fn step(s:ints,v:int,i:int,c:int)->ints=ints_concat(s,ints(ints_len(s),ints_get(s,ints_len(s)-1,0)+v+c+i));",
  "fn counted(s:ints,i:int,c:int)->ints=ints_concat(s,ints(ints_len(s),ints_get(s,ints_len(s)-1,0)+c+i));",
  "fn fold_values(a:ints,s:ints,c:int)->ints=fold(step,a,s,c);",
  "fn fold_text(a:text,s:ints,c:int)->ints=fold(step,a,s,c);",
  "fn repeat(n:int,s:ints,c:int)->ints=iterate(counted,n,s,c);",
  "fn partial(s:ints,i:int)->ints requires i<2=ints_concat(s,ints(i));",
  "fn partial_run(n:int)->ints=iterate(partial,n,ints());",
  "fn check(c:int)->int requires c>=0=c;",
  "fn eager(n:int,c:int)->ints=iterate(counted,n,ints(),check(c));",
  "fn grow(s:ints,i:int)->ints=ints_concat(s,ints(i));",
  "fn caller(n:int)->ints=iterate(grow,n,ints());"
].join("\n");

test("private append builder preserves old-state reads, seed ownership, eager evaluation and exact values",async()=>{
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),slow=await load(p,{optimize:false}),fast=await load(p);
    const seed=Object.freeze([10n,20n]),input=Object.freeze([2n,-3n,10n**60n]);
    const expectedFold=[10n,20n,2n,29n,4n,34n,6n,10n**60n+43n];
    assert.deepEqual(fast.fold_values(input,seed,7n),expectedFold);
    for(const [name,args,bindings] of [
      ["fold_values",[input,seed,7n],{a:input,s:seed,c:7}],
      ["fold_text",["\uD800\uD83D\uDE00",seed,-5n],{a:"\uD800\uD83D\uDE00",s:seed,c:-5}],
      ["repeat",[12n,seed,2n],{n:12,s:seed,c:2}],
      ["repeat",[-1n,seed,2n],{n:-1,s:seed,c:2}],
      ["fold_values",[seed,seed,2n],{a:seed,s:seed,c:2}]
    ]){
      const expected=slow[name](...args),actual=fast[name](...args);
      assert.deepEqual(actual,expected,name);
      assert.deepEqual(runNativeProgram(p,name,bindings),expected,name);
      assert.ok(Object.isFrozen(actual));
    }
    assert.equal(fast.repeat(0n,seed,3n),seed);
    assert.deepEqual(seed,[10n,20n]);
    assert.deepEqual(input,[2n,-3n,10n**60n]);
    assert.throws(()=>fast.partial_run(3n),/precondition/);
    assert.throws(()=>fast.eager(0n,-1n),/precondition/);
    assert.throws(()=>runNativeProgram(p,"eager",{n:0,c:-1}),/precondition/);
    const changes=compileNativeModule(p).optimization.changes;
    assert.ok(changes.some(c=>c.function==="fold_values"&&c.demand==="append-builder"&&c.appendWidth===2));
    assert.ok(!changes.some(c=>c.function==="partial_run"&&c.demand==="append-builder"));
  }
});

test("append specialization is rebuilt after the same caller's step changes",async()=>{
  const a=compileNative(source),changed=compileNative(source.replace(
    "fn grow(s:ints,i:int)->ints=ints_concat(s,ints(i));",
    "fn grow(s:ints,i:int)->ints=ints_concat(s,ints(i+100));"));
  const b=validateNativeProgram({schema:a.schema,functions:a.functions.map(f=>f.name==="grow"?changed.functions.find(g=>g.name===f.name):f)},{prior:a});
  assert.equal(a.functions.find(f=>f.name==="caller"),b.functions.find(f=>f.name==="caller"));
  const old=await load(a),fresh=await load(b);
  assert.deepEqual(old.caller(3n),[0n,1n,2n]);
  assert.deepEqual(fresh.caller(3n),[100n,101n,102n]);
});

test("append planning does not inline a growing-prefix materialization",async()=>{
  const p=compileNative("fn copy(s:ints,i:int)->ints=ints_concat(s,ints(ints_len(ints_concat(s,ints(i))))); fn f(n:int)->ints=iterate(copy,n,ints());");
  const plan=nativeAppendPlan(p.functions[0]);
  assert.equal(plan.inline,false);
  const fast=await load(p),slow=await load(p,{optimize:false});
  assert.deepEqual(fast.f(10n),slow.f(10n));
  assert.ok(!compileNativeModule(p).optimization.changes.some(c=>c.function==="f"&&c.demand==="append-builder"));
});

test("GS compressed adjacency offsets and accessors preserve arbitrary row shapes and reference widths",()=>{
  let seed=78123;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>8;};
  for(const size of [0,1,17,256,1000,20000]){
    const degrees=Array.from({length:size},()=>BigInt(random()%6));
    const offsets=graph.graph_offsets(degrees);
    const expected=[0n];for(const n of degrees)expected.push(expected.at(-1)+n);
    assert.deepEqual(offsets,expected);
    const edges=Array.from({length:Number(expected.at(-1))},(_,i)=>BigInt(i));
    for(let i=0;i<size;i+=Math.max(1,Math.floor(size/47))){
      assert.equal(graph.graph_row_size(offsets,BigInt(i)),degrees[i]);
      assert.equal(graph.graph_child(offsets,edges,BigInt(i),-1n),-1n);
      assert.equal(graph.graph_child(offsets,edges,BigInt(i),degrees[i]),-1n);
      if(degrees[i])assert.equal(graph.graph_child(offsets,edges,BigInt(i),0n),offsets[i]);
    }
    assert.equal(graph.graph_child(offsets,edges,BigInt(size),0n),-1n);
  }
  for(const [max,width] of [[0n,1n],[255n,1n],[256n,2n],[65535n,2n],[65536n,4n],[4294967295n,4n],[4294967296n,8n]])
    assert.equal(graph.graph_reference_width(max),width);
});

test("prepared packed graph keeps lazy call admission, duplicate edges and multi-root order",()=>{
  const p=compileNative("fn check(x:int)->int requires x>=0=x+1; fn f(x:int,b:bool)->int=b?check(x)+check(x):x; fn g(x:int,b:bool)->bool=b&&check(x)>0;");
  const byName=new Map(p.functions.map(f=>[f.name,f]));
  const roots=[byName.get("f").body,byName.get("g").body,byName.get("f").body];
  const prepared=prepareNativeExpressionGraph(roots);
  assert.ok(prepared.stats.topologyBytes<8*(prepared.stats.nodes+prepared.stats.edges+prepared.stats.roots+1));
  for(const [x,b] of [[-3n,false],[0n,true],[7n,true],[9n,false]]){
    const env=new Map([["x",x],["b",b]]);
    assert.deepEqual(prepared.evaluate(env,byName),evaluateNativeGraph(roots,env,byName));
  }
  assert.throws(()=>prepared.evaluate(new Map([["x",-1n],["b",true]]),byName),/precondition/);
  assert.deepEqual(prepared.evaluate(new Map([["x",-1n],["b",false]]),byName),[-1n,false,-1n]);
  const booleans=prepareNativeExpressionGraph([byName.get("g").body,{op:"literal",type:"bool",value:true}]);
  assert.equal(booleans.every(new Map([["x",-1n],["b",false]]),byName),false);
});

test("hot immutable graphs preserve results across budget eviction and re-preparation",()=>{
  const x={op:"var",type:"int",name:"x"};
  let root=x;
  for(let i=0;i<180;i++)root={op:"add",type:"int",args:[root,{op:"mul",type:"int",args:[x,{op:"literal",type:"int",value:String(i+1)}]}]};
  const roots=shareNativeExpressionRoots([root]),prepared=prepareNativeExpressionGraph(roots);
  assert.equal(prepared.stats.nodes,541);
  assert.equal(prepared.stats.offsetWidth,2);
  assert.equal(prepared.stats.referenceWidth,2);
  const check=i=>{
    const env=new Map([["x",BigInt(i)]]);
    const expected=BigInt(i)*(1n+180n*181n/2n);
    assert.equal(evaluateNativeGraph(roots,env)[0],expected);
    assert.equal(prepared.evaluate(env)[0],expected);
  };
  for(let i=0;i<64;i++)check(i-32);
  nativeResources.withBudget(0,()=>{
    assert.equal(nativeResources.stats().kinds["expression-execution-plan"]?.estimatedBytes??0,0);
    for(let i=0;i<4;i++)check(i);
    assert.equal(prepareNativeExpressionGraph(roots,{budget:0}),undefined);
  });
  for(let i=0;i<64;i++)check(i);
});

test("append induction proves lengths without accepting false or partial contracts",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const p=compileNative(readFileSync(new URL("../src/selfhost/graph.gs",import.meta.url),"utf8"));
    const report=await v.checkProgram(p);
    assert.equal(report.status,"proven");assert.equal(report.functions.length,6);
    const r=await v.check([
      "fn step(s:ints,v:int,i:int)->ints ensures ints_len(result)==ints_len(s)+2=ints_concat(s,ints(v,i));",
      "fn good(a:ints,s:ints)->ints ensures ints_len(result)==ints_len(s)+2*ints_len(a)=fold(step,a,s);",
      "fn bad(a:ints,s:ints)->ints ensures ints_len(result)==ints_len(s)+ints_len(a)=fold(step,a,s);",
      "fn partial(s:ints,v:int,i:int)->ints requires v>=0 ensures ints_len(result)==ints_len(s)+1=ints_concat(s,ints(v));",
      "fn unsafe(a:ints)->ints ensures ints_len(result)==ints_len(a)=fold(partial,a,ints());"
    ].join("\n"));
    const reports=new Map(r.functions.map(f=>[f.name,f]));
    assert.equal(reports.get("good").status,"proven");
    assert.notEqual(reports.get("bad").status,"proven");
    assert.notEqual(reports.get("unsafe").status,"proven");
  }finally{await v.close();}
});
