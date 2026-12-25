import {compileNativeTensor,createNativeTensorParameter,prepareNativeTensorExecution} from "./native-tensor.mjs";
import {resolveNativeTensorWeight,decodeNativeTensorWeights} from "./native-tensor-packed.mjs";
import {equalNativeTensorBits} from "./native-language-model.mjs";
import {hashObject} from "./snapshot.mjs";
// Hashed per-layer embeddings (PLE): exact uint64 n-gram lookup, compact
// row demand, gated grouped projections and fixed-size dilated history.
const f=Math.fround,models=new WeakMap(),sessions=new WeakMap();
const fail=m=>{throw new Error("GS PLE: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
const checked=n=>{if(!Number.isSafeInteger(n*4)||n<0)fail("shape overflow");return n;};
const size=a=>a.reduce((x,y)=>x*y,1);
const decl=(name,shape)=>"input "+name+":f32("+shape.join(",")+");";
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const sigmoid=x=>f(1/f(1+f(Math.exp(-x))));
const silu=x=>f(x/f(1+f(Math.exp(-x))));
function uint64(x){
  if(!(typeof x==="bigint"||typeof x==="number"&&Number.isSafeInteger(x)||typeof x==="string"&&/^\d+$/.test(x)))fail("invalid uint64 multiplier");
  const n=BigInt(x);if(n<0n||n>0xffffffffffffffffn)fail("invalid uint64 multiplier");return n;
}
export function compileNativeTensorPLE({hiddenSize,streams,ngramSize,headsPerNgram,headWidth,convKernel,epsilon=1e-6,
  eosToken,vocabSize,tableRows,multipliers,headOffsets,headVocabSizes}={}){
  if(![hiddenSize,streams,ngramSize,headsPerNgram,headWidth,convKernel,vocabSize,tableRows].every(positive)||
    ngramSize<2||vocabSize>2**32||tableRows>2**32||!Number.isSafeInteger(eosToken)||eosToken<0||eosToken>=vocabSize||
    typeof epsilon!=="number"||!(f(epsilon)>0&&Number.isFinite(f(epsilon))))fail("invalid configuration");
  const heads=checked((ngramSize-1)*headsPerNgram),embeddingWidth=checked(heads*headWidth),width=checked(hiddenSize*streams),
    historyRows=checked((convKernel-1)*ngramSize);
  checked(embeddingWidth*width);checked(embeddingWidth*hiddenSize);checked(width*historyRows);checked(width*convKernel);
  if(!Array.isArray(multipliers)||multipliers.length!==ngramSize||!Array.isArray(headOffsets)||!Array.isArray(headVocabSizes)||
    headOffsets.length!==heads||headVocabSizes.length!==heads||
    headOffsets.some((x,i)=>!Number.isSafeInteger(x)||x<0||!positive(headVocabSizes[i])||x>tableRows-headVocabSizes[i]))fail("invalid hash geometry");
  const mult=multipliers.map(uint64),config=Object.freeze({hiddenSize,streams,ngramSize,headsPerNgram,headWidth,convKernel,epsilon:f(epsilon),
    eosToken,vocabSize,tableRows,heads,embeddingWidth,width,historyRows,multipliers:Object.freeze(mult.map(String)),
    headOffsets:Object.freeze([...headOffsets]),headVocabSizes:Object.freeze([...headVocabSizes])});
  const parameterShapes=Object.freeze(Object.fromEntries(Object.entries({key:[embeddingWidth,width],value:[embeddingWidth,hiddenSize],
    normKey:[width],normQuery:[width],normConv:[width],conv:[convKernel,width]}).map(([n,s])=>[n,Object.freeze(s)])));
  const schema="gs-code/native-tensor-ple-v1",numericPolicy="uint64-xor-ngram-ordered-f32-gated-dilated-v1";
  const model=Object.freeze({schema,config,parameterShapes,numericPolicy,semanticHash:hashObject({schema,config,numericPolicy}),
    stateBytes:historyRows*width*4+(ngramSize-1)*4});
  models.set(model,{mult,graphs:new Map(),convModels:new Map(),ones:createNativeTensorParameter([hiddenSize],new Float32Array(hiddenSize).fill(1))});
  return model;
}
function modelState(model){const s=models.get(model);if(!s)fail("expected compiled PLE");return s;}
function validTokens(tokens,c){
  if(!(Array.isArray(tokens)||tokens instanceof Uint32Array)||!tokens.length||
    !tokens.every(t=>Number.isSafeInteger(t)&&t>=0&&t<c.vocabSize))fail("invalid token IDs");
  return tokens;
}
export function hashNativeTensorPLE(model,tokens,prior=[]){
  const {mult}=modelState(model),c=model.config;
  validTokens(tokens,c);
  if(!(Array.isArray(prior)||prior instanceof Uint32Array)||prior.length>=c.ngramSize||
    !prior.every(t=>Number.isSafeInteger(t)&&t>=0&&t<c.vocabSize))fail("invalid token history");
  checked(tokens.length*c.heads);
  const ids=new Uint32Array(tokens.length*c.heads),tail=Array.from(prior);
  for(let i=0;i<tokens.length;i++){
    let mixed=BigInt.asUintN(64,BigInt(tokens[i])*mult[0]),cut=false;
    for(let j=1;j<c.ngramSize;j++){
      const token=cut||j>tail.length?c.eosToken:tail[tail.length-j];
      if(token===c.eosToken)cut=true;
      mixed^=BigInt.asUintN(64,BigInt(token)*mult[j]);
      const base=(j-1)*c.headsPerNgram;
      for(let g=0;g<c.headsPerNgram;g++){
        const h=base+g;ids[i*c.heads+h]=c.headOffsets[h]+Number(mixed%BigInt(c.headVocabSizes[h]));
      }
    }
    tail.push(tokens[i]);if(tail.length>=c.ngramSize)tail.shift();
  }
  return {ids,tail:Uint32Array.from(tail),shape:[tokens.length,c.heads]};
}
function graphs(model,m){
  const s=modelState(model),c=model.config,cache=s.graphs;
  if(cache.has(m)){const pair=cache.get(m);cache.delete(m);cache.set(m,pair);return pair;}
  const dims=[m,c.width],normal=decl("ones",[c.hiddenSize])+decl("eps",[]),
    pre=compileNativeTensor(decl("x",dims)+decl("emb",[m,c.embeddingWidth])+normal+
      decl("key",model.parameterShapes.key)+decl("value",model.parameterShapes.value)+decl("nk",[c.width])+decl("nq",[c.width])+
      "output keyNorm=mul(rmsnorm_heads(matmul(emb,key),ones,eps),nk);output queryNorm=mul(rmsnorm_heads(x,ones,eps),nq);output valueOut=matmul(emb,value);"),
    conv=compileNativeTensor(decl("gated",dims)+normal+decl("norm",[c.width])+"output convInput=mul(rmsnorm_heads(gated,ones,eps),norm);");
  const pair={pre,conv};cache.set(m,pair);if(cache.size>4)cache.delete(cache.keys().next().value);return pair;
}
function bind(model,bindings,embeddingIdentity){
  if(typeof embeddingIdentity!=="string"||!embeddingIdentity||
    !bindings||Object.keys(bindings).length!==Object.keys(model.parameterShapes).length||
    Object.keys(model.parameterShapes).some(n=>!Object.hasOwn(bindings,n)))fail("invalid parameter bindings");
  const p={},ids={};
  for(const [name,shape] of Object.entries(model.parameterShapes)){
    let v=bindings[name],packed=resolveNativeTensorWeight(v);
    if(packed&&shape.length===1){
      if(!same(packed.shape,[shape[0],1]))fail("invalid "+name+" shape");v=decodeNativeTensorWeights(packed);
    }
    p[name]=createNativeTensorParameter(shape,v);ids[name]=packed?.identity??p[name].identity;
  }
  return {p,identity:hashObject({model:model.semanticHash,embeddingIdentity,parameters:ids}),convIdentity:ids.conv};
}
function convModel(model,bindings,identity){
  const s=modelState(model),c=model.config,cache=s.convModels;
  if(cache.has(identity)){const found=cache.get(identity).deref();if(found)return found;cache.delete(identity);}
  let v=bindings.conv,packed=resolveNativeTensorWeight(v);
  if(packed)v=decodeNativeTensorWeights(packed);
  if(!(Array.isArray(v)||v instanceof Float32Array)||v.length!==size(model.parameterShapes.conv))fail("invalid convolution weights");
  const compiled=compileNativeTensorCausalConv({channels:c.width,taps:c.convKernel,dilation:c.ngramSize,weights:v});
  cache.set(identity,new WeakRef(compiled));if(cache.size>8)cache.delete(cache.keys().next().value);return compiled;
}
function makeSession(model,current,length=0){
  const s={model,current,length,revision:0},c=model.config;
  const check=expected=>{if(expected!==undefined&&expected!==s.revision)fail("stale revision");};
  const api=Object.freeze({
    describe:()=>({schema:model.schema,semanticHash:model.semanticHash,length:s.length,revision:s.revision,parameterIdentity:s.current.identity,
      stateBytes:model.stateBytes,tokenHistory:s.current.tail.length,convolutionHistoryRows:c.historyRows}),
    fork({expectedRevision}={}){check(expectedRevision);return makeSession(model,s.current,s.length);},
    restore(other,{expectedRevision}={}){
      check(expectedRevision);const saved=sessions.get(other);if(!saved||saved.model!==model)fail("incompatible checkpoint");
      if(s.current.identity!==null&&saved.current.identity!==null&&s.current.identity!==saved.current.identity)fail("checkpoint parameter mismatch");
      s.current=saved.current;s.length=saved.length;s.revision++;return api.describe();
    },
    exportState(){return {...api.describe(),tail:s.current.tail.slice(),history:s.current.conv?s.current.conv.exportState().history:new Float32Array(c.historyRows*c.width)};},
    step(residual,tokens,bindings,{loadRow,embeddingIdentity,backend="auto",expectedRevision}={}){
      check(expectedRevision);validTokens(tokens,c);const m=tokens.length;
      if(!(residual instanceof Float32Array||Array.isArray(residual))||residual.length!==m*c.width||
        typeof loadRow!=="function"||!Number.isSafeInteger(s.length+m))fail("invalid hidden rows");
      const x=residual instanceof Float32Array?residual:Float32Array.from(residual);
      if(!x.every(Number.isFinite))fail("nonfinite residual");
      const {p,identity,convIdentity}=bind(model,bindings,embeddingIdentity);
      if(s.current.identity!==null&&s.current.identity!==identity)fail("state belongs to different parameters");
      const hash=hashNativeTensorPLE(model,tokens,s.current.tail),emb=new Float32Array(m*c.embeddingWidth),loaded=new Map();
      for(let i=0;i<hash.ids.length;i++){
        const id=hash.ids[i];let row=loaded.get(id);
        if(!row){row=loadRow(id);if(!(row instanceof Float32Array)||row.length!==c.headWidth||!row.every(Number.isFinite))fail("invalid embedding row");loaded.set(id,row);}
        emb.set(row,i*c.headWidth);
      }
      const g=graphs(model,m),ones=modelState(model).ones,eps=[c.epsilon],
        pre=prepareNativeTensorExecution(g.pre,{ones,eps,key:p.key,value:p.value,nk:p.normKey,nq:p.normQuery},{backend}).run({x,emb}),
        k=pre.outputs.keyNorm.data,q=pre.outputs.queryNorm.data,v=pre.outputs.valueOut.data,gated=new Float32Array(x.length),gates=new Float32Array(m*c.streams),
        scale=f(1/f(Math.sqrt(c.hiddenSize)));
      for(let i=0;i<m;i++)for(let h=0;h<c.streams;h++){
        const start=i*c.width+h*c.hiddenSize;let dot=0;
        for(let j=0;j<c.hiddenSize;j++)dot=f(dot+f(k[start+j]*q[start+j]));
        const score=f(dot*scale),gate=sigmoid(f(Math.sign(score)*f(Math.sqrt(Math.max(f(Math.abs(score)),f(1e-6))))));
        gates[i*c.streams+h]=gate;
        for(let j=0;j<c.hiddenSize;j++)gated[start+j]=f(v[i*c.hiddenSize+j]*gate);
      }
      const norm=prepareNativeTensorExecution(g.conv,{ones,eps,norm:p.normConv},{backend}).run({gated}),
        staged=s.current.conv?s.current.conv.fork():createNativeTensorCausalConvSession(convModel(model,bindings,convIdentity)),
        conv=staged.step(norm.outputs.convInput.data),data=new Float32Array(x.length);
      for(let i=0;i<data.length;i++)data[i]=f(x[i]+f(gated[i]+silu(conv.data[i])));
      if(!data.every(Number.isFinite)||!gates.every(Number.isFinite))fail("nonfinite PLE output");
      s.current={conv:staged,tail:hash.tail,identity};s.length+=m;s.revision++;
      return {schema:"gs-code/native-tensor-ple-step-v1",semanticHash:model.semanticHash,shape:[m,c.width],length:s.length,revision:s.revision,data,
        rows:hash.ids,gates,metrics:{tokens:m,embeddingLookups:hash.ids.length,distinctEmbeddingRows:loaded.size,embeddingOutputBytes:emb.byteLength,
          tableRows:c.tableRows,stateBytes:model.stateBytes,convolution:conv.metrics,
          packedMatmulCalls:pre.metrics.packedWeights?.matmulCalls??0,materializedPackedInputs:pre.metrics.packedWeights?.materializedInputs??0,
          parameterCopyBytes:(pre.metrics.residentParameters?.parameterCopyBytes??0)+(norm.metrics.residentParameters?.parameterCopyBytes??0)}};
    }
  });sessions.set(api,s);return api;
}
export function createNativeTensorPLESession(model){modelState(model);return makeSession(model,{conv:null,tail:new Uint32Array(0),identity:null});}
export function equalNativeTensorPLEStates(a,b){
  const x=sessions.get(a),y=sessions.get(b);
  if(!x||!y)fail("unknown PLE session");
  if(x===y)return true;
  if(x.model!==y.model||x.length!==y.length||x.current.identity!==y.current.identity)return false;
  const p=x.current,q=y.current;
  return p===q||p.tail.length===q.tail.length&&equalNativeTensorBits(p.tail,q.tail)&&
    (p.conv===q.conv||Boolean(p.conv&&q.conv&&equalNativeTensorCausalConvStates(p.conv,q.conv)));
}
export function describeNativeTensorPLESessions(handles){
  if(!Array.isArray(handles))fail("expected sessions");
  const all=handles.map(h=>{const s=sessions.get(h);if(!s)fail("unknown session");return s;});
  const conv=describeNativeTensorCausalConvSessions(all.filter(s=>s.current.conv).map(s=>s.current.conv)),
    tails=new Set(all.map(s=>s.current.tail)),tokenHistoryBytes=[...tails].reduce((n,t)=>n+t.byteLength,0),
    logicalStateBytes=all.reduce((n,s)=>n+s.model.stateBytes,0),stateBytes=conv.stateBytes+tokenHistoryBytes;
  return {sessions:all.length,logicalStateBytes,stateBytes,sharedStateSavingsBytes:logicalStateBytes-stateBytes,convolution:conv,tokenHistoryBytes};
}

// --- merged from src/native-tensor-causal-conv.mjs (R10) ---
// Fixed-size immutable chronological rows. A fork shares history payloads;
// a step allocates only the newly surviving rows, not an old-state copy.
const _ccF=Math.fround,_ccModels=new WeakMap(),_ccSessions=new WeakMap();
const _ccFail=m=>{throw new Error("GS causal convolution: "+m);};
const _ccPos=n=>Number.isSafeInteger(n)&&n>0;
function finiteArray(x,n,name,{own=false}={}){
  if(!(Array.isArray(x)||x instanceof Float32Array)||x.length!==n)_ccFail("invalid "+name);
  const borrow=x instanceof Float32Array&&!own&&!(x.buffer instanceof SharedArrayBuffer);
  const out=borrow?x:Float32Array.from(x,v=>typeof v==="number"?v:NaN);
  if(!out.every(Number.isFinite))_ccFail("nonfinite "+name);return {out,copyBytes:borrow?0:out.byteLength};
}
export function compileNativeTensorCausalConv({channels,taps,dilation=1,weights}={}){
  if(![channels,taps,dilation].every(_ccPos))_ccFail("invalid dimensions");
  const historyRows=(taps-1)*dilation,weightCount=taps*channels,historyCount=historyRows*channels;
  if(!Number.isSafeInteger(weightCount*4)||!Number.isSafeInteger(historyCount*4))_ccFail("shape overflow");
  const w=finiteArray(weights,weightCount,"weights",{own:true}).out;
  const model=Object.freeze({schema:"gs-code/native-tensor-causal-conv-v1",channels,taps,dilation,historyRows,stateBytes:historyCount*4});
  _ccModels.set(model,{weights:w,zero:historyRows?new Array(historyRows).fill(new Float32Array(channels)):[]});return model;
}
function _ccMakeSession(model,current,length=0){
  const parameters=_ccModels.get(model);if(!parameters)_ccFail("expected compiled convolution");
  const s={model,current,length,revision:0};
  const check=expected=>{if(expected!==undefined&&expected!==s.revision)_ccFail("stale revision");};
  const api=Object.freeze({
    describe:()=>({length:s.length,revision:s.revision,stateBytes:model.stateBytes,historyRows:model.historyRows}),
    fork({expectedRevision}={}){check(expectedRevision);return _ccMakeSession(model,s.current,s.length);},
    restore(other,{expectedRevision}={}){
      check(expectedRevision);const saved=_ccSessions.get(other);if(!saved||saved.model!==model)_ccFail("incompatible checkpoint");
      s.current=saved.current;s.length=saved.length;s.revision++;return api.describe();
    },
    exportState(){
      const {channels,historyRows}=model,history=new Float32Array(historyRows*channels);
      for(let i=0;i<historyRows;i++)history.set(s.current[i],i*channels);
      return {...api.describe(),history};
    },
    step(input,{expectedRevision}={}){
      check(expectedRevision);
      const {channels,taps,dilation,historyRows}=model,m=input?.length/channels;
      if(!_ccPos(m)||!Number.isSafeInteger(s.length+m)||!Number.isSafeInteger(m*channels*4))_ccFail("invalid row count");
      const {out:x,copyBytes:inputCopyBytes}=finiteArray(input,m*channels,"input"),out=new Float32Array(x.length),w=parameters.weights,prior=s.current;
      for(let i=0;i<m;i++){
        const dest=out.subarray(i*channels,(i+1)*channels);
        for(let t=0;t<taps;t++){
          const at=i-(taps-1-t)*dilation,row=at<0?prior[historyRows+at]:x.subarray(at*channels,(at+1)*channels);
          // PLE starts with the first product, then adds subsequent taps.
          // This also preserves the first product's signed zero.
          for(let c=0;c<channels;c++){const product=_ccF(row[c]*w[t*channels+c]);dest[c]=t===0?product:_ccF(dest[c]+product);}
        }
      }
      if(!out.every(Number.isFinite))_ccFail("nonfinite output");
      const retained=Math.min(m,historyRows),history=retained?prior.slice(retained):prior;
      for(let i=m-retained;i<m;i++)history.push(x.slice(i*channels,(i+1)*channels));
      s.current=history;s.length+=m;s.revision++;
      return {data:out,shape:[m,channels],length:s.length,revision:s.revision,metrics:{stateBytes:model.stateBytes,
        oldHistoryCopyBytes:0,newHistoryBytes:retained*channels*4,inputCopyBytes,products:m*taps*channels,historyGrowthBytes:0}};
    }
  });_ccSessions.set(api,s);return api;
}
export function createNativeTensorCausalConvSession(model){
  const p=_ccModels.get(model);if(!p)_ccFail("expected compiled convolution");return _ccMakeSession(model,p.zero);
}
export function equalNativeTensorCausalConvStates(a,b){
  const x=_ccSessions.get(a),y=_ccSessions.get(b);
  if(!x||!y)_ccFail("unknown convolution session");
  if(x===y)return true;
  if(x.length!==y.length)return false;
  const m=x.model,n=y.model;
  if(m!==n&&(["channels","taps","dilation","historyRows"].some(k=>m[k]!==n[k])||
    !equalNativeTensorBits(_ccModels.get(m).weights,_ccModels.get(n).weights)))return false;
  return x.current===y.current||x.current.every((row,i)=>equalNativeTensorBits(row,y.current[i]));
}
export function describeNativeTensorCausalConvSessions(handles){
  if(!Array.isArray(handles))_ccFail("expected sessions");
  const states=new Set();let logicalBytes=0;
  for(const h of handles){const item=_ccSessions.get(h);if(!item)_ccFail("unknown session");for(const row of item.current)states.add(row);logicalBytes+=item.model.stateBytes;}
  const stateBytes=[...states].reduce((n,v)=>n+v.byteLength,0);
  return {sessions:handles.length,logicalStateBytes:logicalBytes,stateBytes,sharedStateSavingsBytes:logicalBytes-stateBytes};
}
