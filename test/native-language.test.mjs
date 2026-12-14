import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,runNative} from "../src/native-language.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";

const debit="fn debit(balance:int, amount:int) -> int requires balance >= 0 && amount >= 0 && amount <= balance ensures result == balance - amount ensures result >= 0 = balance - amount;";
const abs="fn abs(x:int) -> int ensures result >= 0 = x < 0 ? -x : x;";
test("native compiler types, exact integers, preconditions and semantic identity",()=>{
  assert.equal(compileNative(debit).semanticHash,compileNative("// comment\n"+debit.replaceAll(" ","  ")).semanticHash);
  assert.equal(runNative(debit,"debit",{balance:"100000000000000000000",amount:7}),99999999999999999993n);
  assert.throws(()=>runNative(debit,"debit",{balance:1,amount:2}),/precondition/);
  assert.throws(()=>compileNative("fn f(x:int) -> bool = x + 1;"),/body type/);
  assert.throws(()=>compileNative("fn f(x:int) -> int requires result > 0 = x;"),/unknown expression/);
  assert.throws(()=>compileNative("fn f(x:int) -> int ensures x = x;"),/must be bool/);
  assert.throws(()=>compileNative("fn f(x:int, x:bool) -> int = x;"),/duplicate parameter/);
  assert.throws(()=>compileNative("fn f(x:int) -> int = x +;"),/unknown expression/);
  assert.equal(runNative(abs,"abs",{x:"-9"}),9n);
});
test("native verification proves all admissible inputs, detects regressions and reuses unchanged functions",async()=>{
  const s=await createNativeVerifier();
  try{
    const first=await s.check(debit+"\n"+abs);
    assert.equal(first.status,"proven");assert.equal(first.checked,2);
    const cached=await s.check("// changed layout\n"+debit+"\n"+abs);
    assert.equal(cached.checked,0);assert.equal(cached.reused,2);
    const bad=await s.check(debit.replace(/= balance - amount;$/,"= balance + amount;")+"\n"+abs);
    assert.equal(bad.status,"failed");assert.equal(bad.checked,1);assert.equal(bad.reused,1);
    const w=bad.functions[0].counterexample;
    assert.equal(BigInt(w.result),BigInt(w.arguments.balance)+BigInt(w.arguments.amount));
    assert.ok(BigInt(w.arguments.amount)>0n);
    assert.deepEqual(w.failedPostconditions,[1]);
    const invalid=await s.check("fn f(x:int) -> int requires x > 0 requires x < 0 ensures result == x = x;");
    assert.equal(invalid.functions[0].status,"unreachable");
    const unspecified=await s.check("fn f(x:int) -> int = x;");
    assert.equal(unspecified.status,"unchecked");
    const bool=await s.check("fn negate(x:bool) -> bool ensures result != x = !x;");
    assert.equal(bool.status,"proven");
    const negative=await s.check("fn f(x:int) -> int requires x < 0 ensures result >= 0 = x;");
    assert.equal(negative.status,"failed");
    assert.ok(BigInt(negative.functions[0].counterexample.arguments.x)<0n);
  }finally{await s.close();}
});

test("native proof identity survives renaming and shares obligations without confusing source witnesses",async()=>{
  const s=await createNativeVerifier();
  const a="fn debit(a:int,b:int) -> int requires a >= b ensures result == a-b = a-b;";
  const b="fn withdraw(balance:int,amount:int) -> int requires balance >= amount ensures result == balance-amount = balance-amount;";
  try{
    const first=await s.check(a+"\n"+b);
    assert.equal(first.status,"proven");
    assert.equal(first.checked,1);
    assert.equal(first.reused,1);
    assert.notEqual(first.functions[0].semanticHash,first.functions[1].semanticHash);
    assert.equal(first.functions[0].proofHash,first.functions[1].proofHash);
    const renamed=await s.check(b.replace("withdraw","pay"));
    assert.equal(renamed.checked,0);
    assert.equal(renamed.functions[0].name,"pay");
    const badA=a.replace(/= a-b;$/,"= b-a;");
    const badB=b.replace(/= balance-amount;$/,"= amount-balance;");
    const failed=await s.check(badA+"\n"+badB);
    assert.equal(failed.status,"failed");
    assert.equal(failed.checked,1);
    assert.equal(failed.reused,1);
    const [x,y]=failed.functions.map(f=>f.counterexample);
    assert.deepEqual(Object.keys(x.arguments),["a","b"]);
    assert.deepEqual(Object.keys(y.arguments),["balance","amount"]);
    assert.equal(x.arguments.a,y.arguments.balance);
    assert.equal(x.arguments.b,y.arguments.amount);
    assert.equal(x.result,y.result);
    assert.notEqual(failed.functions[0].proofHash,first.functions[0].proofHash);
    const changed=await s.check(badB.replace("requires balance >= amount","requires balance == amount"));
    assert.equal(changed.checked,1);
    assert.equal(changed.status,"proven");
    assert.notEqual(changed.functions[0].proofHash,failed.functions[0].proofHash);
    const bool="fn invert(x:bool) -> bool ensures result != x = x;";
    const bool2="fn opposite(y:bool) -> bool ensures result != y = y;";
    const bb=await s.check(bool+"\n"+bool2);
    assert.equal(bb.checked,1);
    assert.equal(bb.reused,1);
    assert.equal(bb.status,"failed");
    assert.equal(bb.functions[0].counterexample.arguments.x,bb.functions[1].counterexample.arguments.y);
    assert.equal(typeof bb.functions[1].counterexample.arguments.y,"boolean");
  }finally{await s.close();}
});

test("native call graph checks real dependencies, guarded calls and precise invalidation",async()=>{
  const leaf="fn debit(balance:int, amount:int) -> int requires balance >= amount && amount >= 0 ensures result == balance - amount = balance - amount;";
  const caller="fn checkout(balance:int, amount:int) -> int requires balance >= 0 && amount >= 0 ensures result >= 0 = amount <= balance ? debit(balance,amount) : balance;";
  const outer="fn purchase(x:int,y:int) -> int requires x >= 0 && y >= 0 ensures result >= 0 = checkout(x,y);";
  const source=outer+"\n"+caller+"\n"+leaf+"\n"+abs;
  assert.equal(runNative(source,"purchase",{x:10,y:3}),7n);
  assert.equal(runNative(source,"purchase",{x:10,y:12}),10n);
  assert.throws(()=>compileNative("fn f(x:int) -> int = f(x);"),/recursive/);
  assert.throws(()=>compileNative("fn f(x:int) -> int = missing(x);"),/unknown function/);
  assert.throws(()=>compileNative("fn f(x:int) -> int = debit(x,true);\n"+leaf),/argument types/);
  const s=await createNativeVerifier();
  try{
    const base=await s.check(source);
    assert.equal(base.status,"proven");
    assert.equal(base.checked,4);
    const renamed=await s.check(source.replaceAll("debit","subtract").replaceAll("checkout","charge"));
    assert.equal(renamed.status,"proven");
    assert.equal(renamed.checked,0);
    const changed=source.replace(/= balance - amount;/,"= balance - amount - 1;");
    const broken=await s.check(changed);
    assert.equal(broken.status,"failed");
    assert.equal(broken.checked,3);
    assert.equal(broken.reused,1);
    assert.equal(broken.functions[0].status,"failed");
    assert.equal(broken.functions[1].status,"failed");
    assert.equal(broken.functions[2].status,"failed");
    assert.equal(broken.functions[3].status,"proven");
    const baseline=await s.check(source);
    const changedSpec=await s.check(source.replace("ensures result == balance - amount","ensures result >= -amount"));
    assert.equal(changedSpec.status,"proven");
    assert.equal(changedSpec.checked,1);
    assert.equal(changedSpec.reused,3);
    const unsafe="fn spend(x:int,y:int) -> int requires x >= 0 && y >= 0 = debit(x,y);\n"+leaf;
    const badCall=await s.check(unsafe);
    assert.equal(badCall.status,"failed");
    const w=badCall.functions[0].counterexample;
    assert.equal(w.failure,"call-precondition");
    assert.equal(w.callee,"debit");
    assert.ok(BigInt(w.callArguments.amount)>BigInt(w.callArguments.balance));
    assert.throws(()=>runNative(unsafe,"spend",w.arguments),/precondition failed for debit/);
    const mapped=await s.check(unsafe.replaceAll("debit","withdraw"));
    assert.equal(mapped.checked,0);
    assert.equal(mapped.functions[0].counterexample.callee,"withdraw");
    const guarded="fn check(x:int) -> bool ensures result = x < 0 || debit(x,0) >= 0;\n"+leaf;
    const good=await s.check(guarded);
    assert.equal(good.status,"proven");
    assert.equal(runNative(guarded,"check",{x:-2}),true);
    const never="fn check(x:int) -> bool ensures result == false = false && debit(x,0) >= 0;\n"+leaf;
    assert.equal((await s.check(never)).status,"proven");
  }finally{await s.close();}
});

test("native repeated pure calls share exact work instead of expanding an exponential tree",async()=>{
  const depth=24;
  const source=["fn leaf(x:int) -> int ensures result == x = x;",
    ...Array.from({length:depth},(_,i)=>{
      const previous=i===0?"leaf":"layer"+(i-1),factor=(2n**BigInt(i+1)).toString();
      return "fn layer"+i+"(x:int) -> int ensures result == x * "+factor+" = "+previous+"(x) + "+previous+"(x);";
    })].join("\n");
  assert.equal(runNative(source,"layer23",{x:7}),7n*2n**24n);
  const s=await createNativeVerifier();
  try{
    const first=await s.check(source);
    assert.equal(first.status,"proven");
    assert.equal(first.checked,25);
    const bad=await s.check(source.replace("= x;","= x + 1;"));
    assert.equal(bad.status,"failed");
    assert.equal(bad.checked,25);
    assert.equal(bad.functions.filter(f=>f.status==="failed").length,25);
    assert.equal(BigInt(bad.functions.at(-1).counterexample.result),
      (BigInt(bad.functions.at(-1).counterexample.arguments.x)+1n)*2n**24n);
  }finally{await s.close();}
});
