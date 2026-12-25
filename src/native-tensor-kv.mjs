// Resident, branchable KV cache for the canonical ordered-f32 attention
// semantics. Pages retain immutable visible prefixes. Appending past a
// shared prefix is safe; overwriting a previously populated slot forks only
// the visible tail. No query copies the complete key/value history.
import {createTensorBackend,tensorBackendCapabilities,isTensorLinearBackend} from "./native-tensor-backend.mjs";
import {decodeTensorNumber,encodeTensorNumber,softmaxTensorRow,orderedTensorScores,accumulateTensorWeightedRows,equalNativeTensorBits} from "./native-language-model.mjs";

const owned=new WeakMap(),f=Math.fround;
const schema="gs-code/native-kv-cache-v1",fail=m=>{throw new Error("GS KV: "+m);};
const positive=x=>Number.isSafeInteger(x)&&x>0;
function configuration({kvHeads,keyWidth,valueWidth=keyWidth,pageTokens=64,scope=""}={}){
  if(![kvHeads,keyWidth,valueWidth,pageTokens].every(positive)||typeof scope!=="string"||
    !Number.isSafeInteger(kvHeads*pageTokens*(keyWidth+valueWidth)*4))fail("invalid cache dimensions");
  return Object.freeze({kvHeads,keyWidth,valueWidth,pageTokens,scope});
}
const bytesPerToken=c=>4*c.kvHeads*(c.keyWidth+c.valueWidth);
const pageBytes=c=>bytesPerToken(c)*c.pageTokens;
function verifyArray(value,length,name){
  if(!(value instanceof Float32Array||Array.isArray(value))||value.length!==length)fail(name+" length mismatch");
  if(!(value instanceof Float32Array))for(let i=0;i<length;i++)decodeTensorNumber(value[i]);
}
function getState(cache){const s=owned.get(cache);if(!s)fail("expected a live cache handle");return s;}
function checkRevision(s,revision){
  if(revision!==undefined&&revision!==s.revision)fail("stale revision");
}
function snapshot(s){
  return {schema,...s.config,revision:s.revision,length:s.length,pages:s.pages.length,
    logicalBytes:s.length*bytesPerToken(s.config),reservedBytes:s.pages.length*pageBytes(s.config),
    appendedBytes:s.appendedBytes,copiedPrefixBytes:s.copiedPrefixBytes,allocatedPageBytes:s.allocatedPageBytes};
}
function newPage(c){
  return {used:0,keys:new Float32Array(c.kvHeads*c.pageTokens*c.keyWidth),
    values:new Float32Array(c.kvHeads*c.pageTokens*c.valueWidth)};
}
function copyPrefix(c,old,length){
  const page=newPage(c);
  for(let h=0;h<c.kvHeads;h++){
    const ks=h*c.pageTokens*c.keyWidth,vs=h*c.pageTokens*c.valueWidth;
    page.keys.set(old.keys.subarray(ks,ks+length*c.keyWidth),ks);
    page.values.set(old.values.subarray(vs,vs+length*c.valueWidth),vs);
  }
  page.used=length;return page;
}
function append(s,keys,values,{expectedRevision}={}){
  checkRevision(s,expectedRevision);
  const c=s.config,kw=c.kvHeads*c.keyWidth,vw=c.kvHeads*c.valueWidth,n=keys?.length/kw;
  if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger((s.length+n)*bytesPerToken(c)))fail("invalid append token count");
  verifyArray(keys,n*kw,"keys");verifyArray(values,n*vw,"values");
  if(!n)return snapshot(s);
  // Stage metadata separately. All externally supplied elements have been
  // validated before writing. Any physical extension of a shared page is
  // strictly outside the previously published logical prefix.
  const updates=[];
  let pos=s.length,consumed=0,copied=0,allocated=0;
  while(consumed<n){
    const index=Math.floor(pos/c.pageTokens),slot=pos%c.pageTokens;
    let page=s.pages[index];
    if(!page){
      page=newPage(c);updates.push([index,page]);allocated+=pageBytes(c);
    }else if(page.used!==slot){
      if(page.used<slot)fail("inconsistent page prefix");
      page=copyPrefix(c,page,slot);updates.push([index,page]);allocated+=pageBytes(c);copied+=slot*bytesPerToken(c);
    }
    const take=Math.min(c.pageTokens-slot,n-consumed);
    for(let t=0;t<take;t++)for(let h=0;h<c.kvHeads;h++){
      const ki=(consumed+t)*kw+h*c.keyWidth,vi=(consumed+t)*vw+h*c.valueWidth;
      const kd=(h*c.pageTokens+slot+t)*c.keyWidth,vd=(h*c.pageTokens+slot+t)*c.valueWidth;
      for(let j=0;j<c.keyWidth;j++)page.keys[kd+j]=decodeTensorNumber(keys[ki+j]);
      for(let j=0;j<c.valueWidth;j++)page.values[vd+j]=decodeTensorNumber(values[vi+j]);
    }
    page.used=slot+take;pos+=take;consumed+=take;
  }
  for(const [index,page] of updates)s.pages[index]=page;
  s.length=pos;s.revision++;
  s.appendedBytes+=n*bytesPerToken(c);s.copiedPrefixBytes+=copied;s.allocatedPageBytes+=allocated;
  return snapshot(s);
}
function makeCache(config,pages=[],length=0){
  const s={config,pages,length,revision:0,appendedBytes:0,copiedPrefixBytes:0,allocatedPageBytes:0};
  const api=Object.freeze({
    describe:()=>snapshot(s),
    append:(keys,values,options)=>append(s,keys,values,options),
    fork({expectedRevision}={}){checkRevision(s,expectedRevision);return makeCache(config,s.pages.slice(),s.length);},
    truncate(length,{expectedRevision}={}){
      checkRevision(s,expectedRevision);
      if(!Number.isSafeInteger(length)||length<0||length>s.length)fail("invalid truncation length");
      if(length===s.length)return snapshot(s);
      s.pages=s.pages.slice(0,Math.ceil(length/config.pageTokens));s.length=length;s.revision++;
      return snapshot(s);
    },
    attend:(queries,options)=>attend(s,queries,options),
    exportState(){
      const c=s.config,keys=new Float32Array(s.length*c.kvHeads*c.keyWidth),values=new Float32Array(s.length*c.kvHeads*c.valueWidth);
      for(let t=0;t<s.length;t++)for(let h=0;h<c.kvHeads;h++){
        const page=s.pages[Math.floor(t/c.pageTokens)],slot=t%c.pageTokens,
          k=(h*c.pageTokens+slot)*c.keyWidth,v=(h*c.pageTokens+slot)*c.valueWidth;
        keys.set(page.keys.subarray(k,k+c.keyWidth),(t*c.kvHeads+h)*c.keyWidth);
        values.set(page.values.subarray(v,v+c.valueWidth),(t*c.kvHeads+h)*c.valueWidth);
      }
      return {...snapshot(s),keys,values};
    },
    step(keys,values,queries,{expectedRevision,...options}={}){
      checkRevision(s,expectedRevision);
      // Publish the new length and result together. Failed queries cannot
      // advance the logical cache or invalidate a previously shared prefix.
      const staged={...s,pages:s.pages.slice()};
      append(staged,keys,values);
      const result=attend(staged,queries,options);
      Object.assign(s,staged);
      return {cache:snapshot(s),attention:result};
    }
  });
  owned.set(api,s);return api;
}
export function createNativeTensorKVCache(config){return makeCache(configuration(config));}

// Ignore unused tail capacity and counters. Compare only the immutable
// visible prefix, preserving every f32 bit and the logical geometry.
export function equalNativeTensorKVStates(a,b){
  const x=getState(a),y=getState(b),c=x.config;
  if(x===y)return true;
  if(x.length!==y.length||Object.keys(c).some(k=>c[k]!==y.config[k]))return false;
  for(let p=0,start=0;start<x.length;p++,start+=c.pageTokens){
    const u=x.pages[p],v=y.pages[p];
    if(u===v)continue;
    const rows=Math.min(c.pageTokens,x.length-start);
    for(let h=0;h<c.kvHeads;h++){
      const ks=h*c.pageTokens*c.keyWidth,vs=h*c.pageTokens*c.valueWidth;
      if(!equalNativeTensorBits(u.keys,v.keys,ks,ks,rows*c.keyWidth)||
        !equalNativeTensorBits(u.values,v.values,vs,vs,rows*c.valueWidth))return false;
    }
  }
  return true;
}
// Count physical page objects once across forks, not once per logical handle.
export function describeNativeTensorKVCaches(caches){
  if(!Array.isArray(caches))fail("expected cache handles");
  const pages=new Set();let logicalBytes=0,reservedBytes=0,unsharedReservedBytes=0;
  for(const cache of caches){
    const s=getState(cache),b=pageBytes(s.config);logicalBytes+=s.length*bytesPerToken(s.config);
    unsharedReservedBytes+=s.pages.length*b;
    for(const page of s.pages)if(!pages.has(page)){pages.add(page);reservedBytes+=b;}
  }
  return {caches:caches.length,uniquePages:pages.size,logicalBytes,reservedBytes,unsharedReservedBytes,
    sharedSavingsBytes:unsharedReservedBytes-reservedBytes};
}
// A range is [first inclusive, end exclusive]. Selection describes the
// actual mathematical domain, not a dense mask with zero-valued products.
// Split only at page boundaries, keeping the same chronological reduction.
function selectedRanges(ranges,active,pageTokens){
  if(!Array.isArray(ranges)||!ranges.length)fail("invalid selected ranges");
  let previous=0,count=0;const runs=[];
  for(const range of ranges){
    if(!Array.isArray(range)||range.length!==2||!range.every(Number.isSafeInteger)||
      range[0]<previous||range[1]<=range[0]||range[1]>active)fail("invalid or noncausal selected range");
    previous=range[1];
    for(let pos=range[0];pos<range[1];){
      const page=Math.floor(pos/pageTokens),slot=pos%pageTokens,take=Math.min(range[1]-pos,pageTokens-slot);
      runs.push({page,slot,take,offset:count});count+=take;pos+=take;
    }
  }
  return {runs,count};
}
function attend(s,queries,{queryHeads=s.config.kvHeads,causal=true,offset,scale,backend="auto",expectedRevision,maskMode="dense",selection}={}){
  checkRevision(s,expectedRevision);
  const c=s.config,d=c.keyWidth,dv=c.valueWidth,n=s.length;
  if(!n)fail("empty cache");
  if(!positive(queryHeads)||queryHeads%c.kvHeads!==0||typeof causal!=="boolean")fail("incompatible query heads");
  if(!["dense","prefix"].includes(maskMode))fail("invalid attention mask mode");
  const queryStride=queryHeads*d,m=queries?.length/queryStride;
  if(!positive(m)||!Number.isSafeInteger(m*queryHeads*dv*4))fail("invalid query length");
  verifyArray(queries,m*queryStride,"queries");
  offset??=n-m;
  if(!Number.isSafeInteger(offset))fail("invalid causal offset");
  scale=scale===undefined?f(1/Math.sqrt(d)):f(decodeTensorNumber(scale));
  // A resident page is already in host memory. WASM's separate linear
  // memory would require copying the entire cache; retain the host path.
  if(isTensorLinearBackend(backend))fail("resident WASM page placement is not implemented");
  const hardware=createTensorBackend(backend);
  const q=queries instanceof Float32Array?queries:Float32Array.from(queries,decodeTensorNumber);
  if(selection!==undefined&&(!Array.isArray(selection)||selection.length!==m||maskMode!=="prefix"))fail("selection requires one range list per query and prefix semantics");
  const activeFor=i=>causal?Math.max(0,Math.min(n,i+offset+1)):n;
  const selected=selection?.map((ranges,i)=>selectedRanges(ranges,activeFor(i),c.pageTokens));
  const row=new Float32Array(selected?selected.reduce((max,r)=>Math.max(max,r.count),0):n),out=new Float32Array(m*queryHeads*dv),group=queryHeads/c.kvHeads;
  let scoreProducts=0,valueProducts=0,scorePageCalls=0,selectedTokens=0;
  for(let i=0;i<m;i++){
    const active=activeFor(i);
    // Prefix semantics evaluates the actual causal domain, not a dense
    // matrix with zero weights multiplied by future non-finite values.
    // Keep the original dense-mask contract as the default for graph parity.
    const visible=selected?selected[i].count:maskMode==="prefix"?active:n;
    selectedTokens+=selected?visible:active;
    for(let h=0;h<queryHeads;h++){
      const kh=Math.floor(h/group),query=q.subarray((i*queryHeads+h)*d,(i*queryHeads+h+1)*d);
      const dest=out.subarray((i*queryHeads+h)*dv,(i*queryHeads+h+1)*dv);
      if(!visible){dest.fill(NaN);continue;}
      if(selected){
        const {runs}=selected[i];
        for(const run of runs){
          const {page,slot,take,offset:at}=run,base=(kh*c.pageTokens+slot)*d,key=s.pages[page].keys.subarray(base,base+take*d),scores=row.subarray(at,at+take);
          if(!hardware.scores(query,key,scores,d,take,take,scale))orderedTensorScores(query,key,scores,d,take,take,scale);
          scorePageCalls++;scoreProducts+=take*d;
        }
        softmaxTensorRow(row,0,row,0,visible);
        for(const {page,slot,take,offset:at} of runs){
          const base=(kh*c.pageTokens+slot)*dv,weights=row.subarray(at,at+take),values=s.pages[page].values.subarray(base,base+take*dv);
          if(!hardware.accumulateMatmul(weights,values,dest,1,take,dv))accumulateTensorWeightedRows(weights,values,dest);
          valueProducts+=take*dv;
        }
        continue;
      }
      for(let p=0,start=0;start<visible;p++,start+=c.pageTokens){
        const rows=Math.min(c.pageTokens,visible-start),page=s.pages[p],base=kh*c.pageTokens*d;
        const key=page.keys.subarray(base,base+rows*d),scores=row.subarray(start,start+rows);
        const count=Math.max(0,Math.min(rows,active-start));
        if(!count)scores.fill(-Infinity);
        else{
          if(!hardware.scores(query,key,scores,d,rows,count,scale))orderedTensorScores(query,key,scores,d,rows,count,scale);
          scorePageCalls++;scoreProducts+=count*d;
        }
      }
      softmaxTensorRow(row,0,row,0,visible);
      for(let p=0,start=0;start<visible;p++,start+=c.pageTokens){
        const rows=Math.min(c.pageTokens,visible-start),page=s.pages[p],base=kh*c.pageTokens*dv;
        const weights=row.subarray(start,start+rows),values=page.values.subarray(base,base+rows*dv);
        if(!hardware.accumulateMatmul(weights,values,dest,1,rows,dv))accumulateTensorWeightedRows(weights,values,dest);
        valueProducts+=rows*dv;
      }
    }
  }
  return {schema:"gs-code/native-kv-attention-v1",revision:s.revision,shape:[m,queryHeads,dv],data:out,
    metrics:{cacheLength:n,queryTokens:m,queryHeads,kvHeads:c.kvHeads,maskMode,scoreProducts,valueProducts,scorePageCalls,
      scratchBytes:row.byteLength,outputBytes:out.byteLength,queryCopyBytes:q===queries?0:q.byteLength,
      denseContextMaterializedBytes:0,...(selected?{selectedTokens,selectedRanges:selection.reduce((n,r)=>n+r.length,0)}:{}),hardware:hardware.report()}};
}
export function serializeNativeTensorKVResult(result){return {...result,data:Array.from(result.data,encodeTensorNumber)};}
export function nativeTensorKVCapabilities(){
  return {schema,layout:"head-major fixed-capacity pages; token-major external bindings",
    semantics:"ordered f32 causal or unmasked attention with grouped-query head mapping",maskModes:["dense","prefix"],backends:["auto",...tensorBackendCapabilities().supported.filter(x=>!isTensorLinearBackend(x))],
    prefixSharing:"copy-on-write visible tails; shared immutable prefixes within a process"};
}
