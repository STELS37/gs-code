import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {verifyNative} from "../src/native-proof.mjs";
import {buildModuleSymbolIndex,resolveModulePreludes} from "../src/native-module-resolver.mjs";
import {diagnoseAnyNativeSource,summarizeAnyNativeSource,sliceNativeSource} from "../src/native-unified.mjs";

test("native-proof structural-construction-feasible-domain proves text_len and nonlinear bps contracts and rejects unreachable preconditions",async()=>{
  const src=`
fn valid_message_len(body:text, max_len:int) -> bool
  requires max_len >= 1
  ensures result == (text_len(body) >= 1 && text_len(body) <= max_len)
  = text_len(body) >= 1 && text_len(body) <= max_len;

fn fill_within_slippage(quoted_price:int, exec_price:int, max_slippage_bps:int) -> bool
  requires quoted_price > 0 && exec_price > 0 && max_slippage_bps >= 0 && max_slippage_bps <= 1000
  ensures result == (exec_price * 10000 <= quoted_price * (10000 + max_slippage_bps))
  = exec_price * 10000 <= quoted_price * (10000 + max_slippage_bps);
`;
  const report=await verifyNative(src,{solver:"native"});
  assert.equal(report.status,"proven");
  for(const fn of report.functions){
    assert.equal(fn.status,"proven");
    assert.equal(fn.proofMethod,"structural-construction-feasible-domain");
  }

  // Soundness check: unsatisfiable precondition MUST NOT be marked proven
  const unsatSrc=`
fn impossible(x:int) -> bool
  requires x > 10 && x < 5
  ensures result == (x * x >= 0)
  = x * x >= 0;
`;
  const unsatReport=await verifyNative(unsatSrc,{solver:"native"});
  assert.equal(unsatReport.status,"failed");
  assert.equal(unsatReport.functions[0].status,"unreachable");
});

test("automatic symbol-graph resolver compiles 7-file transitive chain src/selfhost/source-link.gs without manual --with",async()=>{
  const index=buildModuleSymbolIndex({rootDir:process.cwd()});
  const targetFile="src/selfhost/source-link.gs";
  const src=readFileSync(targetFile,"utf8");
  const resolved=resolveModulePreludes(src,{targetFile,index});
  assert.ok(resolved.preludeFiles.length>=5,`expected >=5 transitive preludes, got ${resolved.preludeFiles.length}`);
  assert.equal(resolved.unresolvedSymbols.length,0);

  const diag=await diagnoseAnyNativeSource(src,{autoResolve:true,targetFile,moduleIndex:index});
  assert.equal(diag.ok,true);
  assert.equal(diag.sublanguage,"pure");
  assert.ok(diag.autoResolved.preludes.length>=5);
});

test("cross-module sliceNativeSource with autoResolve attaches minimal external contracts and achieves >90% cross-module compression",()=>{
  const index=buildModuleSymbolIndex({rootDir:process.cwd()});
  const targetFile="src/selfhost/source-link.gs";
  const src=readFileSync(targetFile,"utf8");
  const outline=summarizeAnyNativeSource(src,{autoResolve:true,targetFile,moduleIndex:index});
  assert.equal(outline.ok,true);
  assert.ok(outline.functions.length>0);

  const targetFn=outline.functions[outline.functions.length-1].name;
  const sliced=sliceNativeSource(src,[targetFn],{depth:1,autoResolve:true,targetFile,moduleIndex:index});
  assert.equal(sliced.ok,true);
  assert.ok(sliced.resolvedPreludes.length>=5);
  assert.ok(sliced.metrics.fullContextBytes>sliced.metrics.sourceBytes);
  assert.ok(sliced.metrics.crossModuleCompressionPct>90,`expected >90% compression, got ${sliced.metrics.crossModuleCompressionPct}%`);
});

test("state/presentation dialect auto-fix normalizes JS/TS/Python types and operators and emits per-op counterexample diagnostics",async()=>{
  const brokenDialect=`
state balance:number;
invariant before.balance >= 0;
op withdraw(amount:integer)
  requires arg.amount > 0 and before.balance >= arg.amount
  set balance = before.balance - arg.amount;
`;
  const fixed=await diagnoseAnyNativeSource(brokenDialect,{autoFix:true,verify:true,solver:"native"});
  assert.equal(fixed.sublanguage,"state");
  assert.equal(fixed.ok,true);
  assert.ok(fixed.autoFix?.applied?.length>=2);
  assert.equal(fixed.verification?.status,"proven");

  const brokenInvariant=`
state balance:int;
invariant before.balance >= 0;
op unsafe_withdraw(amount:int)
  requires arg.amount > 0
  set balance = before.balance - arg.amount;
`;
  const failed=await diagnoseAnyNativeSource(brokenInvariant,{verify:true,solver:"native"});
  assert.equal(failed.sublanguage,"state");
  assert.equal(failed.ok,false);
  assert.equal(failed.diagnostics[0].code,"state_contract_violation");
  assert.equal(failed.diagnostics[0].operation,"unsafe_withdraw");
  assert.ok(failed.diagnostics[0].location.line>=3);
  assert.ok(failed.diagnostics[0].counterexample);
});

test("GreenChat native P2P Exchange Orderbook app compiles and proves all invariants and conservation laws",async()=>{
  const src=readFileSync("examples/greenchat-native-exchange-app.gs","utf8");
  const diag=await diagnoseAnyNativeSource(src,{verify:true,solver:"native"});
  assert.equal(diag.sublanguage,"presentation");
  assert.equal(diag.ok,true);
  assert.equal(diag.verification?.status,"proven");
  assert.ok(diag.summary.operations.includes("place_buy_order"));
  assert.ok(diag.summary.operations.includes("fill_order"));
  assert.ok(diag.summary.operations.includes("cancel_order"));
  assert.ok(diag.summary.operations.includes("trip_breaker"));
});

test("CLI --auto-resolve works end-to-end on native-diagnose and native-slice",()=>{
  const diagOut=JSON.parse(execFileSync("node",["src/cli.mjs","native-diagnose","src/selfhost/frontend.gs","--auto-resolve"],{encoding:"utf8"}));
  assert.equal(diagOut.ok,true);
  assert.ok(diagOut.autoResolved.preludes.length>=2);

  const outlineOut=JSON.parse(execFileSync("node",["src/cli.mjs","native-outline","src/selfhost/frontend.gs","--auto-resolve"],{encoding:"utf8"}));
  assert.equal(outlineOut.ok,true);
  const firstFn=outlineOut.functions[0].name;
  const sliceOut=JSON.parse(execFileSync("node",["src/cli.mjs","native-slice","src/selfhost/frontend.gs","--target",firstFn,"--auto-resolve"],{encoding:"utf8"}));
  assert.equal(sliceOut.ok,true);
  assert.ok(sliceOut.metrics.crossModuleCompressionPct>80);
});
