import test from "node:test";
import {eventProjectionNames,eventCases,dynamicEventNames,arithmeticObservationNames} from "./native-event-cases.mjs";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {compileNativePhysical} from "../src/native-physical.mjs";
import {compileNativePhysicalCode,verifyNativePhysicalCode,checkNativePhysicalPlacement} from "../src/native-physical-codegen.mjs";
import {machineTarget} from "../src/native-machine-control-codegen.mjs";
import {mps2An385} from "../src/native-machine-memory.mjs";

const target="riscv32-ilp32",board=mps2An385,base=board.resultBase,
  qemu=spawnSync("qemu-riscv32",["--version"]).status===0,
  u=x=>BigInt.asUintN(32,BigInt(x)),raw=r=>Buffer.from(r.hex,"hex");
const options=r=>({target,width:r.evidence.width,interpretation:r.evidence.interpretation});
const source=readFileSync(new URL("../examples/native-machine.gs",import.meta.url),"utf8");
const indexedSource=readFileSync(new URL("../examples/native-physical-indexed.gs",import.meta.url),"utf8");
const fixedSource=readFileSync(new URL("../examples/native-physical.gs",import.meta.url),"utf8");

// Independent ELF32 execution fixture. Only the test harness uses Linux
// syscalls. The linked compiler kernels are untouched raw instructions.
function executeFixture(kernels,emitCases,regions=[]){
  const code=[],fixups=[],labels=new Map(),emit=w=>code.push(w>>>0);
  const addi=(d,s,n)=>emit(((n&0xfff)*0x100000+s*0x8000+d*0x80+0x13)>>>0);
  function li(r,value){
    const v=Number(BigInt.asIntN(32,BigInt(value))),hi=Math.floor((v+2048)/4096),lo=v-hi*4096;
    if(hi===0)addi(r,0,lo);
    else{emit(((hi&0xfffff)*4096+r*128+55)>>>0);if(lo)addi(r,r,lo);}
  }
  function jump(name,link=0){fixups.push({offset:code.length,name,link});emit(0);}
  function equal(a,b){
    // BEQ skips the unconditional jump on success.
    emit((b<<20)|(a<<15)|(4<<8)|0x63);jump("fail");
  }
  function call(name,args,expected){
    li(8,0x31415926);addi(9,2,0);
    args.forEach((v,i)=>li(10+i,v));jump(name,1);
    li(5,expected);equal(10,5);equal(2,9);li(5,0x31415926);equal(8,5);
  }
  function put(address,value){li(5,address);li(6,value);emit(0x0062a023);}
  function check(address,value){li(5,address);emit(0x0002a303);li(7,value);equal(6,7);}
  emitCases({call,put,check});
  li(10,0);li(17,93);emit(0x73);
  labels.set("fail",code.length);li(10,1);li(17,93);emit(0x73);
  for(const [name,r] of kernels){
    labels.set(name,code.length);
    const bytes=raw(r);
    for(let i=0;i<bytes.length;i+=4)emit(bytes.readUInt32LE(i));
  }
  for(const f of fixups){
    const delta=(labels.get(f.name)-f.offset)*4;
    assert.ok(delta>=-1048576&&delta<1048576);
    const v=delta&0x1fffff;
    code[f.offset]=(((v>>>20)&1)<<31|((v>>>1)&1023)<<21|((v>>>11)&1)<<20|((v>>>12)&255)<<12|f.link<<7|0x6f)>>>0;
  }
  const page=4096,entry=0x11000,segmentBase=0x10000,codeEnd=page+code.length*4,
    align=n=>Math.ceil(n/page)*page;
  const segments=[{offset:0,address:segmentBase,size:codeEnd,flags:5}];
  let total=align(codeEnd);
  for(const {address,size} of regions){segments.push({offset:total,address,size,flags:6});total+=align(size);}
  const elf=Buffer.alloc(total);
  elf.set([127,69,76,70,1,1,1]);elf.writeUInt16LE(2,16);elf.writeUInt16LE(243,18);
  elf.writeUInt32LE(1,20);elf.writeUInt32LE(entry,24);elf.writeUInt32LE(52,28);
  elf.writeUInt16LE(52,40);elf.writeUInt16LE(32,42);elf.writeUInt16LE(segments.length,44);
  segments.forEach((s,i)=>{
    const p=52+i*32;[1,s.offset,s.address,s.address,s.size,s.size,s.flags,page].forEach((v,j)=>elf.writeUInt32LE(v,p+j*4));
  });
  code.forEach((w,i)=>elf.writeUInt32LE(w,page+i*4));
  const dir=mkdtempSync(join(tmpdir(),"gs-rv32-"));
  try{
    const file=join(dir,"kernel.elf");writeFileSync(file,elf,{mode:0o700});
    const run=spawnSync("qemu-riscv32",[file],{timeout:15000,maxBuffer:1024*1024});
    assert.equal(run.error,undefined,run.stderr?.toString());assert.equal(run.status,0,run.stderr?.toString());
  }finally{rmSync(dir,{recursive:true,force:true});}
}

const boundedNames=["a","b","c","d","e","f","g","h"],
  bounds=boundedNames.map(n=>n+">=-64 && "+n+"<=64").join(" && "),
  scalar=compileNative(source+"\nfn edges()->int=4294967295; fn minimum()->int=-2147483648; fn maximum()->int=2147483647;"+
    "fn eight("+boundedNames.map(n=>n+":int").join(",")+")->int requires "+bounds+" = a*b+c*d+e*f+g*h;");

test("RV32IM shares exact scalar identities and authenticated proof cache",()=>{
  const abi=machineTarget(target);
  assert.equal(abi.arguments.length,8);assert.equal(abi.resultRegister,10);assert.equal(abi.stackAlignment,16);
  const dir=mkdtempSync(join(tmpdir(),"gs-rv32-proof-"));
  try{
    for(const f of scalar.functions){
      const r=compileNativeMachine(scalar,f.name,{target,proofCacheDir:dir});
      assert.deepEqual(verifyNativeMachine(scalar,f.name,raw(r),options(r)),Object.fromEntries(Object.entries(r.evidence).filter(([k])=>k!=="cacheStatus")));
      const again=compileNativeMachine(scalar,f.name,{target,proofCacheDir:dir});
      assert.equal(again.evidence.cacheStatus,"hit");
      assert.equal(raw(r).readUInt32LE(raw(r).length-4),0x8067);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
  const f=compileNative("fn f(x:int)->int=x;");
  assert.equal(compileNativeMachine(f,"f",{target}).hex,"67800000");
  const check=words=>{
    const b=Buffer.alloc(words.length*4);words.forEach((w,i)=>b.writeUInt32LE(w>>>0,i*4));
    return verifyNativeMachine(f,"f",b,{target,width:32,interpretation:"signed"});
  };
  const good=[0xff010113,0x00a12023,0x00012503,0x01010113,0x8067];
  assert.equal(check(good).stackBytes,16);
  assert.throws(()=>check([good[0],good[1],0x00412503,...good.slice(3)]),/uninitialized stack/);
  assert.throws(()=>check([good[0],good[1],0x01012503,...good.slice(3)]),/outside aligned private frame/);
  assert.throws(()=>check([good[0],good[1],good[2],0x8067]),/unbalanced/);
  assert.throws(()=>check([0x00000413,0x8067]),/nonvolatile/);
  assert.throws(()=>check([0x00000513,0x8067]),/differs/);
  assert.throws(()=>check([0x00052503,0x8067]),/outside private stack/);
  assert.throws(()=>check([0x8067,0x8067]),/trailing/);
});

test("actual RV32IM scalar code runs in QEMU across seeded arithmetic and ABI edges",{skip:!qemu,timeout:30000},t=>{
  const kernels=[],cases=[];let seed=0xb0b1a5e1;const rng=n=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)%n;};
  const decls=Array.from({length:32},(_,i)=>{
    const names=["a","b","c","d","e","f","g","h"];
    const expr=d=>d===0||rng(9)===0?[...names,"1","-1","3","17","-2048"][rng(names.length+5)]: "("+expr(d-1)+["+","-","*"][rng(3)]+expr(d-1)+")";
    // Keep the random polynomial domain small; wider exact results are
    // covered by the separately defined boundary and eight-argument cases.
    return "fn f"+i+"("+names.map(n=>n+":int").join(",")+")->int requires "+
      names.map(n=>n+">=-2 && "+n+"<=2").join(" && ")+" = "+expr(3)+";";
  });
  const p=compileNative(decls.join("\n"));
  let verified=0;
  for(const fn of p.functions){
    let a,b;
    try{a=compileNativeMachine(p,fn.name,{target,optimize:false});b=compileNativeMachine(p,fn.name,{target});}
    catch(e){if(!/fit|represent/i.test(e.message))throw e;continue;}
    verified++;
    for(const [mode,r] of [["base",a],["opt",b]]){
      const name=fn.name+"_"+mode;kernels.push([name,r]);assert.equal(verifyNativeMachine(p,fn.name,raw(r),options(r)).status,"verified");
      for(let j=0;j<16;j++){
        const vals=fn.parameters.map(()=>rng(5)-2),args=Object.fromEntries(fn.parameters.map((v,k)=>[v.name,vals[k]]));
        cases.push({name,args:vals,expected:runNativeProgram(p,fn.name,args)});
      }
    }
  }
  assert.ok(verified>=24);
  for(const name of ["identity","edges","minimum","maximum","eight"]){
    const fn=scalar.functions.find(f=>f.name===name),r=compileNativeMachine(scalar,name,{target});kernels.push([name,r]);
    const inputs=name==="identity"?[[-2147483648],[2147483647],[0],[-1]]:name==="eight"?[[64,-64,32,-32,1,2,3,4]]:[[]];
    for(const vals of inputs)cases.push({name,args:vals,expected:runNativeProgram(scalar,name,Object.fromEntries(fn.parameters.map((p,i)=>[p.name,vals[i]])))});
  }
  executeFixture(kernels,({call})=>cases.forEach(c=>call(c.name,c.args,c.expected)));
  t.diagnostic(JSON.stringify({verifiedGenerated:verified,actualCalls:cases.length}));
});

const pressureNames=Array.from({length:8},(_,i)=>"a"+i),pressureSource=
  Array.from({length:24},(_,i)=>"cell c"+i+": exclusive = "+(base+i*4)+";").join("\n")+"\nphysical pressure("+pressureNames.join(",")+")->word32 "+
  Array.from({length:24},(_,i)=>"load v"+i+"=c"+i+";").join(" ")+" return "+
  [...Array.from({length:12},(_,i)=>"v"+(2*i)+"*v"+(2*i+1)),...Array.from({length:4},(_,i)=>"a"+(2*i)+"*a"+(2*i+1))].join("+")+";";
test("RV32IM shares physical and indexed semantics with ARM/x86, including spills",{skip:!qemu,timeout:30000},t=>{
  const indexed=compileNativePhysical(indexedSource),fixed=compileNativePhysical(fixedSource),pressure=compileNativePhysical(pressureSource);
  const kernels=[],metrics=[];
  for(const m of [fixed,indexed,pressure]){
    for(const optimize of [false,true]){
      const r=compileNativePhysicalCode(m,{target,optimize}),name=m.name+(optimize?"_opt":"_base");
      assert.deepEqual(verifyNativePhysicalCode(m,raw(r),{target}),r.evidence);
      assert.equal(checkNativePhysicalPlacement(m,r,{codeBase:0x11000,stackTop:board.stackTop}).target,target);
      kernels.push([name,r]);metrics.push({name,bytes:r.evidence.bytes,loads:r.evidence.loads,stores:r.evidence.stores,stackBytes:r.evidence.stackBytes});
      if(m===pressure)assert.ok(r.evidence.stackBytes>0);
    }
  }
  for(const m of [fixed,indexed]){
    const r=compileNativePhysicalCode(m,{target});
    for(const other of ["armv7m-thumb","x86_64-sysv"])assert.equal(compileNativePhysicalCode(m,{target:other}).evidence.semanticHash,r.evidence.semanticHash);
    if(m===indexed){
      const corrupted=raw(r);let found=false;
      for(let i=0;i<corrupted.length;i+=4){
        const w=corrupted.readUInt32LE(i);
        if((w&0x7f)===3&&((w>>>15)&31)!==2){corrupted.writeUInt32LE((w^0x00200000)>>>0,i);found=true;break;}
      }
      assert.ok(found);assert.throws(()=>verifyNativePhysicalCode(m,corrupted,{target}),/address|provenance/);
    }
  }
  let seed=0xf137219bn;const next=()=>u(seed=seed*1664525n+1013904223n);let cases=0;
  executeFixture(kernels,({call,put,check})=>{
    for(let n=0;n<128;n++){
      const x=n===0?0xffffffffn:next(),y=next(),previous=next(),scratch=next(),sample=next();
      const fixedExpected=u(x+y+sample+sample);
      for(const opt of ["base","opt"]){
        put(base,previous);put(base+4,scratch);put(base+8,sample);put(0x40004000,0);
        call("update_"+opt,[x,y],fixedExpected);check(base,u(x+y));check(base+4,u(x+y+previous));check(0x40004000,66);
        cases++;
      }
      const i=n===0?511:Number(next()%512n),j=n%2?Number(next()%512n):i,
        ai=base+8*i,aj=base+8*j,guard=base+4*((2*i+3)%1024),sa=base+4096+4*i,
        expected=u((i===j?x+3n:x+previous)+sample+sample);
      for(const opt of ["base","opt"]){
        put(aj,99);put(ai,previous);put(ai+4,31);put(guard,0xdeadbeef);put(sa,sample);
        call("indexed_update_"+opt,[i,j,x],expected);
        check(ai,u(i===j?x+3n:x+previous));check(aj,u(x+3n));check(ai+4,u(x+1n));check(guard,0xdeadbeef);
        cases++;
      }
      const args=pressureNames.map(()=>next()),values=Array.from({length:24},()=>next()),
        result=u(Array.from({length:12},(_,i)=>values[2*i]*values[2*i+1]).reduce((a,b)=>a+b,0n)+
          Array.from({length:4},(_,i)=>args[2*i]*args[2*i+1]).reduce((a,b)=>a+b,0n));
      for(const opt of ["base","opt"]){
        values.forEach((v,i)=>put(base+4*i,v));call("pressure_"+opt,args,result);
        values.forEach((v,i)=>check(base+4*i,v));cases++;
      }
    }
  },[{address:base,size:8192},{address:0x40004000,size:4096}]);
  assert.equal(cases,768);t.diagnostic(JSON.stringify({actualCalls:cases,metrics}));
});

// Exercise both native conditional branch encodings, signed ABI edges,
// affine thresholds and exact cancellation in the same ELF fixture.
test("RV32IM executes the shared conditional graph on admitted inputs",{skip:!qemu,timeout:30000},t=>{
  function tree(lo,hi){
    if(lo===hi)return "(y*"+(lo+17)+"+"+(lo*17)+")";
    const mid=(lo+hi+1)>>>1;return "(x<"+mid+"?"+tree(lo,mid-1)+":"+tree(mid,hi)+")";
  }
  const p=compileNative(readFileSync(new URL("../examples/native-machine-control.gs",import.meta.url),"utf8")+
    "\nfn ladder(x:int,y:int)->int requires y>=-2 && y<=2 = "+tree(0,255)+";"),kernels=[],cases=[];
  const edges=[-2147483648n,-2147483647n,-101n,-4n,-3n,-2n,-1n,0n,1n,2n,3n,7n,99n,100n,101n,2147483646n,2147483647n];
  let seed=0x39ef826dn;
  const next=()=>BigInt.asIntN(32,seed=u(seed*1664525n+1013904223n));
  for(const fn of p.functions)for(const optimize of [false,true]){
    const r=compileNativeMachine(p,fn.name,{target,optimize}),name=fn.name+(optimize?"_opt":"_base");
    assert.deepEqual(verifyNativeMachine(p,fn.name,raw(r),options(r)),r.evidence);
    kernels.push([name,r]);
    for(let n=0;n<(fn.name==="ladder"?256:96);n++){
      const values=fn.name==="ladder"?[BigInt(n),BigInt(n%5-2)]:
        fn.parameters.map((_,i)=>n<edges.length?edges[(n+7*i)%edges.length]:n%4===0?BigInt(n-40):next());
      if(fn.name==="magnitude"&&values[0]===-2147483648n)values[0]++;
      const args=Object.fromEntries(fn.parameters.map((v,i)=>[v.name,values[i].toString()]));
      cases.push({name,values,expected:runNativeProgram(p,fn.name,args)});
    }
  }
  executeFixture(kernels,({call})=>cases.forEach(c=>call(c.name,c.values,c.expected)));
  t.diagnostic(JSON.stringify({actualConditionalCalls:cases.length}));
});

// Verify independent arithmetic expectations, not the optimized interpreter.
test("RV32IM executes certified polynomial recurrences and modular quotients",{skip:!qemu,timeout:30000},t=>{
  const p=compileNative(readFileSync(new URL("../examples/native-recurrence.gs",import.meta.url),"utf8")),
    kernels=[],cases=[],limits={square:65535,triangle:32768,negative:32768,double_triangle:32768,squares:1000,cubes:200,pairs:1000,nested:1000,captured:1000};
  const T=n=>n*(n-1n)/2n,S=n=>n*(n-1n)*(2n*n-1n)/6n;
  let seed=0x5194a8e3n;
  for(const fn of p.functions.filter(f=>Object.hasOwn(limits,f.name)))for(const optimize of [false,true]){
    const r=compileNativeMachine(p,fn.name,{target,optimize}),name=fn.name+(optimize?"_opt":"_base");
    assert.deepEqual(verifyNativeMachine(p,fn.name,raw(r),options(r)),r.evidence);
    kernels.push([name,r]);
    const min=fn.name==="triangle"?-100n:fn.name==="captured"?-10n:0n,max=BigInt(limits[fn.name]);
    for(let j=0;j<64;j++){
      seed=BigInt.asUintN(64,seed*6364136223846793005n+1442695040888963407n);
      const n=j===0?min:j===1?max:j===2?0n:j===3?1n:j===4?2n:min+seed%(max-min+1n),
        k=n>0n?n:0n,c=BigInt(j%17-8),s=BigInt(j%201-100);
      const expected=({square:()=>k*k,triangle:()=>T(k),negative:()=>-T(k),
        double_triangle:()=>2n*T(k),squares:()=>S(k),cubes:()=>T(k)**2n,
        pairs:()=>k*(k-1n)*(k-2n)/3n,nested:()=>T(k)+S(k),captured:()=>s+c*T(k)})[fn.name]();
      cases.push({name,values:fn.name==="captured"?[n,c,s]:[n],expected});
    }
  }
  executeFixture(kernels,({call})=>cases.forEach(c=>call(c.name,c.values,c.expected)));
  t.diagnostic(JSON.stringify({actualRecurrenceCalls:cases.length}));
});

test("RV32IM runs both verified lifetime placements in their certified memory extents",{skip:!qemu},()=>{
  const source=readFileSync(new URL("../examples/native-physical-lifetime.gs",import.meta.url),"utf8");
  for(const placement of ["reuse","separate"]){
    const model=compileNativePhysical(source,{placement}),report=compileNativePhysicalCode(model,{target});
    assert.equal(report.evidence.allocation.requiredBytes,placement==="reuse"?4096:8192);
    let seed=0x63ab1n;const next=()=>seed=u(seed*1664525n+1013904223n);
    executeFixture([["kernel",report]],({call,put,check})=>{
      for(let n=0;n<128;n++){
        const i=n===0?1023:Number(next()%1024n),j=n%2===0?i:Number(next()%1024n),x=n===0?4294967295n:next();
        put(base+4*i,0xdeadbeef);
        call("kernel",[i,j,x],u(x+(i===j?3n:0n)));
      }
    },[{address:base,size:report.evidence.allocation.requiredBytes}]);
  }
});

test("RV32IM executes verified projections of coupled state recurrences",{skip:!qemu,timeout:30000},t=>{
  const program=compileNative(readFileSync(new URL("../examples/native-state-recurrence.gs",import.meta.url),"utf8")+
    "\n"+readFileSync(new URL("../examples/native-nonlinear-recurrence.gs",import.meta.url),"utf8")),
    names=["position","velocity","integral_position","clock_position","accumulated","accumulated6","mixed_result","cascade_result"],kernels=[],cases=[];
  for(const name of names)for(const optimize of [false,true]){
    const r=compileNativeMachine(program,name,{target,optimize}),symbol=name+(optimize?"_opt":"_base");
    assert.deepEqual(verifyNativeMachine(program,name,raw(r),options(r)),r.evidence);
    assert.equal(r.evidence.recurrences.method,"checked-polynomial-state-refinement-v1");
    kernels.push([symbol,r]);
    const max=name==="cascade_result"?50n:["clock_position","accumulated","accumulated6","mixed_result"].includes(name)?1000n:10000n;let seed=0x4c671d0bn;
    for(let j=0;j<64;j++){
      seed=BigInt.asUintN(64,seed*6364136223846793005n+1442695040888963407n);
      const n=j===0?0n:j===1?1n:j===2?2n:j===3?max:seed%(max+1n),
        s2=n*(n-1n)*(2n*n-1n)/6n,s3=(n*(n-1n)/2n)**2n,
        s4=(n-1n)*n*(2n*n-1n)*(3n*n*n-3n*n-1n)/30n,
        expected=({position:()=>3n*n*(n-1n)/2n,velocity:()=>3n*n,
          integral_position:()=>n*(n-1n),clock_position:()=>n*(n-1n)*(n-2n)/6n,
          accumulated:()=>s2,accumulated6:()=>6n*s2,mixed_result:()=>2n*s2,
          cascade_result:()=>(2n*s4-3n*s3+s2)/6n})[name]();
      cases.push({name:symbol,values:[n],expected});
    }
  }
  executeFixture(kernels,({call})=>cases.forEach(c=>call(c.name,c.values,c.expected)));
  t.diagnostic(JSON.stringify({actualStateProjectionCalls:cases.length}));
});

test("RV32IM executes verified event-directed scalar and vector projections",{skip:!qemu,timeout:30000},t=>{
  const program=compileNative(readFileSync(new URL("../examples/native-event-recurrence.gs",import.meta.url),"utf8")),
    names=["saturated","down_fixed","timed","dynamic_time","charged_sum","pulse","depart"],kernels=[],cases=[];
  const min=(a,b)=>a<b?a:b,max=(a,b)=>a>b?a:b,T=n=>n*(n-1n)/2n,
    edges=[-10n,-1n,0n,1n,2n,9n,10n,11n,19n,20n,21n,22n,29n,30n,31n,999n,1000n];
  let seed=0x8ac5fe2bn;
  const next=m=>(seed=BigInt.asUintN(32,seed*1664525n+1013904223n))%m;
  for(const name of names)for(const optimize of [false,true]){
    const r=compileNativeMachine(program,name,{target,optimize}),symbol=name+(optimize?"_opt":"_base");
    assert.deepEqual(verifyNativeMachine(program,name,raw(r),options(r)),r.evidence);
    assert.equal(r.evidence.recurrences.steps[0].representation,name==="timed"?"clock-event-phases":"proved-single-crossing");
    kernels.push([symbol,r]);
    for(let j=0;j<64;j++){
      const n=j<edges.length?edges[j]:next(name==="saturated"?1000011n:1011n)-10n,
        c=j<edges.length?edges[edges.length-1-j]:next(name==="saturated"?1000011n:1011n)-10n,
        k=max(0n,n),m=min(k,max(0n,c));
      let values,expected;
      if(name==="saturated"){values=[n,c];expected=m;}
      else if(name==="down_fixed"){values=[n];expected=-min(k,11n);}
      else if(name==="timed"){
        values=[n];expected=0n;
        for(let i=0n;i<k;i++)expected+=i<10n?i*i:i===20n?7n:i<30n?2n*i:3n;
      }else if(name==="dynamic_time"){values=[n,c];expected=T(k)+T(m);}
      else if(name==="charged_sum"){values=[n,c];expected=T(m)+(k-m)*m;}
      else if(name==="pulse"){const v=c%11n;values=[n,v];expected=k>0n&&v===0n?1n:0n;}
      else{const v=c%11n;values=[n,v];expected=v>0n?-k:k;}
      cases.push({name:symbol,values,expected});
    }
  }
  executeFixture(kernels,({call})=>cases.forEach(c=>call(c.name,c.values,c.expected)));
  t.diagnostic(JSON.stringify({actualEventCalls:cases.length}));
});

test("RV32IM executes verified control-block quotients and residual prefixes",{skip:!qemu,timeout:30000},t=>{
  const program=compileNative(readFileSync(new URL("../examples/native-control-cycle.gs",import.meta.url),"utf8")),
    names=["cycle_even","cycle_odd","cycle_clock_projection","cycle_rot_projection","cycle_arbitrary","cycle_any_three",
      "cycle_any_four","cycle_any_six","cycle_dynamic_entry","cycle_polynomial","cycle_signed_residue","cycle_full_abi","cycle_any_clock",...eventProjectionNames],
    kernels=[],cases=[];
  let seed=0x16ad13n;
  const rnd=m=>BigInt.asUintN(32,seed=seed*1664525n+1013904223n)%m,
    rot=n=>9n*(n/3n)+[0n,1n,5n][Number(n%3n)],
    edge=[-2147483648n,-2147483647n,-1n,0n,1n,2147483646n,2147483647n];
  for(const name of names)for(const [optimize,objective,suffix] of [[false,"latency","_base"],[true,"latency","_opt"],
    ...(arithmeticObservationNames.includes(name)?[[true,"size","_size"]]:[])]){
    const r=compileNativeMachine(program,name,{target,optimize,objective}),symbol=name+suffix;
    assert.deepEqual(verifyNativeMachine(program,name,raw(r),options(r)),r.evidence);
    if(!eventProjectionNames.includes(name))assert.equal(r.evidence.recurrences.steps[0].representation,"proved-control-block-residue");
    else if(dynamicEventNames.includes(name))assert.equal(r.evidence.recurrences.steps[0].representation,"proved-dynamic-event-composition");
    kernels.push([symbol,r]);
    if(eventProjectionNames.includes(name)){
      for(const c of eventCases(name))cases.push({name:symbol,values:c.values,expected:c.expected});
      continue;
    }
    const limit=name==="cycle_clock_projection"?50n:name==="cycle_any_clock"?100n:name==="cycle_polynomial"?20n:1000n;
    for(let j=0;j<64;j++){
      const n=j===0?-10n:j===1?-1n:j===2?0n:j===3?1n:j===4?limit:rnd(limit+11n)-10n,
        c=j===0?-1000n:j===1?1000n:j===2?0n:rnd(2001n)-1000n,k=n>0n?n:0n,
        signed=j<edge.length?edge[j]:BigInt.asIntN(32,rnd(1n<<32n));
      let values,expected;
      if(name==="cycle_even"){values=[n,c];expected=3n*k*c;}
      else if(name==="cycle_odd"){values=[n,c];expected=n<0n?0n:(3n*n+2n)*c;}
      else if(name==="cycle_rot_projection"){values=[n];expected=n<0n?0n:9n*n+5n;}
      else if(name==="cycle_arbitrary"){values=[n];expected=3n*(k/2n)+2n*(k%2n);}
      else if(name==="cycle_any_three"){values=[n];expected=rot(k);}
      else if(name==="cycle_any_four"||name==="cycle_any_six"){
        values=[n];let x=name==="cycle_any_four"?1n:-1n,y=0n;expected=0n;
        for(let i=0n;i<k;i++){expected+=x<0n?1n:4n;[x,y]=[-y,name==="cycle_any_four"?x:x+y];}
      }else if(name==="cycle_dynamic_entry"){
        values=[n,signed,c];expected=signed===0n?2n*k*c:(3n*(k/2n)+(k%2n)*(signed<0n?1n:2n))*c;
      }else if(name==="cycle_polynomial"){
        const a=rnd(41n)-20n;values=[n,a];expected=rot(n*n+a*a);
      }else if(name==="cycle_signed_residue"){values=[signed];expected=signed*signed%3n;}
      else if(name==="cycle_full_abi"){
        const x=rnd(201n)-100n,y=rnd(201n)-100n,z=rnd(201n)-100n;values=[n,x,y,z];expected=rot(k)+x+y+z;
      }else{
        values=[n];expected=0n;const count=name==="cycle_any_clock"?k:2n*n+1n;
        for(let i=0n;i<count;i++)expected+=i%2n===0n?i+3n:3n*i*i;
      }
      cases.push({name:symbol,values,expected});
    }
  }
  executeFixture(kernels,({call})=>cases.forEach(c=>call(c.name,c.values,c.expected)));
  t.diagnostic(JSON.stringify({actualControlCalls:cases.length}));
});
