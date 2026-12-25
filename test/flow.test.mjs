import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {analyze,engine,impact} from "../src/graph.mjs";
import {compare,context} from "../src/change.mjs";
import {selectFlow,traceFlow} from "../src/change.mjs";
import {assertSnapshot,hashObject} from "../src/snapshot.mjs";

const port=(g,owner,kind,name)=>{
  const matches=g.flow.ports.filter(p=>g.nodes.find(n=>n.id===p.owner)?.name===owner&&
    p.kind===kind&&(name===undefined||p.name===name));
  assert.equal(matches.length,1,owner+":"+kind+":"+name);
  return matches[0];
};
const reached=(g,from,to,direction="forward")=>
  traceFlow(g,from.id,direction).steps.some(s=>s.port.id===to.id);
function fixture(provider,fn) {
  const root=mkdtempSync(path.join(tmpdir(),"gs-code-flow-"));
  const ext=provider==="typescript"?"ts":"py";
  const files=new Set();
  const put=(name,source)=>{
    const filename=name+"."+ext;
    files.add(filename);writeFileSync(path.join(root,filename),source);
  };
  writeFileSync(path.join(root,"tsconfig.json"),JSON.stringify({
    compilerOptions:{target:"ES2022",module:"ESNext",moduleResolution:"Bundler",strict:true,types:[],skipLibCheck:true},
    include:["*.ts"]}));
  const scan=()=>provider==="typescript"?analyze(path.join(root,"tsconfig.json")):
    engine.analyze("python",root,{files:[...files]});
  try{return fn({put,scan,ext});}finally{rmSync(root,{recursive:true,force:true});}
}
const examples=fileURLToPath(new URL("../examples/",import.meta.url));

for(const [provider,example,ext] of [["typescript","wallet","ts"],["python","python-wallet","py"]]) {
  test(provider+": source-derived argument, result, control and error paths cross module boundaries",()=>{
    const g=analyze(path.join(examples,example,"gs-code.json"));
    const amount=port(g,"preview","parameter","amount"),debit=port(g,"debit","parameter","amount");
    const result=port(g,"preview","return");
    assert.ok(reached(g,amount,debit));
    assert.ok(reached(g,amount,result));
    assert.ok(reached(g,result,debit,"backward"));
    const trace=traceFlow(g,amount.id);
    assert.ok(trace.steps.some(s=>s.owner.name==="debit"&&s.port.kind==="throw"&&s.edge?.kind==="control"));
    assert.ok(trace.steps.some(s=>s.edge?.kind==="argument"));
    assert.ok(trace.steps.some(s=>s.edge?.kind==="result"));
    assert.equal(trace.status,"candidate");
    assert.ok(g.flow.boundaries.length>0);
    assert.ok(g.flow.edges.every(e=>e.certainty==="candidate"&&e.evidence.length>0));
    const c=context(g,"ledger."+ext);
    assert.ok(c.valueFlow.ports.some(p=>p.id===debit.id));
    assert.ok(selectFlow(g,"view."+ext,"preview").ports.some(p=>p.id===amount.id));
    assert.equal(g.snapshotHash,analyze(path.join(examples,example,"gs-code.json")).snapshotHash);
    const d=compare(g,g);
    assert.deepEqual(d.valueFlow.affectedFiles,[]);
    assert.deepEqual(d.valueFlow.modifiedPorts,[]);
  });

  test(provider+": a guarded shared-state write reaches another module's reader",()=>fixture(provider,({put,scan,ext})=>{
    if(provider==="typescript") {
      put("state","let total=0;\nexport function set(value:number,enabled:boolean){if(enabled){total=value;}}\nexport function get(){return total;}");
      put("consumer",'import {get} from "./state"; export function view(){return get();}');
      put("unrelated","export function independent(x:number){return x;}");
    } else {
      put("state","total=0\ndef set(value, enabled):\n    global total\n    if enabled:\n        total=value\ndef get():\n    return total\n");
      put("consumer","from state import get\ndef view():\n    return get()\n");
      put("unrelated","def independent(x):\n    return x\n");
    }
    const g=scan();
    assert.equal(g.diagnostics.filter(d=>d.category==="Error").length,0);
    const source=port(g,"set","parameter","value"),control=port(g,"set","parameter","enabled");
    const sink=port(g,"view","return");
    const state=g.flow.ports.find(p=>p.kind==="storage"&&p.name==="total");
    assert.ok(state);
    assert.ok(reached(g,source,state));
    assert.ok(reached(g,control,state));
    assert.ok(reached(g,source,sink));
    assert.ok(reached(g,control,sink));
    assert.ok(reached(g,sink,state,"backward"));
    assert.ok(!reached(g,source,port(g,"independent","return")));
    const single=impact(g,["state."+ext]);
    assert.ok(single.valueFlow.affectedFiles.includes("consumer."+ext));
    assert.ok(!single.valueFlow.affectedFiles.includes("unrelated."+ext));
    if(provider==="typescript")put("state","let total=0;\nexport function set(value:number,enabled:boolean){if(enabled){total=value+1;}}\nexport function get(){return total;}");
    else put("state","total=0\ndef set(value, enabled):\n    global total\n    if enabled:\n        total=value+1\ndef get():\n    return total\n");
    const d=compare(g,scan());
    assert.ok(d.valueFlow.affectedFiles.includes("consumer."+ext));
    assert.ok(d.valueFlow.affectedFiles.includes("state."+ext));
    assert.ok(!d.valueFlow.affectedFiles.includes("unrelated."+ext));
    assert.ok(d.verificationFiles.includes("consumer."+ext));
  }));

  test(provider+": unused parameter remains separate and literal edits change flow fingerprints",()=>fixture(provider,({put,scan,ext})=>{
    const source=provider==="typescript"?
      "export function keep(a:number,b:number){return a+1;}\nexport function caller(x:number){return keep(2,x);}" :
      "def keep(a,b):\n    return a+1\ndef caller(x):\n    return keep(2,x)\n";
    put("a",source);
    const a=scan(),ignored=port(a,"caller","parameter","x");
    assert.ok(reached(a,ignored,port(a,"keep","parameter","b")));
    assert.ok(!reached(a,ignored,port(a,"keep","return")));
    assert.ok(!reached(a,ignored,port(a,"caller","return")));
    put("a",source.replace("a+1","a+2"));
    const d=compare(a,scan());
    assert.ok(d.valueFlow.modifiedPorts.length>0);
    assert.ok(d.valueFlow.affectedFiles.includes("a."+ext));
  }));
}

test("Python shadowing and rebinding never silently select a different function as a call target",()=>fixture("python",({put,scan})=>{
  put("a","def f(x):\n    return x\ndef caller(f,x):\n    return f(x)\ndef rebound(x):\n    f=lambda y: y+1\n    return f(x)\n");
  const g=scan(),target=port(g,"f","parameter","x");
  for(const name of ["caller","rebound"]) {
    const input=port(g,name,"parameter","x");
    assert.ok(!reached(g,input,target));
    assert.ok(reached(g,input,port(g,name,"return")));
    assert.ok(g.flow.boundaries.some(b=>b.owner===input.owner&&b.kind==="call"));
  }
}));

test("TypeScript aggregate and template expressions preserve candidate parameter influence",()=>fixture("typescript",({put,scan})=>{
  put("a",'export function render(value:number){const a={value};const b=[value];return `x=${a.value}; y=${b[0]}`;}');
  const g=scan();
  assert.equal(g.diagnostics.filter(d=>d.category==="Error").length,0);
  assert.ok(reached(g,port(g,"render","parameter","value"),port(g,"render","return")));
  assert.ok(g.flow.boundaries.some(b=>b.kind==="alias"));
}));

test("optional flow extension is backward compatible and rejects dangling or invalid evidence",()=>{
  const g=analyze(path.join(examples,"wallet/gs-code.json"));
  const {snapshotHash,flow,...rest}=g;
  const old={...rest,snapshotHash:hashObject(rest)};
  assertSnapshot(old);
  assert.equal(compare(old,g).valueFlow.status,"unavailable");
  assert.equal(context(old,"ledger.ts").valueFlow.status,"unavailable");
  assert.throws(()=>traceFlow(old,"none"),/unavailable/);
  const invalid=structuredClone(g);
  invalid.flow.edges[0].from="missing";
  const {snapshotHash:ignored,...body}=invalid;
  invalid.snapshotHash=hashObject(body);
  assert.throws(()=>assertSnapshot(invalid),/value-flow edge/);
});
