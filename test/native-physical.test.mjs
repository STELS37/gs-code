import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync,execFileSync} from "node:child_process";
import {parseNativePhysicalSource,compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativePhysical,describeNativePhysical,runNativePhysical,executePhysical,physicalArguments} from "../src/native-physical.mjs";
import {planNativePhysical} from "../src/native-physical-opt.mjs";
import {verifyPhysicalPlan} from "../src/native-physical-proof.mjs";
import {compileNativePhysicalCode,verifyNativePhysicalCode,checkNativePhysicalPlacement} from "../src/native-physical-codegen.mjs";
import {machineWord} from "../src/native-machine-values.mjs";
import {mps2An385 as board} from "../src/native-machine-memory.mjs";
import {thumbConstant,thumbHalfwords} from "../src/native-machine-thumb.mjs";
const source=readFileSync(new URL("../examples/native-physical.gs",import.meta.url),"utf8");
const model=compileNativePhysical(source),base=board.resultBase,uart=0x40004000;
const word=machineWord(32),u=x=>word.unsigned(x);
const initial={ [base]:"17",[base+4]:"23" };
const wordAlgebra={literal:word.unsigned,add:word.add,sub:word.sub,mul:word.mul,neg:word.neg};
const pressureSource=Array.from({length:6},(_,i)=>"cell c"+i+": exclusive = "+(base+i*4)+";").join("\n")+
  "\nphysical wide(a,b,c,d)->word32 "+Array.from({length:6},(_,i)=>"load v"+i+"=c"+i+";").join(" ")+
  " return v0*v1+v2*v3+v4*v5+a*b+c*d;";
const qemu=spawnSync("qemu-system-arm",["--version"]).status===0;

test("physical source and JSON converge on canonical typed SSA and address identities",()=>{
  const a=compileNativePhysical(JSON.stringify(parseNativePhysicalSource(source)));
  assert.equal(a.semanticHash,model.semanticHash);
  const renamed=source.replaceAll("counter","total").replaceAll("mirror","same").replaceAll("previous","old").replace("physical update","physical renamed");
  assert.equal(compileNativePhysical(renamed).semanticHash,model.semanticHash);
  const g=describeNativePhysical(model);
  assert.equal(g.cells.length,4);assert.equal(g.nodes.length,14);
  assert.equal(g.nodes[0].memoryIn,g.nodes[1].memoryIn);
  assert.equal(g.nodes[3].memoryIn,g.nodes[2].id);
  assert.equal(g.nodes[10].observableIn,g.nodes[9].id);
  assert.equal(runNativeProgram(compileNative("fn f(a:int)->int=a+1;"),"f",{a:"4294967295"}),4294967296n);
});
test("physical model rejects ambiguous ownership, invalid addresses and invalid word inputs",()=>{
  for(const s of [
    "cell a: exclusive = uart0.data; physical f()->word32 return 0;",
    "cell a: exclusive = 536870912; cell b: observable = 536870912; physical f()->word32 return 0;",
    "cell a: exclusive = 536870913; physical f()->word32 return 0;",
    "cell a: exclusive = 9999999996; physical f()->word32 return 0;",
    "cell a: observable = uart0.state; physical f()->word32 store a=1;return 0;",
    "cell a: exclusive = 0; physical f()->word32 store a=1;return 0;",
    "physical f(a)->word32 let a=1;return a;",
    "physical f(a)->word32 return a>0;"
  ])assert.throws(()=>compileNativePhysical(s),undefined,s);
  assert.throws(()=>runNativePhysical(model,{x:"4294967296",y:0},{initial,reads:[1,2]}),/word32/);
  assert.throws(()=>runNativePhysical(model,{x:0,y:0},{initial,reads:[1]}),/missing observable/);
  assert.throws(()=>runNativePhysical(model,{x:0,y:0},{initial,reads:[1,2,3]}),/unused observable/);
});
test("exclusive memory SSA removes only unobservable traffic and proves all observations",()=>{
  const plan=planNativePhysical(model),baseline=planNativePhysical(model,{optimize:false});
  assert.equal(plan.evidence.observableEffects,5);assert.equal(plan.evidence.loads,3);assert.equal(plan.evidence.stores,5);
  assert.equal(baseline.evidence.loads,7);assert.equal(baseline.evidence.stores,7);
  assert.equal(plan.forwardedLoads,4);assert.equal(plan.deadStores,2);
  const trace=plan.steps.filter(s=>s.address===uart);
  assert.equal(trace.length,3);
  assert.throws(()=>verifyPhysicalPlan(model,plan.steps.filter(s=>s!==trace[0])),/observable trace/);
  const corrupt=plan.steps.map(s=>s.op==="store"&&s.address===base?{...s,value:{op:"literal",value:0}}:s);
  assert.throws(()=>verifyPhysicalPlan(model,corrupt),/final word/);
  const bad=plan.steps.map(s=>s===trace[2]?{...s,value:{op:"literal",value:65}}:s);
  assert.throws(()=>verifyPhysicalPlan(model,bad),/observable word/);
});
test("unused observable reads remain effects while unused exclusive reads disappear",()=>{
  const p=compileNativePhysical("cell shared: observable = 536870920; cell private: exclusive = 536870912; physical f()->word32 load a=shared; load b=shared; load c=private; return 7;");
  const plan=planNativePhysical(p),r=compileNativePhysicalCode(p);
  assert.equal(plan.evidence.observableEffects,2);assert.equal(plan.unusedLoads,1);
  assert.equal(r.evidence.loads,2);assert.equal(r.evidence.stores,0);
  assert.deepEqual(runNativePhysical(p,{}, {initial:{"536870912":"0"},reads:[123,456]}).trace.map(e=>e.value),["123","456"]);
  assert.equal(verifyNativePhysicalCode(p,Buffer.from(r.hex,"hex")).status,"verified");
});
test("seeded arbitrary words agree with the independently calculated update contract",()=>{
  const plan=planNativePhysical(model);
  let seed=123456789n;const next=()=>seed=u(seed*1664525n+1013904223n);
  for(let i=0;i<256;i++){
    const x=i===0?word.mask:next(),y=i===0?1n:next(),previous=next(),scratch=next(),first=next(),second=next();
    const init={[base]:previous.toString(),[base+4]:scratch.toString()},args={x:x.toString(),y:y.toString()};
    const actual=runNativePhysical(model,args,{initial:init,reads:[first,second]});
    const latest=u(x+y);
    assert.equal(actual.result,u(latest+first+second).toString());
    assert.equal(actual.state[base],latest.toString());assert.equal(actual.state[base+4],u(latest+previous).toString());
    assert.deepEqual(actual.trace.map(e=>[e.op,e.address,e.value]),[["load",base+8,first.toString()],["store",uart,"65"],["load",base+8,second.toString()],["store",uart,"65"],["store",uart,"66"]]);
    let read=0;
    const after=executePhysical(model,plan.steps,{parameters:[x,y],initial:new Map([[base,previous],[base+4,scratch]]),
      readObservable:()=>[first,second][read++],algebra:wordAlgebra});
    assert.equal(after.result.toString(),actual.result);
    assert.deepEqual(Object.fromEntries([...after.state].map(([a,v])=>[a,v.toString()])),actual.state);
    assert.deepEqual(after.trace.map(e=>({...e,value:e.value.toString()})),actual.trace);
  }
});
test("actual Thumb bytes prove final physical memory and effects, not an emitter log",t=>{
  const old=compileNativePhysicalCode(model,{optimize:false}),fast=compileNativePhysicalCode(model);
  assert.equal(fast.evidence.status,"verified");assert.equal(fast.evidence.loads,3);assert.equal(fast.evidence.stores,5);
  assert.equal(old.evidence.loads,7);assert.equal(old.evidence.stores,7);
  assert.ok(fast.optimization.estimatedCost<=old.optimization.estimatedCost);
  const bytes=Buffer.from(fast.hex,"hex");
  assert.deepEqual(verifyNativePhysicalCode(model,bytes),fast.evidence);
  const corrupt=Buffer.from(bytes);let changed=false;
  for(let i=0;i<corrupt.length-2;i+=2)if(corrupt.readUInt16LE(i)===0xf8cc){
    const l=corrupt.readUInt16LE(i+2);corrupt.writeUInt16LE((l&0xf000)|0xffc,i+2);changed=true;break;
  }
  assert.ok(changed);assert.throws(()=>verifyNativePhysicalCode(model,corrupt));
  assert.throws(()=>verifyNativePhysicalCode(model,Buffer.from("00207047","hex")),/differs/);
  assert.equal(checkNativePhysicalPlacement(model,fast,{codeBase:256,stackTop:board.stackTop}).codeBytes,bytes.length);
  const wide=compileNativePhysicalCode(pressureSource);
  assert.ok(wide.evidence.stackBytes>0);
  assert.throws(()=>checkNativePhysicalPlacement(pressureSource,wide,{codeBase:256,stackTop:base+24}),/aliases/);
  t.diagnostic(JSON.stringify({baseline:old.evidence,optimized:fast.evidence,wideStack:wide.evidence.stackBytes}));
});
// Independent test-only boot wrapper. It does not obtain expected results
// from the generated kernel or compiler evidence. Actual RAM is initialized
// before each invocation and read back through the emulated UART.
function testImage(model,report,cases){
  const words=[],labels=new Map(),calls=[];
  const emit=(...hs)=>words.push(...hs),pc=()=>board.vectorBytes+2*words.length,
    constant=(r,v)=>emit(...thumbConstant(r,v)),label=name=>labels.set(name,pc()),
    bl=name=>{calls.push({offset:words.length,address:pc(),name});emit(0,0);};
  constant(1,uart);constant(0,16);emit(0x6108);constant(0,1);emit(0x6088);
  const readWrite=(read,r,address)=>{constant(4,address);emit((read?0x6800:0x6000)|(4<<3)|r);};
  for(const c of cases){
    for(const [a,v] of Object.entries(c.ram)){constant(0,v);readWrite(false,0,Number(a));}
    physicalArguments(model,c.args).forEach((v,i)=>constant(i,v));
    bl("kernel");bl("word");
    for(const cell of model.cells.filter(c=>c.mode==="exclusive")){readWrite(true,0,cell.address);bl("word");}
  }
  constant(1,uart);constant(2,1);
  function wait(){const start=pc();emit(0x684b,0x4213);emit(0xd100|(((start-(pc()+4))>>1)&255));}
  wait();
  constant(4,board.resultBase+0x8000);constant(0,0x20026);emit(0x6020);constant(0,0);emit(0x6060,0x4621);constant(0,0x20);emit(0xbeab,0xe7fe);
  label("fault");emit(0xe7fe);
  label("word");constant(1,uart);constant(2,1);
  for(let i=0;i<4;i++){wait();emit(0xb2c3,0x600b);if(i!==3)emit(0x0a00);}emit(0x4770);
  label("kernel");
  const codeBase=pc(),bytes=Buffer.from(report.hex,"hex");
  checkNativePhysicalPlacement(model,report,{codeBase,stackTop:board.stackTop});
  for(let i=0;i<bytes.length;i+=2)emit(bytes.readUInt16LE(i));
  for(const c of calls){
    const delta=labels.get(c.name)-(c.address+4),v=delta&0x1ffffff,S=v>>>24&1,I1=v>>>23&1,I2=v>>>22&1;
    words[c.offset]=0xf000|(S<<10)|(v>>>12&1023);
    words[c.offset+1]=0xd000|((1^(I1^S))<<13)|((1^(I2^S))<<11)|(v>>>1&2047);
  }
  const image=Buffer.alloc(board.vectorBytes+words.length*2);
  image.writeUInt32LE(board.stackTop,0);image.writeUInt32LE(board.vectorBytes|1,4);
  for(let i=2;i<48;i++)if(![7,8,9,10,13].includes(i))image.writeUInt32LE(labels.get("fault")|1,i*4);
  image.set(thumbHalfwords(words),board.vectorBytes);return image;
}
test("Cortex-M3 executes physical kernels and preserves actual RAM and UART output",{skip:!qemu,timeout:30000},()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-physical-qemu-"));
  try{
    let seed=0x789123n;const next=()=>seed=u(seed*1664525n+1013904223n);
    for(const p of [model,compileNativePhysical(pressureSource)]){
      const cases=[],expected=[];
      for(let i=0;i<64;i++){
        const args=Object.fromEntries(p.parameterNames.map((name,j)=>[name,(i===0?j%2?1n:word.mask:next()).toString()])),
          ram=Object.fromEntries(p.cells.filter(c=>c.kind==="ram").map(c=>[c.address,next().toString()])),
          init=Object.fromEntries(p.cells.filter(c=>c.mode==="exclusive").map(c=>[c.address,ram[c.address]]));
        const r=runNativePhysical(p,args,{initial:init,reads:p===model?[ram[base+8],ram[base+8]]:[]});
        cases.push({args,ram});
        expected.push(...r.trace.filter(e=>e.op==="store"&&e.address===uart).map(e=>Buffer.from([Number(BigInt(e.value)&255n)])));
        for(const v of [r.result,...p.cells.filter(c=>c.mode==="exclusive").map(c=>r.state[c.address])]){
          const b=Buffer.alloc(4);b.writeUInt32LE(Number(v));expected.push(b);
        }
      }
      for(const optimize of [false,true]){
        const report=compileNativePhysicalCode(p,{optimize}),file=join(dir,"image.bin");
        writeFileSync(file,testImage(p,report,cases));
        const run=spawnSync("qemu-system-arm",["-M","mps2-an385","-display","none","-monitor","none","-serial","stdio","-semihosting-config","enable=on,target=native","-kernel",file],{timeout:15000,maxBuffer:1024*1024});
        assert.equal(run.error,undefined,run.stderr?.toString());assert.equal(run.status,0,run.stderr?.toString());
        assert.deepEqual(run.stdout,Buffer.concat(expected));
      }
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
