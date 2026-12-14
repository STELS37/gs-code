import test from "node:test";
import assert from "node:assert/strict";
import {compileNative} from "../src/native-language.mjs";
import {createNativeCertificate,verifyNativeCertificate,createNativeVerifier,verifyNativeRelationCertificate} from "../src/native-proof.mjs";

test("exact polynomial identities and signs produce portable contract evidence",()=>{
  const expressions=[
    "fn f(x:int,y:int) -> int ensures result == x*x+2*x*y+y*y = (x+y)*(x+y);",
    "fn f(x:int,y:int) -> int ensures result >= 0 = (x-y)*(x-y);",
    "fn f(x:int,y:int) -> int ensures result > 0 = x*x+y*y+1;",
    "fn f(x:int,y:int) -> int ensures result <= 0 = -((x+y)*(x+y));",
    "fn f(x:int,y:int) -> int ensures result == x = x*y+x-y*x;",
    "fn f(x:int,y:int) -> int requires x <= 10 ensures result <= 10 = x*y+x-y*x;",
    "fn f(x:int,y:int) -> int ensures result == 100000000000000000000000000000000*x*y = (100000000000000000000000000000000*x)*y;"
  ];
  for(const source of expressions){
    const evidence=createNativeCertificate(source,"f");
    assert.equal(evidence.status,"proven",source);
    assert.equal(verifyNativeCertificate(source,"f",evidence.certificate).status,"verified",source);
  }
  const positive=expressions[2],evidence=createNativeCertificate(positive,"f");
  assert.equal(verifyNativeCertificate(positive.replace("+1;","-1;"),"f",evidence.certificate).status,"rejected");
  const unsupported="fn f(x:int,y:int) -> int requires x*y >= 0 ensures result >= 0 = x*y;";
  assert.equal(createNativeCertificate(unsupported,"f").status,"unknown");
});

test("shared factored DAG proves nonnegativity without expanding enormous degree",()=>{
  const depth=40;
  const source="fn sq(x:int) -> int = x*x;\nfn f(x:int,y:int) -> int ensures result >= 0 = "+
    "sq(".repeat(depth)+"x+y"+")".repeat(depth)+";";
  const result=createNativeCertificate(source,"f");
  assert.equal(result.status,"proven");
  const checked=verifyNativeCertificate(source,"f",result.certificate);
  assert.equal(checked.status,"verified");
  assert.equal(checked.branches,0);
  assert.equal(checked.steps,0);
});

test("polynomial cancellation establishes behavioral preservation and an independently checked change",async()=>{
  const a=compileNative("fn f(x:int,y:int) -> int = (x+y)*(x+y);");
  const b=compileNative("fn f(x:int,y:int) -> int = x*x+2*x*y+y*y;");
  const c=compileNative("fn f(x:int,y:int) -> int = x*x+2*x*y+y*y+1;");
  const selector={kind:"behavior",function:"f"};
  const v=await createNativeVerifier({solver:"native"});
  try{
    const preserved=await v.compareBehavior(a,b);
    assert.equal(preserved.status,"preserved");assert.equal(preserved.externalChecked,0);
    const proof=await v.relationCertificate(a,b,selector);
    assert.equal(proof.status,"available");
    assert.equal(verifyNativeRelationCertificate(a,b,selector,proof.certificate).status,"verified");
    const changed=await v.compareBehavior(a,c);
    assert.equal(changed.status,"changed");
    assert.equal(changed.functions[0].status,"changed");
    assert.equal(BigInt(changed.functions[0].counterexample.after.value)-BigInt(changed.functions[0].counterexample.before.value),1n);
    const goal={function:"f",ensures:[{op:"eq",args:[{op:"var",name:"after.result"},{op:"add",args:[{op:"var",name:"before.result"},{op:"literal",value:1}]}]}]};
    const result=await v.verifyGoals(a,c,[goal]);
    assert.equal(result.status,"proven");
    const evidence=await v.relationCertificate(a,c,{kind:"goal",goal});
    assert.equal(verifyNativeRelationCertificate(a,c,{kind:"goal",goal},evidence.certificate).status,"verified");
  }finally{await v.close();}
});

test("contextual affine bounds prove factored nonlinear address laws with portable certificates",()=>{
  const source=[
    "fn f(x:int,y:int)->int requires 2*x >= 1 && -3*y >= -8 ensures result >= 0 = x*(2-y);",
    "fn g(n:int,i:int,s:int,b:int,k:int,o:int,w:int)->int requires n>=1 && i>=0 && i<n && s>=1 && b>=0 && k>=b+s && o>=0 && w>=1 && o+w<=s ensures result>=0 ensures result==n*k-(n*b+i*s+o+w) = n*(k-b-s)+(n-i-1)*s+(s-o-w);",
    "fn h(x:int,y:int)->int requires x<=0 && y<=0 ensures result>=0 = x*y;",
    "fn bad(x:int,y:int)->int requires x>=1 && y>=1 ensures result<0 = x*y;",
    "fn either(x:int,y:int)->int requires x>=0 || y>=0 ensures result>=0 = x*y;"
  ].join("\n");
  for(const name of ["f","g","h"]){
    const r=createNativeCertificate(source,name);
    assert.equal(r.status,"proven",name);
    assert.equal(verifyNativeCertificate(source,name,r.certificate).status,"verified");
    assert.equal(verifyNativeCertificate(source.replace("2*x >= 1","2*x >= -1"),name,r.certificate).status,name==="f"?"rejected":"verified");
  }
  assert.notEqual(createNativeCertificate(source,"bad").status,"proven");
  assert.notEqual(createNativeCertificate(source,"either").status,"proven");
});
