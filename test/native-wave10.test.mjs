import test from "node:test";
import assert from "node:assert/strict";
import {cpSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import os from "node:os";
import path from "node:path";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {verifyNative} from "../src/native-proof.mjs";
import {diagnoseAnyNativeSource} from "../src/native-unified.mjs";
import {createZeroDepMcpServer} from "../src/zero-dep-mcp.mjs";
import {z,ZeroSchemaError} from "../src/zero-dep-schema.mjs";

const ZERO_CLI_ELF = path.join(process.cwd(), "selfhost-pure-gs/src-clusters/native-zero-cli/gs_native_zero_cli.elf");
const auditZeroDepBoundary = (dir) => JSON.parse(execFileSync(ZERO_CLI_ELF, ["dep-audit", dir], { encoding: "utf8", env: { PATH: "" } }));
const runZeroCli = async (args) => JSON.parse(execFileSync(ZERO_CLI_ELF, args, { encoding: "utf8" }));

const ROOT=process.cwd();

test("Wave 10: zero-dep schema validator and JSON-RPC 2.0 MCP server run with 0 npm dependencies",async()=>{
  const schema=z.strictObject({
    name:z.string().min(1),
    count:z.number().int().min(0).default(1),
    mode:z.enum(["native","auto"]).optional()
  });
  assert.deepEqual(schema.parse({name:"gs"}),{name:"gs",count:1});
  assert.throws(()=>schema.parse({name:"gs",extra:true}),ZeroSchemaError);
  const js=schema.toJsonSchema();
  assert.equal(js.type,"object");
  assert.equal(js.additionalProperties,false);
  assert.deepEqual(js.required,["name"]);

  const server=createZeroDepMcpServer();
  const init=await server.handleJsonRpc({jsonrpc:"2.0",id:1,method:"initialize",params:{}});
  assert.equal(init.result.serverInfo.name,"gs-code-zero-dep");

  const list=await server.handleJsonRpc({jsonrpc:"2.0",id:2,method:"tools/list"});
  const names=list.result.tools.map(t=>t.name);
  assert.ok(names.includes("gs_native_diagnose"));
  assert.ok(names.includes("gs_native_project_audit"));

  const call=await server.handleJsonRpc({
    jsonrpc:"2.0",
    id:3,
    method:"tools/call",
    params:{
      name:"gs_native_diagnose",
      arguments:{
        source:"fn add1(x:int)->int requires x >= 0 ensures result > x = x + 1;",
        verify:true,
        solver:"native"
      }
    }
  });
  assert.equal(call.result.structuredContent.ok,true);
  assert.equal(call.result.structuredContent.verification.status,"proven");

  // Unknown key rejected by zero-dep strict schema
  const badCall=await server.handleJsonRpc({
    jsonrpc:"2.0",
    id:4,
    method:"tools/call",
    params:{name:"gs_native_diagnose",arguments:{source:"fn f()->int = 1;",unknownKey:123}}
  });
  assert.equal(badCall.result.isError,true);
});

test("Wave 10: zero-dep boundary audit proves core authoring kernel & CLI have 0 external npm imports",()=>{
  const audit=auditZeroDepBoundary(path.join(ROOT,"src"));
  assert.equal(audit.schema,"gs-code/zero-dep-audit-v1");
  assert.ok(audit.totalMjsFiles>100);
  const extSet=new Set(audit.externalFiles.map(f=>f.file));
  for(const coreFile of [
    "native-unified.mjs",
    "native-unified-cache.mjs",
    "native-compose-repair.mjs",
    "native-state-repair.mjs",
    "native-pure-repair.mjs",
    "native-diagnostics.mjs",
    "native-module-resolver.mjs",
    "zero-dep-mcp.mjs",
    "zero-dep-schema.mjs"
  ]){
    assert.equal(extSet.has(coreFile),false,`Expected ${coreFile} to have 0 external npm imports`);
  }
});

test("Wave 10: standalone zero-dep CLI audit persists and reuses disk proof cache across invocations",async()=>{
  const tmpDir=mkdtempSync(path.join(os.tmpdir(),"gs-wave10-cli-"));
  try{
    const cacheFile=path.join(tmpDir,"proof-cache.json");
    const target=path.join(ROOT,"examples/greenchat-native-full-compose.gs");

    const cold=await runZeroCli(["audit",target,"--verify","--cache-file",cacheFile]);
    assert.equal(cold.passedCount,1);
    assert.equal(cold.provenCount,1);
    assert.equal(cold.cacheHits,0);
    assert.equal(cold.diskCache.loadedEntries,0);
    assert.equal(cold.diskCache.savedEntries,1);

    const warm=await runZeroCli(["audit",target,"--verify","--cache-file",cacheFile]);
    assert.equal(warm.passedCount,1);
    assert.equal(warm.provenCount,1);
    assert.equal(warm.cacheHits,1);
    assert.equal(warm.diskCache.loadedEntries,1);
  }finally{
    rmSync(tmpDir,{recursive:true,force:true});
  }
});

test("Wave 10: cross-component compose invariant produces exact composed-vocabulary WP diagnostics",async()=>{
  const tmpDir=mkdtempSync(path.join(os.tmpdir(),"gs-wave10-cross-"));
  try{
    writeFileSync(path.join(tmpDir,"t.gs"),`
state available:int = 1000;
state reserve:int = 200;
invariant before.available >= 0;
invariant before.reserve >= 0;
op allocate(amount:int)
  requires arg.amount >= 0 && before.available >= arg.amount
  set available = before.available - arg.amount
  set reserve = before.reserve + arg.amount
  ensures after.available + after.reserve == before.available + before.reserve;
`,"utf8");
    writeFileSync(path.join(tmpDir,"e.gs"),`
state funded:int = 1000;
state locked:int = 0;
invariant before.funded >= 0;
invariant before.locked >= 0;
op lock_deal(amount:int)
  requires arg.amount >= 0 && before.funded >= 0
  set locked = before.locked + arg.amount
  ensures after.locked == before.locked + arg.amount;
`,"utf8");
    const composeSrc=`
compose;
use treasury "t.gs";
use escrow "e.gs";
share balance = treasury.available, escrow.funded;
invariant before.balance >= before.escrow__locked;
flow fund_deal(amount:int)
  call treasury.allocate
  call escrow.lock_deal
  ensures after.escrow__locked == before.escrow__locked + arg.amount;
`;
    const appFile=path.join(tmpDir,"app.gs");
    writeFileSync(appFile,composeSrc,"utf8");

    const diag=await diagnoseAnyNativeSource(composeSrc,{
      verify:true,
      repair:true,
      solver:"native",
      targetFile:appFile,
      cache:false
    });
    assert.equal(diag.ok,false);
    assert.ok(diag.repair?.crossComponentDiagnostics?.length>=1,"expected cross-component WP diagnostics");
    const guards=diag.repair.crossComponentDiagnostics.map(d=>d.requiredGuard);
    assert.ok(guards.some(g=>g.includes("before.escrow__locked")),`expected guard referencing escrow__locked, got ${JSON.stringify(guards)}`);
  }finally{
    rmSync(tmpDir,{recursive:true,force:true});
  }
});

test("Wave 10: self-hosted src/selfhost/authoring-kernel.gs compiles, proves 5/5 natively, and evaluates accurately",async()=>{
  const src=readFileSync(path.join(ROOT,"src/selfhost/authoring-kernel.gs"),"utf8");
  const program=compileNative(src);
  const ver=await verifyNative(src,{solver:"native"});
  assert.equal(ver.status,"proven");
  assert.equal(ver.functions.length,5);
  for(const fn of ver.functions){
    assert.equal(fn.status,"proven",`Expected ${fn.name} to be proven natively`);
  }
  assert.equal(runNativeProgram(program,"saved_bytes",{source_bytes:1000,compact_bytes:169}),831n);
  assert.equal(runNativeProgram(program,"saved_bytes",{source_bytes:100,compact_bytes:200}),0n);
  assert.equal(runNativeProgram(program,"meets_half_compression",{source_bytes:1000,compact_bytes:400}),true);
  assert.equal(runNativeProgram(program,"meets_half_compression",{source_bytes:1000,compact_bytes:600}),false);
  assert.equal(runNativeProgram(program,"pruned_guard_count",{candidate_guards:4,kept_guards:1}),3n);
  assert.equal(runNativeProgram(program,"cache_reuse_decision",{hash_match:1,solver_match:1,schema_match:1}),1n);
  assert.equal(runNativeProgram(program,"cache_reuse_decision",{hash_match:1,solver_match:0,schema_match:1}),0n);
  assert.equal(runNativeProgram(program,"is_verifiable_sublanguage",{code:3}),1n);
  assert.equal(runNativeProgram(program,"is_verifiable_sublanguage",{code:6}),0n);
});

test("Wave 10: isolated execution with ZERO node_modules proves standalone CLI & MCP run dependency-free",()=>{
  const isoDir=mkdtempSync(path.join(os.tmpdir(),"gs-zero-nomodules-"));
  try{
    writeFileSync(path.join(isoDir,"package.json"),JSON.stringify({type:"module"}),"utf8");
    cpSync(path.join(ROOT,"src"),path.join(isoDir,"src"),{recursive:true});

    const isoElf=path.join(isoDir,"gs_native_zero_cli.elf");
    cpSync(ZERO_CLI_ELF,isoElf);
    cpSync(path.join(ROOT,"scripts/legacy-archive/generated"),path.join(isoDir,"scripts/legacy-archive/generated"),{recursive:true});

    // 1. Run CLI diagnose + native verify on self-hosted authoring-kernel.gs with ZERO node_modules
    const out=execFileSync(
      isoElf,
      ["diagnose",path.join(isoDir,"src/selfhost/authoring-kernel.gs"),"--verify","--solver","native"],
      {cwd:isoDir,encoding:"utf8"}
    );
    const parsed=JSON.parse(out);
    assert.equal(parsed.ok,true);
    assert.equal(parsed.verification.status,"proven");

    // 2. Run zero-dep MCP stdio server with ZERO node_modules
    const rpcInput=[
      JSON.stringify({jsonrpc:"2.0",id:1,method:"initialize",params:{}}),
      JSON.stringify({jsonrpc:"2.0",id:2,method:"tools/call",params:{name:"gs_native_diagnose",arguments:{source:"fn dbl(x:int)->int requires x >= 0 ensures result == x + x = x * 2;",verify:true,solver:"native"}}})
    ].join("\n")+"\n";
    const mcpOut=execFileSync(
      isoElf,
      ["mcp"],
      {cwd:isoDir,input:rpcInput,encoding:"utf8"}
    );
    const lines=mcpOut.trim().split("\n").map(l=>JSON.parse(l));
    assert.equal(lines.length,2);
    assert.equal(lines[0].result.serverInfo.name,"gs-code-zero-dep");
    assert.equal(lines[1].result.structuredContent.ok,true);
    assert.equal(lines[1].result.structuredContent.verification.status,"proven");
  }finally{
    rmSync(isoDir,{recursive:true,force:true});
  }
});
