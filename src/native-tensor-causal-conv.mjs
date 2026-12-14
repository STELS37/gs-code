// Fixed-size immutable chronological rows. A fork shares history payloads;
// a step allocates only the newly surviving rows, not an old-state copy.
import {equalNativeTensorBits} from "./native-tensor-numeric.mjs";
const f=Math.fround,models=new WeakMap(),sessions=new WeakMap();
const fail=m=>{throw new Error("GS causal convolution: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
function finiteArray(x,n,name,{own=false}={}){
  if(!(Array.isArray(x)||x instanceof Float32Array)||x.length!==n)fail("invalid "+name);
  const borrow=x instanceof Float32Array&&!own&&!(x.buffer instanceof SharedArrayBuffer);
  const out=borrow?x:Float32Array.from(x,v=>typeof v==="number"?v:NaN);
  if(!out.every(Number.isFinite))fail("nonfinite "+name);return {out,copyBytes:borrow?0:out.byteLength};
}
export function compileNativeTensorCausalConv({channels,taps,dilation=1,weights}={}){
  if(![channels,taps,dilation].every(positive))fail("invalid dimensions");
  const historyRows=(taps-1)*dilation,weightCount=taps*channels,historyCount=historyRows*channels;
  if(!Number.isSafeInteger(weightCount*4)||!Number.isSafeInteger(historyCount*4))fail("shape overflow");
  const w=finiteArray(weights,weightCount,"weights",{own:true}).out;
  const model=Object.freeze({schema:"gs-code/native-tensor-causal-conv-v1",channels,taps,dilation,historyRows,stateBytes:historyCount*4});
  models.set(model,{weights:w,zero:historyRows?new Array(historyRows).fill(new Float32Array(channels)):[]});return model;
}
function makeSession(model,current,length=0){
  const parameters=models.get(model);if(!parameters)fail("expected compiled convolution");
  const s={model,current,length,revision:0};
  const check=expected=>{if(expected!==undefined&&expected!==s.revision)fail("stale revision");};
  const api=Object.freeze({
    describe:()=>({length:s.length,revision:s.revision,stateBytes:model.stateBytes,historyRows:model.historyRows}),
    fork({expectedRevision}={}){check(expectedRevision);return makeSession(model,s.current,s.length);},
    restore(other,{expectedRevision}={}){
      check(expectedRevision);const saved=sessions.get(other);if(!saved||saved.model!==model)fail("incompatible checkpoint");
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
      if(!positive(m)||!Number.isSafeInteger(s.length+m)||!Number.isSafeInteger(m*channels*4))fail("invalid row count");
      const {out:x,copyBytes:inputCopyBytes}=finiteArray(input,m*channels,"input"),out=new Float32Array(x.length),w=parameters.weights,prior=s.current;
      for(let i=0;i<m;i++){
        const dest=out.subarray(i*channels,(i+1)*channels);
        for(let t=0;t<taps;t++){
          const at=i-(taps-1-t)*dilation,row=at<0?prior[historyRows+at]:x.subarray(at*channels,(at+1)*channels);
          // PLE starts with the first product, then adds subsequent taps.
          // This also preserves the first product's signed zero.
          for(let c=0;c<channels;c++){const product=f(row[c]*w[t*channels+c]);dest[c]=t===0?product:f(dest[c]+product);}
        }
      }
      if(!out.every(Number.isFinite))fail("nonfinite output");
      const retained=Math.min(m,historyRows),history=retained?prior.slice(retained):prior;
      for(let i=m-retained;i<m;i++)history.push(x.slice(i*channels,(i+1)*channels));
      s.current=history;s.length+=m;s.revision++;
      return {data:out,shape:[m,channels],length:s.length,revision:s.revision,metrics:{stateBytes:model.stateBytes,
        oldHistoryCopyBytes:0,newHistoryBytes:retained*channels*4,inputCopyBytes,products:m*taps*channels,historyGrowthBytes:0}};
    }
  });sessions.set(api,s);return api;
}
export function createNativeTensorCausalConvSession(model){
  const p=models.get(model);if(!p)fail("expected compiled convolution");return makeSession(model,p.zero);
}
export function equalNativeTensorCausalConvStates(a,b){
  const x=sessions.get(a),y=sessions.get(b);
  if(!x||!y)fail("unknown convolution session");
  if(x===y)return true;
  if(x.length!==y.length)return false;
  const m=x.model,n=y.model;
  if(m!==n&&(["channels","taps","dilation","historyRows"].some(k=>m[k]!==n[k])||
    !equalNativeTensorBits(models.get(m).weights,models.get(n).weights)))return false;
  return x.current===y.current||x.current.every((row,i)=>equalNativeTensorBits(row,y.current[i]));
}
export function describeNativeTensorCausalConvSessions(handles){
  if(!Array.isArray(handles))fail("expected sessions");
  const states=new Set();let logicalBytes=0;
  for(const h of handles){const item=sessions.get(h);if(!item)fail("unknown session");for(const row of item.current)states.add(row);logicalBytes+=item.model.stateBytes;}
  const stateBytes=[...states].reduce((n,v)=>n+v.byteLength,0);
  return {sessions:handles.length,logicalStateBytes:logicalBytes,stateBytes,sharedStateSavingsBytes:logicalBytes-stateBytes};
}
