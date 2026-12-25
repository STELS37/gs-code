import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,runNativeProgram,nativeArguments} from "../src/native-language.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {encodeNativeValue} from "../src/native-values.mjs";
import {nativeExpressionObjectHash} from "../src/native-expression-graph.mjs";
import {createNativeVerifier,normalizeNativeTotalObservation} from "../src/native-proof.mjs";
import {nativeSequenceUpdate} from "../src/native-semantics.mjs";

const types=[
  {sequence:"ints",element:"int",prefix:"ints",values:[-7n,0n,11n],a:19n,b:-41n,d:99n},
  {sequence:"seq(bool)",element:"bool",prefix:"seq",values:[false,true,false],a:true,b:false,d:true},
  {sequence:"seq(text)",element:"text",prefix:"seq",values:["a","","xyz"],a:"temporary",b:"final",d:"fallback"},
  {sequence:"seq(record(n:int,tags:seq(text)))",element:"record(n:int,tags:seq(text))",prefix:"seq",
    values:[{n:-7n,tags:[]},{n:0n,tags:["a"]},{n:11n,tags:["b","c"]}],
    a:{n:19n,tags:["temporary"]},b:{n:-41n,tags:["final"]},d:{n:99n,tags:["fallback"]}}
];
function programs(t){
  const p=t.prefix,head=`s:${t.sequence},i:int,a:${t.element},b:${t.element},j:int,d:${t.element}`;
  const get=(s,i)=>`${p}_get(${s},${i},d)`,set=(s,i,v)=>`${p}_set(${s},${i},${v})`;
  return [
    ["write_back",`fn f(${head})->${t.sequence} ensures result==s = ${set("s","i",get("s","i"))};`,args=>args.s],
    ["overwrite",`fn f(${head})->${t.sequence} ensures result==${set("s","i","b")} = ${set(set("s","i","a"),"i","b")};`,args=>setOracle(args.s,args.i,args.b)],
    ["undo",`fn f(${head})->${t.sequence} ensures result==s = ${set(set("s","i","a"),"i",get("s","i"))};`,args=>args.s],
    ["pointwise_undo",`fn f(${head})->${t.element} ensures result==${get("s","j")} = ${get(set(set("s","i","a"),"i",get("s","i")),"j")};`,args=>getOracle(args.s,args.j,args.d)],
    ["nested_undo",`fn f(${head})->${t.sequence} ensures result==s = ${set(set(set("s","i","a"),"i","b"),"i",get("s","i"))};`,args=>args.s]
  ];
}
function setOracle(s,i,value){const result=s.slice();if(i>=0n&&i<BigInt(s.length))result[Number(i)]=value;return result;}
function getOracle(s,i,fallback){return i>=0n&&i<BigInt(s.length)?s[Number(i)]:fallback;}
const wire=value=>typeof value==="bigint"?String(value):Array.isArray(value)?value.map(wire):
  value&&typeof value==="object"?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,wire(v)])):value;
const run=(p,args)=>encodeNativeValue(runNativeProgram(p,"f",args));

test("unbounded immutable write laws prove for integers, Booleans, text and recursive records",async()=>{
  const verifier=await createNativeVerifier({solver:"native",knowledge:false});
  try{
    for(const type of types)for(const [name,source] of programs(type)){
      const report=await verifier.checkProgram(compileNative(source));
      assert.equal(report.status,"proven",type.sequence+" "+name+": "+JSON.stringify(report));
      assert.equal(report.externalChecked,0);assert.equal(report.functions[0].proofMethod,"structural-construction");
    }
  }finally{await verifier.close();}
});

test("independent interpreter/oracle agreement includes empty, negative and arbitrary-large coordinates",()=>{
  const edges=[-(10n**60n),-3n,-1n,0n,1n,2n,3n,4n,10n**60n];let samples=0;
  for(const type of types)for(const [name,source,oracle] of programs(type)){
    const p=compileNative(source);
    for(const s of [[],type.values.slice(0,1),type.values])for(const i of edges)for(const j of edges){
      const args={s,i,j,a:type.a,b:type.b,d:type.d},before=structuredClone(args);
      assert.deepEqual(run(p,args),wire(oracle(args)),name+" at "+i+","+j);
      assert.deepEqual(args,before,"semantic observation did not mutate the source value");samples++;
    }
  }
  assert.equal(samples,4860);
});

test("generated standalone JavaScript agrees with the admitted interpreter for every sequence element family",async()=>{
  const edges=[-1n,0n,1n,3n,10n**60n];
  for(const type of types)for(const [name,source,oracle] of programs(type)){
    const p=compileNative(source),fn=p.functions[0],generated=compileNativeModule(p).source;
    const compiled=(await import("data:text/javascript,"+encodeURIComponent(generated))).nativeFunctions.f;
    for(const s of [[],type.values])for(const i of edges)for(const j of edges){
      const args={s,i,j,a:type.a,b:type.b,d:type.d},env=nativeArguments(fn,args);
      const result=encodeNativeValue(compiled(...fn.parameters.map(p=>env.get(p.name))));
      assert.deepEqual(result,wire(oracle(args)),name+" emitted backend");
      assert.deepEqual(result,run(p,args),name+" interpreter backend");
    }
  }
});

test("exact typed equality goals can reuse write laws without trusting candidate postconditions",async()=>{
  const before=compileNative("fn f(s:ints,i:int,v:int,j:int)->int = ints_get(ints_set(ints_set(s,i,v),i,ints_get(s,i,0)),j,0);"),
    after=compileNative("fn f(s:ints,i:int,v:int,j:int)->int = ints_get(s,j,0);"),
    wrong=compileNative("fn f(s:ints,i:int,v:int,j:int)->int ensures result==ints_get(s,j,0) = ints_get(s,j,0)+1;"),
    goal={function:"f",ensures:[{op:"eq",args:[{op:"var",name:"after.result"},{op:"var",name:"before.result"}]}]},
    verifier=await createNativeVerifier({solver:"native",knowledge:false});
  try{
    const result=await verifier.verifyGoals(before,after,[goal]);assert.equal(result.status,"proven");
    assert.equal(result.goals[0].method,"collection-equational-construction");
    assert.notEqual((await verifier.verifyGoals(before,wrong,[goal])).status,"proven");
    const partial=compileNative("fn bad(x:int)->int requires x>0=x; fn f(s:ints,i:int,v:int,j:int)->int = ints_get(s,j,0)+bad(v)-bad(v);");
    assert.notEqual((await verifier.verifyGoals(after,partial,[goal])).status,"proven");
  }finally{await verifier.close();}
});

test("automatic behavior comparison reuses exact collection equality without adding portable authority",async()=>{
  const verifier=await createNativeVerifier({solver:"native",knowledge:false});
  try{
    for(const type of types)for(const [name,source] of programs(type)){
      const [signature,rest]=source.split(" ensures result=="),[expected,body]=rest.split(" = "),
        before=compileNative(signature+" = "+body),after=compileNative(signature+" = "+expected+";");
      const result=await verifier.compareBehavior(before,after);
      assert.equal(result.status,"preserved",type.sequence+" "+name+": "+JSON.stringify(result));
      assert.equal(result.externalChecked,0);
      const certificate=await verifier.relationCertificate(before,after,{kind:"behavior",function:"f"});
      assert.notEqual(certificate.status,"available","These structural proofs do not manufacture a linear certificate");
    }
    const before=compileNative("fn f(s:ints,i:int,v:int)->ints = s;"),cases=[
      "fn f(s:ints,i:int,v:int)->ints requires v>0 = s;",
      "fn f(s:ints,i:int,v:int)->ints ensures result==s = ints_set(s,i,v);",
      "fn bad(x:int)->int requires x>0=x; fn f(s:ints,i:int,v:int)->ints = ints_set(ints_set(s,i,bad(v)),i,ints_get(s,i,0));",
      "fn f(s:ints,i:int,v:int)->ints = ints_set(ints_set(s,i,v),i+1,ints_get(s,i,0));"
    ];
    for(const source of cases)assert.notEqual((await verifier.compareBehavior(before,compileNative(source))).status,"preserved",source);
  }finally{await verifier.close();}
});

test("different coordinates, stale base snapshots and changed restored values are not identities",async()=>{
  const verifier=await createNativeVerifier({solver:"native",knowledge:false});
  const cases=[
    ["fn f(s:ints,i:int,a:int,j:int)->ints ensures result==s = ints_set(ints_set(s,i,a),j,ints_get(s,i,0));",{s:[1n,2n],i:0n,a:9n,j:1n}],
    ["fn f(s:ints,t:ints,i:int,a:int)->ints ensures result==s = ints_set(ints_set(s,i,a),i,ints_get(t,i,0));",{s:[1n],t:[2n],i:0n,a:9n}],
    ["fn f(s:ints,i:int,a:int)->ints ensures result==s = ints_set(ints_set(s,i,a),i,ints_get(s,i,0)+1);",{s:[1n],i:0n,a:9n}],
    ["fn f(s:ints,i:int,a:int)->ints ensures result==s = ints_set(ints_set(s,i,a),i,ints_get(ints_set(s,i,a),i,0));",{s:[1n],i:0n,a:9n}]
  ];
  try{for(const [source,args] of cases){
    const p=compileNative(source);assert.notEqual((await verifier.checkProgram(p)).status,"proven",source);
    assert.notDeepEqual(run(p,args),wire(args.s),"Concrete counterexample establishes why the mismatch matters");
  }}finally{await verifier.close();}
});

test("erased write and fallback computations cannot erase a partial call obligation",async()=>{
  const verifier=await createNativeVerifier({solver:"native",knowledge:false});
  const bodies=[
    "ints_set(ints_set(s,i,bad(x)),i,ints_get(s,i,0))",
    "ints_set(s,i,ints_get(s,i,bad(x)))",
    "ints_set(ints_set(s,bad(x),a),bad(x),ints_get(s,bad(x),0))",
    "ints_set(ints_set(s,i,bad(x)),i,a)"
  ];
  try{for(const body of bodies){
    const source="fn bad(x:int)->int requires x>0 = x; fn f(s:ints,i:int,a:int,x:int)->ints ensures result==s = "+body+";",
      p=compileNative(source),report=await verifier.checkProgram(p),fn=p.functions.find(f=>f.name==="f");
    assert.notEqual(report.functions.find(f=>f.name==="f").status,"proven",body);
    assert.throws(()=>runNativeProgram(p,"f",{s:[1n],i:0n,a:1n,x:0n}),/precondition/i);
    const normalized=normalizeNativeTotalObservation(fn.body);
    assert.equal(normalized,fn.body,"public total observer refuses the partial call closure");
  }}finally{await verifier.close();}
});

test("same-coordinate update normal forms use structural identity, without modifying the source graph",()=>{
  const p=compileNative("fn f(s:ints,i:int,a:int,b:int)->ints = ints_set(ints_set(s,i,a),i,b);"),root=p.functions[0].body,
    original=nativeExpressionObjectHash(root),derived=nativeSequenceUpdate(root,nativeExpressionObjectHash);
  assert.ok(derived);assert.equal(derived.args[0].op,"var");assert.equal(derived.args[0].name,"s");
  assert.equal(nativeExpressionObjectHash(root),original);
  const noMatch=compileNative("fn f(s:ints,i:int,j:int,a:int,b:int)->ints = ints_set(ints_set(s,i,a),j,b);").functions[0].body;
  assert.equal(nativeSequenceUpdate(noMatch,nativeExpressionObjectHash),undefined);
  const literal={op:"literal",type:"int",value:"1"};assert.equal(nativeSequenceUpdate(literal,nativeExpressionObjectHash),undefined);
});

test("bounded normalization collapses an overwrite DAG and fails closed when its budget is exhausted",()=>{
  const p=compileNative("fn f(s:ints,i:int,a:int,b:int)->ints = ints_set(ints_set(s,i,a),i,b);"),body=p.functions[0].body;
  let chain=body;for(let i=0;i<96;i++)chain={...body,args:[chain,body.args[1],body.args[2]]};
  const original=nativeExpressionObjectHash(chain),normal=normalizeNativeTotalObservation(chain,{maxWork:10000});
  assert.equal(normal.op,"ints_set");assert.equal(normal.args[0].op,"var");
  assert.equal(nativeExpressionObjectHash(chain),original);
  const exhausted=normalizeNativeTotalObservation(chain,{maxWork:0});assert.equal(exhausted,chain);
});
