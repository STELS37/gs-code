import test from "node:test";
import assert from "node:assert/strict";
import {createNativeLinearChecker,packLinearBranch,linearCheckerProgram,compileLinearCheckerWasm} from "../src/native-linear-checker.mjs";
import {checkLinearBranchRefutation,checkLinearRefutation,linearBranches,linearRefutationSchema} from "../src/native-linear-certificate.mjs";
import {createLinearAlgebra} from "../src/native-linear.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {generatedLinearCases,boundaryLinearCases,parametersFor} from "../integration/native-linear-checker/cases.mjs";
const checker=createNativeLinearChecker(),program=linearCheckerProgram();
const {nativeFunctions:f}=await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)));
const base={parameters:parametersFor(1),rows:[{a:[1n],b:0n},{a:[-1n],b:-1n}],proof:{steps:[["e",0,1,0]],contradiction:2}};
const check=(c,options)=>checker.checkBranch(c.rows,c.parameters,c.proof,options);
const reference=c=>checkLinearBranchRefutation(c.rows,c.parameters,c.proof);
const packed=c=>packLinearBranch(c.rows,c.parameters,c.proof);

test("GS checker accepts existing elimination certificates without searching",()=>{
  assert.equal(check(base).status,"verified");assert.equal(check(base).steps,1);
  assert.equal(check(base).scope,"integer-affine-branch");
  const changed=structuredClone(base);changed.rows[1].b=0n;
  assert.equal(check(changed).status,"rejected");
  assert.equal(check(base).status,"verified","dirty workspace is not old proof authority");
});

test("4096 generated derivations agree with independent BigInt checker and GS interpretation",t=>{
  for(const c of generatedLinearCases(4096)){
    assert.equal(reference(c).status,"verified",c.name);assert.equal(check(c).status,"verified",c.name);
    const {input,workspaceCells}=packed(c),copy=input.slice();
    const expected=f.linear_refutation(Array(workspaceCells).fill(987654n),Array.from(input,BigInt));
    assert.equal(expected[0],1n,c.name);assert.deepEqual(input,copy);
  }
  t.diagnostic("4096 derivations compared with independent Euclidean-GCD/BigInt rules and mathematical GS execution");
});

test("signed boundaries, negative floor and enormous cancelled products remain exact",()=>{
  for(const c of boundaryLinearCases()){
    const actual=check(c);
    if(c.name.includes("unrepresentable")||c.name.includes("unsupported"))assert.equal(actual.status,"unknown",c.name);
    else assert.equal(actual.status,reference(c).status,c.name);
  }
  const raw=packed(base);raw.input[6]=-2147483648;
  assert.equal(checker.checkEncoded(raw.input,raw.workspaceCells).code,3);
});

test("division computes the actual GCD across all coefficients including zeros",()=>{
  for(const a of [[0n,6n,9n],[21n,0n,14n],[2147483646n,1073741823n,0n],[832040n,1346269n,0n],[0n,0n,0n]]){
    const c={parameters:parametersFor(3),rows:[{a,b:-1n},{a:[0n,0n,0n],b:-1n}],proof:{steps:[["d",0]],contradiction:1}};
    assert.equal(check(c).status,reference(c).status,String(a));
  }
});

test("work, capacity and coefficient limits produce unknown rather than proof",()=>{
  assert.equal(check(base,{maxWork:0}).status,"unknown");assert.equal(check(base,{maxWork:9}).code,5);
  assert.equal(check(base,{maxWork:10}).status,"verified");assert.equal(check(base,{maxWork:NaN}).status,"rejected");
  const c=structuredClone(base);c.rows[0].a[0]=1n<<200n;assert.equal(check(c).status,"unknown");
  const p=packed(base);assert.equal(checker.checkEncoded(p.input,p.workspaceCells-1).code,4);
  for(const n of [0,1,2,5])assert.notEqual(checker.checkEncoded(p.input,n).status,"verified");
  const wide={parameters:parametersFor(1025),rows:[{a:Array(1025).fill(0n),b:-1n}],proof:{steps:[],contradiction:0}};
  assert.equal(check(wide).status,"unknown");
});

test("existing solver certificates compose with unchanged canonical Boolean decomposition",()=>{
  const parameters=[...parametersFor(1),{name:"b",type:"bool"}];
  const a=createLinearAlgebra(parameters,{certificates:true}),x=a.variable("int","x0"),b=a.variable("bool","b");
  const k=n=>a.constant("int",n),eq=(l,r)=>a.binary("eq",l,r);
  const formula=a.select(b,eq(a.binary("mul",k(2),x),k(1)),eq(a.binary("mul",k(3),x),k(2)));
  const solved=a.solve(formula);assert.equal(solved.status,"unsat");
  const native=checker.checkFormula(formula,parameters,solved.certificate);
  assert.equal(native.status,"verified");assert.equal(native.branches,checkLinearRefutation(formula,parameters,solved.certificate).branches);
  assert.match(native.decomposition,/hosted/);
  let index=0;for(const branch of linearBranches(formula,()=>{}))
    assert.equal(checker.checkBranch(branch.rows,parameters,solved.certificate.branches[index++]).status,"verified");
  const missing=structuredClone(solved.certificate);missing.branches.pop();
  assert.equal(checker.checkFormula(formula,parameters,missing).status,"rejected");
  const extra=structuredClone(solved.certificate);extra.branches.push(extra.branches[0]);
  assert.equal(checker.checkFormula(formula,parameters,extra).status,"rejected");
  assert.notEqual(checker.checkFormula(eq(x,k(1)),parameters,solved.certificate).status,"verified");
  assert.equal(checker.checkFormula(formula,parameters,solved.certificate,{maxWork:1}).status,"unknown");
});

test("Boolean-only dead branches require exactly matching empty evidence",()=>{
  const formula={kind:"bool",value:false},certificate={schema:linearRefutationSchema,branches:[]};
  assert.equal(checker.checkFormula(formula,[],certificate).status,"verified");
  assert.equal(checker.checkFormula({kind:"bool",value:true},[],certificate).status,"rejected");
});

test("WASM reproduces, imports only memory and rejects aliasing before writes",()=>{
  const artifact=compileLinearCheckerWasm(program),second=compileLinearCheckerWasm(program);
  assert.deepEqual(artifact.bytes,second.bytes);const module=new WebAssembly.Module(artifact.bytes);
  assert.deepEqual(WebAssembly.Module.imports(module),[{module:"env",name:"memory",kind:"memory"}]);
  const memory=new WebAssembly.Memory({initial:1}),instance=new WebAssembly.Instance(module,{env:{memory}});
  const words=new Int32Array(memory.buffer);words.fill(0x12345678);const p=packed(base),at=1024;words.set(p.input,at);
  const before=Buffer.from(memory.buffer).slice();instance.exports.linear_refutation$word(p.workspaceCells,64,p.input.length,at*4);
  assert.equal(words[16],1);assert.deepEqual(Buffer.from(memory.buffer,0,64),before.subarray(0,64));
  assert.deepEqual(Buffer.from(memory.buffer,64+p.workspaceCells*4),before.subarray(64+p.workspaceCells*4));
  const after=Buffer.from(memory.buffer).slice();
  for(const args of [[12,64,14,68],[12,65520,14,4096],[12,64,14,65532]])
    assert.throws(()=>instance.exports.linear_refutation$word(...args),WebAssembly.RuntimeError);
  assert.deepEqual(Buffer.from(memory.buffer),after);
});

test("bounded memory reuse never treats stale derived rows as current premises",()=>{
  const wide={parameters:parametersFor(1024),rows:[{a:Array(1024).fill(0n),b:-1n}],proof:{steps:[],contradiction:0}};
  assert.equal(check(wide).status,"verified");
  for(let i=0;i<100;i++){
    assert.equal(check(base).status,"verified");const c=structuredClone(base);c.proof.steps=[];c.proof.contradiction=2;
    assert.equal(check(c).status,"rejected");
  }
  assert.ok(checker.stats().memoryBytes<=checker.stats().maxMemoryBytes);
});
