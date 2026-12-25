import test from "node:test";
import assert from "node:assert/strict";
import {quadraticIntegerInterval,quadraticBounds} from "../src/native-polynomial.mjs";
import {createNativeCertificate,verifyNativeCertificate,verifyNative,createNativeVerifier,verifyNativeRelationCertificate} from "../src/native-proof.mjs";
import {compileNative} from "../src/native-language.mjs";

const terms=(a,b,c)=>[
  {powers:[0,2],coefficient:BigInt(a)},
  {powers:[0,1],coefficient:BigInt(b)},
  {powers:[],coefficient:BigInt(c)}
].filter(t=>t.coefficient!==0n);

test("integer interval reduction is exact across both parabola orientations and nonintegral roots",()=>{
  let checks=0;
  for(let a=-3;a<=3;a++)if(a)for(let b=-5;b<=5;b++)for(let c=-5;c<=5;c++){
    const interval=quadraticIntegerInterval(terms(a,b,c),()=>{});
    for(let x=-16n;x<=16n;x++){
      const inside=!interval.empty&&x>=interval.lower&&x<=interval.upper;
      assert.equal(interval.negated?!inside:inside,BigInt(a)*x*x+BigInt(b)*x+BigInt(c)<=0n);
      checks++;
    }
  }
  assert.equal(checks,23958);
  const big=10n**80n+13n;
  const interval=quadraticIntegerInterval(terms(1n,-2n*big,big*big),()=>{});
  assert.equal(interval.lower,big);assert.equal(interval.upper,big);
  assert.equal(interval.empty,false);
});

test("expanded quadratic certificates include integer minima and multivariate square completion",async()=>{
  const cases=[
    "fn f(x:int,y:int) -> int ensures result >= 0 = x*x-2*x*y+y*y;",
    "fn f(x:int) -> int ensures result >= 0 = x*x-x;",
    "fn f(x:int,y:int) -> int ensures result >= 3 = 2*x*x+2*x*y+2*y*y-2*x-2*y+4;",
    "fn f(x:int,y:int) -> int ensures result <= -3 = -(2*x*x+2*x*y+2*y*y-2*x-2*y+4);",
    "fn f(x:int) -> int requires x*x <= 4 ensures result >= -2 && result <= 2 = x;",
    "fn f(x:int) -> int requires x*x >= 4 && x >= 0 ensures result >= 2 = x;",
    "fn f(x:int) -> bool ensures result = x*x != 2;",
    "fn f(x:int) -> bool ensures result = x*x-x >= 0;"
  ];
  for(const source of cases){
    const result=createNativeCertificate(source,"f");
    assert.equal(result.status,"proven",source);
    assert.equal(verifyNativeCertificate(source,"f",result.certificate).status,"verified",source);
  }
  const broken="fn f(x:int) -> int ensures result >= 1 = x*x-x;";
  const failure=await verifyNative(broken,{solver:"native"});
  assert.equal(failure.functions[0].status,"failed");
  const x=BigInt(failure.functions[0].counterexample.arguments.x);
  assert.equal(x*x-x,0n);
  const unreachable="fn f(x:int) -> int requires x*x == 2 ensures result >= 0 = x;";
  const proof=createNativeCertificate(unreachable,"f");
  assert.equal(proof.status,"unreachable");
  assert.equal(verifyNativeCertificate(unreachable,"f",proof.certificate).claim,"unreachable");
  const unsupported="fn f(x:int,y:int) -> int ensures result >= 0 = x*y;";
  assert.equal(createNativeCertificate(unsupported,"f").status,"unknown");
});

test("quadratic bounds remain sound for singular, indefinite and translated forms",()=>{
  const square=[{powers:[0,2],coefficient:1n},{powers:[0,1,1,1],coefficient:-2n},{powers:[1,2],coefficient:1n}];
  assert.deepEqual(quadraticBounds(square,()=>{}),{lower:0n});
  assert.deepEqual(quadraticBounds([...square,{powers:[0,1],coefficient:1n}],()=>{}),{});
  assert.deepEqual(quadraticBounds([{powers:[0,1,1,1],coefficient:1n}],()=>{}),{});
  assert.deepEqual(quadraticBounds(terms(1,-1,0),()=>{}),{lower:0n});
  assert.deepEqual(quadraticBounds(terms(-1,1,0),()=>{}),{upper:0n});
});

test("agent goal proof combines quadratic and affine constraints without an external solver",async()=>{
  const a=compileNative("fn f(x:int) -> int requires x*x <= 25 = x;"),
    b=compileNative("fn f(x:int) -> int requires x*x <= 25 = x*x;");
  const goal={function:"f",ensures:[{op:"lte",args:[{op:"var",name:"after.result"},{op:"literal",value:25}]}]},
    selector={kind:"goal",goal};
  const v=await createNativeVerifier({solver:"native"});
  try{
    const report=await v.verifyGoals(a,b,[goal]);
    assert.equal(report.status,"proven");assert.equal(report.externalChecked,0);
    const {certificate}=await v.relationCertificate(a,b,selector);
    assert.equal(verifyNativeRelationCertificate(a,b,selector,certificate).status,"verified");
  }finally{await v.close();}
});
