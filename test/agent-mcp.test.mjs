import test from "node:test";
import assert from "node:assert/strict";
import {cpSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {createAgentSession} from "../src/agent-session.mjs";
import {engine} from "../src/graph.mjs";
import {digest} from "../src/snapshot.mjs";

const fixture=fileURLToPath(new URL("../examples/http-wallet/",import.meta.url));
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const contract=JSON.parse(readFileSync(new URL("../examples/contracts/wallet.json",import.meta.url),"utf8"));
const oracle={schema:"gs-code/oracle-v1",scenarios:[{id:"balance",before:{kind:"return",value:70}}]};
function temporaryWorkspace() {
  const dir=mkdtempSync(path.join(tmpdir(),"gs-code-agent-"));
  cpSync(fixture,dir,{recursive:true});
  return {dir,manifest:path.join(dir,"gs-code.json"),ledger:path.join(dir,"backend/ledger.py")};
}
function observation(ledger,snapshotHash) {
  const python=process.env.GS_CODE_HTTP_PYTHON??"python3";
  const value=JSON.parse(execFileSync(python,["-I","-B","-c",
    "import runpy,sys,json; print(json.dumps(runpy.run_path(sys.argv[1])['balance']()))",ledger],
    {encoding:"utf8",timeout:10000}));
  return {schema:"gs-code/observations-v1",snapshotHash,
    scenarios:[{id:"balance",outcome:{kind:"return",value}}]};
}
test("standard MCP client completes a cross-language edit/review/verify cycle against pinned source",async()=>{
  const {dir,manifest,ledger}=temporaryWorkspace();
  const client=new Client({name:"gs-code-independent-test",version:"1.0.0"});
  const call=async(name,args={},error=false)=>{
    const result=await client.callTool({name,arguments:args});
    if(error){assert.equal(result.isError,true,JSON.stringify(result));return result.content;}
    assert.notEqual(result.isError,true,JSON.stringify(result));
    assert.ok(result.structuredContent,JSON.stringify(result));
    return result.structuredContent;
  };
  try {
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--manifest",manifest]}));
    const tools=await client.listTools();
    assert.deepEqual(tools.tools.map(t=>t.name).filter(name=>!name.startsWith("gs_evolution_")).sort(),
      ["gs_changes","gs_checkpoint","gs_code_guide","gs_context","gs_find","gs_migration_plan","gs_migration_preview","gs_migration_verify","gs_plan","gs_refresh","gs_review","gs_source","gs_status","gs_test_plan","gs_trace","gs_verify"]);
    const initial=await call("gs_status");
    const before=initial.current.snapshot;
    const migration=await call("gs_migration_plan",{snapshot:before,limit:10});
    assert.equal(migration.counts.files,4);
    assert.equal(migration.counts.unavailableFiles,0);
    assert.equal(migration.unavailable.total,0);
    assert.equal(typeof migration.pythonTranslator,"string");
    assert.ok(migration.items.some(x=>x.nodeId&&x.file==="backend/ledger.py"));
    assert.ok(migration.items.some(x=>x.nodeId&&x.file==="frontend/api.ts"));
    const retained=migration.items.find(x=>x.nodeId&&x.status==="retained-host");
    assert.ok(retained);
    const preview=await call("gs_migration_preview",{snapshot:before,id:retained.nodeId});
    assert.equal(preview.evidence.status,"retained-host");
    assert.equal(preview.snapshot,before);
    assert.equal(initial.baseline.snapshot,before);
    assert.equal(initial.analysisRuns,1);
    assert.equal(initial.lastAnalysis.analyzed,2);
    assert.equal(initial.lastAnalysis.reused,0);
    assert.deepEqual(initial.current.components.map(c=>c.provider).sort(),["python","typescript"]);
    const found=await call("gs_find",{snapshot:before,query:"balance",category:"function"});
    assert.equal(found.total,1);
    const context=await call("gs_context",{snapshot:before,id:found.items[0].id,depth:6,limit:50});
    assert.match(context.source.text,/100 - 30/);
    assert.ok(context.valuePorts.total>0);
    const combined=await call("gs_find",{snapshot:before,query:"balance",category:"function",
      context:{count:1,depth:6,limit:50,sourceChars:2400}});
    assert.deepEqual(combined.items,found.items);
    assert.deepEqual(combined.contexts,[context]);
    const location=await call("gs_find",{snapshot:before,file:found.items[0].file,
      line:found.items[0].line,column:found.items[0].column,context:{count:1}});
    assert.equal(location.total,1);
    assert.equal(location.items[0].id,found.items[0].id);
    assert.equal(location.contexts[0].focus.id,found.items[0].id);
    await call("gs_find",{snapshot:before,line:1},true);
    await call("gs_find",{snapshot:before,file:found.items[0].file,column:1},true);

    assert.equal(combined.contextRemaining,0);
    const bounded=await call("gs_find",{snapshot:before,query:"balance",context:{count:1,sourceChars:0}});
    assert.equal(bounded.contexts.length,1);
    assert.equal(bounded.contextRemaining,bounded.items.length-1);
    assert.equal(bounded.contexts[0].source,undefined);
    const empty=await call("gs_find",{snapshot:before,query:"not-present",context:{}});
    assert.deepEqual(empty.contexts,[]);
    assert.equal(empty.contextRemaining,0);
    await call("gs_find",{snapshot:before,query:"balance",context:{count:6}},true);
    const port=context.valuePorts.items[0].id;
    const trace=await call("gs_trace",{snapshot:before,port,direction:"forward",depth:4,limit:20});
    assert.ok(trace.items.some(x=>x.port.id===port));
    const plan=await call("gs_plan",{contract,limit:3});
    assert.equal(plan.total,64);
    assert.equal(plan.items.length,3);
    assert.ok(plan.items.every(c=>Object.keys(c).sort().join(",")==="args,id,operation"));
    assert.equal((await call("gs_status")).analysisRuns,1);
    const baselineReceipt=observation(ledger,before);
    assert.equal(baselineReceipt.scenarios[0].outcome.value,70);
    const original=readFileSync(ledger,"utf8");
    const lines=JSON.parse(execFileSync("python3",["-I","-B","-c",
      "import sys,runpy,json; p=sys.argv[1]; f=runpy.run_path(p)['balance']; lines=set()\n"+
      "def trace(frame,event,arg):\n if event=='line' and frame.f_code.co_filename==p: lines.add(frame.f_lineno)\n return trace\n"+
      "sys.settrace(trace); f(); sys.settrace(None); print(json.dumps(sorted(lines)))",ledger],
      {encoding:"utf8",timeout:10000}));
    assert.deepEqual(lines,[2]);
    const coverage={schema:"gs-code/test-coverage-v1",snapshotHash:before,tests:[
      {id:"runtime-ledger",files:[{file:"backend/ledger.py",hash:digest(original),lines}]},
      {id:"no-coverage",files:[]}
    ]};
    writeFileSync(ledger,original.replace("100 - 30","100 + 30"));
    assert.equal((await call("gs_source",{snapshot:before,file:"backend/ledger.py"})).text,original);
    const refreshed=await call("gs_refresh",{expectedCurrent:before});
    const after=refreshed.current.snapshot;
    assert.notEqual(after,before);
    assert.equal(refreshed.baseline.snapshot,before);
    assert.equal(refreshed.analysisRuns,2);
    assert.deepEqual(refreshed.lastAnalysis.providers,[{provider:"python",mode:"analyzed"},{provider:"typescript",mode:"reused"}]);
    const pair={expectedCurrent:after,expectedBaseline:before};
    const review=await call("gs_review",pair);
    assert.equal(review.changed,true);
    const files=await call("gs_changes",{...pair,section:"graph-affected-files",limit:100});
    assert.ok(files.items.includes("frontend/view.ts"),JSON.stringify(files));
    const symbols=await call("gs_changes",{...pair,section:"declaration-impact-after",limit:1});
    assert.equal(symbols.total,review.counts.declarationImpactAfter);
    assert.equal(symbols.items.length,1);
    const allSymbols=await call("gs_changes",{...pair,section:"declaration-impact-after",limit:100});
    assert.deepEqual(symbols.items[0],allSymbols.items[0]);
    assert.ok(allSymbols.items.some(x=>x.node.file==="frontend/view.ts"&&x.node.category==="function"),JSON.stringify(allSymbols));
    const previousSymbols=await call("gs_changes",{...pair,section:"declaration-impact-before",limit:100});
    assert.equal(previousSymbols.total,review.counts.declarationImpactBefore);
    for(const [section,list,snapshot,source] of [
      ["declaration-impact-before",previousSymbols,before,"100 - 30"],
      ["declaration-impact-after",allSymbols,after,"100 + 30"]
    ]) {
      const offset=list.items.findIndex(x=>x.node.name==="balance"&&x.node.file==="backend/ledger.py");
      assert.ok(offset>=0);
      const bundle=await call("gs_changes",{...pair,section,offset,limit:1,context:{count:1,sourceChars:2400}});
      assert.equal(bundle.contexts.length,1);
      assert.equal(bundle.contextRemaining,0);
      assert.equal(bundle.contexts[0].snapshot,snapshot);
      assert.ok(bundle.contexts[0].source.text.includes(source));
      assert.equal(bundle.contexts[0].focus.id,bundle.items[0].id);
    }
    const catalog={schema:"gs-code/test-catalog-v1",tests:[
      {id:"unknown-test",targets:[]},
      {id:"ui-balance",targets:[{file:"frontend/view.ts",name:"renderBalance"}]},
      {id:"ledger-balance",targets:[{file:"backend/ledger.py",name:"balance"}]}
    ]};
    const planned=await call("gs_test_plan",{...pair,catalog,limit:2});
    assert.deepEqual(planned.items.map(t=>t.id),["ledger-balance","ui-balance"]);
    assert.equal(planned.counts.direct,2);
    assert.equal(planned.counts.unresolved,1);
    assert.equal(planned.total,3);
    assert.equal(planned.nextOffset,2);
    const tail=await call("gs_test_plan",{...pair,catalog,offset:2,limit:2});
    assert.deepEqual(tail.items.map(t=>t.id),["unknown-test"]);
    assert.equal(tail.catalogHash,planned.catalogHash);
    const fromCoverage=await call("gs_test_plan",{...pair,coverage});
    assert.deepEqual(fromCoverage.items.map(t=>[t.id,t.priority]),[["runtime-ledger","direct"],["no-coverage","unresolved"]]);
    await call("gs_test_plan",{...pair,coverage,catalog},true);
    await call("gs_test_plan",{...pair,coverage:{...coverage,snapshotHash:after}},true);
    const removedCatalog={...catalog,tests:[...catalog.tests,{id:"removed-1",targets:[]},{id:"removed-2",targets:[]}]};
    const removedPage=await call("gs_test_plan",{...pair,catalog,baselineCatalog:removedCatalog,limit:1,removedOffset:1});
    assert.deepEqual(removedPage.removedTests.items,["removed-2"]);
    await call("gs_test_plan",{...pair,expectedBaseline:after,catalog},true);
    const sourceFiles=await call("gs_changes",{...pair,section:"source-changed-files"});
    assert.deepEqual(sourceFiles.items,["backend/ledger.py"]);
    await call("gs_changes",{...pair,section:"changed-files",context:{}},true);


    assert.match((await call("gs_source",{snapshot:after,file:"backend/ledger.py"})).text,/100 \+ 30/);
    assert.equal((await call("gs_source",{snapshot:before,file:"backend/ledger.py"})).text,original);
    await call("gs_refresh",{expectedCurrent:before},true);
    await call("gs_changes",{...pair,section:"changed-files",expectedBaseline:after},true);
    const candidateReceipt=observation(ledger,after);
    assert.equal(candidateReceipt.scenarios[0].outcome.value,130);
    const result=await call("gs_verify",{...pair,oracle,baselineReceipt,candidateReceipt});
    assert.equal(result.status,"failed");
    assert.equal(result.failureCount,1);
    assert.equal(result.problems.items[0].expectedAfter.value,70);
    assert.equal(result.problems.items[0].observedAfter.value,130);
    await call("gs_verify",{...pair,oracle,baselineReceipt,candidateReceipt:baselineReceipt},true);
    const incomplete=await call("gs_verify",{...pair,oracle,baselineReceipt,
      candidateReceipt:{...candidateReceipt,scenarios:[]}});
    assert.equal(incomplete.status,"incomplete");
    writeFileSync(ledger,original);
    const repaired=await call("gs_refresh",{expectedCurrent:after});
    assert.equal(repaired.current.snapshot,before);
    assert.equal(repaired.review.changed,false);
    const verified=await call("gs_verify",{expectedCurrent:before,expectedBaseline:before,
      oracle,baselineReceipt,candidateReceipt:observation(ledger,before)});
    assert.equal(verified.status,"passed");
    await call("gs_checkpoint",{expectedCurrent:before,expectedBaseline:before});
    await call("gs_source",{snapshot:after,file:"backend/ledger.py"},true);
  } finally {try{await client.close();}finally{rmSync(dir,{recursive:true,force:true});}}
});
test("in-process agent API retains an isolated snapshot after failed analysis and caller mutation",()=>{
  const {dir,manifest,ledger}=temporaryWorkspace();
  try {
    const session=createAgentSession({engine,manifest});
    const a=session.status(),hash=a.current.snapshot,original=readFileSync(ledger,"utf8");
    a.current.components.length=0;
    assert.equal(session.status().current.components.length,2);
    const source=session.source({snapshot:hash,file:"backend/ledger.py",maxChars:5});
    assert.equal(source.text,original.slice(0,5));
    assert.equal(source.nextStart,5);
    const originalManifest=readFileSync(manifest,"utf8");
    writeFileSync(manifest,"not JSON");
    assert.throws(()=>session.refresh({expectedCurrent:hash}));
    assert.equal(session.status().current.snapshot,hash);
    assert.equal(session.source({snapshot:hash,file:"backend/ledger.py"}).text,original);
    writeFileSync(manifest,originalManifest);
    assert.equal(session.refresh({expectedCurrent:hash}).current.snapshot,hash);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
