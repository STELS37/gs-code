import test from "node:test";
import assert from "node:assert/strict";
import {compileNative} from "../src/native-language.mjs";
import {createNativeCertificate,verifyNativeCertificate} from "../src/native-proof.mjs";
import {nativeIntegerCommutativeCongruence,shareNativeExpressionRoots,nativeExpressionObjectHash} from "../src/native-expression-graph.mjs";

const v=(name,type="int")=>({op:"var",type,name}),lit=value=>({op:"literal",type:"int",value:String(value)}),
  op=(name,...args)=>({op:name,type:"int",args}),
  choice=(c,a,b)=>op("if",c,a,b),equal=(a,b)=>nativeIntegerCommutativeCongruence([a,b]).equivalent;

test("integer commutative congruence is exact without changing source identity",()=>{
  const x=choice(v("condition","bool"),v("x"),v("y")),a=op("add",x,op("mul",lit(3),v("z"))),
    b=op("add",op("mul",v("z"),lit(3)),structuredClone(x));
  const original=nativeExpressionObjectHash(a),[first,second]=shareNativeExpressionRoots([a,b]);
  assert.notEqual(first,second);assert.notEqual(nativeExpressionObjectHash(a),nativeExpressionObjectHash(b));
  assert.equal(equal(a,b),true);assert.equal(equal(b,a),true);
  assert.equal(nativeExpressionObjectHash(a),original);
  assert.deepEqual(a.args,[x,op("mul",lit(3),v("z"))]);
});

test("congruence never commutes subtraction, comparisons, branches, nonintegers or unequal annotations",()=>{
  const a=v("a"),b=v("b"),c=v("c","bool"),cases=[
    [op("sub",a,b),op("sub",b,a)],
    [{op:"lt",type:"bool",args:[a,b]},{op:"lt",type:"bool",args:[b,a]}],
    [choice(c,a,b),choice(c,b,a)],
    [op("add",a,lit(1)),op("add",a,lit(2))],
    [{op:"add",type:"text",args:[v("a","text"),v("b","text")]},{op:"add",type:"text",args:[v("b","text"),v("a","text")]}],
    [{...op("add",a,b),annotation:"one"},{...op("add",b,a),annotation:"two"}],
    // This narrow witness does not claim associativity or distributivity.
    [op("add",op("add",a,b),lit(1)),op("add",a,op("add",b,lit(1)))],
    [op("mul",a,op("add",b,lit(1))),op("add",op("mul",a,b),a)]
  ];
  for(const [x,y] of cases){assert.equal(equal(x,y),false);assert.equal(equal(y,x),false);}
  assert.equal(nativeIntegerCommutativeCongruence([]).equivalent,false);
  assert.equal(nativeIntegerCommutativeCongruence([a]).equivalent,true);
});

test("shared conditional DAG congruence is iterative and visits vertices rather than expanded paths",()=>{
  let a=v("x"),b=structuredClone(a);const depth=2048;
  for(let i=0;i<depth;i++){
    const c=v("c"+i,"bool"),x=choice(c,a,lit(i)),y=choice(structuredClone(c),b,lit(i));
    a=op("add",op("mul",x,x),a);b=op("add",b,op("mul",y,y));
  }
  const proof=nativeIntegerCommutativeCongruence([a,b]);
  assert.equal(proof.equivalent,true);assert.ok(proof.visited<=12*depth+2);assert.ok(proof.vertices<=6*depth+1);
  const broken=op("add",b,lit(1));assert.equal(equal(a,broken),false);
  const cycle=op("add",v("x"),lit(1));cycle.args[0]=cycle;
  assert.throws(()=>nativeIntegerCommutativeCongruence([cycle]),/graph cycle/);
});

test("the two algebraic rules have independently checked native integer certificates",()=>{
  for(const [name,operator] of [["plus","+"],["times","*"]]){
    const p=compileNative(`fn ${name}(a:int,b:int)->int ensures result==b${operator}a = a${operator}b;`),
      proof=createNativeCertificate(p,name,{timeoutMs:Infinity,maxWork:100000});
    assert.equal(proof.status,"proven");
    const checked=verifyNativeCertificate(p,name,proof.certificate,{timeoutMs:Infinity,maxWork:100000});
    assert.equal(checked.status,"verified");assert.equal(checked.claim,"proven");
  }
});
