import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative,compileNativeDelta,validateNativeProgram,runNativeProgram,nativeValidationStats} from "../src/native-language.mjs";
import {createNativeEditSession,nativeEditDelta,applyNativeEdits} from "../src/native-edit-session.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {renderNativeDeclaration} from "../src/native-source.mjs";
const file=fileURLToPath(new URL("../examples/native-wallet.gs",import.meta.url));
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const source=readFileSync(file,"utf8");
const target={function:"debit",section:"body",path:[]};
const subtarget={...target,path:[1]};
const op=(node,expression,t=target)=>({kind:"replace-expression",target:t,expectedNode:node.nodeHash,expression});
test("native IR validates exact typed semantics, rejects forged types, hashes, unknown calls and cycles",()=>{
  const program=compileNative(source);
  assert.deepEqual(validateNativeProgram(program),program);
  assert.equal(runNativeProgram(program,"checkout_display",{balance:10,amount:3}),7n);
  const corrupt=structuredClone(program);delete corrupt.semanticHash;delete corrupt.functions[0].semanticHash;
  corrupt.functions[0].body.type="bool";
  assert.throws(()=>validateNativeProgram(corrupt),/type annotation/);
  const hash=structuredClone(program);hash.functions[0].semanticHash="bad";
  assert.throws(()=>validateNativeProgram(hash),/fingerprint/);
  const cycle=structuredClone(program);delete cycle.semanticHash;delete cycle.functions[0].semanticHash;
  cycle.functions[0].body={op:"call",callee:"debit",args:[{op:"var",name:"balance"},{op:"var",name:"amount"}]};
  assert.throws(()=>validateNativeProgram(cycle),/recursive/);
  cycle.functions[0].body.callee="missing";
  assert.throws(()=>validateNativeProgram(cycle),/unknown function/);
});
test("structured previews isolate competing revisions and validate edited nodes before proof",async()=>{
  const session=await createNativeEditSession({program:compileNative(source)});
  try{
    const before=await session.status();
    assert.equal(before.status,"proven");
    const node=await session.inspect({expectedRevision:0,target});
    const rhs=await session.inspect({expectedRevision:0,target:subtarget});
    await assert.rejects(session.preview({expectedRevision:0,operations:[{...op(node,{op:"literal",value:"0"}),expectedNode:"bad"}]}),/Stale native expression/);
    await assert.rejects(session.preview({expectedRevision:0,operations:[op(rhs,{op:"literal",value:false},subtarget)]}),/incompatible/);
    const broken=await session.preview({expectedRevision:0,operations:[op(node,{op:"add",args:node.node.args})]});
    assert.equal(broken.status,"failed");assert.equal(broken.checked+broken.reused,before.functionCount);
    assert.ok(broken.reused>=1);assert.equal(broken.sourceParses,0);
    assert.deepEqual(broken.affected.filter(f=>f.after==="failed").map(f=>f.name),["debit","checkout"]);
    assert.equal(broken.affected.find(f=>f.name==="checkout_display").after,"proven");
    const fixed=await session.preview({expectedRevision:0,operations:[op(node,{op:"sub",args:node.node.args})]});
    assert.equal(fixed.status,"proven");
    assert.equal((await session.status()).pending.length,2);
    assert.equal((await session.run({expectedRevision:0,function:"checkout",arguments:{balance:10,amount:3}})).value,"7");
    const accepted=await session.accept({expectedRevision:0,id:fixed.id});
    assert.equal(accepted.revision,1);
    assert.equal(accepted.pending.length,0);
    await assert.rejects(session.accept({expectedRevision:0,id:broken.id}),/Stale native revision/);
    await assert.rejects(session.accept({expectedRevision:1,id:broken.id}),/not found/);
    assert.deepEqual((await session.export({expectedRevision:1})).program,compileNative(source));
  }finally{await session.close();}
});
test("native semantic editing works over a standard MCP client without rewriting files",async()=>{
  const client=new Client({name:"native-independent-test",version:"1.0.0"});
  const call=async(name,args={},error=false)=>{
    const res=await client.callTool({name,arguments:args});
    if(error){assert.equal(res.isError,true);return;}
    assert.notEqual(res.isError,true,JSON.stringify(res));
    return res.structuredContent;
  };
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native",file]}));
    const names=(await client.listTools()).tools.map(t=>t.name);
    assert.equal(new Set(names).size,names.length);
    for(const name of ["gs_native_status","gs_native_inspect","gs_native_preview","gs_native_accept","gs_native_discard","gs_native_run","gs_native_task","gs_native_repair"])
      assert.ok(names.includes(name),name);
    assert.ok(!names.includes("gs_native_goal_update"));
    const before=await call("gs_native_status");
    assert.equal(before.status,"proven");
    const node=await call("gs_native_inspect",{expectedRevision:0,target});
    const bad=await call("gs_native_preview",{expectedRevision:0,limit:1,operations:[{
      kind:"replace-operator",target,expectedNode:node.nodeHash,operator:"add"
    }]});
    assert.equal(bad.status,"failed");assert.equal(bad.sourceParses,0);
    assert.equal(bad.affected.length,1);assert.equal(bad.affectedTotal,3);assert.equal(bad.affectedRemaining,2);
    const issues=await call("gs_native_status",{expectedRevision:0,id:bad.id,issuesOnly:true});
    assert.equal(issues.matchedFunctions,2);
    assert.ok(issues.functions.every(f=>f.status==="failed"&&f.counterexample));
    const summary=await call("gs_native_status",{limit:0});
    assert.equal(summary.functions.length,0);assert.equal(summary.functionCount,4);
    const one=await call("gs_native_status",{expectedRevision:0,query:"absolute"});
    assert.deepEqual(one.functions.map(f=>f.name),["absolute"]);
    assert.equal((await call("gs_native_status")).revision,0);
    await call("gs_native_discard",{expectedRevision:0,id:bad.id});
    const fix=await call("gs_native_preview",{expectedRevision:0,operations:[op(node,node.node)]});
    assert.equal(fix.status,"proven");
    assert.equal((await call("gs_native_accept",{expectedRevision:0,id:fix.id})).revision,1);
    await call("gs_native_inspect",{expectedRevision:0,target},true);
    const exported=await call("gs_native_export",{expectedRevision:1});
    assert.deepEqual(exported.program,compileNative(source));
    assert.equal((await call("gs_native_run",{expectedRevision:1,function:"checkout",arguments:{balance:100,amount:30}})).value,"70");
    assert.equal(readFileSync(file,"utf8"),source);
  }finally{await client.close();}
});

test("agent context is paginated without losing proof issues beyond the first page",async()=>{
  const source="fn seed(x:int) -> int ensures result >= x = x + 1;\n"+
    Array.from({length:80},(_,i)=>"fn leaf"+String(i).padStart(3,"0")+"(x:int) -> int ensures result >= x = seed(x);").join("\n");
  const session=await createNativeEditSession({source});
  try{
    const initial=await session.status();
    assert.equal(initial.functions.length,32);assert.equal(initial.remainingFunctions,49);
    const last=await session.status({expectedRevision:0,offset:80});
    assert.equal(last.functions[0].name,"leaf079");assert.equal(last.remainingFunctions,0);
    const target={function:"seed",section:"body",path:[]};
    const node=await session.inspect({expectedRevision:0,target});
    const bad=await session.preview({expectedRevision:0,operations:[{kind:"replace-operator",target,expectedNode:node.nodeHash,operator:"sub"}]});
    assert.equal(bad.status,"failed");assert.equal(bad.affectedTotal,81);assert.equal(bad.affectedRemaining,49);
    const issues=await session.status({expectedRevision:0,id:bad.id,issuesOnly:true,affectedOnly:true,offset:80});
    assert.equal(issues.matchedFunctions,81);assert.equal(issues.functions[0].name,"leaf079");
    assert.equal(issues.functions[0].status,"failed");
    assert.ok(issues.functions[0].counterexample);
    assert.equal((await session.status({limit:0})).status,"proven");
    await assert.rejects(session.status({expectedRevision:1,id:bad.id}),/Stale native revision/);
    await assert.rejects(session.preview({expectedRevision:0,operations:[{kind:"replace-operator",target,expectedNode:node.nodeHash,operator:"not"}]}),/arity/);
  }finally{await session.close();}
});

test("constructive declarations and compact source deltas share canonical semantic identities",()=>{
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const initial=compileNative("fn subtotal(x:int)->int requires x>=0 ensures result==3*x; fn total(x:int)->int requires x>=0 ensures result>=0 = subtotal(x)+1; fn display(x:int)->int requires x>=0 ensures result>=0 = total(x); fn untouched(x:int)->int ensures result==x*x;",{schema}),
      patch="total = subtotal(x)+fee(x); fn fee(x:int)->int ensures result==2*x;",
      candidate=compileNativeDelta(initial,patch),
      explicit=compileNative("fn subtotal(x:int)->int requires x>=0 ensures result==3*x = 3*x; fn total(x:int)->int requires x>=0 ensures result>=0 = subtotal(x)+fee(x); fn display(x:int)->int requires x>=0 ensures result>=0 = total(x); fn untouched(x:int)->int ensures result==x*x = x*x; fn fee(x:int)->int ensures result==2*x = 2*x;",{schema});
    assert.equal(candidate.semanticHash,explicit.semanticHash);
    assert.equal(candidate.functions[0],initial.functions[0]);
    assert.equal(candidate.functions[2],initial.functions[2]);
    assert.equal(candidate.functions[3],initial.functions[3]);
    assert.equal(candidate.functions[4].body,candidate.functions[4].ensures[0].args[1]);
    assert.equal(nativeValidationStats(candidate).functionsValidated,2);
    assert.equal(nativeValidationStats(candidate).functionsReused,3);
    const operations=nativeEditDelta(initial,candidate);
    assert.equal(applyNativeEdits(initial,operations).semanticHash,candidate.semanticHash);
    for(let x=0;x<=30;x++)assert.equal(runNativeProgram(candidate,"display",{x}),5n*BigInt(x));
    for(const invalid of ["total = true;","total = missing(x);","missing = x;","total=x; total=x+1;",
      "fn subtotal(x:int)->int ensures result==x;","total = total(x);","total=x; fn a(x:int)->int=b(x); fn b(x:int)->int=a(x);",
      "fn bad(x:int)->int ensures true;","fn bad(x:int)->int ensures result==result+x;",""])
      assert.throws(()=>compileNativeDelta(initial,invalid));
    assert.equal(compileNativeDelta(initial,patch).semanticHash,candidate.semanticHash);
  }
  const types=compileNative('fn positive(x:int)->bool ensures result==(x>0); fn phrase(x:text)->text ensures result==text_concat(x,"!"); fn pair(x:int)->ints ensures result==ints(x,x+1);');
  assert.equal(runNativeProgram(types,"positive",{x:2}),true);
  assert.equal(runNativeProgram(types,"phrase",{x:"GS"}),"GS!");
  assert.deepEqual(runNativeProgram(types,"pair",{x:3}),[3n,4n]);
});

test("inline iteration source deltas publish ordinary verified declarations",async()=>{
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const initial=compileNative("fn total(n:int)->int requires n>=0 ensures result>=0=0;",{schema});
    const patch="total=iterate(fn(a:int,i:int)=>a+2,n,0);";
    const candidate=compileNativeDelta(initial,patch),operations=nativeEditDelta(initial,candidate);
    assert.equal(candidate.functions.length,2);
    assert.equal(applyNativeEdits(initial,operations).semanticHash,candidate.semanticHash);
    const session=await createNativeEditSession({program:initial,solver:"native"});
    try{
      const request={expectedRevision:0,goals:["total=2*n"],intendedChanges:["total"]};
      const a=await session.preview({...request,source:patch});
      const b=await session.preview({...request,operations});
      assert.equal(a.status,"proven",JSON.stringify(a));
      assert.equal(a.taskGoals.status,"proven");
      assert.equal(a.id,b.id);
      assert.equal((await session.accept({expectedRevision:0,id:a.id})).revision,1);
      assert.equal((await session.run({expectedRevision:1,function:"total",arguments:{n:7}})).value,"14");
    }finally{await session.close();}
  }
});

test("source delta preview verifies independent goals, preserves contracts and matches typed preview",async()=>{
  const initial=compileNative("fn subtotal(x:int)->int requires x>=0 ensures result==3*x; fn total(x:int)->int requires x>=0 ensures result>=0 = subtotal(x)+1; fn display(x:int)->int requires x>=0 ensures result>=0 = total(x); fn untouched(x:int)->int ensures result==x*x;",{schema:nativeGraphSchema}),
    session=await createNativeEditSession({program:initial}),patch="total = subtotal(x)+fee(x); fn fee(x:int)->int ensures result==2*x;",
    goals=["total => 5*x"],intendedChanges=["total","display"];
  try{
    const candidate=compileNativeDelta(initial,patch),operations=nativeEditDelta(initial,candidate),
      compact={expectedRevision:0,source:patch,goals,intendedChanges},
      structured={expectedRevision:0,operations,goals,intendedChanges};
    const a=await session.preview(compact),b=await session.preview(structured);
    assert.equal(a.status,"proven",JSON.stringify(a));
    assert.equal(a.taskGoals.status,"proven");assert.equal(a.taskGoals.goals.length,2);
    assert.equal(a.semanticHash,b.semanticHash);assert.equal(a.id,b.id);
    assert.equal(a.sourceParses,1);assert.equal(b.sourceParses,0);
    assert.equal(a.behaviorImpact.identical,2);
    assert.ok(!a.behaviorImpact.functions.some(f=>f.name==="untouched"));
    assert.equal(a.behaviorImpact.unexpectedChanges,0);
    assert.equal((await session.status()).revision,0);
    const shortRequest={...compact,source:"total=5*x;",brief:true},
      short=await session.preview(shortRequest);
    assert.equal(short.status,"proven");assert.equal(short.taskGoals.status,"proven");
    assert.equal(short.sourceParses,1);assert.equal(short.taskGoals.goals,undefined);
    const detailed=await session.preview({...shortRequest,brief:false});
    assert.equal(short.id,detailed.id);assert.ok(detailed.taskGoals.goals.length);
    const wrong=await session.preview({...compact,source:"total = x;",brief:true});
    assert.equal(wrong.taskGoals.status,"failed");
    assert.ok(wrong.taskGoals.goals.some(g=>g.status==="failed"&&g.counterexample));
    const contradictory=await session.preview({...compact,source:patch+" fn bad(x:int)->int ensures result==x ensures result==x+1;"});
    assert.equal(contradictory.status,"failed");
    await assert.rejects(session.preview({...compact,operations}),/Supply operations or a GS source delta/);
    await assert.rejects(session.preview({...compact,expectedRevision:1}),/Stale native revision/);
    await assert.rejects(session.preview({...compact,source:"total=true;"}),/body type/);
    assert.equal((await session.accept({expectedRevision:0,id:a.id})).revision,1);
    assert.equal((await session.run({expectedRevision:1,function:"display",arguments:{x:7}})).value,"35");
    assert.equal((await session.export({expectedRevision:1})).program.semanticHash,candidate.semanticHash);
  }finally{await session.close();}
});

test("standard MCP accepts a compact declaration and body edit without inspecting or serializing nodes",async()=>{
  const client=new Client({name:"native-compact-edit-test",version:"1.0.0"});
  const call=async(name,arguments_)=>{
    const r=await client.callTool({name,arguments:arguments_});
    assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native",file]}));
    const context=await call("gs_native_context",{names:["checkout"],transport:"source"});
    assert.equal(context.transport,"source");assert.match(context.source,/fn checkout\(/);
    const delta="checkout = remaining(balance,amount); fn remaining(balance:int,amount:int) requires balance>=0 && amount>=0 ensures result==(amount<=balance?balance-amount:balance);";
    const r=await call("gs_native_preview",{expectedRevision:context.revision,source:delta,goals:["checkout = before.result"],intendedChanges:[]});
    assert.equal(r.status,"proven");assert.equal(r.taskGoals.status,"proven");
    assert.equal(r.sourceParses,1);
    assert.equal((await call("gs_native_accept",{expectedRevision:0,id:r.id})).revision,1);
    assert.equal((await call("gs_native_run",{expectedRevision:1,function:"checkout",arguments:{balance:10,amount:3}})).value,"7");
    assert.equal(readFileSync(file,"utf8"),source);
  }finally{await client.close();}
});

test("constructive declarations solve unit-affine result equations with opaque input expressions",async()=>{
  const source="fn net(gross:int,fee:int)->int ensures result+fee==gross; fn inverse(x:int,fee:int)->int ensures 2*result-result+fee==x*x;";
  const p=compileNative(source,{schema:nativeGraphSchema});
  assert.equal(runNativeProgram(p,"net",{gross:17,fee:2}),15n);
  assert.equal(runNativeProgram(p,"inverse",{x:9,fee:2}),79n);
  const session=await createNativeEditSession({program:p});
  try{assert.equal((await session.status()).status,"proven");}finally{await session.close();}
  for(const bad of ["fn f(x:int)->int ensures 2*result==x;","fn f(x:int)->int ensures result*result==x;",
    "fn f(x:int)->int ensures result+x==result;","fn f(x:int)->int ensures true;"])
    assert.throws(()=>compileNative(bad),/constructive result/);
});

test("declarations construct integer and Boolean witnesses from alternative goals",async()=>{
  const source=[
    "fn band(x:int)->int ensures result>=x && result<=x+2;",
    "fn outside(h:int)->int requires h>=0 ensures result<-h || result>h;",
    "fn eligible(x:int,h:int)->int requires h>=0 ensures result>=x && result<=x+h ensures result!=x+1;",
    "fn flag(x:int)->bool ensures (x>=0 && result) || (x<0 && !result);",
    "fn distinct(x:int)->int ensures result!=x;"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const program=compileNative(source,{schema});
    const projected=program.functions.map(f=>renderNativeDeclaration(f,{compact:true})).join("\n");
    assert.equal(compileNative(projected,{schema}).semanticHash,program.semanticHash);
    assert.ok(!projected.includes("\n  = "),projected);
    const session=await createNativeEditSession({program});
    try{
      assert.equal((await session.status()).status,"proven");
      for(const x of [-100000000000000000000n,-3n,-1n,0n,1n,3n,100000000000000000000n]){
        const a={x:String(x)},r=runNativeProgram(program,"band",a);
        assert.ok(r>=x&&r<=x+2n);
        assert.equal(runNativeProgram(program,"flag",a),x>=0n);
        assert.notEqual(runNativeProgram(program,"distinct",a),x);
        for(const h of [0n,1n,2n,20n]){
          const outside=runNativeProgram(program,"outside",{h:String(h)});
          assert.ok(outside < -h || outside > h);
          const eligible=runNativeProgram(program,"eligible",{...a,h:String(h)});
          assert.ok(eligible>=x&&eligible<=x+h&&eligible!==x+1n);
        }
      }
    }finally{await session.close();}
  }
  const s=await createNativeEditSession({source:"fn existing(x:int)->int ensures result==x;"});
  try{
    const failed=await s.preview({expectedRevision:0,source:"fn impossible(x:int)->int ensures result>=x && result<x;"});
    assert.equal(failed.status,"failed");
  }finally{await s.close();}
});

test("fixed products are constructed by eliminating simultaneous component relations",async()=>{
  const source=[
    "fn split(x:int,y:int) ensures ints_len(result)==2 ensures ints_get(result,0,0)+ints_get(result,1,0)==x ensures 2*ints_get(result,0,0)+ints_get(result,1,0)==y;",
    "fn chain(x:int,y:int) ensures ints_len(result)==3 ensures ints_get(result,2,0)+ints_get(result,1,0)==y ensures ints_get(result,1,0)==ints_get(result,0,0)+x ensures ints_get(result,0,0)==x;",
    "fn bounded(x:int) requires x>=0 ensures ints_len(result)==2 ensures ints_get(result,0,0)==x ensures 0<=ints_get(result,1,0)<=x;",
    "fn one(x:int) ensures ints_len(result)==1 ensures ints_get(result,0,7)==x;"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema});
    assert.ok(p.functions.every(f=>f.body.op==="ints"));
    const s=await createNativeEditSession({program:p,solver:"native"});
    try{assert.equal((await s.status()).status,"proven");}finally{await s.close();}
    const text=p.functions.map(f=>renderNativeDeclaration(f,{compact:true})).join("\n");
    assert.doesNotMatch(text,/\n  = |->/);
    assert.equal(compileNative(text,{schema}).semanticHash,p.semanticHash);
    for(const x of [-10n,0n,3n,10n**70n])for(const y of [-17n,0n,12n,10n**75n]){
      assert.deepEqual(runNativeProgram(p,"split",{x,y}),[y-x,2n*x-y]);
      assert.deepEqual(runNativeProgram(p,"chain",{x,y}),[x,2n*x,y-2n*x]);
      assert.deepEqual(runNativeProgram(p,"one",{x}),[x]);
      if(x>=0n)assert.deepEqual(runNativeProgram(p,"bounded",{x}),[x,0n]);
    }
    const wrong=compileNative("fn f(x:int) ensures ints_len(result)==1 ensures 2*ints_get(result,0,0)==x;",{schema});
    const impossible=await createNativeEditSession({program:wrong,solver:"native"});
    try{assert.notEqual((await impossible.status()).status,"proven");}finally{await impossible.close();}
  }
  assert.throws(()=>compileNative("fn f(x:int) ensures ints_len(result)==1 && ints_len(result)==2 ensures ints_get(result,0,0)==x;"),/constructive result/);
  const width=48,sourceWide="fn f(x:int) ensures ints_len(result)=="+width+" "+
    Array.from({length:width},(_,i)=>"ensures ints_get(result,"+i+",0)==x+"+i).join(" ")+";";
  const wide=compileNative(sourceWide,{schema:nativeGraphSchema});
  assert.deepEqual(runNativeProgram(wide,"f",{x:9}),Array.from({length:width},(_,i)=>BigInt(9+i)));
});
