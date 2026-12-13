import test from "node:test";
import assert from "node:assert/strict";
import {cpSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {compileContract,contractRequest,contractReceipt,verifyContract} from "../src/contracts.mjs";
import {observeContractWallet} from "../examples/contracts/observe.mjs";
import {compare} from "../src/change.mjs";
import {assessContractChange,resolveBindings} from "../src/assessment.mjs";

const examples=fileURLToPath(new URL("../examples/",import.meta.url));
const wallet=JSON.parse(readFileSync(path.join(examples,"contracts/wallet.json"),"utf8"));
const literal=value=>({op:"literal",value});
const binary=(op,a,b)=>({op,args:[a,b]});
const ret=value=>({kind:"return",value});
const simple=(before,options={})=>({schema:"gs-code/contract-v1",operations:[{
  id:"example",inputs:[],resultType:"int",before,...options
}]});

test("contract compilation is deterministic; runner receives only input cases",()=>{
  const p=compileContract(wallet);
  assert.equal(p.cases.length,64);
  assert.deepEqual(p,compileContract(JSON.parse(JSON.stringify(wallet))));
  assert.equal(new Set(p.cases.map(c=>c.id)).size,64);
  const r=contractRequest(p);
  assert.equal(r.planHash,p.planHash);
  assert.ok(r.cases.every(c=>Object.keys(c).sort().join(",")==="args,id,operation"));
  r.cases[0].args.amount=9000;
  assert.notEqual(p.cases[0].args.amount,9000);
  assert.throws(()=>contractRequest({...p,planHash:"0".repeat(64)}),/fingerprint/);
  assert.throws(()=>compileContract(wallet,{maxCases:63}),/budget/);
});
test("contract IR rejects type errors, duplicate domains, unknown operators and integer overflow",()=>{
  assert.throws(()=>compileContract(simple(ret(literal(false)))),/expects int/);
  assert.throws(()=>compileContract(simple(ret({op:"var",name:"unknown"}))),/Unknown contract variable/);
  assert.throws(()=>compileContract(simple(ret(binary("eval",literal(1),literal(2))))),/Unknown contract operator/);
  assert.throws(()=>compileContract(simple(ret(binary("add",literal(Number.MAX_SAFE_INTEGER),literal(1))))),/overflow/);
  const duplicate=structuredClone(wallet);duplicate.operations[0].inputs[0].values=[0,0];
  assert.throws(()=>compileContract(duplicate),/Duplicate domain value/);
  const duplicateOperation=structuredClone(wallet);duplicateOperation.operations.push(duplicateOperation.operations[0]);
  assert.throws(()=>compileContract(duplicateOperation),/duplicate contract operation/);
  const conditional={op:"if",when:literal(true),then:literal(7),else:binary("add",literal(Number.MAX_SAFE_INTEGER),literal(1))};
  assert.equal(compileContract(simple(ret(conditional))).cases[0].before.value,7);
  assert.throws(()=>compileContract(simple(ret({...conditional,else:literal("seven")}))),/if branches/);
});
test("one contract checks real TypeScript and Python implementations and catches seeded regressions",()=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-code-contracts-"));
  try {
    const ts=path.join(dir,"typescript"),py=path.join(dir,"python");
    cpSync(path.join(examples,"wallet"),ts,{recursive:true});
    cpSync(path.join(examples,"python-wallet"),py,{recursive:true});
    const plan=compileContract(wallet);
    const a=observeContractWallet(ts,"typescript",plan);
    const b=observeContractWallet(py,"python",plan);
    const baseline=verifyContract(a.graph,b.graph,wallet,a.receipt,b.receipt);
    assert.equal(baseline.status,"passed");
    assert.equal(baseline.caseCount,64);
    assert.ok(baseline.cases.every(c=>c.baselineStatus==="passed"&&c.candidateStatus==="passed"));
    const tsBindings=JSON.parse(readFileSync(path.join(ts,"contract-bindings.json"),"utf8"));
    const pyBindings=JSON.parse(readFileSync(path.join(py,"contract-bindings.json"),"utf8"));
    assert.equal(assessContractChange(a.graph,b.graph,wallet,a.receipt,b.receipt,tsBindings,pyBindings).status,"passed");
    assert.equal(assessContractChange(a.graph,b.graph,wallet,a.receipt,b.receipt,tsBindings).status,"incomplete");
    const missing=structuredClone(pyBindings);missing.operations.pop();
    assert.deepEqual(assessContractChange(b.graph,b.graph,wallet,b.receipt,b.receipt,missing).unresolved,["wallet.preview"]);
    const badBinding=structuredClone(pyBindings);badBinding.operations[0].targets[0].name="absent";
    assert.equal(resolveBindings(b.graph,wallet,badBinding)[0].targets[0].status,"missing");
    const duplicateBinding=structuredClone(pyBindings);duplicateBinding.operations.push(duplicateBinding.operations[0]);
    assert.throws(()=>resolveBindings(b.graph,wallet,duplicateBinding),/duplicate binding/);

    const file=path.join(py,"ledger.py"),original=readFileSync(file,"utf8");
    const mutations=[
      ["arithmetic",original.replace("balance - amount","balance + amount")],
      ["boundary",original.replace("amount > balance","amount >= balance")],
      ["negative-input",original.replace("amount < 0 or amount > balance","amount > balance")],
    ];
    for(const [name,source] of mutations) {
      assert.notEqual(source,original);
      writeFileSync(file,source);
      const changed=observeContractWallet(py,"python",plan);
      const report=verifyContract(b.graph,changed.graph,wallet,b.receipt,changed.receipt);
      assert.equal(report.status,"failed",name);
      assert.ok(report.failures.length>0,name);
      const bad=report.cases.filter(c=>c.candidateStatus==="failed");
      assert.ok(bad.some(c=>c.operation==="wallet.preview"),name);
      assert.ok(bad.every(c=>c.args&&c.expectedAfter&&c.observedAfter),name);
      assert.ok(compare(b.graph,changed.graph).graphAffectedFiles.includes("view.py"));
      const assessment=assessContractChange(b.graph,changed.graph,wallet,b.receipt,changed.receipt,pyBindings);
      assert.equal(assessment.status,"failed");
      const op=assessment.operations.find(o=>o.id==="wallet.preview");
      assert.ok(op.failedCases.length);
      const sourcePath=op.after.targets[0].paths[0].path;
      assert.deepEqual(sourcePath.map(s=>s.node.name),["debit","transfer","preview"]);
      assert.ok(sourcePath.slice(1).every(s=>s.edge.kind==="calls"&&s.edge.evidence.length));

    }
    const tsfile=path.join(ts,"view.ts");
    writeFileSync(tsfile,readFileSync(tsfile,"utf8").replace("String(transfer(balance, amount))","String(transfer(balance, amount) + 1)"));
    const changed=observeContractWallet(ts,"typescript",plan);
    const report=verifyContract(a.graph,changed.graph,wallet,a.receipt,changed.receipt);
    assert.equal(report.status,"failed");
    assert.ok(report.failures.length>0);
    assert.ok(report.cases.filter(c=>c.candidateStatus==="failed").every(c=>c.operation==="wallet.preview"));
    const partial=contractReceipt(a.graph,plan,a.receipt.scenarios.slice(1));
    assert.equal(verifyContract(a.graph,a.graph,wallet,a.receipt,partial).status,"incomplete");
    assert.throws(()=>verifyContract(a.graph,b.graph,wallet,a.receipt,{...b.receipt,planHash:"wrong"}),/contract plan/);
    assert.throws(()=>verifyContract(a.graph,changed.graph,wallet,a.receipt,a.receipt),/source snapshot/);
    const duplicate={...a.receipt,scenarios:[...a.receipt.scenarios,a.receipt.scenarios[0]]};
    assert.throws(()=>verifyContract(a.graph,a.graph,wallet,a.receipt,duplicate),/duplicate/);
    const intended=simple(ret(literal(1)),{after:ret(literal(2))});
    const intendedPlan=compileContract(intended),id=intendedPlan.cases[0].id;
    const old=contractReceipt(a.graph,intendedPlan,[{id,outcome:{kind:"return",value:1}}]);
    const next=contractReceipt(changed.graph,intendedPlan,[{id,outcome:{kind:"return",value:2}}]);
    assert.equal(verifyContract(a.graph,changed.graph,intended,old,next).status,"passed");
  } finally {rmSync(dir,{recursive:true,force:true});}
});
