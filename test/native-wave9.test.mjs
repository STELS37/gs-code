import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  diagnoseAnyNativeSource,
  sliceNativeSource,
  verifyNativeProject
} from "../src/native-unified.mjs";
import {UnifiedProofCache} from "../src/native-unified-cache.mjs";
import {repairNativeComposeSource} from "../src/native-compose-repair.mjs";

const EXAMPLES=path.resolve(process.cwd(),"examples");

test("Wave 9: semantic-hash proof cache accelerates repeated verification and invalidates on semantic change",async()=>{
  const cache=new UnifiedProofCache();
  const pureSrc=`
    fn clamp_fee(amount:int, fee:int)->int
      requires amount >= 0 && fee >= 0 && fee <= amount
      ensures result >= 0 && result <= amount
      = amount - fee;
  `;

  // Cold miss
  const r1=await diagnoseAnyNativeSource(pureSrc,{verify:true,solver:"native",cache:true,proofCache:cache});
  assert.equal(r1.ok,true);
  assert.equal(r1.cacheHit,false);
  assert.equal(r1.verification.status,"proven");

  // Warm hit
  const r2=await diagnoseAnyNativeSource(pureSrc,{verify:true,solver:"native",cache:true,proofCache:cache});
  assert.equal(r2.ok,true);
  assert.equal(r2.cacheHit,true);
  assert.equal(r2.verification.status,"proven");

  // Semantic mutation must invalidate cache and catch contract violation
  const brokenSrc=`
    fn clamp_fee(amount:int, fee:int)->int
      requires amount >= 0 && fee >= 0
      ensures result >= 0
      = amount - fee;
  `;
  const r3=await diagnoseAnyNativeSource(brokenSrc,{verify:true,solver:"native",cache:true,proofCache:cache});
  assert.equal(r3.ok,false);
  assert.equal(r3.cacheHit,false);

  // Disk persistence round-trip
  const tmpDir=mkdtempSync(path.join(os.tmpdir(),"gs-wave9-cache-"));
  try{
    const cacheFile=path.join(tmpDir,"proof-cache.json");
    const saved=cache.saveToFile(cacheFile);
    assert.equal(saved.ok,true);
    assert.ok(saved.entries>=1);

    const restored=new UnifiedProofCache();
    const loaded=restored.loadFromFile(cacheFile);
    assert.equal(loaded.ok,true);
    assert.equal(loaded.loaded,saved.entries);

    const r4=await diagnoseAnyNativeSource(pureSrc,{verify:true,solver:"native",cache:true,proofCache:restored});
    assert.equal(r4.ok,true);
    assert.equal(r4.cacheHit,true);
  }finally{
    rmSync(tmpDir,{recursive:true,force:true});
  }
});

test("Wave 9: cross-component WP auto-repair & minimal guard pruning for compose; applications",async()=>{
  const tmpDir=mkdtempSync(path.join(os.tmpdir(),"gs-wave9-compose-"));
  try{
    const treasuryFile=path.join(tmpDir,"treasury.gs");
    const escrowFile=path.join(tmpDir,"escrow.gs");
    const appFile=path.join(tmpDir,"app.gs");

    // Deliberately missing `before.available >= arg.amount` guard on `allocate`!
    writeFileSync(treasuryFile,`
state available:int = 1000;
state reserve:int = 200;
invariant before.available >= 0;
invariant before.reserve >= 0;
op allocate(amount:int)
  requires arg.amount >= 0
  set available = before.available - arg.amount
  set reserve = before.reserve + arg.amount
  ensures after.available + after.reserve == before.available + before.reserve;
`,"utf8");

    writeFileSync(escrowFile,`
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
use treasury "treasury.gs";
use escrow "escrow.gs";
share balance = treasury.available, escrow.funded;
flow fund_deal(amount:int)
  call treasury.allocate
  call escrow.lock_deal
  ensures after.balance + after.treasury__reserve == before.balance + before.treasury__reserve
  ensures after.escrow__locked == before.escrow__locked + arg.amount;
`;
    writeFileSync(appFile,composeSrc,"utf8");

    const diag=await diagnoseAnyNativeSource(composeSrc,{
      verify:true,
      repair:true,
      solver:"native",
      targetFile:appFile,
      cache:false
    });

    assert.equal(diag.sublanguage,"compose");
    assert.equal(diag.ok,false);
    assert.ok(diag.repair,"expected compose repair object");
    assert.equal(diag.repair.status,"repaired");
    assert.equal(diag.repair.verification.status,"proven");
    assert.ok(diag.repair.componentPatches.treasury,"expected patch for treasury component");
    assert.equal(diag.repair.componentPatches.treasury.addedGuards.length,1);
    assert.match(diag.repair.componentPatches.treasury.addedGuards[0],/before\.available >= arg\.amount/);
  }finally{
    rmSync(tmpDir,{recursive:true,force:true});
  }
});

test("Wave 9: 3-component GreenChat full atomic stack (Wallet + Treasury + Escrow) proves natively & slices cleanly",async()=>{
  const fullPath=path.join(EXAMPLES,"greenchat-native-full-compose.gs");
  const src=readFileSync(fullPath,"utf8");
  const cache=new UnifiedProofCache();

  const d1=await diagnoseAnyNativeSource(src,{
    verify:true,
    solver:"native",
    targetFile:fullPath,
    cache:true,
    proofCache:cache
  });
  assert.equal(d1.sublanguage,"compose");
  assert.equal(d1.ok,true);
  assert.equal(d1.cacheHit,false);
  assert.equal(d1.verification.status,"proven");
  assert.equal(d1.summary.logicalFields,6);
  assert.equal(d1.summary.physicalFields,4);
  assert.ok(d1.summary.operations.includes("fund_deal"));
  assert.ok(d1.summary.operations.includes("top_up_and_fund"));

  // Second check hits proof cache
  const d2=await diagnoseAnyNativeSource(src,{
    verify:true,
    solver:"native",
    targetFile:fullPath,
    cache:true,
    proofCache:cache
  });
  assert.equal(d2.ok,true);
  assert.equal(d2.cacheHit,true);

  // Slice single flow
  const sl=sliceNativeSource(src,["top_up_and_fund"]);
  assert.equal(sl.ok,true);
  assert.equal(sl.sublanguage,"compose");
  assert.ok(sl.includedUses.includes("wallet"));
  assert.ok(sl.includedUses.includes("treasury"));
  assert.ok(sl.includedUses.includes("escrow"));
  assert.equal(sl.omittedFlows,1);
  assert.ok(sl.metrics.compressionPct>40);
});

test("Wave 9: verifyNativeProject audits GreenChat native suite with cold->warm proof-cache speedup",async()=>{
  const files=[
    "greenchat-native-core.gs",
    "greenchat-native-exchange-app.gs",
    "greenchat-native-escrow-chat-app.gs",
    "greenchat-native-channels-relations.gs",
    "greenchat-native-risk-scoring.gs",
    "greenchat-native-governance-app.gs",
    "greenchat-native-notifications-app.gs",
    "greenchat-native-settlement-physical.gs",
    "greenchat-native-treasury-component.gs",
    "greenchat-native-escrow-component.gs",
    "greenchat-native-wallet-component.gs",
    "greenchat-native-commerce-compose.gs",
    "greenchat-native-full-compose.gs"
  ].map(f=>path.join(EXAMPLES,f));

  const cache=new UnifiedProofCache();
  const cold=await verifyNativeProject(files,{verify:true,solver:"native",cache:true,proofCache:cache});
  assert.equal(cold.totalFiles,files.length);
  assert.equal(cold.passedCount,files.length);
  assert.equal(cold.failedCount,0);
  assert.equal(cold.cacheHits,0);
  assert.ok(cold.provenCount>=9);

  const warm=await verifyNativeProject(files,{verify:true,solver:"native",cache:true,proofCache:cache});
  assert.equal(warm.passedCount,files.length);
  assert.equal(warm.failedCount,0);
  assert.equal(warm.cacheHits,cold.provenCount);
  assert.ok(warm.elapsedMs<cold.elapsedMs,"expected warm cached audit to be faster than cold");
});
