import path from "node:path";
import { createHash } from "node:crypto";
import { endianness, hostname } from "node:os";
import { lexNative, lexNativeRevision } from "./native-parser-graph.mjs";
import { encodeNativeExpressionGraph, nativeExpressionGraphStats, nativeExpressionGraphEncodingStats } from "./native-expression-graph.mjs";
import { hashObject, createCanonicalFragmentCache, digest } from "./snapshot.mjs";
import { createTensorBackend, tensorBackendCapabilities, selectTensorExecutionBackend, isTensorLinearBackend, nativeTensorThreadBudget, planNativeTensorSimdArena, resolveNativeTensorWeight, decodeNativeTensorWeights, packedNativeTensorMatmul, readNativeTensorGGMLColumn, createNativeTensorKVCache, describeNativeTensorKVCaches } from "./native-tensor-qwen4.mjs";
import { planNativeDevicePlacement, traceNativeDevicePlacement, tensorDispatchHost, tensorExecutionCaseId, tensorExecutionFamilyId, replayTensorExecutionEvidence } from "./native-sequence-demand.mjs";
import { createStorageArena, verifyStorageLifetimes } from "./native-storage-lifetime.mjs";
import { nativeResources, nativeResourceClient, reserveNativeWorkspace, quoteNativeWorkspace, createNativeUtilityQueue } from "./native-resources.mjs";
import { decodeTensorNumber as decodeNumber, encodeTensorNumber as encodeNumber, softmaxTensorRow as softmaxRow, orderedTensorScores, accumulateTensorWeightedRows, decodeTensorNumber, encodeTensorNumber } from "./native-language-model.mjs";
import { readFileSync, readdirSync } from "node:fs";
import { defaultEvolutionDirectory } from "./mcp-stdio.mjs";
import { openNativeJournal, NativeJournalConflict } from "./native-journal.mjs";

// Tensor numerical semantics on the existing canonical GS expression DAG.
// f32 operations round after every primitive; reductions use increasing index
// order and matmul does not contract multiply/add into FMA. Host exp is rounded
// to f32 but is not asserted to be bit-identical across different math libraries.

const schema="gs-code/native-tensor-v1",numericPolicy="f32-rne-ordered-no-fma-host-exp-v1";
const owned=new WeakSet(),residentParameters=new WeakMap(),f=Math.fround;
// A synchronous reader lease pins physical parameter locations while a graph
// runs, including callbacks from getters and imported WASM host operations.
let activeParameterReads=0;
function withParameterRead(fn){activeParameterReads++;try{return fn();}finally{activeParameterReads--;}}
function parameterView(handle){
  const record=residentParameters.get(handle);
  if(!record.region)return record.data;
  const buffer=record.region.memory.buffer;
  if(record.view?.buffer!==buffer)record.view=new Float32Array(buffer,record.offset,handle.storageBytes/4);
  return record.view;
}
const fail=message=>{throw new Error("GS tensor: "+message);};
const product=shape=>shape.reduce((n,d)=>n*d,1);
const sameShape=(a,b)=>a.length===b.length&&a.every((d,i)=>d===b[i]);
const namePattern=/^[A-Za-z_][A-Za-z0-9_]*$/;
const shapeOf=dims=>{
  if(!dims.every(d=>Number.isSafeInteger(d)&&d>0)||!Number.isSafeInteger(product(dims)*4))fail("invalid tensor shape");
  return Object.freeze([...dims]);
};
function broadcast(a,b){
  const result=[];
  for(let i=1;i<=Math.max(a.length,b.length);i++){
    const x=a.at(-i)??1,y=b.at(-i)??1;
    if(x!==y&&x!==1&&y!==1)fail("incompatible broadcast shapes "+a+" and "+b);
    result.unshift(Math.max(x,y));
  }
  return shapeOf(result);
}
const binary=Object.freeze({add:(a,b)=>f(a+b),sub:(a,b)=>f(a-b),mul:(a,b)=>f(a*b),div:(a,b)=>f(a/b)});
const unary=Object.freeze({relu:a=>Math.max(a,0),silu:a=>f(a/f(1+f(Math.exp(-a)))),sigmoid:a=>f(1/f(1+f(Math.exp(-a))))});
function operation(op,args){
  const shapes=args.map(n=>n.shape);
  const arity=n=>{if(args.length!==n)fail(op+" expects "+n+" arguments");};
  let shape;
  if(Object.hasOwn(binary,op)){arity(2);shape=broadcast(...shapes);}
  else if(Object.hasOwn(unary,op)){arity(1);shape=shapes[0];}
  else if(op==="matmul"){
    arity(2);
    if(shapes.some(s=>s.length!==2)||shapes[0][1]!==shapes[1][0])fail("matmul requires compatible rank-two tensors");
    shape=shapeOf([shapes[0][0],shapes[1][1]]);
  }else if(op==="gather_rows"||op==="gather_columns"){
    arity(2);const [table,indices]=shapes,columns=op==="gather_columns";
    if(table.length!==2||indices.length!==1||table[columns?1:0]>2**24)fail(op+" requires a rank-two table and exact rank-one f32 indices");
    shape=shapeOf([indices[0],table[columns?0:1]]);
  }else if(op==="matmul_rows"){
    arity(2);const [a,b]=shapes;
    if(a.length!==2||b.length!==2||a[1]!==b[1])fail("matmul_rows requires matrices with equal row widths");
    shape=shapeOf([a[0],b[0]]);
  }else if(op==="rotary"||op==="rotary_interleaved"){
    arity(3);
    const [x,c,s]=shapes;
    if(x.length!==2||c.length!==2||!sameShape(c,s)||x[0]!==c[0]||x[1]%(2*c[1])!==0)fail("rotary requires rank-two flattened heads and matching cosine/sine tables");
    shape=x;
  }else if(op==="transpose"){
    arity(1);if(shapes[0].length!==2)fail("transpose requires rank two");
    shape=shapeOf([shapes[0][1],shapes[0][0]]);
  }else if(op==="rmsnorm"||op==="rmsnorm_heads"){
    arity(3);
    const width=shapes[1][0],last=shapes[0].at(-1);
    if(!shapes[0].length||shapes[1].length!==1||shapes[2].length||
      (op==="rmsnorm"?width!==last:last%width!==0))fail("rmsnorm requires a compatible last-axis weight vector and scalar epsilon");
    shape=shapes[0];
    if(width===last)op="rmsnorm";
  }else if(op==="causal_mask"){
    arity(2);
    if(shapes[0].length!==2||shapes[1].length)fail("causal_mask requires rank two and a scalar offset");
    shape=shapes[0];
  }else if(op==="attention"||op==="causal_attention"){
    arity(op==="attention"?4:5);
    const [q,k,v,scale,offset]=args;
    if(shapes[3].length)fail("attention scale must be scalar");
    let scores=operation("mul",[operation("matmul",[q,operation("transpose",[k])]),scale]);
    if(offset)scores=operation("causal_mask",[scores,offset]);
    return operation("matmul",[operation("softmax",[scores]),v]);
  }else if(op==="softmax"||op==="sum"){
    arity(1);if(!shapes[0].length)fail(op+" requires a last axis");
    shape=op==="sum"?shapeOf(shapes[0].slice(0,-1)):shapes[0];
  }else fail("unknown operation "+op);
  return Object.freeze({op,type:"f32",shape,args:Object.freeze(args)});
}
function parse(source,modelTrace,revision){
  if(typeof source!=="string")fail("expected tensor source");
  if(revision)revision.lexical=lexNativeRevision(source,revision.prior?.lexical);
  const tokens=revision?.lexical.tokens??lexNative(source),bindings=new Map(),inputs=new Map(),outputs=new Map();
  let i=0,observation;
  function observe(name,pos,node){
    modelTrace?.reference("tensor:value:"+name,pos);
    if(observation){
      observation.reads.set(name,node);
      observation.references.push({name,offset:pos-observation.start});
    }
  }
  const peek=()=>tokens[i].s;
  const take=s=>{if(peek()!==s)fail("expected "+s+" at offset "+tokens[i].pos);i++;};
  const name=()=>{const n=peek();if(!namePattern.test(n))fail("expected name at offset "+tokens[i].pos);i++;return n;};
  const parseShape=()=>{
    take("(");const dims=[];
    if(peek()!==")")for(;;){
      if(!/^\d+$/.test(peek()))fail("expected dimension");
      dims.push(Number(peek()));i++;
      if(peek()!==",")break;i++;
    }
    take(")");return shapeOf(dims);
  };
  function expression(){
    const pos=tokens[i].pos,n=name();
    if(peek()!=="("){
      if(!bindings.has(n))fail("unknown value "+n);
      const node=bindings.get(n);observe(n,pos,node);
      return node;
    }
    i++;const args=[];
    if(peek()!==")")for(;;){args.push(expression());if(peek()!==",")break;i++;}
    take(")");return operation(n,args);
  }
  while(peek()){
    const startToken=i,start=tokens[i].pos,kind=peek();i++;
    if(!["input","let","output"].includes(kind))fail("expected input, let or output");
    const pos=tokens[i].pos,n=name();
    if(bindings.has(n))fail("duplicate value "+n);
    let node,reused=false;
    const old=revision?.prior?.entries.get(n);
    if(old&&old.kind===kind){
      const last=tokens[startToken+old.tokenCount-1],end=last?.pos+1;
      if(last?.s===";"&&source.slice(start,end)===revision.prior.source.slice(old.start,old.end)&&
        [...old.reads].every(([key,value])=>bindings.get(key)===value)){
        // The actual upstream nodes, not only their shapes, establish
        // equality of a typed tensor computation.
        node=old.node;i=startToken+old.tokenCount;
        for(const ref of old.references)modelTrace?.reference("tensor:value:"+ref.name,start+ref.offset);
        revision.entries.set(n,{...old,start,end});revision.reused++;reused=true;
      }
    }
    if(!reused){
      if(revision){observation={start,reads:new Map(),references:[]};revision.parsed++;}
      if(kind==="input"){
        take(":");take("f32");
        node=Object.freeze({op:"tensor-input",type:"f32",name:n,shape:parseShape()});
      }else{take("=");node=expression();}
      take(";");
      if(revision){
        revision.entries.set(n,{...observation,end:tokens[i-1].pos+1,tokenCount:i-startToken,kind,node});
        observation=undefined;
      }
    }
    if(kind==="input")inputs.set(n,node);
    else if(kind==="output")outputs.set(n,node);
    bindings.set(n,node);
    modelTrace?.add("tensor:value:"+n,n,"tensor-"+kind,"f32",pos,{shape:node.shape});
  }
  if(!outputs.size)fail("at least one output is required");
  return {inputs,outputs};
}
const sortedEntries=map=>[...map].sort(([a],[b])=>a<b?-1:a>b?1:0);
const tensorSourceAnalyses=new WeakMap();
export function createNativeTensorSourceAnalysis(){
  const state={generation:undefined,fragments:createCanonicalFragmentCache()},analysis=Object.freeze({
    compile:(source,options={})=>compileNativeTensor(source,{...options,analysis}),
    stats:()=>state.generation?{...state.generation.stats}:undefined
  });
  tensorSourceAnalyses.set(analysis,state);return analysis;
}
function sameTensorBindings(a,b){
  return a.size===b.size&&[...a].every(([name,node])=>b.get(name)===node);
}
export function compileNativeTensor(source,{modelTrace,analysis}={}){
  if(owned.has(source))return source;
  const state=tensorSourceAnalyses.get(analysis),prior=state?.generation,
    revision=state?{prior,entries:new Map(),parsed:0,reused:0}:undefined;
  const {inputs,outputs}=parse(source,modelTrace,revision);
  let model;
  if(prior&&sameTensorBindings(inputs,prior.inputs)&&sameTensorBindings(outputs,prior.outputs)){
    model=prior.model;
  }else{
    const entries=sortedEntries(outputs),graph=encodeNativeExpressionGraph(entries.map(([,node])=>node),
      {prior:prior?.model.graph,fragmentCache:state?.fragments});
    const oldInputs=new Map(prior?.model.inputs.map(v=>[v.name,v])),oldOutputs=new Map(prior?.model.outputs.map(v=>[v.name,v]));
    const inputRecords=sortedEntries(inputs).map(([name,node])=>prior?.inputs.get(name)===node?oldInputs.get(name):
      Object.freeze({name,type:node.type,shape:node.shape}));
    const outputRecords=entries.map(([name],i)=>oldOutputs.get(name)?.node===graph.roots[i]?oldOutputs.get(name):
      Object.freeze({name,node:graph.roots[i]}));
    const body=Object.freeze({schema,numericPolicy,inputs:Object.freeze(inputRecords),outputs:Object.freeze(outputRecords),graph});
    if(state)for(const value of [...inputRecords,...outputRecords])state.fragments.remember(value);
    model=Object.freeze({...body,semanticHash:hashObject(body,{fragmentCache:state?.fragments})});owned.add(model);
  }
  if(state)state.generation={source,model,inputs,outputs,entries:revision.entries,lexical:revision.lexical,
    stats:{declarationsParsed:revision.parsed,declarationsReused:revision.reused,
      lexicalUnitsScanned:revision.lexical.scannedUnits,lexicalTokensReused:revision.lexical.reusedTokens,
      graphReused:model===prior?.model,
      ...(model===prior?.model?{wireRecordsEncoded:0,wireRecordsReused:model.graph.nodes.length}:nativeExpressionGraphEncodingStats(model.graph))}};
  return model;
}
export function describeNativeTensor(source,{optimize=true,includeGraph=true,outputs}={}){
  const model=compileNativeTensor(source),plan=choosePlan(model,outputs??model.outputs.map(o=>o.name),Boolean(optimize),optimize?"auto":false);
  const {graph,...metadata}=model;
  return {...metadata,...(includeGraph?{graph}:{}),graphStats:nativeExpressionGraphStats(graph),
    execution:{outputs:plan.outputs.map(o=>o.name),nodes:plan.order.length,operations:plan.order.map(id=>plan.fusions.has(id)?"stream_attention":graph.nodes[id].op),fusedAttention:plan.order.filter(id=>plan.fusions.has(id)).length,estimated:plan.cost},hardware:tensorBackendCapabilities()};
}
// Costed placement is a projection of the same semantic tensor graph.
// Device profiles supply explicit route premises; this does not install
// a device or authorize execution on an unavailable accelerator.
export function planNativeTensorDevices(source,{outputs,domains,engines,links=[],inputDomains,kernelCosts,outputDomain,maxStates}={},evaluate){
  const model=compileNativeTensor(source),nodes=model.graph.nodes,plan=choosePlan(model,outputs??model.outputs.map(o=>o.name),false,false);
  if(!inputDomains||!kernelCosts)fail("expected device input placements and measured kernel choices");
  const id=n=>String(n),bytes=n=>product(nodes[n].shape)*4;
  const inputs=[],operations=[];
  for(const n of plan.order){
    const node=nodes[n];
    if(node.op==="tensor-input"){
      inputs.push({id:id(n),bytes:bytes(n),domain:inputDomains[node.name]});
    }else{
      operations.push({id:id(n),args:node.args.map(id),bytes:bytes(n),choices:kernelCosts[id(n)]});
    }
  }
  const problem={numericPolicy:model.numericPolicy,domains,engines,links,inputs,operations,outputs:plan.outputs.map(o=>({id:id(o.node),domain:outputDomain}))};
  return {semanticHash:model.semanticHash,scope:"dense immutable FP32 graph; explicit device and cost premises; full-copy residency bound, before in-place lowering",problem,...planNativeDevicePlacement(problem,{maxStates,evaluate})};
}
function selectPlan(model,requested,fuseAttention=false){
  if(!Array.isArray(requested)||!requested.length||new Set(requested).size!==requested.length)fail("expected distinct output names");
  const lookup=new Map(model.outputs.map(({name,node})=>[name,node]));
  const outputs=requested.map(name=>{if(!lookup.has(name))fail("unknown output "+name);return {name,node:lookup.get(name)};});
  const {nodes}=model.graph,reachable=new Set(),pending=outputs.map(o=>o.node);
  while(pending.length){
    const id=pending.pop();if(reachable.has(id))continue;reachable.add(id);
    for(const arg of nodes[id].args??[])pending.push(arg);
  }
  const order=[...reachable].sort((a,b)=>a-b),uses=new Array(nodes.length).fill(0);
  for(const id of order)for(const arg of nodes[id].args??[])uses[arg]++;
  for(const o of outputs)uses[o.node]++;
  const fusions=new Map();
  if(fuseAttention){
    for(const id of order){
      const n=nodes[id],args=n.args??[];
      if(n.op!=="matmul"||nodes[args[0]].op!=="softmax")continue;
      const prob=args[0],v=args[1];let scaled=nodes[prob].args[0],mask,offset;
      if(nodes[scaled].op==="causal_mask"){mask=scaled;[scaled,offset]=nodes[mask].args;}
      if(nodes[scaled].op!=="mul")continue;
      let [score,scale]=nodes[scaled].args;
      if(nodes[score].shape.length===0)[score,scale]=[scale,score];
      if(nodes[score].op!=="matmul"||nodes[scale].shape.length!==0)continue;
      const [q,kt]=nodes[score].args;
      if(nodes[kt].op!=="transpose")continue;
      if([prob,mask,scaled,score,kt].filter(x=>x!==undefined).some(x=>uses[x]!==1))continue;
      const k=nodes[kt].args[0];
      fusions.set(id,{args:[q,k,v,scale,...(offset===undefined?[]:[offset])],masked:offset!==undefined});
    }
  }
  if(!fusions.size)return {outputs,order,uses,fusions};
  // Recompute reachability and use counts over the selected physical schedule.
  const active=new Set(),queue=outputs.map(o=>o.node),physicalUses=new Array(nodes.length).fill(0);
  const dependencies=id=>fusions.get(id)?.args??nodes[id].args??[];
  while(queue.length){
    const id=queue.pop();if(active.has(id))continue;active.add(id);
    for(const arg of dependencies(id)){physicalUses[arg]++;queue.push(arg);}
  }
  for(const o of outputs)physicalUses[o.node]++;
  return {outputs,order:[...active].sort((a,b)=>a-b),uses:physicalUses,fusions};
}
// The exact same last-use rule is used by cost estimation and execution.
function transferCandidate(nodes,id,args,uses,reuseBuffers,fusion,readOnly){
  const node=nodes[id],local=!fusion&&(Object.hasOwn(binary,node.op)||Object.hasOwn(unary,node.op)||node.op==="softmax"||node.op==="causal_mask");
  if(!reuseBuffers||!local)return undefined;
  const frequencies=new Map();for(const arg of args)frequencies.set(arg,(frequencies.get(arg)??0)+1);
  return args.find(arg=>!readOnly?.has(arg)&&uses[arg]===frequencies.get(arg)&&sameShape(nodes[arg].shape,node.shape));
}
function directPackedInputs(model,plan,packed){
  const nodes=model.graph.nodes,direct=new Set(packed.keys());
  for(const o of plan.outputs)direct.delete(o.node);
  for(const id of plan.order){
    const node=nodes[id],fusion=plan.fusions.get(id),args=fusion?.args??node.args??[];
    for(let i=0;i<args.length;i++){
      const id=args[i],weight=packed.get(id);
      const supported=!fusion&&(node.op==="matmul"&&i===1||node.op==="gather_columns"&&i===0&&weight?.schema==="gs-code/native-ggml-weights-v1");
      if(!supported)direct.delete(id);
    }
  }
  return direct;
}
function estimatePlan(model,plan,reuseBuffers){
  const nodes=model.graph.nodes,uses=plan.uses.slice(),bytes=id=>plan.directPacked?.has(id)||plan.readOnly?.has(id)?0:product(nodes[id].shape)*4;
  let live=0,peakLiveBytes=0,allocatedBytes=0;
  const allocate=n=>{live+=n;allocatedBytes+=n;peakLiveBytes=Math.max(peakLiveBytes,live);};
  for(const id of plan.order){
    const node=nodes[id],fusion=plan.fusions.get(id),args=fusion?.args??node.args??[];
    if(node.op==="tensor-input"){allocate(bytes(id));continue;}
    const transfer=transferCandidate(nodes,id,args,uses,reuseBuffers,fusion,plan.readOnly);
    if(transfer===undefined)allocate(bytes(id));
    if(fusion){const scratch=nodes[args[1]].shape[0]*4;allocate(scratch);live-=scratch;}
    for(const arg of args)if(--uses[arg]===0&&arg!==transfer)live-=bytes(arg);
  }
  return {peakLiveBytes,allocatedBytes};
}
const planCache=new WeakMap();
function choosePlan(model,requested,reuseBuffers,fuseAttention,packed,readOnly){
  if(![true,false,"auto"].includes(fuseAttention))fail("invalid attention strategy");
  let cache=planCache.get(model);if(!cache){cache=new Map();planCache.set(model,cache);}
  // Plan identity depends on storage classes and graph vertices, not on the
  // particular parameter handles. Reuse it across token steps and sessions.
  const ids=collection=>collection?[...collection.keys()].sort((a,b)=>a-b):[];
  const storage=packed?[...packed].map(([id,p])=>[id,p.schema]).sort((a,b)=>a[0]-b[0]):[];
  const key=JSON.stringify([requested,reuseBuffers,fuseAttention,storage,ids(readOnly)]);
  if(cache.has(key)){const hit=cache.get(key);cache.delete(key);cache.set(key,hit);return hit;}
  function prepare(plan){
    if(packed?.size)plan.directPacked=directPackedInputs(model,plan,packed);
    if(readOnly?.size)plan.readOnly=new Set(readOnly);
    plan.cost=estimatePlan(model,plan,reuseBuffers);return plan;
  }
  const plain=prepare(selectPlan(model,requested,false));
  let selected=plain;
  if(fuseAttention!==false){
    const fused=prepare(selectPlan(model,requested,true));
    // Prefer the fused schedule only if it does not increase peak residency
    // or total allocation, unless the caller explicitly requests streaming.
    if(fuseAttention===true||fused.cost.peakLiveBytes<=plain.cost.peakLiveBytes&&fused.cost.allocatedBytes<=plain.cost.allocatedBytes)selected=fused;
  }
  cache.set(key,selected);
  if(cache.size>64)cache.delete(cache.keys().next().value);
  return selected;
}
function inputValue(data,size,name,out=new Float32Array(size)){
  if(!(Array.isArray(data)||data instanceof Float32Array)||data.length!==size)fail("wrong input length for "+name+": expected "+size);
  if(data instanceof Float32Array)out.set(data);
  else for(let i=0;i<size;i++)out[i]=decodeNumber(data[i]);
  return out;
}
// A resident parameter owns a single private immutable FP32 buffer. Packed
// handles use the existing compact representation. Neither exposes its bytes
// to clients; a graph borrows the dense buffer only on a compatible backend.
export function createNativeTensorParameter(shape,source){
  if(!Array.isArray(shape))fail("expected parameter shape");
  const dims=shapeOf(shape);
  const known=residentParameters.has(source)?source:resolveNativeTensorWeight(source);
  if(known){
    if(!sameShape(known.shape,dims))fail("parameter shape mismatch");
    return known;
  }
  const values=inputValue(source,product(dims),"parameter");
  let bytes=Buffer.from(values.buffer,values.byteOffset,values.byteLength);
  if(endianness()==="BE")bytes=Buffer.from(bytes).swap32();
  const schema="gs-code/native-resident-parameter-v1",type="f32";
  const identity=createHash("sha256").update(JSON.stringify({schema,type,shape:dims})).update(bytes).digest("hex");
  const handle=Object.freeze({schema,type,shape:dims,identity,storageBytes:values.byteLength,denseBytes:values.byteLength});
  residentParameters.set(handle,{data:values});return handle;
}
// Map a flattened row-major result index to a broadcast operand offset.
function broadcastOffset(shape,result){
  if(sameShape(shape,result))return i=>i;
  if(product(shape)===1)return ()=>0;
  const steps=new Array(result.length).fill(0);let stride=1;
  for(let i=shape.length-1,j=result.length-1;i>=0;i--,j--){
    if(shape[i]!==1)steps[j]=stride;stride*=shape[i];
  }
  return index=>{
    let offset=0;
    for(let j=result.length-1;j>=0;j--){offset+=(index%result[j])*steps[j];index=Math.floor(index/result[j]);}
    return offset;
  };
}
// One ordered f32 row kernel shared by the reference and streaming schedule.
function causalOffset(value){
  const offset=value[0];if(!Number.isSafeInteger(offset))fail("causal offset must be an exact integer");return offset;
}
function streamAttention(args,argShapes,out,allocate,release,masked,hardware,scratch){
  const [q,k,v,scale,offset]=args,[m,d]=argShapes[0],[n]=argShapes[1],dv=argShapes[2][1];
  const limit=masked?causalOffset(offset):Infinity,row=allocate(scratch??new Float32Array(n));
  let products=0;
  for(let i=0;i<m;i++){
    const count=Math.max(0,Math.min(n,i+limit+1));
    const query=q.subarray(i*d,(i+1)*d),dest=out.subarray(i*dv,(i+1)*dv);
    if(!hardware.scores(query,k,row,d,n,count,scale[0]))orderedTensorScores(query,k,row,d,n,count,scale[0]);
    softmaxRow(row,0,row,0,n);
    if(!hardware.matmul(row,v,dest,1,n,dv))accumulateTensorWeightedRows(row,v,dest);
    products+=count*d+n*dv;
  }
  release(row);return products;
}
function kernel(node,args,argShapes,out,hardware){
  const {op,shape}=node;
  if(Object.hasOwn(binary,op)){
    const [a,b]=args,fn=binary[op];
    if(sameShape(argShapes[0],shape)&&sameShape(argShapes[1],shape)){
      for(let i=0;i<out.length;i++)out[i]=fn(a[i],b[i]);
    }else{
      const ai=broadcastOffset(argShapes[0],shape),bi=broadcastOffset(argShapes[1],shape);
      for(let i=0;i<out.length;i++)out[i]=fn(a[ai(i)],b[bi(i)]);
    }
  }else if(Object.hasOwn(unary,op)){
    for(let i=0;i<out.length;i++)out[i]=unary[op](args[0][i]);
  }else if(op==="matmul"){
    const [a,b]=args,[m,k]=argShapes[0],n=shape[1];
    if(hardware.matmul(a,b,out,m,k,n))return;
    // i,k,j preserves each accumulator's increasing k sequence, while
    // accessing B and output rows contiguously. Separate f32 multiply/add.
    for(let i=0;i<m;i++)for(let t=0;t<k;t++){
      const x=a[i*k+t],base=i*n,offset=t*n;
      for(let j=0;j<n;j++)out[base+j]=f(out[base+j]+f(x*b[offset+j]));
    }
  }else if(op==="gather_rows"||op==="gather_columns"){
    const [table,indices]=args,width=shape[1],columns=op==="gather_columns";
    for(let i=0;i<indices.length;i++){
      const index=indices[i];
      if(!Number.isSafeInteger(index)||index<0||index>=argShapes[0][columns?1:0])fail(op+" index out of range");
      if(columns)for(let j=0;j<width;j++)out[i*width+j]=table[j*argShapes[0][1]+index];
      else out.set(table.subarray(index*width,(index+1)*width),i*width);
    }
  }else if(op==="matmul_rows"){
    const [a,b]=args,[m,k]=argShapes[0],n=shape[1];
    for(let i=0;i<m;i++){
      const q=a.subarray(i*k,(i+1)*k),row=out.subarray(i*n,(i+1)*n);
      if(!hardware.scores(q,b,row,k,n,n,1))orderedTensorScores(q,b,row,k,n,n,1);
    }
  }else if(op==="rotary"||op==="rotary_interleaved"){
    const [x,c,s]=args,[m,width]=shape,half=argShapes[1][1],interleaved=op==="rotary_interleaved";
    for(let i=0;i<m;i++)for(let h=0;h<width;h+=2*half)for(let j=0;j<half;j++){
      const a=i*width+h+(interleaved?2*j:j),b=a+(interleaved?1:half),t=i*half+j;
      out[a]=f(f(x[a]*c[t])-f(x[b]*s[t]));
      out[b]=f(f(x[b]*c[t])+f(x[a]*s[t]));
    }
  }else if(op==="transpose"){
    const [m,n]=argShapes[0],a=args[0];
    for(let i=0;i<m;i++)for(let j=0;j<n;j++)out[j*m+i]=a[i*n+j];
  }else if(op==="sum"){
    const a=args[0],width=argShapes[0].at(-1);
    for(let i=0;i<out.length;i++){
      let total=0;for(let j=0;j<width;j++)total=f(total+a[i*width+j]);
      out[i]=total;
    }
  }else if(op==="softmax"){
    const a=args[0],width=shape.at(-1);
    for(let start=0;start<out.length;start+=width)softmaxRow(a,start,out,start,width);
  }else if(op==="causal_mask"){
    const [a,offset]=args,[m,n]=shape,limit=causalOffset(offset);
    for(let i=0;i<m;i++)for(let j=0;j<n;j++)out[i*n+j]=j-i>limit?-Infinity:a[i*n+j];
  }else if(op==="rmsnorm"||op==="rmsnorm_heads"){
    const [a,w,eps]=args,width=w.length,epsilon=eps[0];
    if(!(epsilon>0&&Number.isFinite(epsilon)))fail("rmsnorm epsilon must be positive finite");
    for(let i=0;i<out.length;i+=width){
      // Binary32 ordered reduction and explicit rounding at each primitive.
      let sum=0;for(let j=0;j<width;j++)sum=f(sum+f(a[i+j]*a[i+j]));
      const denom=f(Math.sqrt(f(f(sum/width)+epsilon)));
      for(let j=0;j<width;j++)out[i+j]=f(f(a[i+j]/denom)*w[j]);
    }
  }else fail("unsupported kernel "+op);
}
// One operation dispatch shared by dynamic and prepared schedules.
function tensorMemoRun(memo,hardware,reuseRows){
  if(memo===undefined)return;
  const h=hardware.report(),caps=h.requested==="auto"?tensorBackendCapabilities():undefined;
  return beginNativeTensorMemoRun(memo,[numericPolicy,h.backend??h.requested,h.buildId??null,caps?.supported??null,reuseRows,
    process.env.GS_CODE_TENSOR_THREADS??null,nativeTensorThreadBudget()??null,h.dispatchProfile??null],{contractionPolicy:numericPolicy});
}
function tensorMemoBefore(memo,id,node,args,shapes,out,{packed,gather,fusion,native=false,data}={}){
  if(!memo)return false;
  const products=!fusion&&(node.op==="matmul"||node.op==="matmul_rows")?node.shape[0]*node.shape[1]*shapes[0][1]:0;
  return memo.before(id,node,args,shapes,out,{variant:fusion?["stream",fusion.masked]:[native?"wasm-native":"host",Boolean(packed),Boolean(gather)],
    cacheable:!fusion,products,values:data});
}
function executeTensorKernel(node,data,shapes,out,hardware,packed,gather,rowReuse){
  if(node.op==="matmul"){
    const [m,k]=shapes[0],n=node.shape[1];
    executeTensorRowReuse(data[0],out,m,k,n,(a,dest,rows)=>{
      if(packed)packedNativeTensorMatmul(data[1],a,dest,rows,k,n,hardware);
      else if(rows===m)kernel(node,data,shapes,dest,hardware);
      else kernel({...node,shape:[rows,n]},[a,data[1]],[[rows,k],shapes[1]],dest,hardware);
    },rowReuse);
  }else if(gather){
    const [table,indices]=data,width=node.shape[1];
    for(let i=0;i<indices.length;i++)readNativeTensorGGMLColumn(table,indices[i],out.subarray(i*width,(i+1)*width));
  }else kernel(node,data,shapes,out,hardware);
}
// Executable local placement uses only the actual installed engines.
// A host kernel can read mapped WASM views directly; SIMD itself needs
// operands and output in the same private linear memory. User-supplied
// costs rank these routes, but cannot manufacture a device capability.
function localPlacementEngines(model,caps){
  const linear=caps.supported.includes("wasm-simd"),result=[];
  for(const backend of caps.supported.filter(b=>b==="js"||b.startsWith("cpu-"))){
    const readDomains=linear?["host","linear"]:["host"];
    result.push({id:backend,backend,available:true,numericPolicy:model.numericPolicy,outputDomain:"host",readDomains});
    if(linear)result.push({id:backend+"@linear",backend,available:true,numericPolicy:model.numericPolicy,outputDomain:"linear",readDomains});
  }
  if(linear)result.push({id:"wasm-simd",backend:"wasm-simd",available:true,numericPolicy:model.numericPolicy,
    outputDomain:"linear",readDomains:["linear"]});
  return result;
}
function localPlacementEnvironment(caps){
  return hashObject({schema:"gs-code/local-tensor-placement-v1",runtime:nativeExecutionEnvironment(),host:tensorDispatchHost(caps).identity,
    supported:caps.supported,wasm:caps.portable?.moduleHash??null,threads:nativeTensorThreadBudget()??null,
    configuredThreads:process.env.GS_CODE_TENSOR_THREADS??null});
}
const placementMatmul=node=>node.op==="matmul"||node.op==="matmul_rows";
function localPlacementEligible(node,e){
  return e.backend==="js"||placementMatmul(node);
}
const placementProfileSchema="gs-code/local-tensor-placement-profile-v1",placementPage=65536;
const placementBytes=n=>{const b=product(n.shape)*4;if(!Number.isSafeInteger(b)||b<=0)fail("invalid placement extent");return b;};
function localPlacementInput(model,node,inputs,out){
  if(!Object.hasOwn(inputs,node.name))fail("missing input "+node.name);
  const source=inputs[node.name];
  if(residentParameters.has(source)){
    if(!sameShape(source.shape,node.shape))fail("parameter shape mismatch");
    out.set(parameterView(source));
  }else inputValue(source,out.length,node.name,out);
  return out;
}
// Shared dense admission for measured whole-graph batches. Use the same
// demand projection and decoder as the ordinary tensor executor.
export function createNativeTensorDenseAdmission(source,outputs){
  const model=compileNativeTensor(source),plan=choosePlan(model,outputs??model.outputs.map(o=>o.name),false,false),nodes=model.graph.nodes;
  const inputs=plan.order.filter(id=>nodes[id].op==="tensor-input").map(id=>({name:nodes[id].name,shape:nodes[id].shape,bytes:placementBytes(nodes[id])}));
  const outputBytes=[...new Set(plan.outputs.map(o=>o.node))].reduce((n,id)=>n+placementBytes(nodes[id]),0);
  const demand=immutablePlacement({inputs,outputs:plan.outputs.map(o=>o.name),inputBytes:inputs.reduce((n,i)=>n+i.bytes,0),outputBytes,
    hasContractions:plan.order.some(id=>placementMatmul(nodes[id]))});
  // Read each occurrence, but allocate only one owned snapshot per exact
  // value. Object identity is just a fast candidate lookup; equality is
  // established from the actual FP32 bytes, even for a reused object.
  function snapshotBatch(cases){
    return withParameterRead(()=>{
      if(!Array.isArray(cases)||!cases.length)fail("expected nonempty dense request batch");
      const snapshots=[],patterns=inputs.map(()=>[]),families=inputs.map(()=>new Map()),
        sources=inputs.map(()=>new WeakMap()),exceptional=inputs.map(()=>0),digest=createHash("sha256"),
        raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
      let inputBytes=0,repeated=false;
      for(const bindings of cases){
        localPlacementInputs(model,bindings);
        const admitted=[];
        for(const [j,n] of inputs.entries()){
          if(!Object.hasOwn(bindings,n.name))fail("missing input "+n.name);
          const source=bindings[n.name];let data,owned=false;
          if(residentParameters.has(source)){
            if(!sameShape(source.shape,n.shape))fail("parameter shape mismatch");
            data=parameterView(source);
          }else if(source instanceof Float32Array){
            if(source.length!==n.bytes/4)fail("wrong input length for "+n.name+": expected "+n.bytes/4);
            // Shared memory can change during hashing; first take the
            // same owned snapshot as the ordinary dense admission.
            if(source.buffer instanceof SharedArrayBuffer){data=new Float32Array(source);owned=true;}
            else data=source;
          }else{data=inputValue(source,n.bytes/4,n.name);owned=true;}
          const view=raw(data),object=source!==null&&typeof source==="object",
            prior=object?sources[j].get(source):undefined,family=families[j];
          let hit,id;
          if(prior&&raw(prior.data).equals(view)){hit=prior;id=prior.id;}
          else{
            id=createHash("sha256").update(view).digest("hex");
            let group=family.get(id);
            if(!group){group=[];family.set(id,group);}
            hit=group.find(g=>raw(g.data).equals(view));
            if(!hit){
              const copy=owned?data:new Float32Array(data);
              hit={index:snapshots.length,data:copy,id};group.push(hit);inputBytes+=copy.byteLength;
              // Keep exceptional input classes separate for cost reuse.
              const words=new Uint32Array(copy.buffer,copy.byteOffset,copy.length);
              let flags=exceptional[j];
              for(let i=0;i<words.length&&flags!==7;i++){
                const word=words[i];
                if((word&0x7f800000)===0x7f800000)flags|=(word&0x007fffff)?1:2;
                else if(word===0x80000000)flags|=4;
              }
              exceptional[j]=flags;
            }
          }
          if(object)sources[j].set(source,hit);
          if(hit.index!==snapshots.length)repeated=true;
          admitted.push([n.name,hit.data]);patterns[j].push(hit.index);digest.update(id);
        }
        snapshots.push(Object.fromEntries(admitted));
      }
      return {cases:snapshots,pattern:patterns,exceptional,content:digest.digest("hex"),inputBytes,repeated};
    });
  }
  return Object.freeze({demand,snapshotBatch});
}
function localPlacementInputs(model,inputs){
  if(!inputs||typeof inputs!=="object"||Array.isArray(inputs))fail("expected named inputs");
  const declared=new Set(model.inputs.map(x=>x.name));
  for(const name of Object.keys(inputs))if(!declared.has(name))fail("unknown input "+name);
}
function checkedLocalPlacementCapacity(bytes,name,max=Number.MAX_SAFE_INTEGER){
  if(!Number.isSafeInteger(bytes)||bytes<0||bytes>max)fail("invalid "+name+" capacity");
  return bytes;
}
function localPlacementPlan(source,{outputs,profile,kernelCosts,links,hostCapacityBytes=64*1024*1024,
  linearCapacityBytes=64*1024*1024,maxStates,resources=nativeResources,workspaceCapacityBytes=Number.MAX_SAFE_INTEGER}={}){
  const model=compileNativeTensor(source),caps=tensorBackendCapabilities(),engines=localPlacementEngines(model,caps);
  if(profile!==undefined){
    if(profile?.schema!==placementProfileSchema||profile.semanticHash!==model.semanticHash||
      profile.environment!==localPlacementEnvironment(caps))fail("incompatible local placement profile");
    if(kernelCosts!==undefined||links!==undefined)fail("select either measured profile or explicit placement costs");
    const {identity,...body}=profile;
    if(identity!==hashObject(body))fail("local placement profile identity mismatch");
    ({kernelCosts,links}=profile);outputs??=profile.outputs;
    linearCapacityBytes=Math.min(linearCapacityBytes,checkedLocalPlacementCapacity(profile.linearCapacityBytes,"calibrated linear",2**32));
  }
  if(!kernelCosts||!Array.isArray(links))fail("expected local placement costs");
  const domains=[{id:"host",capacityBytes:checkedLocalPlacementCapacity(hostCapacityBytes,"host")},
    {id:"linear",capacityBytes:checkedLocalPlacementCapacity(linearCapacityBytes,"linear",2**32)}],
    byEngine=new Map(engines.map(e=>[e.id,e])),costs={},nodes=model.graph.nodes,
    logical=choosePlan(model,outputs??model.outputs.map(o=>o.name),false,false);
  for(const id of logical.order){
    const node=nodes[id];if(node.op==="tensor-input")continue;
    if(!Array.isArray(kernelCosts[id]))fail("missing local kernel choices "+id);
    const choices=kernelCosts[id].filter(c=>byEngine.has(c?.engine)&&localPlacementEligible(node,byEngine.get(c.engine)));
    if(!choices.length)fail("no eligible local kernel "+id);
    if(choices.some(c=>(c.scratchBytes??0)!==0))fail("local dense kernels do not accept external scratch");
    costs[id]=choices;
  }
  checkedLocalPlacementCapacity(workspaceCapacityBytes,"workspace");
  const inputDomains=Object.fromEntries(model.inputs.map(i=>[i.name,"host"])),
    outputBytes=[...new Set(logical.outputs.map(o=>o.node))].reduce((n,id)=>n+placementBytes(nodes[id]),0),
    layoutsByActions=new WeakMap();
  // Lower every promising terminal candidate through the same verified
  // physical allocator. Logical peak is only a lower bound on the actual
  // arena sizes and WASM page rounding; the shared RAM quote decides fit.
  function evaluate(candidate,problem){
    const lowerBound=candidate.peakBytes.host+Math.ceil(candidate.peakBytes.linear/placementPage)*placementPage+outputBytes;
    if(!Number.isSafeInteger(lowerBound)||lowerBound>workspaceCapacityBytes||
      !quoteNativeWorkspace(resources,lowerBound).feasible)return;
    let lowered;
    try{lowered=lower(candidate,problem);}
    catch(error){
      if(String(error.message).endsWith("arena capacity exceeded"))return;
      throw error;
    }
    const bytes=lowered.local.workspaceBytes;
    if(bytes>workspaceCapacityBytes)return;
    const quote=quoteNativeWorkspace(resources,bytes);
    if(!quote.feasible)return;
    lowered.local.workspaceQuote=quote;
    layoutsByActions.set(candidate.actions,lowered);
    return quote.evictedUtilityNs;
  }
  function lower(candidate,problem){
  const trace=traceNativeDevicePlacement(problem,candidate),live=new Map(),instructions=[];
  const region=new Map(domains.map(d=>[d.id,{allocator:createStorageArena({alignment:4,capacity:d.capacityBytes}),objects:[],placements:[]}]));
  const key=(id,domain)=>JSON.stringify([id,domain]),get=(id,domain)=>{
    const r=live.get(key(id,domain));if(!r)fail("invalid lowered residency");return r;
  };
  for(const [tick,event] of trace.events.entries()){
    const {kind,id,domain}=event;
    if(kind==="allocate"){
      const r=region.get(domain),offset=r.allocator.allocate(event.bytes),record={
        id:JSON.stringify([id,domain,tick]),bytes:event.bytes,start:tick,end:trace.events.length+1};
      r.objects.push(record);r.placements.push({id:record.id,offset});
      const value={domain,offset,bytes:event.bytes,record};live.set(key(id,domain),value);
    }else if(kind==="release"){
      const value=get(id,domain);value.record.end=tick;
      region.get(domain).allocator.release(value.offset,value.bytes);live.delete(key(id,domain));
    }else if(kind==="copy")instructions.push({kind,from:get(id,event.from),to:get(id,event.to)});
    else if(kind==="input")instructions.push({kind,node:nodes[Number(id)],out:get(id,domain)});
    else if(kind==="kernel")instructions.push({kind,node:nodes[Number(id)],engine:byEngine.get(event.engine),
      reads:event.reads.map(r=>({node:nodes[Number(r.id)],value:get(r.id,r.domain)})),out:get(id,domain)});
    else if(kind==="export")instructions.push({kind,output:logical.outputs[event.index],value:get(id,domain)});
    else fail("unsupported local placement event "+kind);
  }
  const layouts=Object.fromEntries([...region].map(([domain,r])=>[domain,{
    bytes:r.allocator.byteLength,evidence:verifyStorageLifetimes(r.objects,r.placements,{alignment:4,capacity:r.allocator.byteLength})}]));
  const reservedLinearBytes=Math.ceil(layouts.linear.bytes/placementPage)*placementPage,
    arenaBytes=layouts.host.bytes+reservedLinearBytes;
  if(!Number.isSafeInteger(arenaBytes+outputBytes))fail("local workspace extent overflow");
  return {instructions,local:{environment:localPlacementEnvironment(caps),layouts,
    arenaBytes,reservedLinearBytes,outputBytes,workspaceBytes:arenaBytes+outputBytes,
    scope:"actual host/linear backing, distinct logical domains share physical RAM; excludes caller inputs, JS object heap and allocator overhead"}};
  }
  const plan=planNativeTensorDevices(model,{outputs,domains,engines,links:structuredClone(links),inputDomains,
    outputDomain:"host",kernelCosts:structuredClone(costs),maxStates},evaluate);
  if(plan.status!=="planned")return {model,plan};
  const lowered=layoutsByActions.get(plan.actions);
  if(!lowered)fail("missing verified local layout");
  return {model,instructions:lowered.instructions,plan:{...plan,local:lowered.local}};
}
// Explicit measurement on representative dense bindings. Each candidate
// uses the very same canonical kernel as execution; a failed bit comparison
// excludes that route. Transfer receipts are measured at exact graph extents.
// No tuning runs implicitly on a production request.
export function calibrateNativeTensorLocalPlacement(source,inputs,{outputs,samples=5,
  linearCapacityBytes=64*1024*1024,resources=nativeResources}={}){
  return withParameterRead(()=>{
    if(!Number.isSafeInteger(samples)||samples<3||samples>31)fail("invalid local placement sample count");
    checkedLocalPlacementCapacity(linearCapacityBytes,"linear",2**32);
    const model=compileNativeTensor(source),caps=tensorBackendCapabilities(),engines=localPlacementEngines(model,caps),
      nodes=model.graph.nodes,plan=choosePlan(model,outputs??model.outputs.map(o=>o.name),false,false),
      sizes=new Set(plan.order.map(id=>placementBytes(nodes[id]))),bytes=id=>placementBytes(nodes[id]);
    localPlacementInputs(model,inputs);
    const maxValue=[...sizes].reduce((a,b)=>Math.max(a,b),0);
    // One bounded linear scratch area suffices for sequential calibration
    // of every demanded operation. No replica of the entire graph.
    let linearBytes=0;
    if(caps.supported.includes("wasm-simd")){
      for(const id of plan.order){
        const node=nodes[id];
        if(node.op==="tensor-input")continue;
        const total=bytes(id)+[...new Set(node.args)].reduce((n,a)=>n+bytes(a),0);
        if(total<=linearCapacityBytes)linearBytes=Math.max(linearBytes,total);
        else if(bytes(id)<=linearCapacityBytes)linearBytes=Math.max(linearBytes,bytes(id));
      }
      for(const n of sizes)if(n<=linearCapacityBytes)linearBytes=Math.max(linearBytes,n);
    }
    // The calibration uses ordinary immutable reference values and frees
    // them at their last use. Reserve a conservative full-graph bound
    // plus reusable candidate and transfer scratch, not hidden RSS claims.
    const referenceBytes=plan.order.reduce((n,id)=>n+bytes(id),0),
      workspaceBytes=referenceBytes+maxValue+Math.ceil(linearBytes/placementPage)*placementPage;
    if(!Number.isSafeInteger(workspaceBytes))fail("placement calibration workspace overflow");
    const lease=reserveNativeWorkspace(resources,"tensor-placement-calibration",workspaceBytes);
    if(lease.status!=="reserved")fail("local placement calibration workspace unavailable: "+lease.reason);
    try{
      const linear=linearBytes?createTensorBackend("wasm-simd",{arenaBytes:linearBytes}):undefined,
        reference=createTensorBackend("js"),hardware=new Map([["js",reference]]),
        values=new Map(),uses=plan.uses.slice(),kernelCosts={},rejected=[],links=[],median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)],
        scratch=new Float32Array(maxValue/4);
      const bits=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
      let checkedValues=0,measuredKernels=0;
      for(const id of plan.order){
        const node=nodes[id],expected=new Float32Array(product(node.shape));
        if(node.op==="tensor-input"){
          values.set(id,localPlacementInput(model,node,inputs,expected));continue;
        }
        const args=node.args.map(a=>values.get(a)),shapes=node.args.map(a=>nodes[a].shape);
        kernel(node,args,shapes,expected,reference);
        const offsets=new Map();let used=0;
        for(const a of node.args)if(!offsets.has(a)){offsets.set(a,used);used+=bytes(a);}
        const total=used+bytes(id),simd=linear&&total<=linearBytes,
          mapped=linear&&bytes(id)<=linearBytes;
        const linearArgs=simd?node.args.map(a=>linear.view(offsets.get(a),bytes(a)/4)):undefined;
        if(simd)for(let i=0;i<args.length;i++)linearArgs[i].set(args[i]);
        const linearOut=mapped?linear.view(simd?used:0,expected.length):undefined,
          hostOut=scratch.subarray(0,expected.length),candidates=[];
        for(const e of engines){
          if(!localPlacementEligible(node,e)||e.outputDomain==="linear"&&!mapped||e.backend==="wasm-simd"&&!simd)continue;
          let h=hardware.get(e.backend);
          if(!h){h=e.backend==="wasm-simd"?linear:createTensorBackend(e.backend);hardware.set(e.backend,h);}
          candidates.push({e,h,args:e.backend==="wasm-simd"?linearArgs:args,
            out:e.outputDomain==="linear"?linearOut:hostOut,times:[],valid:true});
        }
        function trial(c,record){
          if(!c.valid)return;
          const t=performance.now();c.out.fill(0);kernel(node,c.args,shapes,c.out,c.h);
          const ns=Math.max(1,(performance.now()-t)*1e6);
          checkedValues+=expected.length;
          if(!bits(expected).equals(bits(c.out))){c.valid=false;rejected.push({node:id,engine:c.e.id,reason:"raw-f32-mismatch"});return;}
          if(record)c.times.push(ns);
        }
        for(const c of candidates)for(let i=0;i<2;i++)trial(c,false);
        for(let i=0;i<samples;i++)for(let j=0;j<candidates.length;j++)trial(candidates[(i+j)%candidates.length],true);
        kernelCosts[id]=candidates.filter(c=>c.valid&&c.times.length===samples)
          .map(c=>({engine:c.e.id,computeNs:median(c.times)}));
        if(!kernelCosts[id].length)fail("no exact measured local kernel "+id);
        measuredKernels+=kernelCosts[id].length;values.set(id,expected);
        for(const a of node.args)if(--uses[a]===0)values.delete(a);
      }
      if(linear){
        const directions=[{from:"host",to:"linear",latencyNs:0,nsPerByte:0,extents:[]},
          {from:"linear",to:"host",latencyNs:0,nsPerByte:0,extents:[]}];
        for(const n of [...sizes].sort((a,b)=>a-b)){
          if(n>linearBytes)continue;
          const a=scratch.subarray(0,n/4),b=linear.view(0,n/4),times=[[],[]];
          a.fill(1.25);b.fill(-3.5);
          for(let i=0;i<samples+2;i++)for(let j=0;j<2;j++){
            const direction=(i+j)%2,src=direction?b:a,dest=direction?a:b,start=performance.now();
            dest.set(src);const ns=Math.max(1,(performance.now()-start)*1e6);
            if(i>=2)times[direction].push(ns);
            if(!bits(dest).equals(bits(src)))fail("local placement calibration copy mismatch");
          }
          directions.forEach((d,i)=>d.extents.push({bytes:n,ns:median(times[i])}));
        }
        // Unknown extents are not a zero-cost copy. The calibrated
        // profile's graph and linear capacity are fixed; retain a
        // conservative measured-rate extrapolation for smaller plans.
        for(const d of directions){
          d.nsPerByte=d.extents.reduce((v,x)=>Math.max(v,x.ns/x.bytes),0);
          links.push(d);
        }
      }
      const body={schema:placementProfileSchema,semanticHash:model.semanticHash,
        environment:localPlacementEnvironment(caps),linearCapacityBytes,outputs:plan.outputs.map(o=>o.name),
        kernelCosts,links,samples,measuredKernels,checkedValues,rejected,workspaceBytes,
        scope:"warmed paired local kernel timings on supplied values; raw FP32 equality per trial; exact-size copies; no claim of universal speed or GPU support"};
      return immutablePlacement({...body,identity:hashObject(body)});
    }finally{lease.release();}
  });
}

export function planNativeTensorLocalPlacement(source,options){return localPlacementPlan(source,options).plan;}
function immutablePlacement(value){
  if(value&&typeof value==="object"&&!Object.isFrozen(value)){
    for(const child of Object.values(value))immutablePlacement(child);
    Object.freeze(value);
  }
  return value;
}
export function prepareNativeTensorLocalPlacement(source,{resources=nativeResources,...options}={}){
  const config=structuredClone(options);
  let active=localPlacementPlan(source,{...config,resources});
  if(active.plan.status!=="planned")fail("no local device placement found");
  immutablePlacement(active.plan);
  function run(inputs,{outputFormat="json"}={}){
  return withParameterRead(()=>{
    if(!["json","f32"].includes(outputFormat))fail("invalid tensor output format");
    if(active.plan.local.environment!==localPlacementEnvironment(tensorBackendCapabilities()))fail("local placement execution environment changed");
    localPlacementInputs(active.model,inputs);
    let quote=quoteNativeWorkspace(resources,active.plan.local.workspaceBytes),replanned=false;
    // Reconsider a prepared route if its shared RAM opportunity cost
    // increased or it no longer fits. No repeated measurement.
    const prior=active.plan.local.workspaceQuote,
      moreHeadroom=quote.budget!==undefined&&prior.budget!==undefined&&
        quote.budget-quote.accountedBytes>prior.budget-prior.accountedBytes;
    if(!quote.feasible||quote.evictedUtilityNs!==prior.evictedUtilityNs||
      moreHeadroom&&active.plan.physicalSelection.evaluated>1){
      const alternative=localPlacementPlan(active.model,{...config,resources});
      if(alternative.plan.status!=="planned")fail("no local device placement fits current workspace");
      immutablePlacement(alternative.plan);active=alternative;replanned=true;
    }
    const {model,instructions,plan}=active,
      bytes=plan.local.arenaBytes+(outputFormat==="f32"?plan.local.outputBytes:0),
      lease=reserveNativeWorkspace(resources,"tensor-placement-workspace",bytes,
        {maxEvictedUtilityNs:plan.local.workspaceQuote.evictedUtilityNs});
    if(lease.status!=="reserved")fail("local placement workspace unavailable: "+lease.reason);
    try{
      const host=new ArrayBuffer(plan.local.layouts.host.bytes),
        linear=plan.local.layouts.linear.bytes?createTensorBackend("wasm-simd",{arenaBytes:plan.local.layouts.linear.bytes}):undefined,
        hardware=new Map(),views=new Map(),result=[],exported=new Map();
      const view=r=>{
        let data=views.get(r);
        if(!data){
          data=r.domain==="host"?new Float32Array(host,r.offset,r.bytes/4):linear.view(r.offset,r.bytes/4);
          views.set(r,data);
        }
        return data;
      };
      let copyBytes=0,inputBytes=0,outputBytes=0,kernelCalls=0;
      const started=performance.now();
      for(const op of instructions){
        if(op.kind==="input"){
          const out=view(op.out);localPlacementInput(model,op.node,inputs,out);inputBytes+=out.byteLength;
        }else if(op.kind==="copy"){
          const out=view(op.to);out.set(view(op.from));copyBytes+=out.byteLength;
        }else if(op.kind==="kernel"){
          let engine=hardware.get(op.engine.backend);
          if(!engine){engine=op.engine.backend==="wasm-simd"?linear:createTensorBackend(op.engine.backend);hardware.set(op.engine.backend,engine);}
          const out=view(op.out);out.fill(0);
          // The canonical dense kernel, not a new numerical interpreter.
          kernel(op.node,op.reads.map(r=>view(r.value)),op.reads.map(r=>r.node.shape),out,engine);kernelCalls++;
        }else{
          let data=exported.get(op.output.node);
          if(!data){
            const value=view(op.value);
            data=outputFormat==="json"?Array.from(value,encodeNumber):value.slice();
            if(outputFormat==="f32")outputBytes+=value.byteLength;
            exported.set(op.output.node,data);
          }
          result.push([op.output.name,{type:"f32",shape:model.graph.nodes[op.output.node].shape,data}]);
        }
      }
      if(copyBytes!==plan.transferBytes)fail("local placement transfer receipt mismatch");
      return {schema:"gs-code/native-tensor-execution-v1",semanticHash:model.semanticHash,outputs:Object.fromEntries(result),
        metrics:{kernelCalls,devicePlacement:{...plan.local,placementHash:plan.evidence.placementHash,actions:plan.actions,replanned,
          transferBytes:copyBytes,inputImportBytes:inputBytes,outputCopyBytes:outputBytes,estimatedNs:plan.estimatedNs,
          wallMs:performance.now()-started,workspace:lease.quote,
          hardware:Object.fromEntries([...hardware].map(([id,h])=>[id,h.report()]))}}};
    }finally{lease.release();}
  });
  }
  return Object.freeze({describe:()=>active.plan,run});
}
export function runNativeTensorLocalPlacement(source,inputs,{outputFormat="json",...options}={}){
  return prepareNativeTensorLocalPlacement(source,options).run(inputs,{outputFormat});
}

// Ownership is per execution. No input mutation, stale activation cache or
// hidden numerical reassociation. A buffer may transfer only at its last
// use and only into an element-local or row-local operation of equal shape.
export function runNativeTensor(source,inputs,options){
  return withParameterRead(()=>runNativeTensorRead(source,inputs,options));
}
function runNativeTensorRead(source,inputs,{outputs,reuseBuffers=true,fuseAttention=reuseBuffers?"auto":false,backend="auto",directPackedWeights=reuseBuffers,outputFormat="json",reuseRows=reuseBuffers,memo}={}){
  if(typeof reuseRows!=="boolean")fail("invalid exact row reuse option");
  const model=compileNativeTensor(source),{nodes}=model.graph;
  if(!inputs||typeof inputs!=="object"||Array.isArray(inputs))fail("expected named inputs");
  if(!["json","f32"].includes(outputFormat))fail("invalid tensor output format");
  const declared=new Set(model.inputs.map(x=>x.name));
  for(const name of Object.keys(inputs))if(!declared.has(name))fail("unknown input "+name);
  const requested=outputs??model.outputs.map(o=>o.name),packed=new Map(),resident=new Map();
  // Only demanded bindings are decoded or validated. Packing is explicit;
  // the same f32 graph may be bound to dense or compact decoded values.
  for(const id of choosePlan(model,requested,reuseBuffers,false).order){
    const node=nodes[id];if(node.op!=="tensor-input"||!Object.hasOwn(inputs,node.name))continue;
    const source=inputs[node.name];
    if(residentParameters.has(source)){
      if(!sameShape(source.shape,node.shape))fail("resident parameter shape mismatch for "+node.name);
      resident.set(id,source);continue;
    }
    const weight=resolveNativeTensorWeight(source);
    if(weight){if(!sameShape(weight.shape,node.shape))fail("packed input shape mismatch for "+node.name);packed.set(id,weight);}
  }
  const packedPlan=directPackedWeights?packed:undefined;
  let plan=choosePlan(model,requested,reuseBuffers,fuseAttention,packedPlan);
  const uniqueWeights=new Set(packed.values());
  const packedWeightBytes=[...uniqueWeights].reduce((s,w)=>s+w.storageBytes,0),denseEquivalentWeightBytes=[...uniqueWeights].reduce((s,w)=>s+w.denseBytes,0);
  let vectorProducts=0;
  if(backend==="auto")for(const id of plan.order){
    const node=nodes[id],fusion=plan.fusions.get(id);
    if(fusion){
      const [q,k,v]=fusion.args.map(a=>nodes[a].shape),[m,d]=q,[n]=k,dv=v[1];
      vectorProducts+=m*n*(d-d%4+dv-dv%4);
    }else if(node.op==="matmul_rows"){
      const [m,n]=node.shape,k=nodes[node.args[0]].shape[1];
      vectorProducts+=m*n*(k-k%4);
    }else if(node.op==="matmul"&&!plan.directPacked?.has(node.args[1])){
      const [m,n]=node.shape,k=nodes[node.args[0]].shape[1];
      vectorProducts+=m*k*(n-n%4);
    }
  }
  const effective=selectTensorExecutionBackend(backend,{vectorProducts,arenaUpperBytes:plan.cost.allocatedBytes+32*plan.order.length});
  let layout,hardware;
  if(isTensorLinearBackend(effective)){
    layout=planNativeTensorSimdArena(nodes,plan,reuseBuffers,transferCandidate);
    try{hardware=createTensorBackend(effective,{arenaBytes:layout.byteLength,requested:backend});}
    catch(e){if(backend!=="auto"||!(e instanceof RangeError))throw e;layout=undefined;hardware=createTensorBackend("js");}
  }else hardware=createTensorBackend(effective);
  // WASM owns a separate linear memory, so its dense parameters are copied
  // into that arena. Host backends borrow their immutable buffers directly.
  if(!layout&&resident.size)plan=choosePlan(model,requested,reuseBuffers,fuseAttention,packedPlan,new Set(resident.keys()));
  const direct=plan.directPacked??new Set(),readOnly=plan.readOnly??new Set();
  const values=new Map(),uses=plan.uses.slice(),operations={},rowReuse=reuseRows?{}:undefined,memoRun=tensorMemoRun(memo,hardware,reuseRows);
  const buffer=(id,clear=false)=>layout?hardware.view(layout.offsets.get(id),product(nodes[id].shape),clear):new Float32Array(product(nodes[id].shape));
  let allocatedBytes=0,liveBytes=0,peakLiveBytes=0,inPlaceReuses=0,kernelCalls=0,matmulScalarProducts=0,fusedAttention=0,packedMatmulCalls=0,parameterCopyBytes=0,parameterOutputCopyBytes=0;
  const allocate=value=>{
    allocatedBytes+=value.byteLength;liveBytes+=value.byteLength;
    peakLiveBytes=Math.max(peakLiveBytes,liveBytes);return value;
  };
  for(const id of plan.order){
    const node=nodes[id],fusion=plan.fusions.get(id),args=fusion?.args??node.args??[];
    if(node.op==="tensor-input"){
      if(!Object.hasOwn(inputs,node.name))fail("missing input "+node.name);
      if(readOnly.has(id))values.set(id,parameterView(resident.get(id)));
      else if(resident.has(id)){
        const source=parameterView(resident.get(id)),dest=buffer(id);dest.set(source);
        parameterCopyBytes+=dest.byteLength;values.set(id,allocate(dest));
      }else if(direct.has(id))values.set(id,packed.get(id));
      else if(packed.has(id))values.set(id,allocate(decodeNativeTensorWeights(packed.get(id),buffer(id))));
      else values.set(id,allocate(inputValue(inputs[node.name],product(node.shape),node.name,buffer(id))));
      memoRun?.bind(id,node.shape,values.get(id),resident.get(id)??packed.get(id));continue;
    }
    const frequencies=new Map();for(const arg of args)frequencies.set(arg,(frequencies.get(arg)??0)+1);
    const transfer=transferCandidate(nodes,id,args,uses,reuseBuffers,fusion,readOnly);
    const out=transfer===undefined?allocate(buffer(id,true)):values.get(transfer);
    if(transfer!==undefined)inPlaceReuses++;
    const data=args.map(arg=>values.get(arg)),shapes=args.map(arg=>nodes[arg].shape),
      packedOp=node.op==="matmul"&&direct.has(args[1]),gather=node.op==="gather_columns"&&direct.has(args[0]),
      hit=tensorMemoBefore(memoRun,id,node,args,shapes,out,{packed:packedOp,gather,fusion,data});
    if(fusion){
      const scratch=layout?hardware.view(layout.scratch.get(id),shapes[1][0]):undefined;
      matmulScalarProducts+=streamAttention(data,shapes,out,allocate,a=>{liveBytes-=a.byteLength;},fusion.masked,hardware,scratch);
      fusedAttention++;operations.stream_attention=(operations.stream_attention??0)+1;
    }else{
      if(!hit){
        executeTensorKernel(node,data,shapes,out,hardware,packedOp,gather,rowReuse);
        memoRun?.after(id,out);
        if(packedOp)packedMatmulCalls++;
      }
      operations[node.op]=(operations[node.op]??0)+1;
      if(node.op==="matmul"||node.op==="matmul_rows")matmulScalarProducts+=node.shape[0]*node.shape[1]*nodes[args[0]].shape[1];
    }
    kernelCalls++;
    for(const [arg,count] of frequencies){
      uses[arg]-=count;
      if(uses[arg]===0){
        if(arg!==transfer&&!direct.has(arg)&&!readOnly.has(arg))liveBytes-=values.get(arg).byteLength;
        values.delete(arg);
      }
    }
    values.set(id,out);
  }
  const exported=new Map();
  const result=Object.fromEntries(plan.outputs.map(({name,node})=>{
    let data=values.get(node);
    if(outputFormat==="json")data=Array.from(data,encodeNumber);
    else if(readOnly.has(node)){
      if(!exported.has(node)){exported.set(node,data.slice());parameterOutputCopyBytes+=data.byteLength;}
      data=exported.get(node);
    }
    return [name,{type:"f32",shape:nodes[node].shape,data}];
  }));
  const residentBytes=[...new Set(resident.values())].reduce((sum,p)=>sum+p.storageBytes,0);
  return {schema:"gs-code/native-tensor-execution-v1",semanticHash:model.semanticHash,outputs:result,
    metrics:{reachableNodes:plan.order.length,kernelCalls:kernelCalls-(memoRun?.hits??0),operations,
      matmulScalarProducts:matmulScalarProducts-(rowReuse?.scalarProductsEliminated??0)-(memoRun?.scalarProductsEliminated??0),
      ...(memoRun?{memo:memoRun.finish()}:{}),...(rowReuse?.kernels?{rowReuse}:{}),allocatedBytes,peakLiveBytes,inPlaceReuses,fusedAttention,
      estimated:plan.cost,hardware:hardware.report(),...(resident.size?{residentParameters:{storageBytes:residentBytes,borrowedInputs:readOnly.size,copiedInputs:resident.size-readOnly.size,parameterCopyBytes,parameterOutputCopyBytes,workingSetBytes:residentBytes+peakLiveBytes+packedWeightBytes}}:{}),...(packed.size?{packedWeights:{storageBytes:packedWeightBytes,denseEquivalentBytes:denseEquivalentWeightBytes,directInputs:direct.size,materializedInputs:packed.size-direct.size,matmulCalls:packedMatmulCalls,peakWorkingSetBytes:peakLiveBytes+packedWeightBytes,identities:[...uniqueWeights].map(w=>w.identity)}}:{}),accounting:"owned f32 tensor buffers only; excludes host heap, input/output JSON and allocator/GC overhead"}};
}

// Bind immutable parameters once, lower the demanded DAG to a fixed sequence
// of buffer-addressed operations, and reuse one arena across executions with
// the same shape and storage classes. The numerical kernels and last-use
// decisions are shared with the dynamic reference scheduler above.
const preparedWorkspaces=new WeakMap(),preparedExecutions=new WeakMap(),wasmResidencies=new WeakMap();
const wasmPageBytes=65536;
function residencyReport(region){
  return {schema:"gs-code/native-tensor-wasm-residency-v1",identity:region.identity,
    uniqueParameters:region.records.size,deviceParameterBytes:region.parameterBytes,
    parameterRegionBytes:region.base,initialUploadBytes:region.parameterBytes,
    storageMode:region.storageMode,sharedParameterBytes:region.storageMode==="shared"?region.parameterBytes:0,
    replicaParameterBytes:region.storageMode==="shared"?0:region.parameterBytes,
    scratchHighWaterBytes:region.scratchHighWaterBytes,reservedBytes:region.memory.buffer.byteLength,
    layoutHash:region.evidence.layoutHash};
}
// Physical accounting follows actual immutable backing records, not semantic
// identities alone. Multiple handles may refer to one WASM extent.
export function describeNativeTensorParameterStorage(parameters){
  if(!Array.isArray(parameters))fail("expected parameter handles");
  const handles=new Set(parameters),host=new Set(),regions=new Map(),packed=new Set();
  let logicalParameterBytes=0,hostDenseBytes=0,wasmDenseBytes=0,packedBytes=0;
  for(const p of handles){
    const record=residentParameters.get(p);
    if(record){
      logicalParameterBytes+=p.storageBytes;
      if(record.region){
        let offsets=regions.get(record.region);
        if(!offsets){offsets=new Set();regions.set(record.region,offsets);}
        if(!offsets.has(record.offset)){offsets.add(record.offset);wasmDenseBytes+=p.storageBytes;}
      }else if(!host.has(record.data)){
        host.add(record.data);hostDenseBytes+=record.data.byteLength;
      }
    }else if(p&&resolveNativeTensorWeight(p)===p){
      logicalParameterBytes+=p.storageBytes;
      if(!packed.has(p)){packed.add(p);packedBytes+=p.storageBytes;}
    }else fail("expected immutable parameter handle");
  }
  const canonicalPayloadBytes=hostDenseBytes+wasmDenseBytes+packedBytes;
  return {logicalParameterBytes,canonicalPayloadBytes,hostDenseBytes,wasmDenseBytes,packedBytes,
    deduplicatedBytes:logicalParameterBytes-canonicalPayloadBytes,hostAllocations:host.size,
    wasmAllocations:[...regions.values()].reduce((n,o)=>n+o.size,0),
    primaryRegions:regions.size,primaryRegionReservedBytes:[...regions.keys()].reduce((n,r)=>n+r.memory.buffer.byteLength,0),
    scope:"Primary immutable payloads of supplied handles; excludes separate replica pools, transient arrays and process overhead."};
}
// Immutable content-addressed parameters are uploaded once. Packed weights
// stay in their original storage class; this pool never expands them.
function planWasmParameterPlacement(parameters,storage){
  if(!Array.isArray(parameters)||!tensorBackendCapabilities().portable.available)fail("expected parameters and available WASM SIMD");
  if(!["auto","replicated"].includes(storage))fail("invalid WASM parameter placement");
  const unique=new Map(),aliases=new Map(),existing=new Set();
  // Snapshot the collection before inspecting its physical locations.
  const requested=Array.from(parameters);
  for(const p of requested){
    if(residentParameters.has(p)){
      unique.set(p.identity,p);
      if(!aliases.has(p.identity))aliases.set(p.identity,new Set());
      aliases.get(p.identity).add(p);
      const region=residentParameters.get(p).region;
      if(region)existing.add(region);
    }else if(!p||resolveNativeTensorWeight(p)!==p)fail("expected immutable parameter handle");
  }
  // Existing shared regions cannot be arbitrarily merged: live compiled
  // scratch addresses are fixed. Reuse a compatible region; otherwise leave
  // its primary records intact and use an explicitly reported replica.
  if(storage==="auto"&&existing.size===1){
    const [region]=existing;
    if([...unique.keys()].every(id=>region.records.has(id))){
      const report={schema:"gs-code/native-wasm-parameter-placement-v1",decision:"reuse",reason:"compatible-primary-region",
        requestedDenseBytes:[...unique.values()].reduce((n,p)=>n+p.storageBytes,0),parameterRegionBytes:region.base,
        parameterUploadBytes:0,replicaParameterBytes:0,additionalReservedBytes:0,
        regionReservedBytes:region.memory.buffer.byteLength};
      return {unique,aliases,region,report};
    }
  }
  const storageMode=storage==="auto"&&existing.size===0?"shared":"replicated";
  const allocator=createStorageArena({alignment:16,capacity:2**32}),records=new Map(),objects=[],placements=[];
  let parameterBytes=0;
  for(const [identity,p] of [...unique].sort(([a],[b])=>a.localeCompare(b))){
    const offset=allocator.allocate(p.storageBytes);
    records.set(identity,{offset,bytes:p.storageBytes});
    objects.push({id:identity,bytes:p.storageBytes,start:0,end:1});placements.push({id:identity,offset});
    parameterBytes+=p.storageBytes;
  }
  const base=allocator.byteLength,evidence=verifyStorageLifetimes(objects,placements,{alignment:16,capacity:base}),
    reservedBytes=Math.ceil(base/wasmPageBytes)*wasmPageBytes;
  const report={schema:"gs-code/native-wasm-parameter-placement-v1",decision:storageMode,
    reason:storage==="replicated"?"explicit-replica":storageMode==="shared"?"new-primary-region":"incompatible-primary-regions",
    requestedDenseBytes:parameterBytes,parameterRegionBytes:base,parameterUploadBytes:parameterBytes,
    replicaParameterBytes:storageMode==="replicated"?parameterBytes:0,
    additionalReservedBytes:reservedBytes,regionReservedBytes:reservedBytes};
  return {unique,aliases,records,base,evidence,parameterBytes,storageMode,report};
}
export function planNativeTensorWasmResidency(parameters,{storage="auto"}={}){
  return planWasmParameterPlacement(parameters,storage).report;
}
export function acquireNativeTensorWasmResidency(parameters,{storage="auto"}={}){
  if(activeParameterReads)fail("reentrant WASM parameter placement during tensor read");
  const plan=planWasmParameterPlacement(parameters,storage),{unique,aliases,report}=plan;
  if(plan.region){
    const region=plan.region;
    for(const [id,handles] of aliases){
      const record=region.records.get(id),location={region,offset:record.offset};
      for(const p of handles)residentParameters.set(p,location);
    }
    return {residency:region.handle,placement:report};
  }
  const {records,base,evidence,parameterBytes,storageMode}=plan;
  const memory=new WebAssembly.Memory({initial:Math.ceil(base/wasmPageBytes),maximum:65536});
  // Complete every allocation and upload before publishing new primary
  // locations. Failed allocation leaves all original handles unchanged.
  for(const [id,p] of unique){const r=records.get(id);new Float32Array(memory.buffer,r.offset,r.bytes/4).set(parameterView(p));}
  const region={identity:hashObject({schema:"gs-code/native-tensor-wasm-residency-v1",layoutHash:evidence.layoutHash}),
    memory,records,base,evidence,parameterBytes,storageMode,scratchHighWaterBytes:0,workspaces:new WeakMap(),busy:false};
  const handle=Object.freeze({describe:()=>residencyReport(region)});
  region.handle=handle;
  if(storageMode==="shared")for(const [id,handles] of aliases){
    const record=records.get(id);
    // All passed equal-content handles now resolve the same allocation.
    const location={region,offset:record.offset};
    for(const p of handles)residentParameters.set(p,location);
  }
  wasmResidencies.set(handle,region);return {residency:handle,placement:report};
}
export function createNativeTensorWasmResidency(parameters,options){return acquireNativeTensorWasmResidency(parameters,options).residency;}
function ensureResidentScratch(region,bytes){
  if(region.busy)fail("reentrant WASM resident preparation");
  const required=region.base+bytes;
  if(!Number.isSafeInteger(required)||required>2**32)fail("WASM resident arena capacity exceeded");
  const pages=Math.ceil(required/wasmPageBytes),current=region.memory.buffer.byteLength/wasmPageBytes;
  if(pages>current){
    if(activeParameterReads)fail("cannot grow WASM storage during active tensor read");
    region.memory.grow(pages-current);
  }
  region.scratchHighWaterBytes=Math.max(region.scratchHighWaterBytes,bytes);
}
const workReservedBytes=work=>work.region?work.region.memory.buffer.byteLength:work.reservedBytes;
function buildPreparedWorkspace(model,plan,effective,reuseBuffers,region){
  const {nodes}=model.graph,layout=planNativeTensorSimdArena(nodes,plan,reuseBuffers,transferCandidate),scratchBytes=layout.byteLength;
  if(region){
    ensureResidentScratch(region,scratchBytes);
    layout.residentBase=region.base;layout.residentIds=plan.order.filter(id=>plan.readOnly?.has(id));
    for(const locations of [layout.offsets,layout.scratch])for(const [id,offset] of locations)locations.set(id,offset+region.base);
    layout.byteLength+=region.base;
  }
  const wasm=isTensorLinearBackend(effective),arena=wasm?undefined:new ArrayBuffer(layout.byteLength),
    persistentHardware=wasm?createTensorBackend(effective,{arenaBytes:layout.byteLength,wasmMemory:region?.memory}):undefined;
  const view=(offset,count)=>wasm?persistentHardware.view(offset,count):new Float32Array(arena,offset,count);
  const values=new Array(nodes.length),inputs=[],instructions=[],uses=plan.uses.slice(),operations={};
  const owners=new Map(),objects=[],placements=[];
  const addLifetime=(id,bytes,start,offset,end=plan.order.length+1)=>{
    const record={id:String(id),bytes,start,end};objects.push(record);placements.push({id:record.id,offset});return {record,offset};
  };
  const direct=plan.directPacked??new Set(),readOnly=plan.readOnly??new Set();
  let inPlaceReuses=0,matmulScalarProducts=0,packedMatmulCalls=0,fusedAttention=0;
  for(let tick=0;tick<plan.order.length;tick++){
    const id=plan.order[tick],node=nodes[id],size=product(node.shape),offset=layout.offsets.get(id);
    if(!direct.has(id)&&!readOnly.has(id))values[id]=view(offset,size);
    if(node.op==="tensor-input"){
      if(values[id])owners.set(id,addLifetime(id,size*4,tick,offset));
      inputs.push({id,name:node.name,size});continue;
    }
    const fusion=plan.fusions.get(id),args=fusion?.args??node.args??[],shapes=args.map(a=>nodes[a].shape);
    const transfer=transferCandidate(nodes,id,args,uses,reuseBuffers,fusion,readOnly);
    if(transfer!==undefined){
      const owner=owners.get(transfer);
      if(!owner||owner.offset!==offset||owner.record.bytes!==size*4)fail("invalid prepared storage transfer");
      owners.set(id,owner);inPlaceReuses++;
    }else owners.set(id,addLifetime(id,size*4,tick,offset));
    if(fusion)addLifetime("scratch:"+id,shapes[1][0]*4,tick,layout.scratch.get(id),tick+1);
    for(const arg of args)if(--uses[arg]===0&&arg!==transfer&&owners.has(arg))owners.get(arg).record.end=tick+1;
    const packed=node.op==="matmul"&&direct.has(args[1]),gather=node.op==="gather_columns"&&direct.has(args[0]),
      op=fusion?"stream_attention":node.op;
    const instruction={id,node,args,shapes,data:new Array(args.length),out:values[id],clear:transfer===undefined,packed,gather,fusion,
      ...(fusion?{scratch:view(layout.scratch.get(id),shapes[1][0])}:{})};
    instructions.push(instruction);operations[op]=(operations[op]??0)+1;
    if(fusion)fusedAttention++;
    else if(node.op==="matmul"||node.op==="matmul_rows")matmulScalarProducts+=node.shape[0]*node.shape[1]*nodes[args[0]].shape[1];
    if(packed)packedMatmulCalls++;
  }
  const layoutEvidence=Object.freeze(verifyStorageLifetimes(objects,placements,{alignment:16,capacity:layout.byteLength}));
  const reservedBytes=wasm?persistentHardware.report().arenaReservedBytes:layout.byteLength;
  let buffer=region?.memory.buffer;
  function refresh(){
    if(!region||buffer===region.memory.buffer)return;
    // memory.grow detaches old JS views; code addresses are unchanged.
    buffer=region.memory.buffer;
    for(const [id,offset] of layout.offsets)values[id]=view(offset,product(nodes[id].shape));
    for(const op of instructions){
      op.out=values[op.id];
      if(op.fusion)op.scratch=view(layout.scratch.get(op.id),op.shapes[1][0]);
    }
  }
  const workspace={layout,layoutEvidence,reservedBytes,scratchBytes,region,refresh,values,inputs,instructions,operations:Object.freeze(operations),persistentHardware,
    inPlaceReuses,matmulScalarProducts,packedMatmulCalls,fusedAttention,busy:false};
  return workspace;
}
// A prepared handle owns a stable recipe, not a permanent physical arena.
// All strong references to standalone buffers live in the reclaimable body.
// Pin before allocation and retain the lease through detached output export.
function preparedWorkspace(model,plan,effective,reuseBuffers,region,resources=nativeResources){
  const cache=region?.workspaces??preparedWorkspaces;
  let pools=cache.get(plan);
  if(!pools){pools={registered:new WeakMap(),unmanaged:new Map()};cache.set(plan,pools);}
  // Resident memory contains authoritative parameters. Its scratch cannot
  // be independently reclaimed from the same linear memory. Custom resource
  // pools are weakly keyed so a retired pool does not outlive its workload.
  const key=region?false:resources;
  let workspaces=key===false?pools.unmanaged:pools.registered.get(key);
  if(!workspaces){workspaces=new Map();pools.registered.set(key,workspaces);}
  if(workspaces.has(effective))return workspaces.get(effective);
  const scratchBytes=planNativeTensorSimdArena(model.graph.nodes,plan,reuseBuffers,transferCandidate).byteLength;
  const reservedBytes=isTensorLinearBackend(effective)?Math.ceil(scratchBytes/wasmPageBytes)*wasmPageBytes:scratchBytes;
  let body,metadata,builds=0,reclaims=0,busy=false,rebuildNs=0,rebuildSamples=0,acquisitionNs=0,rebuilt=false,estimatedAvoidedNs=0;
  const modules=new Map();
  const client=nativeResourceClient(key,"tensor-prepared-arena",target=>{
    if(!body||busy||target>=reservedBytes)return body?reservedBytes:0;
    body=undefined;reclaims++;return 0;
  },{retainHistory:true,atomic:true});
  function acquire(){
    if(busy||region?.busy)fail("reentrant prepared tensor execution");
    busy=true;client.begin();rebuilt=false;acquisitionNs=0;
    try{
      if(!body){
        if(!region)client.reserve(reservedBytes);
        try{
          const started=performance.now();
          body=buildPreparedWorkspace(model,plan,effective,reuseBuffers,region);
          acquisitionNs=Math.max(0,(performance.now()-started)*1e6);rebuilt=true;
          builds++;
          metadata={scratchBytes:body.scratchBytes,layoutEvidence:body.layoutEvidence,kernelCalls:body.instructions.length};
        }catch(e){client.update(0);throw e;}
      }
      return body;
    }catch(e){busy=false;client.end();throw e;}
  }
  function release(){
    if(rebuilt){
      rebuildNs=rebuildSamples ? .75*rebuildNs+.25*acquisitionNs : acquisitionNs;
      rebuildSamples++;
    }else estimatedAvoidedNs+=rebuildNs;
    // The measured recreation estimate excludes computation and first-time
    // compilation. Repeated use raises its decaying retention value.
    client.observe(rebuildNs);
    busy=false;client.end();
  }
  function bindProgram(work,memo=false){
    // Compiled code is independent of memory. Retain at most the ordinary
    // and memo-guarded modules, never an instance bound to an evicted arena.
    if(!modules.has(memo))modules.set(memo,compileNativeTensorWasmProgram(model.graph.nodes,plan,work.layout,work.instructions,{memo}));
    const program=modules.get(memo);
    if(!program)return null;
    const started=performance.now(),execute=work.persistentHardware.bindProgram(program);
    if(rebuilt)acquisitionNs+=Math.max(0,(performance.now()-started)*1e6);
    return {execute,metrics:program.metrics};
  }
  const slot={region,reservedBytes,scratchBytes,acquire,release,bindProgram,
    get residentBytes(){return region?region.memory.buffer.byteLength:body?reservedBytes:0;},
    get metadata(){return metadata;},
    get stats(){return {resident:Boolean(body),builds,reclaims,rebuildSamples,estimatedRebuildNs:rebuildNs,estimatedAvoidedNs,compiledModules:[...modules.values()].filter(Boolean).length,residentBytes:slot.residentBytes};}};
  workspaces.set(effective,slot);return slot;
}
// Admission and execution resolve the same graph, storage classes, demanded
// outputs and backend. Planning never constructs a workspace.
function resolvePreparedTensorPlan(source,parameters,{
  outputs,reuseBuffers=true,fuseAttention=reuseBuffers?"auto":false,backend="auto",
  directPackedWeights=reuseBuffers,outputFormat="f32",compileWasm=true,wasmResidency,
  predictResidency=false,planningOnly=false
}={}){
  if(predictResidency&&(!planningOnly||wasmResidency!==undefined||!isTensorLinearBackend(backend)))fail("invalid predicted WASM residency");
  const model=compileNativeTensor(source),{nodes}=model.graph;
  if(!parameters||typeof parameters!=="object"||Array.isArray(parameters))fail("expected named parameters");
  if(!["json","f32"].includes(outputFormat))fail("invalid tensor output format");
  const declared=new Map(model.inputs.map(i=>[i.name,i])),bindings=new Map();
  for(const name of Object.keys(parameters)){
    if(!declared.has(name))fail("unknown parameter "+name);
    if(planningOnly&&!residentParameters.has(parameters[name])&&(!parameters[name]||resolveNativeTensorWeight(parameters[name])!==parameters[name]))fail("planning requires immutable parameter handles");
    bindings.set(name,createNativeTensorParameter(declared.get(name).shape,parameters[name]));
  }
  if(typeof compileWasm!=="boolean")fail("invalid WASM compilation option");
  const region=wasmResidency===undefined?undefined:wasmResidencies.get(wasmResidency);
  if(wasmResidency!==undefined&&(!region||!isTensorLinearBackend(backend)))fail("WASM residency requires a valid pool and wasm-simd backend");
  if(region?.busy)fail("reentrant WASM resident preparation");
  const dynamic=new Set([...declared.keys()].filter(n=>!bindings.has(n)));
  const requested=outputs??model.outputs.map(o=>o.name),packed=new Map(),resident=new Map();
  for(const id of choosePlan(model,requested,reuseBuffers,false).order){
    const node=nodes[id];if(node.op!=="tensor-input"||!bindings.has(node.name))continue;
    const parameter=bindings.get(node.name);
    if(residentParameters.has(parameter))resident.set(id,parameter);else packed.set(id,parameter);
  }
  const packedPlan=directPackedWeights?packed:undefined;
  let plan=choosePlan(model,requested,reuseBuffers,fuseAttention,packedPlan);
  let vectorProducts=0;
  for(const id of plan.order){
    const node=nodes[id],fusion=plan.fusions.get(id);
    if(fusion){const [[m,d],[n],[,dv]]=fusion.args.map(a=>nodes[a].shape);vectorProducts+=m*n*(d-d%4+dv-dv%4);}
    else if(node.op==="matmul_rows"){const [m,n]=node.shape,k=nodes[node.args[0]].shape[1];vectorProducts+=m*n*(k-k%4);}
    else if(node.op==="matmul"&&!plan.directPacked?.has(node.args[1])){const [m,n]=node.shape,k=nodes[node.args[0]].shape[1];vectorProducts+=m*k*(n-n%4);}
  }
  let effective=selectTensorExecutionBackend(backend,{vectorProducts,arenaUpperBytes:plan.cost.allocatedBytes+32*plan.order.length});
  if(region)for(const p of resident.values()){
    const r=region.records.get(p.identity);
    if(!r)fail("parameter absent from WASM residency");
    if(r.bytes!==p.storageBytes||r.offset%16||r.offset+r.bytes>region.base)fail("invalid immutable WASM placement");
  }
  if((!isTensorLinearBackend(effective)||region||predictResidency)&&resident.size)plan=choosePlan(model,requested,reuseBuffers,fuseAttention,packedPlan,new Set(resident.keys()));
  return {model,nodes,bindings,dynamic,requested,packed,resident,packedPlan,plan,effective,region,reuseBuffers,fuseAttention,backend,outputFormat,compileWasm};
}
export function planNativeTensorPreparedExecution(source,parameters={},options={}){
  const r=resolvePreparedTensorPlan(source,parameters,{...options,planningOnly:true}),
    {model,nodes,plan,effective,region,reuseBuffers,resident}=r;
  const layout=planNativeTensorSimdArena(nodes,plan,reuseBuffers,transferCandidate);
  const outputs=new Set(plan.outputs.map(o=>o.node));
  const outputBytes=[...outputs].reduce((n,id)=>n+product(nodes[id].shape)*4,0);
  const parameterCopyBytes=[...resident].reduce((n,[id,p])=>n+(plan.readOnly?.has(id)?0:p.storageBytes),0);
  const residentWasm=Boolean(region||options.predictResidency),arenaBytes=layout.byteLength;
  const reservedArenaBytes=isTensorLinearBackend(effective)&&!residentWasm?Math.ceil(arenaBytes/wasmPageBytes)*wasmPageBytes:arenaBytes;
  const layoutKey=hashObject({graph:model.semanticHash,backend:effective,order:plan.order,
    outputs:[...outputs].sort((a,b)=>a-b),direct:[...(plan.directPacked??[])],readOnly:[...(plan.readOnly??[])],
    fusions:[...plan.fusions.keys()],reuseBuffers,residentWasm});
  return {schema:"gs-code/native-tensor-prepared-plan-v1",backend:effective,layoutKey,arenaBytes,reservedArenaBytes,
    outputBytes,parameterCopyBytes,residentWasm,logicalCost:{...plan.cost}};
}
export function prepareNativeTensorExecution(source,parameters={},options={}){
  const {model,nodes,bindings,dynamic,requested,packed,resident,packedPlan,region,reuseBuffers,fuseAttention,backend,outputFormat,compileWasm,
    plan:initialPlan,effective:initialBackend}=resolvePreparedTensorPlan(source,parameters,{...options,planningOnly:false,predictResidency:false});
  const reuseRows=options.reuseRows===undefined?reuseBuffers:options.reuseRows;
  if(typeof reuseRows!=="boolean")fail("invalid exact row reuse option");
  let plan=initialPlan,effective=initialBackend,workspace,work;
  try{workspace=preparedWorkspace(model,plan,effective,reuseBuffers,region,options.resources??nativeResources);work=workspace.acquire();}
  catch(e){
    if(backend!=="auto"||!isTensorLinearBackend(effective)||!(e instanceof RangeError))throw e;
    effective="js";plan=choosePlan(model,requested,reuseBuffers,fuseAttention,packedPlan,new Set(resident.keys()));
    workspace=preparedWorkspace(model,plan,effective,reuseBuffers,undefined,options.resources??nativeResources);work=workspace.acquire();
  }
  try{
  const direct=plan.directPacked??new Set(),readOnly=plan.readOnly??new Set(),uniqueWeights=[...new Set(packed.values())],
    packedWeightBytes=uniqueWeights.reduce((s,w)=>s+w.storageBytes,0),denseEquivalentWeightBytes=uniqueWeights.reduce((s,w)=>s+w.denseBytes,0),
    residentBytes=[...new Set(resident.values())].reduce((sum,p)=>sum+p.storageBytes,0);
  function bindWorkspace(work){
  const loads=work.inputs.map(slot=>{
    const {id,name}=slot;
    if(readOnly.has(id))return region?{...slot,deviceOffset:region.records.get(resident.get(id).identity).offset}:{...slot,parameter:resident.get(id),readOnly:true};
    if(direct.has(id))return {...slot,borrow:packed.get(id)};
    if(resident.has(id))return {...slot,parameter:resident.get(id)};
    if(packed.has(id))return {...slot,decode:packed.get(id)};
    return slot;
  });
  const addresses=(work.layout.residentIds??[]).map(id=>region.records.get(resident.get(id).identity).offset);
  const byId=new Map([...loads.map(load=>[load.id,{load}]),...work.instructions.map(op=>[op.id,{op}])]);
  const steps=plan.order.map(id=>byId.get(id));
  if(compileWasm&&isTensorLinearBackend(effective)&&work.program===undefined){
    work.program=workspace.bindProgram(work);
  }
  const program=compileWasm?work.program:undefined;
  return {loads,addresses,steps,program};
  }
  // Eviction removes views, instructions and bound WASM instances together.
  const bindingsByBody=new WeakMap();
  const bound=work=>{let b=bindingsByBody.get(work);if(!b){b=bindWorkspace(work);bindingsByBody.set(work,b);}return b;};
  const programMetrics=bound(work).program?.metrics;
  let executions=0;
  const describe=()=>({schema:"gs-code/native-tensor-prepared-v1",semanticHash:model.semanticHash,backend:effective,
    outputs:plan.outputs.map(o=>o.name),arenaBytes:workspace.scratchBytes,reservedArenaBytes:workReservedBytes(workspace),logicalCost:{...plan.cost},executions,workspace:workspace.stats,
    ...(region?{residency:residencyReport(region)}:{}),
    kernelCalls:workspace.metadata.kernelCalls,parameters:bindings.size,layoutEvidence:workspace.metadata.layoutEvidence,...(programMetrics?{wasmProgram:programMetrics}:{})});
  function run(inputs,{memo=options.memo}={}){
    if(!inputs||typeof inputs!=="object"||Array.isArray(inputs))fail("expected named inputs");
    const work=workspace.acquire();
    let loads=[];
    if(region)region.busy=true;activeParameterReads++;
    const {values,instructions}=work;
    try{
      const binding=bound(work);loads=binding.loads;
      const {addresses,steps,program}=binding;
      work.refresh();
      for(const slot of loads)if(slot.deviceOffset!==undefined){
        if(slot.deviceView?.buffer!==region.memory.buffer)slot.deviceView=work.persistentHardware.view(slot.deviceOffset,slot.size);
        values[slot.id]=slot.deviceView;
      }
      for(const name of Object.keys(inputs))if(!dynamic.has(name))fail("unknown or fixed input "+name);
      let parameterCopyBytes=0,parameterOutputCopyBytes=0,outputCopyBytes=0,products=work.matmulScalarProducts;
      const rowReuse=reuseRows?{}:undefined;
      const hardware=work.persistentHardware??createTensorBackend(effective);
      hardware.resetMetrics?.();
      const memoRun=tensorMemoRun(memo,hardware,reuseRows);
      let activeProgram=program;
      if(memoRun&&program){
        if(work.memoProgram===undefined){
          work.memoProgram=workspace.bindProgram(work,true);
        }
        activeProgram=work.memoProgram;
      }
      if(memoRun)for(const slot of loads)if(slot.deviceOffset!==undefined)
        memoRun.bind(slot.id,nodes[slot.id].shape,values[slot.id],resident.get(slot.id));
      // Input lifetimes begin at their actual graph instruction, not at run
      // entry: a late input can reuse an earlier dead intermediate slot.
      function runStep(index){
        const {load:slot,op}=steps[index];
        if(slot){
          const {id,name,size}=slot,view=values[id];
          if(slot.deviceOffset!==undefined)return;
          if(slot.borrow)values[id]=slot.borrow;
          else if(slot.parameter){
            const source=parameterView(slot.parameter);
            if(slot.readOnly)values[id]=source;
            else{view.set(source);parameterCopyBytes+=view.byteLength;}
          }
          else if(slot.decode)decodeNativeTensorWeights(slot.decode,view);
          else{if(!Object.hasOwn(inputs,name))fail("missing input "+name);inputValue(inputs[name],size,name,view);}
          memoRun?.bind(id,nodes[id].shape,values[id],resident.get(id)??packed.get(id));
          return;
        }
        for(let i=0;i<op.args.length;i++)op.data[i]=values[op.args[i]];
        const {node,data,shapes,out,fusion}=op;
        if(tensorMemoBefore(memoRun,op.id,node,op.args,shapes,out,op))return;
        if(op.clear)out.fill(0);
        if(fusion)products+=streamAttention(data,shapes,out,a=>a,()=>{},fusion.masked,hardware,op.scratch);
        else executeTensorKernel(node,data,shapes,out,hardware,op.packed,op.gather,rowReuse);
        memoRun?.after(op.id,out);
      }
      const hooks=memoRun?{before(index){
        const {op}=steps[index];
        if(memoRun.valueAnchored)for(let i=0;i<op.args.length;i++)op.data[i]=values[op.args[i]];
        return Number(tensorMemoBefore(memoRun,op.id,op.node,op.args,op.shapes,op.out,{...op,native:true}));
      },after(index){const {op}=steps[index];memoRun.after(op.id,op.out);}}:undefined;
      if(activeProgram)activeProgram.execute(runStep,addresses,rowReuse,hooks);else for(let i=0;i<steps.length;i++)runStep(i);
      const exported=new Map(),result=Object.fromEntries(plan.outputs.map(({name,node})=>{
        if(!exported.has(node)){
          const value=values[node],data=outputFormat==="json"?Array.from(value,encodeNumber):value.slice();
          if(outputFormat==="f32"){outputCopyBytes+=data.byteLength;if(readOnly.has(node))parameterOutputCopyBytes+=data.byteLength;}
          exported.set(node,data);
        }
        return [name,{type:"f32",shape:nodes[node].shape,data:exported.get(node)}];
      }));
      executions++;
      return {schema:"gs-code/native-tensor-execution-v1",semanticHash:model.semanticHash,outputs:result,
        metrics:{reachableNodes:plan.order.length,kernelCalls:instructions.length-(memoRun?.hits??0),operations:work.operations,
          matmulScalarProducts:products-(rowReuse?.scalarProductsEliminated??0)-(memoRun?.scalarProductsEliminated??0),
          ...(memoRun?{memo:memoRun.finish()}:{}),...(rowReuse?.kernels?{rowReuse}:{}),
          allocatedBytes:plan.cost.allocatedBytes,peakLiveBytes:plan.cost.peakLiveBytes,inPlaceReuses:work.inPlaceReuses,fusedAttention:work.fusedAttention,
          estimated:{...plan.cost},hardware:{...hardware.report(),requested:backend},prepared:{arenaBytes:work.scratchBytes,reservedArenaBytes:workReservedBytes(work),layoutHash:work.layoutEvidence.layoutHash,outputCopyBytes,executions,workspace:workspace.stats,...(region?{residency:residencyReport(region)}:{}),...(activeProgram?{wasmProgram:activeProgram.metrics}:{})},
          ...(resident.size?{residentParameters:{storageBytes:residentBytes,borrowedInputs:readOnly.size,copiedInputs:resident.size-readOnly.size,parameterCopyBytes,parameterOutputCopyBytes,workingSetBytes:residentBytes+plan.cost.peakLiveBytes+packedWeightBytes}}:{}),
          ...(packed.size?{packedWeights:{storageBytes:packedWeightBytes,denseEquivalentBytes:denseEquivalentWeightBytes,directInputs:direct.size,materializedInputs:packed.size-direct.size,matmulCalls:work.packedMatmulCalls,peakWorkingSetBytes:plan.cost.peakLiveBytes+packedWeightBytes,identities:uniqueWeights.map(w=>w.identity)}}:{}),
          accounting:"logical live f32 buffers; prepared arena reused, exported typed arrays are detached copies; excludes host heap and allocator overhead"}};
    }finally{
      // Never retain another model's immutable parameters in a shared workspace.
      for(const slot of loads)if(slot.borrow||slot.readOnly||slot.deviceOffset!==undefined)values[slot.id]=undefined;
      for(const op of instructions)op.data.fill(undefined);
      activeParameterReads--;if(region)region.busy=false;workspace.release();
    }
  }
  const api=Object.freeze({describe,run});preparedExecutions.set(api,workspace);return api;
  }finally{work=undefined;workspace.release();}
}
export function describeNativeTensorPreparedExecutions(executions){
  if(!Array.isArray(executions))fail("expected prepared execution handles");
  const unique=new Set(),regions=new Set(),workspaces=new Set();let separateArenaBytes=0,reservedArenaBytes=0,arenaBytes=0,residentArenaBytes=0;
  for(const e of executions){
    const work=preparedExecutions.get(e);if(!work)fail("unknown prepared execution");
    const key=work.region??work;workspaces.add(work);separateArenaBytes+=workReservedBytes(work);
    if(!unique.has(key)){
      unique.add(key);reservedArenaBytes+=workReservedBytes(work);residentArenaBytes+=work.residentBytes;
      if(work.region){regions.add(work.region);arenaBytes+=work.region.base+work.region.scratchHighWaterBytes;}
      else arenaBytes+=work.scratchBytes;
    }
  }
  return {executions:executions.length,uniqueArenas:unique.size,arenaBytes,reservedArenaBytes,residentArenaBytes,separateArenaBytes,sharedSavingsBytes:separateArenaBytes-reservedArenaBytes,
    ...(regions.size?{uniqueWorkspaces:workspaces.size,residencies:[...regions].map(residencyReport)}:{})};
}

// Compare concrete execution, not a universal floating-point proof.
export function compareNativeTensor(source,inputs,{outputs,fuseAttention="auto",backend="auto",reuseRows=true,memo}={}){
  const model=compileNativeTensor(source);
  const baseline=runNativeTensor(model,inputs,{outputs,reuseBuffers:false,fuseAttention:false,backend:"js",directPackedWeights:false});
  const candidate=runNativeTensor(model,inputs,{outputs,fuseAttention,backend,reuseRows,memo});
  let elements=0,mismatches=0,firstMismatch;
  for(const [name,value] of Object.entries(baseline.outputs)){
    const other=candidate.outputs[name].data;
    for(let i=0;i<value.data.length;i++){
      elements++;
      if(!Object.is(value.data[i],other[i])){
        mismatches++;firstMismatch??={name,index:i,baseline:value.data[i],candidate:other[i]};
      }
    }
  }
  return {semanticHash:model.semanticHash,equal:!mismatches,elements,mismatches,...(firstMismatch?{firstMismatch}:{}),
    comparison:"Concrete exact f32 values; NaNs equivalent, signed zero distinguished; not a universal proof",
    baseline:baseline.metrics,candidate:candidate.metrics};
}
export const serializeNativeTensorResult=result=>({...result,outputs:Object.fromEntries(Object.entries(result.outputs).map(([name,o])=>[name,{...o,data:o.data instanceof Float32Array?Array.from(o.data,encodeNumber):o.data}]))});

// --- merged from src/native-tensor-row-reuse.mjs (R10) ---
// Exact row quotient for independent matrix outputs. This optimization
// never changes an operand, reduction order, rounding or weight format.
// The sampled key is only a candidate index; every reused row is checked
// word-for-word, including the sign of zero and NaN payload bits.
const _rrFail=reason=>{throw new Error("GS tensor row reuse: "+reason);};
const _rrWordView=a=>new Uint32Array(a.buffer,a.byteOffset,a.length);
function _rrShape(a,m,k){
  if(!(a instanceof Float32Array)||!Number.isSafeInteger(m)||!Number.isSafeInteger(k)||m<1||k<1||a.length!==m*k)
    _rrFail("invalid matrix extent");
}
export function tensorRowReuseEligible(m,k,n){
  // Cost heuristic only. The proof and execution do not depend on it.
  return m>=4&&m<=0x7fffffff&&k>=8&&n>=16&&m*k*n>=65536;
}
export function verifyTensorRowReuse(a,m,k,representatives){
  _rrShape(a,m,k);
  if(!(representatives instanceof Int32Array)||representatives.length!==m)_rrFail("invalid representative coverage");
  const bits=_rrWordView(a);let uniqueRows=0,verifiedWords=0;
  for(let i=0;i<m;i++){
    const r=representatives[i];
    if(r<0||r>i||representatives[r]!==r)_rrFail("invalid representative identity");
    if(r===i){uniqueRows++;continue;}
    for(let j=0;j<k;j++){
      verifiedWords++;
      if(bits[i*k+j]!==bits[r*k+j])_rrFail("rows are not bitwise equal");
    }
  }
  return {status:"verified",proof:"independent-ordered-f32-row-equivalence-v1",rows:m,uniqueRows,
    reusedRows:m-uniqueRows,verifiedWords};
}
export function planTensorRowReuse(a,m,k,n){
  _rrShape(a,m,k);
  if(!tensorRowReuseEligible(m,k,n))return;
  const bits=_rrWordView(a),reps=new Int32Array(m),buckets=new Map();
  // Constant-size signatures keep the ordinary all-distinct case cheap.
  // A bounded collision chain prevents adversarial quadratic scanning.
  const p=[0,Math.floor(k/3),Math.floor(2*k/3),k-1];let unique=0,runs=0,previous=false;
  for(let i=0;i<m;i++){
    const offset=i*k;
    let key=0x811c9dc5;
    for(const j of p)key=Math.imul(key^bits[offset+j],0x01000193);
    let bucket=buckets.get(key);
    if(!bucket){bucket=[];buckets.set(key,bucket);}
    let rep=i;
    for(const r of bucket){
      let equal=true;
      for(let j=0;j<k;j++)if(bits[offset+j]!==bits[r*k+j]){equal=false;break;}
      if(equal){rep=r;break;}
    }
    if(rep===i){
      if(bucket.length>=8)return; // ambiguous signatures: use ordinary kernel
      bucket.push(i);unique++;
      if(!previous)runs++;
    }
    reps[i]=rep;previous=rep===i;
  }
  const skipped=m-unique,saved=skipped*k*n;
  // Avoid fragmented dispatches and marginal savings. No approximation.
  if(skipped<Math.max(2,Math.ceil(m/8))||saved<4*m*k+2*m*n+2048*runs)return;
  const evidence=verifyTensorRowReuse(a,m,k,reps);
  return {representatives:reps,evidence,runs};
}
export function executeTensorRowReuse(a,out,m,k,n,execute,metrics){
  const plan=metrics?planTensorRowReuse(a,m,k,n):undefined;
  if(!plan){execute(a,out,m);return;}
  if(!(out instanceof Float32Array)||out.length!==m*n||
    a.buffer===out.buffer&&a.byteOffset<out.byteOffset+out.byteLength&&out.byteOffset<a.byteOffset+a.byteLength)
    fail("invalid or overlapping output extent");
  const {representatives:reps,evidence}=plan;
  // Each maximal run of representatives uses the original target kernel
  // on precisely the original operands. No temporary dense tensor.
  for(let first=0;first<m;){
    if(reps[first]!==first){first++;continue;}
    let end=first+1;while(end<m&&reps[end]===end)end++;
    execute(a.subarray(first*k,end*k),out.subarray(first*n,end*n),end-first);
    first=end;
  }
  // A bitwise copy preserves the representative output, not a recalculation.
  const bits=wordView(out);
  for(let i=0;i<m;i++)if(reps[i]!==i)bits.copyWithin(i*n,reps[i]*n,(reps[i]+1)*n);
  metrics.kernels=(metrics.kernels??0)+1;
  metrics.rows=(metrics.rows??0)+m;
  metrics.uniqueRows=(metrics.uniqueRows??0)+evidence.uniqueRows;
  metrics.reusedRows=(metrics.reusedRows??0)+evidence.reusedRows;
  metrics.verifiedWords=(metrics.verifiedWords??0)+evidence.verifiedWords;
  metrics.kernelRuns=(metrics.kernelRuns??0)+plan.runs;
  metrics.scalarProductsEliminated=(metrics.scalarProductsEliminated??0)+evidence.reusedRows*k*n;
}

// --- Merged from src/native-tensor.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Private measured execution evidence. Use the same native immutable journal
// as Evolution, with a separate local timing domain so opening an inference
// runtime does not load unrelated research programs or portable evidence.
const _r12g1_schema="gs-code/native-execution-knowledge-v1";
const identity=hashObject(_r12g1_schema);
const _r12g1_fail=m=>{throw Error("GS execution knowledge: "+m);};
const validTime=n=>Number.isSafeInteger(n)&&n>=0;
const validId=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const copy=x=>structuredClone(x);
let environment;
// Conservative cost invalidation: the runtime ABI and its relevant source
// families, the host and local numerical kernel build belong in the key.
// This identity is not a mathematical proof or a weight content hash.
export function nativeExecutionEnvironment(){
  if(environment)return environment;
  const files=readdirSync(new URL("./",import.meta.url)).filter(f=>
    /^native-(tensor(?:-|\.)|language(?:-|\.)|matrix-prefetch\.|layer-pipeline\.|pipeline-feedback\.|physical-cost\.|device-placement\.|execution-knowledge\.|work\.|resources\.|storage-lifetime\.)/.test(f)&&/\.(mjs|c)$/.test(f)).sort();
  return environment=hashObject(["gs-code/execution-environment-v1",hostname(),process.platform,process.arch,
    process.versions.node,process.versions.v8,process.env.UV_THREADPOOL_SIZE??null,
    files.map(f=>[f,digest(readFileSync(new URL(f,import.meta.url)))])]);
}
// Keep only the ranking premises. A selected route is a derived view,
// not a second mutable authority or a duplicate persistent payload.
function normalizeEvidence(input){
  replayTensorExecutionEvidence(input);
  const {key,choices,objective,samples,validationSamples,minGainBps,family,subject}=input.context,
    context={key,choices:[...choices],objective,samples,validationSamples,minGainBps,...(family===undefined?{}:{family,subject})};
  const receipt=r=>({wallNs:r.wallNs,cpuNs:r.cpuNs,...(r.work===undefined?{}:{work:r.work})}),
    rows=a=>a.map(row=>row.map(receipt));
  return {context,measurements:input.measurements===null?null:rows(input.measurements),validation:input.validation===null?null:
    {route:input.validation.route,samples:rows(input.validation.samples)},
    ...(input.guidance?{guidance:{route:input.guidance.route,sources:[...input.guidance.sources],samples:rows(input.guidance.samples)}}:{})};
}
function validate(record){
  if(!record||typeof record!=="object"||!validId(record.id)||!record.body||
    record.body.schema!==_r12g1_schema||!validTime(record.body.recordedAtMs)||record.id!==hashObject(record.body))_r12g1_fail("invalid timing record");
  const b=record.body,evidence=normalizeEvidence(b),decision=replayTensorExecutionEvidence(evidence);
  if(b.key!==tensorExecutionCaseId(evidence.context)||b.previous!==null&&!validId(b.previous)||
    hashObject(b)!==hashObject({_r12g1_schema,key:b.key,...evidence,recordedAtMs:b.recordedAtMs,previous:b.previous}))
    _r12g1_fail("noncanonical timing record");
  return {id:record.id,body:b,decision};
}
export function openNativeExecutionKnowledge(directory,{maxAgeMs=24*60*60*1000,now=Date.now}={}){
  if(!validTime(maxAgeMs)||typeof now!=="function")_r12g1_fail("invalid observation lifetime");
  const journal=openNativeJournal(directory,{kind:"execution-knowledge",identity,initial:{_r12g1_schema},autoCompact:true});
  journal.takeGenesisPayload();
  let head=journal.genesis;
  const latest=new Map(),families=new Map();
  // A small recent frontier per family, derived from the same journal.
  // Only independently explored cases can nominate a related route.
  // Guided results never recursively amplify their donor's evidence.
  const maxFamilyCases=64;
  const expired=r=>{const age=now()-r.recordedAtMs;return age<0||age>=maxAgeMs;};
  function index(key,r){
    if(!r.family)return;
    let entries=families.get(r.family);
    if(entries)entries.delete(key);
    if(r.independent){
      if(!entries){entries=new Set();families.set(r.family,entries);}
      entries.add(key);
      if(entries.size>maxFamilyCases)entries.delete(entries.values().next().value);
    }
    if(entries&&!entries.size)families.delete(r.family);
  }
  function ingest(entry){
    const r=validate(entry.payload),b=r.body,previous=latest.get(b.key);
    if((previous?.id??null)!==b.previous)_r12g1_fail("timing history successor mismatch");
    const value={id:r.id,revision:entry.revision,recordedAtMs:b.recordedAtMs,decision:r.decision,
      family:tensorExecutionFamilyId(b.context),subject:b.context.subject,independent:b.measurements!==null};
    latest.set(b.key,value);index(b.key,value);
    head=journal.cursor(entry);
  }
  function refresh(){
    let changed=false;
    for(let e=journal.next(head);e;e=journal.next(head)){ingest(e);changed=true;}
    if(changed)journal.sync();
  }
  function lookupCurrent(context){
    const r=latest.get(tensorExecutionCaseId(context));
    if(!r)return undefined;
    // Preserve the predecessor identity even if measurements have aged
    // out. A new calibration can replace that observation by CAS.
    return {id:r.id,revision:r.revision,recordedAtMs:r.recordedAtMs,decision:copy(r.decision),expired:expired(r)};
  }
  function lookup(context){refresh();return lookupCurrent(context);}
  function lookupMany(contexts){
    if(!Array.isArray(contexts))_r12g1_fail("expected execution contexts");
    refresh();return contexts.map(lookupCurrent);
  }
  function related(context){
    refresh();
    const family=tensorExecutionFamilyId(context),key=tensorExecutionCaseId(context),entries=families.get(family);
    if(!entries)return undefined;
    const bySubject=new Map();
    for(const k of [...entries].reverse()){
      if(k===key)continue;
      const r=latest.get(k);
      if(!r?.independent||expired(r)||bySubject.has(r.subject))continue;
      bySubject.set(r.subject,r);
    }
    const donors=[...bySubject.values()];
    if(!donors.length)return undefined;
    const route=donors[0].decision.selected;
    // Contradictory measurements are a reason to explore locally,
    // not a reason to cherry-pick a favorable donor.
    if(route===context.choices[0]||!context.choices.includes(route)||donors.some(r=>r.decision.selected!==route))return undefined;
    return {route,sources:donors.slice(0,8).map(r=>r.id),relatedSubjects:donors.length};
  }
  function record(evidence,expectedId){
    const data=normalizeEvidence(evidence),key=tensorExecutionCaseId(data.context),decision=replayTensorExecutionEvidence(data);
    const recordedAtMs=now();if(!validTime(recordedAtMs))_r12g1_fail("invalid observation time");
    for(let attempt=0;attempt<8;attempt++){
      refresh();const prior=latest.get(key);
      if((prior?.id??null)!==(expectedId??null))return {status:"conflict",...(prior?{id:prior.id,revision:prior.revision}:{})};
      const body={_r12g1_schema,key,...data,recordedAtMs,previous:prior?.id??null};
      const r={id:hashObject(body),body};
      let entry;
      try{entry=journal.append(head,r);}
      catch(error){if(error instanceof NativeJournalConflict)continue;throw error;}
      ingest(entry);return {status:"stored",id:r.id,revision:entry.revision,decision:copy(decision)};
    }
    return {status:"conflict"};
  }
  refresh();
  return Object.freeze({lookup,lookupMany,related,record,describe(){refresh();return {_r12g1_schema,revision:head.revision,cases:latest.size,families:families.size,...journal.storage(head.revision)};}});
}
// The default store is opened on the first measured request, never on a
// normal model open. It holds cost receipts only, not inputs or logits.
const configured=new Map();
export function configuredNativeExecutionKnowledge(directory=defaultEvolutionDirectory()){
  const root=path.resolve(directory,"execution-timing");
  let value=configured.get(root);
  if(!value){
    let store;
    const open=()=>store??=openNativeExecutionKnowledge(root);
    value=Object.freeze({lookup:context=>open().lookup(context),lookupMany:contexts=>open().lookupMany(contexts),related:context=>open().related(context),record:(body,prior)=>open().record(body,prior),describe:()=>open().describe()});
    configured.set(root,value);
  }
  return value;
}

// --- Merged from src/native-tensor.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Native code lowering for the verified prepared tensor schedule.
// The generated WASM function shares the existing SIMD arena and kernels.
// Loads and unsupported operators are explicit host boundaries, at their
// original lifetime positions. No new numerical policy is introduced.
const _r12g2_fail=m=>{throw Error("GS WASM program: "+m);};
const uleb=n=>{
  if(!Number.isSafeInteger(n)||n<0)_r12g2_fail("invalid unsigned immediate");
  const a=[];do{const b=n%128;n=Math.floor(n/128);a.push(b+(n?128:0));}while(n);return a;
};
const sleb=n=>{
  if(!Number.isSafeInteger(n)||n< -2147483648||n>4294967295)_r12g2_fail("invalid i32 immediate");
  n=n|0;const a=[];
  for(;;){const b=n&127;n>>=7;const done=(n===0&&!(b&64))||(n===-1&&(b&64));a.push(b|(done?0:128));if(done)return a;}
};
const vec=xs=>[...uleb(xs.length),...xs.flat()];
const str=s=>vec([...Buffer.from(s,"utf8")].map(x=>[x]));
const sec=(id,body)=>[id,...uleb(body.length),...body];
const ic=n=>[0x41,...sleb(n)],fc=n=>{const b=Buffer.alloc(4);b.writeFloatLE(n);return [0x43,...b];};
const localGet=i=>[0x20,...uleb(i)],localSet=i=>[0x21,...uleb(i)],call=i=>[0x10,...uleb(i)];
const plus=(a,b)=>[...a,...b,0x6a],times=(a,b)=>[...a,...b,0x6c],div=(a,b)=>[...a,...b,0x6e],rem=(a,b)=>[...a,...b,0x70];
const baseCode=base=>Array.isArray(base)?base:ic(base);
const addr=(base,index)=>plus(baseCode(base),times(index,ic(4)));
const read=(base,index)=>[...addr(base,index),0x2a,2,0];
const write=(base,index,value)=>[...addr(base,index),...value,0x38,2,0];
const scalar=base=>read(base,ic(0));
const I=0,J=1,P=2,R=3,A=4,B=5,C=6,S=7,M=8;
const fa=0x92,fs=0x93,fm=0x94,fd=0x95;
const size=s=>s.reduce((a,b)=>a*b,1);
const bin=Object.freeze({add:fa,sub:fs,mul:fm,div:fd}),vbin=Object.freeze({add:228,sub:229,mul:230,div:231});
const simd=(op,...args)=>[0xfd,...uleb(op),...args];
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const supported=new Set([...Object.keys(bin),"relu","silu","matmul","matmul_rows","rmsnorm","rmsnorm_heads","rotary","rotary_interleaved","transpose","sum","softmax"]);
function broadcastIndex(shape,result,get){
  if(eq(shape,result))return get(I);
  if(size(shape)===1)return ic(0);
  let sourceStride=1,resultStride=1,index=ic(0);
  for(let i=result.length-1,j=shape.length-1;i>=0;i--,j--){
    if(j>=0&&shape[j]!==1){
      const coord=rem(div(get(I),ic(resultStride)),ic(result[i]));
      index=plus(index,times(coord,ic(sourceStride)));
    }
    if(j>=0)sourceStride*=shape[j];resultStride*=result[i];
  }
  return index;
}
const exp=value=>[...value,0xbb,...call(3),0xb6]; // exact host Math.exp, then f32
function emitKernel(node,shapes,offsets,out,index,metrics,pointerCount){
  const get=i=>localGet(i+pointerCount),set=i=>localSet(i+pointerCount);
  const loopFrom=(local,start,n,body,step=1)=>[...ic(start),...set(local),0x02,0x40,0x03,0x40,...get(local),...ic(n),0x4f,0x0d,1,
    ...body,...get(local),...ic(step),0x6a,...set(local),0x0c,0,0x0b,0x0b];
  const loop=(local,n,body)=>loopFrom(local,0,n,body);
  const vread=base=>[...addr(base,get(I)),...simd(0,2,0)];
  const vwrite=(base,value)=>[...addr(base,get(I)),...value,...simd(11,2,0)];
  const rowIndex=width=>plus(times(get(I),ic(width)),get(J));
  const {op,shape}=node,n=size(shape),[a,b,c]=offsets;
  if(Object.hasOwn(bin,op)||op==="relu"){
    const unary=op==="relu",scalarBody=write(out,get(I),unary?[...read(a,get(I)),...fc(0),0x97]:
      [...read(a,broadcastIndex(shapes[0],shape,get)),...read(b,broadcastIndex(shapes[1],shape,get)),bin[op]]);
    const bulk=n-n%4,vectorizable=bulk>0&&shapes.every(s=>eq(s,shape)||size(s)===1);
    if(!vectorizable){metrics.scalarElementwiseElements+=n;return loop(I,n,scalarBody);}
    const operand=(base,s)=>size(s)===1?[...scalar(base),...simd(19)]:vread(base);
    const value=unary?[...vread(a),...fc(0),...simd(19),...simd(233)]:
      [...operand(a,shapes[0]),...operand(b,shapes[1]),...simd(vbin[op])];
    metrics.simdElementwiseCalls++;metrics.simdElementwiseElements+=bulk;metrics.scalarElementwiseElements+=n-bulk;
    return [...loopFrom(I,0,bulk,vwrite(out,value),4),...loopFrom(I,bulk,n,scalarBody)];
  }
  if(op==="silu"){
    metrics.hostExpCalls+=n;
    return loop(I,n,[...read(a,get(I)),...set(A),...write(out,get(I),[...get(A),...fc(1),...exp([...get(A),0x8c]),fa,fd])]);
  }
  if(op==="matmul"){
    const [m,k]=shapes[0],cols=shape[1];
    metrics.matmulCalls++;metrics.vectorProducts+=m*k*(cols-cols%4);metrics.scalarProducts+=m*k*(cols%4);
    return [...baseCode(a),...baseCode(b),...ic(out),...ic(m),...ic(k),...ic(cols),...call(0)];
  }
  if(op==="matmul_rows"){
    const [m,k]=shapes[0],cols=shape[1];
    metrics.scoreCalls+=m;metrics.scoreVectorProducts+=m*cols*(k-k%4);metrics.scoreScalarProducts+=m*cols*(k%4);
    return loop(I,m,[...addr(a,times(get(I),ic(k))),...baseCode(b),...addr(out,times(get(I),ic(cols))),...ic(k),...ic(cols),...ic(cols),...fc(1),...call(1)]);
  }
  if(op==="rmsnorm"||op==="rmsnorm_heads"){
    const width=size(shapes[1]),at=rowIndex(width);
    // Match the reference's double division by integer width and sqrt,
    // rounded once at each declared binary32 boundary.
    const body=loop(I,n/width,[
      ...fc(0),...set(S),
      ...loop(J,width,[...read(a,at),...set(A),...get(S),...get(A),...get(A),fm,fa,...set(S)]),
      ...get(S),0xbb,...ic(width),0xb8,0xa3,0xb6,...scalar(c),fa,0xbb,0x9f,0xb6,...set(B),
      ...loop(J,width,write(out,at,[...read(a,at),...get(B),fd,...read(b,get(J)),fm]))
    ]);
    // Delegate invalid epsilon to the original checked host operation.
    return [...scalar(c),...fc(0),0x5e,...scalar(c),...fc(Infinity),0x5d,0x71,0x04,0x40,...body,0x05,...ic(index),...call(2),0x0b];
  }
  if(op==="rotary"||op==="rotary_interleaved"){
    const [rows,width]=shape,half=shapes[1][1],interleaved=op==="rotary_interleaved";
    const pair=plus(times(get(I),ic(width)),plus(times(div(get(J),ic(half)),ic(2*half)),
      times(rem(get(J),ic(half)),ic(interleaved?2:1))));
    const other=plus(get(P),ic(interleaved?1:half)),table=plus(times(get(I),ic(half)),rem(get(J),ic(half)));
    return loop(I,rows,loop(J,width/2,[
      ...pair,...set(P),...other,...set(R),
      ...read(a,get(P)),...set(A),...read(a,get(R)),...set(B),
      ...read(b,table),...set(C),...read(c,table),...set(S),
      ...write(out,get(P),[...get(A),...get(C),fm,...get(B),...get(S),fm,fs]),
      ...write(out,get(R),[...get(B),...get(C),fm,...get(A),...get(S),fm,fa])
    ]));
  }
  if(op==="transpose"){
    const [m,k]=shapes[0];
    return loop(I,m,loop(J,k,write(out,plus(times(get(J),ic(m)),get(I)),read(a,rowIndex(k)))));
  }
  if(op==="sum"){
    const width=shapes[0].at(-1);
    return loop(I,n,[...fc(0),...set(S),...loop(J,width,[...get(S),...read(a,rowIndex(width)),fa,...set(S)]),...write(out,get(I),get(S))]);
  }
  if(op==="softmax"){
    const width=shape.at(-1),at=rowIndex(width);metrics.hostExpCalls+=n;
    return loop(I,n/width,[
      ...fc(-Infinity),...set(M),...fc(0),...set(S),
      ...loop(J,width,[...get(M),...read(a,at),0x97,...set(M)]),
      ...loop(J,width,[...exp([...read(a,at),...get(M),fs]),...set(A),...write(out,at,get(A)),...get(S),...get(A),fa,...set(S)]),
      ...loop(J,width,write(out,at,[...read(out,at),...get(S),fd]))
    ]);
  }
  _r12g2_fail("unsupported native kernel "+op);
}
export function compileNativeTensorWasmProgram(nodes,plan,layout,operations,{memo=false}={}){
  const pointers=new Map((layout.residentIds??[]).map((id,index)=>[id,index]));
  const byId=new Map(operations.map(op=>[op.id,op])),metrics={residentInputs:pointers.size,nativeOperations:0,hostOperations:0,inputLoads:0,hostExpCalls:0,
    matmulCalls:0,vectorProducts:0,scalarProducts:0,scoreCalls:0,scoreVectorProducts:0,scoreScalarProducts:0,
    simdElementwiseCalls:0,simdElementwiseElements:0,scalarElementwiseElements:0};
  function checkedOffset(id){
    if(pointers.has(id))return localGet(pointers.get(id));
    const offset=layout.offsets.get(id),bytes=size(nodes[id].shape)*4;
    if(!Number.isSafeInteger(offset)||offset<(layout.residentBase??0)||offset%4||!Number.isSafeInteger(bytes)||bytes<4||offset+bytes>layout.byteLength)_r12g2_fail("invalid physical extent");
    return offset;
  }
  const code=[];
  for(let index=0;index<plan.order.length;index++){
    const id=plan.order[index],node=nodes[id],op=byId.get(id);
    if(!op){if(!pointers.has(id)){metrics.inputLoads++;code.push(...ic(index),...call(2));}continue;}
    if(op.fusion||op.packed||op.gather||!supported.has(node.op)||op.args.some(a=>!layout.offsets.has(a)&&!pointers.has(a))){
      metrics.hostOperations++;code.push(...ic(index),...call(2));continue;
    }
    const offsets=op.args.map(checkedOffset),out=checkedOffset(id);
    // The independently checked lifetime layout permits only exact in-place
    // ownership transfers. Reject any unexpected partial alias here as well.
    for(let i=0;i<offsets.length;i++){
      if(pointers.has(op.args[i]))continue;
      const a=offsets[i],b=a+size(op.shapes[i])*4,end=out+size(node.shape)*4;
      if(a<end&&out<b&&(op.clear||a!==out||b!==end))_r12g2_fail("unsafe native output alias");
    }
    metrics.nativeOperations++;
    const kernel=emitKernel(node,op.shapes,offsets,out,index,metrics,pointers.size);
    // A hit restores the complete output before the original kernel runs.
    // Misses execute identical instructions and then publish the result.
    if(memo)code.push(...ic(index),...call(4),0x45,0x04,0x40,...kernel,...ic(index),...call(5),0x0b);
    else code.push(...kernel);
  }
  if(!metrics.nativeOperations)return undefined;
  const i32=0x7f,f32=0x7d,f64=0x7c;
  const type=(params,results=[])=>[0x60,...vec(params.map(x=>[x])),...vec(results.map(x=>[x]))];
  const imp=(name,t)=>[...str("gs"),...str(name),0,...uleb(t)];
  const body=[...vec([[4,i32],[5,f32]]),...code,0x0b];
  const binary=Uint8Array.from([0,97,115,109,1,0,0,0,
    ...sec(1,vec([type(Array(6).fill(i32)),type([...Array(6).fill(i32),f32]),type([i32]),type([f64],[f64]),type(Array(pointers.size).fill(i32)),...(memo?[type([i32],[i32])]:[])])),
    ...sec(2,vec([[...str("gs"),...str("memory"),2,0,0],imp("matmul",0),imp("scores",1),imp("host",2),imp("exp",3),
      ...(memo?[imp("memoBefore",5),imp("memoAfter",2)]:[])])),
    ...sec(3,vec([[4]])),...sec(7,vec([[...str("run"),0,memo?6:4]])),
    ...sec(10,vec([[...uleb(body.length),...body]]))
  ]);
  const module=new WebAssembly.Module(binary);
  return {module,metrics:Object.freeze({...metrics,...(memo?{guardedMemo:true}:{}),moduleBytes:binary.length,moduleHash:createHash("sha256").update(binary).digest("hex")})};
}

// --- Merged from src/native-tensor-decoder.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Stateful Transformer decoder composition on the native tensor DAG and the
// shared resident KV cache. Parameter ownership belongs to the model, not to
// a context or a token. Each step evaluates only the newly supplied rows.
const _r14_0_schema="gs-code/native-tensor-decoder-v1",_r14_0_f=Math.fround,models=new WeakMap(),sessions=new WeakMap();
const _r14_0_fail=m=>{throw new Error("GS decoder: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
function configuration({hiddenSize,queryHeads,kvHeads=queryHeads,headWidth=hiddenSize/queryHeads,intermediateSize,
  epsilon=1e-5,ropeTheta=10000,ropeLayout="split-half",pageTokens=64,qkNorm=false}={}){
  if(typeof qkNorm!=="boolean"||![hiddenSize,queryHeads,kvHeads,headWidth,intermediateSize,pageTokens].every(positive)||
    queryHeads%kvHeads||headWidth%2||![queryHeads*headWidth,kvHeads*headWidth,hiddenSize*intermediateSize,
      hiddenSize*queryHeads*headWidth,hiddenSize*kvHeads*headWidth].every(n=>Number.isSafeInteger(n*4)))
    _r14_0_fail("invalid decoder dimensions");
  if(typeof epsilon!=="number"||!(_r14_0_f(epsilon)>0&&Number.isFinite(_r14_0_f(epsilon)))||
    typeof ropeTheta!=="number"||!(ropeTheta>0&&Number.isFinite(ropeTheta))||!["split-half","interleaved"].includes(ropeLayout))_r14_0_fail("invalid normalization or rotary parameters");
  return Object.freeze({hiddenSize,queryHeads,kvHeads,headWidth,intermediateSize,epsilon:_r14_0_f(epsilon),ropeTheta,ropeLayout,pageTokens,...(qkNorm?{qkNorm:true}:{})});
}
export function nativeTensorDecoderParameterShapes(config){
  const c=configuration(config),h=c.hiddenSize,q=c.queryHeads*c.headWidth,k=c.kvHeads*c.headWidth,i=c.intermediateSize;
  return Object.freeze(Object.fromEntries(Object.entries({
    attentionNorm:[h],wq:[h,q],wk:[h,k],wv:[h,k],wo:[q,h],
    ...(c.qkNorm?{qNorm:[c.headWidth],kNorm:[c.headWidth]}:{}),
    ffnNorm:[h],gate:[h,i],up:[h,i],down:[i,h]
  }).map(([name,shape])=>[name,Object.freeze(shape)])));
}
function getModel(model){const s=models.get(model);if(!s)_r14_0_fail("expected compiled decoder model");return s;}
export function compileNativeTensorDecoder({config,layers}={}){
  const c=configuration(config),shapes=nativeTensorDecoderParameterShapes(c),pool=new Map();
  if(!Array.isArray(layers)||!layers.length)_r14_0_fail("expected one or more decoder layers");
  const bindings=layers.map((layer,index)=>{
    if(!layer||typeof layer!=="object"||Array.isArray(layer)||Object.keys(layer).length!==Object.keys(shapes).length||
      Object.keys(shapes).some(name=>!Object.hasOwn(layer,name)))_r14_0_fail("invalid parameter bindings for layer "+index);
    return Object.freeze(Object.fromEntries(Object.entries(shapes).map(([name,shape])=>{
      const parameter=createNativeTensorParameter(shape,layer[name]),prior=pool.get(parameter.identity);
      if(prior)return [name,prior];
      pool.set(parameter.identity,parameter);return [name,parameter];
    })));
  });
  const parameters=Object.freeze(bindings.map(layer=>Object.freeze(Object.fromEntries(Object.entries(layer).map(([name,p])=>[name,p])))));
  // The identity includes the explicit physical conversion of every weight.
  // Page capacity is an execution layout and is not part of the mathematical
  // parameter identity; it is retained in the compiled model's configuration.
  const {pageTokens,ropeLayout,...semanticConfig}=c;
  // Retain existing split-half model identities; imported layouts are explicit.
  const identity=hashObject({_r14_0_schema,numericPolicy:ropeLayout==="split-half"?"ordered-f32-split-half-rope-swiglu-v1":"ordered-f32-interleaved-rope-swiglu-v1",config:semanticConfig,
    layers:parameters.map(layer=>Object.fromEntries(Object.entries(layer).map(([name,p])=>[name,p.identity])))});
  const unique=[...pool.values()],model=Object.freeze({_r14_0_schema,identity,config:c,layerCount:parameters.length,
    parameterBytes:unique.reduce((n,p)=>n+p.storageBytes,0),denseEquivalentBytes:unique.reduce((n,p)=>n+p.denseBytes,0),
    uniqueParameters:unique.length,parameters});
  models.set(model,{parameters,shapes,unique,epsilon:createNativeTensorParameter([],[c.epsilon]),frequency:Float64Array.from({length:c.headWidth/2},(_,i)=>c.ropeTheta**(-2*i/c.headWidth)),single:undefined,recent:undefined});
  return model;
}
const decl=(name,shape)=>"input "+name+":f32("+shape.join(",")+");";
function graphs(model,tokens,{cache=true}={}){
  const s=getModel(model),cached=tokens===1?s.single:s.recent;
  if(cached?.tokens===tokens)return cached;
  const c=model.config,h=c.hiddenSize,d=c.headWidth,q=c.queryHeads*d,shapes=s.shapes;
  const params=names=>names.map(n=>decl(n,shapes[n])).join(""),rope=c.ropeLayout==="interleaved"?"rotary_interleaved":"rotary";
  const qProjection=c.qkNorm?"rmsnorm_heads(matmul(z,wq),qNorm,eps)":"matmul(z,wq)";
  const kProjection=c.qkNorm?"rmsnorm_heads(matmul(z,wk),kNorm,eps)":"matmul(z,wk)";
  const pre=compileNativeTensor(decl("x",[tokens,h])+params(["attentionNorm","wq","wk","wv",...(c.qkNorm?["qNorm","kNorm"]:[])])+
    decl("cos",[tokens,d/2])+decl("sin",[tokens,d/2])+decl("eps",[])+
    "let z=rmsnorm(x,attentionNorm,eps);output q="+rope+"("+qProjection+",cos,sin);"+
    "output k="+rope+"("+kProjection+",cos,sin);output v=matmul(z,wv);");
  const post=compileNativeTensor(decl("x",[tokens,h])+decl("context",[tokens,q])+params(["wo","ffnNorm","gate","up","down"])+decl("eps",[])+
    "let residual=add(x,matmul(context,wo));let z=rmsnorm(residual,ffnNorm,eps);"+
    "output y=add(residual,matmul(mul(silu(matmul(z,gate)),matmul(z,up)),down));");
  const result=Object.freeze({tokens,pre,post,prepared:new Map(),residentPrepared:new WeakMap()});
  if(cache){if(tokens===1)s.single=result;else s.recent=result;}
  return result;
}
function layerBindings(model,p){
  const eps=getModel(model).epsilon;
  const pre=Object.fromEntries(["attentionNorm","wq","wk","wv",...(model.config.qkNorm?["qNorm","kNorm"]:[])].map(k=>[k,p[k]]));
  const post=Object.fromEntries(["wo","ffnNorm","gate","up","down"].map(k=>[k,p[k]]));
  return {pre:{...pre,eps},post:{...post,eps}};
}
export function planNativeTensorDecoderExecution(model,tokens,options={}){
  if(!positive(tokens))_r14_0_fail("invalid planned hidden rows");
  const {pre,post}=graphs(model,tokens,{cache:false}),layers=getModel(model).parameters;
  const plans=layers.map(p=>{
    const b=layerBindings(model,p);
    return {projection:planNativeTensorPreparedExecution(pre,b.pre,options),
      feedForward:planNativeTensorPreparedExecution(post,b.post,options)};
  });
  return plans;
}
function preparedLayers(model,graphs,backend,compileWasm,wasmResidency){
  let cache=graphs.prepared;
  if(wasmResidency){
    cache=graphs.residentPrepared.get(wasmResidency);
    if(!cache){cache=new Map();graphs.residentPrepared.set(wasmResidency,cache);}
  }
  const key=JSON.stringify([backend,compileWasm]);
  if(cache.has(key))return cache.get(key);
  const layers=getModel(model).parameters.map(p=>{
    const b=layerBindings(model,p);
    return {pre:prepareNativeTensorExecution(graphs.pre,b.pre,{backend,compileWasm,wasmResidency}),post:prepareNativeTensorExecution(graphs.post,b.post,{backend,compileWasm,wasmResidency})};
  });
  const executions=layers.flatMap(l=>[l.pre,l.post]);
  const result={layers,get storage(){return describeNativeTensorPreparedExecutions(executions);}};
  cache.set(key,result);return result;
}
export function nativeTensorDecoderNormalizationParameter(model){return getModel(model).epsilon;}
export function acquireNativeTensorDecoderWasmResidency(model,extra=[],options){
  const s=getModel(model);
  return acquireNativeTensorWasmResidency([...s.unique,s.epsilon,...extra],options);
}
export function createNativeTensorDecoderWasmResidency(model,extra,options){return acquireNativeTensorDecoderWasmResidency(model,extra,options).residency;}
function positionalTables(model,start,tokens){
  const frequency=getModel(model).frequency,cos=new Float32Array(tokens*frequency.length),sin=new Float32Array(cos.length);
  for(let i=0;i<tokens;i++)for(let j=0;j<frequency.length;j++){
    const angle=(start+i)*frequency[j],index=i*frequency.length+j;
    cos[index]=_r14_0_f(Math.cos(angle));sin[index]=_r14_0_f(Math.sin(angle));
  }
  return {cos,sin};
}
function newCaches(model){
  const c=model.config;
  return Array.from({length:model.layerCount},(_,i)=>createNativeTensorKVCache({kvHeads:c.kvHeads,keyWidth:c.headWidth,
    pageTokens:c.pageTokens,scope:model.identity+":"+i}));
}
function check(s,expected){if(expected!==undefined&&s.revision!==expected)_r14_0_fail("stale revision");}
function describe(s){
  return {_r14_0_schema,modelIdentity:s.model.identity,length:s.length,revision:s.revision,layerCount:s.model.layerCount,
    parameterBytes:s.model.parameterBytes,denseEquivalentBytes:s.model.denseEquivalentBytes,
    cache:describeNativeTensorKVCaches(s.caches),layers:s.caches.map(c=>c.describe()),evaluatedTokenRows:s.evaluatedTokenRows};
}
function makeSession(model,caches=newCaches(model),length=0){
  const s={model,caches,length,revision:0,evaluatedTokenRows:0};
  const api=Object.freeze({
    describe:()=>describe(s),
    fork({expectedRevision}={}){
      check(s,expectedRevision);return makeSession(model,s.caches.map(cache=>cache.fork()),s.length);
    },
    truncate(length,{expectedRevision}={}){
      check(s,expectedRevision);
      if(!Number.isSafeInteger(length)||length<0||length>s.length)_r14_0_fail("invalid truncation length");
      if(length===s.length)return describe(s);
      const next=s.caches.map(cache=>{const fork=cache.fork();fork.truncate(length);return fork;});
      s.caches=next;s.length=length;s.revision++;return describe(s);
    },
    step(hidden,options){return step(s,hidden,options);}
  });
  sessions.set(api,s);return api;
}
export function createNativeTensorDecoderSession(model){getModel(model);return makeSession(model);}
export function describeNativeTensorDecoderSessions(handles){
  if(!Array.isArray(handles))_r14_0_fail("expected decoder sessions");
  const caches=[],parameters=new Set();let logicalParameterBytes=0;
  for(const handle of handles){
    const s=sessions.get(handle);if(!s)_r14_0_fail("unknown decoder session");
    caches.push(...s.caches);logicalParameterBytes+=s.model.parameterBytes;
    for(const p of getModel(s.model).unique)parameters.add(p);
  }
  const parameterBytes=[...parameters].reduce((n,p)=>n+p.storageBytes,0);
  return {sessions:handles.length,parameterBytes,logicalParameterBytes,sharedParameterSavingsBytes:logicalParameterBytes-parameterBytes,
    cache:describeNativeTensorKVCaches(caches)};
}
function step(s,hidden,{expectedRevision,backend="auto",attentionBackend=isTensorLinearBackend(backend)?"auto":backend,execution="prepared",wasmResidency,memo}={}){
  check(s,expectedRevision);
  if(!["prepared","prepared-host","prepared-resident","dynamic"].includes(execution))_r14_0_fail("invalid decoder execution strategy");
  let parameterUploadBytes=0,parameterPlacement;
  if(execution==="prepared-resident"){
    if(backend==="auto")backend="wasm-simd";
    if(!isTensorLinearBackend(backend))_r14_0_fail("prepared-resident requires wasm-simd");
    const modelState=getModel(s.model);
    if(!wasmResidency){
      if(!modelState.wasmResidency){
        const acquired=acquireNativeTensorDecoderWasmResidency(s.model);
        modelState.wasmResidency=acquired.residency;parameterPlacement=acquired.placement;
        parameterUploadBytes=parameterPlacement.parameterUploadBytes;
      }
      wasmResidency=modelState.wasmResidency;
    }
  }else if(wasmResidency!==undefined)_r14_0_fail("resident pool requires prepared-resident execution");
  const model=s.model,c=model.config,n=hidden?.length/c.hiddenSize;
  if(!(Array.isArray(hidden)||hidden instanceof Float32Array)||!positive(n)||
    !Number.isSafeInteger(s.length+n)||!Number.isSafeInteger(n*c.hiddenSize*4))_r14_0_fail("invalid hidden rows");
  let x=hidden instanceof Float32Array?hidden:Float32Array.from(hidden,decodeTensorNumber);
  const graphSet=graphs(model,n),{pre,post}=graphSet,tables=positionalTables(model,s.length,n),eps=[c.epsilon],staged=s.caches.map(cache=>cache.fork());
  const prepared=execution!=="dynamic"?preparedLayers(model,graphSet,backend,execution!=="prepared-host",wasmResidency):undefined;
  const perLayer=[];let qkvScalarProducts=0,postScalarProducts=0,parameterCopyBytes=0,packedMatmulCalls=0,scoreProducts=0,valueProducts=0;
  for(let l=0;l<model.layerCount;l++){
    const p=getModel(model).parameters[l];
    const projection=prepared?prepared.layers[l].pre.run({x,...tables},{memo}):runNativeTensor(pre,{x,attentionNorm:p.attentionNorm,wq:p.wq,wk:p.wk,wv:p.wv,...(c.qkNorm?{qNorm:p.qNorm,kNorm:p.kNorm}:{}),...tables,eps},{backend,outputFormat:"f32",memo});
    const {q,k,v}=projection.outputs;
    // Staged pages and results are committed only after all layers succeed.
    const att=staged[l].step(k.data,v.data,q.data,{queryHeads:c.queryHeads,backend:attentionBackend,maskMode:"prefix"});
    const feed=prepared?prepared.layers[l].post.run({x,context:att.attention.data},{memo}):runNativeTensor(post,{x,context:att.attention.data,wo:p.wo,ffnNorm:p.ffnNorm,gate:p.gate,up:p.up,down:p.down,eps},{backend,outputFormat:"f32",memo});
    x=feed.outputs.y.data;
    const a=projection.metrics,b=feed.metrics,t=att.attention.metrics;
    qkvScalarProducts+=a.matmulScalarProducts;postScalarProducts+=b.matmulScalarProducts;
    parameterCopyBytes+=(a.residentParameters?.parameterCopyBytes??0)+(b.residentParameters?.parameterCopyBytes??0);
    packedMatmulCalls+=(a.packedWeights?.matmulCalls??0)+(b.packedWeights?.matmulCalls??0);
    scoreProducts+=t.scoreProducts;valueProducts+=t.valueProducts;
    perLayer.push({projection:a,attention:t,feedForward:b});
  }
  s.caches=staged;s.length+=n;s.revision++;s.evaluatedTokenRows+=n*model.layerCount;
  return {schema:"gs-code/native-tensor-decoder-step-v1",modelIdentity:model.identity,revision:s.revision,
    length:s.length,shape:[n,c.hiddenSize],data:x,metrics:{execution,...(prepared?{preparedStorage:prepared.storage}:{}),...(wasmResidency?{residency:wasmResidency.describe(),parameterUploadBytes,...(parameterPlacement?{parameterPlacement}:{})}:{}),newTokens:n,evaluatedLayerRows:n*model.layerCount,
      qkvScalarProducts,postScalarProducts,scoreProducts,valueProducts,parameterCopyBytes,packedMatmulCalls,
      ...(memo===undefined?{}:{memo:summarizeNativeTensorMemo(memo,perLayer.flatMap(l=>[l.projection.memo,l.feedForward.memo]))}),
      parameterBytes:model.parameterBytes,cache:describeNativeTensorKVCaches(s.caches),perLayer,
      scope:"New hidden rows only; logical weight/cache storage, not process RSS."}};
}
export function serializeNativeTensorDecoderStep(result){return {...result,data:Array.from(result.data,encodeTensorNumber)};}

// --- Merged from src/native-tensor-decoder.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Exact memoization of reconstructible tensor computations. Eager mode
// interns the dependency DAG. Adaptive mode anchors costly contractions to
// their actual admitted operands, so evicting an upstream graph identity
// cannot invalidate an otherwise reusable result. Cost estimates affect
// retention only; equality is always independently checked on full bits.

const states=new WeakMap(),_r13g1_schema="gs-code/native-tensor-memo-v1";
const _r13g1_fail=m=>{throw new Error("GS tensor memo: "+m);};
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const validSize=n=>Number.isSafeInteger(n)&&n>=0;
const clockNs=()=>performance.now()*1e6;
const counters=()=>({hits:0,misses:0,inputHits:0,inputMisses:0,inputBytesCompared:0,immutableInputs:0,
  scalarProductsEliminated:0,restoredBytes:0,storedKernels:0,storedBytes:0,retentionSkipped:0,
  retentionRejected:0,measuredKernelNs:0,measuredCopyNs:0,estimatedAvoidedNs:0,
  sharedContractionHits:0,sharedContractionStores:0,crossRouteHits:0,measuredQualificationNs:0});
const graphProof="exact-admitted-inputs-and-ordered-dag-v1",valueProof="exact-operand-bits-and-ordered-contraction-v1";
const elapsed=(clock,start)=>{const v=clock()-start;return Number.isFinite(v)?Math.max(0,v):0;};
const fingerprint=view=>createHash("sha256").update(view).digest("hex");
function account(totals,metrics){for(const k of Object.keys(totals))totals[k]+=metrics[k];}
function hit(metrics,node,out,products){
  metrics.hits++;metrics.scalarProductsEliminated+=products;metrics.restoredBytes+=out.byteLength;
  metrics.hitOperations[node.op]=(metrics.hitOperations[node.op]??0)+1;
}
function parameterIds(){
  const ids=new WeakMap();let serial=0n;
  return parameter=>{let id=ids.get(parameter);if(id===undefined){id=String(++serial);ids.set(parameter,id);}return id;};
}

export function createNativeTensorMemo({maxBytes=16*1024*1024,maxEntries=4096,resources,policy="eager",minGainNs=2500}={}){
  if(!validSize(maxBytes)||!validSize(maxEntries)||!validSize(minGainNs)||!["eager","adaptive"].includes(policy))_r13g1_fail("invalid capacity or policy");
  if(policy==="adaptive")return createAdaptiveMemo({maxBytes,maxEntries,resources,minGainNs});
  const records=new Map(),parameterId=parameterIds();
  let serial=0n,bytes=0,payloadBytes=0,resultBytes=0,evictions=0,resultEvictions=0,closed=false;
  const totals=counters(),token=()=>String(++serial),entryBytes=key=>128+2*key.length;
  function remove(key){
    const record=records.get(key);if(!record)return;
    records.delete(key);bytes-=record.bytes;payloadBytes-=record.payload?.byteLength??0;evictions++;
    if(record.kind==="op"&&record.payload){resultBytes-=record.payload.byteLength;resultEvictions++;}
  }
  function reclaim(target){
    while(bytes>target&&records.size)remove(records.keys().next().value);
    return bytes;
  }
  const client=nativeResourceClient(resources,"tensor-computation-memo",reclaim);
  const update=()=>client.update(bytes),ensure=()=>{if(closed)_r13g1_fail("closed cache");};
  function touch(key,record){records.delete(key);records.set(key,record);}
  function insert(key,payload,kind="op"){
    const record={key,id:token(),kind,bytes:entryBytes(key)};
    const size=record.bytes+(payload?.byteLength??0);
    if(closed||size>maxBytes||maxEntries===0)return record;
    while(records.size>=maxEntries||bytes+size>maxBytes)remove(records.keys().next().value);
    if(payload){record.payload=Buffer.from(payload);record.bytes=size;payloadBytes+=payload.byteLength;}
    records.set(key,record);bytes+=record.bytes;update();
    return record;
  }
  function input(shape,value,parameter,metrics){
    if(closed)return token();
    if(parameter){metrics.immutableInputs++;return "p:"+parameterId(parameter);}
    if(!(value instanceof Float32Array))_r13g1_fail("expected admitted f32 input");
    const view=raw(value);
    if(entryBytes("")+view.byteLength>maxBytes||maxEntries===0){metrics.inputMisses++;return token();}
    const key=JSON.stringify(["input",shape,fingerprint(view)]),record=records.get(key);
    if(record){
      metrics.inputBytesCompared+=view.byteLength;
      if(record.payload.equals(view)){touch(key,record);metrics.inputHits++;return record.id;}
      metrics.inputMisses++;return token();
    }
    metrics.inputMisses++;return insert(key,view,"input").id;
  }
  function operation(key){
    const record=records.get(key);
    if(record){touch(key,record);return record;}
    return insert(key);
  }
  function publish(record,value,metrics){
    if(closed||records.get(record.key)!==record||record.payload)return false;
    const view=raw(value);
    if(record.bytes+view.byteLength>maxBytes){metrics.retentionRejected++;return false;}
    touch(record.key,record);reclaim(maxBytes-view.byteLength);
    if(records.get(record.key)!==record){update();return false;}
    record.payload=Buffer.from(view);record.bytes+=view.byteLength;
    payloadBytes+=view.byteLength;resultBytes+=view.byteLength;bytes+=view.byteLength;update();
    if(records.get(record.key)===record){metrics.storedBytes+=view.byteLength;return true;}return false;
  }
  function describe(){return {_r13g1_schema,policy,maxBytes,maxEntries,entries:records.size,estimatedBytes:bytes,payloadBytes,resultBytes,identityBytes:bytes-resultBytes,evictions,resultEvictions,closed,...totals};}
  function run(scope){
    const ids=new Map(),pending=new Map(),metrics={proof:graphProof,...counters(),hitOperations:{}};
    function bind(id,shape,value,parameter){ids.set(id,input(shape,value,parameter,metrics));}
    function before(id,node,args,shapes,out,{variant,cacheable=true,products=0}){
      const dependencies=args.map(a=>ids.get(a));
      if(dependencies.some(x=>x===undefined))_r13g1_fail("missing dependency identity");
      const key=JSON.stringify(["op",scope,variant,node.op,node.shape,shapes,dependencies]),record=operation(key);
      ids.set(id,record.id);
      if(!cacheable)return false;
      if(record.payload){
        if(record.payload.byteLength!==out.byteLength)_r13g1_fail("invalid cached result extent");
        raw(out).set(record.payload);hit(metrics,node,out,products);return true;
      }
      metrics.misses++;pending.set(id,record);return false;
    }
    function after(id,out){const record=pending.get(id);if(!record)return;pending.delete(id);if(publish(record,out,metrics))metrics.storedKernels++;}
    return runHandle(bind,before,after,metrics,totals,describe,false);
  }
  const handle=Object.freeze({describe,clear(){ensure();reclaim(0);update();return describe();},close(){if(closed)return;reclaim(0);closed=true;client.close();}});
  states.set(handle,{ensure,describe,run,proof:graphProof});return handle;
}

// Cost-ranked value boundaries. Inputs are reference-counted immutable byte
// snapshots; results own their exact comparison evidence, not graph IDs.
// A bounded frequency sketch only predicts utility (never proves equality).
function createAdaptiveMemo({maxBytes,maxEntries,resources,minGainNs}){
  const policy="adaptive",records=new Map(),snapshots=new Map(),priority=createNativeUtilityQueue(),parameterId=parameterIds(),totals=counters();
  let bytes=0,payloadBytes=0,resultBytes=0,evictions=0,closed=false,copyNsPerByte=.2,sketch,observations=0;
  const sketchCapacity=Math.min(8192,Math.floor(maxBytes/128));
  const copyCost=n=>600+n*copyNsPerByte;
  function observeCopy(n,ns){
    if(n>=1024&&ns>0)copyNsPerByte=.875*copyNsPerByte+.125*Math.max(.05,Math.min(10,ns/n));
  }
  function hashes(key){
    let a=0x811c9dc5,b=0x9e3779b9;
    for(let i=0;i<key.length;i++){const c=key.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=Math.imul(b^c,0x85ebca6b);}
    return [a>>>0,b>>>0];
  }
  function frequency(key,increment){
    if(!sketch)return 1;
    const [a,b]=hashes(key),i=a%sketch.length,j=b%sketch.length;
    if(increment){
      if(sketch[i]<15)sketch[i]++;
      if(j!==i&&sketch[j]<15)sketch[j]++;
    }
    return Math.max(1,Math.min(sketch[i],sketch[j]));
  }
  function score(record,freq){
    // The full evidence size is a conservative denominator even when
    // several projections share the same operand snapshot.
    return Math.max(0,record.computeNs-copyCost(record.payloadSize)-minGainNs/2)*freq/Math.max(64,record.costBytes);
  }
  function release(s){
    if(--s.refs!==0)return;
    snapshots.delete(s.key);bytes-=s.bytes;payloadBytes-=s.payload.byteLength;
  }
  function remove(key){
    const r=records.get(key);if(!r)return;
    priority.remove(key);records.delete(key);
    bytes-=r.bytes;payloadBytes-=r.payload.byteLength;resultBytes-=r.payload.byteLength;evictions++;
    for(const s of r.snapshots)release(s);
  }
  function reclaim(target){
    while(bytes>target&&records.size)remove(priority.peek().key);
    if(bytes>target&&sketch){bytes-=sketch.byteLength;sketch=undefined;observations=0;}
    return bytes;
  }
  const client=nativeResourceClient(resources,"tensor-computation-memo",reclaim);
  const update=()=>client.update(bytes),ensure=()=>{if(closed)_r13g1_fail("closed cache");};
  function note(key){
    if(!sketch&&sketchCapacity>=16&&bytes+sketchCapacity<=maxBytes){
      sketch=new Uint8Array(sketchCapacity);bytes+=sketch.byteLength;update();
    }
    if(sketch&&++observations>=sketch.length*4){
      for(let i=0;i<sketch.length;i++)sketch[i]>>=1;
      observations=0;
      for(const [k,r] of records)priority.set(k,score(r,frequency(k,false)));
    }
    return frequency(key,true);
  }
  // Admission plans enough victims before changing any stored payload.
  // Shared operand evidence is counted as freed only after its last owner.
  function victims(required,keep,utility){
    if(required>maxBytes||maxEntries===0)return;
    const popped=[],counts=new Map();let freed=0;
    while(bytes+required-freed>maxBytes||records.size-popped.length>=maxEntries){
      const low=priority.peek();
      if(!low||low.priority>utility){
        for(const v of popped)priority.set(v.key,v.priority);
        return;
      }
      const v=priority.pop(),r=records.get(v.key);popped.push(v);freed+=r.bytes;
      for(const s of r.snapshots){
        const count=(counts.get(s)??0)+1;counts.set(s,count);
        if(count===s.refs&&!keep.has(s))freed+=s.bytes;
      }
    }
    return popped;
  }
  function publish(candidate,out,metrics,clock,computeNs){
    metrics.measuredKernelNs+=computeNs;
    if(closed||records.has(candidate.key))return false;
    const view=raw(out),payloadSize=view.byteLength,unique=new Map();
    for(const operand of candidate.operands)if(operand.view)unique.set(operand.key,operand);
    const evidence=[...unique.values()],metadata=192+2*candidate.key.length+16*evidence.length+2*(candidate.origin?.length??0),
      costBytes=metadata+payloadSize+evidence.reduce((n,s)=>n+s.view.byteLength+96+2*s.key.length,0);
    // Admission cost depends on actual copies (both input evidence and output).
    const newEvidence=evidence.filter(s=>!snapshots.has(s.key)),copied=payloadSize+newEvidence.reduce((n,s)=>n+s.view.byteLength,0),
      minimum=copyCost(payloadSize)+(candidate.freq===1?copyCost(copied):0)+minGainNs+(candidate.qualificationNs??0);
    if(computeNs<=minimum){metrics.retentionSkipped++;return false;}
    const required=metadata+payloadSize+newEvidence.reduce((n,s)=>n+s.view.byteLength+96+2*s.key.length,0),
      keep=new Set(evidence.map(s=>snapshots.get(s.key)).filter(Boolean)),
      description={computeNs,payloadSize,costBytes},utility=score(description,candidate.freq);
    const planned=victims(required,keep,utility);
    if(!planned){metrics.retentionRejected++;return false;}
    // Copy before commit; no caller-visible buffer becomes cache-owned.
    let output,created;
    const start=clock();
    try{
      output=Buffer.from(view);
      created=newEvidence.map(s=>({key:s.key,payload:Buffer.from(s.view),bytes:s.view.byteLength+96+2*s.key.length,refs:0}));
    }catch(e){
      for(const v of planned)priority.set(v.key,v.priority);
      if(e instanceof RangeError){metrics.retentionRejected++;return false;}throw e;
    }
    const ns=elapsed(clock,start);metrics.measuredCopyNs+=ns;observeCopy(copied,ns);
    for(const s of created){snapshots.set(s.key,s);bytes+=s.bytes;payloadBytes+=s.payload.byteLength;}
    const owned=evidence.map(s=>snapshots.get(s.key));for(const s of owned)s.refs++;
    for(const v of planned)remove(v.key);
    const record={...description,key:candidate.key,payload:output,snapshots:owned,bytes:metadata+payloadSize,
      ...(candidate.shared?{origin:candidate.origin}:{})};
    records.set(record.key,record);priority.set(record.key,score(record,candidate.freq));
    bytes+=record.bytes;payloadBytes+=payloadSize;resultBytes+=payloadSize;
    // Seed global retention with measured potential saving; subsequent
    // hits contribute the observed net saving of this cache.
    client.observe(Math.max(0,computeNs-copyCost(payloadSize)));update();
    if(records.get(record.key)===record){metrics.storedBytes+=copied;if(candidate.shared)metrics.sharedContractionStores++;return true;}return false;
  }
  function describe(){return {_r13g1_schema,policy,maxBytes,maxEntries,entries:records.size,estimatedBytes:bytes,payloadBytes,resultBytes,
    identityBytes:bytes-resultBytes,operandSnapshots:snapshots.size,evictions,resultEvictions:evictions,closed,minGainNs,copyNsPerByte,
    frequencyBytes:sketch?.byteLength??0,retainedResults:records.size,...totals};}
  function run(scope,clock,contractionPolicy){
    const bindings=new Map(),fingerprints=new Map(),pending=new Map(),metrics={proof:valueProof,...counters(),hitOperations:{}};
    function bind(id,shape,value,parameter){if(parameter){bindings.set(id,parameterId(parameter));metrics.immutableInputs++;}}
    function before(id,node,args,shapes,out,{variant,cacheable=true,products=0,values}){
      // The current measured policy targets expensive pure contractions.
      // Their outputs have independent storage, so admitted input views
      // remain valid through the kernel and can be snapshotted afterwards.
      if(!cacheable||products<1024||!["matmul","matmul_rows"].includes(node.op)||!values)return false;
      const operands=[],seenViews=new Map();
      for(let i=0;i<args.length;i++){
        const arg=args[i],p=bindings.get(arg);
        if(p!==undefined){operands.push({key:"p:"+p});continue;}
        const value=values[i];if(!(value instanceof Float32Array))return false;
        // Reject overlap even if a future layout adds in-place contractions.
        if(value.buffer===out.buffer&&value.byteOffset<out.byteOffset+out.byteLength&&out.byteOffset<value.byteOffset+value.byteLength)return false;
        const view=raw(value);let key=fingerprints.get(arg);
        if(key===undefined){key="v:"+view.byteLength+":"+fingerprint(view);fingerprints.set(arg,key);}
        const prior=seenViews.get(key);
        if(prior&&!prior.equals(view))return false;
        seenViews.set(key,view);
        const snapshot=snapshots.get(key);
        if(snapshot){
          metrics.inputBytesCompared+=view.byteLength;
          if(!snapshot.payload.equals(view)){metrics.inputMisses++;return false;}
          metrics.inputHits++;
        }else metrics.inputMisses++;
        operands.push({key,view});
      }
      const identity=[node.op,node.shape,shapes,operands.map(s=>s.key)];
      // The runtime admits these contractions under one ordered f32 policy.
      // Packed interpretation remains semantic; backend and threads do not.
      const shared=typeof contractionPolicy==="string"&&Array.isArray(variant)&&variant.length===3&&
        (variant[0]==="host"||variant[0]==="wasm-native"),
        origin=shared?String(scope[1])+":"+variant[0]:undefined,
        physicalKey=()=>JSON.stringify(["op",scope,variant,...identity]);
      let key=shared?JSON.stringify(["finite-ordered-contraction",contractionPolicy,variant.slice(1),...identity]):physicalKey(),
        record=records.get(key);
      if(!record&&shared){
        const physical=physicalKey(),prior=records.get(physical);
        if(prior){key=physical;record=prior;}
      }
      const freq=note(key);
      if(record){
        // Snapshot ownership guarantees that every dynamic operand was
        // compared above. A digest collision never authorizes a hit.
        if(record.payload.byteLength!==out.byteLength)_r13g1_fail("invalid cached result extent");
        const start=clock();raw(out).set(record.payload);
        const ns=elapsed(clock,start);metrics.measuredCopyNs+=ns;observeCopy(out.byteLength,ns);
        const saved=Math.max(0,record.computeNs-ns);
        metrics.estimatedAvoidedNs+=saved;client.observe(saved);
        priority.set(key,score(record,freq));
        if(record.origin!==undefined){metrics.sharedContractionHits++;if(record.origin!==origin)metrics.crossRouteHits++;}
        hit(metrics,node,out,products);return true;
      }
      metrics.misses++;pending.set(id,{key,operands,freq,start:clock(),shared,origin,physicalKey});return false;
    }
    function after(id,out){
      const item=pending.get(id);if(!item)return;pending.delete(id);
      const computeNs=elapsed(clock,item.start);
      if(item.shared){
        const started=clock();let finite=true;
        for(let i=0;i<out.length;i++)if(!Number.isFinite(out[i])){finite=false;break;}
        item.qualificationNs=elapsed(clock,started);metrics.measuredQualificationNs+=item.qualificationNs;
        // Exceptional results retain physical identity, including NaN bits.
        if(!finite){item.key=item.physicalKey();item.freq=note(item.key);item.shared=false;item.origin=undefined;}
      }
      if(publish(item,out,metrics,clock,computeNs))metrics.storedKernels++;
    }
    return runHandle(bind,before,after,metrics,totals,describe,true);
  }
  const handle=Object.freeze({describe,clear(){ensure();reclaim(0);update();return describe();},close(){if(closed)return;reclaim(0);closed=true;client.close();}});
  states.set(handle,{ensure,describe,run,proof:valueProof});return handle;
}
function runHandle(bind,before,after,metrics,totals,describe,valueAnchored){
  return {bind,before,after,valueAnchored,finish(){account(totals,metrics);return {...metrics,cache:describe()};},
    get scalarProductsEliminated(){return metrics.scalarProductsEliminated;},get hits(){return metrics.hits;}};
}
export function beginNativeTensorMemoRun(handle,scope,{clock=clockNs,contractionPolicy}={}){
  if(handle===undefined)return;
  const state=states.get(handle);if(!state)_r13g1_fail("expected a native tensor memo handle");state.ensure();return state.run(scope,clock,contractionPolicy);
}
export function describeNativeTensorMemo(handle){
  const state=states.get(handle);if(!state)_r13g1_fail("expected a native tensor memo handle");state.ensure();return state.describe();
}
export function summarizeNativeTensorMemo(handle,reports){
  if(handle===undefined)return;
  const state=states.get(handle);if(!state)_r13g1_fail("expected a native tensor memo handle");state.ensure();
  const result={proof:state.proof,...counters(),hitOperations:{}};
  for(const r of reports){
    if(!r)continue;
    for(const k of Object.keys(result))if(typeof result[k]==="number")result[k]+=r[k]??0;
    for(const [name,count] of Object.entries(r.hitOperations??{}))result.hitOperations[name]=(result.hitOperations[name]??0)+count;
  }
  return {...result,cache:state.describe()};
}
