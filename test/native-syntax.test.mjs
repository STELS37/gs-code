import test from "node:test";
import assert from "node:assert/strict";
import {compileNative} from "../src/native-language.mjs";
import {renderNativeSource} from "../src/native-source.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {lexNative} from "../src/native-lexer.mjs";
import {nativeInfix,nativePrefix,nativeConditional,nativeOperatorSyntax} from "../src/native-syntax.mjs";

test("GS grammar is shared by lexical, parsing and lossless source projection",()=>{
  const expected={"||":["or",1],"&&":["and",2],"==":["eq",3],"!=":["ne",3],"<":["lt",4],"<=":["lte",4],">":["gt",4],">=":["gte",4],"+":["add",5],"-":["sub",5],"*":["mul",6]};
  assert.deepEqual(Object.fromEntries(Object.entries(nativeInfix).map(([token,r])=>[token,[r.op,r.left]])),expected);
  assert.equal(Object.keys(nativeOperatorSyntax).length,14);
  assert.deepEqual(Object.values(nativeInfix).filter(r=>r.chain).map(r=>r.token).sort(),["<","<=",">",">="]);
  for(const r of [...Object.values(nativeInfix),...Object.values(nativePrefix),nativeConditional]){
    assert.equal(lexNative(r.token)[0].s,r.token);
    if(r.delimiter)assert.equal(lexNative(r.delimiter)[0].s,r.delimiter);
  }
  const source=[
    "fn arithmetic(a:int,b:int,c:int)->int = -a+b*c-a;",
    "fn arithmetic_group(a:int,b:int,c:int)->int = ((-a)+(b*c))-a;",
    "fn logic(a:int,b:int,c:int)->bool = a+b*c>=c && !(a==b) || a!=c;",
    "fn logic_group(a:int,b:int,c:int)->bool = (((a+(b*c))>=c) && !(a==b)) || (a!=c);",
    "fn cond(a:bool,b:bool,c:bool)->bool = a ? b : b ? c : a;",
    "fn cond_group(a:bool,b:bool,c:bool)->bool = a ? b : (b ? c : a);",
    "fn associativity(a:int,b:int,c:int)->int = a-(b-c);",
    "fn associative_left(a:int,b:int,c:int)->int = a-b-c;"
  ].join("\n");
  const program=compileNative(source);
  const body=name=>program.functions.find(f=>f.name===name).body;
  assert.deepEqual(body("arithmetic"),body("arithmetic_group"));
  assert.deepEqual(body("logic"),body("logic_group"));
  assert.deepEqual(body("cond"),body("cond_group"));
  assert.notDeepEqual(body("associativity"),body("associative_left"));
  assert.deepEqual(compileNative(renderNativeSource(program)),program);
});

test("closed collection proof evaluates every admitted valuation, including false contracts",async()=>{
  const verifier=await createNativeVerifier({solver:"native"});
  try{
    const program=compileNative([
      "fn valid()->ints ensures ints_get(result,2,0)>=1 && ints_get(result,3,0)==ints_get(result,2,0)+1 = ints(124,124,1,2);",
      "fn invalid()->ints ensures ints_get(result,2,0)>=1 && ints_get(result,3,0)==ints_get(result,2,0)+1 = ints(124,124,1,3);",
      "fn unreachable()->ints requires false ensures ints_get(result,2,0)>=1 = ints();"
    ].join("\n"));
    const r=await verifier.checkProgram(program);
    const byName=Object.fromEntries(r.functions.map(f=>[f.name,f]));
    assert.equal(byName.valid.status,"proven");
    assert.equal(byName.invalid.status,"failed");
    assert.equal(byName.unreachable.status,"unreachable");
  }finally{await verifier.close();}
});
