// Low-rank gated stream composition. Projection arithmetic remains in
// the common tensor graph and original-layout compact parameter executor.
import {compileNativeTensor,createNativeTensorParameter,prepareNativeTensorExecution} from "./native-tensor.mjs";
import {resolveNativeTensorWeight,decodeNativeTensorWeights} from "./native-tensor-packed.mjs";
import {decodeTensorNumber} from "./native-tensor-numeric.mjs";
import {hashObject} from "./snapshot.mjs";
const f=Math.fround,owned=new WeakMap();
const fail=m=>{throw new Error("GS hyperconnection: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
const checked=n=>{if(!Number.isSafeInteger(n*4)||n<0)fail("shape overflow");return n;};
const decl=(name,shape)=>"input "+name+":f32("+shape.join(",")+");";
const sigmoid=x=>f(1/f(1+f(Math.exp(-x))));
export function compileNativeTensorHyperconnection({hiddenSize,streams,rank,inject=true,epsilon=1e-6}={}){
  if(![hiddenSize,streams,rank].every(positive)||typeof inject!=="boolean"||typeof epsilon!=="number"||
    !(f(epsilon)>0&&Number.isFinite(f(epsilon))))fail("invalid configuration");
  const width=checked(hiddenSize*streams),projectionWidth=checked(rank+(inject?streams:0));
  checked(width*projectionWidth);checked(rank*width);
  const config=Object.freeze({hiddenSize,streams,rank,inject,epsilon:f(epsilon),width,projectionWidth,inverseStreams:f(1/streams)});
  const parameterShapes=Object.freeze({norm:Object.freeze([width]),down:Object.freeze([width,projectionWidth]),up:Object.freeze([rank,width])});
  const schema="gs-code/native-tensor-hyperconnection-v1",numericPolicy="ordered-f32-grouped-rms-low-rank-sigmoid-injection-v1";
  const model=Object.freeze({schema,config,parameterShapes,numericPolicy,semanticHash:hashObject({schema,config,numericPolicy})});
  owned.set(model,{graphs:new Map(),ones:createNativeTensorParameter([hiddenSize],new Float32Array(hiddenSize).fill(1))});return model;
}
function state(model){const s=owned.get(model);if(!s)fail("expected compiled mixer");return s;}
function graphs(model,m){
  const cache=state(model).graphs,c=model.config;
  if(cache.has(m)){const pair=cache.get(m);cache.delete(m);cache.set(m,pair);return pair;}
  const pre=compileNativeTensor(decl("x",[m,c.width])+decl("ones",[c.hiddenSize])+decl("norm",[c.width])+decl("eps",[])+
    decl("down",[c.width,c.projectionWidth])+"let xn=mul(rmsnorm_heads(x,ones,eps),norm);output normalized=xn;output projected=matmul(xn,down);");
  const post=compileNativeTensor(decl("xn",[m,c.width])+decl("lo",[m,c.rank])+decl("up",[c.rank,c.width])+decl("inv",[])+
    "output gated=mul(xn,sigmoid(matmul(silu(mul(lo,inv)),up)));");
  const pair={pre,post};cache.set(m,pair);if(cache.size>4)cache.delete(cache.keys().next().value);return pair;
}
function rows(value,width){
  if(!(value instanceof Float32Array||Array.isArray(value))||!positive(value.length/width))fail("invalid hidden rows");
  const x=value instanceof Float32Array?value:Float32Array.from(value,decodeTensorNumber);
  if(!x.every(Number.isFinite))fail("nonfinite hidden rows");return x;
}
function split(c,projected,m){
  if(!c.inject)return {lo:projected,injection:null,copyBytes:0};
  if(m===1)return {lo:projected.subarray(0,c.rank),injection:projected.subarray(c.rank),copyBytes:0};
  const lo=new Float32Array(m*c.rank),injection=new Float32Array(m*c.streams);
  for(let i=0;i<m;i++){
    const p=i*c.projectionWidth;
    lo.set(projected.subarray(p,p+c.rank),i*c.rank);
    injection.set(projected.subarray(p+c.rank,p+c.projectionWidth),i*c.streams);
  }
  return {lo,injection,copyBytes:lo.byteLength+injection.byteLength};
}
export function runNativeTensorHyperconnection(model,residual,bindings,{backend="auto"}={}){
  const s=state(model),c=model.config,shape=model.parameterShapes,x=rows(residual,c.width),m=x.length/c.width;
  if(!bindings||Object.keys(bindings).length!==3||["norm","down","up"].some(k=>!Object.hasOwn(bindings,k)))fail("invalid parameter bindings");
  let norm=bindings.norm;
  const packedNorm=resolveNativeTensorWeight(norm);
  if(packedNorm){if(packedNorm.shape[0]!==c.width||packedNorm.shape[1]!==1)fail("invalid norm shape");norm=decodeNativeTensorWeights(packedNorm);}
  const p={norm:createNativeTensorParameter(shape.norm,norm),down:createNativeTensorParameter(shape.down,bindings.down),up:createNativeTensorParameter(shape.up,bindings.up)};
  const {pre,post}=graphs(model,m);
  const a=prepareNativeTensorExecution(pre,{ones:s.ones,norm:p.norm,eps:[c.epsilon],down:p.down},{backend}).run({x});
  const parts=split(c,a.outputs.projected.data,m);
  const b=prepareNativeTensorExecution(post,{up:p.up,inv:[c.inverseStreams]},{backend}).run({xn:a.outputs.normalized.data,lo:parts.lo});
  const gated=b.outputs.gated.data,mixed=new Float32Array(m*c.hiddenSize);
  for(let i=0;i<m;i++)for(let j=0;j<c.hiddenSize;j++){
    let sum=0;for(let t=0;t<c.streams;t++)sum=f(sum+gated[i*c.width+t*c.hiddenSize+j]);
    mixed[i*c.hiddenSize+j]=f(sum*c.inverseStreams);
  }
  if(!mixed.every(Number.isFinite)||parts.injection&&!parts.injection.every(Number.isFinite))fail("nonfinite mixer result");
  return {schema:"gs-code/native-tensor-hyperconnection-result-v1",semanticHash:model.semanticHash,shape:[m,c.hiddenSize],
    data:mixed,injection:parts.injection,injectionShape:c.inject?[m,c.streams]:null,
    metrics:{rows:m,streams:c.streams,rank:c.rank,mergedProjection:c.inject,projectionSplitCopyBytes:parts.copyBytes,
      packedMatmulCalls:(a.metrics.packedWeights?.matmulCalls??0)+(b.metrics.packedWeights?.matmulCalls??0),
      materializedPackedInputs:(a.metrics.packedWeights?.materializedInputs??0)+(b.metrics.packedWeights?.materializedInputs??0),
      parameterCopyBytes:(a.metrics.residentParameters?.parameterCopyBytes??0)+(b.metrics.residentParameters?.parameterCopyBytes??0),
      projection:a.metrics,gating:b.metrics}};
}
export function combineNativeTensorHyperconnection(model,residual,block,injection){
  state(model);const c=model.config;
  if(!c.inject)fail("output mixer has no injection");
  const x=rows(residual,c.width),b=rows(block,c.hiddenSize),p=rows(injection,c.streams),m=x.length/c.width;
  if(b.length!==m*c.hiddenSize||p.length!==m*c.streams)fail("row count mismatch");
  const out=new Float32Array(x.length);
  for(let i=0;i<m;i++)for(let s=0;s<c.streams;s++){
    const w=f(2*sigmoid(f(p[i*c.streams+s]*c.inverseStreams))),offset=i*c.width+s*c.hiddenSize;
    for(let j=0;j<c.hiddenSize;j++)out[offset+j]=f(x[offset+j]+f(b[i*c.hiddenSize+j]*w));
  }
  if(!out.every(Number.isFinite))fail("nonfinite residual output");return out;
}
