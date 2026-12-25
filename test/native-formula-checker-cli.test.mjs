import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {compileNative} from "../src/native-language.mjs";
import {createNativeCertificate,createNativeVerifier} from "../src/native-proof.mjs";
const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
const source="fn f(x:int,y:int)->int requires x<=y && y<=10 ensures result<=10 = x;";
function directory(t){const dir=mkdtempSync(join(tmpdir(),"gs-formula-cli-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;}
function put(dir,name,value){const path=join(dir,name);writeFileSync(path,typeof value==="string"?value:JSON.stringify(value));return path;}
function command(args){
  const result=spawnSync(process.execPath,[cli,...args],{env:{PATH:""},encoding:"utf8",timeout:30000});
  assert.equal(result.error,undefined,result.error?.message);assert.equal(result.signal,null);return result;
}
function success(args){const r=command(args);assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);}

test("existing certificate CLI explicitly selects the GS kernel and preserves its default",t=>{
  const dir=directory(t),input=put(dir,"source.gs",source),proof=createNativeCertificate(source,"f"),
    direct=put(dir,"proof.json",proof.certificate),wrapped=put(dir,"wrapped.json",proof);
  for(const file of [direct,wrapped]){
    const native=success(["native-certificate-check",input,"f",file,"--refutation-kernel","gs-wasm"]);
    assert.equal(native.status,"verified");assert.equal(native.kernel,"gs-linear-formula-v1");
    const implicit=success(["native-certificate-check",input,"f",file]),explicit=success(["native-certificate-check",input,"f",file,"--refutation-kernel","host"]);
    assert.equal(implicit.kernel,undefined);assert.deepEqual(explicit,implicit);
    assert.equal(native.obligationHash,implicit.obligationHash);
  }
  const changed=put(dir,"changed.gs",source.replace("= x;","= x+1;"));
  const r=command(["native-certificate-check",changed,"f",direct,"--refutation-kernel","gs-wasm"]);
  assert.equal(r.status,3);assert.equal(JSON.parse(r.stdout).status,"rejected");
});

test("kernel CLI options reject missing, duplicate, unknown and trailing values rather than ignoring them",t=>{
  const dir=directory(t),input=put(dir,"source.gs",source),proof=put(dir,"proof.json",createNativeCertificate(source,"f").certificate);
  for(const flags of [["--refutation-kernel"],["--refutation-kernel","unknown"],["--refutation-kernel","HOST"],
    ["--kernel","gs-wasm"],["--refutation-kernel","gs-wasm","--refutation-kernel","host"],
    ["--refutation-kernel","gs-wasm","extra"],["--refutation-kernel","gs-wasm","--max-work","0"]]){
    const r=command(["native-certificate-check",input,"f",proof,...flags]);
    assert.equal(r.status,1,JSON.stringify(flags));assert.match(r.stderr,/certificate check options/);
    assert.doesNotMatch(r.stdout,/"status"\s*:\s*"verified"/);
  }
  const help=command(["--help"]);assert.equal(help.status,0);
  assert.equal((help.stdout.match(/\[--refutation-kernel host\|gs-wasm\]/g)??[]).length,2);
});

test("native CLI range exhaustion has a nonzero exit and never falls through to hosted verification",t=>{
  const dir=directory(t),text="fn f(x:int,y:int)->int requires x<=y && y<=1000000000000 ensures result<=1000000000000 = x;",
    input=put(dir,"large.gs",text),proof=put(dir,"large-proof.json",createNativeCertificate(text,"f").certificate);
  assert.equal(success(["native-certificate-check",input,"f",proof]).status,"verified");
  const bounded=command(["native-certificate-check",input,"f",proof,"--refutation-kernel","gs-wasm"]);
  assert.equal(bounded.status,3);assert.equal(JSON.parse(bounded.stdout).status,"unknown");
});

test("existing relation-certificate CLI uses the same closed kernel selection and source binding",async t=>{
  const dir=directory(t),before="fn f(x:int,y:int)->int requires x<=y && y<=10 = x;",
    after=before.replace("= x;","= x<=10 ? x : 10;"),a=compileNative(before),b=compileNative(after),
    goal={function:"f",ensures:[{op:"eq",args:[{op:"var",name:"after.result"},{op:"var",name:"before.result"}]}]},
    selector={kind:"goal",goal},v=await createNativeVerifier({solver:"native",knowledge:false});
  let certificate;
  try{assert.equal((await v.verifyGoals(a,b,[goal])).status,"proven");const r=await v.relationCertificate(a,b,selector);assert.equal(r.status,"available");certificate=r.certificate;}
  finally{await v.close();}
  const old=put(dir,"before.gs",before),next=put(dir,"after.gs",after),bundle=put(dir,"relation.json",{selector,certificate});
  const baseline=success(["native-relation-certificate-check",old,next,bundle]),
    native=success(["native-relation-certificate-check",old,next,bundle,"--refutation-kernel","gs-wasm"]);
  assert.equal(native.status,"verified");assert.equal(native.kernel,"gs-linear-formula-v1");
  assert.equal(native.obligationHash,baseline.obligationHash);assert.equal(native.steps,baseline.steps);
  const invalid=command(["native-relation-certificate-check",old,next,bundle,"--refutation-kernel","unknown"]);
  assert.equal(invalid.status,1);assert.match(invalid.stderr,/certificate check options/);
  const changed=put(dir,"wrong.gs",before.replace("= x;","= x+1;"));
  const rejected=command(["native-relation-certificate-check",old,changed,bundle,"--refutation-kernel","gs-wasm"]);
  assert.equal(rejected.status,3);assert.equal(JSON.parse(rejected.stdout).status,"rejected");
});
