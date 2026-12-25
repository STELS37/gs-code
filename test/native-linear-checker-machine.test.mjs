import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {createNativeLinearChecker,packLinearBranch,encodeLinearCheckerRequest,linearCheckerProgram} from "../src/native-linear-checker.mjs";
import {checkLinearBranchRefutation} from "../src/native-linear-certificate.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {buildLinearCheckerArtifacts,linearCheckerLinuxOptions} from "../scripts/build-native-linear-checker.mjs";
import {generatedLinearCases,boundaryLinearCases,randomStream,parametersFor} from "../integration/native-linear-checker/cases.mjs";
const linux=process.platform==="linux"&&process.arch==="x64";
let directory,bundle;const checker=createNativeLinearChecker();
before(()=>{if(linux){directory=mkdtempSync(join(tmpdir(),"gs-linear-checker-"));bundle=buildLinearCheckerArtifacts(join(directory,"one"));}});
after(()=>{if(directory)rmSync(directory,{recursive:true,force:true});});
function run(input){
  const file=join(directory,"one","gs-linear-checker.elf");
  const r=spawnSync(file,[],{input,env:{PATH:""},timeout:30000,maxBuffer:16*1024*1024});
  assert.equal(r.error,undefined,r.error?.message);assert.equal(r.signal,null);return r;
}
function frame(c){const p=packLinearBranch(c.rows,c.parameters,c.proof);return encodeLinearCheckerRequest(p.input,p.workspaceCells);}
function results(output){
  const values=[];let at=0;
  while(at<output.length){
    assert.ok(at+16<=output.length);const status=Number(output.readBigUInt64LE(at)),length=Number(output.readBigUInt64LE(at+8));at+=16;
    assert.ok(at+length<=output.length);values.push({status,bytes:output.subarray(at,at+length)});at+=length;
  }
  return values;
}

test("ELF and WASM bundles reproduce and reject artifact tampering",{skip:!linux},()=>{
  const again=buildLinearCheckerArtifacts(join(directory,"two"));assert.deepEqual(again,bundle);
  assert.deepEqual(buildLinearCheckerArtifacts(join(directory,"one")),bundle);
  for(const a of bundle.artifacts){
    const bytes=readFileSync(join(directory,"one",a.file));
    assert.equal(createHash("sha256").update(bytes).digest("hex"),a.sha256);
    assert.deepEqual(bytes,readFileSync(join(directory,"two",a.file)));
    if(a.target!=="linux-x86_64")continue;
    assert.equal(a.runtime.interpreter,false);assert.equal(a.runtime.libc,false);assert.equal(a.runtime.dynamicLinker,false);
    assert.equal(a.runtime.isolation.noNewPrivileges,true);
    const options=linearCheckerLinuxOptions({resident:a.resident});
    assert.equal(verifyNativeLinuxExecutable(linearCheckerProgram(),"linear_refutation_reply",bytes,options).status,"reproduced");
    const altered=Buffer.from(bytes);altered[altered.length-1]^=1;
    assert.throws(()=>verifyNativeLinuxExecutable(linearCheckerProgram(),"linear_refutation_reply",altered,options));
    // Independent ELF program-header inspection: no PT_INTERP or PT_DYNAMIC.
    const offset=Number(bytes.readBigUInt64LE(32)),stride=bytes.readUInt16LE(54),count=bytes.readUInt16LE(56);
    for(let i=0;i<count;i++)assert.ok(![2,3].includes(bytes.readUInt32LE(offset+i*stride)));
  }
  const changed=join(directory,"two","gs-linear-checker.wasm");writeFileSync(changed,Buffer.from([0]));
  assert.throws(()=>buildLinearCheckerArtifacts(join(directory,"two")),/Refusing/);
  assert.deepEqual(readFileSync(changed),Buffer.from([0]));
});

test("independent ELF execution checks 2115 generated and boundary certificates",{skip:!linux},t=>{
  const cases=[...generatedLinearCases(2048),...boundaryLinearCases().filter(c=>!c.name.includes("unsupported"))];
  const r=run(Buffer.concat(cases.map(frame)),true);assert.equal(r.status,0,r.stderr.toString());
  const actual=results(r.stdout);assert.equal(actual.length,cases.length);
  cases.forEach((c,i)=>{
    assert.equal(actual[i].status,0,c.name);assert.equal(actual[i].bytes.length,1,c.name);
    const expected=checker.checkBranch(c.rows,c.parameters,c.proof);
    assert.equal(actual[i].bytes[0],expected.code,c.name);
    if(expected.status==="verified")assert.equal(checkLinearBranchRefutation(c.rows,c.parameters,c.proof).status,"verified");
  });
  const one=run(frame(cases[0]));assert.equal(one.status,0);assert.deepEqual(results(one.stdout).map(r=>[r.status,r.bytes[0]]),[[0,1]]);
  t.diagnostic(`${cases.length} native requests executed with empty PATH and no dynamic runtime`);
});

test("4096 adversarial native traces agree with independent BigInt checker",{skip:!linux},t=>{
  const next=randomStream(0x126819),parameters=parametersFor(2),cases=[];
  for(let i=0;i<4096;i++){
    const rows=Array.from({length:2+next(4)},()=>({a:[BigInt(next(17)-8),BigInt(next(17)-8)],b:BigInt(next(41)-20)}));
    const steps=Array.from({length:next(5)},(_,j)=>next(3)===0?["d",next(rows.length+j+2)-1]:
      ["e",next(rows.length+j+2)-1,next(rows.length+j+2)-1,next(4)-1]);
    cases.push({rows,parameters,proof:{steps,contradiction:next(rows.length+steps.length)}});
  }
  const r=run(Buffer.concat(cases.map(frame)),true);assert.equal(r.status,0);
  const actual=results(r.stdout);assert.equal(actual.length,cases.length);
  cases.forEach((c,i)=>{assert.equal(actual[i].status,0);assert.equal(actual[i].bytes[0]===1,
    checkLinearBranchRefutation(c.rows,c.parameters,c.proof).status==="verified","case "+i);});
  t.diagnostic("4096 independently generated native adversarial cases, including invalid signs and references");
});

test("truncation, oversized frame and undersized workspace fail closed",{skip:!linux},()=>{
  const c=generatedLinearCases(1)[0],bytes=frame(c);
  for(const cut of [1,7,15,bytes.length-1]){const r=run(bytes.subarray(0,cut));assert.notEqual(r.status,0);assert.equal(r.stdout.length,0);}
  for(const count of [2097152n,1n<<32n]){const huge=Buffer.alloc(16);huge.writeBigUInt64LE(count);huge.writeBigUInt64LE(16n,8);const r=run(huge);assert.notEqual(r.status,0);assert.equal(r.stdout.length,0);}
  const p=packLinearBranch(c.rows,c.parameters,c.proof);
  const small=run(encodeLinearCheckerRequest(p.input,5));assert.ok(small.status!==0||results(small.stdout).every(r=>r.status!==0||r.bytes[0]!==1));
});

test("resident worker recovers after semantic rejection and resource exhaustion",{skip:!linux},()=>{
  const c=generatedLinearCases(1)[0],p=packLinearBranch(c.rows,c.parameters,c.proof);
  const bad=p.input.slice();bad[0]=0;const exhausted=p.input.slice();exhausted[5]=0;
  const overflow=p.input.slice();overflow[6]=-2147483648;
  const input=Buffer.concat([encodeLinearCheckerRequest(bad,p.workspaceCells),
    encodeLinearCheckerRequest(exhausted,p.workspaceCells),encodeLinearCheckerRequest(overflow,p.workspaceCells),
    encodeLinearCheckerRequest(p.input,p.workspaceCells-1),frame(c)]);
  const r=run(input,true);assert.equal(r.status,0);
  assert.deepEqual(results(r.stdout).map(r=>[r.status,r.bytes[0]]),[[0,2],[0,5],[0,3],[0,4],[0,1]]);
});
