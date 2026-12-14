import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {engine} from "../src/graph.mjs";
import {catalogFromCoverage} from "../src/coverage-catalog.mjs";
import {prioritizeTests} from "../src/verification-priority.mjs";
import {compare} from "../src/change.mjs";

const manifest=fileURLToPath(new URL("../examples/http-wallet/gs-code.json",import.meta.url));
const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
test("coverage lines bind to declarations across languages; stale evidence is rejected",t=>{
  const graph=engine.captureManifest(manifest).graph;
  const hash=file=>graph.inputs.find(i=>i.file===file).hash;
  const py={file:"backend/ledger.py",hash:hash("backend/ledger.py"),lines:[2,2]};
  const ts={file:"frontend/view.ts",hash:hash("frontend/view.ts"),lines:[5]};
  const receipt={schema:"gs-code/test-coverage-v1",snapshotHash:graph.snapshotHash,tests:[
    {id:"two-languages",files:[py,ts]},{id:"no-evidence",files:[]}
  ]};
  const catalog=catalogFromCoverage(graph,receipt);
  const targets=catalog.tests.find(t=>t.id==="two-languages").targets;
  assert.ok(targets.some(t=>t.file===py.file&&t.name==="balance"));
  assert.ok(targets.some(t=>t.file===ts.file&&t.name==="renderBalance"));
  assert.deepEqual(catalog.tests.find(t=>t.id==="no-evidence").targets,[]);
  assert.throws(()=>catalogFromCoverage(graph,{...receipt,snapshotHash:"0".repeat(64)}),/snapshot/);
  for(const invalid of [{...py,hash:"wrong"},{...py,lines:[999]},{...py,file:"absent.py"}])
    assert.throws(()=>catalogFromCoverage(graph,{...receipt,tests:[{id:"bad",files:[invalid]}]}));
  const dir=mkdtempSync(path.join(tmpdir(),"gs-code-test-catalog-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const write=(name,value)=>{const f=path.join(dir,name);writeFileSync(f,JSON.stringify(value));return f;};
  const g=write("graph.json",graph),r=write("coverage.json",receipt),c=write("catalog.json",catalog);
  const run=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,...args],{encoding:"utf8",maxBuffer:16*1024*1024}));
  assert.deepEqual(run("test-catalog",g,r),catalog);
  assert.deepEqual(run("test-plan",g,g,c),prioritizeTests(graph,graph,compare(graph,graph),catalog));
});
