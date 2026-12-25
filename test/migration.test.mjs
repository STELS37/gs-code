import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../src/zero-dep-mcp-client.mjs";
import {inspectTypeScriptMigration,verifyTypeScriptMigration,planMigration,createMigrationWorkspace,previewPinnedMigration} from "../src/migration.mjs";
import {createAgentSession} from "../src/agent-session.mjs";
import {engine} from "../src/graph.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {compileNative,nativeProgramGraphStats} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {proveTypeScriptSourceReference} from "../src/adapters/typescript-migration-proof.mjs";
import {inlineNativeTotalEntry} from "../src/native-codegen.mjs";

const source=`export function remaining(cap:bigint, exposure:bigint):bigint {
  if(cap <= exposure) return 0n;
  return cap - exposure;
}
export function same(a:bigint,b:bigint):bigint {
  if(a <= b) return 0n;
  return a-b;
}
export function condition(x:bigint, enabled:boolean):boolean {
  return enabled && (x !== -0x10n || x > 0n);
}
export function nested(x:bigint,y:bigint,active:boolean):bigint {
  if(active) { if(x > y) return x*y; }
  else { return -x; }
  return y + 1_000n;
}
export function float(a:number):number { return a+1; }
export function division(a:bigint,b:bigint):bigint { return a/b; }
export function call(a:bigint):bigint { return BigInt(a); }
export function capture(a:bigint):bigint { return a+external; }
export function mutation(a:bigint):bigint { return a++; }
export function wrong(a:bigint,b:boolean):bigint { return a+b; }
export function coercion(a:bigint,b:boolean):boolean { return a === b; }
export function truthy(a:bigint):boolean { return !a; }
export function missing(a:bigint):bigint { if(a>0n) return a; }
export function defaulted(a:bigint=1n):bigint { return a; }
export async function asynchronous(a:bigint):Promise<bigint> { return a; }
export function overloaded(a:bigint):bigint;
export function overloaded(a:bigint):bigint { return a; }
export function closure(a:bigint):bigint { function nested(x:bigint):bigint { return x; } return a; }
`;
const values=["-100000000000000000000000000000000000001","-9223372036854775808","-17","-16","-1","0","1","17","9223372036854775807","100000000000000000000000000000000000001"];
const cases=values.flatMap(x=>values.map(y=>[x,y]));
function verifyReceipt(receipt){
  const {receiptHash,...body}=receipt;
  assert.equal(receiptHash,hashObject(body));
}

test("TypeScript migration retains typed exact arithmetic and reports unsupported semantics",()=>{
  const report=inspectTypeScriptMigration(source);
  verifyReceipt(report);
  const byName=new Map(report.functions.map(f=>[f.declaration.name,f]));
  for(const name of ["remaining","same","condition","nested"])assert.equal(byName.get(name).status,"candidate",name);
  assert.equal(byName.get("remaining").semanticHash,byName.get("same").semanticHash);
  assert.deepEqual(byName.get("remaining").parameters,[{source:"cap",native:"p0",type:"int"},{source:"exposure",native:"p1",type:"int"}]);
  assert.equal(byName.get("remaining").equivalence.formalProof,false);
  assert.equal(byName.get("call").status,"candidate");
  assert.equal(byName.get("call").nativeSource,"fn entry(p0:int)\n  = p0;\n");
  assert.deepEqual(byName.get("call").parameters,[{source:"a",native:"p0",type:"int"}]);
  assert.equal(byName.get("truthy").status,"candidate");
  assert.equal(byName.get("truthy").nativeSource,"fn entry(p0:int)\n  = p0 == 0;\n");
  assert.deepEqual(byName.get("truthy").parameters,[{source:"a",native:"p0",type:"int"}]);
  assert.equal(byName.get("defaulted").status,"candidate");
  assert.equal(byName.get("defaulted").nativeSource,"fn entry(p0:int)\n  = p0;\n");
  assert.deepEqual(byName.get("defaulted").parameters,[{source:"a",native:"p0",type:"int",defaultValue:{__bigint:"1"}}]);
  assert.equal(byName.get("division").status,"candidate");
  for(const name of ["float","capture","mutation","wrong","coercion","missing","asynchronous","overloaded","closure"]){
    assert.equal(byName.get(name).status,"retained-host",name);
    assert.ok(byName.get(name).reason,name);
  }
  assert.throws(()=>inspectTypeScriptMigration(source,{name:"overloaded"}),/one top-level/);
  const malformed=inspectTypeScriptMigration("function good(x:bigint):bigint{return x;} const x = ;");
  assert.equal(malformed.functions[0].reason,"source-parse-diagnostics");
});

test("independent TypeScript execution agrees with exact GS interpreter and optimized output",async()=>{
  for(const [name,input] of [
    ["remaining",cases],["condition",values.flatMap(x=>[[x,true],[x,false]])],
    ["nested",cases.flatMap(([x,y])=>[[x,y,true],[x,y,false]])]
  ]){
    const report=await verifyTypeScriptMigration(source,{name,cases:input});
    verifyReceipt(report);
    assert.equal(report.status,"passed",name);
    assert.equal(report.caseCount,input.length);
    assert.ok(report.observations.every(o=>o.passed));
  }
  await assert.rejects(verifyTypeScriptMigration(source,{name:"remaining",cases:[[1,"2"]]}),/decimal strings/);
  await assert.rejects(verifyTypeScriptMigration(source,{name:"remaining",cases:[["1"]]}),/arity/);
  const blocked=await verifyTypeScriptMigration(source,{name:"mutation",cases:[["1"]]});
  assert.equal(blocked.status,"retained-host");
});

test("migration is anchored to the existing semantic graph and immutable captured versions",async()=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-migration-"));
  try{
    const file=path.join(dir,"risk.ts"),manifest=path.join(dir,"gs-code.json");
    const baseline="export function remaining(cap:bigint, exposure:bigint):bigint { return cap>exposure?cap-exposure:0n; }";
    writeFileSync(file,baseline);
    writeFileSync(path.join(dir,"tsconfig.json"),JSON.stringify({compilerOptions:{target:"ES2022",strict:true},files:["risk.ts"]}));
    writeFileSync(manifest,JSON.stringify({schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"}));
    const captured=engine.captureManifest(manifest);
    const report=planMigration(captured);
    verifyReceipt(report);
    assert.equal(report.counts.candidates,1);
    const id=report.entries[0].nodeId;
    assert.ok(id);
    const session=createAgentSession({engine,manifest});
    const snapshot=session.status().current.snapshot;
    assert.equal(snapshot,captured.graph.snapshotHash);
    const plan=session.migrationPlan({snapshot,limit:1});
    assert.equal(plan.planHash,report.receiptHash);
    assert.equal(plan.items[0].nodeId,id);
    const before=session.migrationPreview({snapshot,id});
    verifyReceipt(before);
    assert.equal(before.evidence.status,"candidate");
    writeFileSync(file,baseline.replace("cap-exposure","cap+exposure"));
    assert.deepEqual(session.migrationPreview({snapshot,id}),before);
    const verified=await session.migrationPreview({snapshot,id,cases:[["100","20"]]});
    assert.equal(verified.evidence.observations[0].original,"80");
    const next=session.refresh({expectedCurrent:snapshot}).current.snapshot;
    assert.notEqual(next,snapshot);
    const after=session.migrationPreview({snapshot:next,id});
    assert.notEqual(after.evidence.semanticHash,before.evidence.semanticHash);
    assert.equal((await session.migrationPreview({snapshot:next,id,cases:[["100","20"]]})).evidence.observations[0].original,"120");
    assert.deepEqual(session.migrationPreview({snapshot,id}),before);
    assert.throws(()=>session.migrationPreview({snapshot:"0".repeat(64),id}),/snapshot/i);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("migration CLI and MCP use the same canonical candidate and compact/full evidence",async()=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-migration-transport-"));
  const client=new Client({name:"migration-independent-client",version:"1.0.0"});
  try{
    const file=path.join(dir,"math.ts"),manifest=path.join(dir,"gs-code.json"),caseFile=path.join(dir,"cases.json");
    const cases=[["9","2"],["2","9"],["-1","-8"]];
    writeFileSync(file,"export function gap(a:bigint,b:bigint):bigint { return a>b?a-b:0n; }\n"+
      "import {appendValue,type R} from './data';export function append(r:R,n:bigint){return appendValue(r,n);}");
    writeFileSync(path.join(dir,"data.ts"),"export type R={ids:readonly bigint[];ignored:number};export function appendValue(r:R,n:bigint){return [...r.ids,n];}");
    writeFileSync(caseFile,JSON.stringify(cases));
    writeFileSync(path.join(dir,"tsconfig.json"),JSON.stringify({compilerOptions:{target:"ES2022",strict:true},files:["math.ts"]}));
    writeFileSync(manifest,JSON.stringify({schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"}));
    const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
    const run=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,...args],{encoding:"utf8"}));
    const inventory=run("migration-plan",manifest);
    const candidate=run("migration-file",file,"gap").functions[0];
    const comparison=run("migration-verify",file,"gap",caseFile);
    assert.equal(inventory.entries.find(e=>e.declaration.name==="gap").semanticHash,candidate.semanticHash);
    assert.equal(comparison.status,"passed");
    assert.equal(comparison.semanticHash,candidate.semanticHash);
    const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--manifest",manifest,"--evolution-store",path.join(dir,"research")]}));
    const call=async(name,args={})=>{
      const r=await client.callTool({name,arguments:args});
      assert.notEqual(r.isError,true,JSON.stringify(r));
      return r.structuredContent;
    };
    const snapshot=(await call("gs_status")).current.snapshot;
    const plan=await call("gs_migration_plan",{snapshot});
    const id=plan.items.find(e=>e.declaration.name==="gap").nodeId;
    assert.equal(id,inventory.entries.find(e=>e.declaration.name==="gap").nodeId);
    const preview=await call("gs_migration_preview",{snapshot,id});
    assert.equal(preview.evidence.semanticHash,candidate.semanticHash);
    const compact=await call("gs_migration_verify",{snapshot,id,cases});
    assert.equal(compact.evidence.passedCount,3);
    assert.equal(compact.evidence.failedCount,0);
    assert.equal(compact.evidence.observations,undefined);
    const full=await call("gs_migration_verify",{snapshot,id,cases,includeObservations:true});
    assert.equal(full.evidence.observations.length,3);
    assert.equal(full.evidence.receiptHash,compact.evidence.verificationReceiptHash);
    assert.equal(full.receiptHash,compact.pinnedReceiptHash);
    verifyReceipt(full);
    verifyReceipt(full.evidence);
    assert.equal(plan.counts.withRecordInputs,2);
    assert.equal(plan.counts.withCrossModuleDependencies,1);
    const recordId=plan.items.find(x=>x.declaration.name==="append").nodeId;
    const projected=await call("gs_migration_preview",{snapshot,id:recordId});
    assert.equal(projected.evidence.inputParameters[0].fields[0].type,"ints");
    assert.deepEqual(projected.evidence.sourceFiles.map(f=>f.file),["data.ts","math.ts"]);
    const checked=await call("gs_migration_verify",{snapshot,id:recordId,
      cases:[[{ids:["1","2"]},"3"],[{ids:[]},"-1"]],includeObservations:true});
    assert.equal(checked.evidence.status,"passed");
    assert.equal(checked.evidence.sourceProof.status,"proven");
    assert.deepEqual(checked.evidence.observations[0].compiled,["1","2","3"]);
    verifyReceipt(checked.evidence);
  }finally{
    await client.close();
    rmSync(dir,{recursive:true,force:true});
  }
});

test("migration preserves exact same-file closures, local scope and canonical identities",async()=>{
  const src=`type Units=bigint;
const SCALE:Units=3n;
const OFFSET=SCALE+1n;
function base(x:Units):Units {return x+OFFSET;}
function square(x:Units){return x*x;}
export function calc(x:Units,y:Units,b:boolean){
  const local=base(x);
  if(b){const local=base(y);if(local>0n)return square(local);}
  const diff=local-y;
  return diff*diff;
}
export function unused(x:Units){const ignored=base(x);return x;}
`;
  const candidate=inspectTypeScriptMigration(src,{name:"calc"}).functions[0];
  assert.equal(candidate.status,"candidate");
  assert.deepEqual(candidate.sourceDependencies.map(x=>x.name),["Units","SCALE","OFFSET","base","square"]);
  assert.equal(candidate.resultType,"int");
  const renamed=src.replaceAll("base","increment").replaceAll("square","squared").replaceAll("local","temporary");
  const other=inspectTypeScriptMigration("function unrelated(x:bigint){return x;}\n"+renamed,{name:"calc"}).functions[0];
  assert.equal(other.semanticHash,candidate.semanticHash);
  assert.equal(other.computationHash,candidate.computationHash);
  const edited=inspectTypeScriptMigration(src.replace("SCALE:Units=3n","SCALE:Units=4n"),{name:"calc"}).functions[0];
  assert.notEqual(edited.semanticHash,candidate.semanticHash);
  assert.notEqual(edited.closureHash,candidate.closureHash);
  const input=cases.flatMap(([x,y])=>[[x,y,true],[x,y,false]]);
  const result=await verifyTypeScriptMigration(src,{name:"calc",cases:input});
  verifyReceipt(result);
  assert.equal(result.status,"passed");
  assert.equal(result.sourceProof.status,"proven");
  assert.equal(result.caseCount,input.length);
  const unused=await verifyTypeScriptMigration(src,{name:"unused",cases:[["4"]]});
  assert.equal(unused.status,"passed");
  assert.ok(unused.sourceDependencies.some(d=>d.name==="base"));
  const graph=compileNative(candidate.nativeSource,{schema:nativeGraphSchema});
  assert.equal(graph.semanticHash,candidate.semanticHash);
  assert.ok(nativeProgramGraphStats(graph).computation.uniqueNodes<=nativeProgramGraphStats(graph).computation.occurrences);
});

test("migration rejects ambiguous and mutable closures instead of silently dropping effects",()=>{
  const bad=[
    ["export function f(x:bigint){const x=1n;return x;}","duplicate-local-binding"],
    ["export function f(x:bigint){const q=x;const q=2n;return q;}","duplicate-local-binding"],
    ["export function f(x:bigint){const q=z;const z=1n;return q;}","uninitialized-or-unsupported-binding"],
    ["export function f(x:bigint){const q=1n+false;return x;}","native-type-or-expression-rejected"],
    ["function h(x:bigint){return x;} export function f(x:bigint){return h(x);} h=(x:bigint)=>x+1n;","module-binding-may-change"],
    ["function h(x:bigint){return x;} export function f(x:bigint){return h(x);} ({h}=external);","module-binding-may-change"],
    ["function h(x:bigint){return x;} export function f(x:bigint){return h(x);} eval('h=anything');","module-binding-may-change"],
    ["const A=B;const B=1n;export function f(x:bigint){return x+A;}","constant-used-before-initialization"],
    ["const A=1n;const A=2n;export function f(){return A;}","module-binding-diagnostics"],
    ["const A=1n;let A=2n;export function f(){return A;}","module-binding-diagnostics"],
    ["function h(x:bigint){return h(x);} export function f(x:bigint){return h(x);}","recursive-function-dependency"],
    ["import {h} from './other';export function f(x:bigint){return h(x);}","call-outside-exact-module-closure"],
    ["type Mixed=string|bigint;export function f(x:Mixed){return x;}","explicit-exact-scalar-type-required"],
    ["const A=1n;export function f(x:bigint){const a=A;return a;} A=2n;","module-binding-may-change"],
    ["const A=[1n];export function f(x:bigint){return [...A,x];} A.push(2n);","module-aggregate-value-not-modeled"]
  ];
  for(const [source,reason] of bad){
    const report=inspectTypeScriptMigration(source,{name:"f"}).functions[0];
    assert.equal(report.status,"retained-host",source);
    assert.ok(report.reason.startsWith(reason),JSON.stringify(report));
  }
  const immutableLet=inspectTypeScriptMigration("export function f(x:bigint){let q=x;return q;}",{name:"f"}).functions[0];
  assert.equal(immutableLet.status,"candidate");
  assert.equal(immutableLet.nativeSource,"fn entry(p0:int)\n  = p0;\n");
  assert.deepEqual(immutableLet.parameters,[{source:"x",native:"p0",type:"int"}]);
});

test("text and alias closures preserve UTF-16 values and establish compositional identity",async()=>{
  const dollar=String.fromCharCode(36),quote=String.fromCharCode(96);
  const src='type Side="buy"|"sell";type Label=string;const PREFIX="side";function label(side:Side):Label{return '+
    quote+dollar+'{PREFIX}:'+dollar+'{side}'+quote+';}export function describe(side:Side,b:boolean){const x=label(side);return b?x:side;}';
  const candidate=inspectTypeScriptMigration(src,{name:"describe"}).functions[0];
  assert.equal(candidate.status,"candidate");
  assert.deepEqual(candidate.sourceDependencies.map(d=>d.name),["Side","Label","PREFIX","label"]);
  const input=["buy","sell","","0","\u0000","😀","\ud800"].flatMap(x=>[[x,true],[x,false]]);
  const result=await verifyTypeScriptMigration(src,{name:"describe",cases:input});
  assert.equal(result.status,"passed");
  assert.equal(result.sourceProof.status,"proven");
  assert.equal(result.observations[0].original,"side:buy");
  assert.equal(result.observations[1].original,"buy");
  assert.equal(result.observations.at(-2).original,"side:\ud800");
  assert.equal(result.observations.at(-1).original,"\ud800");
});

test("categorical message migration proves all text values and detects an omitted case",async()=>{
  // Shape of GreenChat's physicalMessageKind, including unknown-kind passthrough.
  const src='export function physicalMessageKind(kind:string):string { if(kind==="note"||kind==="contact"||kind==="location") return "text"; if(kind==="audio") return "file"; return kind; }';
  const cases=["text","note","contact","location","audio","file","photo","video","voice","","NOTE"," audio","😀","\u0000","\ud800","\udc00"].map(x=>[x]);
  const result=await verifyTypeScriptMigration(src,{name:"physicalMessageKind",cases});
  assert.equal(result.status,"passed");
  assert.equal(result.sourceProof.status,"proven");
  assert.equal(result.sourceProof.method,"categorical-equality-quotient");
  const wrong=compileNative('fn entry(p0:text)->text = p0=="note" || p0=="contact" ? "text" : p0=="audio" ? "file" : p0;',{schema:nativeGraphSchema});
  const proof=await proveTypeScriptSourceReference({source:src,entryName:"physicalMessageKind"},wrong);
  assert.equal(proof.status,"failed");
  assert.equal(proof.comparison.counterexample.arguments.p0,"location");
});

test("categorical behavior compares arbitrary alias partitions and admitted domains",async()=>{
  const {createNativeVerifier}=await import("../src/native-proof.mjs");
  const v=await createNativeVerifier({solver:"native",proofSpace:false});
  const compile=s=>compileNative(s,{schema:nativeGraphSchema});
  try{
    const a=compile('fn f(a:text,b:text,c:text,enabled:bool)->text = enabled && a==b && b==c ? "hit" : a;');
    const b=compile('fn f(x:text,y:text,z:text,on:bool)->text = on ? x==z && y==z ? "hit" : x : x;');
    const same=await v.compareBehavior(a,b);
    assert.equal(same.status,"preserved");
    assert.equal(same.functions[0].method,"categorical-equality-quotient");
    assert.equal(same.functions[0].examinedCells,same.functions[0].quotientCells);
    const bad=compile('fn f(a:text,b:text,c:text,enabled:bool)->text = enabled && a==b ? "hit" : a;');
    const changed=await v.compareBehavior(a,bad);
    assert.equal(changed.status,"changed");
    const w=changed.functions[0].counterexample;
    assert.equal(w.arguments.a,w.arguments.b);assert.notEqual(w.arguments.b,w.arguments.c);
    const original=compile('fn f(a:text)->text = a;');
    const narrowed=compile('fn f(a:text)->text requires a!="removed" = a;');
    const domain=await v.compareBehavior(original,narrowed);
    assert.equal(domain.status,"changed");
    assert.equal(domain.functions[0].counterexample.arguments.a,"removed");
    assert.equal(domain.functions[0].counterexample.after.status,"precondition");
    const impossible=compile('fn f(a:text)->text requires a=="x" && a=="y" = a;');
    assert.equal((await v.compareBehavior(impossible,original)).functions[0].status,"unreachable");
    const unsupported=compile('fn f(a:text)->text = text_slice(a,0,1);');
    assert.equal((await v.compareBehavior(original,unsupported)).status,"not-established");
  }finally{await v.close();}
});

test("independent source proof detects a mutant beyond sampled inputs and refuses partial substitution",async()=>{
  const source="function f(x:bigint):bigint {if(x===123456789n)return x+1n;return x;}";
  const wrong=compileNative("fn entry(p0:int)->int=p0;",{schema:nativeGraphSchema});
  const proof=await proveTypeScriptSourceReference({source,entryName:"f"},wrong);
  assert.equal(proof.status,"failed");
  assert.equal(proof.comparison.counterexample.arguments.p0,"123456789");
  const correct=compileNative("fn entry(p0:int)->int=p0==123456789?p0+1:p0;",{schema:nativeGraphSchema});
  assert.equal((await proveTypeScriptSourceReference({source,entryName:"f"},correct)).status,"proven");
  const partial=compileNative("fn entry(x:int)->int requires x>0 = x;",{schema:nativeGraphSchema});
  assert.equal(inlineNativeTotalEntry(partial,"entry").status,"unsupported");
});

test("record projection shares the exact scalar graph across aliases, helpers and nested destructuring",async()=>{
  const src=`interface Quote { currency:string; amount:bigint; ignored:number; }
interface Base { paid:bigint; }
type Invoice=Base & { quote:Quote; unrelated:unknown; };
function gross(q:Quote):bigint{return q.amount;}
export function gap(invoice:Invoice,enabled:boolean):bigint{
  const {quote:{amount},paid}=invoice;
  const alias=invoice.quote;
  return enabled && amount>paid ? gross(alias)-paid : 0n;
}`;
  const c=inspectTypeScriptMigration(src,{name:"gap"}).functions[0];
  assert.equal(c.status,"candidate",JSON.stringify(c));
  assert.deepEqual(c.inputParameters,[
    {source:"invoice",type:"record",fields:[
      {native:"p0",type:"int",path:["paid"]},{native:"p1",type:"int",path:["quote","amount"]}],
      records:[["quote"]]},
    {source:"enabled",type:"bool",fields:[{native:"p2",type:"bool",path:[]}]}
  ]);
  assert.equal(c.inputLayoutHash,hashObject(c.inputParameters));
  assert.ok(c.sourceDependencies.some(d=>d.name==="Base"));
  assert.ok(c.sourceDependencies.some(d=>d.name==="Quote"));
  const cases=[];
  for(const x of ["-100","-1","0","1","1000000000000000000000"])
    for(const y of ["-17","0","1","1000000000000000000001"])
      for(const enabled of [true,false])cases.push([{paid:x,quote:{amount:y}},enabled]);
  const r=await verifyTypeScriptMigration(src,{name:"gap",cases});
  verifyReceipt(r);
  assert.equal(r.status,"passed");
  assert.equal(r.sourceProof.status,"proven");
  assert.equal(r.inputLayoutHash,c.inputLayoutHash);
  assert.equal(r.caseCount,40);
  assert.equal(r.casesHash,hashObject(r.observations.map(x=>x.input)));
  const changed=inspectTypeScriptMigration(src.replace("ignored:number","ignored:string"),{name:"gap"}).functions[0];
  assert.equal(changed.semanticHash,c.semanticHash);
  assert.equal(changed.inputLayoutHash,c.inputLayoutHash);
  assert.notEqual(changed.closureHash,c.closureHash);
  const reordered=inspectTypeScriptMigration(src.replace("currency:string; amount:bigint; ignored:number","ignored:number; amount:bigint; currency:string"),{name:"gap"}).functions[0];
  assert.equal(reordered.semanticHash,c.semanticHash);
  assert.equal(reordered.inputLayoutHash,c.inputLayoutHash);
});

test("record projection preserves nested presence and arbitrary own property names",async()=>{
  const src=`type R={a:{child:{ignored:number}}; "__proto__":bigint; constructor:bigint};
function check(x:R):boolean {const ignored=x.a.child; return true;}
export function f(x:R):bigint {return check(x)?x["__proto__"]+x.constructor:0n;}`;
  const c=inspectTypeScriptMigration(src,{name:"f"}).functions[0];
  assert.equal(c.status,"candidate",JSON.stringify(c));
  assert.deepEqual(c.inputParameters[0].records,[["a"],["a","child"]]);
  const row=JSON.parse('{"a":{"child":{}},"__proto__":"2","constructor":"3"}');
  const r=await verifyTypeScriptMigration(src,{name:"f",cases:[[row]]});
  assert.equal(r.status,"passed");
  assert.equal(r.sourceProof.status,"proven");
  assert.equal(r.observations[0].original,"5");
  assert.equal(Object.getOwnPropertyDescriptor(r.observations[0].input[0],"__proto__").value,"2");
  await assert.rejects(verifyTypeScriptMigration(src,{name:"f",cases:[[JSON.parse('{"a":{},"__proto__":"2","constructor":"3"}')]]}),/Missing own data field: child/);
});

test("record cases do not read unrelated fields and reject non-data observations",async()=>{
  const src="type Row={amount:bigint; other:number};export function f(row:Row){return row.amount+1n;}";
  let accesses=0;
  const row={amount:"2",get other(){accesses++;throw Error("unrelated getter");}};
  const r=await verifyTypeScriptMigration(src,{name:"f",cases:[[row]]});
  assert.equal(r.status,"passed");
  assert.equal(accesses,0);
  assert.deepEqual(r.observations[0].input,[{amount:"2"}]);
  await assert.rejects(verifyTypeScriptMigration(src,{name:"f",cases:[[{get amount(){accesses++;return "2"}}]]}),/Missing own data field/);
  assert.equal(accesses,0);
  await assert.rejects(verifyTypeScriptMigration(src,{name:"f",cases:[[Object.create({amount:"2"})]]}),/plain data record/);
  await assert.rejects(verifyTypeScriptMigration(src,{name:"f",cases:[[{amount:2}]]}),/decimal strings/);
});

test("record migration never erases identity, mutating calls, optional data or dynamic access",()=>{
  const cases=[
    ["type R={a:bigint};export function f(x:R,y:R){return x===y;}","record-identity-or-value-operation"],
    ["type R={a?:bigint};export function f(x:R){return x.a;}","unsupported-or-optional-record-field"],
    ["type R={a:bigint|null};export function f(x:R){return x.a;}","unsupported-record-field-type"],
    ["type R={a:bigint};export function f(x:R,k:string){return x[k];}","unsupported-expression"],
    ["type R={a:bigint; update():void};export function f(x:R){x.update();return x.a;}","unsupported-statement"],
    ["type R={a:bigint};export function f(x:R){x.a=1n;return x.a;}","unsupported-statement"],
    ["type R={a:bigint};export function f(x:R){return x;}","record-result-not-modeled"],
    ["type R={a:bigint};export function f(x:R){const {a=0n}=x;return a;}","unsupported-record-destructuring"],
    ["type R={a:bigint};export function f(x:R){const {...r}=x;return r.a;}","unsupported-record-destructuring"]
  ];
  for(const [source,reason] of cases){
    const c=inspectTypeScriptMigration(source,{name:"f"}).functions[0];
    assert.equal(c.status,"retained-host",source);
    assert.ok(c.reason.startsWith(reason),JSON.stringify(c));
  }
});

test("independent record reference catches a swapped field even if example values coincide",async()=>{
  const source="function f(x:{a:bigint;b:bigint}){return x.a-x.b;}";
  const c=inspectTypeScriptMigration(source,{name:"f"}).functions[0];
  assert.equal(c.status,"candidate");
  const mutant=compileNative("fn entry(p0:int,p1:int)->int=p1-p0;",{schema:nativeGraphSchema});
  const proof=await proveTypeScriptSourceReference({source,entryName:"f",inputParameters:c.inputParameters,
    parameterTypes:["int","int"]},mutant);
  assert.equal(proof.status,"failed");
  assert.notEqual(proof.comparison.counterexample.arguments.p0,proof.comparison.counterexample.arguments.p1);
});

test("dense bigint collections share native value semantics and projected record ABI",async()=>{
  const src=`type IDs=readonly bigint[];
interface Ledger {ids:IDs;unused:number;}
function add(a:IDs,b:IDs,x:bigint):IDs{return [...a,x,...b];}
export function merge(x:Ledger,y:Ledger,n:bigint):IDs{return add(x.ids,y.ids,n);}
export function choose(a:IDs,b:IDs,enabled:boolean){return enabled?[...a,...b]:[];}`;
  const c=inspectTypeScriptMigration(src,{name:"merge"}).functions[0];
  assert.equal(c.status,"candidate",JSON.stringify(c));
  assert.equal(c.resultType,"ints");
  assert.deepEqual(c.parameters.map(p=>p.type),["ints","ints","int"]);
  const values=[[],["0"],["-1000000000000000000000000000000","7","0"]];
  const cases=values.flatMap(a=>values.map(b=>[{ids:a},{ids:b},"-3"]));
  const r=await verifyTypeScriptMigration(src,{name:"merge",cases});
  verifyReceipt(r);
  assert.equal(r.status,"passed");
  assert.equal(r.sourceProof.status,"proven");
  for(let i=0;i<cases.length;i++)
    assert.deepEqual(r.observations[i].compiled,[...cases[i][0].ids,"-3",...cases[i][1].ids]);
  const choose=await verifyTypeScriptMigration(src,{name:"choose",cases:[[
    ["1","-5"],["2"],true],[["1"],["2"],false]]});
  assert.equal(choose.status,"passed");
  assert.equal(choose.sourceProof.status,"proven");
  assert.deepEqual(choose.observations[0].compiled,["1","-5","2"]);
  assert.deepEqual(choose.observations[1].compiled,[]);
  const sparse=Array(1);
  await assert.rejects(verifyTypeScriptMigration(src,{name:"choose",cases:[[sparse,[],true]]}),/dense own data/);
  for(const [source,reason] of [
    ["export function f(x:bigint[],y:bigint[]){return x===y;}","collection-reference-identity-not-modeled"],
    ["export function f(x:bigint[]){return [1n,,2n];}","unsupported-expression"],
    ["export function f(x:bigint[]){return [...x,2];}","unsupported-expression"],
    ["export function f(x:bigint[]){x.push(1n);return x;}","unsupported-statement"],
    ["export function f(x:bigint[]){return x[0];}","unsupported-expression"]
  ]){
    const c=inspectTypeScriptMigration(source,{name:"f"}).functions[0];
    assert.equal(c.status,"retained-host",source);
    assert.ok(c.reason.startsWith(reason),JSON.stringify(c));
  }
});

test("pinned compiler observations compose cross-module aliases, types, constants and export barrels",async()=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-migration-modules-"));
  try{
    const put=(file,source)=>writeFileSync(path.join(dir,file),source);
    put("a.ts",`export const K=3n;
export interface Row { amount:bigint; ignored:number; }
export function calc(x:bigint){return x+K;}
throw new Error("the surrounding module must never execute");`);
    put("b.ts",`import {K as first} from "./a.js";
const K=first+5n;
export function calc(x:bigint){return x*K;}`);
    put("star.ts",'export * from "./a.js";');
    put("barrel.ts",'export {calc as add} from "./star.js";export type {Row} from "./star.js";');
    put("entry.ts",`import {add as first,type Row} from "@calc";
import {calc as second} from "./b.js";
export function result(row:Row){const K=row.amount;return first(K)+second(K);}`);
    put("tsconfig.json",JSON.stringify({compilerOptions:{target:"ES2022",strict:true,module:"ESNext",
      moduleResolution:"Bundler",baseUrl:".",paths:{"@calc":["./barrel.ts"]}},files:["entry.ts"]}));
    put("gs-code.json",JSON.stringify({schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"}));
    const manifest=path.join(dir,"gs-code.json"),session=createAgentSession({engine,manifest});
    const captured=engine.captureManifest(manifest);
    const snapshot=session.status().current.snapshot;
    assert.equal(snapshot,captured.graph.snapshotHash);
    const plan=session.migrationPlan({snapshot,file:"entry.ts"});
    assert.equal(plan.counts.candidates,1);
    assert.equal(plan.counts.withCrossModuleDependencies,1);
    const id=plan.items[0].nodeId;
    const before=session.migrationPreview({snapshot,id});
    assert.equal(before.evidence.status,"candidate");
    assert.deepEqual(before.evidence.sourceFiles.map(f=>f.file),["a.ts","b.ts","barrel.ts","entry.ts","star.ts"]);
    assert.ok(before.evidence.sourceDependencies.some(d=>d.file==="star.ts"&&d.kind==="module-binding"));
    const checked=await session.migrationPreview({snapshot,id,cases:[[{amount:"10"}],[{amount:"-2"}]]});
    verifyReceipt(checked);verifyReceipt(checked.evidence);
    assert.equal(checked.evidence.status,"passed");
    assert.equal(checked.evidence.sourceProof.status,"proven");
    assert.deepEqual(checked.evidence.observations.map(o=>o.original),["93","-15"]);
    // Project inventory and preview share the captured sources, even if a
    // dependency (not the root declaration) changes on disk.
    put("a.ts",captured.sources.get("a.ts").replace("K=3n","K=4n"));
    assert.deepEqual(session.migrationPreview({snapshot,id}),before);
    const next=session.refresh({expectedCurrent:snapshot}).current.snapshot;
    const after=session.migrationPreview({snapshot:next,id});
    assert.notEqual(after.evidence.semanticHash,before.evidence.semanticHash);
    assert.notEqual(after.evidence.closureHash,before.evidence.closureHash);
    const changed=await session.migrationPreview({snapshot:next,id,cases:[[{amount:"10"}]]});
    assert.equal(changed.evidence.observations[0].original,"104");
    assert.equal((await session.migrationPreview({snapshot,id,cases:[[{amount:"10"}]]})).evidence.observations[0].original,"93");
    // Missing captured source cannot be substituted from the live disk.
    const missing={graph:captured.graph,sources:new Map(captured.sources)};
    missing.sources.delete("a.ts");
    const unavailable=planMigration(missing,{file:"entry.ts"});
    assert.equal(unavailable.counts.candidates,0);
    assert.equal(unavailable.entries[0].status,"retained-host");
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("cross-module closures retain unresolved, type-only, mutable and recursive runtime bindings",()=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-migration-module-gaps-"));
  try{
    const put=(file,source)=>writeFileSync(path.join(dir,file),source);
    put("a.ts",`import {cycle} from "./entry.js";
export function mutable(x:bigint){return x;}
mutable=(x:bigint)=>x+1n;
export function recursive(x:bigint):bigint{return cycle(x);}
export function pure(x:bigint){return x+1n;}`);
    put("entry.ts",`import {mutable,recursive} from "./a.js";
import type {pure} from "./a.js";
import {unknown} from "./missing.js";
export function bad(x:bigint){return mutable(x);}
export function cycle(x:bigint):bigint{return recursive(x);}
export function typeOnly(x:bigint){return pure(x);}
export function unresolved(x:bigint){return unknown(x);}`);
    put("tsconfig.json",JSON.stringify({compilerOptions:{target:"ES2022",strict:true,module:"ESNext",
      moduleResolution:"Bundler"},files:["entry.ts"]}));
    put("gs-code.json",JSON.stringify({schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"}));
    const captured=engine.captureManifest(path.join(dir,"gs-code.json"));
    const plan=planMigration(captured,{file:"entry.ts"});
    const entries=new Map(plan.entries.map(e=>[e.declaration.name,e]));
    for(const [name,reason] of [["bad","module-binding-may-change"],["cycle","recursive-function-dependency"],
      ["typeOnly","type-only-runtime-binding"],["unresolved","call-outside-exact-module-closure"]]){
      const e=entries.get(name);
      assert.equal(e.status,"retained-host",JSON.stringify(e));
      assert.equal(e.reason,reason);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
