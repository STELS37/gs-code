import test from "node:test";
import assert from "node:assert/strict";
import {compileNative} from "../src/native-language.mjs";
import {createNativeObjectReader,createNativeFunctionDirectory,exportNativeProgramGraph,importNativeProgramGraph,nativeGraphSchema} from "../src/native-program-codec.mjs";
import {createNativeContextQuery} from "../src/native-program-journal.mjs";
import {nativeExpressionObjectHash,unpackNativeExpressionGraph} from "../src/native-expression-graph.mjs";
import {hashObject} from "../src/snapshot.mjs";

function fixture(){
  const objects=new Map();
  const put=value=>{const hash=hashObject(value);objects.set(hash,value);return hash;};
  const leaf=put({kind:"expression",op:"literal",type:"int",value:"1"});
  const other=put({kind:"expression",op:"literal",type:"int",value:"2"});
  const root=put({kind:"expression",op:"add",type:"int",children:[leaf,other]});
  return {objects,put,leaf,other,root,load:hash=>objects.get(hash)};
}
function row(graph){return {root:graph.root,semanticHash:graph.semanticHash,revision:0,parent:null};}
function deeplyFrozen(value){
  if(!value||typeof value!=="object")return true;
  return Object.isFrozen(value)&&Object.values(value).every(deeplyFrozen);
}

for(const memoize of [true,false])test(`admission owns adapter data without freezing the adapter (memoize=${memoize})`,()=>{
  const f=fixture(),reader=createNativeObjectReader(f.load,{memoize});
  const external=f.objects.get(f.root),admitted=reader.get(f.root,"expression");
  assert.notEqual(admitted,external);
  assert.notEqual(admitted.children,external.children);
  assert.ok(deeplyFrozen(admitted));
  assert.equal(Object.isFrozen(external),false);
  external.children[0]=f.other;external.op="sub";
  assert.equal(hashObject(admitted),f.root);
  assert.equal(admitted.op,"add");
  assert.deepEqual(admitted.children,[f.leaf,f.other]);
  if(memoize){
    assert.equal(reader.get(f.root,"expression"),admitted);
    assert.equal(reader.expression(f.root).value.op,"add");
  }else assert.throws(()=>reader.get(f.root,"expression"),/fingerprint mismatch/);
});

test("cached scalar values cannot change under their committed identities",()=>{
  const f=fixture(),reader=createNativeObjectReader(f.load);
  reader.get(f.leaf,"expression");f.objects.get(f.leaf).value="99";
  assert.equal(reader.expression(f.leaf).value.value,"1");
  assert.equal(hashObject(reader.get(f.leaf,"expression")),f.leaf);
});

test("decoded expression and height receipts are immutable and retain DAG sharing",()=>{
  const f=fixture(),shared=f.put({kind:"expression",op:"add",type:"int",children:[f.root,f.root]});
  const reader=createNativeObjectReader(f.load),entry=reader.expression(shared);
  assert.ok(deeplyFrozen(entry));
  assert.equal(entry.value.args[0],entry.value.args[1]);
  assert.throws(()=>{entry.height=0;},TypeError);
  assert.throws(()=>{entry.value.args[0].op="sub";},TypeError);
  assert.throws(()=>{entry.value.args[0].args[0].value="99";},TypeError);
  assert.equal(nativeExpressionObjectHash(entry.value),shared);
  assert.deepEqual(unpackNativeExpressionGraph(reader.expressionGraph([shared])).map(nativeExpressionObjectHash),[shared]);
});

test("a failed projection can be retried after its missing dependency is supplied",()=>{
  const f=fixture(),reader=createNativeObjectReader(f.load),saved=f.objects.get(f.other);
  f.objects.delete(f.other);
  assert.throws(()=>reader.expression(f.root),/Missing native object/);
  f.objects.set(f.other,saved);
  assert.equal(nativeExpressionObjectHash(reader.expression(f.root).value),f.root);
});

test("a failed fingerprint does not poison later projection attempts",()=>{
  const f=fixture(),reader=createNativeObjectReader(f.load),saved=f.objects.get(f.other);
  f.objects.set(f.other,{...saved,value:"99"});
  assert.throws(()=>reader.expression(f.root),/fingerprint mismatch/);
  f.objects.set(f.other,saved);
  assert.equal(nativeExpressionObjectHash(reader.expression(f.root).value),f.root);
});

test("prefetch cannot rewrite a parent already admitted by its hash",()=>{
  const f=fixture(),load=hash=>f.objects.get(hash);
  load.prefetch=()=>{f.objects.get(f.root).children.reverse();};
  const reader=createNativeObjectReader(load);
  assert.equal(nativeExpressionObjectHash(reader.expression(f.root).value),f.root);
  assert.equal(reader.expression(f.root).value.args[0].value,"1");
});

test("function index and nested signature metadata are detached from loader storage",()=>{
  const p=compileNative("fn a(x:int)->int=x+1; fn b(x:int)->int=x+2;",{schema:nativeGraphSchema});
  const graph=exportNativeProgramGraph(p),objects=new Map(structuredClone(graph.objects));
  const reader=createNativeObjectReader(h=>objects.get(h)),directory=createNativeFunctionDirectory(row(graph),reader);
  const selected=[...directory.range(0,2)],fn=reader.get(selected[0][1],"function");
  objects.get(selected[0][1]).parameters[0].name="wrong";
  const index=objects.get(directory.root.functionsRoot);
  index.children.reverse();
  assert.deepEqual([...directory.range(0,2)],selected);
  assert.equal(fn.parameters[0].name,"x");
  assert.ok(deeplyFrozen(fn));
});

test("context projections remain authentic when the adapter reuses an earlier response object",()=>{
  const p=compileNative("fn f(x:int)->int=x+1;",{schema:nativeGraphSchema});
  const graph=exportNativeProgramGraph(p),objects=new Map(structuredClone(graph.objects));
  const hash=nativeExpressionObjectHash(p.functions[0].body);
  let admitted=false;
  const load=key=>{
    if(key===hash)admitted=true;
    else if(admitted)objects.get(hash).op="sub";
    return objects.get(key);
  };
  const result=createNativeContextQuery().read(row(graph),{indices:[0]},load);
  assert.deepEqual(unpackNativeExpressionGraph(result.graph).map(nativeExpressionObjectHash),result.rootHashes);
});

test("external frozen accessors and proxies are rejected without executing their traps",()=>{
  const f=fixture(),expected=f.objects.get(f.leaf);
  let getterCalls=0,proxyCalls=0;
  const getter=Object.freeze({...expected,get value(){getterCalls++;return "1";}});
  const proxy=new Proxy(expected,{get(){proxyCalls++;throw Error("trap executed");},ownKeys(){proxyCalls++;throw Error("trap executed");}});
  for(const value of [getter,proxy])assert.throws(()=>createNativeObjectReader(()=>value).get(f.leaf,"expression"),/data|object/i);
  assert.equal(getterCalls,0);assert.equal(proxyCalls,0);
});

test("non-data nested values, cycles, sparse arrays and hidden properties fail closed",()=>{
  const f=fixture(),base=f.objects.get(f.root);
  const cyclic={...base};cyclic.extra=cyclic;
  const hidden={...base};Object.defineProperty(hidden,"hidden",{value:1});
  const symbol={...base,[Symbol("hidden")]:1};
  const sparse={...base,children:new Array(2)};
  const extraArray={...base,children:[...base.children]};extraArray.children.extra=1;
  for(const value of [cyclic,hidden,symbol,sparse,extraArray,{...base,extra:new Date()},{...base,extra:()=>1},{...base,extra:1n}]){
    assert.throws(()=>createNativeObjectReader(()=>value).get(f.root,"expression"),/data|object|Circular|dense/i);
  }
});

test("null-prototype data and own __proto__ keys are copied without prototype mutation",()=>{
  const external=Object.assign(Object.create(null),{kind:"expression",op:"literal",type:"int",value:"1"});
  Object.defineProperty(external,"__proto__",{value:{safe:"value"},enumerable:true,writable:true});
  const hash=hashObject(external),value=createNativeObjectReader(()=>external).get(hash,"expression");
  assert.equal(Object.hasOwn(value,"__proto__"),true);
  assert.equal(value.__proto__.safe,"value");
  assert.equal(Object.getPrototypeOf(value)?.safe,undefined);
  external.__proto__.safe="changed";
  assert.equal(value.__proto__.safe,"value");
  assert.equal(hashObject(value),hash);
});

test("authentic objects reused by a second reader remain immutable without adapter aliasing",()=>{
  const f=fixture(),first=createNativeObjectReader(f.load),admitted=first.get(f.root,"expression");
  const second=createNativeObjectReader(()=>admitted);
  assert.equal(second.get(f.root,"expression"),admitted);
  assert.throws(()=>second.get(f.other,"expression"),/fingerprint mismatch/);
  assert.throws(()=>second.get(f.root,"function"),/kind mismatch/);
});

test("a frozen outer object does not grant trust to mutable nested data",()=>{
  const f=fixture(),borrowed=Object.freeze({...f.objects.get(f.root)});
  const reader=createNativeObjectReader(()=>borrowed),admitted=reader.get(f.root,"expression");
  assert.notEqual(admitted,borrowed);
  borrowed.children.reverse();
  assert.deepEqual(admitted.children,[f.leaf,f.other]);
  assert.equal(hashObject(admitted),f.root);
  assert.equal(Object.isFrozen(borrowed.children),false);
});

test("deep shared data is copied iteratively without expanding repeated subgraphs",()=>{
  const payload={number:1,text:"stable",values:[null,true,3]};
  let nested=payload;
  for(let i=0;i<2048;i++)nested={next:nested};
  const external={kind:"metadata",left:nested,right:nested};
  const hash=hashObject(external),value=createNativeObjectReader(()=>external).get(hash,"metadata");
  assert.equal(value.left,value.right);
  assert.notEqual(value.left,external.left);
  let cursor=value.left;
  for(let i=0;i<2048;i++){assert.ok(Object.isFrozen(cursor));cursor=cursor.next;}
  payload.number=99;payload.values[0]="changed";
  assert.equal(cursor.number,1);assert.equal(cursor.values[0],null);
  assert.equal(hashObject(value),hash);
});

test("failed prefetch unwinds its traversal before a successful retry",()=>{
  const f=fixture(),load=hash=>f.objects.get(hash);
  let reject=true;
  load.prefetch=()=>{if(reject)throw Error("temporary prefetch failure");};
  const reader=createNativeObjectReader(load);
  assert.throws(()=>reader.expression(f.root),/temporary prefetch failure/);
  reject=false;
  assert.equal(nativeExpressionObjectHash(reader.expression(f.root).value),f.root);
});

test("invalid roots and nonfinite nested numbers are never admitted as canonical objects",()=>{
  const f=fixture();
  for(const value of [1,"text",true,[],{kind:"expression",value:NaN},{kind:"expression",value:Infinity}]){
    assert.throws(()=>createNativeObjectReader(()=>value).get(f.root,"expression"),/native object data/);
  }
});

test("ordinary program graph roundtrips keep exact program identities and execution structure",()=>{
  for(const schema of [undefined,nativeGraphSchema]){
    const p=compileNative("fn step(x:int)->int=x+1; fn f(x:int)->int requires x>=0 ensures result>x = step(x)+2;",schema?{schema}:{});
    const graph=exportNativeProgramGraph(p),q=importNativeProgramGraph(structuredClone(graph));
    assert.equal(q.semanticHash,p.semanticHash);
    assert.deepEqual(exportNativeProgramGraph(q),graph);
  }
});
