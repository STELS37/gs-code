import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {engine,analyze,impact} from "../src/graph.mjs";
import {createEngine} from "../src/engine.mjs";
import {compare,context} from "../src/change.mjs";
import {graphDocument,providerDocument,indexDocument} from "../src/documentation.mjs";
import {digest} from "../src/snapshot.mjs";

const project=name=>fileURLToPath(new URL("../examples/"+name+"/gs-code.json",import.meta.url));
test("both language providers use the same graph schema and impact algorithms",()=>{
  for(const [example,ext] of [["wallet","ts"],["python-wallet","py"]]) {
    const g=analyze(project(example));
    assert.equal(g.schema,"gs-code/graph-v1");
    assert.equal(g.diagnostics.length,0);
    assert.deepEqual(impact(g,["ledger."+ext]).graphAffectedFiles,
      ["ledger."+ext,"transfer."+ext,"view."+ext]);
    const a=g.nodes.find(n=>n.name==="debit");
    assert.equal(a.category,"function");
    const c=context(g,"ledger."+ext,a.line,a.column);
    assert.ok(c.dependents.some(r=>r.node.name==="transfer"));
    assert.ok(g.edges.every(e=>e.evidence.length&&["static-observation","candidate"].includes(e.certainty)));
  }
});
test("a third provider is consumed by unchanged kernel and generic documentation",()=>{
  const sample=version=>({compiler:"test-1",configHash:digest("config"),inputs:[{file:"component.x",kind:"source",hash:digest(version)}],
    nodes:[{id:"file:component.x",kind:"ArbitraryNativeKind",category:"file",name:"component.x",file:"component.x",
      start:0,end:1,line:1,column:1,endLine:1,endColumn:2,contentHash:digest(version)}],
    edges:[],effects:[],boundaries:[],diagnostics:[]});
  let current="a";
  const provider={descriptor:{id:"third",version:"1",title:"Third provider",tool:"Test tool",
    capabilities:[{id:"source-graph",status:"experimental",description:"Third language"}],limitations:["Test only"]},
    analyze:()=>sample(current)};
  const e=createEngine([provider]);
  const a=e.analyze("third","."),doc=graphDocument("Third example",a,impact(a,["component.x"]));
  assert.match(doc,/ArbitraryNativeKind/);
  assert.match(providerDocument(e.listProviders()),/Third provider/);
  for(const rendered of [doc,providerDocument(e.listProviders()),indexDocument(e.listProviders(),[])]) {
    assert.equal(rendered,rendered.trimEnd()+"\n");
  }
  assert.equal(context(a,"component.x").focus[0].kind,"ArbitraryNativeKind");
  current="b";
  assert.deepEqual(compare(a,e.analyze("third",".")).verificationFiles,["component.x"]);
  assert.throws(()=>createEngine([provider,provider]),/duplicate/);
});
test("Python source is parsed, not imported or executed; dynamic calls remain uncertain",()=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-code-python-"));
  try {
    writeFileSync(path.join(dir,"a.py"),"raise RuntimeError('must not execute')\ndef f(obj):\n    return obj.run()\n");
    const g=engine.analyze("python",dir,{files:["a.py"]});
    assert.equal(g.diagnostics.length,0);
    assert.ok(g.boundaries.some(b=>b.kind==="dispatch"));
    assert.ok(g.effects.some(e=>e.kind==="throw"));
    assert.equal(impact(g,["a.py"]).verificationScope,"full-project");
    assert.throws(()=>engine.analyze("python",dir,{files:["../outside.py"]}),/canonical relative/);
    writeFileSync(path.join(dir,"a.py"),"def f(:\n");
    assert.ok(engine.analyze("python",dir,{files:["a.py"]}).diagnostics.some(d=>d.category==="Error"));
  } finally {rmSync(dir,{recursive:true,force:true});}
});
test("Python coordinates use UTF-16, and static analysis is deterministic",()=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-code-python-"));
  try {
    const source='def f():\n    a="😀"; g()\n';
    writeFileSync(path.join(dir,"a.py"),source);
    const a=engine.analyze("python",dir,{files:["a.py"]});
    assert.deepEqual(a,engine.analyze("python",dir,{files:["a.py"]}));
    const b=a.boundaries.find(b=>b.kind==="dispatch");
    assert.equal(b.start,source.indexOf("g()"));
    assert.equal(b.column,source.split("\n")[1].indexOf("g()")+1);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
