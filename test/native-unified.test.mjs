import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {autoFixNativeSource} from "../src/native-diagnostics.mjs";
import {
  detectNativeSublanguage,
  diagnoseAnyNativeSource,
  summarizeAnyNativeSource,
  sliceNativeSource
} from "../src/native-unified.mjs";

const rootDir=fileURLToPath(new URL("..",import.meta.url));
const cliPath=path.join(rootDir,"src/cli.mjs");
const mcpEntry=path.join(rootDir,"src/mcp-stdio.mjs");

test("detectNativeSublanguage and diagnoseAnyNativeSource support all 5 GS sublanguages",async()=>{
  const cases=[
    ["examples/native-wallet.gs","pure",false],
    ["examples/native-ledger-app.gs","presentation",true],
    ["examples/native-ledger-state.gs","state",true],
    ["examples/native-tensor.gs","tensor",false],
    ["examples/native-logistics-relations.gs","relations",false],
    ["examples/native-physical.gs","physical",false]
  ];
  for(const [rel,expected,verify] of cases){
    const src=readFileSync(path.join(rootDir,rel),"utf8");
    assert.equal(detectNativeSublanguage(src),expected,rel);
    const res=await diagnoseAnyNativeSource(src,{verify,solver:"native"});
    assert.equal(res.sublanguage,expected,rel);
    assert.equal(res.ok,true,`${rel}: ${JSON.stringify(res.diagnostics)}`);
    assert.ok(res.semanticHash,rel);
    if(verify)assert.equal(res.verification.status,"proven",rel);
  }
});

test("multi-file prelude composition compiles selfhost modules and remaps error lines locally",async()=>{
  const lex=readFileSync(path.join(rootDir,"src/selfhost/lexical.gs"),"utf8");
  const pg=readFileSync(path.join(rootDir,"src/selfhost/parser-graph.gs"),"utf8");

  const okRes=await diagnoseAnyNativeSource(pg,{preludeSources:[lex]});
  assert.equal(okRes.ok,true,JSON.stringify(okRes.diagnostics));
  assert.equal(okRes.preludeCount,1);

  // Introduce a local error on line 2 of target and verify line:column is remapped to target (not prelude)
  const brokenTarget="fn local_ok(x:int)->int = x + 1;\nfn local_bad(x:int)->int = missing_sym + x;";
  const errRes=await diagnoseAnyNativeSource(brokenTarget,{preludeSources:[lex]});
  assert.equal(errRes.ok,false);
  assert.equal(errRes.diagnostics[0].location.line,2);
  assert.equal(errRes.diagnostics[0].code,"unknown_symbol");

  // Division `/` triggers clear dialect_syntax hint about GS total integer ring
  const divRes=await diagnoseAnyNativeSource("fn half(x:int)->int = x / 2;");
  assert.equal(divRes.ok,false);
  assert.equal(divRes.diagnostics[0].code,"dialect_syntax");
  assert.match(divRes.diagnostics[0].hint,/total ring/i);
});

test("Wave 3 autoFix handles pure single-assignment blocks, else-if chains, and Python booleans without mutating imperative code",()=>{
  // 1. Pure single-assignment block with const + return
  const blockSrc="function net(amount:number, fee:number)->number = { const gross = amount - fee; return gross > 0 ? gross : 0; };";
  const r1=autoFixNativeSource(blockSrc);
  assert.equal(r1.ok,true,JSON.stringify(r1.error?.message));
  assert.ok(r1.fixes.some(f=>f.kind==="pure-block-to-let"));

  // 2. Multi-clause if / else if / else chain
  const elseIfSrc="fn tier(x:int)->int = if (x < 10) 1 else if (x < 100) 2 else 3;";
  const r2=autoFixNativeSource(elseIfSrc);
  assert.equal(r2.ok,true,JSON.stringify(r2.error?.message));

  // 3. Python boolean keywords (and / or / not)
  const pyBoolSrc="def allowed(a:bool, b:bool, c:bool)->bool = not a and (b or c);";
  const r3=autoFixNativeSource(pyBoolSrc);
  assert.equal(r3.ok,true,JSON.stringify(r3.error?.message));
  assert.ok(r3.fixes.some(f=>f.kind==="boolean-keyword"));

  // 4. Imperative mutation block MUST NOT be speculatively auto-fixed
  const impSrc="fn mut_bad(x:int)->int = { let y = x; y = y + 1; return y; };";
  const r4=autoFixNativeSource(impSrc);
  assert.equal(r4.ok,false);
});

test("summarizeAnyNativeSource achieves 100% coverage (0 skipped) across all examples/, src/selfhost/, and src/stdlib/ .gs files",()=>{
  const dirs=["examples","src/selfhost","src/stdlib"];
  let total=0;
  const failed=[];
  for(const d of dirs){
    const fullDir=path.join(rootDir,d);
    for(const f of readdirSync(fullDir).filter(x=>x.endsWith(".gs"))){
      total++;
      const src=readFileSync(path.join(fullDir,f),"utf8");
      const out=summarizeAnyNativeSource(src);
      if(!out.ok)failed.push(`${d}/${f}: ${out.error}`);
    }
  }
  assert.ok(total>=75,`Expected >=75 .gs files, got ${total}`);
  assert.deepEqual(failed,[],"All repository .gs files must be outlined without skipping");
});

test("sliceNativeSource, CLI native-slice, and MCP gs_native_diagnose sliceTargets achieve >85% compression on large selfhost modules",async()=>{
  const x86Path=path.join(rootDir,"src/selfhost/x86-codegen.gs");
  const x86Src=readFileSync(x86Path,"utf8");
  const out=summarizeAnyNativeSource(x86Src);
  const targetName=out.functions[Math.floor(out.functions.length/2)].name;

  const sliced=sliceNativeSource(x86Src,[targetName],{depth:1});
  assert.equal(sliced.ok,true);
  assert.ok(sliced.omittedFunctions>50);
  assert.ok(sliced.metrics.compressionPct>85,`Expected >85% slice compression, got ${sliced.metrics.compressionPct}%`);

  const cliSliced=JSON.parse(execFileSync(process.execPath,[cliPath,"native-slice",x86Path,"--target",targetName,"--depth","1"],{encoding:"utf8"}));
  assert.equal(cliSliced.ok,true);
  assert.equal(cliSliced.metrics.sliceBytes,sliced.metrics.sliceBytes);

  const client=new Client({name:"gs-code-unified-mcp-test",version:"1.0.0"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[mcpEntry,"--native",path.join(rootDir,"examples/native-wallet.gs")]}));
  try{
    const mcpRes=await client.callTool({name:"gs_native_diagnose",arguments:{
      source:x86Src,sliceTargets:[targetName],sliceDepth:1
    }});
    assert.notEqual(mcpRes.isError,true,JSON.stringify(mcpRes));
    assert.equal(mcpRes.structuredContent.schema,"gs-code/native-slice-v1");
    assert.equal(mcpRes.structuredContent.ok,true);
    assert.equal(mcpRes.structuredContent.metrics.sliceBytes,sliced.metrics.sliceBytes);
  }finally{
    await client.close();
  }
});
