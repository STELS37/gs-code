// Ordered gated delta recurrence over key-major, value-contiguous state.
// Nonlinear coefficients are rounded by the common host numerical policy;
// native kernels only change physical placement of independent value lanes.
import {compileNativeTensor,createNativeTensorParameter,prepareNativeTensorExecution} from "./native-tensor.mjs";
import {createTensorBackend,isTensorLinearBackend} from "./native-tensor-backend.mjs";
import {decodeTensorNumber,encodeTensorNumber,joinNativeTensorRows,equalNativeTensorBits} from "./native-language-model.mjs";
import {resolveNativeTensorWeight,decodeNativeTensorWeights} from "./native-tensor-packed.mjs";
import {hashObject} from "./snapshot.mjs";
const schema="gs-code/native-tensor-recurrent-v1",models=new WeakMap(),sessions=new WeakMap(),f=Math.fround;
const fail=m=>{throw new Error("GS recurrent: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
const size=shape=>shape.reduce((n,v)=>n*v,1);
const decl=(name,shape)=>"input "+name+":f32("+shape.join(",")+");";
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const sigmoid=x=>f(1/f(1+f(Math.exp(-x))));
const silu=x=>f(x/f(1+f(Math.exp(-x))));
const softplus=x=>x>20?x:f(Math.log(f(1+f(Math.exp(x)))));
function configuration({hiddenSize,keyHeads,valueHeads,headWidth,convKernel=4,epsilon=1e-6,variant="gdn-contiguous-v1"}={}){
  if(![hiddenSize,keyHeads,valueHeads,headWidth,convKernel].every(positive)||valueHeads%keyHeads||!['gdn-contiguous-v1','ik-grouped-v1'].includes(variant)||
    !(typeof epsilon==="number"&&f(epsilon)>0&&Number.isFinite(f(epsilon))))fail("invalid recurrent dimensions");
  const keySize=keyHeads*headWidth,valueSize=valueHeads*headWidth,convWidth=2*keySize+valueSize,
    stateSize=valueHeads*headWidth*headWidth,historySize=(convKernel-1)*convWidth,projectionSize=convWidth+valueSize;
  if(![keySize,valueSize,convWidth,stateSize,historySize,projectionSize,hiddenSize*projectionSize,hiddenSize*2*valueHeads,convKernel*convWidth,
    hiddenSize*valueSize,stateSize+historySize].every(n=>Number.isSafeInteger(n*4)))fail("recurrent dimensions overflow");
  return Object.freeze({hiddenSize,keyHeads,valueHeads,headWidth,convKernel,variant,epsilon:f(epsilon),keySize,valueSize,convWidth,stateSize,historySize,projectionSize});
}
export function nativeTensorRecurrentParameterShapes(config){
  const c=configuration(config),h=c.hiddenSize;
  return Object.freeze(Object.fromEntries(Object.entries({qkvz:[h,c.projectionSize],betaAlpha:[h,2*c.valueHeads],
    conv:[c.convKernel,c.convWidth],dt:[c.valueHeads],a:[c.valueHeads],norm:[c.headWidth],out:[c.valueSize,h]}).map(([n,s])=>[n,Object.freeze(s)])));
}
export function compileNativeTensorRecurrent(config){
  const c=configuration(config),parameterShapes=nativeTensorRecurrentParameterShapes(c),
    numericPolicy=c.variant==="gdn-contiguous-v1"?"ordered-f32-contiguous-qkvz-modulo-head-gdn-sigmoid-v1":"ordered-f32-grouped-qkvz-l2-delta-clamped-sigmoid-v1",
    semanticHash=hashObject({schema,config:c,numericPolicy});
  const model=Object.freeze({schema,semanticHash,config:c,parameterShapes,numericPolicy,
    stateBytes:(c.stateSize+c.historySize)*4});
  models.set(model,{graphs:new Map(),zero:{matrix:new Float32Array(c.stateSize),history:new Float32Array(c.historySize)}});return model;
}
function modelState(model){const s=models.get(model);if(!s)fail("expected compiled recurrent graph");return s;}
function finiteArray(value,n,name){
  if(!(value instanceof Float32Array||Array.isArray(value))||value.length!==n)fail("invalid "+name+" length");
  const out=value instanceof Float32Array?value:Float32Array.from(value,decodeTensorNumber);
  if(!out.every(Number.isFinite))fail("nonfinite "+name);
  return out;
}
function graphPair(model,rows){
  const cache=modelState(model).graphs,c=model.config,h=c.hiddenSize;
  if(cache.has(rows)){const pair=cache.get(rows);cache.delete(rows);cache.set(rows,pair);return pair;}
  const pre=compileNativeTensor(decl("x",[rows,h])+decl("qkvz",[h,c.projectionSize])+decl("ba",[h,c.valueHeads*2])+
    "output mixed=matmul(x,qkvz);output betaAlpha=matmul(x,ba);");
  const post=compileNativeTensor(decl("y",[rows,c.valueSize])+decl("z",[rows,c.valueSize])+decl("norm",[c.headWidth])+decl("eps",[])+decl("out",[c.valueSize,h])+
    "output result=matmul(mul(rmsnorm_heads(y,norm,eps),sigmoid(z)),out);");
  const result={pre,post};cache.set(rows,result);if(cache.size>4)cache.delete(cache.keys().next().value);return result;
}
function parameters(model,bindings){
  const shapes=model.parameterShapes;
  if(!bindings||Object.keys(bindings).length!==Object.keys(shapes).length||Object.keys(shapes).some(n=>!Object.hasOwn(bindings,n)))fail("invalid recurrent parameter bindings");
  const p={},small={},ids={};
  for(const [name,shape] of Object.entries(shapes)){
    const v=bindings[name],packed=resolveNativeTensorWeight(v);
    if(["conv","dt","a"].includes(name)){
      if(packed){
        const physical=shape.length===1?[shape[0],1]:shape;
        if(!same(packed.shape,physical))fail("invalid "+name+" shape");
        small[name]=finiteArray(decodeNativeTensorWeights(packed),size(shape),name);
        ids[name]=packed.identity;
      }else{
        small[name]=finiteArray(v,size(shape),name);
        ids[name]=createNativeTensorParameter(shape,small[name]).identity;
      }
    }else if(packed&&shape.length===1){
      if(!same(packed.shape,[shape[0],1]))fail("invalid "+name+" shape");
      p[name]=createNativeTensorParameter(shape,decodeNativeTensorWeights(packed));ids[name]=packed.identity;
    }else{
      p[name]=createNativeTensorParameter(shape,v);ids[name]=p[name].identity;
    }
  }
  return {p,small,identity:hashObject({model:model.semanticHash,parameters:ids})};
}
// Reference form retains the scalar arithmetic order of the pinned
// Qwen4 delta implementation, including its second normalization and clamp.
// Coefficients are passed to the physical kernel; no reassociation or FMA.
export function orderedNativeDeltaHead(q,k,v,prior,next,out,coeff){
  const d=q.length,[beta,decay,qInv,kInv,scale,score]=coeff;
  const vk=new Float32Array(d),vq=new Float32Array(d);
  for(let col=0;col<d;col++)for(let row=0;row<d;row++){
    const s=prior[col*d+row];
    vk[row]=f(vk[row]+f(s*k[col]));vq[row]=f(vq[row]+f(s*q[col]));
  }
  for(let row=0;row<d;row++){
    vk[row]=f(f(v[row]*beta)-f(f(f(vk[row]*beta)*decay)*kInv));
    out[row]=f(f(f(f(vq[row]*decay)*qInv)*scale)+f(vk[row]*score));
  }
  for(let col=0;col<d;col++){
    const kc=f(k[col]*kInv);
    for(let row=0;row<d;row++)next[col*d+row]=Math.max(-1e6,Math.min(1e6,f(f(decay*prior[col*d+row])+f(vk[row]*kc))));
  }
}
// Canonical gated delta: decay, retrieve, correct, then read updated
// state. State is key-major so vector lanes are independent value elements.
export function orderedNativeGDNHead(q,k,v,prior,next,out,coeff){
  const d=q.length,beta=coeff[0],decay=coeff[1],scale=coeff[4],delta=new Float32Array(d);
  for(let col=0;col<d;col++)for(let row=0;row<d;row++){
    const i=col*d+row,s=f(prior[i]*decay);
    next[i]=s;delta[row]=f(delta[row]+f(s*k[col]));
  }
  for(let row=0;row<d;row++)delta[row]=f(f(v[row]-delta[row])*beta);
  out.fill(0);
  for(let col=0;col<d;col++)for(let row=0;row<d;row++){
    const i=col*d+row,s=f(next[i]+f(k[col]*delta[row]));next[i]=s;
    out[row]=f(out[row]+f(s*q[col]));
  }
  for(let row=0;row<d;row++)out[row]=f(out[row]*scale);
}
function gdnL2(row,eps){
  let sum=0;for(const x of row)sum=f(sum+f(x*x));
  const n=row.length,den=f(Math.sqrt(f(f(sum/n)+f(eps/n)))),scale=f(1/f(Math.sqrt(n)));
  for(let i=0;i<n;i++)row[i]=f(f(row[i]/den)*scale);
}
function l2(row,eps){
  let sum=0;
  // GGML's scalar L2 norm accumulates rounded products in a wider sum.
  for(const x of row)sum+=f(x*x);
  const inv=f(1/Math.max(f(Math.sqrt(f(sum))),eps));
  for(let i=0;i<row.length;i++)row[i]=f(row[i]*inv);
}
function secondNorm(row){
  let sum=0;for(const x of row)sum=f(sum+f(x*x));
  return f(1/f(Math.sqrt(f(sum+f(1e-12)))));
}
// The causal transition consumes only the projected rows of one sequence.
// Stateless input/output projections are scheduled separately across all
// independent sequences, preserving the same per-head reduction order.
function transition(model,m,mixed,ba,prior,small,result,z,backend){
  const c=model.config,d=c.headWidth,H=c.valueHeads,G=c.keyHeads,ratio=H/G;
  const history=prior.history.slice(),matrix=new Float32Array(c.stateSize),raw=new Float32Array(c.convWidth),
    activated=new Float32Array(c.convWidth),coeff=new Float32Array(6),
    hardware=createTensorBackend(isTensorLinearBackend(backend)?"js":backend);
  const scale=f(1/f(Math.sqrt(d))),hist=c.convKernel-1,groupWidth=2*d+2*ratio*d,canonical=c.variant==="gdn-contiguous-v1";
  let state=prior.matrix;
  for(let i=0;i<m;i++){
    // Official GGUF merges contiguous projections [Q|K|V|Z], not
    // per-key-group interleaving. Preserve the old IK layout only as an
    // explicit distinct semantic variant.
    if(canonical){
      const base=i*c.projectionSize;raw.set(mixed.subarray(base,base+c.convWidth));
      z.set(mixed.subarray(base+c.convWidth,base+c.projectionSize),i*c.valueSize);
    }else for(let g=0;g<G;g++){
      const base=i*c.projectionSize+g*groupWidth,vd=ratio*d;
      raw.set(mixed.subarray(base,base+d),g*d);
      raw.set(mixed.subarray(base+d,base+2*d),c.keySize+g*d);
      raw.set(mixed.subarray(base+2*d,base+2*d+vd),2*c.keySize+g*vd);
      z.set(mixed.subarray(base+2*d+vd,base+2*d+2*vd),i*c.valueSize+g*vd);
    }
    for(let ch=0;ch<c.convWidth;ch++){
      let sum=0;
      for(let tap=0;tap<hist;tap++)sum=f(sum+f(history[tap*c.convWidth+ch]*small.conv[tap*c.convWidth+ch]));
      activated[ch]=silu(f(sum+f(raw[ch]*small.conv[hist*c.convWidth+ch])));
    }
    if(hist){history.copyWithin(0,c.convWidth);history.set(raw,(hist-1)*c.convWidth);}
    // Q/K normalization and their score belong to the key group, not
    // each value head. Compute them once for all dependent head updates.
    for(let g=0;g<G;g++){
      const q=activated.subarray(g*d,(g+1)*d),k=activated.subarray(c.keySize+g*d,c.keySize+(g+1)*d);
      const normalize=canonical?gdnL2:l2;normalize(q,c.epsilon);normalize(k,c.epsilon);
      const qInv=canonical?1:secondNorm(q),kInv=canonical?1:secondNorm(k),b=i*2*H+g*2*ratio;
      let score=0;
      if(!canonical)for(let j=0;j<d;j++)score=f(score+f(f(k[j]*kInv)*f(f(q[j]*qInv)*scale)));
      coeff[2]=qInv;coeff[3]=kInv;coeff[4]=scale;coeff[5]=score;
      for(let r=0;r<ratio;r++){
        const head=canonical?g+r*G:g*ratio+r,v=activated.subarray(2*c.keySize+head*d,2*c.keySize+(head+1)*d),
          beta=sigmoid(ba[canonical?i*2*H+head:b+r]),
          alpha=f(ba[canonical?i*2*H+H+head:b+ratio+r]+small.dt[head]),
          gate=f((canonical?(alpha>20?alpha:f(Math.log1p(f(Math.exp(alpha))))):softplus(alpha))*small.a[head]),
          decay=f(Math.exp(canonical?gate:Math.min(gate,50)));
        coeff[0]=beta;coeff[1]=decay;
        const start=head*d*d,old=state.subarray(start,start+d*d),next=matrix.subarray(start,start+d*d),
          out=result.subarray(i*c.valueSize+head*d,i*c.valueSize+(head+1)*d);
        if(!hardware.deltaHead?.(q,k,v,old,next,out,coeff,canonical?1:0))
          (canonical?orderedNativeGDNHead:orderedNativeDeltaHead)(q,k,v,old,next,out,coeff);
      }
    }
    state=matrix;
  }
  if(!matrix.every(Number.isFinite)||!result.every(Number.isFinite)||!history.every(Number.isFinite))fail("nonfinite recurrent state");
  return {matrix,history,metrics:{tokens:m,stateBytes:model.stateBytes,
    stateMatrixBytes:matrix.byteLength,historyBytes:history.byteLength,stateMatrixCopyBytes:0,historyCopyBytes:history.byteLength,
    stateScalarProducts:m*H*d*d*2,rankOneUpdates:m*H*d*d,convolutionProducts:m*c.convWidth*c.convKernel,
    evaluatedHeadSteps:m*H,normalizedKeyGroups:m*G,reusedGroupCoefficients:m*(H-G),hardware:hardware.report()}};
}
export function stepNativeTensorRecurrentBatch(requests,bindings,{backend="auto"}={}){
  if(!Array.isArray(requests)||!requests.length)fail("invalid recurrent batch");
  const model=sessions.get(requests[0]?.session)?.model;
  modelState(model);
  const c=model.config,h=c.hiddenSize,H=c.valueHeads,seen=new Set();
  let rows=0;
  const entries=[];
  for(const request of requests){
    const session=request?.session,s=sessions.get(session),m=request?.hidden?.length/h;
    if(!s||s.model!==model||seen.has(session))fail("incompatible or duplicate recurrent session");
    if(request.expectedRevision!==undefined&&request.expectedRevision!==s.revision)fail("stale revision");
    const parent=request.parent??null,prior=s.current,revision=s.revision;
    if(parent!==null&&(!Number.isSafeInteger(parent)||parent<0||parent>=entries.length))fail("invalid recurrent parent");
    const ancestor=parent===null?null:entries[parent],root=ancestor?.root??{prior,length:s.length};
    if(root.length!==s.length||root.prior.matrix!==prior.matrix||root.prior.history!==prior.history||
      root.prior.parameterIdentity!==prior.parameterIdentity)fail("incompatible recurrent parent state");
    const length=ancestor?ancestor.length+ancestor.m:s.length;
    if(!positive(m)||!Number.isSafeInteger(length+m)||!Number.isSafeInteger((rows+m)*c.projectionSize*4))fail("invalid recurrent length");
    seen.add(session);
    const start=rows;rows+=m;
    const x=finiteArray(request.hidden,m*h,"hidden");
    entries.push({s,m,start,prior,revision,length,x,parent,root});
  }
  const {p,small,identity}=parameters(model,bindings);
  for(const e of entries)if(e.prior.parameterIdentity!==null&&e.prior.parameterIdentity!==identity)fail("state belongs to different parameters");
  const x=joinNativeTensorRows(entries.map(e=>e.x));
  const {pre,post}=graphPair(model,rows),
    projection=prepareNativeTensorExecution(pre,{qkvz:p.qkvz,ba:p.betaAlpha},{backend}).run({x}),
    mixed=projection.outputs.mixed.data,ba=projection.outputs.betaAlpha.data;
  if(!mixed.every(Number.isFinite)||!ba.every(Number.isFinite))fail("nonfinite recurrent projection");
  const y=new Float32Array(rows*c.valueSize),z=new Float32Array(y.length),transitions=[];
  // All projections remain one batch. Only causal transitions follow
  // the parent topology, using the already evaluated parent's state.
  for(const e of entries){
    const end=e.start+e.m,prior=e.parent===null?e.prior:transitions[e.parent];
    transitions.push(transition(model,e.m,mixed.subarray(e.start*c.projectionSize,end*c.projectionSize),ba.subarray(e.start*2*H,end*2*H),
      prior,small,y.subarray(e.start*c.valueSize,end*c.valueSize),z.subarray(e.start*c.valueSize,end*c.valueSize),backend));
  }
  const final=prepareNativeTensorExecution(post,{norm:p.norm,eps:[c.epsilon],out:p.out},{backend}).run({y,z}),
    data=final.outputs.result.data;
  if(!data.every(Number.isFinite))fail("nonfinite recurrent output");
  const common={requests:entries.length,tokens:rows,joinedInputBytes:x.buffer===entries[0].x.buffer?0:x.byteLength,
    parameterCopyBytes:(projection.metrics.residentParameters?.parameterCopyBytes??0)+(final.metrics.residentParameters?.parameterCopyBytes??0),
    materializedPackedInputs:(projection.metrics.packedWeights?.materializedInputs??0)+(final.metrics.packedWeights?.materializedInputs??0),
    projection:projection.metrics,outputProjection:final.metrics};
  const results=entries.map((e,i)=>({schema:"gs-code/native-tensor-recurrent-step-v1",semanticHash:model.semanticHash,
    shape:[e.m,h],data:data.subarray(e.start*h,(e.start+e.m)*h),length:e.length+e.m,revision:e.revision+1,
    metrics:{...transitions[i].metrics,...(entries.length===1?common:{sharedProjections:true})}}));
  // Construct all results before publishing any checkpoint.
  for(const e of entries)if(e.s.revision!==e.revision)fail("stale revision");
  for(let i=0;i<entries.length;i++){
    const e=entries[i],next=transitions[i];
    e.s.current={matrix:next.matrix,history:next.history,parameterIdentity:identity};e.s.length=e.length+e.m;e.s.revision++;
  }
  return {data,results,metrics:common};
}
function makeSession(model,current,length=0){
  const s={model,current,length,revision:0};
  const check=expected=>{if(expected!==undefined&&expected!==s.revision)fail("stale revision");};
  const api=Object.freeze({
    describe:()=>({schema,semanticHash:model.semanticHash,parameterIdentity:s.current.parameterIdentity,length:s.length,revision:s.revision,
      stateBytes:model.stateBytes,historyBytes:s.current.history.byteLength,matrixBytes:s.current.matrix.byteLength}),
    fork({expectedRevision}={}){check(expectedRevision);return makeSession(model,s.current,s.length);},
    reset({expectedRevision}={}){check(expectedRevision);s.current={...modelState(model).zero,parameterIdentity:null};s.length=0;s.revision++;return api.describe();},
    restore(checkpoint,{expectedRevision}={}){
      check(expectedRevision);const saved=sessions.get(checkpoint);
      if(!saved||saved.model!==model)fail("incompatible recurrent checkpoint");
      if(s.current.parameterIdentity!==null&&saved.current.parameterIdentity!==null&&s.current.parameterIdentity!==saved.current.parameterIdentity)fail("checkpoint parameter mismatch");
      s.current=saved.current;s.length=saved.length;s.revision++;return api.describe();
    },
    exportState(){return {matrix:s.current.matrix.slice(),history:s.current.history.slice(),...api.describe()};},
    step(hidden,bindings,{expectedRevision,backend="auto"}={}){
      return stepNativeTensorRecurrentBatch([{session:api,hidden,expectedRevision}],bindings,{backend}).results[0];
    }
  });
  sessions.set(api,s);return api;
}
export function createNativeTensorRecurrentSession(model){
  const zero=modelState(model).zero;
  return makeSession(model,{...zero,parameterIdentity:null});
}
export function equalNativeTensorRecurrentStates(a,b){
  const x=sessions.get(a),y=sessions.get(b);
  if(!x||!y)fail("unknown recurrent session");
  return x===y||x.model===y.model&&x.length===y.length&&x.current.parameterIdentity===y.current.parameterIdentity&&
    equalNativeTensorBits(x.current.matrix,y.current.matrix)&&equalNativeTensorBits(x.current.history,y.current.history);
}
export function describeNativeTensorRecurrentSessions(handles){
  const buffers=new Set();let logicalStateBytes=0;
  for(const h of handles){
    const s=sessions.get(h);if(!s)fail("unknown recurrent session");
    logicalStateBytes+=s.model.stateBytes;buffers.add(s.current.matrix);buffers.add(s.current.history);
  }
  const stateBytes=[...buffers].reduce((sum,b)=>sum+b.byteLength,0);
  return {sessions:handles.length,logicalStateBytes,stateBytes,sharedStateSavingsBytes:logicalStateBytes-stateBytes};
}
export function serializeNativeTensorRecurrentStep(result){return {...result,data:Array.from(result.data,encodeTensorNumber)};}
