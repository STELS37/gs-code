import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,cpSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {observeWallet} from "../examples/wallet/observe.mjs";
import {verifyBehavior} from "../src/contracts.mjs";
import {compare} from "../src/change.mjs";

const example=fileURLToPath(new URL("../examples/wallet/",import.meta.url));
const oracle=JSON.parse(readFileSync(path.join(example,"oracle.json"),"utf8"));
test("actual compiled wallet passes independent declared scenarios; regression yields concrete counterexamples",()=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-code-behavior-"));
  try {
    const root=path.join(dir,"wallet");
    cpSync(example,root,{recursive:true});
    const config=path.join(root,"tsconfig.json");
    const a=observeWallet(config);
    assert.equal(verifyBehavior(a.graph,a.graph,oracle,a.receipt,a.receipt).status,"passed");
    writeFileSync(path.join(root,"ledger.ts"),
      'export function debit(balance:number,amount:number):number { if(amount<0||amount>balance) throw new Error("invalid debit"); return balance+amount; }');
    const b=observeWallet(config);
    const diff=compare(a.graph,b.graph);
    assert.ok(diff.graphAffectedFiles.includes("view.ts"));
    const report=verifyBehavior(a.graph,b.graph,oracle,a.receipt,b.receipt);
    assert.equal(report.status,"failed");
    assert.deepEqual(report.failures,["debit-positive","preview-reflects-transfer"]);
    const c=report.cases.find(x=>x.id==="preview-reflects-transfer");
    assert.equal(c.expectedAfter.value,"70");
    assert.equal(c.observedAfter.value,"130");
    const missing={...b.receipt,scenarios:b.receipt.scenarios.filter(s=>s.id!=="debit-positive")};
    assert.equal(verifyBehavior(a.graph,b.graph,oracle,a.receipt,missing).status,"failed");
    const absent={...a.receipt,scenarios:[]};
    assert.equal(verifyBehavior(a.graph,a.graph,oracle,a.receipt,absent).status,"incomplete");
    assert.throws(()=>verifyBehavior(a.graph,b.graph,oracle,a.receipt,a.receipt),/snapshot/);
    const forged={...a.graph,snapshotHash:"0".repeat(64)};
    assert.throws(()=>compare(forged,b.graph),/fingerprint/);
    const changed={...oracle,scenarios:oracle.scenarios.map(s=>s.id==="debit-positive"?{...s,after:{kind:"return",value:130}}:s.id==="preview-reflects-transfer"?{...s,after:{kind:"return",value:"130"}}:s)};
    assert.equal(verifyBehavior(a.graph,b.graph,changed,a.receipt,b.receipt).status,"passed");
    const wrongBaseline={...oracle,scenarios:oracle.scenarios.map(s=>s.id==="debit-positive"?{...s,before:{kind:"return",value:999}}:s)};
    assert.equal(verifyBehavior(a.graph,a.graph,wrongBaseline,a.receipt,a.receipt).status,"failed");
  } finally {rmSync(dir,{recursive:true,force:true});}
});
