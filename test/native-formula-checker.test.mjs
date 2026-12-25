import test from "node:test";
import assert from "node:assert/strict";
import {createNativeFormulaChecker,packLinearFormula} from "../src/native-formula-checker.mjs";
import {checkLinearRefutation,linearRefutationSchema} from "../src/native-linear-certificate.mjs";
import {bool,variable,not,and,or,le,parametersFor,emptyCertificate,certifiedCase,splitCase,unitCase,orderingCase,
  generatedFormulaCases,randomStream,evaluateFormula} from "../integration/native-formula-checker/cases.mjs";
const checker=createNativeFormulaChecker();
const check=c=>checker.checkFormula(c.formula,c.parameters,c.certificate,{maxWork:2000000});
const reference=c=>checkLinearRefutation(c.formula,c.parameters,c.certificate,{maxWork:2000000,timeoutMs:10000});
function agrees(c){
  const actual=check(c),expected=reference(c);
  assert.equal(actual.status==="verified",expected.status==="verified",`${c.name}: ${JSON.stringify({actual,expected})}`);
  if(actual.status==="verified"){
    assert.equal(actual.branches,expected.branches,c.name);assert.equal(actual.steps,expected.steps,c.name);
  }
  return actual;
}

test("literal, empty-gate, nested negation and shared Boolean alias semantics",()=>{
  const p=variable("b0"),alias=variable("b0");
  for(const [name,formula] of [["false",bool(false)],["true",bool(true)],["empty and",and()],["empty or",or()],
    ["shared contradiction",and(p,not(p))],["name alias contradiction",and(p,not(alias))],
    ["alias tautology",or(p,not(alias))],["nested not",not(not(not(bool(true))))],
    ["de Morgan",not(or(not(p),p))],["duplicate choices",and(or(p,p,not(p)),not(p),p)]])
    agrees(certifiedCase(name,formula,parametersFor(0,1)));
});

test("complete Boolean branching, ordered arithmetic certificates and reversible dirty arenas",()=>{
  const cases=[orderingCase(),...Array.from({length:10},(_,i)=>splitCase(i)),unitCase(64)];
  for(let pass=0;pass<3;pass++)for(const c of pass%2?cases.toReversed():cases){
    const r=agrees(c);assert.equal(r.status,"verified",c.name);
    if(c.name.startsWith("split-"))assert.ok(r.metrics.peakDepth<=10);
  }
  const r=check(splitCase(9));assert.equal(r.branches,512);assert.equal(r.metrics.branchStateCopies,0);
  assert.equal(r.metrics.splits,511);assert.equal(r.metrics.peakDepth,9);
});

test("missing, reordered and extra branch evidence cannot prove a formula",()=>{
  const c=orderingCase();assert.equal(check(c).status,"verified");
  for(let i=0;i<c.certificate.branches.length;i++){
    const candidate=structuredClone(c);candidate.certificate.branches.splice(i,1);assert.notEqual(check(candidate).status,"verified");
  }
  const extra=structuredClone(c);extra.certificate.branches.push(extra.certificate.branches[0]);assert.notEqual(check(extra).status,"verified");
  const reordered=structuredClone(c);[reordered.certificate.branches[0],reordered.certificate.branches[1]]=[reordered.certificate.branches[1],reordered.certificate.branches[0]];
  assert.notEqual(reference(reordered).status,"verified");assert.notEqual(check(reordered).status,"verified");
  const fake={schema:linearRefutationSchema,branches:[{steps:[],contradiction:0}]};
  assert.notEqual(checker.checkFormula(bool(false),[],fake).status,"verified");
});

test("2048 generated DAGs agree with the independent BigInt checker",t=>{
  const cases=generatedFormulaCases(2048);let verified=0,rejected=0,branches=0;
  for(const c of cases){const result=agrees(c);if(result.status==="verified"){verified++;branches+=result.branches;}else rejected++;}
  assert.ok(verified>200);assert.ok(rejected>200);
  t.diagnostic(JSON.stringify({formulas:cases.length,verified,rejected,verifiedArithmeticBranches:branches}));
});

test("8192 mutated certificates cannot bypass canonical checking",t=>{
  const seed=orderingCase(),next=randomStream(0x724918ab);let checked=0;
  for(let i=0;i<8192;i++){
    const c=structuredClone(seed),branches=c.certificate.branches;
    const which=next(6),b=next(branches.length);
    if(which===0)branches.splice(b,1);
    else if(which===1)branches.push(structuredClone(branches[b]));
    else if(which===2)branches[b].contradiction=next(10)-2;
    else if(which===3&&branches[b].steps.length){const s=branches[b].steps[next(branches[b].steps.length)];s[1+next(s.length-1)]=next(12)-3;}
    else if(which===4){const other=next(branches.length);[branches[b],branches[other]]=[branches[other],branches[b]];}
    else branches[b].steps.push(next(2)?["d",next(8)-2]:["e",next(8)-2,next(8)-2,next(4)-1]);
    agrees(c);checked++;
  }
  t.diagnostic(`${checked} independently checked adversarial certificate mutations`);
});

test("truth-table oracle independently checks Boolean-only unsatisfiability",()=>{
  const next=randomStream(0xcfe1937),base=[variable("b0"),variable("b1"),variable("b2"),bool(false),bool(true)];
  for(let i=0;i<1024;i++){
    const pool=base.slice();for(let j=0;j<15;j++)pool.push(next(3)?{kind:next(2)?"and":"or",args:Array.from({length:next(4)},()=>pool[next(pool.length)])}:not(pool[next(pool.length)]));
    const f=pool.at(-1);let satisfiable=false;
    for(let bits=0;bits<8;bits++)satisfiable ||= evaluateFormula(f,[],{b0:!!(bits&1),b1:!!(bits&2),b2:!!(bits&4)});
    const result=checker.checkFormula(f,parametersFor(0,3),emptyCertificate());
    assert.equal(result.status==="verified",!satisfiable,"truth table "+i);
  }
});

test("native admission rejects malformed frame geometry and future references",()=>{
  const c=orderingCase(),p=packLinearFormula(c.formula,c.parameters,c.certificate);
  const invalid=[[-1,0],[0,0],[1,-1],[2,0],[3,-1],[4,-1],[5,0],[6,-1],[7,-1],[8,-1],[9,-1],[10,-1],[11,1],[12,9],[15,1]];
  for(const [at,value] of invalid){const input=p.input.slice();if(at<0){assert.notEqual(checker.checkEncoded(input.subarray(0,11),p.workspaceCells).status,"verified");continue;}input[at]=value;assert.notEqual(checker.checkEncoded(input,p.workspaceCells).status,"verified",`cell ${at}`);}
  for(const input of [p.input.subarray(0,p.input.length-1),Int32Array.from([...p.input,0])])assert.notEqual(checker.checkEncoded(input,p.workspaceCells).status,"verified");
  const notFrame=packLinearFormula(not(bool(true)),[],emptyCertificate()),cycle=notFrame.input.slice();cycle[17]=1;
  assert.equal(checker.checkEncoded(cycle,notFrame.workspaceCells).code,2);
  for(const workspace of [0,1,5,p.workspaceCells-1])assert.notEqual(checker.checkEncoded(p.input,workspace).status,"verified");
  assert.equal(check(c).status,"verified","same dirty memory recovers");
});

test("range, memory and work exhaustion remain unknown rather than proof",()=>{
  const c=orderingCase();
  assert.equal(checker.checkFormula(c.formula,c.parameters,c.certificate,{maxWork:0}).code,5);
  assert.equal(checker.checkFormula(c.formula,c.parameters,c.certificate,{maxRows:0}).code,4);
  const extreme=certifiedCase("negative row overflow",not(le([1],-2147483647)),parametersFor(1));
  assert.equal(check(extreme).code,3);
  assert.equal(checker.checkFormula(le([1n<<40n],0),parametersFor(1),emptyCertificate()).status,"unknown");
  for(const budget of [NaN,Infinity,-1,2000001,1.5])assert.notEqual(checker.checkFormula(c.formula,c.parameters,c.certificate,{maxWork:budget}).status,"verified");
  assert.equal(check(c).status,"verified");
});

test("packing rejects cycles, wrong types, capacity overruns and noncanonical proof shapes",()=>{
  const cycle=and();cycle.args.push(cycle);
  assert.throws(()=>packLinearFormula(cycle,[],emptyCertificate()),/Cyclic/);
  assert.throws(()=>packLinearFormula({kind:"bool",value:1},[],emptyCertificate()),/Boolean literal/);
  assert.throws(()=>packLinearFormula(le([1],0),[],emptyCertificate()),/width/);
  assert.throws(()=>packLinearFormula(or(...Array(32769).fill(bool(false))),[],emptyCertificate()),/edges/);
  let deep=bool(false);for(let i=0;i<4096;i++)deep=not(deep);
  assert.throws(()=>packLinearFormula(deep,[],emptyCertificate()),/DAG/);
  let valid=bool(false);for(let i=0;i<2048;i++)valid=not(valid);
  assert.equal(checker.checkFormula(valid,[],emptyCertificate()).status,"verified");
});
