// Sparse feed-forward composition over the canonical tensor graph. Routing
// establishes demand; physical expert loading and batching do not alter it.
import {compileNativeTensor,createNativeTensorParameter,prepareNativeTensorExecution} from "./native-tensor.mjs";
import {decodeTensorNumber,encodeTensorNumber} from "./native-language-model.mjs";
import {hashObject} from "./snapshot.mjs";

const schema="gs-code/native-tensor-moe-v1",owned=new WeakMap(),f=Math.fround;
const fail=m=>{throw new Error("GS MoE: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
const decl=(name,shape)=>"input "+name+":f32("+shape.join(",")+");";
const graph=(cache,rows,build)=>{
  if(cache.has(rows)){const result=cache.get(rows);cache.delete(rows);cache.set(rows,result);return result;}
  const result=compileNativeTensor(build());cache.set(rows,result);if(cache.size>4)cache.delete(cache.keys().next().value);return result;
};
export function compileNativeTensorMoE({hiddenSize,intermediateSize,expertCount,activeExperts,sharedIntermediateSize=0,normalize=true}={}){
  if(![hiddenSize,intermediateSize,expertCount,activeExperts].every(positive)||expertCount>2**24||activeExperts>expertCount||
    !Number.isSafeInteger(sharedIntermediateSize)||sharedIntermediateSize<0||typeof normalize!=="boolean"||
    ![hiddenSize*intermediateSize,hiddenSize*expertCount,hiddenSize*sharedIntermediateSize].every(n=>Number.isSafeInteger(n*4)))fail("invalid configuration");
  const config=Object.freeze({hiddenSize,intermediateSize,expertCount,activeExperts,sharedIntermediateSize,normalize});
  const numericPolicy="ordered-f32-softmax-topk-id-ties-swiglu-v1";
  const model=Object.freeze({schema,config,numericPolicy,semanticHash:hashObject({schema,config,numericPolicy})});
  owned.set(model,{router:new Map(),expert:new Map(),shared:new Map()});return model;
}
function state(model){const s=owned.get(model);if(!s)fail("expected compiled sparse graph");return s;}
function input(model,hidden){
  const h=model.config.hiddenSize,m=hidden?.length/h;
  if(!(Array.isArray(hidden)||hidden instanceof Float32Array)||!positive(m)||
    !Number.isSafeInteger(m*h*4))fail("invalid hidden rows");
  const x=hidden instanceof Float32Array?hidden:Float32Array.from(hidden,decodeTensorNumber);
  for(const value of x)if(!Number.isFinite(value))fail("nonfinite router input");
  return {x,m,h};
}
// Select by rounded softmax probabilities (rather than by the original
// logits), with a deterministic expert-id tie break. Normalize in rank
// order, preserving the existing tensor arithmetic contract.
export function routeNativeTensorMoE(model,probabilities){
  state(model);
  const {expertCount:E,activeExperts:K,normalize}=model.config,m=probabilities?.length/E;
  if(!(probabilities instanceof Float32Array)||!positive(m)||!Number.isSafeInteger(m*K*4))fail("invalid probability rows");
  const ids=new Uint32Array(m*K),weights=new Float32Array(m*K);
  for(let i=0;i<m;i++){
    const top=[];
    for(let j=0;j<E;j++){
      const p=probabilities[i*E+j];
      if(!Number.isFinite(p)||p<0)fail("nonfinite or negative routing probability");
      if(top.length===K&&p<=probabilities[i*E+top.at(-1)])continue;
      let rank=top.length;
      while(rank>0&&p>probabilities[i*E+top[rank-1]])rank--;
      top.splice(rank,0,j);if(top.length>K)top.pop();
    }
    let total=0;
    for(let k=0;k<K;k++){const j=top[k],p=probabilities[i*E+j];ids[i*K+k]=j;weights[i*K+k]=p;total=f(total+p);}
    if(normalize){
      if(!(total>0&&Number.isFinite(total)))fail("invalid selected routing weight sum");
      for(let k=0;k<K;k++)weights[i*K+k]=f(weights[i*K+k]/total);
    }
  }
  return {ids,weights,shape:[m,K]};
}
function expertParameters(h,d,p){
  if(!p||typeof p!=="object")fail("missing expert parameters");
  return {gate:createNativeTensorParameter([h,d],p.gate),up:createNativeTensorParameter([h,d],p.up),down:createNativeTensorParameter([d,h],p.down)};
}
function evalExpert(model,x,rows,p,{backend,shared=false}){
  const c=model.config,h=c.hiddenSize,d=shared?c.sharedIntermediateSize:c.intermediateSize,
    cache=state(model)[shared?"shared":"expert"];
  const g=graph(cache,rows,()=>decl("x",[rows,h])+decl("gate",[h,d])+decl("up",[h,d])+decl("down",[d,h])+
    (shared?decl("mix",[h,1]):"")+"let y=matmul(mul(silu(matmul(x,gate)),matmul(x,up)),down);"+
    (shared?"output result=mul(y,sigmoid(matmul(x,mix)));":"output result=y;"));
  const params=expertParameters(h,d,p);
  if(shared)params.mix=createNativeTensorParameter([h,1],p.mix);
  // Prepared arenas are shared by shape/backend, not by expert identity.
  // A temporary parameter binding is not cached and cannot retain evicted
  // expert weights. The native tensor layer owns scheduling and arithmetic.
  return prepareNativeTensorExecution(g,params,{backend}).run({x});
}
export function evaluateNativeTensorMoERouter(model,hidden,router,{backend="auto"}={}){
  const {x,m,h}=input(model,hidden),E=model.config.expertCount;
  const g=graph(state(model).router,m,()=>decl("x",[m,h])+decl("router",[h,E])+
    "output probabilities=softmax(matmul(x,router));");
  const p=createNativeTensorParameter([h,E],router);
  const r=prepareNativeTensorExecution(g,{router:p},{backend}).run({x});
  const probabilities=r.outputs.probabilities.data;
  return {...routeNativeTensorMoE(model,probabilities),probabilities,metrics:r.metrics};
}
export function runNativeTensorMoE(model,hidden,{router,loadExpert,loadShared}={},{
  backend="auto",groupTokens=true
}={}){
  const c=model.config,{x,m,h}=input(model,hidden),K=c.activeExperts;
  if(typeof loadExpert!=="function"||c.sharedIntermediateSize&&typeof loadShared!=="function"||typeof groupTokens!=="boolean")
    fail("invalid expert source");
  const routed=evaluateNativeTensorMoERouter(model,x,router,{backend}),{ids,weights}=routed;
  const jobs=new Map();
  for(let index=0;index<ids.length;index++){
    const expert=ids[index];
    if(!jobs.has(expert))jobs.set(expert,[]);
    jobs.get(expert).push(index);
  }
  // Preserve each token's rank order when reducing, independent of expert
  // scheduling. Batches retain only selected expert outputs, not a dense
  // [tokens, all experts, hidden] tensor.
  const locations=new Array(ids.length),nextRank=new Uint32Array(m),out=new Float32Array(m*h);
  let expertCalls=0,matmulCalls=0,materializedInputs=0,parameterCopyBytes=0,expertInputCopyBytes=0,expertOutputBytes=0,peakExpertWeightBytes=0,
    pendingBytes=0,peakPendingExpertOutputBytes=0;
  function submit(group,data){
    const block={data,remaining:group.length};
    pendingBytes+=data.byteLength;
    peakPendingExpertOutputBytes=Math.max(peakPendingExpertOutputBytes,pendingBytes);
    for(let j=0;j<group.length;j++)locations[group[j]]={block,offset:j*h};
    // Consume each newly available prefix of ranks, immediately releasing
    // completed output blocks. In single-token decode only one output row
    // remains live; grouped prefill retains only out-of-order dependencies.
    for(const slot of group){
      const i=Math.floor(slot/K),base=i*h;
      while(nextRank[i]<K){
        const index=i*K+nextRank[i],item=locations[index];
        if(!item)break;
        const {block,offset}=item,weight=weights[index];
        for(let j=0;j<h;j++)out[base+j]=f(out[base+j]+f(weight*block.data[offset+j]));
        locations[index]=undefined;
        if(--block.remaining===0)pendingBytes-=block.data.byteLength;
        nextRank[i]++;
      }
    }
  }
  const count=metrics=>{
    matmulCalls+=metrics.packedWeights?.matmulCalls??0;
    materializedInputs+=metrics.packedWeights?.materializedInputs??0;
    parameterCopyBytes+=metrics.residentParameters?.parameterCopyBytes??0;
  };
  count(routed.metrics);
  for(const [id,slots] of jobs){
    const p=expertParameters(h,c.intermediateSize,loadExpert(id));
    peakExpertWeightBytes=Math.max(peakExpertWeightBytes,[...new Set(Object.values(p))].reduce((n,v)=>n+v.storageBytes,0));
    const groups=groupTokens?[slots]:slots.map(slot=>[slot]);
    for(const group of groups){
      const rows=group.length;let selected;
      if(rows===1){const i=Math.floor(group[0]/K);selected=x.subarray(i*h,(i+1)*h);}
      else{
        selected=new Float32Array(rows*h);
        for(let j=0;j<rows;j++){const i=Math.floor(group[j]/K);selected.set(x.subarray(i*h,(i+1)*h),j*h);}
        expertInputCopyBytes+=selected.byteLength;
      }
      const result=evalExpert(model,selected,rows,p,{backend}),data=result.outputs.result.data;
      expertCalls++;count(result.metrics);expertOutputBytes+=data.byteLength;
      submit(group,data);
    }
  }
  if(pendingBytes!==0||nextRank.some(rank=>rank!==K))fail("incomplete expert reduction");
  if(c.sharedIntermediateSize){
    const result=evalExpert(model,x,m,loadShared(),{backend,shared:true});
    count(result.metrics);
    const data=result.outputs.result.data;
    for(let i=0;i<out.length;i++)out[i]=f(out[i]+data[i]);
  }
  return {schema:"gs-code/native-tensor-moe-result-v1",semanticHash:model.semanticHash,shape:[m,h],data:out,
    routing:{ids,weights,shape:routed.shape},metrics:{tokens:m,expertCount:c.expertCount,activeExperts:K,
      selectedExpertEvaluations:m*K,denseExpertEvaluations:m*c.expertCount,distinctExperts:jobs.size,expertCalls,
      skippedExpertEvaluations:m*(c.expertCount-K),sharedExpertCalls:c.sharedIntermediateSize?1:0,
      packedMatmulCalls:matmulCalls,materializedInputs,parameterCopyBytes,expertInputCopyBytes,expertOutputBytes,peakPendingExpertOutputBytes,peakExpertWeightBytes,
      scope:"Ordered f32; sparse demand and compact weights; logical buffer bytes, not process RSS"}};
}
export function serializeNativeTensorMoEResult(result){
  return {...result,data:Array.from(result.data,encodeTensorNumber),routing:{...result.routing,
    ids:[...result.routing.ids],weights:Array.from(result.routing.weights,encodeTensorNumber)}};
}
