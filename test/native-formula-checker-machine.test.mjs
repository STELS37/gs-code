import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {createNativeFormulaChecker,packLinearFormula,encodeFormulaCheckerRequest,formulaCheckerProgram,compileFormulaCheckerWasm} from "../src/native-formula-checker.mjs";
import {checkLinearRefutation} from "../src/native-linear-certificate.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {buildFormulaCheckerArtifacts,formulaCheckerLinuxOptions} from "../scripts/build-native-formula-checker.mjs";
import {generatedFormulaCases,splitCase,unitCase,orderingCase,randomStream} from "../integration/native-formula-checker/cases.mjs";
import {decodeFormulaFrame,parseFormulaResponses} from "../integration/native-formula-checker/wire.mjs";
const linux=process.platform==="linux"&&process.arch==="x64";
let directory,bundle;const checker=createNativeFormulaChecker();
before(()=>{if(linux){directory=mkdtempSync(join(tmpdir(),"gs-formula-checker-"));bundle=buildFormulaCheckerArtifacts(join(directory,"one"));}});
after(()=>{if(directory)rmSync(directory,{recursive:true,force:true});});
function run(input){
  const r=spawnSync(join(directory,"one","gs-formula-checker.elf"),[],{input,env:{PATH:""},timeout:30000,maxBuffer:16*1024*1024});
  assert.equal(r.error,undefined,r.error?.message);assert.equal(r.signal,null);return r;
}
const packed=c=>packLinearFormula(c.formula,c.parameters,c.certificate,{maxWork:2000000});
const frame=p=>encodeFormulaCheckerRequest(p.input,p.workspaceCells);
const oracle=c=>checkLinearRefutation(c.formula,c.parameters,c.certificate,{maxWork:2000000,timeoutMs:10000});

test("formula ELF/Wasm artifacts reproduce, import no host functions and reject mutations",{skip:!linux},()=>{
  assert.deepEqual(buildFormulaCheckerArtifacts(join(directory,"two")),bundle);
  assert.deepEqual(buildFormulaCheckerArtifacts(join(directory,"one")),bundle);
  for(const a of bundle.artifacts){
    const bytes=readFileSync(join(directory,"one",a.file));
    assert.equal(createHash("sha256").update(bytes).digest("hex"),a.sha256);
    assert.deepEqual(bytes,readFileSync(join(directory,"two",a.file)));
    if(a.target==="wasm32"){
      assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(bytes)),[{module:"env",name:"memory",kind:"memory"}]);continue;
    }
    assert.equal(a.runtime.interpreter,false);assert.equal(a.runtime.libc,false);assert.equal(a.runtime.dynamicLinker,false);
    assert.equal(a.runtime.isolation.noNewPrivileges,true);
    const offset=Number(bytes.readBigUInt64LE(32)),stride=bytes.readUInt16LE(54),count=bytes.readUInt16LE(56);
    for(let i=0;i<count;i++)assert.ok(![2,3].includes(bytes.readUInt32LE(offset+i*stride)));
    for(const at of [0,120,bytes.length-1]){
      const altered=Buffer.from(bytes);altered[at]^=1;
      assert.throws(()=>verifyNativeLinuxExecutable(formulaCheckerProgram(),"linear_formula_refutation_reply",altered,formulaCheckerLinuxOptions()));
    }
  }
  const changed=join(directory,"two","gs-formula-checker.wasm");writeFileSync(changed,Buffer.from([0]));
  assert.throws(()=>buildFormulaCheckerArtifacts(join(directory,"two")),/Refusing/);
});

test("standalone native process checks generated formulas, branch order and unit propagation",{skip:!linux},t=>{
  const cases=[...generatedFormulaCases(1024,0x53792bde),...Array.from({length:10},(_,i)=>splitCase(i)),unitCase(128),orderingCase()];
  const packs=cases.map(packed),r=run(Buffer.concat(packs.map(frame)));assert.equal(r.status,0,r.stderr.toString());
  const outputs=parseFormulaResponses(r.stdout);assert.equal(outputs.length,cases.length);
  cases.forEach((c,i)=>{
    assert.equal(outputs[i].status,0n,c.name);assert.equal(outputs[i].bytes.length,1,c.name);
    assert.equal(outputs[i].bytes[0],checker.checkEncoded(packs[i].input,packs[i].workspaceCells).code,c.name);
    assert.equal(outputs[i].bytes[0]===1,oracle(c).status==="verified",c.name);
  });
  t.diagnostic(`${cases.length} formula requests executed with empty PATH and checked independently`);
});

test("8192 mutated wire requests are admitted independently and checked without false authority",{skip:!linux},t=>{
  const seeds=[orderingCase(),splitCase(3),unitCase(12)].map(packed),next=randomStream(0x319adfa7),requests=[];
  for(let i=0;i<8192;i++){
    const seed=seeds[next(seeds.length)],input=seed.input.slice();
    for(let j=0;j<1+next(3);j++){
      const at=next(input.length),mode=next(4);
      input[at]=mode===0?input[at]^(1<<next(31)):mode===1?next(17)-8:mode===2?2147483647:-2147483648;
    }
    requests.push({input,workspaceCells:seed.workspaceCells});
  }
  const r=run(Buffer.concat(requests.map(frame)));assert.equal(r.status,0,r.stderr.toString());
  const outputs=parseFormulaResponses(r.stdout);assert.equal(outputs.length,requests.length);let accepted=0;
  requests.forEach((p,i)=>{
    assert.equal(outputs[i].status,0n);assert.equal(outputs[i].bytes.length,1);
    const code=outputs[i].bytes[0];assert.equal(code,checker.checkEncoded(p.input,p.workspaceCells).code,"wire case "+i);
    if(code===1){
      const decoded=decodeFormulaFrame(p.input);assert.ok(decoded.workspaceCells<=p.workspaceCells);
      assert.equal(oracle(decoded).status,"verified","wire authority "+i);accepted++;
    }
  });
  t.diagnostic(JSON.stringify({wireMutations:requests.length,independentlyValidatedAcceptances:accepted}));
});

test("truncated streams, attacker-sized arenas and tiny workspace fail closed",{skip:!linux},()=>{
  const p=packed(orderingCase()),bytes=frame(p);
  for(const cut of [1,7,15,17,bytes.length-1]){const r=run(bytes.subarray(0,cut));assert.notEqual(r.status,0);assert.equal(r.stdout.length,0);}
  for(const count of [2097152n,1n<<32n,(1n<<64n)-1n]){
    const huge=Buffer.alloc(16);huge.writeBigUInt64LE(count);huge.writeBigUInt64LE(16n,8);
    const r=run(huge);assert.notEqual(r.status,0);assert.equal(r.stdout.length,0);
  }
  for(const workspaceCells of [0,1,5]){
    const r=run(frame({...p,workspaceCells}));
    assert.ok(r.status!==0||parseFormulaResponses(r.stdout).every(r=>r.status!==0n||r.bytes[0]!==1));
  }
});

test("resident checker recovers after malformed, exhausted and incomplete requests",{skip:!linux},()=>{
  const p=packed(orderingCase()),bad=p.input.slice(),exhausted=p.input.slice();bad[0]=0;exhausted[10]=0;
  const requests=[{...p,input:bad},{...p,input:exhausted},{...p,workspaceCells:p.workspaceCells-1},p];
  const r=run(Buffer.concat(requests.map(frame)));assert.equal(r.status,0);
  assert.deepEqual(parseFormulaResponses(r.stdout).map(x=>[x.status,x.bytes[0]]),[[0n,2],[0n,5],[0n,4],[0n,1]]);
});

test("direct Wasm entries reject source/workspace overlap and retain input bytes",()=>{
  const artifact=compileFormulaCheckerWasm(),memory=new WebAssembly.Memory({initial:2,maximum:128});
  const instance=new WebAssembly.Instance(new WebAssembly.Module(artifact.bytes),{env:{memory}}),invoke=instance.exports.linear_formula_refutation$word;
  const p=packed(orderingCase()),base=64,inputBase=32768,words=new Int32Array(memory.buffer);
  words.fill(0x6123123);words.set(p.input,inputBase/4);const original=words.slice(inputBase/4,inputBase/4+p.input.length);
  invoke(p.workspaceCells,base,p.input.length,inputBase);
  assert.equal(words[base/4],1);assert.deepEqual(words.slice(inputBase/4,inputBase/4+p.input.length),original);
  assert.throws(()=>invoke(p.workspaceCells,inputBase,p.input.length,inputBase),WebAssembly.RuntimeError);
});
