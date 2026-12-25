import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {pathToFileURL,fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {ecosystemGuide} from "../src/agent-guide.mjs";
import {describeSelfhost} from "../src/selfhost/describe.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {compileNative} from "../src/native-language.mjs";
import {hashObject} from "../src/snapshot.mjs";

test("self-description comes from every bootstrap source, not documentation",async()=>{
  const summary=await describeSelfhost();
  assert.equal(summary.moduleCount,new Set(bootstrapTargets.map(t=>t.source)).size);
  assert.equal(summary.functionCount,summary.modules.reduce((n,m)=>n+m.functionCount,0));
  assert.ok(summary.modules.every(m=>m.functionCount>0&&m.verification.status==="not-requested"&&m.targets.every(t=>t.status==="not-checked")));
  const {identity,...body}=summary;assert.equal(identity,hashObject(body));
  const selected=await describeSelfhost({module:"affine",detail:"implementation",verify:true});
  const actual=compileNative(readFileSync(new URL("../src/selfhost/affine.gs",import.meta.url),"utf8"));
  const m=selected.modules[0];assert.equal(m.semanticHash,actual.semanticHash);
  assert.equal(m.verification.status,"proven");
  assert.ok(m.targets.every(t=>t.status==="matches-compiler-output"));
  const f=m.functions.find(f=>f.name==="circle_radius");
  assert.deepEqual(f.dependencies,["circle_x","circle_y"]);assert.ok(f.structurallyTotal);
  assert.deepEqual(f.ensures,actual.functions.find(f=>f.name==="circle_radius").ensures);
  assert.equal(f.verification.status,"proven");
  assert.ok(f.verification.proofHash);
});
test("selection is bounded and preserves current identity and dependency edges",async()=>{
  const a=await describeSelfhost({module:"affine",detail:"signatures",offset:1,limit:2});
  assert.equal(a.functions.returned,2);assert.equal(a.functions.total,6);assert.equal(a.functions.remaining,3);
  assert.equal(a.modules[0].functions[0].name,"affine_det");
  assert.equal(a.modules[0].functions[0].ensures,undefined);
  const b=await describeSelfhost({functionName:"circle_radius",detail:"contracts"});
  assert.equal(b.functions.returned,1);assert.equal(b.modules[0].id,"affine");
  await assert.rejects(describeSelfhost({module:"absent"}),/Unknown self-host module/);
  await assert.rejects(describeSelfhost({module:"affine",functionName:"absent"}),/Unknown self-host function/);
});
test("changing executable semantics invalidates generated target correspondence without invented proof",async t=>{
  const dir=mkdtempSync(tmpdir()+"/gs-self-description-");
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  mkdirSync(dir+"/selfhost");mkdirSync(dir+"/generated");
  const root=pathToFileURL(dir+"/"),target={source:"selfhost/example.gs",output:"generated/example.mjs",target:"javascript"};
  const a="fn f(x:int)->int ensures result==x+1=x+1;";
  writeFileSync(dir+"/"+target.source,a);
  writeFileSync(dir+"/"+target.output,emitBootstrapTarget(compileNative(a),target));
  const query=()=>describeSelfhost({module:"example"},{root,targets:[target]});
  const before=await query();assert.equal(before.modules[0].targets[0].status,"matches-compiler-output");
  writeFileSync(dir+"/"+target.source,"fn f(x:int)->int ensures result==x+2=x+2;");
  const after=await query();assert.notEqual(after.modules[0].semanticHash,before.modules[0].semanticHash);
  assert.equal(after.modules[0].targets[0].status,"stale");
  assert.equal(after.modules[0].verification.status,"not-requested");
  rmSync(dir+"/"+target.output);assert.equal((await query()).modules[0].targets[0].status,"missing");
});

test("independent CLI and MCP sessions discover the same source-owned context",async t=>{
  const root=new URL("../",import.meta.url),dir=mkdtempSync(tmpdir()+"/gs-selfhost-mcp-");
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const selection={module:"affine",functionName:"circle_radius",detail:"contracts",verify:true};
  const expected=await describeSelfhost(selection);
  const cli=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL("src/cli.mjs",root)),
    "guide","selfhost",JSON.stringify(selection)],{encoding:"utf8"}));
  assert.deepEqual(cli,JSON.parse(JSON.stringify(expected)));
  const manifest=JSON.parse(readFileSync(new URL("gs-agent.json",root),"utf8"));
  assert.deepEqual(manifest,ecosystemGuide());
  assert.deepEqual(manifest.selfDescription.request,{topic:"selfhost"});
  const client=new Client({name:"gs-selfhost-discovery-test",version:"1"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,
      args:[fileURLToPath(new URL("src/mcp-stdio.mjs",root)),"--evolution-store",dir],
      env:{GS_CODE_EVOLUTION_STORE:dir}}));
    assert.match(client.getInstructions(),/topic selfhost/);
    const result=await client.callTool({name:"gs_code_guide",arguments:{topic:"selfhost",...selection}});
    assert.notEqual(result.isError,true,JSON.stringify(result));
    assert.deepEqual(result.structuredContent,cli);
    const invalid=await client.callTool({name:"gs_code_guide",arguments:{topic:"selfhost",module:"absent"}});
    assert.equal(invalid.isError,true);
  }finally{await client.close();}
});

test("linked frontend describes each source-owned function once and verifies the closure",async()=>{
  const {selfhostModules,selfhostSourcePaths}=await import("../src/selfhost/modules.mjs");
  const module=selfhostModules.find(m=>m.source==="selfhost/frontend.gs");
  assert.deepEqual(selfhostSourcePaths(module),["selfhost/lexical.gs","selfhost/parser-graph.gs","selfhost/frontend.gs"]);
  const result=await describeSelfhost({module:"frontend",verify:true,limit:100});
  const row=result.modules[0];
  assert.equal(row.verification.status,"proven");
  assert.ok(row.targets.every(t=>t.status==="matches-compiler-output"));
  assert.ok(row.closureFunctionCount>row.functionCount);
  assert.equal(row.functions.length,row.functionCount);
  assert.ok(row.functions.every(f=>f.name.startsWith("frontend_")));
  const owner=await describeSelfhost({functionName:"pg_parse"});
  assert.deepEqual(owner.modules.map(m=>m.id),["parser-graph"]);
  const a={source:"a",dependencies:["b"]},b={source:"b",dependencies:["a"]};
  assert.throws(()=>selfhostSourcePaths(a,[a,b]),/Cyclic self-host source dependency/);
});
