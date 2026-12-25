import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {compileNative,runNativeProgram,validateNativeProgram} from "../src/native-language.mjs";
import {compileNativeModule,describeNativeOptimization} from "../src/native-codegen.mjs";
import {nativeComputationIndex,nativeImplementationPlan,runNativeBatch,createNativeRevisionDemand} from "../src/native-computation.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {createNativeVerifier,verifyNativeRelationCertificate} from "../src/native-proof.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {nativeFunctions as costs} from "../scripts/legacy-archive/generated/native-optimization.mjs";

const load=async compiled=>(await import("data:text/javascript,"+encodeURIComponent(compiled.source))).nativeFunctions;
const key=(p,name)=>nativeComputationIndex(p).get(name)?.key;
const compiledBodies=module=>(module.source.match(/^function f\d+\(/gm)??[]).length;
const before="fn price(x:int,y:int) -> int = (x+y)*(y+x); fn quote(x:int,y:int) -> int = price(x,y)+5;";
const after="fn price(a:int,b:int) -> int = b*b+2*a*b+a*a; fn quote(x:int,y:int) -> int = 5+price(x,y);";

test("one cheaper implementation serves several declarations, contracts and a forward reference",async()=>{
  const p=compileNative(`
    fn public_price(x:int,y:int) -> int = price(x,y);
    fn expanded(a:int,b:int) -> int ensures result < 0 = a*a+b*b+2*b*a;
    fn price(x:int,y:int) -> int ensures result >= 0 = (x+y)*(x+y);
    fn reordered(u:int,v:int) -> int = (v+u)*(u+v);
    fn different(u:int,v:int) -> int = (v-u)*(u-v);
  `);
  const compiled=compileNativeModule(p),base=compileNativeModule(p,{sharing:false});
  assert.deepEqual(compiled.optimization,describeNativeOptimization(p));
  assert.equal(compiled.optimization.sharedFunctions,3);
  assert.equal(compiledBodies(compiled),2);
  assert.equal(compiledBodies(base),5);
  assert.equal(compiledBodies(compileNativeModule(p,{optimize:false})),5);
  assert.equal(describeNativeOptimization(p,{functionName:"expanded"}).sharedFunctions,1);
  assert.equal(nativeImplementationPlan(p).implementation("public_price"),"price");
  const f=await load(compiled);
  assert.deepEqual(Object.keys(f),p.functions.map(fn=>fn.name));
  assert.equal(f.price,f.expanded);assert.equal(f.public_price,f.price);
  assert.notEqual(f.price,f.different);
  for(const x of [-1n,0n,1n,10n**100n])for(const y of [-7n,12n]){
    for(const name of ["public_price","expanded","price","reordered"])assert.equal(f[name](x,y),(x+y)**2n);
    assert.equal(f.different(x,y),(y-x)*(x-y));
  }
  const v=await createNativeVerifier({solver:"native"});
  try{
    const report=await v.checkProgram(p);
    const byName=new Map(report.functions.map(f=>[f.name,f]));
    assert.equal(byName.get("expanded").status,"failed");
    assert.equal(byName.get("price").status,"proven");
    assert.notEqual(byName.get("expanded").proofHash,byName.get("price").proofHash);
    assert.notEqual(byName.get("expanded").executionHash,byName.get("price").executionHash);
  }finally{await v.close();}
});

test("typed coordinates, argument order, callee identities and noncommutative operations remain distinct",async()=>{
  const p=compileNative(`
    fn diff(x:int,y:int) -> int = x-y;
    fn flip(x:int,y:int) -> int = diff(y,x);
    fn bool_first(b:bool,x:int) -> int = x;
    fn int_first(x:int,b:bool) -> int = x;
    fn int_only(x:int) -> int = x;
    fn int_text(x:text) -> text = x;
    fn chars(a:text,b:text) -> text = text_concat(a,b);
    fn reverse(a:text,b:text) -> text = text_concat(b,a);
    fn signed(a:int,b:int) -> bool = a < b;
    fn weak(a:int,b:int) -> bool = a <= b;
    fn different(x:int,y:int) -> int = y-x;
    fn other(x:int,y:int) -> int = different(y,x);
  `);
  assert.equal(new Set(p.functions.map(f=>key(p,f.name))).size,p.functions.length);
  const js=await load(compileNativeModule(p,{interprocedural:false}));
  assert.equal(js.flip(9n,2n),-7n);
  assert.equal(js.other(9n,2n),7n);
  assert.equal(js.reverse("a","b"),"ba");
  assert.equal(js.signed(3n,3n),false);assert.equal(js.weak(3n,3n),true);
  const forged=structuredClone(p);forged.functions[0].body.op="add";
  assert.throws(()=>nativeComputationIndex(forged),/fingerprint/);
});

test("totality covers all transitive arguments, conditional calls and steps, preserving failure provenance",async()=>{
  const p=compileNative(`
    fn left(x:int) -> int requires x>=0 = x+1;
    fn right(y:int) -> int requires y>=0 = 1+y;
    fn ignore(a:int,b:int) -> int = a;
    fn indirect(x:int) -> int = ignore(7,left(x));
    fn negative(x:int) -> int = ignore(7,right(x));
    fn first(x:int) -> int = indirect(x)+negative(x);
    fn second(x:int) -> int = negative(x)+indirect(x);
    fn guarded(x:int) -> int = x<0 ? 7 : left(x);
    fn step(v:int,i:int) -> int requires v>=0 = v+i;
    fn whole(z:ints) -> ints = map_ints(step,z);
  `);
  const code=compileNativeModule(p);
  assert.equal(code.optimization.sharedFunctions,0);
  for(const f of p.functions)if(f.name!=="ignore")assert.equal(key(p,f.name),undefined);
  const js=await load(code);
  assert.throws(()=>js.first(-1n),e=>e.callee==="left"&&e.argumentsMap.get("x")===-1n);
  assert.throws(()=>js.second(-3n),e=>e.callee==="right"&&e.argumentsMap.get("y")===-3n);
  assert.throws(()=>js.whole([1n,-8n]),e=>e.callee==="step"&&e.argumentsMap.get("i")===1n);
  assert.equal(js.guarded(-8n),7n);assert.equal(js.guarded(2n),3n);
});

test("local sharing is lazy, observes false and zero, and does not allocate dynamic maps",async()=>{
  const p=compileNative(`
    fn abs(x:int) -> int = x<0 ? -x : x;
    fn mag(y:int) -> int = 0>y ? -y : y;
    fn positive(x:int) -> bool = x>0;
    fn above(y:int) -> bool = 0<y;
    fn twice(x:int) -> int = abs(x)+mag(x);
    fn maybe(x:int,b:bool) -> int = (b ? abs(x) : 2) + mag(x);
    fn condition(x:int,b:bool) -> bool = (b && positive(x)) || above(x);
    fn independent(x:int,y:int) -> int = abs(x)+mag(y);
  `);
  const compiled=compileNativeModule(p);
  assert.equal(compiled.optimization.sharedCalls,3);
  assert.equal(compiled.source.includes("new Map()"),false);
  assert.deepEqual(compiled.optimization,describeNativeOptimization(p));
  const js=await load(compiled);
  for(const x of [-4n,0n,9n])for(const b of [true,false]){
    const magnitude=x<0n?-x:x;
    assert.equal(js.maybe(x,b),(b?magnitude:2n)+magnitude);
    assert.equal(js.twice(x),2n*magnitude);
    assert.equal(js.independent(x,-7n),magnitude+7n);
    assert.equal(js.condition(x,b),x>0n);
  }
  // The array is deliberately instrumented to count actual element visits.
  const loops=compileNative(`
    fn step(v:int,i:int) -> int = v+i;
    fn equivalent(w:int,j:int) -> int = j+w;
    fn produce(xs:ints) -> ints = map_ints(step,xs);
    fn same(ys:ints) -> ints = map_ints(equivalent,ys);
    fn compare(xs:ints,b:bool) -> bool = b && produce(xs)==same(xs);
    fn single(xs:ints) -> int = ints_get(map_ints(equivalent,xs),1,-1);
    fn plain(xs:ints) -> ints = map_ints(equivalent,xs);
    fn update(xs:ints) -> ints = map_ints(equivalent,map_ints(step,xs));
  `);
  for(const collections of [false,true]){
    const f=await load(compileNativeModule(loops,{collections}));
    let visits=0;
    const xs=new Proxy([4n,5n],{get(a,k){if(k==="0"||k==="1")visits++;return a[k];}});
    assert.equal(f.compare(xs,false),false);assert.equal(visits,0);
    assert.equal(f.compare(xs,true),true);assert.equal(visits,2);
    assert.equal(f.compare(xs,true),true);assert.equal(visits,4);
    assert.equal(f.single(xs),6n);assert.deepEqual(f.update(xs),[4n,7n]);
    assert.deepEqual(f.plain(xs),[4n,6n]);
  }
});

test("the identity graph follows edits to callees, including transitions into partiality and back",async()=>{
  const a=compileNative("fn f(x:int)->int=x+1; fn g(z:int)->int=1+z; fn left(x:int)->int=f(x); fn right(x:int)->int=g(x);");
  const replace=source=>validateNativeProgram({schema:a.schema,functions:[compileNative(source).functions[0],...a.functions.slice(1)]});
  const changed=replace("fn f(x:int)->int=x+2;"),partial=replace("fn f(x:int)->int requires x>=0 =x+1;");
  for(const p of [a,changed,partial,a]){
    assert.equal(p.functions[2],a.functions[2]);
    const code=compileNativeModule(p),f=await load(code);
    if(p===a)assert.equal(key(p,"left"),key(p,"right"));
    else assert.notEqual(key(p,"left"),key(p,"right"));
    if(p===partial){
      assert.equal(key(p,"left"),undefined);
      assert.throws(()=>f.left(-2n),e=>e.callee==="f");
    }else assert.equal(f.left(-2n),p===a?-1n:0n);
    assert.equal(f.right(-2n),-1n);
  }
});

test("behavior evidence rechecks the code graph and rejects rebound hashes, conditions, and false goals",async t=>{
  const a=compileNative(before),b=compileNative(after),v=await createNativeVerifier({solver:"native"});
  const selector={kind:"behavior",function:"quote"};
  try{
    const report=await v.compareBehavior(a,b);
    assert.equal(report.status,"preserved");assert.equal(report.computationEquivalent,2);
    assert.equal(report.nativeChecked+report.externalChecked,0);
    const {certificate}=await v.relationCertificate(a,b,selector);
    assert.equal(certificate.method,"computation-identity");
    assert.equal(verifyNativeRelationCertificate(before,after,selector,certificate).status,"verified");
    for(const edit of [{computationHash:"0".repeat(64)},{obligationHash:"0".repeat(64)},
      {claim:"unreachable"},{domainWitness:{}},{refutation:{}},{method:"execution-identity"}]){
      assert.equal(verifyNativeRelationCertificate(a,b,selector,{...certificate,...edit}).status,"rejected");
    }
    const wrong=compileNative(after.replace("+a*a;","+a*a+1;"));
    const report2=await v.compareBehavior(a,wrong);
    assert.equal(report2.status,"changed");assert.equal(report2.changed,2);
    const quote=report2.functions.find(f=>f.name==="quote");
    assert.equal(BigInt(quote.counterexample.after.value)-BigInt(quote.counterexample.before.value),1n);
    const forged={...certificate,obligationHash:quote.comparisonHash};
    assert.equal(verifyNativeRelationCertificate(a,wrong,selector,forged).status,"rejected");
    const narrowed=compileNative(after.replace("int = b*b","int requires a>=0 = b*b"));
    const narrowedReport=await v.compareBehavior(a,narrowed);
    assert.equal(narrowedReport.changed,2);
    assert.equal(narrowedReport.functions[1].counterexample.after.callee,"price");
    assert.equal(narrowedReport.computationEquivalent,0);
    const goal={function:"quote",ensures:[{op:"literal",value:false}]};
    assert.equal((await v.verifyGoals(a,b,[goal])).status,"failed");
    const dir=mkdtempSync(path.join(tmpdir(),"gs-computation-"));
    t.after(()=>rmSync(dir,{recursive:true,force:true}));
    const files=["before.gs","after.gs","proof.json"].map(name=>path.join(dir,name));
    [before,after,JSON.stringify({selector,certificate})].forEach((s,i)=>writeFileSync(files[i],s));
    const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
    const checked=JSON.parse(execFileSync(process.execPath,[cli,"native-relation-certificate-check",...files],{encoding:"utf8"}));
    assert.equal(checked.status,"verified");assert.equal(checked.method,"computation-identity");
  }finally{await v.close();}
});

test("collection equivalence survives renaming, and distinct loop bodies do not inherit it",async()=>{
  const a=compileNative("fn step(v:int,i:int)->int=v*i+i; fn run(xs:ints)->ints=map_ints(step,xs);");
  const b=compileNative("fn step(v:int,i:int)->int=i*(v+1); fn run(xs:ints)->ints=map_ints(step,xs);");
  const bad=compileNative("fn step(v:int,i:int)->int=i*(v+2); fn run(xs:ints)->ints=map_ints(step,xs);");
  const v=await createNativeVerifier({solver:"native"});
  try{
    const r=await v.compareBehavior(a,b);
    assert.equal(r.computationEquivalent,2);assert.equal(r.checked,0);
    const selector={kind:"behavior",function:"run"};
    const {certificate}=await v.relationCertificate(a,b,selector);
    assert.equal(verifyNativeRelationCertificate(a,b,selector,certificate).status,"verified");
    assert.equal(verifyNativeRelationCertificate(a,bad,selector,certificate).status,"rejected");
    assert.notEqual((await v.compareBehavior(a,bad)).functions[1].status,"preserved");
  }finally{await v.close();}
});

test("edit previews show shared implementations and export independently checkable evidence before acceptance",async()=>{
  const program="fn old(x:int)->int=x+1; fn another(v:int)->int=v+1;";
  const s=await createNativeEditSession({source:program});
  try{
    const target={function:"another",section:"body",path:[]};
    const n=await s.inspect({expectedRevision:0,target});
    const preview=await s.preview({expectedRevision:0,operations:[{kind:"replace-expression",target,expectedNode:n.nodeHash,
      expression:{op:"add",args:[{op:"literal",value:1},{op:"var",name:"v"}]}}]});
    assert.equal(preview.behaviorImpact.computationEquivalent,1);
    const args={expectedRevision:0,id:preview.id};
    const report=await s.export({...args,format:"optimization",function:"another"});
    assert.equal(report.optimization.sharedFunctions,1);
    assert.equal(report.optimization.changes[0].implementation,"old");
    const bundle=await s.export({...args,format:"relation-certificate",relation:"behavior",function:"another"});
    const next=await s.export({...args,format:"source"});
    assert.equal(verifyNativeRelationCertificate(program,next.source,bundle.selector,bundle.certificate).status,"verified");
    assert.equal((await s.status({limit:0})).revision,0);
  }finally{await s.close();}
});

test("oversized polynomial expansion retains ordinary execution without assigning a false identity",async()=>{
  const factors=Array.from({length:16},(_,i)=>"x"+i);
  const params=factors.map(n=>n+":int").join(","),body=factors.map(n=>"("+n+"+1)").join("*");
  const p=compileNative("fn huge("+params+")->int="+body+"; fn altered("+params+")->int="+body+"+1;");
  const code=compileNativeModule(p),f=await load(code);
  assert.equal(key(p,"huge"),undefined);
  assert.equal(code.optimization.sharedFunctions,0);
  const args=factors.map((_,i)=>BigInt(i+1));
  assert.equal(f.huge(...args),args.reduce((p,v)=>p*(v+1n),1n));
  assert.equal(f.altered(...args),f.huge(...args)+1n);
});

test("seeded integer identities match the independent interpreter over large signed arguments",async()=>{
  let state=17;
  const next=()=>{state=(1664525*state+1013904223)>>>0;return BigInt(state%201)-100n;};
  const declarations=[];
  for(let i=0;i<30;i++){
    const a=next(),b=next(),c=next();
    declarations.push("fn a"+i+"(x:int,y:int)->int=("+a+"*x+"+b+"*y)*("+c+"+x);",
      "fn b"+i+"(v:int,w:int)->int="+(a*c)+"*v+"+(b*c)+"*w+"+a+"*v*v+"+b+"*w*v;",
      "fn c"+i+"(x:int,y:int)->int=("+a+"*x+"+b+"*y)*("+c+"+x)+1;");
  }
  const p=compileNative(declarations.join("\n")),code=compileNativeModule(p),f=await load(code);
  assert.ok(code.optimization.sharedFunctions>=30);
  for(let i=0;i<30;i++){
    assert.equal(key(p,"a"+i),key(p,"b"+i));
    assert.notEqual(key(p,"a"+i),key(p,"c"+i));
    for(let j=0;j<7;j++){
      const x=next()*(1n<<BigInt(j*32)),y=next();
      const expected=runNativeProgram(p,"a"+i,{x,y});
      assert.equal(f["a"+i](x,y),expected);assert.equal(f["b"+i](x,y),expected);
      assert.equal(f["c"+i](x,y),expected+1n);
    }
  }
});

test("self-hosted cost selection preserves weighted costs, operation tie breaks and exact ties",()=>{
  assert.equal(costs.arithmetic_cost(2n,3n,4n,5n),30n);
  assert.equal(costs.prefer_implementation(4n,6n,5n,1n),true);
  assert.equal(costs.prefer_implementation(4n,5n,4n,6n),true);
  assert.equal(costs.prefer_implementation(4n,6n,4n,6n),false);
  assert.equal(costs.prefer_implementation(4n,7n,4n,6n),false);
});

test("projection collisions never authorize sharing or certificates, even on 32-bit wraparound",async()=>{
  const p=compileNative(`
    fn x_value(x:int,y:int)->int=x;
    fn y_value(a:int,b:int)->int=b;
    fn wrapped(x:int,y:int)->int=x+4294967296;
    fn huge(x:int,y:int)->int=x+18446744073709551616;
    fn different_order(x:int,y:int)->int=y+18446744073709551616;
    fn negative(x:int,y:int)->int=x-int(18446744073709551616);
    fn literal(x:int,y:int)->int=int(-18446744073709551616)+x;
  `);
  const index=nativeComputationIndex(p);
  assert.equal(new Set(p.functions.map(fn=>index.bucket(fn.name))).size,1);
  assert.equal(new Set(p.functions.map(fn=>key(p,fn.name))).size,6);
  const module=compileNativeModule(p),f=await load(module);
  assert.equal(module.optimization.sharedFunctions,1);
  assert.equal(f.literal,f.negative);assert.equal(f.huge(1n,5n),18446744073709551617n);
  assert.equal(f.wrapped(1n,5n),4294967297n);assert.equal(f.y_value(1n,5n),5n);
  const a=compileNative("fn f(x:int)->int=x;"),b=compileNative("fn f(x:int)->int=x+4294967296;");
  const v=await createNativeVerifier({solver:"native"});
  try{
    const report=await v.compareBehavior(a,b);
    assert.equal(report.status,"changed");assert.equal(report.computationEquivalent,0);
    const forged={schema:"gs-code/native-relation-certificate-v1",method:"computation-identity",kind:"behavior",
      claim:"preserved",obligationHash:report.functions[0].comparisonHash,computationHash:key(a,"f")};
    assert.equal(verifyNativeRelationCertificate(a,b,{kind:"behavior",function:"f"},forged).status,"rejected");
  }finally{await v.close();}
});

test("a partial first dependency never hides a later cycle",()=>{
  assert.throws(()=>compileNative("fn p(x:int)->int requires x>0=x; fn f(x:int)->int=p(x)+g(x); fn g(x:int)->int=f(x);"),/recursive/);
});

test("one demand scope shares exact results across independent entry roots and transitive semantic aliases",()=>{
  const p=compileNative("fn first(x:int)->int=(x+1)*(x+1); fn equivalent(y:int)->int=y*y+2*y+1; fn invoice(q:int)->int=first(q)+3; fn fee(k:int)->int=equivalent(k)+5; fn forward(n:int)->int=first(n);");
  const requests=[{function:"invoice",arguments:{q:7}},{function:"fee",arguments:{k:"7"}},
    {function:"first",arguments:{x:7n}},{function:"equivalent",arguments:{y:7}},{function:"forward",arguments:{n:7}},
    {function:"fee",arguments:{k:8}}];
  const result=runNativeBatch(p,requests);
  assert.deepEqual(result.values,requests.map(r=>runNativeProgram(p,r.function,r.arguments)));
  assert.equal(result.execution.evaluated,5);
  assert.equal(result.execution.reused,4);
  assert.equal(result.execution.semanticReuses,3);
  const without=runNativeBatch(p,requests,{sharing:false});
  assert.deepEqual(without.values,result.values);
  assert.ok(without.execution.evaluated>result.execution.evaluated);
  const only=runNativeBatch(p,[{function:"forward",arguments:{n:7}},{function:"first",arguments:{x:7}}]);
  assert.equal(only.execution.retainedEntries,1);
  assert.equal(only.execution.retainedArgumentTuples,1);
  assert.equal(only.execution.retainedBytes,runNativeBatch(p,[{function:"first",arguments:{x:7}}]).execution.retainedBytes);
  const cold=runNativeBatch(p,requests,{maxMemoBytes:0});
  assert.deepEqual(cold.values,result.values);
  assert.equal(cold.execution.reused,0);assert.equal(cold.execution.retainedBytes,0);
});

test("demand scopes preserve typed argument equality, partial failures, control flow and revisions",()=>{
  const p=compileNative("fn a(x:ints)->ints=ints_concat(x,ints(1)); fn b(y:ints)->ints=ints_concat(y,ints(1)); "+
    "fn flag(x:int)->bool=x>0; fn partial(x:int)->int requires x>=0=x+1; "+
    "fn other(y:int)->int requires y>=0=y+1; fn guard(x:int)->int=x<0?0:partial(x); "+
    "fn strict(x:int)->int=partial(x)+other(x);");
  const requests=[{function:"a",arguments:{x:[0,1,"90071992547409930001"]}},
    {function:"b",arguments:{y:["0",1n,90071992547409930001n]}},
    {function:"a",arguments:{x:[0,1,90071992547409930002n]}},
    {function:"flag",arguments:{x:0}},{function:"flag",arguments:{x:"0"}},
    {function:"guard",arguments:{x:-3}},{function:"partial",arguments:{x:0}},
    {function:"other",arguments:{y:0}}];
  const result=runNativeBatch(p,requests);
  assert.deepEqual(result.values,requests.map(r=>runNativeProgram(p,r.function,r.arguments)));
  assert.equal(result.execution.reused,2);assert.equal(result.execution.semanticReuses,1);
  assert.ok(Object.isFrozen(result.values[0]));
  const resources=createNativeResourcePool({maxBytes:128*1024});
  assert.throws(()=>runNativeBatch(p,[requests[0],{function:"strict",arguments:{x:-1}}],{resources}),
    error=>error.callee==="partial"&&error.argumentsMap.get("x")===-1n);
  assert.equal(resources.stats().clients,0);assert.equal(resources.stats().estimatedBytes,0);
  assert.throws(()=>runNativeBatch(p,[{function:"partial",arguments:{x:-1}}]),/precondition failed for partial/);
  const changed=compileNative("fn a(x:ints)->ints=ints_concat(x,ints(2)); fn b(y:ints)->ints=ints_concat(y,ints(1));");
  const next=runNativeBatch(changed,requests.slice(0,2));
  assert.deepEqual(next.values,[[0n,1n,90071992547409930001n,2n],[0n,1n,90071992547409930001n,1n]]);
  assert.equal(next.execution.semanticReuses,0);
});

test("eviction and competing resource clients change execution work but not native values",()=>{
  const p=compileNative("fn f(x:int)->int=x*x; fn other(y:int)->int=y*y;");
  const requests=[0,1,0,1,0,1].map((x,i)=>({function:i%2?"other":"f",arguments:i%2?{y:x}:{x}}));
  const resources=createNativeResourcePool({maxBytes:320});
  const reference=runNativeBatch(p,requests,{resources:false,maxMemoBytes:0});
  const result=runNativeBatch(p,requests,{resources});
  assert.deepEqual(result.values,reference.values);
  assert.ok(result.execution.evictions>0);assert.ok(result.execution.peakMemoBytes<=320);
  assert.equal(resources.stats().clients,0);assert.equal(resources.stats().estimatedBytes,0);
  const roomy=runNativeBatch(p,requests,{resources:false,maxMemoBytes:4096});
  assert.equal(roomy.execution.evaluated,2);assert.equal(roomy.execution.reused,4);
  const competing=createNativeResourcePool({maxBytes:512});
  const pinned=competing.register("existing-workspace",()=>{throw Error("Pinned workspace cannot be reclaimed");});
  pinned.begin();pinned.reserve(300);
  try{
    const constrained=runNativeBatch(p,requests,{resources:competing});
    assert.deepEqual(constrained.values,reference.values);
    assert.equal(constrained.execution.retainedEntries,0);
    assert.equal(competing.stats().clients,1);
    assert.equal(competing.stats().estimatedBytes,300);
    assert.equal(competing.stats().overBudgetBytes,0);
  }finally{pinned.end();pinned.close();}
});

test("the ordered multi-root MCP execution path exposes actual sharing and preserves the revision",async t=>{
  const p=compileNative("fn first(x:int)->int=x*x; fn other(y:int)->int=y*y; fn extra(x:int)->int=first(x)+5;");
  const s=await createNativeEditSession({program:p,solver:"native",proofSpace:false});
  try{
    const result=await s.run({expectedRevision:0,requests:[{function:"first",arguments:{x:7}},
      {function:"other",arguments:{y:7}},{function:"extra",arguments:{x:7}}]});
    assert.deepEqual(result.results,[{type:"int",value:"49"},{type:"int",value:"49"},{type:"int",value:"54"}]);
    assert.equal(result.execution.evaluated,2);assert.equal(result.execution.reused,2);
    assert.equal(result.execution.semanticReuses,1);
    assert.equal(result.revision,0);
    await assert.rejects(s.run({expectedRevision:0,function:"first",arguments:{x:1},requests:[{function:"first",arguments:{x:1}}]}),/Choose an ordered/);
    await assert.rejects(s.run({expectedRevision:1,requests:[{function:"first",arguments:{x:1}}]}),/revision/i);
  }finally{await s.close();}
  const root=mkdtempSync(path.join(tmpdir(),"gs-demand-mcp-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const file=path.join(root,"source.gs");writeFileSync(file,"fn a(x:int)->int=x+1; fn b(y:int)->int=1+y;");
  const client=new Client({name:"demand-test",version:"1"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[
    fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",file,
    "--evolution-store",path.join(root,"research")]}));
  try{
    const r=await client.callTool({name:"gs_native_run",arguments:{expectedRevision:0,
      requests:[{function:"a",arguments:{x:9}},{function:"b",arguments:{y:"9"}}]}});
    assert.notEqual(r.isError,true,JSON.stringify(r));
    assert.equal(r.structuredContent.execution.semanticReuses,1);
    assert.deepEqual(r.structuredContent.results,[{type:"int",value:"10"},{type:"int",value:"10"}]);
  }finally{await client.close();}
});

test("large common argument tuples occupy one resident key across distinct computations",()=>{
  const p=compileNative("fn size(xs:ints)->int=ints_len(xs); fn first(xs:ints)->int=ints_get(xs,0,0); "+
    "fn last(xs:ints)->int=ints_get(xs,ints_len(xs)-1,0); fn combined(xs:ints)->int=size(xs)+first(xs)+last(xs);");
  const values=Array.from({length:5000},(_,i)=>i),requests=["combined","size","first","last"].map(name=>({function:name,arguments:{xs:values}}));
  const result=runNativeBatch(p,requests,{resources:false,maxMemoBytes:128*1024});
  assert.deepEqual(result.values,[9999n,5000n,0n,4999n]);
  assert.equal(result.execution.retainedEntries,4);
  assert.equal(result.execution.retainedArgumentTuples,1);
  assert.ok(result.execution.tupleIdentityHits>=2);
  assert.ok(result.execution.retainedBytes-result.execution.argumentTupleBytes<1000);
  assert.ok(result.execution.retainedBytes<2*result.execution.argumentTupleBytes);
  const evicted=runNativeBatch(p,requests,{resources:false,maxMemoBytes:0});
  assert.deepEqual(evicted.values,result.values);
  assert.equal(evicted.execution.retainedArgumentTuples,0);
});

test("retained demand identities survive independent and equivalent code revisions, but follow changed transitive calls",()=>{
  const source=(step,fee,extra="fn unrelated(x:int)->int=x;")=>[
    "fn step(a:int,i:int)->int="+step+";",
    "fn expensive(x:int)->int=iterate(step,4000,x);",
    "fn fee(x:int)->int="+fee+";",
    "fn invoice(x:int)->int=expensive(x)+fee(x);",
    "fn alias(x:int)->int=expensive(x);",
    extra
  ].join("\n");
  const p=compileNative(source("a<10000?a*2+1:a-10000","x+3")),
    unrelated=compileNative(source("a<10000?a*2+1:a-10000","x+3","fn unrelated(x:int)->int=x+99;")),
    equivalent=compileNative(source("a<10000?1+2*a:a-10000","3+x")),
    changed=compileNative(source("a<10000?1+2*a:a-10000","x+7")),
    recurrence=compileNative(source("a<10000?3+2*a:a-10000","x+7"));
  const demand=createNativeRevisionDemand({resources:false,maxMemoBytes:128*1024});
  const requests=["invoice","alias","fee"].map(functionName=>({function:functionName,arguments:{x:13}}));
  const run=(program,expectedEvaluated,expectedReused)=>{
    const result=demand.run(program,requests);
    assert.deepEqual(result.values,requests.map(r=>runNativeProgram(program,r.function,r.arguments)));
    assert.equal(result.execution.evaluated,expectedEvaluated,JSON.stringify(result.execution));
    assert.equal(result.execution.crossProgramReuses,expectedReused,JSON.stringify(result.execution));
    return result;
  };
  try{
    const first=run(p,3,0);
    assert.equal(first.execution.history.programChanges,0);
    const other=run(unrelated,0,3);assert.equal(other.execution.programChanges,1);
    run(equivalent,0,3);
    const updated=run(changed,2,1);
    assert.equal(updated.execution.reused,3); // unchanged expensive, its alias, and the newly computed fee
    run(recurrence,2,1);
    const restored=run(p,0,3);
    assert.equal(restored.execution.history.programChanges,5);
    assert.equal(restored.execution.history.evaluated,7);
    const renamed=compileNative("fn transition(b:int,j:int)->int=b<10000?2*b+1:b-10000; "+
      "fn charge(y:int)->int=iterate(transition,4000,y); fn f(y:int)->int=3+y; "+
      "fn bill(y:int)->int=charge(y)+f(y);");
    const result=demand.run(renamed,[{function:"bill",arguments:{y:"13"}},{function:"charge",arguments:{y:13}},
      {function:"f",arguments:{y:13n}}]);
    assert.deepEqual(result.values,first.values);
    assert.equal(result.execution.evaluated,0);
    assert.equal(result.execution.crossProgramReuses,3);
    assert.equal(result.execution.semanticReuses,3);
    const repeat=demand.run(renamed,[{function:"bill",arguments:{y:13}}]);
    assert.equal(repeat.execution.crossRequestReuses,1);
    assert.equal(repeat.execution.crossProgramReuses,0);
  }finally{demand.close();}
  assert.throws(()=>demand.run(p,requests),/closed/);
});

test("retained computation never crosses incompatible types, changed preconditions or partial callee behavior",()=>{
  const demand=createNativeRevisionDemand({resources:false,maxMemoBytes:64*1024});
  const p=compileNative("fn part(x:int)->int requires x>=0=x+2; fn f(x:int)->int=part(x)+1;"),
    unrelated=compileNative("fn part(z:int)->int requires z>=0=z+2; fn f(x:int)->int=part(x)+1; fn extra(x:int)->int=x;"),
    changed=compileNative("fn part(x:int)->int requires x>0=x+2; fn f(x:int)->int=part(x)+1;"),
    total=compileNative("fn part(x:int)->int=x+2; fn f(x:int)->int=part(x)+1;"),
    text=compileNative('fn f(x:text)->text=text_concat(x,"!");');
  const req=[{function:"f",arguments:{x:0}}];
  try{
    assert.deepEqual(demand.run(p,req).values,[3n]);
    assert.equal(demand.run(unrelated,req).execution.crossProgramReuses,1);
    assert.throws(()=>demand.run(changed,req),e=>e.callee==="part"&&e.argumentsMap.get("x")===0n);
    assert.throws(()=>demand.run(changed,req),e=>e.callee==="part");
    const recovered=demand.run(total,req);assert.deepEqual(recovered.values,[3n]);
    assert.ok(recovered.execution.evaluated>0);
    assert.deepEqual(demand.run(text,[{function:"f",arguments:{x:"0"}}]).values,["0!"]);
    assert.throws(()=>demand.run(text,req),/invalid text/);
    assert.equal(demand.run(p,req).execution.crossProgramReuses,1);
    assert.throws(()=>demand.run({...p,semanticHash:"0".repeat(64)},req),/fingerprint/);
  }finally{demand.close();}
});

test("retained demand is bounded, can be evicted by other resource clients and releases without a historical code store",()=>{
  const pool=createNativeResourcePool({maxBytes:2048});
  const demand=createNativeRevisionDemand({resources:pool,maxMemoBytes:1024});
  const p=compileNative("fn a(x:int)->int=x*x+1; fn b(x:int)->int=a(x)+3;");
  try{
    for(let i=0;i<24;i++){
      const current=compileNative("fn a(x:int)->int=x*x+1; fn b(x:int)->int=a(x)+"+(i+3)+";");
      const request={function:"b",arguments:{x:17}};
      const result=demand.run(current,[request]);
      assert.deepEqual(result.values,[runNativeProgram(current,request.function,request.arguments)]);
      assert.ok(result.execution.retainedBytes<=1024);
      assert.ok(pool.stats().estimatedBytes<=1024);
    }
    const first=demand.run(p,[{function:"b",arguments:{x:17}}]);
    assert.deepEqual(first.values,[293n]);
    assert.ok(first.execution.history.programChanges>=24);
    pool.withBudget(0,()=>assert.equal(pool.stats().estimatedBytes,0));
    const cold=demand.run(p,[{function:"b",arguments:{x:17}}]);
    assert.equal(cold.execution.evaluated,2);
    assert.deepEqual(cold.values,first.values);
  }finally{demand.close();}
  assert.equal(pool.stats().clients,0);assert.equal(pool.stats().estimatedBytes,0);
});

test("retained invocations follow accepted edit-session revisions without bypassing previews or stale revision checks",async()=>{
  const pool=createNativeResourcePool({maxBytes:16*1024*1024}),session=await createNativeEditSession({
    source:"fn step(a:int,i:int)->int=a<100000?a*2+1:a-100000; fn base(x:int)->int=iterate(step,500,x); "+
      "fn fee(x:int)->int=x+3; fn invoice(x:int)->int=base(x)+fee(x);",
    solver:"native",resources:pool,proofSpace:false});
  const req=[{function:"invoice",arguments:{x:7}},{function:"base",arguments:{x:7}}];
  try{
    const first=await session.run({expectedRevision:0,requests:req,reuseResults:true,maxMemoBytes:64*1024});
    assert.equal(first.execution.evaluated,3);
    const preview=await session.preview({expectedRevision:0,source:"fee=x+9;",intendedChanges:["fee","invoice"]});
    const still=await session.run({expectedRevision:0,requests:req,reuseResults:true});
    assert.deepEqual(still.results,first.results);
    assert.equal(still.execution.evaluated,0);
    assert.equal(still.execution.crossRequestReuses,2);
    const accepted=await session.accept({expectedRevision:0,id:preview.id});
    assert.equal(accepted.revision,1);
    await assert.rejects(session.run({expectedRevision:0,requests:req,reuseResults:true}),/stale/i);
    const changed=await session.run({expectedRevision:1,requests:req,reuseResults:true});
    assert.equal(changed.results[1].value,first.results[1].value);
    assert.equal(BigInt(changed.results[0].value),BigInt(first.results[0].value)+6n);
    assert.equal(changed.execution.evaluated,2);
    assert.equal(changed.execution.crossProgramReuses,1);
    const one=await session.run({expectedRevision:1,...req[1],reuseResults:true});
    assert.equal(one.value,changed.results[1].value);
    assert.equal(one.execution.evaluated,0);
    await session.run({expectedRevision:1,...req[1],reuseResults:false});
    assert.equal(pool.stats().kinds["native-demand-results"],undefined);
    const cold=await session.run({expectedRevision:1,requests:req,reuseResults:true,maxMemoBytes:64*1024});
    assert.equal(cold.execution.evaluated,3);
    assert.equal(cold.execution.history.scopeRequests,1);
  }finally{await session.close();}
  assert.equal(pool.stats().kinds["native-demand-results"],undefined);
});

test("the existing native MCP transport retains exact code results across accepted edits",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-code-retained-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const source=path.join(dir,"program.gs");
  writeFileSync(source,"fn a(x:int)->int=x*x; fn b(x:int)->int=a(x)+3;");
  const client=new Client({name:"revision-reuse-test",version:"1"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[
    fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",source,
    "--evolution-store",path.join(dir,"research")]}));
  const call=async(name,args)=>{
    const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    const args={expectedRevision:0,function:"b",arguments:{x:7},reuseResults:true,maxMemoBytes:4096};
    const initial=await call("gs_native_run",args);assert.equal(initial.value,"52");
    const preview=await call("gs_native_preview",{expectedRevision:0,source:"b=a(x)+9;",intendedChanges:["b"]});
    const accepted=await call("gs_native_accept",{expectedRevision:0,id:preview.id});
    assert.equal(accepted.revision,1);
    const next=await call("gs_native_run",{...args,expectedRevision:1});
    assert.equal(next.value,"58");assert.equal(next.execution.evaluated,1);assert.equal(next.execution.crossProgramReuses,1);
  }finally{await client.close();}
});

test("independent sessions share accepted revisions through refresh but retain only their own execution results",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-revision-refresh-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"program.sqlite"),initial=compileNative("fn a(x:int)->int=x*x+1; fn b(x:int)->int=a(x)+3;");
  const store=openNativeStore(file);
  try{store.initialize(initial);}finally{store.close();}
  const a=await createNativeEditSession({store:openNativeStore(file),proofSpace:false,solver:"native"});
  let b;
  const req={expectedRevision:0,function:"b",arguments:{x:7},reuseResults:true,maxMemoBytes:8192};
  try{
    b=await createNativeEditSession({store:openNativeStore(file),proofSpace:false,solver:"native"});
    const first=await a.run(req);assert.equal(first.value,"53");assert.equal(first.execution.evaluated,2);
    const independent=await b.run(req);assert.equal(independent.execution.evaluated,2);
    const preview=await b.preview({expectedRevision:0,source:"b=a(x)+5;",intendedChanges:["b"]});
    const accepted=await b.accept({expectedRevision:0,id:preview.id});assert.equal(accepted.revision,1);
    const writer=await b.run({...req,expectedRevision:1});assert.equal(writer.value,"55");assert.equal(writer.execution.crossProgramReuses,1);
    const old=await a.run(req);assert.equal(old.value,"53");assert.equal(old.execution.evaluated,0);
    assert.equal((await a.refresh()).revision,1);
    await assert.rejects(a.run(req),/stale/i);
    const latest=await a.run({...req,expectedRevision:1});
    assert.equal(latest.value,"55");assert.equal(latest.execution.evaluated,1);
    assert.equal(latest.execution.crossProgramReuses,1);
    assert.equal(latest.execution.history.evaluated,3);
    const reopened=await createNativeEditSession({store:openNativeStore(file),proofSpace:false,solver:"native"});
    try{
      const fresh=await reopened.run({...req,expectedRevision:1});
      assert.equal(fresh.value,"55");assert.equal(fresh.execution.evaluated,2);assert.equal(fresh.execution.crossProgramReuses,0);
    }finally{await reopened.close();}
  }finally{await b?.close();await a.close();}
});

test("exact scalar decision identities compose across real compiler module calls",async()=>{
  const {readRegisteredNativeSource}=await import("../src/selfhost/modules.mjs");
  const file=fileURLToPath(new URL("../src/selfhost/type-graph.gs",import.meta.url));
  const source=readRegisteredNativeSource(file);
  const rewrite=source.replace("= a == 1 && b == 1 ? 1 : 0;","= a == 1 ? (b == 1 ? 1 : 0) : 0;");
  assert.notEqual(rewrite,source);
  const a=compileNative(source),b=compileNative(rewrite),v=await createNativeVerifier({solver:"native"});
  try{
    const index=nativeComputationIndex(a),next=nativeComputationIndex(b);
    for(const name of ["type_arithmetic","tg_numeric"]){
      assert.ok(index.get(name)?.key);
      assert.equal(index.bucket(name),next.bucket(name));
      assert.equal(index.get(name).key,next.get(name).key);
    }
    const report=await v.compareBehavior(a,b);
    assert.equal(report.status,"preserved",JSON.stringify(report.functions));
    assert.equal(report.checked,0);
    assert.ok(report.computationEquivalent>=2);
    const selector={kind:"behavior",function:"tg_numeric"};
    const {certificate}=await v.relationCertificate(a,b,selector);
    assert.equal(certificate.method,"computation-identity");
    assert.equal(verifyNativeRelationCertificate(a,b,selector,certificate).status,"verified");
    const changed=compileNative(rewrite.replace("= a == 1 ? (b == 1 ? 1 : 0) : 0;","= a == 1 ? (b == 1 ? 1 : 2) : 0;"));
    assert.equal(verifyNativeRelationCertificate(a,changed,selector,certificate).status,"rejected");
    assert.notEqual(key(b,"tg_numeric"),key(changed,"tg_numeric"));
  }finally{await v.close();}
});

test("decision quotient handles reordered guards, complements and exact terminals without hiding partiality",async()=>{
  const original="fn leaf(a:int,b:int)->int=(a==1 && b<2)?a*a+b:0; fn caller(x:int,y:int)->int=leaf(x,y)+3;";
  const equivalent="fn leaf(a:int,b:int)->int=b>=2?0:(a!=1?0:b+a*a); fn caller(x:int,y:int)->int=leaf(x,y)+3;";
  const a=compileNative(original),b=compileNative(equivalent),v=await createNativeVerifier({solver:"native"});
  try{
    assert.equal(key(a,"leaf"),key(b,"leaf"));
    assert.equal(key(a,"caller"),key(b,"caller"));
    assert.equal((await v.compareBehavior(a,b)).status,"preserved");
    for(const x of [-2n,0n,1n,2n])for(const y of [-1n,1n,2n,3n])
      assert.equal(runNativeProgram(a,"caller",{x,y}),runNativeProgram(b,"caller",{x,y}));
    const partial=compileNative(equivalent.replace("int=b>=2","int requires a>=0 =b>=2"));
    assert.equal(key(partial,"caller"),undefined);
    assert.notEqual((await v.compareBehavior(a,partial)).status,"preserved");
    assert.equal(runNativeProgram(a,"caller",{x:-1n,y:0n}),3n);
    assert.throws(()=>runNativeProgram(partial,"caller",{x:-1n,y:0n}),/precondition/i);
    const terminal=compileNative("fn f(x:int,p:bool)->int=p?x+1:1+x; fn g(x:int,p:bool)->int=x+1;");
    assert.equal(key(terminal,"f"),key(terminal,"g"));
    assert.equal(nativeComputationIndex(terminal).bucket("f"),nativeComputationIndex(terminal).bucket("g"));
    const calls=compileNative("fn f(x:int)->int=x+1; fn g(x:int,p:bool)->int=p?f(x):f(x); fn h(x:int,p:bool)->int=f(x);");
    assert.notEqual(key(calls,"g"),key(calls,"h"));
  }finally{await v.close();}
});

test("two independent agents publish real multi-module compiler rewrites in one semantic revision",async t=>{
  const {readRegisteredNativeSource}=await import("../src/selfhost/modules.mjs");
  const {nativeGraphSchema}=await import("../src/native-program-codec.mjs");
  const {nativeNode}=await import("../src/native-edit-session.mjs");
  const baseline=compileNative(readRegisteredNativeSource(fileURLToPath(new URL("../src/selfhost/type-graph.gs",import.meta.url))),{schema:nativeGraphSchema});
  const dir=mkdtempSync(path.join(tmpdir(),"gs-compiler-decision-compose-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const storePath=path.join(dir,"store"),proofCacheDir=path.join(dir,"proof"),store=openNativeStore(storePath);
  const {readRegisteredNativeModules:readModules}=await import("../src/selfhost/modules.mjs");
  const {compileNativeModules}=await import("../src/native-source.mjs");
  const moduleFile=fileURLToPath(new URL("../src/selfhost/type-graph.gs",import.meta.url));
  const imported=compileNativeModules(readModules(moduleFile),{schema:nativeGraphSchema});
  assert.equal(imported.program.semanticHash,baseline.semanticHash);
  try{store.initialize(baseline,{moduleLayout:imported.moduleLayout});}finally{store.close();}
  const open=()=>createNativeEditSession({store:openNativeStore(storePath),proofCacheDir,solver:"native"});
  const authors=await Promise.all([open(),open()]);
  let ids;
  try{
    const candidates=[
      ["type_arithmetic","fn type_arithmetic(a:int,b:int)->int=a==1?(b==1?1:0):0;"],
      ["tg_address","fn tg_address(id:int)->int=6+2*id;"]
    ];
    const proposals=await Promise.all(candidates.map(([name,source],i)=>{
      const target={function:name,section:"body",path:[]},
        next=compileNative(source,{schema:nativeGraphSchema});
      const operation={kind:"replace-expression",target,expectedNode:nativeNode(baseline,target).nodeHash,expression:nativeNode(next,target).node};
      return authors[i].preview({expectedRevision:0,operations:[operation],goals:[name+" = before.result"],intendedChanges:[],limit:0});
    }));
    for(const proposal of proposals){
      assert.equal(proposal.taskGoals.status,"proven");
      assert.equal(proposal.behaviorImpact.status,"preserved");
    }
    ids=proposals.map(p=>p.handoffId);
    assert.equal(new Set(ids).size,2);
  }finally{await Promise.all(authors.map(a=>a.close()));}
  const integrator=await open();
  try{
    const result=await integrator.compose({handoffIds:ids,limit:0});
    assert.equal(result.status,"composed");
    assert.equal(result.revision,1);
    assert.equal(result.proofStatus,"proven");
    assert.equal(result.behaviorImpact.status,"preserved");
    assert.equal((await integrator.memory({state:"integrated",limit:0})).total,2);
    const projected=await integrator.export({expectedRevision:1,format:"source"});
    assert.equal(compileNative(projected.source,{schema:nativeGraphSchema}).semanticHash,result.semanticHash);
    // Project the accepted revision back into the actual two compiler
    // source files, without writing either file or changing the store.
    const module=fileURLToPath(new URL("../src/selfhost/type-graph.gs",import.meta.url));
    const {readRegisteredNativeModules}=await import("../src/selfhost/modules.mjs");
    const original=readRegisteredNativeModules(module),cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
    const command=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,...args],{encoding:"utf8",maxBuffer:16*1024*1024}));
    const view=command("native-store-export",storePath,"--modules",module);
    assert.equal(view.revision,1);assert.equal(view.baseRevision,0);
    assert.equal(view.semanticHash,result.semanticHash);assert.equal(view.mode,"minimal");
    assert.deepEqual(view.modules.map(m=>m.path),original.map(m=>m.path));
    assert.deepEqual(view.modules.map(m=>m.changed),[true,true]);
    assert.deepEqual(view.modules[1].dependencies,["selfhost/types.gs"]);
    assert.ok(view.modules[0].declarations.includes("type_arithmetic"));
    assert.ok(view.modules[1].declarations.includes("tg_address"));
    const combined=view.modules.map(m=>m.source).join("\n");
    assert.equal(compileNative(combined,{schema:nativeGraphSchema}).semanticHash,result.semanticHash);
    // All comments and bytes outside the two changed declarations are
    // identical; the entire original layout remains intact on disk.
    const {compileNativeWithSourceLayout}=await import("../src/native-language.mjs");
    const surroundings=(modules,name)=>{
      const layout=compileNativeWithSourceLayout(modules.map(m=>m.source).join("\n"),{schema:nativeGraphSchema});
      const d=layout.declarations.find(row=>row.name===name);
      const text=modules.map(m=>m.source).join("\n");
      return text.slice(0,d.sourceStart)+"<edited>"+text.slice(d.sourceEnd);
    };
    for(const [i,name] of ["type_arithmetic","tg_address"].entries()){
      const other=i===0?1:0,isolated=original.map((m,j)=>j===other?view.modules[j]:m);
      assert.equal(surroundings(view.modules,name),surroundings(isolated,name));
    }
    assert.deepEqual(readRegisteredNativeModules(module),original);
    const historical=command("native-store-export",storePath,"--modules",module,"0");
    assert.equal(historical.semanticHash,baseline.semanticHash);
    assert.deepEqual(historical.modules.map(m=>m.source),original.map(m=>m.source));
    const direct=await integrator.export({expectedRevision:1,format:"modules",registeredModule:"selfhost/type-graph.gs"});
    assert.deepEqual(direct.modules,view.modules);
    assert.equal(direct.semanticHash,view.semanticHash);
    const explicit=await integrator.export({expectedRevision:1,format:"modules",moduleSources:original,moduleBaseRevision:0});
    assert.deepEqual(explicit.modules,view.modules);
    const client=new Client({name:"module-projection-test",version:"1"});
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-store",storePath]}));
    try{
      const exported=await client.callTool({name:"gs_native_export",arguments:{expectedRevision:1,format:"modules",registeredModule:"selfhost/type-graph.gs"}});
      assert.notEqual(exported.isError,true,JSON.stringify(exported));
      assert.deepEqual(exported.structuredContent.modules,view.modules);
      assert.equal(exported.structuredContent.semanticHash,result.semanticHash);
      const canonical=await client.callTool({name:"gs_native_export",arguments:{expectedRevision:1,format:"modules"}});
      assert.notEqual(canonical.isError,true,JSON.stringify(canonical));
      const stored=canonical.structuredContent;
      assert.equal(stored.mode,"canonical-layout");
      assert.equal(stored.semanticHash,result.semanticHash);
      assert.deepEqual(stored.modules.map(m=>m.declarations),view.modules.map(m=>m.declarations));
      assert.equal(compileNative(stored.modules.map(m=>m.source).join("\n"),{schema:nativeGraphSchema}).semanticHash,result.semanticHash);
      const fromCLI=command("native-store-export",storePath,"--modules");
      assert.deepEqual(fromCLI.modules,stored.modules);
      // The existing bootstrap emitter consumes the accepted graph.
      const {bootstrapTargets,emitBootstrapTarget}=await import("../src/selfhost/bootstrap-targets.mjs");
      const target=bootstrapTargets.find(t=>t.source==="selfhost/type-graph.gs");
      const accepted=compileNative(stored.modules.map(m=>m.source).join("\n"));
      const generated=emitBootstrapTarget(accepted,target);
      const originalGenerated=emitBootstrapTarget(compileNative(original.map(m=>m.source).join("\n")),target);
      assert.notEqual(generated,originalGenerated);
      const executable=await import("data:text/javascript;base64,"+Buffer.from(generated).toString("base64"));
      assert.equal(executable.semanticHash,accepted.semanticHash);
      for(const a of [0n,1n,2n])for(const b of [0n,1n,2n])
        assert.equal(executable.nativeFunctions.type_arithmetic(a,b),runNativeProgram(accepted,"type_arithmetic",{a,b}));
      const bootstrap=fileURLToPath(new URL("../scripts/legacy-archive/bootstrap-native.mjs",import.meta.url));
      const outputDir=path.join(dir,"bootstrap-output"),output="../scripts/legacy-archive/generated/native-type-graph.mjs";
      const selectors=["--store",storePath,"--revision","1","--target",output,"--output-dir",outputDir];
      const log=execFileSync(process.execPath,[bootstrap,"--build",...selectors],{encoding:"utf8"});
      assert.match(log,/pinned native revision 1/);
      assert.equal(readFileSync(path.join(outputDir,output),"utf8"),generated);
      assert.match(execFileSync(process.execPath,[bootstrap,"--check",...selectors],{encoding:"utf8"}),/unchanged/);


    }finally{await client.close();}


  }finally{await integrator.close();}
  const reopened=await open();
  try{
    assert.equal((await reopened.status({limit:0})).revision,1);
    for(const handoffId of ids)assert.equal((await reopened.integrate({handoffId})).status,"already-integrated");
  }finally{await reopened.close();}
});

test("historical computation certificates are replayed under their original exact quotient",async()=>{
  const a=compileNative("fn f(x:int)->int=x==1?(x+1)*(x+1):0; fn g(x:int)->int=f(x)+3;");
  const b=compileNative("fn f(x:int)->int=x==1?x*x+2*x+1:0; fn g(x:int)->int=f(x)+3;");
  const selector={kind:"behavior",function:"g"},v=await createNativeVerifier({solver:"native"});
  try{
    const {certificate}=await v.relationCertificate(a,b,selector);
    const old=nativeComputationIndex(a,{legacyDecisionIdentity:true}).get("g").key;
    assert.equal(old,nativeComputationIndex(b,{legacyDecisionIdentity:true}).get("g").key);
    assert.notEqual(certificate.computationHash,old);
    assert.equal(verifyNativeRelationCertificate(a,b,selector,{...certificate,computationHash:old}).status,"verified");
    assert.equal(verifyNativeRelationCertificate(a,b,selector,{...certificate,computationHash:"0".repeat(64)}).status,"rejected");
  }finally{await v.close();}
});
