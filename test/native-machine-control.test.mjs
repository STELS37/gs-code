import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync,spawnSync} from "node:child_process";
import {compileNative,validateNativeProgram,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {machineControlPlan} from "../src/native-machine-control.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {MachineLoweringUnsupported} from "../src/native-machine-domain.mjs";
import {compileNativeFirmware} from "../src/native-machine-firmware.mjs";
import {verifyNativeFirmware} from "../src/native-machine-firmware-verify.mjs";

const source=readFileSync(new URL("../examples/native-machine-control.gs",import.meta.url),"utf8"),
  program=compileNative(source),targets=["x86_64-sysv","armv7m-thumb","riscv32-ilp32"],raw=r=>Buffer.from(r.hex,"hex");
const options=r=>({target:r.target,width:r.evidence.width,interpretation:r.evidence.interpretation});
const u=x=>BigInt.asUintN(32,BigInt(x));
function thresholdTree(lo,hi){
  if(lo===hi)return "(y*"+(lo+17)+"+"+(lo*17)+")";
  const mid=(lo+hi+1)>>>1;return "(x<"+mid+"?"+thresholdTree(lo,mid-1)+":"+thresholdTree(mid,hi)+")";
}
const ladderSource="fn ladder(x:int,y:int)->int requires y>=-2 && y<=2 = "+thresholdTree(0,255)+";",
  ladder=compileNative(ladderSource),withLadder=compileNative(source+"\n"+ladderSource);
function ladderCases(){
  return Array.from({length:256},(_,x)=>({function:"ladder",values:[BigInt(x),BigInt(x%5-2)],arguments:{x,y:x%5-2}}));
}

function makeCases(fn,target,n=64){
  const large=target==="x86_64-sysv",lo=large?-(1n<<63n):-(1n<<31n),hi=large?(1n<<63n)-1n:(1n<<31n)-1n,
    edges=[lo,lo+1n,-2147483648n,-2147483647n,-101n,-4n,-3n,-2n,-1n,0n,1n,2n,3n,7n,99n,100n,101n,2147483647n,
      ...(large?[4294967296n,4294967297n,4294967298n]:[]),hi-1n,hi];
  const valid=x=>x>=lo&&x<=hi&&(fn.name!=="magnitude"||x>=-2147483647n&&x<=2147483647n),
    values=[...new Set(edges.filter(valid))];
  let seed=0x2c13b8a971ec0297n;
  const next=()=>BigInt.asIntN(large?64:32,seed=BigInt.asUintN(64,seed*6364136223846793005n+1442695040888963407n));
  const cases=[];
  for(let i=0;i<n;i++){
    const args=fn.parameters.map((p,j)=>i<values.length?values[(i+j*7)%values.length]:i%4===0?BigInt(i-40):next());
    if(fn.name==="magnitude")for(let j=0;j<args.length;j++)if(!valid(args[j]))args[j]=BigInt.asIntN(31,args[j]);
    cases.push({function:fn.name,values:args,arguments:Object.fromEntries(fn.parameters.map((p,j)=>[p.name,args[j].toString()]))});
  }
  return cases;
}
test("one reduced conditional graph proves every target and its representation",t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-control-cache-"));
  const metrics=[];
  try{
    for(const target of targets)for(const f of program.functions){
      const a=compileNativeMachine(program,f.name,{target,optimize:false}),b=compileNativeMachine(program,f.name,{target,proofCacheDir:dir});
      assert.equal(b.evidence.proof,"conditional-dag-and-integer-polynomial-refinement-v1");
      assert.equal(b.evidence.functionHash,f.semanticHash);
      assert.deepEqual(verifyNativeMachine(program,f.name,raw(b),options(b)),Object.fromEntries(Object.entries(b.evidence).filter(([k])=>k!=="cacheStatus")));
      assert.equal(compileNativeMachine(program,f.name,{target,proofCacheDir:dir}).evidence.cacheStatus,"hit");
      assert.ok(b.evidence.bytes<=a.evidence.bytes);
      assert.ok(b.evidence.control.maxPathInstructions<=b.evidence.instructions);
      if(f.name==="clamp")assert.deepEqual(b.evidence.range,["0","100"]);
      if(f.name==="shared_result"||f.name==="unreachable"||f.name==="impossible_equality")assert.equal(b.evidence.control.decisions,0);
      if(f.name==="exact_wide_comparison")assert.equal(b.evidence.control.decisions,1);
      if(f.name==="high_threshold")assert.equal(b.evidence.control.decisions,target==="x86_64-sysv"?1:0);
      metrics.push({target,function:f.name,baseline:a.evidence.bytes,optimized:b.evidence.bytes,decisions:b.evidence.control.decisions});
      const changed=raw(b);changed[changed.length-1]^=0xff;
      assert.throws(()=>verifyNativeMachine(program,f.name,changed,options(b)));
    }
    const clamp=compileNativeMachine(program,"clamp",{target:"x86_64-sysv"});
    assert.equal(clamp.evidence.width,32);
    const unsafe=compileNative("fn f(x:int,y:int)->int=x*y<0?1:2;");
    assert.throws(()=>compileNativeMachine(unsafe,"f"),MachineLoweringUnsupported);
    const lazy=compileNative("fn f(x:int,y:int)->int=false?(x*y<0?1:2):17; fn g(x:int,y:int)->int=true || x*y<0?3:4;");
    for(const target of targets)for(const f of lazy.functions)assert.equal(compileNativeMachine(lazy,f.name,{target}).evidence.control.decisions,0);
    const overflow=compileNative("fn f(x:int)->int=x<0?-x:x;");
    assert.throws(()=>compileNativeMachine(overflow,"f"),/fit/);
    for(const target of targets){
      const r=compileNativeMachine(program,"clamp",{target}),b=raw(r);
      // Corrupt one actual conditional transfer, independently of codegen.
      if(target==="x86_64-sysv"){
        const i=b.findIndex(v=>v===0x7c||v===0x7d);assert.ok(i>=0);b[i]^=1;
      }else if(target==="armv7m-thumb"){
        let i=0;while(i<b.length&&(b.readUInt16LE(i)&0xf000)!==0xd000)i+=2;
        assert.ok(i<b.length);b.writeUInt16LE(b.readUInt16LE(i)^0x0100,i);
      }else{
        const i=0;assert.equal(b.readUInt32LE(i)&127,0x63);b.writeUInt32LE(b.readUInt32LE(i)^0x1000,i);
      }
      assert.throws(()=>verifyNativeMachine(program,"clamp",b,options(r)),/condition|target|identity|branch opcode/);
      const relocation=raw(r);
      if(target==="x86_64-sysv"){
        const i=relocation.findIndex(v=>v===0x7c||v===0x7d);relocation[i+1]=0;
      }else if(target==="armv7m-thumb"){
        let i=0;while((relocation.readUInt16LE(i)&0xf000)!==0xd000)i+=2;
        relocation.writeUInt16LE(relocation.readUInt16LE(i)^1,i);
      }else relocation.writeUInt32LE(relocation.readUInt32LE(0)^0x100,0);
      assert.throws(()=>verifyNativeMachine(program,"clamp",relocation,options(r)));

    }
  }finally{rmSync(dir,{recursive:true,force:true});}
  t.diagnostic(JSON.stringify(metrics.reduce((out,m)=>{
    const row=out[m.target]??={baseline:0,optimized:0,decisions:0};row.baseline+=m.baseline;row.optimized+=m.optimized;row.decisions+=m.decisions;return out;
  },{})));
});

test("shared conditional DAG does not enumerate repeated occurrences",t=>{
  const p=compileNative("fn f(x:int)->int=x<0?1:2;",{schema:nativeGraphSchema}),
    {semanticHash,...fn}=p.functions[0];
  let expr=fn.body;
  for(let i=0;i<60;i++)expr={op:"add",type:"int",args:[expr,expr]};
  const body={op:"sub",type:"int",args:[expr,expr]};
  const shared=validateNativeProgram({schema:nativeGraphSchema,functions:[{...fn,body}]}),
    plan=machineControlPlan(shared.functions[0],"armv7m-thumb");
  assert.equal(plan.decisions.length,0);assert.equal(plan.leaves.length,1);assert.ok(plan.work<500);
  const r=compileNativeMachine(shared,"f",{target:"armv7m-thumb"});
  assert.deepEqual(r.evidence.range,["0","0"]);assert.equal(r.evidence.control.decisions,0);
  t.diagnostic(JSON.stringify({sharedLevels:60,work:plan.work,bytes:r.evidence.bytes}));
});

test("balanced threshold partitions retain logarithmic path length and valid long edges",t=>{
  const metrics=[];
  for(const target of targets){
    const r=compileNativeMachine(ladder,"ladder",{target}),e=r.evidence;
    assert.equal(e.control.decisions,255);assert.equal(e.control.leaves,256);assert.equal(e.control.sourceDecisions,255);
    assert.ok(e.control.maxPathInstructions<=24);
    assert.ok(e.bytes>4096);assert.deepEqual(verifyNativeMachine(ladder,"ladder",raw(r),options(r)),e);
    metrics.push({target,bytes:e.bytes,pathUpperBound:e.control.maxPathInstructions});
  }
  t.diagnostic(JSON.stringify(metrics));
});

test("independent integer SMT oracle verifies the reduced conditional graph",async t=>{
  let z3;
  try{z3=await import("z3-solver");}
  catch(e){if(e?.code==="ERR_MODULE_NOT_FOUND"){t.skip("optional z3-solver oracle not installed");return;}throw e;}
  const {init}=z3,{Context}=await init(),ctx=new Context("gs_control_oracle");
  for(const target of ["x86_64-sysv","armv7m-thumb"])for(const f of program.functions){
    const plan=machineControlPlan(f,target),variables=f.parameters.map((p,i)=>ctx.Int.const("p"+i)),
      env=new Map(f.parameters.map((p,i)=>[p.name,variables[i]])),memo=new WeakMap();
    function value(e){
      if(memo.has(e))return memo.get(e);
      let result;
      if(e.op==="var")result=env.get(e.name);
      else if(e.op==="literal")result=e.type==="int"?ctx.Int.val(e.value):ctx.Bool.val(e.value);
      else{
        const [a,b,c]=e.args.map(value);
        if(e.op==="if")result=ctx.If(a,b,c);
        else if(e.op==="and")result=ctx.And(a,b);
        else if(e.op==="or")result=ctx.Or(a,b);
        else if(e.op==="not")result=ctx.Not(a);
        else if(e.op==="neg")result=ctx.Int.val(0).sub(a);
        else result=a[({lte:"le",gte:"ge",ne:"neq"})[e.op]??e.op](b);
      }
      memo.set(e,result);return result;
    }
    const graphMemo=new Map();
    function graph(n){
      if(graphMemo.has(n))return graphMemo.get(n);
      let result;
      if(n.kind==="leaf")result=value(n.root);
      else{
        const g=n.guard,a=variables[g.left],b=g.right.kind==="parameter"?variables[g.right.index]:ctx.Int.val(g.right.value);
        result=ctx.If(g.op==="eq"?a.eq(b):a.lt(b),graph(n.yes),graph(n.no));
      }
      graphMemo.set(n,result);return result;
    }
    const solver=new ctx.Solver(),bits=target==="x86_64-sysv"?64n:32n,limit=1n<<(bits-1n);
    for(const v of variables)solver.add(v.ge(ctx.Int.val(-limit)),v.lt(ctx.Int.val(limit)));
    for(const requirement of f.requires)solver.add(value(requirement));
    solver.add(value(f.body).neq(graph(plan.root)));
    assert.equal(await solver.check(),"unsat",target+":"+f.name);
  }
});

test("actual x86 conditional bytes preserve signed 64-bit guard and result semantics",{
  skip:process.platform!=="linux"||process.arch!=="x64"||spawnSync("gcc",["--version"]).status!==0
},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-control-x86-"));
  try{
    const objects=[],decls=[],checks=[];let calls=0;
    for(const fn of withLadder.functions)for(const optimize of [false,true]){
      const r=compileNativeMachine(withLadder,fn.name,{optimize}),symbol=r.symbol+(optimize?"_opt":"_base"),
        asm=join(dir,symbol+".s"),obj=join(dir,symbol+".o"),bin=join(dir,symbol+".bin");
      writeFileSync(asm,r.assembly.replaceAll(r.symbol,symbol));execFileSync("gcc",["-c",asm,"-o",obj]);
      execFileSync("objcopy",["-O","binary","-j",".text",obj,bin]);assert.deepEqual(readFileSync(bin),raw(r));
      objects.push(obj);decls.push("extern int64_t "+symbol+"("+fn.parameters.map(()=>"int64_t").join(",")+");");
      for(const c of fn.name==="ladder"?ladderCases():makeCases(fn,"x86_64-sysv",96)){
        const expect=runNativeProgram(withLadder,fn.name,c.arguments),arg=v=>"(int64_t)UINT64_C("+BigInt.asUintN(64,v)+")";
        checks.push("if("+symbol+"("+c.values.map(arg).join(",")+")!="+arg(expect)+")return "+(calls%250+1)+";");
        calls++;
      }
    }
    const file=join(dir,"test.c"),exe=join(dir,"test");
    writeFileSync(file,["#include <stdint.h>",...decls,"int main(void){",...checks,"return 0;}"].join("\n"));
    execFileSync("gcc",["-O1",file,...objects,"-o",exe]);execFileSync(exe);
    t.diagnostic(JSON.stringify({actualCalls:calls}));
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("Cortex-M3 reset image executes and independently verifies control kernels",{
  skip:spawnSync("qemu-system-arm",["--version"]).status!==0,timeout:30000
},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-control-thumb-"));
  try{
    const cases=[...program.functions.flatMap(f=>makeCases(f,"armv7m-thumb",64)),...ladderCases()],expected=Buffer.alloc(cases.length*4);
    cases.forEach((c,i)=>expected.writeUInt32LE(Number(u(runNativeProgram(withLadder,c.function,c.arguments))),i*4));
    for(const optimize of [false,true]){
      const r=compileNativeFirmware(withLadder,cases,{testExit:true,optimize}),file=join(dir,"image.bin");
      assert.equal(verifyNativeFirmware(withLadder,cases,r.image,{kernels:r.manifest.kernels,testExit:true}).imageHash,r.manifest.imageHash);
      writeFileSync(file,r.image);
      const run=spawnSync("qemu-system-arm",["-M","mps2-an385","-display","none","-monitor","none","-serial","stdio",
        "-semihosting-config","enable=on,target=native","-kernel",file],{timeout:20000,maxBuffer:1024*1024});
      assert.equal(run.error,undefined,run.stderr?.toString());assert.equal(run.status,0,run.stderr?.toString());
      assert.deepEqual(run.stdout,expected);
    }
    t.diagnostic(JSON.stringify({actualCalls:cases.length*2}));
  }finally{rmSync(dir,{recursive:true,force:true});}
});
