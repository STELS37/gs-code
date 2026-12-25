import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,unlinkSync,writeFileSync,statSync,cpSync,symlinkSync,appendFileSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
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
  // The incorrect debit identity does not invalidate its independent
  // nonnegative-balance property or the display's sufficient theorem.
  assert.equal(bad.checked,2);
  assert.equal(bad.persistent.hits,2);
  assert.equal(bad.compositionReused,1);
  assert.equal(bad.status,"failed");
  assert.equal(bad.functions[0].status,"failed");
  assert.equal(bad.functions[0].properties.find(p=>p.postconditions.includes(2)).status,"proven");
  assert.equal(bad.functions[2].status,"failed");
  assert.equal(bad.functions[3].status,"proven");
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

test("an unmaterialized bootstrap target has its own reusable toolchain identity",t=>{
  const {dir,cache}=fixture(t),clone=path.join(dir,"future-target");
  cpSync(path.join(here,"src"),path.join(clone,"src"),{recursive:true});
  symlinkSync(path.join(here,"node_modules"),path.join(clone,"node_modules"),"junction");
  const registry=path.join(clone,"src/selfhost/modules.mjs"),seed=path.join(clone,"src/generated/native-future-provenance-test.mjs");
  const anchor="export const selfhostModules=Object.freeze([";
  const original=readFileSync(registry,"utf8");
  assert.ok(original.includes(anchor));
  writeFileSync(registry,original.replace(anchor,anchor+"\n  Object.freeze({source:\"selfhost/future-provenance-test.gs\",output:\"generated/native-future-provenance-test.mjs\"}),"));
  const run=()=>JSON.parse(execFileSync(process.execPath,[path.join(clone,"src/cli.mjs"),"native-check",sourceFile,"--proof-cache",cache],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}));
  const absent=run();
  assert.equal(absent.status,"proven");
  assert.equal(absent.persistent.enabled,true);
  assert.equal(run().checked,0);
  writeFileSync(seed,"export const unusedFixture = 1;\n");
  const present=run();
  assert.equal(present.persistent.hits,0);
  assert.equal(present.checked,absent.checked);
  assert.deepEqual(stable(absent),stable(present));
  assert.equal(run().checked,0);
  unlinkSync(seed);
  assert.equal(run().checked,0);
});

test("tampered independent property facts cannot authorize a false guarantee",async t=>{
  const {cache}=fixture(t);
  const a=await verify(cache,"fn f(x:int)->int ensures result>=x ensures result<=x+2=x+1;");
  assert.equal(a.status,"proven");assert.equal(a.propertyPersistent.writes,1);
  const bad="fn f(x:int)->int ensures result<=x=x+1;";
  const v=await createNativeVerifier({solver:"native"});
  let falseKey;
  try{
    const r=await v.check(bad);assert.equal(r.status,"failed");
    falseKey=r.functions[0].properties[0].key;
  }finally{await v.close();}
  let changed=0;
  for(const name of readdirSync(cache).filter(n=>n.endsWith(".pack"))){
    const file=path.join(cache,name),pack=JSON.parse(readFileSync(file,"utf8"));
    let touched=false;
    for(const row of pack.rows){
      const value=JSON.parse(row[2]);
      if(value.schema!=="gs-code/contract-property-facts-v1")continue;
      row[2]=JSON.stringify({...value,facts:[falseKey]});changed++;touched=true;
    }
    if(touched)writeFileSync(file,JSON.stringify(pack));
  }
  assert.equal(changed,1);
  const result=await verify(cache,bad);
  assert.equal(result.status,"failed");assert.equal(result.propertyPersistent.invalid,1);
  assert.equal(result.functions[0].counterexample.result,"1");
  assert.equal(result.functions[0].properties[0].status,"failed");
});

test("semantic evidence survives equivalent body, guard, contract and call argument rewrites across reopened verifiers",async t=>{
  const {cache}=fixture(t);
  const firstSource="fn f(x:int)->int requires x>=0 ensures result>=0 ensures result==x+x=x+x; "+
    "fn g(x:int)->int requires x>=0 ensures result>=0=f(x);";
  const secondSource="fn f(y:int)->int requires 2*y>=-1 ensures !(result<0) ensures result==2*y=2*y; "+
    "fn g(y:int)->int requires !(y<0) ensures 3*result>=-2=f(y+0);";
  const first=await verify(cache,firstSource);
  assert.equal(first.status,"proven");assert.equal(first.checked,2);
  const second=await verify(cache,secondSource);
  assert.equal(second.status,"proven");assert.equal(second.checked,0);
  assert.equal(second.semanticReused,2);assert.equal(second.reused,2);
  assert.equal(second.nativeChecked,0);assert.equal(second.compositionChecked,0);
  assert.equal(second.externalChecked,0);assert.equal(second.propertyChecked,0);
  assert.equal(second.propertyPersistent.hits,2);assert.equal(second.propertyPersistent.writes,0);
  for(let i=0;i<2;i++){
    assert.notEqual(second.functions[i].proofHash,first.functions[i].proofHash);
    assert.notEqual(second.functions[i].executionHash,first.functions[i].executionHash);
    assert.equal(second.functions[i].certificateAvailable,undefined);
  }
  const v=await createNativeVerifier({solver:"native",proofCacheDir:cache});
  try{
    assert.equal((await v.certificate(compileNative(secondSource),"f")).status,"not-available");
  }finally{await v.close();}
  // A genuinely narrower callee domain is not an algebraic rewrite.
  const narrowed=await verify(cache,secondSource.replace("2*y>=-1","y>=1"));
  assert.equal(narrowed.status,"failed");assert.equal(narrowed.semanticReused,0);
  assert.equal(narrowed.functions[1].counterexample.failure,"call-precondition");
  assert.equal(narrowed.functions[1].counterexample.arguments.y,"0");
});

test("semantic proof facts project to the current postcondition positions and prove only the residual",async t=>{
  const {cache}=fixture(t);
  const first=await verify(cache,"fn f(x:int)->int ensures result>=x ensures result<=x+2=x+1;");
  assert.equal(first.status,"proven");
  const second=await verify(cache,"fn f(y:int)->int ensures 3*(result-y)<=6 ensures result<y ensures 2*(result-y)>=0=y+2-1;");
  assert.equal(second.status,"failed");
  assert.equal(second.propertyReused,2);assert.equal(second.propertyChecked,1);
  assert.equal(second.propertyPersistent.hits,1);
  assert.deepEqual(second.functions[0].counterexample.failedPostconditions,[2]);
  assert.equal(second.functions[0].properties.find(p=>p.postconditions[0]===2).status,"failed");
  assert.ok(second.functions[0].properties.filter(p=>p.postconditions[0]!==2).every(p=>p.status==="proven"));
  const third=await verify(cache,"fn f(z:int)->int ensures !(result<z || result>z+2)=z+1;");
  assert.equal(third.status,"proven");assert.equal(third.checked,0);
  assert.equal(third.semanticReused,1);
});

test("equivalent Boolean implementations and distributive contracts share positive facts in one session",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const first=await v.check("fn f(a:bool,b:bool,c:bool)->bool ensures result==(a && (b || c))=(a && b)||(a && c); "+
      "fn g(x:bool,y:bool,z:bool)->bool ensures (x && y || x && z)==result=x && (y || z);");
    assert.equal(first.status,"proven");
    assert.equal(first.checked,1);assert.equal(first.semanticReused,1);
    const second=await v.check("fn f(a:bool,b:bool,c:bool)->bool ensures result==(a && (b || c))=!( !a || (!b && !c));");
    assert.equal(second.status,"proven");assert.equal(second.checked,0);assert.equal(second.semanticReused,1);
    const wrong=await v.check("fn f(a:bool,b:bool,c:bool)->bool ensures result==(a && (b || c))=a && b && c;");
    assert.equal(wrong.status,"failed");assert.equal(wrong.semanticReused,0);
    assert.ok(wrong.functions[0].counterexample);
  }finally{await v.close();}
});

test("semantic identities never cancel a partial invocation or its guarding decision",async t=>{
  const {cache}=fixture(t);
  const firstSource="fn leaf(x:int)->int requires x>=0=x; "+
    "fn f(x:int)->int ensures result==0=x<0?0:leaf(x)-leaf(x);";
  const first=await verify(cache,firstSource);
  assert.equal(first.functions[1].status,"proven");
  const bad=await verify(cache,firstSource.replace("x<0?0:leaf(x)-leaf(x)","leaf(x)-leaf(x)"));
  assert.equal(bad.status,"failed");assert.equal(bad.semanticReused,0);
  assert.equal(bad.functions[1].counterexample.failure,"call-precondition");
  assert.ok(BigInt(bad.functions[1].counterexample.arguments.x)<0n);
});

test("shared integer DAGs retain proof evidence without expanding their source occurrences",async t=>{
  const {cache}=fixture(t),depth=36;
  const body="let q0=x+0 in "+Array.from({length:depth},(_,i)=>
    "let q"+(i+1)+"=q"+i+"+q"+i+" in ").join("")+"q"+depth;
  const scale=String(1n<<36n);
  const source="fn f(x:int)->int requires x>=0 ensures result=="+scale+"*x="+body+";";
  const compact="fn f(x:int)->int requires 2*x>=-1 ensures result=="+scale+"*x="+scale+"*x;";
  const v=await createNativeVerifier({solver:"native",proofCacheDir:cache});
  try{
    const first=await v.checkProgram(compileNative(source,{schema:"gs-code/native-v1"}));
    assert.equal(first.status,"proven");
    const second=await v.checkProgram(compileNative(compact,{schema:"gs-code/native-v1"}));
    assert.equal(second.status,"proven");assert.equal(second.checked,0);
    assert.equal(second.semanticReused,1);
    assert.notEqual(second.functions[0].proofHash,first.functions[0].proofHash);
  }finally{await v.close();}
});
