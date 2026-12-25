import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,renameSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";

const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
function invoke(args,input){
  const p=spawnSync(process.execPath,[cli,...args],{input,encoding:"utf8",maxBuffer:4*1024*1024});
  if(p.error)throw p.error;
  return p;
}
function ok(args,input){
  const p=invoke(args,input);assert.equal(p.status,0,p.stderr);
  return JSON.parse(p.stdout);
}
function refused(args,input,reason){
  const p=invoke(args,input);assert.notEqual(p.status,0);assert.match(p.stderr,reason);
}
function fixture(t,extra=0){
  const dir=mkdtempSync(join(tmpdir(),"gs-module-cli-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const store=join(dir,"native"),file=join(dir,"compiler.gs");
  const source=["fn inc(x:int)->int=x+1;",...Array.from({length:extra},(_,i)=>"fn prior_"+i+"(x:int)->int=x+"+i+";")].join("\n");
  writeFileSync(file,source);
  ok(["native-store-init",store,file,"--graph"]);
  renameSync(file,file+".offline");
  return {dir,store,file,source};
}

test("pinned module export reads the stored program, not a mutable source file or implicit head",t=>{
  const {store,file}=fixture(t),whole=ok(["native-store-export",store,"--modules","0"]);
  const one=ok(["native-store-export",store,"--module",file,"0"]);
  assert.deepEqual(one,{schema:"gs-code/native-module-view-v1",revision:0,baseRevision:0,
    programSemanticHash:whole.semanticHash,module:whole.modules[0]});
  refused(["native-store-export",store,"--module",file],undefined,/revision/);
  refused(["native-store-export",store,"--module",file,"999999999999999999"],undefined,/revision/);
  refused(["native-store-export",store,"--module","missing.gs","0"],undefined,/Unknown native module/);
});

test("two independent CLI clients admit once, reject stale admission and retain pinned ownership",t=>{
  const {dir,store,file,source}=fixture(t,40);
  const call=["native-store-admit",store,"-"];
  const first={expectedRevision:0,modules:[{path:"next/helper.gs",source:"fn twice_inc(x:int)->int=inc(inc(x));"}]};
  const second={expectedRevision:0,modules:[{path:"next/result.gs",source:"fn result_fn(x:int)->int=twice_inc(x)+1;"}]};
  const peerOne=ok(["native-store-export",store,"--module",file,"0"]);
  const peerTwo=ok(["native-store-export",store,"--module",file,"0"]);
  assert.equal(peerOne.programSemanticHash,peerTwo.programSemanticHash);
  refused(call,JSON.stringify({modules:first.modules}),/expectedRevision/);
  const admitted=ok(call,JSON.stringify(first));assert.equal(admitted.revision,1);
  refused(call,JSON.stringify(second),/stale/i);
  const historical=ok(["native-store-export",store,"--modules","0"]);
  assert.deepEqual(historical.modules.map(m=>m.path),[file]);assert.equal(historical.baseRevision,0);
  refused(["native-store-export",store,"--module","next/helper.gs","0"],undefined,/Unknown native module/);
  const a=ok(["native-store-export",store,"--module","next/helper.gs","1"]);
  assert.deepEqual(a.module.dependencies,[file]);assert.equal(a.baseRevision,1);
  second.expectedRevision=1;
  const requestPath=join(dir,"request.json");writeFileSync(requestPath,JSON.stringify(second));
  assert.equal(ok(["native-store-admit",store,requestPath]).revision,2);
  const b=ok(["native-store-export",store,"--module","next/result.gs","2"]);
  assert.deepEqual(b.module.dependencies,["next/helper.gs"]);
  assert.deepEqual(ok(["native-store-export",store,"--module","next/helper.gs","1"]),a);
  const whole=ok(["native-store-export",store,"--modules","2"]);
  assert.equal(whole.baseRevision,2);assert.deepEqual(whole.modules.map(m=>m.path),[file,"next/helper.gs","next/result.gs"]);
  const parsed=compileNative(whole.modules.map(m=>m.source).join("\n"),{schema:nativeGraphSchema});
  assert.equal(parsed.semanticHash,b.programSemanticHash);
  assert.equal(runNativeProgram(parsed,"result_fn",{x:10n}),13n);
  t.diagnostic(JSON.stringify({scope:"fixed two-client fixture; UTF-8 bytes, not tokens or CPU",
    existingSourceBytes:Buffer.byteLength(source),newSourceBytes:first.modules.reduce((n,m)=>n+Buffer.byteLength(m.source),0),
    submittedRequestBytes:Buffer.byteLength(JSON.stringify(first)),selectedResponseBytes:Buffer.byteLength(JSON.stringify(b)),
    fullProjectionBytes:Buffer.byteLength(JSON.stringify(whole))}));
});
