import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync,execFileSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {admitNativeMachineArguments,MachineLoweringUnsupported} from "../src/native-machine-domain.mjs";
import {createMachineMemory,mps2An385} from "../src/native-machine-memory.mjs";
import {compileNativeFirmware} from "../src/native-machine-firmware.mjs";
import {verifyNativeFirmware} from "../src/native-machine-firmware-verify.mjs";
const source=readFileSync(new URL("../examples/native-machine.gs",import.meta.url),"utf8"),p=compileNative(source);
const invocations=JSON.parse(readFileSync(new URL("../examples/native-firmware-invocations.json",import.meta.url),"utf8"));
const target="armv7m-thumb",thumbOptions=r=>({target,width:32,interpretation:r.evidence.interpretation});
const qemu=spawnSync("qemu-system-arm",["--version"]).status===0;

test("Thumb and x86 share the same canonical program, with distinct ABI refinements",t=>{
  let optimizedBytes=0,baselineBytes=0,optimizedInstructions=0,baselineInstructions=0;
  for(const f of p.functions.filter(f=>f.parameters.length<=4)){
    const a=compileNativeMachine(p,f.name,{target}),b=compileNativeMachine(p,f.name,{target,optimize:false});
    assert.equal(a.target,target);assert.equal(a.evidence.target,target);assert.equal(a.evidence.semanticHash,p.semanticHash);
    assert.deepEqual(verifyNativeMachine(p,f.name,Buffer.from(a.hex,"hex"),thumbOptions(a)),a.evidence);
    assert.ok(a.selection.estimatedCost<=b.selection.estimatedCost);
    optimizedBytes+=a.evidence.bytes;baselineBytes+=b.evidence.bytes;
    optimizedInstructions+=a.evidence.instructions;baselineInstructions+=b.evidence.instructions;
    const changed=Buffer.from(a.hex,"hex");changed.writeUInt16LE(0xbf00,changed.length-2);
    assert.throws(()=>verifyNativeMachine(p,f.name,changed,thumbOptions(a)));
    assert.equal(compileNativeMachine(p,f.name).target,"x86_64-sysv");
  }
  assert.ok(optimizedBytes<baselineBytes);assert.ok(optimizedInstructions<baselineInstructions);
  t.diagnostic(JSON.stringify({target,optimizedBytes,baselineBytes,optimizedInstructions,baselineInstructions}));
  assert.equal(compileNativeMachine(p,"identity",{target}).hex,"7047");
  assert.equal(compileNativeMachine(p,"scaled",{target}).evidence.range[1],"4294967295");
  assert.throws(()=>compileNativeMachine(p,"six",{target}),MachineLoweringUnsupported);
  assert.throws(()=>compileNativeMachine(p,"identity",{target,wordWidth:64}),MachineLoweringUnsupported);
  assert.throws(()=>compileNativeMachine(compileNative("fn f(x:int)->int=x*x;"),"f",{target}),MachineLoweringUnsupported);
  assert.throws(()=>admitNativeMachineArguments(p,"identity",{x:2147483648},{target}),/32-bit/);
  assert.throws(()=>verifyNativeMachine(p,"identity",Buffer.from("00207047","hex"),{target,width:32,interpretation:"signed"}),/differs/);
  assert.throws(()=>verifyNativeMachine(p,"identity",Buffer.from("00607047","hex"),{target,width:32,interpretation:"signed"}),/unsupported/);
});
test("machine proof cache separates target, physical word and code identity",()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-thumb-proof-"));
  try{
    const a=compileNativeMachine(p,"cross",{proofCacheDir:dir}),b=compileNativeMachine(p,"cross",{target,proofCacheDir:dir});
    assert.equal(a.evidence.cacheStatus,"miss");assert.equal(b.evidence.cacheStatus,"miss");
    const c=compileNativeMachine(compileNative(source+"\nfn extra(x:int)->int=x;"),"cross",{target,proofCacheDir:dir});
    assert.equal(c.evidence.cacheStatus,"hit");assert.equal(b.hex,c.hex);
    assert.equal(compileNativeMachine(p,"cross",{proofCacheDir:dir}).evidence.cacheStatus,"hit");
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("physical address space distinguishes RAM, executable regions and volatile registers",()=>{
  const memory=mps2An385.memory;
  assert.equal(memory.access(0x20000000,4,"w").volatile,false);
  assert.deepEqual(memory.device("uart0.data","w"),{region:"uart0",register:"uart0.data",address:0x40004000,bytes:4,permission:"w",volatile:true});
  assert.throws(()=>memory.access(0x40004004,4,"w"),/register/);
  assert.throws(()=>memory.access(0x40004000,1,"w"),/register/);
  assert.throws(()=>memory.access(0x20000001,4,"w"),/range/);
  assert.throws(()=>memory.range(0x20000000,2,"x"),/access/);
  assert.throws(()=>memory.access(0x40004020,4,"w"),/register/);
  assert.throws(()=>createMachineMemory({regions:[{name:"a",base:0,size:16,kind:"ram",permissions:"rw"},{name:"b",base:8,size:8,kind:"ram",permissions:"rw"}]}),/Overlapping/);
});
test("independent firmware decoder proves layout, calls and ordered physical effects",()=>{
  const f=compileNativeFirmware(p,invocations),m=f.manifest;
  assert.equal(m.verification,"verified-reset-protocol-and-scalar-kernel-refinement-v1");
  assert.equal(m.testExit,false);assert.equal(m.resultBytes,16);assert.equal(m.uartWord.length,8);
  assert.equal(m.uartWord.filter(e=>e.permission==="w"&&e.volatile).length,4);
  assert.deepEqual(verifyNativeFirmware(p,invocations,f.image,{kernels:m.kernels}),m);
  const check=bytes=>verifyNativeFirmware(p,invocations,bytes,{kernels:m.kernels});
  const mutate=(offset,value)=>{const bytes=Buffer.from(f.image);bytes.writeUInt16LE(value,offset);return bytes;};
  assert.throws(()=>check(mutate(4,0x102)),/reset vector/);
  const store=Buffer.from([0x08,0x61]),address=f.image.indexOf(store,m.reset);
  assert.ok(address>=m.reset&&address<m.kernels[0].offset);
  assert.throws(()=>check(mutate(address,0x6148)),/physical address/);
  const first=m.kernels[0];
  assert.throws(()=>check(mutate(first.offset+first.bytes-2,0xbf00)));
  assert.throws(()=>check(Buffer.concat([f.image,Buffer.from([0,0])])),/trailing/);
  assert.throws(()=>verifyNativeFirmware(p,invocations,f.image,{kernels:m.kernels,testExit:true}));
  assert.throws(()=>compileNativeFirmware(p,[{function:"cross",arguments:{x:1024,y:1}}]),/precondition/);
  const repeated=compileNativeFirmware(p,[...invocations,invocations[0]]);
  assert.equal(repeated.manifest.kernels.length,4);assert.equal(repeated.manifest.resultBytes,20);
});
test("CLI emits and independently verifies a raw boot image",()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-thumb-cli-"));
  try{
    const cli=new URL("../src/cli.mjs",import.meta.url).pathname,src=new URL("../examples/native-machine.gs",import.meta.url).pathname,
      request=new URL("../examples/native-firmware-invocations.json",import.meta.url).pathname,
      image=join(dir,"firmware.bin"),manifest=join(dir,"manifest.json");
    const run=args=>execFileSync(process.execPath,[cli,...args],{encoding:"utf8"});
    const report=JSON.parse(run(["native-machine",src,"cross","--target",target]));
    assert.equal(report.target,target);
    assert.match(run(["native-emit-thumb",src,"cross"]),/\.cpu cortex-m3/);
    const raw=join(dir,"cross.bin");writeFileSync(raw,Buffer.from(report.hex,"hex"));
    assert.equal(JSON.parse(run(["native-machine-check",src,"cross",raw,"32",report.evidence.interpretation,"--target",target])).status,"verified");
    writeFileSync(manifest,run(["native-firmware",src,request,image,"--test-exit"]));
    const evidence=JSON.parse(run(["native-firmware-check",src,request,image,manifest]));
    assert.equal(evidence.imageBytes,readFileSync(image).length);
    assert.equal(evidence.imageHash,JSON.parse(readFileSync(manifest,"utf8")).imageHash);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("hardware-mode reset image executes without semihosting or host runtime",{skip:!qemu,timeout:10000},()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-thumb-hardware-"));
  try{
    const f=compileNativeFirmware(p,invocations),file=join(dir,"image.bin");
    writeFileSync(file,f.image);
    const result=spawnSync("qemu-system-arm",["-M","mps2-an385","-display","none","-monitor","none","-serial","stdio","-kernel",file],
      {timeout:1500,maxBuffer:1024*1024});
    // A production image sleeps rather than invoking the test host exit.
    assert.equal(result.error?.code,"ETIMEDOUT");
    assert.equal(result.stdout.length,4*invocations.length);
    invocations.forEach((call,i)=>assert.equal(BigInt(result.stdout.readUInt32LE(i*4)),
      BigInt.asUintN(32,runNativeProgram(p,call.function,call.arguments))));
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("freestanding Cortex-M3 boots and emits exact interpreter results via physical UART",{skip:!qemu,timeout:30000},()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-thumb-qemu-"));
  try{
    let rngState=0x5af113n;const rng=()=>{rngState=BigInt.asUintN(64,rngState*6364136223846793005n+1442695040888963407n);return rngState;};
    // Independent test shapes exercise constants, negative values, four
    // register arguments and both narrow and wide Thumb instruction forms.
    const expressions=Array.from({length:32},(_,i)=>{
      const k=Number(rng()%65521n)+256;
      return ["a*b+c*d","(a+c)*(b-d)","(a*b+c*d)*(a+b-c+d)","-(a*b-c*d)",
        "a*"+k+"+b*c-d","(a-b)*(c+d)+"+k,"a*b+c*d+"+k,"(a+b)*(a+b)-c*d"][i%8];
    });
    const generated=expressions.map((expr,i)=>"fn generated_"+i+"(a:int,b:int,c:int,d:int)->int requires a>=-16 && a<=16 && b>=-16 && b<=16 && c>=-16 && c<=16 && d>=-16 && d<=16 = "+expr+";").join("\n");
    const program=compileNative(source+"\n"+generated),cases=[],expected=[];
    const funcs=program.functions.filter(f=>f.parameters.length<=4);
    assert.equal(funcs.length,41);
    for(const fn of funcs){
      const r=compileNativeMachine(program,fn.name,{target});
      const ranges=fn.parameters.map(param=>r.evidence.domain[param.name].map(BigInt));
      for(let i=0;i<32;i++){
        const vals=ranges.map(([lo,hi],j)=>i===0?lo:i===1?hi:i===2?lo+(hi-lo)/2n:i===3?j%2?hi:lo:lo+rng()%(hi-lo+1n));
        const args=Object.fromEntries(fn.parameters.map((param,j)=>[param.name,vals[j].toString()]));
        cases.push({function:fn.name,arguments:args});expected.push(runNativeProgram(program,fn.name,args));
      }
    }
    assert.equal(cases.length,1312);
    for(const optimize of [true,false]){
      // Canonical baseline is tested on the original nine kernels; the
      // optimized target is also exercised on all held-out expressions.
      const n=optimize?cases.length:9*32,selected=cases.slice(0,n);
      const f=compileNativeFirmware(program,selected,{testExit:true,optimize});
      const file=join(dir,"image.bin");writeFileSync(file,f.image);
      const result=spawnSync("qemu-system-arm",["-M","mps2-an385","-display","none","-monitor","none","-serial","stdio",
        "-semihosting-config","enable=on,target=native","-kernel",file],{timeout:20000,maxBuffer:2*1024*1024});
      assert.equal(result.error,undefined,result.stderr?.toString());
      assert.equal(result.status,0,result.stderr?.toString());
      assert.equal(result.stdout.length,n*4);
      for(let i=0;i<n;i++)assert.equal(BigInt(result.stdout.readUInt32LE(i*4)),BigInt.asUintN(32,expected[i]),"case "+i+" "+selected[i].function);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
