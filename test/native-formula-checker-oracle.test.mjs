import test from "node:test";
import assert from "node:assert/strict";
import {createNativeFormulaChecker} from "../src/native-formula-checker.mjs";
import {createLinearAlgebra} from "../src/native-linear.mjs";
import {bool,variable,not,and,or,le,parametersFor,emptyCertificate,orderingCase,randomStream}
  from "../integration/native-formula-checker/cases.mjs";

// Independent finite mathematical oracle. Explicit range constraints make this
// enumeration COMPLETE for each submitted formula, not a sample of its domain.
// Neither proof search, linearBranches nor any native row rule is used here.
function holds(node,ints,booleans){
  switch(node.kind){
    case "bool":return node.value;
    case "boolean-variable":return booleans[Number(node.name.slice(1))];
    case "not":return !holds(node.arg,ints,booleans);
    case "and":return node.args.every(arg=>holds(arg,ints,booleans));
    case "or":return node.args.some(arg=>holds(arg,ints,booleans));
    case "le":{
      let value=node.expr.constant;
      for(let i=0;i<ints.length;i++)value+=node.expr.coeff[i]*ints[i];
      return value<=0n;
    }
    default:throw new Error("Unknown oracle node kind");
  }
}
function boundedDomain(width){
  const constraints=[];
  for(let i=0;i<width;i++){
    const row=Array(width).fill(0);row[i]=1;constraints.push(le(row,-2));
    row[i]=-1;constraints.push(le(row,-2));
  }
  return and(...constraints);
}
function exhaustiveWitness(formula,width,booleanCount){
  const intCases=5**width;let examined=0;
  for(let raw=0;raw<intCases;raw++){
    let index=raw;const ints=[];
    for(let i=0;i<width;i++){ints.push(BigInt(index%5-2));index=Math.floor(index/5);}
    for(let bits=0;bits<2**booleanCount;bits++){
      const booleans=Array.from({length:booleanCount},(_,i)=>!!(bits&(1<<i)));examined++;
      if(holds(formula,ints,booleans))return {satisfiable:true,ints,booleans,examined};
    }
  }
  return {satisfiable:false,examined};
}

test("complete bounded integer/Boolean truth tables independently validate native refutation authority",t=>{
  const checker=createNativeFormulaChecker(),next=randomStream(0xa941e7bc),foreign=orderingCase().certificate;
  let satisfiable=0,unsatisfiable=0,verified=0,unknown=0,assignments=0,transplantedChecks=0;
  for(let i=0;i<768;i++){
    const width=1+next(3),booleanCount=1+next(3),pool=[bool(false),bool(true)];
    for(let j=0;j<booleanCount+2;j++)pool.push(variable("b"+next(booleanCount)));
    for(let j=0;j<9;j++)pool.push(le(Array.from({length:width},()=>next(7)-3),next(13)-6));
    for(let j=0;j<10;j++)pool.push(next(4)===0?not(pool[next(pool.length)]):
      {kind:next(2)?"and":"or",args:Array.from({length:1+next(3)},()=>pool[next(pool.length)])});
    // Keep a broad shared-DAG family plus known integer-only unsatisfiable
    // obligations and guaranteed satisfiable disjunctions.
    let body=pool.at(-1);
    if(i%4===0){const row=Array(width).fill(0);row[next(width)]=2;body=and(body,le(row,-1),le(row.map(x=>-x),1));}
    if(i%4===1)body=or(body,bool(true));
    const formula=and(boundedDomain(width),body),parameters=parametersFor(width,booleanCount),
      truth=exhaustiveWitness(formula,width,booleanCount);
    assignments+=truth.examined;if(truth.satisfiable)satisfiable++;else unsatisfiable++;
    const solved=createLinearAlgebra(parameters,{certificates:true,maxWork:2000000,timeoutMs:10000}).solve(formula),
      certificate=solved.certificate??emptyCertificate(),
      checked=checker.checkFormula(formula,parameters,certificate,{maxWork:2000000});
    if(checked.status==="verified"){
      verified++;assert.equal(truth.satisfiable,false,"Native false proof at formula "+i);
    }else unknown++;
    if(solved.status==="unsat")assert.equal(checked.status,"verified","Native replay of admitted bounded certificate "+i);
    if(truth.satisfiable){
      assert.notEqual(checked.status,"verified","A complete oracle witness cannot be refuted");
      const stolen=checker.checkFormula(formula,parameters,foreign,{maxWork:2000000});
      assert.notEqual(stolen.status,"verified","Transplanted false authority at formula "+i);transplantedChecks++;
    }
  }
  assert.ok(satisfiable>200);assert.ok(unsatisfiable>200);assert.ok(verified>200);assert.ok(assignments>20000);
  t.diagnostic(JSON.stringify({formulas:768,satisfiable,unsatisfiable,verified,notVerified:unknown,
    completeDomainAssignments:assignments,transplantedCertificateChecks:transplantedChecks}));
});
