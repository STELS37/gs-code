// Reproducible component-level incremental benchmark; all generated sources
// are temporary, and every measured incremental graph is compared to cold analysis.
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {performance} from "node:perf_hooks";
import assert from "node:assert/strict";
import {engine} from "../src/graph.mjs";

const count=Number(process.argv[2]??50),rounds=Number(process.argv[3]??3);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(rounds)||rounds<1)
  throw new Error("Usage: node scripts/benchmark-incremental.mjs [files-per-component] [rounds]");
const root=mkdtempSync(path.join(tmpdir(),"gs-code-bench-"));
const json=(filename,value)=>writeFileSync(filename,JSON.stringify(value));
const measure=fn=>{const start=performance.now();const value=fn();return {value,ms:performance.now()-start};};
const median=xs=>{const s=[...xs].sort((a,b)=>a-b);return (s[Math.floor((s.length-1)/2)]+s[Math.ceil((s.length-1)/2)])/2;};
const report=xs=>Number(median(xs).toFixed(2));
try {
  const components=[];
  for(const provider of ["typescript","python"])for(const label of ["a","b"]) {
    const id=provider+"-"+label,dir=path.join(root,id);
    mkdirSync(dir);
    components.push({id,manifest:id+"/gs-code.json"});
    const files=[];
    for(let i=0;i<count;i++) {
      const file="module"+i+(provider==="typescript"?".ts":".py");
      files.push(file);
      const source=provider==="typescript"?
        (i?'import {value'+(i-1)+'} from "./module'+(i-1)+'";\n':'')+
          'export function value'+i+'(n: number): number { return '+(i?'value'+(i-1)+'(n)':'n')+' + 1; }\n':
        (i?'from module'+(i-1)+' import value'+(i-1)+'\n':'')+
          'def value'+i+'(n):\n    return '+(i?'value'+(i-1)+'(n)':'n')+' + 1\n';
      writeFileSync(path.join(dir,file),source);
    }
    if(provider==="typescript")json(path.join(dir,"tsconfig.json"),{compilerOptions:{strict:true,noEmit:true,types:[],target:"ES2022"},files});
    json(path.join(dir,"gs-code.json"),{schema:"gs-code/project-v1",provider,
      target:provider==="typescript"?"tsconfig.json":".",...(provider==="python"?{options:{files}}:{})});
  }
  const manifest=path.join(root,"gs-code.json");
  json(manifest,{schema:"gs-code/workspace-v1",components});
  const pythonEdit=path.join(root,"python-a","module0.py"),tsEdit=path.join(root,"typescript-a","module0.ts");
  const tsLeafEdit=path.join(root,"typescript-a","module"+(count-1)+".ts");
  const originalPy=readFileSync(pythonEdit,"utf8"),originalTs=readFileSync(tsEdit,"utf8"),
    originalLeaf=readFileSync(tsLeafEdit,"utf8");
  const session=engine.createCaptureSession();
  const initial=measure(()=>session.captureManifest(manifest));
  const results={unchanged:[],pythonEdit:[],typescriptEdit:[],typescriptLeafEdit:[]};
  const run=(label,expectedAnalyzed,expectedReused)=>{
    const incremental=measure(()=>session.captureManifest(manifest));
    const cold=measure(()=>engine.captureManifest(manifest));
    assert.equal(incremental.value.graph.snapshotHash,cold.value.graph.snapshotHash);
    assert.deepEqual(incremental.value.sources,cold.value.sources);
    assert.equal(incremental.value.analysis.analyzed,expectedAnalyzed);
    assert.equal(incremental.value.analysis.reused,expectedReused);
    results[label].push({incrementalMs:incremental.ms,coldMs:cold.ms,analyzed:expectedAnalyzed,reused:expectedReused,providerDetails:incremental.value.analysis.providerDetails});
  };
  for(let round=0;round<rounds;round++) {
    run("unchanged",0,4);
    writeFileSync(pythonEdit,originalPy.replace("+ 1","+ "+(round+2)));
    run("pythonEdit",1,3);
    writeFileSync(tsEdit,originalTs.replace("+ 1","+ "+(round+2)));
    run("typescriptEdit",1,3);
    writeFileSync(tsLeafEdit,originalLeaf.replace("+ 1","+ "+(round+100)));
    run("typescriptLeafEdit",1,3);
    assert.equal(results.typescriptLeafEdit.at(-1).providerDetails[0].analyzedSemanticFiles,1);
    assert.equal(results.typescriptLeafEdit.at(-1).providerDetails[0].reusedSemanticFiles,count-1);
  }
  const summary=Object.fromEntries(Object.entries(results).map(([label,rows])=>{
    const incrementalMs=report(rows.map(r=>r.incrementalMs)),coldMs=report(rows.map(r=>r.coldMs));
    return [label,{incrementalMs,coldMs,speedup:Number((coldMs/incrementalMs).toFixed(2)),
      analyzed:rows[0].analyzed,reused:rows[0].reused,providerDetails:rows.map(r=>r.providerDetails)}];
  }));
  console.log(JSON.stringify({schema:"gs-code/incremental-benchmark-v1",files:count*4,components:4,
    nodes:initial.value.graph.nodes.length,edges:initial.value.graph.edges.length,rounds,
    initialMs:Number(initial.ms.toFixed(2)),summary,parity:"all incremental snapshots match cold analysis"},null,2));
} finally {rmSync(root,{recursive:true,force:true});}
