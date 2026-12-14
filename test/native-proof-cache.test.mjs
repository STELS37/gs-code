import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,unlinkSync,writeFileSync,statSync,cpSync,symlinkSync,appendFileSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "@modelcontextprotocol/client/stdio";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {openNativeProofCache} from "../src/native-proof-cache.mjs";
import {compileNative} from "../src/native-language.mjs";
import {openNativeStore} from "../src/native-store.mjs";

const here=fileURLToPath(new URL("../",import.meta.url));
const cli=path.join(here,"src/cli.mjs"),entry=path.join(here,"src/mcp-stdio.mjs");
const sourceFile=path.join(here,"examples/native-wallet.gs");
const source=readFileSync(sourceFile,"utf8");
const fixture=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-native-proof-cache-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return {dir,cache:path.join(dir,"proof")};
};
const verify=async (cache,source)=>{
  const v=await createNativeVerifier({proofCacheDir:cache});
  try{return await v.check(source);}finally{await v.close();}
};
const stable=report=>report.functions.map(({name,semanticHash,executionHash,proofHash,status,counterexample})=>
  ({name,semanticHash,executionHash,proofHash,status,counterexample}));

test("definitive proofs survive a separate process and skip solver initialization on a complete cache hit",t=>{
  const {cache}=fixture(t);
  const run=()=>JSON.parse(execFileSync(process.execPath,[cli,"native-check",sourceFile,"--proof-cache",cache],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}));
  const first=run(),second=run();
  assert.equal(first.status,"proven");
  assert.equal(first.checked,4);
  assert.equal(first.solverInitialized,false);
  assert.equal(first.nativeChecked,3);
  assert.equal(first.constructionChecked,1);
  assert.equal(first.externalChecked,0);
  assert.equal(first.persistent.writes,4);
  assert.equal(second.checked,0);
  assert.equal(second.reused,4);
  assert.equal(second.solverInitialized,false);
  assert.equal(second.persistent.hits,4);
  assert.deepEqual(stable(first),stable(second));
  if(process.getuid){
    assert.equal(statSync(cache).mode&0o077,0);
    assert.equal(statSync(path.join(cache,"key")).mode&0o077,0);
  }
});

test("persistent proof identities invalidate dependent changes but survive renames and revalidate counterexamples",async t=>{
  const {cache}=fixture(t);
  const first=await verify(cache,source);
  const changed=source.replace("= balance - amount;","= balance + amount;");
  const bad=await verify(cache,changed);
  assert.equal(bad.checked,3);
  assert.equal(bad.persistent.hits,1);
  assert.equal(bad.status,"failed");
  assert.equal(bad.functions[0].status,"failed");
  assert.equal(bad.functions[2].status,"failed");
  const renamed=await verify(cache,changed.replaceAll("balance","funds").replaceAll("amount","charge").replaceAll("debit","withdraw"));
  assert.equal(renamed.checked,0);
  assert.equal(renamed.solverInitialized,false);
  assert.equal(renamed.status,"failed");
  assert.deepEqual(Object.keys(renamed.functions[0].counterexample.arguments),["funds","charge"]);
  const original=await verify(cache,source);
  assert.equal(original.checked,0);
  assert.deepEqual(stable(original),stable(first));
});

test("altered cache rows or a lost authentication key cannot establish a proof",async t=>{
  const {cache}=fixture(t);
  const bad="fn bad(x:int) -> int ensures result > x = x;";
  const initial=await verify(cache,bad);
  assert.equal(initial.status,"failed");
  const packs=readdirSync(cache).filter(n=>n.endsWith(".pack"));
  assert.equal(packs.length,1);
  const file=path.join(cache,packs[0]),pack=JSON.parse(readFileSync(file,"utf8"));
  assert.equal(pack.rows.length,1);assert.ok(pack.rows[0][2].includes("failed"));
  pack.rows[0][2]=JSON.stringify({status:"proven",postconditions:1});
  writeFileSync(file,JSON.stringify(pack));
  const rechecked=await verify(cache,bad);
  assert.equal(rechecked.persistent.invalid,1);
  assert.equal(rechecked.checked,1);
  assert.equal(rechecked.status,"failed");
  unlinkSync(path.join(cache,"key"));
  const reset=await verify(cache,bad);
  assert.equal(reset.persistent.invalid,1);
  assert.equal(reset.checked,1);
  assert.equal(reset.status,"failed");
});

test("a bad cache location degrades to fresh verification and unspecified behavior never becomes proven",async t=>{
  const {dir,cache}=fixture(t);
  const file=path.join(dir,"not-a-directory");
  writeFileSync(file,"unavailable");
  const fallback=await verify(file,source);
  assert.equal(fallback.status,"proven");
  assert.equal(fallback.persistent.enabled,false);
  assert.ok(fallback.persistent.error);
  const unchecked=await verify(cache,"fn f(x:int) -> int = x;");
  assert.equal(unchecked.status,"unchecked");
  assert.equal(unchecked.solverInitialized,false);
  assert.equal(unchecked.persistent.writes,0);
  const disk=openNativeProofCache(cache);
  try{
    assert.equal(disk.write(new Map([["a".repeat(64),{status:"unknown",postconditions:1}]])),0);
    assert.equal(disk.stats().entries,0);
  }finally{disk.close();}
});

test("persistent proof cache is bounded and does not retain unresolved results",t=>{
  const {cache}=fixture(t);
  const disk=openNativeProofCache(cache);
  try{
    const items=new Map(Array.from({length:4100},(_,i)=>[i.toString(16).padStart(64,"0"),{status:"proven",postconditions:1}]));
    disk.write(items);
    assert.equal(disk.stats().entries,4096);
    assert.equal(disk.read("0".repeat(64)).status,"miss");
    assert.equal(disk.read((4099).toString(16).padStart(64,"0")).status,"hit");
  }finally{disk.close();}
});

test("standard MCP reopens the stored program with no new proof work",async t=>{
  const {cache,dir}=fixture(t),file=path.join(dir,"program.sqlite"),store=openNativeStore(file);
  try{store.initialize(compileNative(source));}finally{store.close();}
  const connect=async()=>{
    const client=new Client({name:"proof-cache-restart-test",version:"1.0.0"});
    try{
      await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-store",file,"--proof-cache",cache]}));
      const result=await client.callTool({name:"gs_native_status",arguments:{}});
      assert.notEqual(result.isError,true,JSON.stringify(result));
      return result.structuredContent;
    }finally{await client.close();}
  };
  const a=await connect(),b=await connect();
  assert.equal(a.verification.checked,4);
  assert.equal(b.verification.checked,0);
  assert.equal(b.verification.persistent.hits,4);
  assert.equal(b.verification.solverInitialized,false);
  assert.equal(a.semanticHash,b.semanticHash);
});

test("a changed verifier implementation uses a different persistent namespace",t=>{
  const {dir,cache}=fixture(t);
  const run=entry=>JSON.parse(execFileSync(process.execPath,[entry,"native-check",sourceFile,"--proof-cache",cache],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}));
  const first=run(cli);
  const clone=path.join(dir,"implementation");
  cpSync(path.join(here,"src"),path.join(clone,"src"),{recursive:true});
  symlinkSync(path.join(here,"node_modules"),path.join(clone,"node_modules"),"junction");
  appendFileSync(path.join(clone,"src/native-proof.mjs"),"\n// independent implementation version\n");
  const changed=run(path.join(clone,"src/cli.mjs"));
  assert.equal(changed.checked,4);
  assert.equal(changed.persistent.hits,0);
  assert.equal(changed.persistent.misses,4);
  assert.deepEqual(stable(first),stable(changed));
  const original=run(cli);
  assert.equal(original.checked,0);
  assert.equal(original.persistent.hits,4);
});


test("native packs refresh across resident agents and retire stale staging files without SQLite",t=>{
  const {cache}=fixture(t),a=openNativeProofCache(cache),b=openNativeProofCache(cache);
  try{
    const first="a".repeat(64),second="b".repeat(64);
    assert.equal(a.read(first).status,"miss");
    b.write(new Map([[first,{status:"proven",postconditions:1}]]));
    assert.equal(a.read(first).result.postconditions,1);
    a.write(new Map([[second,{status:"proven",postconditions:2}]]));
    assert.equal(b.read(second).result.postconditions,2);
    b.write(new Map([[first,{status:"proven",postconditions:3}]]));
    assert.equal(a.read(first).result.postconditions,3);
    assert.equal(a.stats().entries,2);
    assert.equal(readdirSync(cache).includes("results.sqlite"),false);
    assert.equal(readdirSync(cache).some(n=>n.startsWith(".memo-stage-")),false);
    const legacy=path.join(cache,"results.sqlite");
    writeFileSync(legacy,"obsolete proof memo");
    const c=openNativeProofCache(cache);
    try{assert.equal(c.read(first).result.postconditions,3);assert.equal(readFileSync(legacy,"utf8"),"obsolete proof memo");}
    finally{c.close();}
  }finally{a.close();b.close();}
});

test("malformed or oversized packs produce misses or invalid results, never new proofs",t=>{
  const {cache}=fixture(t),a=openNativeProofCache(cache);
  try{
    const key="c".repeat(64);
    a.write(new Map([[key,{status:"proven",postconditions:1}]]));
    const file=path.join(cache,readdirSync(cache).find(n=>n.endsWith(".pack")));
    writeFileSync(file,"broken");
    assert.equal(a.read(key).status,"invalid");
    a.write(new Map([[key,{status:"proven",postconditions:2}]]));
    assert.equal(a.read(key).result.postconditions,2);
    writeFileSync(file,"x".repeat(1024*1024));
    assert.equal(a.read(key).status,"invalid");
    assert.equal(a.stats().entries,0);
  }finally{a.close();}
});
