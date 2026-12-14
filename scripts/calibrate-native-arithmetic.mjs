// A reproducible, local BigInt primitive calibration. This is a measured
// cost table, not a semantic theorem or a claim of portable wall-clock time.
import os from "node:os";
import {performance} from "node:perf_hooks";
import {arithmeticProfileSchema,normalizeArithmeticProfile} from "../src/native-arithmetic-cost.mjs";

const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
export function calibrateArithmetic({defaultBits=1024,memoryWeight=0,peakMemoryWeight=0,minGainBps=1000,
  widths=[32,64,128,256,512,1024,2048,4096,8192,16384],samples=256,repeats=11}={}){
  if(!Number.isSafeInteger(samples)||samples<32||!Number.isSafeInteger(repeats)||repeats<5)
    throw new Error("Expected at least 32 samples and five repetitions");
  let seed=0x9e3779b97f4a7c15n;
  function word(){
    seed=BigInt.asUintN(64,seed^(seed<<13n));seed^=seed>>7n;
    seed=BigInt.asUintN(64,seed^(seed<<17n));return seed;
  }
  function value(bits){
    let n=0n;for(let i=0;i<bits;i+=64)n=(n<<64n)|word();
    return BigInt.asUintN(bits,n)|(1n<<BigInt(bits-1));
  }
  const xs=widths.map(bits=>Array.from({length:samples},(_,i)=>i%2?-value(bits):value(bits))),
    ys=widths.map(bits=>Array.from({length:samples},(_,i)=>i%3?-value(bits):value(bits)));
  const out=new Array(samples);
  const copy=(a,b)=>{for(let i=0;i<samples;i++)out[i]=a[i];};
  const add=(a,b)=>{for(let i=0;i<samples;i++)out[i]=a[i]+b[i];};
  const sub=(a,b)=>{for(let i=0;i<samples;i++)out[i]=a[i]-b[i];};
  const neg=a=>{for(let i=0;i<samples;i++)out[i]=-a[i];};
  const square=a=>{for(let i=0;i<samples;i++)out[i]=a[i]*a[i];};
  const multiply=(a,b)=>{for(let i=0;i<samples;i++)out[i]=a[i]*b[i];};
  // Warm each operation, including the array-write control, before
  // measurement. Keep outputs resident and consume a result after timing.
  let sink=0n;
  function time(fn,a,b,loops){
    const start=performance.now();
    for(let i=0;i<loops;i++)fn(a,b);
    const ms=performance.now()-start;
    sink^=out[samples-1];
    return ms*1e9/(samples*loops);
  }
  for(const fn of [copy,add,sub,neg,square,multiply])for(let i=0;i<100;i++)fn(xs[0],ys[0]);
  function measure(fn,a,b,bits){
    const loops=Math.max(2,Math.min(64,Math.floor(8192/bits)));
    const differences=[];
    for(let i=0;i<8;i++)fn(a,b);
    for(let i=0;i<repeats;i++){
      let operation,control;
      if(i%2){operation=time(fn,a,b,loops);control=time(copy,a,b,loops);}
      else{control=time(copy,a,b,loops);operation=time(fn,a,b,loops);}
      differences.push(operation-control);
    }
    return Math.max(1000,Math.round(median(differences)));
  }
  const costs={};
  for(const [name,fn] of Object.entries({add,sub,neg,square}))costs[name]=widths.map((bits,i)=>measure(fn,xs[i],ys[i],name==="square"?bits:32));
  costs.multiply=widths.map(()=>Array(widths.length));
  for(let i=0;i<widths.length;i++)for(let j=i;j<widths.length;j++){
    const cost=Math.round((measure(multiply,xs[i],ys[j],widths[j])+measure(multiply,xs[j],ys[i],widths[j]))/2);
    costs.multiply[i][j]=costs.multiply[j][i]=cost;
  }
  if(typeof sink!=="bigint")throw new Error("Calibration did not execute arithmetic");
  const profile={schema:arithmeticProfileSchema,target:"javascript-bigint",
    runtime:{engine:"v8",node:process.version,v8:process.versions.v8,arch:process.arch,platform:process.platform,cpu:os.cpus()[0]?.model??"unknown"},
    limbBits:["ia32","arm"].includes(process.arch)?32:64,widths,costs,defaultBits,memoryWeight,peakMemoryWeight,minGainBps};
  normalizeArithmeticProfile(profile);
  return profile;
}

import {pathToFileURL} from "node:url";
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [bits="1024",memory="0",gain="1000",peak="0"]=process.argv.slice(2);
  console.log(JSON.stringify(calibrateArithmetic({defaultBits:Number(bits),memoryWeight:Number(memory),minGainBps:Number(gain),peakMemoryWeight:Number(peak)}),null,2));
}
