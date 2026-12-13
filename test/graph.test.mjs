import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {analyze,impact} from "../src/graph.mjs";

const example=fileURLToPath(new URL("../examples/wallet/tsconfig.json",import.meta.url));
test("compiler-derived calls and imports connect the wallet across files",()=>{
  const g=analyze(example);
  assert.equal(g.diagnostics.length,0);
  const id=name=>g.nodes.find(n=>n.name===name).id;
  assert.ok(g.edges.some(e=>e.kind==="calls"&&e.from===id("transfer")&&e.to===id("debit")));
  assert.ok(g.edges.some(e=>e.kind==="calls"&&e.from===id("preview")&&e.to===id("transfer")));
  assert.ok(g.edges.some(e=>e.kind==="imports"&&e.from==="file:transfer.ts"&&e.to==="file:ledger.ts"));
  assert.deepEqual(impact(g,["ledger.ts"]).graphAffectedFiles,["ledger.ts","transfer.ts","view.ts"]);
});
test("snapshot is deterministic",()=>assert.deepEqual(analyze(example),analyze(example)));
test("unknown changed files broaden verification",()=>{
  const r=impact(analyze(example),["deleted.ts"]);
  assert.equal(r.verificationScope,"full-project");
  assert.deepEqual(r.unknownFiles,["deleted.ts"]);
  assert.deepEqual(r.verificationFiles,["ledger.ts","transfer.ts","view.ts"]);
});
test("dynamic dispatch is exposed and forces conservative scope",()=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-code-"));
  try {
    writeFileSync(path.join(dir,"tsconfig.json"),JSON.stringify({compilerOptions:{strict:true,types:[],skipLibCheck:true},include:["*.ts"]}));
    writeFileSync(path.join(dir,"a.ts"),"export function run(x: {go(): number}) { return x.go(); }");
    writeFileSync(path.join(dir,"b.ts"),"export const unrelated = 1;");
    const g=analyze(path.join(dir,"tsconfig.json"));
    assert.ok(g.boundaries.some(b=>b.kind==="dispatch"));
    const r=impact(g,["a.ts"]);
    assert.equal(r.verificationScope,"full-project");
    assert.deepEqual(r.verificationFiles,["a.ts","b.ts"]);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
test("compiler errors are surfaced and broaden scope",()=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-code-"));
  try {
    writeFileSync(path.join(dir,"tsconfig.json"),JSON.stringify({compilerOptions:{strict:true,types:[],skipLibCheck:true},include:["*.ts"]}));
    writeFileSync(path.join(dir,"a.ts"),"export const wrong: number = 'x';");
    const g=analyze(path.join(dir,"tsconfig.json"));
    assert.ok(g.diagnostics.some(d=>d.category==="Error"));
    assert.ok(impact(g,["a.ts"]).reasons.includes("compiler errors"));
  } finally {rmSync(dir,{recursive:true,force:true});}
});
