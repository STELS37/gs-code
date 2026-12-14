import test from "node:test";
import assert from "node:assert/strict";
import {createLinearAlgebra} from "../src/native-linear.mjs";
import {checkLinearRefutation} from "../src/native-linear-certificate.mjs";
import {solveDifferenceRows} from "../src/native-difference.mjs";
import {compileNative} from "../src/native-language.mjs";
import {createNativeVerifier,verifyNativeRelationCertificate} from "../src/native-proof.mjs";

test("difference constraints produce valid integral potentials and ordinary elimination certificates",()=>{
  const parameters=[{name:"x",type:"int"},{name:"y",type:"int"},{name:"z",type:"int"}];
  const a=createLinearAlgebra(parameters,{certificates:true});
  const [x,y,z]=parameters.map(p=>a.variable("int",p.name));
  const c=n=>a.constant("int",n),sub=(x,y)=>a.binary("sub",x,y),
    le=(x,y)=>a.binary("lte",x,y);
  const chain=a.and(le(sub(x,y),c(1)),le(sub(y,z),c(1)),le(z,c(0)));
  const sat=a.solve(chain);
  assert.equal(sat.status,"sat");
  const values=sat.values;
  assert.ok(values.get("x")-values.get("y")<=1n);
  assert.ok(values.get("y")-values.get("z")<=1n);
  assert.ok(values.get("z")<=0n);
  const impossible=a.and(chain,le(c(3),x));
  const result=a.solve(impossible);
  assert.equal(result.status,"unsat");
  assert.equal(checkLinearRefutation(impossible,parameters,result.certificate).status,"verified");
  // A negative cycle entirely between variables needs no origin vertex.
  const cycle=a.and(le(sub(x,y),c(0)),le(sub(y,z),c(0)),le(sub(z,x),c(-1)));
  const refutation=a.solve(cycle);
  assert.equal(refutation.status,"unsat");
  assert.equal(checkLinearRefutation(cycle,parameters,refutation.certificate).status,"verified");
  assert.equal(solveDifferenceRows([{a:[2n,1n],b:0n}],2,()=>{}),undefined);
});

test("a larger transitive dependency chain uses the graph fragment at the existing budget",async()=>{
  const count=96,parameters=Array.from({length:count},(_,i)=>"x"+i+":int").join(",");
  const pre=Array.from({length:count-1},(_,i)=>"x"+i+" <= x"+(i+1)).concat("x"+(count-1)+" <= 100").join(" && ");
  const source="fn f("+parameters+") -> int requires "+pre+" = x0;";
  const a=compileNative(source),b=compileNative(source.replace("= x0;","= x0+0;"));
  const goal={function:"f",ensures:[{op:"lte",args:[{op:"var",name:"after.result"},{op:"literal",value:100}]}]};
  const selector={kind:"goal",goal},v=await createNativeVerifier({solver:"native"});
  try{
    const r=await v.verifyGoals(a,b,[goal]);
    assert.equal(r.status,"proven");assert.equal(r.externalChecked,0);
    const e=await v.relationCertificate(a,b,selector);
    const checked=verifyNativeRelationCertificate(a,b,selector,e.certificate);
    assert.equal(checked.status,"verified");assert.equal(checked.steps,count);
  }finally{await v.close();}
});
