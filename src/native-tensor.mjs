// Tensor numerical semantics on the existing canonical GS expression DAG.
// f32 operations round after every primitive; reductions use increasing index
// order and matmul does not contract multiply/add into FMA. Host exp is rounded
// to f32 but is not asserted to be bit-identical across different math libraries.
import {lexNative} from "./native-lexer.mjs";
import {encodeNativeExpressionGraph,nativeExpressionGraphStats} from "./native-expression-graph.mjs";
import {hashObject} from "./snapshot.mjs";
import {createTensorBackend,tensorBackendCapabilities,selectTensorExecutionBackend} from "./native-tensor-backend.mjs";
import {planNativeTensorSimdArena} from "./native-tensor-simd.mjs";
import {resolveNativeTensorWeight,decodeNativeTensorWeights,packedNativeTensorMatmul} from "./native-tensor-packed.mjs";

const schema="gs-code/native-tensor-v1",numericPolicy="f32-rne-ordered-no-fma-host-exp-v1";
const owned=new WeakSet(),f=Math.fround;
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
const unary=Object.freeze({relu:a=>Math.max(a,0)});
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
  }else if(op==="transpose"){
    arity(1);if(shapes[0].length!==2)fail("transpose requires rank two");
    shape=shapeOf([shapes[0][1],shapes[0][0]]);
  }else if(op==="rmsnorm"){
    arity(3);
    if(!shapes[0].length||shapes[1].length!==1||shapes[1][0]!==shapes[0].at(-1)||shapes[2].length)fail("rmsnorm requires a last-axis weight vector and scalar epsilon");
    shape=shapes[0];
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
function parse(source){
  if(typeof source!=="string")fail("expected tensor source");
  const tokens=lexNative(source),bindings=new Map(),inputs=new Map(),outputs=new Map();
  let i=0;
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
    const n=name();
    if(peek()!=="("){
      if(!bindings.has(n))fail("unknown value "+n);
      return bindings.get(n);
    }
    i++;const args=[];
    if(peek()!==")")for(;;){args.push(expression());if(peek()!==",")break;i++;}
    take(")");return operation(n,args);
  }
  while(peek()){
    const kind=peek();i++;
    if(!["input","let","output"].includes(kind))fail("expected input, let or output");
    const n=name();
    if(bindings.has(n))fail("duplicate value "+n);
    let node;
    if(kind==="input"){
      take(":");take("f32");
      node=Object.freeze({op:"tensor-input",type:"f32",name:n,shape:parseShape()});
      inputs.set(n,node);
    }else{take("=");node=expression();if(kind==="output")outputs.set(n,node);}
    take(";");bindings.set(n,node);
  }
  if(!outputs.size)fail("at least one output is required");
  return {inputs,outputs};
}
const sortedEntries=map=>[...map].sort(([a],[b])=>a<b?-1:a>b?1:0);
export function compileNativeTensor(source){
  if(owned.has(source))return source;
  const {inputs,outputs}=parse(source),entries=sortedEntries(outputs);
  const graph=encodeNativeExpressionGraph(entries.map(([,node])=>node));
  const body=Object.freeze({schema,numericPolicy,
    inputs:Object.freeze(sortedEntries(inputs).map(([name,node])=>Object.freeze({name,type:node.type,shape:node.shape}))),
    outputs:Object.freeze(entries.map(([name],i)=>Object.freeze({name,node:graph.roots[i]}))),graph});
  const model=Object.freeze({...body,semanticHash:hashObject(body)});
  owned.add(model);return model;
}
export function describeNativeTensor(source,{optimize=true,includeGraph=true,outputs}={}){
  const model=compileNativeTensor(source),plan=choosePlan(model,outputs??model.outputs.map(o=>o.name),Boolean(optimize),optimize?"auto":false);
  const {graph,...metadata}=model;
  return {...metadata,...(includeGraph?{graph}:{}),graphStats:nativeExpressionGraphStats(graph),
    execution:{outputs:plan.outputs.map(o=>o.name),nodes:plan.order.length,operations:plan.order.map(id=>plan.fusions.has(id)?"stream_attention":graph.nodes[id].op),fusedAttention:plan.order.filter(id=>plan.fusions.has(id)).length,estimated:plan.cost},hardware:tensorBackendCapabilities()};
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
function transferCandidate(nodes,id,args,uses,reuseBuffers,fusion){
  const node=nodes[id],local=!fusion&&(Object.hasOwn(binary,node.op)||Object.hasOwn(unary,node.op)||node.op==="softmax"||node.op==="causal_mask");
  if(!reuseBuffers||!local)return undefined;
  const frequencies=new Map();for(const arg of args)frequencies.set(arg,(frequencies.get(arg)??0)+1);
  return args.find(arg=>uses[arg]===frequencies.get(arg)&&sameShape(nodes[arg].shape,node.shape));
}
function directPackedInputs(model,plan,packed){
  const nodes=model.graph.nodes,direct=new Set(packed.keys());
  for(const o of plan.outputs)direct.delete(o.node);
  for(const id of plan.order){
    const node=nodes[id],fusion=plan.fusions.get(id),args=fusion?.args??node.args??[];
    for(let i=0;i<args.length;i++)if(fusion||node.op!=="matmul"||i!==1)direct.delete(args[i]);
  }
  return direct;
}
function estimatePlan(model,plan,reuseBuffers){
  const nodes=model.graph.nodes,uses=plan.uses.slice(),bytes=id=>plan.directPacked?.has(id)?0:product(nodes[id].shape)*4;
  let live=0,peakLiveBytes=0,allocatedBytes=0;
  const allocate=n=>{live+=n;allocatedBytes+=n;peakLiveBytes=Math.max(peakLiveBytes,live);};
  for(const id of plan.order){
    const node=nodes[id],fusion=plan.fusions.get(id),args=fusion?.args??node.args??[];
    if(node.op==="tensor-input"){allocate(bytes(id));continue;}
    const transfer=transferCandidate(nodes,id,args,uses,reuseBuffers,fusion);
    if(transfer===undefined)allocate(bytes(id));
    if(fusion){const scratch=nodes[args[1]].shape[0]*4;allocate(scratch);live-=scratch;}
    for(const arg of args)if(--uses[arg]===0&&arg!==transfer)live-=bytes(arg);
  }
  return {peakLiveBytes,allocatedBytes};
}
const planCache=new WeakMap();
function choosePlan(model,requested,reuseBuffers,fuseAttention,packed){
  if(![true,false,"auto"].includes(fuseAttention))fail("invalid attention strategy");
  let cache=planCache.get(model);if(!cache){cache=new Map();planCache.set(model,cache);}
  const key=JSON.stringify([requested,reuseBuffers,fuseAttention]);
  if(!packed?.size&&cache.has(key))return cache.get(key);
  function prepare(plan){
    if(packed?.size)plan.directPacked=directPackedInputs(model,plan,packed);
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
  if(!packed?.size)cache.set(key,selected);return selected;
}
const special=Object.freeze({"NaN":NaN,"Infinity":Infinity,"+Infinity":Infinity,"-Infinity":-Infinity,"-0":-0});
function decodeNumber(x){
  if(typeof x==="number")return x;
  if(typeof x==="string"&&Object.hasOwn(special,x))return special[x];
  fail("tensor elements must be numbers or explicit non-finite/signed-zero tags");
}
function encodeNumber(x){
  return Object.is(x,-0)?"-0":Number.isNaN(x)?"NaN":x===Infinity?"Infinity":x===-Infinity?"-Infinity":x;
}
function inputValue(data,size,name,out=new Float32Array(size)){
  if(!(Array.isArray(data)||data instanceof Float32Array)||data.length!==size)fail("wrong input length for "+name+": expected "+size);
  for(let i=0;i<size;i++)out[i]=decodeNumber(data[i]);
  return out;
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
function softmaxRow(a,start,out,dest,width){
  let max=-Infinity,total=0;
  for(let j=0;j<width;j++)max=Math.max(max,a[start+j]);
  for(let j=0;j<width;j++){
    const value=f(Math.exp(f(a[start+j]-max)));
    out[dest+j]=value;total=f(total+value);
  }
  for(let j=0;j<width;j++)out[dest+j]=f(out[dest+j]/total);
}
function causalOffset(value){
  const offset=value[0];if(!Number.isSafeInteger(offset))fail("causal offset must be an exact integer");return offset;
}
function streamAttention(args,argShapes,out,allocate,release,masked,hardware,scratch){
  const [q,k,v,scale,offset]=args,[m,d]=argShapes[0],[n]=argShapes[1],dv=argShapes[2][1];
  const limit=masked?causalOffset(offset):Infinity,row=allocate(scratch??new Float32Array(n));
  let products=0;
  for(let i=0;i<m;i++){
    const count=Math.max(0,Math.min(n,i+limit+1));
    if(!hardware.scores(q.subarray(i*d,(i+1)*d),k,row,d,n,count,scale[0])){
      for(let j=0;j<n;j++){
        if(j>=count){row[j]=-Infinity;continue;}
        let sum=0;
        for(let t=0;t<d;t++)sum=f(sum+f(q[i*d+t]*k[j*d+t]));
        row[j]=f(sum*scale[0]);
      }
    }
    softmaxRow(row,0,row,0,n);
    if(!hardware.matmul(row,v,out.subarray(i*dv,(i+1)*dv),1,n,dv)){
      for(let t=0;t<n;t++){
        const x=row[t];
        for(let j=0;j<dv;j++)out[i*dv+j]=f(out[i*dv+j]+f(x*v[t*dv+j]));
      }
    }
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
  }else if(op==="rmsnorm"){
    const [a,w,eps]=args,width=shape.at(-1),epsilon=eps[0];
    if(!(epsilon>0&&Number.isFinite(epsilon)))fail("rmsnorm epsilon must be positive finite");
    for(let i=0;i<out.length;i+=width){
      // Binary32 ordered reduction and explicit rounding at each primitive.
      let sum=0;for(let j=0;j<width;j++)sum=f(sum+f(a[i+j]*a[i+j]));
      const denom=f(Math.sqrt(f(f(sum/width)+epsilon)));
      for(let j=0;j<width;j++)out[i+j]=f(f(a[i+j]/denom)*w[j]);
    }
  }else fail("unsupported kernel "+op);
}
// Ownership is per execution. No input mutation, stale activation cache or
// hidden numerical reassociation. A buffer may transfer only at its last
// use and only into an element-local or row-local operation of equal shape.
export function runNativeTensor(source,inputs,{outputs,reuseBuffers=true,fuseAttention=reuseBuffers?"auto":false,backend="auto",directPackedWeights=reuseBuffers}={}){
  const model=compileNativeTensor(source),{nodes}=model.graph;
  if(!inputs||typeof inputs!=="object"||Array.isArray(inputs))fail("expected named inputs");
  const declared=new Set(model.inputs.map(x=>x.name));
  for(const name of Object.keys(inputs))if(!declared.has(name))fail("unknown input "+name);
  const requested=outputs??model.outputs.map(o=>o.name),packed=new Map();
  // Only demanded bindings are decoded or validated. Packing is explicit;
  // the same f32 graph may be bound to dense or compact decoded values.
  for(const id of choosePlan(model,requested,reuseBuffers,false).order){
    const node=nodes[id];if(node.op!=="tensor-input"||!Object.hasOwn(inputs,node.name))continue;
    const weight=resolveNativeTensorWeight(inputs[node.name]);
    if(weight){if(!sameShape(weight.shape,node.shape))fail("packed input shape mismatch for "+node.name);packed.set(id,weight);}
  }
  const plan=choosePlan(model,requested,reuseBuffers,fuseAttention,directPackedWeights?packed:undefined),direct=plan.directPacked??new Set();
  const uniqueWeights=new Set(packed.values());
  const packedWeightBytes=[...uniqueWeights].reduce((s,w)=>s+w.storageBytes,0),denseEquivalentWeightBytes=[...uniqueWeights].reduce((s,w)=>s+w.denseBytes,0);
  let vectorProducts=0;
  if(backend==="auto")for(const id of plan.order){
    const node=nodes[id],fusion=plan.fusions.get(id);
    if(fusion){
      const [q,k,v]=fusion.args.map(a=>nodes[a].shape),[m,d]=q,[n]=k,dv=v[1];
      vectorProducts+=m*n*(d-d%4+dv-dv%4);
    }else if(node.op==="matmul"&&!direct.has(node.args[1])){
      const [m,n]=node.shape,k=nodes[node.args[0]].shape[1];
      vectorProducts+=m*k*(n-n%4);
    }
  }
  const effective=selectTensorExecutionBackend(backend,{vectorProducts,arenaUpperBytes:plan.cost.allocatedBytes+32*plan.order.length});
  let layout,hardware;
  if(effective==="wasm-simd"){
    layout=planNativeTensorSimdArena(nodes,plan,reuseBuffers,transferCandidate);
    try{hardware=createTensorBackend(effective,{arenaBytes:layout.byteLength,requested:backend});}
    catch(e){if(backend!=="auto"||!(e instanceof RangeError))throw e;layout=undefined;hardware=createTensorBackend("js");}
  }else hardware=createTensorBackend(effective);
  const values=new Map(),uses=plan.uses.slice(),operations={};
  const buffer=(id,clear=false)=>layout?hardware.view(layout.offsets.get(id),product(nodes[id].shape),clear):new Float32Array(product(nodes[id].shape));
  let allocatedBytes=0,liveBytes=0,peakLiveBytes=0,inPlaceReuses=0,kernelCalls=0,matmulScalarProducts=0,fusedAttention=0,packedMatmulCalls=0;
  const allocate=value=>{
    allocatedBytes+=value.byteLength;liveBytes+=value.byteLength;
    peakLiveBytes=Math.max(peakLiveBytes,liveBytes);return value;
  };
  for(const id of plan.order){
    const node=nodes[id],fusion=plan.fusions.get(id),args=fusion?.args??node.args??[];
    if(node.op==="tensor-input"){
      if(!Object.hasOwn(inputs,node.name))fail("missing input "+node.name);
      if(direct.has(id))values.set(id,packed.get(id));
      else if(packed.has(id))values.set(id,allocate(decodeNativeTensorWeights(packed.get(id),buffer(id))));
      else values.set(id,allocate(inputValue(inputs[node.name],product(node.shape),node.name,buffer(id))));continue;
    }
    const frequencies=new Map();for(const arg of args)frequencies.set(arg,(frequencies.get(arg)??0)+1);
    const transfer=transferCandidate(nodes,id,args,uses,reuseBuffers,fusion);
    const out=transfer===undefined?allocate(buffer(id,true)):values.get(transfer);
    if(transfer!==undefined)inPlaceReuses++;
    const data=args.map(arg=>values.get(arg)),shapes=args.map(arg=>nodes[arg].shape);
    if(fusion){
      const scratch=layout?hardware.view(layout.scratch.get(id),shapes[1][0]):undefined;
      matmulScalarProducts+=streamAttention(data,shapes,out,allocate,a=>{liveBytes-=a.byteLength;},fusion.masked,hardware,scratch);
      fusedAttention++;operations.stream_attention=(operations.stream_attention??0)+1;
    }else{
      if(node.op==="matmul"&&direct.has(args[1])){
        packedNativeTensorMatmul(data[1],data[0],out,node.shape[0],shapes[0][1],node.shape[1],hardware);
        packedMatmulCalls++;
      }else kernel(node,data,shapes,out,hardware);
      operations[node.op]=(operations[node.op]??0)+1;
      if(node.op==="matmul")matmulScalarProducts+=node.shape[0]*node.shape[1]*nodes[args[0]].shape[1];
    }
    kernelCalls++;
    for(const [arg,count] of frequencies){
      uses[arg]-=count;
      if(uses[arg]===0){
        if(arg!==transfer&&!direct.has(arg))liveBytes-=values.get(arg).byteLength;
        values.delete(arg);
      }
    }
    values.set(id,out);
  }
  const result=Object.fromEntries(plan.outputs.map(({name,node})=>[name,{type:"f32",shape:nodes[node].shape,data:Array.from(values.get(node),encodeNumber)}]));
  return {schema:"gs-code/native-tensor-execution-v1",semanticHash:model.semanticHash,outputs:result,
    metrics:{reachableNodes:plan.order.length,kernelCalls,operations,matmulScalarProducts,allocatedBytes,peakLiveBytes,inPlaceReuses,fusedAttention,
      estimated:plan.cost,hardware:hardware.report(),...(packed.size?{packedWeights:{storageBytes:packedWeightBytes,denseEquivalentBytes:denseEquivalentWeightBytes,directInputs:direct.size,materializedInputs:packed.size-direct.size,matmulCalls:packedMatmulCalls,peakWorkingSetBytes:peakLiveBytes+packedWeightBytes,identities:[...uniqueWeights].map(w=>w.identity)}}:{}),accounting:"owned f32 tensor buffers only; excludes host heap, input/output JSON and allocator/GC overhead"}};
}

// Compare concrete execution, not a universal floating-point proof.
export function compareNativeTensor(source,inputs,{outputs,fuseAttention="auto",backend="auto"}={}){
  const model=compileNativeTensor(source);
  const baseline=runNativeTensor(model,inputs,{outputs,reuseBuffers:false,fuseAttention:false,backend:"js",directPackedWeights:false});
  const candidate=runNativeTensor(model,inputs,{outputs,fuseAttention,backend});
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
export const serializeNativeTensorResult=result=>result;
