import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "@modelcontextprotocol/client/stdio";
import {inspectTypeScriptMigration,verifyTypeScriptMigration,planMigration} from "../src/migration.mjs";
import {createAgentSession} from "../src/agent-session.mjs";
import {engine} from "../src/graph.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {compileNative,nativeProgramGraphStats} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {proveTypeScriptSourceReference} from "../src/adapters/typescript-migration-proof.mjs";
import {inlineNativeTotalEntry} from "../src/native-link.mjs";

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
  for(const name of ["float","division","call","capture","mutation","wrong","coercion","truthy","missing","defaulted","asynchronous","overloaded","closure"]){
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
    writeFileSync(file,"export function gap(a:bigint,b:bigint):bigint { return a>b?a-b:0n; }");
    writeFileSync(caseFile,JSON.stringify(cases));
    writeFileSync(path.join(dir,"tsconfig.json"),JSON.stringify({compilerOptions:{target:"ES2022",strict:true},files:["math.ts"]}));
    writeFileSync(manifest,JSON.stringify({schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"}));
    const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
    const run=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,...args],{encoding:"utf8"}));
    const inventory=run("migration-plan",manifest);
    const candidate=run("migration-file",file,"gap").functions[0];
    const comparison=run("migration-verify",file,"gap",caseFile);
    assert.equal(inventory.entries[0].semanticHash,candidate.semanticHash);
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
    const id=plan.items[0].nodeId;
    assert.equal(id,inventory.entries[0].nodeId);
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
    ["export function f(x:bigint){let q=x;return q;}","unsupported-local-variable"],
    ["function h(x:bigint){return x;} export function f(x:bigint){return h(x);} h=(x:bigint)=>x+1n;","module-binding-may-change"],
    ["function h(x:bigint){return x;} export function f(x:bigint){return h(x);} ({h}=external);","module-binding-may-change"],
    ["function h(x:bigint){return x;} export function f(x:bigint){return h(x);} eval('h=anything');","module-binding-may-change"],
    ["const A=B;const B=1n;export function f(x:bigint){return x+A;}","constant-used-before-initialization"],
    ["const A=1n;const A=2n;export function f(){return A;}","module-binding-diagnostics"],
    ["const A=1n;let A=2n;export function f(){return A;}","module-binding-diagnostics"],
    ["function h(x:bigint){return h(x);} export function f(x:bigint){return h(x);}","recursive-function-dependency"],
    ["import {h} from './other';export function f(x:bigint){return h(x);}","call-outside-exact-module-closure"],
    ["type Mixed=string|bigint;export function f(x:Mixed){return x;}","explicit-exact-scalar-type-required"],
    ["const A=1n;export function f(x:bigint){const a=A;return a;} A=2n;","module-binding-may-change"]
  ];
  for(const [source,reason] of bad){
    const report=inspectTypeScriptMigration(source,{name:"f"}).functions[0];
    assert.equal(report.status,"retained-host",source);
    assert.ok(report.reason.startsWith(reason),JSON.stringify(report));
  }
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
