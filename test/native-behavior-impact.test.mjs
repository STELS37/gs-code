import test from "node:test";
import assert from "node:assert/strict";
import {compileNative} from "../src/native-language.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {fileURLToPath} from "node:url";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";

const src="fn f(x:int) -> int ensures result >= x = x + 1; fn g(x:int) -> int ensures result >= x = f(x); fn h(x:int) -> int ensures result >= x = g(x); fn isolated(x:int) -> int ensures result == x = x;";
const target={function:"f",section:"body",path:[1]};
const edit=node=>({kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value:"2"}});

test("valid contracts do not hide actual dependent behavior changes",async()=>{
  const s=await createNativeEditSession({source:src});
  try{
    const node=await s.inspect({expectedRevision:0,target});
    const args={expectedRevision:0,operations:[edit(node)],intendedChanges:["f"],limit:1};
    const p=await s.preview(args);
    assert.equal(p.status,"proven");
    assert.equal(p.behaviorImpact.status,"changed");
    assert.equal(p.behaviorImpact.changed,3);
    assert.equal(p.behaviorImpact.unexpectedChanges,2);
    assert.equal(p.behaviorImpact.identical,1);
    assert.equal(p.behaviorImpact.externalChecked,0);
    assert.equal(p.behaviorImpact.functions.length,1);
    assert.equal(p.behaviorImpact.remaining,2);
    const details=await s.status({expectedRevision:0,id:p.id,offset:1,limit:2});
    assert.deepEqual(details.behaviorImpact.functions.map(x=>x.name),["g","h"]);
    const h=details.behaviorImpact.functions[1];
    assert.equal(h.intended,false);
    assert.deepEqual(h.dependencyPath.functions,["h","g","f"]);
    assert.equal(BigInt(h.counterexample.after.value)-BigInt(h.counterexample.before.value),1n);
    const all=await s.preview({...args,intendedChanges:["f","g","h"]});
    assert.notEqual(all.id,p.id);
    assert.equal(all.behaviorImpact.unexpectedChanges,0);
    assert.equal((await s.status({expectedRevision:0,id:p.id})).behaviorImpact.unexpectedChanges,2);
    assert.equal(all.behaviorImpact.checked,0);
    assert.ok(all.behaviorImpact.reused>0);
  }finally{await s.close();}
});

test("behavior comparison proves equivalent rewrites and reports narrowed domain",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const a=compileNative("fn f(x:int) -> int requires x >= 0 = x + 1;");
    const b=compileNative("fn f(y:int) -> int requires y >= 0 = 1 + y;");
    const same=await v.compareBehavior(a,b);
    assert.equal(same.status,"preserved");
    assert.equal(same.functions[0].status,"preserved");
    const c=compileNative("fn f(y:int) -> int requires y > 0 = 1 + y;");
    const changed=await v.compareBehavior(a,c);
    assert.equal(changed.status,"changed");
    assert.deepEqual(changed.functions[0].counterexample,{arguments:{x:"0"},before:{status:"ok",value:"1"},after:{status:"precondition"}});
    assert.equal(changed.unexpectedChanges,undefined);
    const wide=compileNative("fn f(y:int) -> int = 1 + y;");
    assert.equal((await v.compareBehavior(a,wide)).status,"preserved");
    await assert.rejects(v.compareBehavior(a,c,{intendedChanges:["missing"]}),/Unknown intended function/);
  }finally{await v.close();}
});

test("old undefined inputs are excluded and an empty defined domain is not called preserved",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const old=compileNative("fn leaf(x:int) -> int requires x > 0 = x; fn f(x:int) -> int = leaf(x);");
    const candidate=compileNative("fn leaf(x:int) -> int requires x >= 0 = x; fn f(x:int) -> int = leaf(x);");
    assert.equal((await v.compareBehavior(old,candidate)).status,"preserved");
    const narrowed=compileNative("fn leaf(x:int) -> int requires x > 1 = x; fn f(x:int) -> int = leaf(x);");
    const c=await v.compareBehavior(old,narrowed);
    const f=c.functions.find(x=>x.name==="f");
    assert.equal(f.counterexample.after.status,"call-precondition");
    assert.equal(f.counterexample.after.callee,"leaf");
    assert.deepEqual(f.counterexample.arguments,{x:"1"});
    const empty=compileNative("fn f(x:int) -> int requires x > 0 && x <= 0 = x;");
    const valid=compileNative("fn f(x:int) -> int = x;");
    assert.equal((await v.compareBehavior(empty,valid)).status,"not-established");
  }finally{await v.close();}
});

test("boolean changes and concrete native nonlinear counterexamples are distinguished",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const a=compileNative("fn f(b:bool) -> bool = b; fn n(x:int,y:int) -> int = x*y;");
    const b=compileNative("fn f(b:bool) -> bool = !b; fn n(x:int,y:int) -> int = x*x;");
    const r=await v.compareBehavior(a,b);
    assert.equal(r.functions[0].status,"changed");
    assert.notEqual(r.functions[0].counterexample.before.value,r.functions[0].counterexample.after.value);
    assert.equal(r.functions[1].status,"changed");
    assert.equal(r.functions[1].method,"generated-counterexample");
    assert.notEqual(r.functions[1].counterexample.before.value,r.functions[1].counterexample.after.value);
    assert.equal(r.unresolved,0);
    assert.equal(r.externalChecked,0);
  }finally{await v.close();}
});

test("standard MCP reports unexpected behavior and supports paging",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-behavior-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"input.gs");writeFileSync(file,src);
  const client=new Client({name:"behavior-test",version:"1.0.0"});
  const call=async(name,args)=>{
    const result=await client.callTool({name,arguments:args});
    assert.notEqual(result.isError,true,JSON.stringify(result));
    return result.structuredContent;
  };
  try{
    const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native",file]}));
    const n=await call("gs_native_inspect",{expectedRevision:0,target});
    const p=await call("gs_native_preview",{expectedRevision:0,operations:[edit(n)],intendedChanges:["f"],limit:0});
    assert.equal(p.behaviorImpact.unexpectedChanges,2);
    assert.equal(p.behaviorImpact.functions.length,0);
    const page=await call("gs_native_status",{expectedRevision:0,id:p.id,offset:2,limit:1});
    assert.equal(page.behaviorImpact.functions[0].name,"h");
    assert.deepEqual(page.behaviorImpact.functions[0].dependencyPath.functions,["h","g","f"]);
  }finally{await client.close();}
});


test("transparent forwarding shares execution evidence while guarded or permuted calls remain distinct",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const source=[
      "fn root(x:int,y:int) -> int requires x >= 0 = x - y;",
      "fn forward(a:int,b:int) -> int = root(a,b);",
      "fn chain(p:int,q:int) -> int = forward(p,q);",
      "fn guarded(a:int,b:int) -> int requires a >= 0 && b == 0 = root(a,b);",
      "fn swapped(a:int,b:int) -> int = root(b,a);"
    ].join("\n");
    const a=compileNative(source),b=compileNative(source.replace("= x - y;","= x + y;"));
    const result=await v.compareBehavior(a,b);
    const rows=new Map(result.functions.map(f=>[f.name,f]));
    assert.equal(result.checked,3);
    assert.equal(result.reused,2);
    assert.equal(result.forwardingCanonicalized,2);
    assert.equal(rows.get("guarded").status,"preserved");
    assert.equal(rows.get("root").comparisonHash,rows.get("chain").comparisonHash);
    assert.notEqual(rows.get("root").comparisonHash,rows.get("swapped").comparisonHash);
    assert.deepEqual(Object.keys(rows.get("chain").counterexample.arguments),["p","q"]);
    const c=compileNative(source.replace("x >= 0","x > 0"));
    const narrowed=await v.compareBehavior(a,c);
    const evidence=new Map(narrowed.functions.map(f=>[f.name,f]));
    assert.equal(evidence.get("root").counterexample.after.status,"precondition");
    assert.equal(evidence.get("chain").counterexample.after.status,"call-precondition");
    const returned=await v.compareBehavior(a,b);
    assert.equal(returned.checked,0);
    assert.equal(returned.reused,5);
    assert.deepEqual(returned.functions,result.functions);
  }finally{await v.close();}
});

test("inlining a transparent wrapper preserves its execution even with nonlinear arithmetic",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const a=compileNative("fn root(x:int) -> int = x*x; fn wrap(y:int) -> int = root(y);");
    const b=compileNative("fn root(x:int) -> int = x*x; fn wrap(y:int) -> int = y*y;");
    const report=await v.compareBehavior(a,b);
    assert.equal(report.status,"preserved");
    assert.equal(report.identical,1);
    assert.equal(report.checked,0);
    assert.equal(report.forwardingEquivalent,1);
    assert.equal(report.functions[0].method,"transparent-forwarding");
    const guarded=compileNative("fn root(x:int) -> int = x*x; fn wrap(y:int) -> int requires y > 0 = root(y);");
    const uncertain=await v.compareBehavior(a,guarded);
    assert.equal(uncertain.functions[0].status,"changed");
    assert.equal(uncertain.functions[0].counterexample.after.status,"precondition");
    assert.equal(uncertain.forwardingEquivalent,0);
  }finally{await v.close();}
});
