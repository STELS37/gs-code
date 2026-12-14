// Causal block selection and gated GQA over the shared paged KV executor.
// The index stores one immutable pooled key per completed block, plus an
// ordered sum for the incomplete tail. Raw full-block index keys can die.
import {compileNativeTensor,createNativeTensorParameter,prepareNativeTensorExecution} from "./native-tensor.mjs";
import {resolveNativeTensorWeight,decodeNativeTensorWeights} from "./native-tensor-packed.mjs";
import {createNativeTensorKVCache,describeNativeTensorKVCaches,equalNativeTensorKVStates} from "./native-tensor-kv.mjs";
import {createTensorBackend,isTensorLinearBackend} from "./native-tensor-backend.mjs";
import {orderedTensorScores,decodeTensorNumber,joinNativeTensorRows,equalNativeTensorBits} from "./native-tensor-numeric.mjs";
import {hashObject} from "./snapshot.mjs";
const f=Math.fround,models=new WeakMap(),sessions=new WeakMap();
const fail=m=>{throw new Error("GS QSA: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const size=a=>a.reduce((n,v)=>n*v,1);
const checked=n=>{if(!Number.isSafeInteger(n*4)||n<0)fail("shape overflow");return n;};
const decl=(n,s)=>"input "+n+":f32("+s.join(",")+");";
const keyGroup=(x,shape)=>createNativeTensorParameter(shape,x);
function finiteArray(x,n,name){
  if(!(x instanceof Float32Array||Array.isArray(x))||x.length!==n)fail("invalid "+name+" length");
  const a=x instanceof Float32Array?x:Float32Array.from(x,decodeTensorNumber);
  if(!a.every(Number.isFinite))fail("nonfinite "+name);
  return a;
}
function normal(row,weight,eps){
  let sum=0;
  for(const v of row)sum=f(sum+f(v*v));
  const den=f(Math.sqrt(f(f(sum/row.length)+eps)));
  for(let j=0;j<row.length;j++)row[j]=f(f(row[j]/den)*weight[j]);
}
function tables(c,position){
  const half=c.rotaryWidth/2,cos=new Float32Array(half),sin=new Float32Array(half);
  // Ordinary text positions use the same coordinate in every MRoPE section.
  // Frequency progression is defined by the rotated width, not head width.
  const factor=f(c.ropeTheta**(-2/c.rotaryWidth));
  let angle=f(position);
  for(let j=0;j<half;j++){cos[j]=f(Math.cos(angle));sin[j]=f(Math.sin(angle));angle=f(angle*factor);}
  return {cos,sin};
}
function rotate(row,{cos,sin}){
  const half=cos.length;
  for(let j=0;j<half;j++){
    const a=row[j],b=row[j+half];
    row[j]=f(f(a*cos[j])-f(b*sin[j]));row[j+half]=f(f(b*cos[j])+f(a*sin[j]));
  }
}
function configuration({hiddenSize,queryHeads,kvHeads,headWidth,valueWidth=headWidth,indexHeads,indexWidth,compressionRatio,
  topK,rotaryWidth,ropeTheta=10000,epsilon=1e-6,pageTokens=64,scale}={}){
  if(![hiddenSize,queryHeads,kvHeads,headWidth,valueWidth,indexHeads,indexWidth,compressionRatio,topK,rotaryWidth,pageTokens].every(positive)||
    queryHeads%kvHeads||headWidth!==valueWidth||compressionRatio<2||topK%compressionRatio||rotaryWidth%2||rotaryWidth>Math.min(headWidth,indexWidth)||
    !(Number.isFinite(ropeTheta)&&ropeTheta>0)||!(f(epsilon)>0&&Number.isFinite(f(epsilon))))fail("invalid geometry");
  const budget=checked(topK+compressionRatio-1),qWidth=checked(queryHeads*headWidth),kWidth=checked(kvHeads*headWidth),
    vWidth=checked(kvHeads*valueWidth),iqWidth=checked(indexHeads*indexWidth);
  for(const n of [hiddenSize*2*qWidth,hiddenSize*kWidth,hiddenSize*vWidth,hiddenSize*iqWidth,hiddenSize*indexWidth,
    queryHeads*valueWidth*hiddenSize,pageTokens*kvHeads*(headWidth+valueWidth),pageTokens*indexWidth])checked(n);
  const attnScale=scale===undefined?f(1/f(Math.sqrt(headWidth))):f(scale);
  if(!Number.isFinite(attnScale)||attnScale<=0)fail("invalid scale");
  return Object.freeze({hiddenSize,queryHeads,kvHeads,headWidth,valueWidth,indexHeads,indexWidth,compressionRatio,topK,rotaryWidth,
    ropeTheta:f(ropeTheta),epsilon:f(epsilon),pageTokens,scale:attnScale,budget,qWidth,kWidth,vWidth,iqWidth});
}
export function compileNativeTensorQSA(config){
  const c=configuration(config),h=c.hiddenSize;
  const parameterShapes=Object.freeze(Object.fromEntries(Object.entries({qGate:[h,2*c.qWidth],k:[h,c.kWidth],v:[h,c.vWidth],
    qNorm:[c.headWidth],kNorm:[c.headWidth],indexQ:[h,c.iqWidth],indexK:[h,c.indexWidth],indexQNorm:[c.indexWidth],
    indexKNorm:[c.indexWidth],out:[c.queryHeads*c.valueWidth,h]}).map(([k,v])=>[k,Object.freeze(v)])));
  const schema="gs-code/native-tensor-qsa-v1",
    numericPolicy="ordered-f32-partial-split-half-rope-pooled-key-scaled-relu-stable-block-rank-tail-v1",
    semanticConfig=Object.fromEntries(Object.entries(c).filter(([k])=>k!=="pageTokens")),
    model=Object.freeze({schema,numericPolicy,semanticHash:hashObject({schema,numericPolicy,config:semanticConfig}),config:c,parameterShapes});
  models.set(model,{graphs:new Map(),queryGraphs:new Map()});return model;
}
function modelState(model){const s=models.get(model);if(!s)fail("expected compiled QSA");return s;}
function graphSet(model,m,score){
  const c=model.config,h=c.hiddenSize,cache=modelState(model).graphs,key=m+":"+score;
  if(cache.has(key)){const found=cache.get(key);cache.delete(key);cache.set(key,found);return found;}
  const p=n=>decl(n,model.parameterShapes[n]);
  const pre=compileNativeTensor(decl("x",[m,h])+["qGate","k","v","indexK",...(score?["indexQ"]:[])].map(p).join("")+
    "output qGateOut=matmul(x,qGate);output keys=matmul(x,k);output values=matmul(x,v);output rawIndex=matmul(x,indexK);"+
    (score?"output indexQueries=matmul(x,indexQ);":""));
  const post=compileNativeTensor(decl("context",[m,c.queryHeads*c.valueWidth])+decl("gate",[m,c.qWidth])+p("out")+
    "output result=matmul(mul(context,sigmoid(gate)),out);");
  const value={pre,post};cache.set(key,value);if(cache.size>6)cache.delete(cache.keys().next().value);return value;
}
function queryGraph(model,rows){
  const cache=modelState(model).queryGraphs;
  if(cache.has(rows)){const g=cache.get(rows);cache.delete(rows);cache.set(rows,g);return g;}
  const g=compileNativeTensor(decl("x",[rows,model.config.hiddenSize])+decl("indexQ",model.parameterShapes.indexQ)+"output result=matmul(x,indexQ);");
  cache.set(rows,g);if(cache.size>4)cache.delete(cache.keys().next().value);return g;
}
function bind(model,bindings){
  if(!bindings||Object.keys(bindings).length!==Object.keys(model.parameterShapes).length||
    Object.keys(model.parameterShapes).some(n=>!Object.hasOwn(bindings,n)))fail("invalid parameter bindings");
  const p={},norms={},ids={};
  for(const [name,shape] of Object.entries(model.parameterShapes)){
    const value=bindings[name],packed=resolveNativeTensorWeight(value);
    if(shape.length===1){
      if(packed&&!same(packed.shape,[shape[0],1]))fail("invalid "+name+" shape");
      const a=finiteArray(packed?decodeNativeTensorWeights(packed):value,shape[0],name);
      norms[name]=a;ids[name]=packed?.identity??keyGroup(a,shape).identity;
    }else{p[name]=keyGroup(value,shape);ids[name]=p[name].identity;}
  }
  return {p,norms,identity:hashObject({model:model.semanticHash,parameters:ids})};
}
function newIndex(c){
  // Pages are append-only beyond the visible prefix. All earlier pages
  // are immutable. Divergence copies just the occupied prefix of a tail.
  return {pages:[],blocks:0,tail:new Float32Array(c.indexWidth),tailCount:0};
}
function indexFork(index){return {...index,pages:index.pages.slice(),tail:index.tail.slice()};}
function appendBlock(index,key,c){
  const d=c.indexWidth,pageSize=c.pageTokens,id=index.blocks,pageId=Math.floor(id/pageSize),slot=id%pageSize;
  let page=index.pages[pageId],copied=0;
  if(!page||page.used!==slot){
    const next={used:slot,data:new Float32Array(pageSize*d)};
    if(slot){next.data.set(page.data.subarray(0,slot*d));copied=slot*d*4;}
    index.pages[pageId]=page=next;
  }
  page.data.set(key,slot*d);page.used=slot+1;index.blocks++;
  return copied;
}
function addIndex(index,raw,c,norm){
  for(let j=0;j<c.indexWidth;j++)index.tail[j]=index.tailCount===0?raw[j]:f(index.tail[j]+raw[j]);
  index.tailCount++;
  if(index.tailCount!==c.compressionRatio)return {completed:0,copied:0};
  const pooled=index.tail.map(v=>f(v*f(1/c.compressionRatio)));
  normal(pooled,norm,c.epsilon);rotate(pooled,tables(c,index.blocks*c.compressionRatio));
  const copied=appendBlock(index,pooled,c);
  index.tail.fill(0);index.tailCount=0;
  return {completed:1,copied};
}
const better=(a,b)=>a.score>b.score||a.score===b.score&&a.id<b.id;
function heapInsert(heap,item,limit){
  if(!limit)return;
  // Root is the worst admitted block. Stable block-id ties are independent
  // of page layout, batching and execution order.
  if(heap.length<limit){
    let i=heap.length;heap.push(item);
    while(i){const p=(i-1)>>1;if(!better(heap[p],heap[i]))break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}
  }else if(better(item,heap[0])){
    heap[0]=item;let i=0;
    while(true){let j=2*i+1;if(j>=heap.length)break;
      if(j+1<heap.length&&better(heap[j],heap[j+1]))j++;
      if(!better(heap[i],heap[j]))break;[heap[i],heap[j]]=[heap[j],heap[i]];i=j;
    }
  }
}
function rangesFromBlocks(blocks,tailCount,c){
  const tailStart=blocks.total*c.compressionRatio,r=c.compressionRatio;
  // Rank completed blocks as units. Only the causal tail is incomplete.
  // Attention consumes the selected cells in chronological order.
  const pieces=blocks.ranked.map(b=>[b.id*r,(b.id+1)*r]);
  if(tailCount)pieces.push([tailStart,tailStart+tailCount]);
  pieces.sort((a,b)=>a[0]-b[0]);const ranges=[];
  for(const piece of pieces){
    const last=ranges.at(-1);if(last&&last[1]===piece[0])last[1]=piece[1];else ranges.push(piece);
  }
  return ranges;
}
function select(index,query,c,hardware){
  const n=index.blocks*c.compressionRatio+index.tailCount;
  if(n<=c.budget)return {ranges:[[0,n]],scoreProducts:0,scoredBlocks:0,scratchBytes:0};
  const limit=c.topK/c.compressionRatio,heap=[],d=c.indexWidth,weight=f(1/f(Math.sqrt(d))),
    scores=new Float32Array(c.pageTokens),totals=new Float32Array(c.pageTokens);
  for(let page=0,start=0;start<index.blocks;page++,start+=c.pageTokens){
    const count=Math.min(c.pageTokens,index.blocks-start),keys=index.pages[page].data.subarray(0,count*d),row=scores.subarray(0,count);
    totals.fill(0,0,count);
    for(let h=0;h<c.indexHeads;h++){
      const q=query.subarray(h*d,(h+1)*d);
      if(!hardware.scores(q,keys,row,d,count,count,1))orderedTensorScores(q,keys,row,d,count,count,1);
      for(let b=0;b<count;b++)totals[b]=f(totals[b]+f(Math.max(0,row[b])*weight));
    }
    for(let b=0;b<count;b++){if(!Number.isFinite(totals[b]))fail("nonfinite index score");heapInsert(heap,{id:start+b,score:totals[b]},limit);}
  }
  heap.sort((a,b)=>better(a,b)?-1:better(b,a)?1:0);
  return {ranges:rangesFromBlocks({total:index.blocks,ranked:heap},index.tailCount,c),
    scoreProducts:index.blocks*c.indexHeads*d,scoredBlocks:index.blocks,scratchBytes:scores.byteLength+totals.byteLength,rankingCandidates:heap.length};
}
function indexReport(i,c){
  return {blocks:i.blocks,tailTokens:i.tailCount,pooledBytes:i.blocks*c.indexWidth*4,
    tailBytes:i.tail.byteLength,reservedBytes:i.pages.length*c.pageTokens*c.indexWidth*4+i.tail.byteLength,
    originalRawBytes:(i.blocks*c.compressionRatio+i.tailCount)*c.indexWidth*4};
}
function exportIndex(i,c){
  const pooled=new Float32Array(i.blocks*c.indexWidth);
  for(let p=0,start=0;start<i.blocks;p++,start+=c.pageTokens){
    const n=Math.min(c.pageTokens,i.blocks-start)*c.indexWidth;
    pooled.set(i.pages[p].data.subarray(0,n),start*c.indexWidth);
  }
  return {...indexReport(i,c),pooled,tail:i.tail.slice()};
}
function newKV(c,scope){return createNativeTensorKVCache({kvHeads:c.kvHeads,keyWidth:c.headWidth,valueWidth:c.valueWidth,pageTokens:c.pageTokens,scope});}
function transition(model,m,{qg,k,v,raw,iq},prior,norms,gate,backend){
  const c=model.config,scoring=prior.length+m>c.budget,
    q=new Float32Array(m*c.qWidth),selection=[],index=indexFork(prior.index),kv=prior.kv.fork(),
    hardware=createTensorBackend(isTensorLinearBackend(backend)?"js":backend);
  let completedBlocks=0,indexCopiedBytes=0,scoreProducts=0,scoredBlocks=0,selectionScratchBytes=0,rankingCandidates=0;
  for(let i=0;i<m;i++){
    const pos=prior.length+i,rope=tables(c,pos);
    for(let h=0;h<c.queryHeads;h++){
      const from=(i*c.queryHeads+h)*2*c.headWidth,to=(i*c.queryHeads+h)*c.headWidth,row=q.subarray(to,to+c.headWidth);
      row.set(qg.subarray(from,from+c.headWidth));gate.set(qg.subarray(from+c.headWidth,from+2*c.headWidth),to);
      normal(row,norms.qNorm,c.epsilon);rotate(row,rope);
    }
    for(let h=0;h<c.kvHeads;h++){
      const at=(i*c.kvHeads+h)*c.headWidth,row=k.subarray(at,at+c.headWidth);normal(row,norms.kNorm,c.epsilon);rotate(row,rope);
    }
    const added=addIndex(index,raw.subarray(i*c.indexWidth,(i+1)*c.indexWidth),c,norms.indexKNorm);
    completedBlocks+=added.completed;indexCopiedBytes+=added.copied;
    let query;
    if(pos+1>c.budget){
      query=iq.subarray(i*c.iqWidth,(i+1)*c.iqWidth);
      for(let h=0;h<c.indexHeads;h++){const row=query.subarray(h*c.indexWidth,(h+1)*c.indexWidth);normal(row,norms.indexQNorm,c.epsilon);rotate(row,rope);}
    }
    const chosen=select(index,query,c,hardware);selection.push(chosen.ranges);
    scoreProducts+=chosen.scoreProducts;scoredBlocks+=chosen.scoredBlocks;
    selectionScratchBytes=Math.max(selectionScratchBytes,chosen.scratchBytes);rankingCandidates=Math.max(rankingCandidates,chosen.rankingCandidates??0);
  }
  kv.append(k,v);
  const attention=kv.attend(q,{queryHeads:c.queryHeads,offset:prior.length,scale:c.scale,maskMode:"prefix",
    backend:isTensorLinearBackend(backend)?"js":backend,selection});
  const denseTokens=m*prior.length+m*(m+1)/2;
  return {context:attention.data,index,kv,length:prior.length+m,selection,metrics:{tokens:m,selectionBudget:c.budget,denseTokens,
    attendedTokens:attention.metrics.selectedTokens,skippedTokens:denseTokens-attention.metrics.selectedTokens,
    indexQueryProjection:scoring,completedBlocks,indexCopiedBytes,scoredBlocks,indexScoreProducts:scoreProducts,selectionScratchBytes,rankingCandidates,
    rawIndexHistoryRetainedBytes:0,index:indexReport(index,c),kv:kv.describe(),attention:attention.metrics,
    indexHardware:hardware.report()}};
}
export function stepNativeTensorQSABatch(requests,bindings,{backend="auto"}={}){
  if(!Array.isArray(requests)||!requests.length)fail("invalid QSA batch");
  const model=sessions.get(requests[0]?.session)?.model;
  modelState(model);
  const c=model.config,h=c.hiddenSize,seen=new Set();
  let rows=0;
  const entries=[];
  for(const request of requests){
    const handle=request?.session,saved=sessions.get(handle),s=saved?.state,m=request?.hidden?.length/h;
    if(!saved||saved.model!==model||seen.has(handle))fail("incompatible or duplicate QSA session");
    if(request.expectedRevision!==undefined&&request.expectedRevision!==s.revision)fail("stale revision");
    const prior=s.current,revision=s.revision,start=rows,parent=request.parent??null;
    if(parent!==null&&(!Number.isSafeInteger(parent)||parent<0||parent>=entries.length))fail("invalid QSA parent");
    const ancestor=parent===null?null:entries[parent],root=ancestor?.root??prior;
    if(root!==prior&&!(root.length===0&&prior.length===0&&root.identity===null&&prior.identity===null))fail("incompatible QSA parent state");
    const length=ancestor?ancestor.length+ancestor.m:prior.length;
    if(!positive(m)||!Number.isSafeInteger((length+m)*c.kWidth*4)||!Number.isSafeInteger((rows+m)*2*c.qWidth*4))fail("invalid token count");
    seen.add(handle);rows+=m;
    entries.push({s,prior,revision,start,m,length,parent,root,x:finiteArray(request.hidden,m*h,"hidden")});
  }
  const {p,norms,identity}=bind(model,bindings);
  for(const e of entries)if(e.prior.identity!==null&&e.prior.identity!==identity)fail("state belongs to different parameters");
  const x=joinNativeTensorRows(entries.map(e=>e.x)),scored=entries.filter(e=>e.length+e.m>c.budget),
    scoreRows=scored.reduce((n,e)=>n+e.m,0),allScore=scoreRows===rows,
    {pre,post}=graphSet(model,rows,allScore),params=Object.fromEntries(["qGate","k","v","indexK",...(allScore?["indexQ"]:[])].map(n=>[n,p[n]])),
    projected=prepareNativeTensorExecution(pre,params,{backend}).run({x}),
    qg=projected.outputs.qGateOut.data,k=projected.outputs.keys.data,v=projected.outputs.values.data,
    raw=projected.outputs.rawIndex.data,gate=new Float32Array(rows*c.qWidth);
  // Do not project index queries for otherwise short sequences just
  // because a different request happens to need sparse selection.
  const queries=scoreRows&&!allScore?prepareNativeTensorExecution(queryGraph(model,scoreRows),{indexQ:p.indexQ},{backend})
    .run({x:joinNativeTensorRows(scored.map(e=>e.x))}):null,
    iq=allScore?projected.outputs.indexQueries.data:queries?.outputs.result.data;
  if(![qg,k,v,raw,...(iq?[iq]:[])].every(a=>a.every(Number.isFinite)))fail("nonfinite projection");
  let at=0;for(const e of scored){e.iq=iq.subarray(at*c.iqWidth,(at+e.m)*c.iqWidth);at+=e.m;}
  const next=[];
  for(const e of entries){
    const end=e.start+e.m,view=(a,width)=>a?.subarray(e.start*width,end*width),
      prior=e.parent===null?e.prior:next[e.parent];
    next.push(transition(model,e.m,{qg:view(qg,2*c.qWidth),k:view(k,c.kWidth),v:view(v,c.vWidth),
      raw:view(raw,c.indexWidth),iq:e.iq},prior,norms,view(gate,c.qWidth),backend));
  }
  const context=joinNativeTensorRows(next.map(r=>r.context)),
    result=prepareNativeTensorExecution(post,{out:p.out},{backend}).run({context,gate}),data=result.outputs.result.data;
  if(!data.every(Number.isFinite))fail("nonfinite attention output");
  const common={requests:entries.length,tokens:rows,joinedInputBytes:x.buffer===entries[0].x.buffer?0:x.byteLength,
    indexQueryProjection:scoreRows>0,indexQueryRows:scoreRows,
    packedMatmulCalls:(projected.metrics.packedWeights?.matmulCalls??0)+(queries?.metrics.packedWeights?.matmulCalls??0)+(result.metrics.packedWeights?.matmulCalls??0),
    materializedPackedInputs:(projected.metrics.packedWeights?.materializedInputs??0)+(queries?.metrics.packedWeights?.materializedInputs??0)+(result.metrics.packedWeights?.materializedInputs??0),
    parameterCopyBytes:(projected.metrics.residentParameters?.parameterCopyBytes??0)+(queries?.metrics.residentParameters?.parameterCopyBytes??0)+(result.metrics.residentParameters?.parameterCopyBytes??0)};
  const results=entries.map((e,i)=>({schema:"gs-code/native-tensor-qsa-step-v1",shape:[e.m,h],length:next[i].length,revision:e.revision+1,
    data:data.subarray(e.start*h,(e.start+e.m)*h),selection:next[i].selection,
    metrics:{...next[i].metrics,...(entries.length===1?common:{sharedProjections:true})}}));
  for(const e of entries)if(e.s.revision!==e.revision)fail("stale revision");
  for(let i=0;i<entries.length;i++){
    const e=entries[i],r=next[i];e.s.current={identity,index:r.index,kv:r.kv,length:r.length};e.s.revision++;
  }
  return {data,results,metrics:common};
}
function makeSession(model,current){
  const c=model.config,s={current,revision:0};
  const check=expected=>{if(expected!==undefined&&s.revision!==expected)fail("stale revision");};
  const api=Object.freeze({
    describe:()=>({schema:model.schema,semanticHash:model.semanticHash,parameterIdentity:s.current.identity,length:s.current.length,revision:s.revision,
      index:indexReport(s.current.index,c),kv:s.current.kv.describe()}),
    exportState(){return {...api.describe(),index:exportIndex(s.current.index,c),kv:s.current.kv.exportState()};},
    fork({expectedRevision}={}){check(expectedRevision);return makeSession(model,s.current);},
    restore(other,{expectedRevision}={}){
      check(expectedRevision);const saved=sessions.get(other);if(!saved||saved.model!==model)fail("incompatible checkpoint");
      const v=saved.snapshot();if(s.current.identity!==null&&v.identity!==null&&s.current.identity!==v.identity)fail("checkpoint parameter mismatch");
      s.current=v;s.revision++;return api.describe();
    },
    step(hidden,bindings,{expectedRevision,backend="auto"}={}){
      return stepNativeTensorQSABatch([{session:api,hidden,expectedRevision}],bindings,{backend}).results[0];
    }
  });
  // current is immutable as a logical prefix; hidden append capacity can
  // be reused by a linear continuation without affecting earlier forks.
  sessions.set(api,{model,state:s,snapshot:()=>s.current});return api;
}
export function createNativeTensorQSASession(model){
  modelState(model);return makeSession(model,{identity:null,index:newIndex(model.config),kv:newKV(model.config,model.semanticHash),length:0});
}
export function equalNativeTensorQSAStates(a,b){
  const x=sessions.get(a),y=sessions.get(b);
  if(!x||!y)fail("unknown QSA session");
  if(x.model!==y.model)return false;
  const p=x.snapshot(),q=y.snapshot(),c=x.model.config;
  if(p===q)return true;
  if(p.length!==q.length||p.identity!==q.identity||!equalNativeTensorKVStates(p.kv,q.kv))return false;
  const i=p.index,j=q.index;
  if(i.blocks!==j.blocks||i.tailCount!==j.tailCount||!equalNativeTensorBits(i.tail,j.tail))return false;
  for(let page=0,start=0;start<i.blocks;page++,start+=c.pageTokens){
    const u=i.pages[page],v=j.pages[page];
    if(u!==v&&!equalNativeTensorBits(u.data,v.data,0,0,Math.min(c.pageTokens,i.blocks-start)*c.indexWidth))return false;
  }
  return true;
}
export function describeNativeTensorQSASessions(handles){
  if(!Array.isArray(handles))fail("expected sessions");
  const all=handles.map(h=>{const s=sessions.get(h);if(!s)fail("unknown QSA session");return s.snapshot();});
  const pages=new Set(),tails=new Set();let logicalIndexBytes=0;
  for(const i of all){for(const p of i.index.pages)pages.add(p);tails.add(i.index.tail);
    logicalIndexBytes+=i.index.blocks*i.index.tail.length*4+i.index.tail.byteLength;}
  return {sessions:all.length,logicalIndexBytes,reservedIndexBytes:[...pages].reduce((n,p)=>n+p.data.byteLength,0)+[...tails].reduce((n,t)=>n+t.byteLength,0),
    kv:describeNativeTensorKVCaches(all.map(i=>i.kv))};
}
