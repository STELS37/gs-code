import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {compileNative,runNativeProgram,validateNativeProgram} from "../src/native-language.mjs";
import {compileNativeModule,describeNativeOptimization} from "../src/native-codegen.mjs";
import {nativeComputationIndex,nativeImplementationPlan,runNativeBatch} from "../src/native-computation.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "../scripts/stdio-fixture.mjs";
import {createNativeVerifier,verifyNativeRelationCertificate} from "../src/native-proof.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {nativeFunctions as costs} from "../src/generated/native-optimization.mjs";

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
