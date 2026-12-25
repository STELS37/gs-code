import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {renderNativeSource} from "../src/native-source.mjs";
import {selfhostModules,readSelfhostSource} from "../src/selfhost/modules.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {nativeFunctions as typeKernel} from "../scripts/legacy-archive/generated/native-types.mjs";
import {nativeFunctions as linearKernel} from "../scripts/legacy-archive/generated/native-linear.mjs";

test("compiler and solver bootstrap sources regenerate the exact live modules",()=>{
  for(const module of selfhostModules){
    const {output}=module,program=compileNative(readSelfhostSource(module));
    assert.equal(emitNativeModule(program),readFileSync(new URL("../src/"+output,import.meta.url),"utf8"));
    assert.deepEqual(compileNative(renderNativeSource(program)),program);
  }
  for(const a of [0n,1n,2n,3n,4n])for(const b of [0n,1n,2n,3n,4n]){
    assert.equal(typeKernel.type_arithmetic(a,b),a===1n&&b===1n?1n:0n);
    assert.equal(typeKernel.type_equality(a,b),a===b&&(a===1n||a===2n||a===3n||a===4n)?2n:0n);
    assert.equal(typeKernel.type_order(a,b),a===1n&&b===1n?2n:0n);
    assert.equal(typeKernel.type_logical(a,b),a===2n&&b===2n?2n:0n);
    for(const c of [0n,1n,2n,3n,4n])
      assert.equal(typeKernel.type_conditional(a,b,c),a===2n&&b===c&&(b===1n||b===2n||b===3n||b===4n)?b:0n);
  }
  assert.equal(linearKernel.linear_combination(2n,-3n,5n,7n),-11n);
  assert.equal(linearKernel.choose_interval_value(true,-7n,true,-3n),-3n);
});

test("generated execution shares pure dependencies and preserves short circuit and preconditions",async()=>{
  const source=["fn leaf(x:int) -> int requires x >= 0 = x;",
    ...Array.from({length:40},(_,i)=>"fn layer"+i+"(x:int) -> int = "+(i?"layer"+(i-1):"leaf")+"(x) + "+(i?"layer"+(i-1):"leaf")+"(x);"),
    "fn safe(x:int) -> bool = x < 0 || leaf(x) >= 0;",
    "fn mixed(x:int) -> int = x > 0 ? x + int(-5) : -(x);"].join("\n");
  const p=compileNative(source);
  assert.deepEqual(compileNative(renderNativeSource(p)),p);
  const m=await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(p)));
  assert.equal(m.semanticHash,p.semanticHash);
  assert.equal(m.nativeFunctions.layer39(3n),3n*2n**40n);
  assert.equal(m.nativeFunctions.layer39(5n),runNativeProgram(p,"layer39",{x:5}));
  assert.throws(()=>m.nativeFunctions.layer39(-1n),e=>e.callee==="leaf"&&e.argumentsMap.get("x")===-1n);
  assert.equal(m.nativeFunctions.safe(-1n),true);
  assert.equal(m.nativeFunctions.mixed(3n),-2n);
  assert.equal(m.nativeFunctions.mixed(-3n),3n);
});

test("agent exports exact GS source and executable code from a pending revision",async()=>{
  const s=await createNativeEditSession({source:"fn f(x:int) -> int requires x >= 0 ensures result >= 0 = x + 1;"});
  try{
    const target={function:"f",section:"body",path:[1]};
    const n=await s.inspect({expectedRevision:0,target});
    const p=await s.preview({expectedRevision:0,operations:[{kind:"replace-expression",target,expectedNode:n.nodeHash,expression:{op:"literal",value:"-7"}}]});
    const source=await s.export({expectedRevision:0,id:p.id,format:"source"});
    const ir=await s.export({expectedRevision:0,id:p.id});
    assert.deepEqual(compileNative(source.source),ir.program);
    const code=await s.export({expectedRevision:0,id:p.id,format:"js"});
    const m=await import("data:text/javascript,"+encodeURIComponent(code.source));
    assert.equal(m.nativeFunctions.f(9n),2n);
    assert.equal((await s.run({expectedRevision:0,function:"f",arguments:{x:9}})).value,"10");
    assert.equal((await s.status({limit:0})).revision,0);
  }finally{await s.close();}
});


test("source projection preserves associativity, nested conditionals and deep structured trees",()=>{
  const source="fn f(x:int) -> int = x - (x - 2); fn g(x:int) -> bool = (x == 1 ? true : false) ? x == 2 : x == 3;";
  const p=compileNative(source);
  assert.deepEqual(compileNative(renderNativeSource(p)),p);
  const deep=compileNative("fn f(x:int) -> int = "+"x + (".repeat(120)+"x"+")".repeat(120)+";");
  assert.deepEqual(compileNative(renderNativeSource(deep)),deep);
});
