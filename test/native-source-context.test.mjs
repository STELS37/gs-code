import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,nativeDependencies,runNativeProgram} from "../src/native-language.mjs";
import {selfhostModules,readSelfhostSource} from "../src/selfhost/modules.mjs";
import {createNativeSourceContext,queryNativeSourceContext,NativeSourceContextError,
  sourceContextProgram,sourceContextVocabulary,sourceContextLimit} from "../src/native-source-context.mjs";
import {sourceContextGeometry} from "../src/native-source-context-linux.mjs";

function canonicalClosure(source,name){
  const program=compileNative(source),byName=new Map(program.functions.map(f=>[f.name,f])),distance=new Map([[name,0]]),queue=[name];
  for(let i=0;i<queue.length;i++)for(const child of nativeDependencies(byName.get(queue[i])))if(!distance.has(child)){
    distance.set(child,distance.get(queue[i])+1);queue.push(child);
  }
  return {program,distance,names:program.functions.filter(f=>distance.has(f.name)).map(f=>f.name)};
}
function compare(source,name,args){
  const expected=canonicalClosure(source,name),actual=queryNativeSourceContext(source,name);
  assert.deepEqual(actual.declarations.map(d=>d.name),expected.names);
  assert.deepEqual(actual.declarations.map(d=>d.distance),expected.names.map(n=>expected.distance.get(n)));
  assert.equal(actual.typedProgramValidated,false);
  const projected=compileNative(actual.source);
  if(args)assert.deepEqual(runNativeProgram(projected,name,args),runNativeProgram(expected.program,name,args));
  for(const row of actual.declarations)assert.equal(actual.source.slice(row.outputStart,row.outputStart+row.sourceEnd-row.sourceStart),source.slice(row.sourceStart,row.sourceEnd));
  return actual;
}
const cases=[
  ["forward calls preserve original source order","fn f(x:int)->int=h(x); fn unused()->int=9; fn h(x:int)->int=x+x;","f",{x:3n}],
  ["postcondition dependencies are part of the closure","fn cap(x:int)->int=x+1; fn f(x:int)->int requires x>=0 ensures result<=cap(x)=x;","f",{x:3n}],
  ["shared dependencies use shortest breadth-first distance","fn z(x:int)->int=x; fn a(x:int)->int=z(x); fn b(x:int)->int=a(x)+z(x); fn f(x:int)->int=b(x)+z(x);","f",{x:2n}],
  ["named iteration helper is a dependency","fn step(s:int,i:int,x:int)->int=s+x; fn unused()->int=1; fn f(n:int,x:int)->int=iterate(step,n,0,x);","f",{n:4n,x:7n}],
  ["map helper is a dependency","fn bump(v:int,i:int)->int=v+1; fn f(xs:ints)->ints=map_ints(bump,xs);","f",{xs:[1n,2n]}],
  ["strings and comments do not create call edges",'fn hidden()->int=9; fn f()->text="hidden() ; fn fake() \\uD83D\\uDE00"; // hidden()\n',"f",{}],
  ["local values do not become function edges","fn helper()->int=99; fn f(helper:int)->int=let other=helper in other+1;","f",{helper:1n}],
  ["contextual in remains a callable identifier","fn in(x:int)->int=x+1; fn f(x:int)->int=in(x);","f",{x:3n}],
  ["synthesized body dependencies are retained","fn twice(x:int)->int=x+x; fn f(x:int)->int ensures result==twice(x);","f",{x:3n}],
  ["record types and named fields are not call dependencies",'fn f(x:int)->record(a:int,b:text)=record(a:x,b:"x"); fn a()->int=8;',"f",{x:2n}],
  ["choice constructors and match payloads preserve arm calls",'fn a(v:int)->int=v+1; fn b(v:int)->int=v-1; fn f(x:int)->int=match(variant(choice(a:int,b:int),"a",x),a(v):a(v),b(w):b(w));',"f",{x:3n}],
  ["Unicode and UTF-16 source spans survive unchanged",'// Контекст\nfn hidden()->int=9; fn f()->text="текст 😀 中文";',"f",{}]
];
for(const [name,source,entry,args] of cases)test("native source context: "+name,()=>compare(source,entry,args));

test("syntactic precondition dependencies do not claim unsupported typed contract admission",()=>{
  const source="fn ok(x:int)->bool=x>=0; fn cap(x:int)->int=x+1; fn f(x:int)->int requires ok(x) ensures result<=cap(x)=x;";
  const result=queryNativeSourceContext(source,"f");
  assert.deepEqual(result.declarations.map(d=>d.name),["ok","cap","f"]);
  assert.equal(result.typedProgramValidated,false);
  assert.throws(()=>compileNative(source),/calls in contracts are not implemented/);
});

test("native source context matches independently compiled graphs for 48 seeded programs",()=>{
  let seed=20261218;const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  for(let sample=0;sample<48;sample++){
    const size=6+random(22),rows=[];
    for(let i=0;i<size;i++){
      const body=i===0?"x+1":random(3)===0?"x+"+i:`f${random(i)}(x)+f${random(i)}(x)`;
      const contract=i&&random(4)===0?` ensures result>=f${random(i)}(x)`:"";
      rows.push(`fn f${i}(x:int)->int${contract}=${body};`);
    }
    // Reorder declarations to exercise forward lookup and stable projections.
    for(let i=rows.length-1;i>0;i--){const j=random(i+1);[rows[i],rows[j]]=[rows[j],rows[i]];}
    compare(rows.join("\n"),"f"+(size-1));
  }
});

test("native source context terminates on direct and mutual source cycles without claiming type admissibility",()=>{
  for(const source of ["fn f(x:int)->int=f(x);","fn f(x:int)->int=g(x); fn g(x:int)->int=f(x);"]){
    const result=queryNativeSourceContext(source,"f");
    assert.equal(result.declarations.length,source.includes("fn g")?2:1);
    assert.equal(result.typedProgramValidated,false);
    assert.throws(()=>compileNative(result.source),/recursive/);
  }
});

test("native source context parses only the selected dependency closure",()=>{
  const source="fn unrelated(x:int)->int=x+; fn unknown()->int=missing(); fn f()->int=1;";
  const context=createNativeSourceContext(source);
  assert.equal(context.query("f").source,"fn f()->int=1;");
  assert.throws(()=>context.query("unrelated"),e=>e instanceof NativeSourceContextError&&e.status===6);
  assert.throws(()=>context.query("unknown"),e=>e instanceof NativeSourceContextError&&e.status===7);
  assert.equal(context.query("f").metrics.parsedClauses,1);
  context.close();
});

for(const [description,source,entry,status] of [
  ["unknown callee","fn f()->int=missing();","f",7],
  ["unknown iteration helper","fn f()->int=iterate(missing,1,0);","f",7],
  ["non-name iteration helper","fn f()->int=iterate(1+2,1,0);","f",6],
  ["missing iteration helper","fn f()->int=iterate();","f",6],
  ["bad selected expression","fn f(x:int)->int=x+;","f",6],
  ["duplicate declaration","fn f()->int=1; fn f()->int=2;","f",5],
  ["unclosed string",'fn f()->text="oops;',"f",3],
  ["unclosed declaration","fn f()->int=1","f",4],
  ["unknown root","fn f()->int=1;","z",2]
])test("native source context fails closed on "+description,()=>{
  assert.throws(()=>queryNativeSourceContext(source,entry),e=>e instanceof NativeSourceContextError&&e.status===status,e=>String(e));
});

test("native source context budgets are exact and failure cannot contaminate the next query",()=>{
  const source="fn leaf()->int=1; fn f()->int=leaf(); fn other()->int=2;",session=createNativeSourceContext(source),full=session.query("f");
  assert.throws(()=>session.query("f",{maxFunctions:1}),e=>e.status===8);
  assert.throws(()=>session.query("f",{maxFunctions:0}),e=>e.status===8);
  assert.throws(()=>session.query("f",{maxSourceUnits:full.source.length-1}),e=>e.status===8);
  assert.throws(()=>session.query("f",{maxSourceUnits:0}),e=>e.status===8);
  assert.equal(session.query("f",{maxFunctions:2,maxSourceUnits:full.source.length}).source,full.source);
  assert.equal(session.query("other").source,"fn other()->int=2;");
  assert.equal(session.query("f").metrics.indexReused,true);
  session.close();session.close();assert.equal(session.stats().arenaBytes,0);
  assert.throws(()=>session.query("f"),/closed/);
});

test("native source context supports declaration-only goals and exact long names",()=>{
  assert.equal(queryNativeSourceContext("fn f(x:int)->int;","f").source,"fn f(x:int)->int;");
  const name="a".repeat(300),source=`fn ${name}()->int=1; fn ${name}b()->int=2; fn f()->int=${name}();`;
  assert.deepEqual(queryNativeSourceContext(source,"f").declarations.map(d=>d.name),[name,"f"]);
});

test("native source context deep chains are processed iteratively",()=>{
  const source=Array.from({length:350},(_,i)=>`fn f${i}()->int=${i?"f"+(i-1)+"()":"1"};`).join("\n");
  const result=queryNativeSourceContext(source,"f349");
  assert.equal(result.declarations.length,350);assert.equal(result.declarations[0].distance,349);
  assert.equal(result.metrics.parsedClauses,350);
});

test("native source context rejects invalid transport options before allocation",()=>{
  const source="fn f()->int=1;";
  for(const options of [{maxFunctions:-1},{maxFunctions:1.1},{maxSourceUnits:NaN},{maxSourceUnits:Infinity},{dependencyDepth:1},null,[]])
    assert.throws(()=>queryNativeSourceContext(source,"f",options),/invalid/);
  for(const name of ["",null,1,"x".repeat(100)])assert.throws(()=>queryNativeSourceContext(source,name),/entry name/);
  assert.throws(()=>createNativeSourceContext("x".repeat(sourceContextLimit+1)),/extent/);
});

test("source-owned arena geometry is exact at boundaries and has disjoint producer windows",()=>{
  const geometry=sourceContextGeometry(),p=sourceContextProgram(),names=["context_grammar_base","context_token_base","context_module_base","context_symbol_base","context_lookup_base","context_parse_base","context_state_base","context_name_base"];
  for(const u of [0n,1n,17n,65535n,BigInt(sourceContextLimit)]){
    let last=-1n;
    for(const name of names){const value=runNativeProgram(p,name,{u}),[a,b]=geometry[name];assert.equal(value,a*u+b);assert.ok(value>last);last=value;}
  }
  const v=sourceContextVocabulary();assert.ok(v[0]>0);
  let prior="";
  for(let i=0;i<v[0];i++){
    const at=v[1+3*i],len=v[2+3*i],name=String.fromCharCode(...v.slice(at,at+len));
    assert.ok(name>prior);assert.ok(v[3+3*i]===1||v[3+3*i]===2);prior=name;
  }
});

test("native source context projects real compiler modules against the canonical typed dependency graph",()=>{
  for(const [file,entries] of [["selfhost/symbols.gs",["frontend_tokens","si_declarations"]],["selfhost/source-link.gs",["sl_init","sl_expand_chunk"]]]){
    const source=readSelfhostSource(selfhostModules.find(m=>m.source===file));
    for(const name of entries)compare(source,name);
  }
});
