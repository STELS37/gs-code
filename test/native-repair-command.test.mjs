import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync,spawnSync} from "node:child_process";
import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeTask} from "../src/native-proof.mjs";
import {repairNativeSource} from "../src/native-repair-command.mjs";

const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
const source=[
  "fn fee(x:int)->int requires x>=0 ensures result>=x = x+10;",
  "fn display(x:int)->int requires x>=0 ensures result>=x = fee(x);",
  "fn independent(x:int)->int ensures result==x = x;"
].join("\n")+"\n";
const goals=["fee when x>=100=>x+5","fee when x<100=>before.result"];
const baseline=compileNative(source);
const canonical=[{function:"fee",when:"x>=100",result:"x+5",forward:true},
  {function:"fee",when:"x<100",result:"before.result",forward:true}];

test("guarded result shorthand and forwarded observations share one canonical task identity",()=>{
  assert.deepEqual(compileNativeTask(baseline,goals),compileNativeTask(baseline,canonical));
  assert.deepEqual(compileNativeTask(baseline,["fee when x>=100=x+5"]),
    compileNativeTask(baseline,["fee when x>=100: result==x+5"]));
  for(const bad of ["fee when before.result>0=5","fee when x=5","fee when x>0 = true",
    "fee when x>0=>x; independent=0","fee when x>0=after.result","fee when x>0",
    "fee when x>0=fee(x)"])assert.throws(()=>compileNativeTask(baseline,[bad]),/GS /,bad);
});

test("direct source repair constructs a joint guarded implementation and preserves collateral behavior",async()=>{
  const result=await repairNativeSource(source,goals),{receipt}=result;
  assert.equal(receipt.status,"solution");
  assert.equal(receipt.verified,true);
  assert.equal(receipt.baseline,baseline.semanticHash);
  assert.equal(receipt.goalsHash,compileNativeTask(baseline,canonical).goalsHash);
  assert.equal(receipt.proof.contracts,"proven");
  assert.equal(receipt.proof.task,"proven");
  assert.equal(receipt.proof.behavior.unexpectedChanges,0);
  assert.equal(receipt.proof.behavior.unresolved,0);
  assert.deepEqual(receipt.editedFunctions,["fee"]);
  assert.equal(receipt.declarations.length,1);
  const candidate=compileNative(result.source);
  assert.equal(candidate.semanticHash,receipt.semanticHash);
  for(const x of [0n,1n,99n,100n,101n,2n**128n]){
    for(const name of ["fee","display"])assert.equal(runNativeProgram(candidate,name,{x}),x+(x>=100n?5n:10n));
    assert.equal(runNativeProgram(candidate,"independent",{x}),x);
  }
  assert.throws(()=>runNativeProgram(candidate,"fee",{x:-1n}),/precondition failed/);
});

test("direct repair returns an explicit conflict, no candidate, and does not claim unchecked obligations",async()=>{
  const conflict=await repairNativeSource(source,["fee when x>=100=x+5","fee when x>=100=x+6"]);
  assert.equal(conflict.receipt.status,"conflicting-goals");
  assert.equal(conflict.receipt.verified,false);
  assert.equal(conflict.source,undefined);
  assert.equal(conflict.receipt.conflict.function,"fee");
  assert.ok(BigInt(conflict.receipt.conflict.counterexample.arguments.x)>=100n);
  const unchecked=await repairNativeSource("fn f(x:int)->int=x;",["f=before.result"]);
  assert.equal(unchecked.receipt.status,"not-established");
  assert.equal(unchecked.receipt.verified,false);
  assert.equal(unchecked.source,undefined);
  const unchanged=await repairNativeSource(source,["fee=>before.result"]);
  assert.equal(unchanged.receipt.status,"already-achieved");
  assert.equal(unchanged.receipt.verified,true);
  assert.equal(unchanged.source,source);
});

test("direct command accepts stdin, emits a compact receipt, and never overwrites source or output",t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-direct-repair-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const input=join(dir,"input.gs"),output=join(dir,"candidate.gs"),failure=join(dir,"failure.gs");
  writeFileSync(input,source);
  const run=args=>spawnSync(process.execPath,[cli,"native-repair",...args],{input:source,encoding:"utf8",cwd:dir,timeout:30000});
  const success=run(["-",...goals,"--output",output]);
  assert.equal(success.status,0,success.stderr);
  const receipt=JSON.parse(success.stdout);
  assert.equal(receipt.verified,true);
  assert.equal(receipt.output,output);
  assert.equal(compileNative(readFileSync(output,"utf8")).semanticHash,receipt.semanticHash);
  assert.equal(readFileSync(input,"utf8"),source);
  const saved=readFileSync(output,"utf8");
  const collision=run([input,...goals,"--output",output]);
  assert.equal(collision.status,1);
  assert.equal(readFileSync(output,"utf8"),saved);
  const self=run([input,...goals,"--output",input]);
  assert.equal(self.status,1);
  assert.equal(readFileSync(input,"utf8"),source);
  const conflict=run([input,"fee=0","fee=1","--output",failure]);
  assert.equal(conflict.status,3);
  assert.equal(JSON.parse(conflict.stdout).verified,false);
  assert.equal(existsSync(failure),false);
  const direct=run([input,"fee=>before.result","--source"]);
  assert.equal(direct.status,0,direct.stderr);
  assert.equal(direct.stdout,source);
  const rejected=run([input,"fee=0","fee=1","--source"]);
  assert.equal(rejected.status,3);
  assert.equal(rejected.stdout,"");
  assert.equal(JSON.parse(rejected.stderr.trim()).verified,false);
  assert.equal(run([input,...goals,"--unknown"]).status,1);
  assert.equal(run([input,...goals,"--source","--output",failure]).status,1);
  assert.equal(run([input,"--output",failure]).status,1);
  const withResearch=run([input,...goals,"--evolution-store",join(dir,"research")]);
  assert.equal(withResearch.status,0,withResearch.stderr);
  assert.equal(JSON.parse(withResearch.stdout).semanticHash,receipt.semanticHash);
  assert.equal(existsSync(failure),false);
  assert.match(execFileSync(process.execPath,[cli,"--help"],{encoding:"utf8"}),/native-repair <source.gs/);
});
