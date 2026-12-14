// Exact same-backend A/B comparison. Only the row quotient option differs.
// Optional checkpoint is read in place; no weights are converted or downloaded.
import {createHash} from "node:crypto";
import {compileNativeTensor,prepareNativeTensorExecution} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {openNativeGGUF} from "../src/native-tensor-gguf.mjs";
const rounds=Number(process.argv[2]??5),checkpoint=process.argv[3];
if(!Number.isSafeInteger(rounds)||rounds<3)throw Error("At least three repetitions required");
const median=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
function verify(a,b){
  if(!bytes(a).equals(bytes(b)))throw Error("Bitwise output mismatch");
}
function compare({m,k,n,a,w,backend,label}){
  const graph=compileNativeTensor("input a:f32("+m+","+k+");input w:f32("+k+","+n+");output y=matmul(a,w);");
  const plain=prepareNativeTensorExecution(graph,{w},{backend,reuseRows:false}),fast=prepareNativeTensorExecution(graph,{w},{backend,reuseRows:true});
  const input={a};let expected=plain.run(input);verify(expected.outputs.y.data,fast.run(input).outputs.y.data);
  const times=[[],[]],methods=[plain,fast];let result;
  for(let r=0;r<rounds;r++)for(let j=0;j<2;j++){
    const i=(r+j)%2,t=performance.now(),v=methods[i].run(input);
    times[i].push(performance.now()-t);verify(expected.outputs.y.data,v.outputs.y.data);if(i===1)result=v;
  }
  return {label,backend,shape:[m,k,n],rounds,outputElements:m*n,mismatches:0,
    sha256:createHash("sha256").update(bytes(expected.outputs.y.data)).digest("hex"),
    baselineProducts:expected.metrics.matmulScalarProducts,optimizedProducts:result.metrics.matmulScalarProducts,
    baselineMedianMs:median(times[0]),optimizedMedianMs:median(times[1]),samplesMs:times,
    rowReuse:result.metrics.rowReuse??null,hardware:result.metrics.hardware};
}
const caps=tensorBackendCapabilities(),results=[];
let seed=0x719baf;const next=()=>Math.fround(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32-.5)*2);
const m=64,k=256,n=256,unique=8,w=Float32Array.from({length:k*n},next),rows=Float32Array.from({length:unique*k},next),
  repeated=Float32Array.from({length:m*k},(_,i)=>rows[i%(unique*k)]),distinct=Float32Array.from({length:m*k},next);
for(const backend of caps.supported)for(const [label,a] of [["synthetic-repeated",repeated],["synthetic-distinct",distinct]])
  results.push(compare({m,k,n,a,w,backend,label}));
if(checkpoint){
  const g=openNativeGGUF(checkpoint);
  try{
    const name="blk.0.attn_q.weight",w=g.matrix(name),[k,n]=w.shape,m=32,ids=[785,6722,315,9625],
      embeddings=ids.map(id=>g.row("token_embd.weight",id)),a=new Float32Array(m*k);
    for(let i=0;i<m;i++)a.set(embeddings[i%ids.length],i*k);
    const backends=caps.supported.filter(x=>x.startsWith("cpu-"));
    for(const backend of backends.length?backends:["js"])
      results.push({...compare({m,k,n,a,w,backend,label:"trained-Qwen3-projection"}),weight:name,weightIdentity:w.identity,format:w.format,tokens:ids});
    g.assertUnchanged();
  }finally{g.close();}
}
console.log(JSON.stringify({node:process.version,capabilities:caps.supported,results},null,2));
