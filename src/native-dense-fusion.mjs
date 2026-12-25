import { nativeRegionScalarBinding, nativeRegionScalarExpression, prepareNativeMultiGraph } from './native-owned-sequence.mjs';
import { isNativePersistentSequence, nativeSequenceAt } from './native-persistent-sequence.mjs';
import { validateNativeProgram, nativeFunctionTotal, evaluateNative, evaluateNativeCountedRecurrence, isAdmittedNativeSequence, nativeDependencies } from './native-language.mjs';
import { countedRecurrence, countedFoldRecurrence } from './native-recurrence-state.mjs';
import { specializeNativeJointMoments, evaluateNativeMomentBatch } from './native-expression-graph.mjs';
import { mapNativeExpressionGraph, encodeNativeExpressionGraph, shareNativeExpressionRoots, nativeExpressionGraphStats } from './native-expression-graph.mjs';
import { recurrencePolynomialTerms, termExpression } from './native-recurrence-scaled.mjs';
import { hashObject } from './snapshot.mjs';
import { nativeFunctions as laws } from '../scripts/legacy-archive/generated/native-storage.mjs';

// Lower independently indexed GS stages to one scalar pipeline and
// one owned record traversal. The pointwise analysis is shared with
// sparse demand: no second definition of independence is introduced.

const variable=(name,type="int")=>({op:"var",type,name});
const int=n=>({op:"literal",type:"int",value:String(n)});
const op=(name,type,...args)=>({op:name,type,args});
const call=(fn,type,...args)=>({op:"call",type,callee:fn.name,args});
const parameter=(name,type="int")=>({name,type});
const vars=parameters=>parameters.map(p=>variable(p.name,p.type));
const programs=new WeakMap();

// Synthetic declarations are canonical typed GS, not target-specific
// snippets. Their names are derived from structural identities. A
// collision with a source declaration or distinct body is resolved
// before validation, never used as an equivalence witness.
function declarations(program){
  let cache=programs.get(program);
  if(!cache){cache={pool:new Map(),templates:new Map(),executables:new Map()};programs.set(program,cache);}
  const {pool,templates,executables}=cache,
    source=new Map(program.functions.map(f=>[f.name,f])),added=new Map();
  let recording;
  function include(entry){
    const existing=added.get(entry.fn.name);
    if(existing&&existing.key!==entry.key)throw Error("GS dense fusion: declaration identity conflict");
    added.set(entry.fn.name,entry);
    recording?.set(entry.fn.name,entry);
  }
  function define(prefix,parameters,resultType,body){
    const shape={parameters,resultType,requires:[],ensures:[],body},
      identity={parameters,resultType,body:encodeNativeExpressionGraph([body])},
      key=JSON.stringify([prefix,identity]),id=hashObject(identity);
    let name="gs_dense_"+prefix+"_"+id;
    while(source.has(name)||added.has(name)&&added.get(name).key!==key)name+="_";
    let entry=pool.get(key);
    if(!entry||entry.fn.name!==name){
      entry={key,fn:{name,...shape}};
      // Bound reconstructible compiler metadata. Code identities do
      // not depend on allocation order or on this cache's retention.
      if(pool.size>=128)pool.delete(pool.keys().next().value);
      pool.set(key,entry);
    }
    include(entry);return entry.fn;
  }
  function template(key,build){
    const known=templates.get(key);
    if(known){for(const entry of known.declarations)include(entry);return known.value;}
    recording=new Map();
    try{
      const value=build();
      if(templates.size>=64)templates.delete(templates.keys().next().value);
      templates.set(key,{value,declarations:[...recording.values()]});return value;
    }finally{recording=undefined;}
  }
  return {define,template,finish(){
    const entries=[...added.values()].sort((a,b)=>a.fn.name.localeCompare(b.fn.name)),
      key=JSON.stringify(entries.map(e=>e.key));
    let executable=executables.get(key)?.deref();
    if(!executable)executable=validateNativeProgram({schema:program.schema,
      functions:[...program.functions,...entries.map(e=>e.fn)]});
    if(executables.size>=8)executables.delete(executables.keys().next().value);
    executables.set(key,new WeakRef(executable));return executable;
  }};
}

function describe(program,node,functions){
  const law=nativePointwiseStage(program,node.fn);
  if(!law)return;
  let a=0,b=0;
  const env=new Map(node.fn.parameters.map(p=>[p.name,p.type==="ints"?node.deps[a++]:node.args[b++]]));
  const length=BigInt(node.length),count=law.map?length:nativeRegionScalarBinding(law.count,env,functions);
  if(typeof count!=="bigint")return;
  const captures=law.captures.map(e=>e.type==="ints"?env.get(e.name):nativeRegionScalarBinding(e,env,functions));
  if(captures.some((v,i)=>law.captures[i].type==="ints"?!v||typeof v!=="object":
    law.captures[i].type==="bool"?typeof v!=="boolean":typeof v!=="bigint"))return;
  const active=laws.storage_pointwise_extent(count,length);
  return {node,law,count,active,complete:active===length,captures,
    deps:[node.deps[0],...captures.filter((_,i)=>law.captures[i].type==="ints")]};
}

// For a valid index the current cell has not yet been written by its
// own stage. Replace mutable reads at that index with the incoming
// scalar. The invariant length is supplied explicitly. All other
// array reads address immutable captures, including shifted indices.
function cellFunction(d,define,scalarCaptures=new Set(),captureGeometry){
  const {step,map}=d.law,guarded=!d.complete,previous=variable("v"),index=variable("i"),length=variable("length"),
    captureParameters=step.parameters.slice(2).map((p,i)=>parameter("c"+i,scalarCaptures.has(i)?"int":p.type)),
    parameters=[parameter("v"),parameter("i"),parameter("length"),
      ...(guarded?[parameter("active")]:[]),...captureParameters],
    state=step.parameters[0].name,bindings=new Map([[state,previous],[step.parameters[1].name,index],
      ...step.parameters.slice(2).map((p,i)=>[p.name,variable("c"+i,captureParameters[i].type)])]),
    localCells=new Set([...scalarCaptures].map(i=>step.parameters[i+2].name));
  if(!map)localCells.add(state);
  let body=mapNativeExpressionGraph([step.body],(e,args)=>{
    if(e.op==="var")return bindings.get(e.name);
    if(e.op==="ints_get"&&localCells.has(e.args[0].name))
      return captureGeometry?.get(e.args[0].name)?.present===false?args[2]:bindings.get(e.args[0].name);
    if(e.op==="ints_len"&&localCells.has(e.args[0].name)){
      const geometry=captureGeometry?.get(e.args[0].name);
      return geometry?int(geometry.length):length;
    }
    if(!map&&e.op==="ints_set")return args[2];
    if(!map&&e.type==="ints"&&e.op==="if")return op("if","int",...args);
    return args?{...e,args}:e;
  })[0];
  // The previous scalar is an eager function argument: an inactive
  // stage or conditional must not duplicate its upstream computation.
  if(guarded)body=op("if","int",op("lt","bool",index,variable("active")),body,previous);
  return define("cell",parameters,"int",body);
}

// Reuse the canonical integer-ring optimizer across the scalar pipeline.
// Immutable reads become exact symbolic atoms; equal reads share an atom.
// No floating arithmetic, sampled equality, or new rewrite engine.
const ring=new Set(["add","sub","mul","neg"]);
function composeArithmetic(applications,initial,index,length){
  if(applications.length<2)return;
  let value=initial;
  for(const {fn,args} of applications){
    const pending=[fn.body],seen=new Set();
    while(pending.length){
      const e=pending.pop();if(seen.has(e))continue;seen.add(e);
      if(seen.size>128||!["var","literal","ints_get","ints_len",...ring].includes(e.op))return;
      pending.push(...(e.args??[]));
    }
    const bindings=new Map(fn.parameters.map((p,i)=>[p.name,[value,index,length,...args][i]]));
    value=mapNativeExpressionGraph([fn.body],(e,children)=>
      e.op==="var"?bindings.get(e.name):children?{...e,args:children}:e)[0];
    const stats=nativeExpressionGraphStats(encodeNativeExpressionGraph([value]));
    if(stats.nodes>512||stats.depth>192)return;
  }
  value=shareNativeExpressionRoots([value])[0];
  const atoms=new Map(),bindings=new Map();
  const root=mapNativeExpressionGraph([value],(e,args)=>{
    if(e.type!=="int")return undefined;
    if(e.op==="literal")return e;
    if(ring.has(e.op))return op(e.op,"int",...args);
    if(!atoms.has(e)){
      const name="a"+atoms.size;
      atoms.set(e,variable(name));bindings.set(name,e);
    }
    return atoms.get(e);
  })[0];
  const names=[...bindings.keys()],terms=recurrencePolynomialTerms(root,names.map(name=>parameter(name)));
  if(!terms)return {value,optimized:false};
  const candidate=termExpression(terms,names);
  // The same exact polynomial normal form used by GS recurrence
  // certificates combines repeated atoms. Keep only a smaller ring
  // expression; expensive expanded polynomials retain their factored DAG.
  const cost=e=>encodeNativeExpressionGraph([e]).nodes.reduce((n,v)=>n+(ring.has(v.op)?1:0),0);
  if(cost(candidate)>=cost(root))return {value,optimized:false};
  const composed=mapNativeExpressionGraph([candidate],(e,args)=>
    e.op==="var"?bindings.get(e.name):args?{...e,args}:e)[0];
  return {value:composed,optimized:true};
}

function kernel(chain,base,mapped,registry){
  const parameters=[],actual=[],deps=[mapped.get(base)],applicationArgs=[],arrayParameters=new Map();
  let active=0n,sourceIterations=0n;
  function capture(type,value){
    if(type==="ints"&&arrayParameters.has(value))return arrayParameters.get(value);
    const p=parameter("p"+parameters.length,type),v=variable(p.name,p.type);
    parameters.push(p);
    if(type==="ints"){deps.push(mapped.get(value));arrayParameters.set(value,v);}
    else actual.push(value);
    return v;
  }
  for(const d of chain){
    active=laws.storage_pointwise_union(active,d.active,BigInt(d.node.length));
    sourceIterations+=d.count>0n?d.count:0n;
    const args=[];
    if(!d.complete)args.push(capture("int",d.active));
    for(let i=0;i<d.captures.length;i++)args.push(capture(d.law.captures[i].type,d.captures[i]));
    applicationArgs.push(args);
  }
  if(deps.some(n=>!n))throw Error("GS dense fusion: missing external version");
  // Direct-write is a full-coverage kernel, not a second copy loop.
  // Partial prefixes use the existing bulk-copy route.
  const fresh=active===BigInt(chain[0].node.length),
    shape=JSON.stringify([fresh,chain.map(d=>[d.law.step.name,d.law.map,d.complete]),
      applicationArgs.map(args=>args.map(a=>a.name))]);
  const {fn,freshFn,algebraic}=registry.template(shape,()=>{
    const define=registry.define,owner=parameter("s","ints"),clock=parameter("i"),
      length=parameter("length"),limit=parameter("limit"),
      ownerVar=variable("s","ints"),index=variable("i"),len=variable("length"),
      inputs=vars(parameters),freshInput=parameter("base","ints"),
      applications=chain.map((d,i)=>({fn:cellFunction(d,define),args:applicationArgs[i]}));
    let algebraic=false;
    function build(separate){
      const extra=separate?[freshInput]:[],old=variable(separate?"base":"s","ints"),
        initial=op("ints_get","int",old,index,int(0)),composed=composeArithmetic(applications,initial,index,len);
      let value=initial;
      if(composed){value=composed.value;algebraic||=composed.optimized;}
      else for(const {fn,args} of applications)value=call(fn,"int",value,index,len,...args);
      const step=define("step",[owner,clock,length,...extra,...parameters],"ints",
        op("ints_set","ints",ownerVar,index,value));
      const size=op("ints_len","int",ownerVar),count=separate?size:variable("limit");
      return define("pass",[owner,...extra,limit,...parameters],"ints",
        {op:"iterate",type:"ints",callee:step.name,args:[count,ownerVar,size,...vars(extra),...inputs]});
    }
    return {fn:build(false),freshFn:fresh?build(true):undefined,algebraic};
  });
  return {fn,freshFn,deps,args:[active,...actual],dense:{
    stages:chain.length,active,sourceIterations,algebraic,hasMap:chain.some(d=>d.law.map)}};
}

export function prepareNativeDenseGraph(graph){
  const program=graph.executable,functions=new Map(program.functions.map(f=>[f.name,f])),
    descriptions=new Map(),reachable=new Set(),uses=new Map(),
    pending=graph.demands.flatMap(d=>d.node?[d.node]:d.deps);
  const use=n=>uses.set(n,(uses.get(n)??0)+1);
  for(const n of pending)use(n);
  while(pending.length){
    const n=pending.pop();
    if(reachable.has(n))continue;
    reachable.add(n);
    if(!n.fn)continue;
    const d=describe(program,n,functions);
    if(d)descriptions.set(n,d);
    for(const dep of d?.deps??n.deps){use(dep);pending.push(dep);}
  }
  if(!descriptions.size)return;
  const absorbed=new Set();
  for(const [n,d] of descriptions){
    const parent=d.deps[0];
    if(uses.get(parent)===1&&descriptions.has(parent))absorbed.add(parent);
  }
  // Preserve every named/demanded or multiply read intermediate.
  // Only exclusive primary edges collapse; an immutable capture of
  // that version counts as another edge even if its argument aliases.
  const opportunity=absorbed.size>0||[...descriptions.values()].some(d=>
    d.law.map||d.count>d.active||d.complete&&uses.get(d.deps[0])>1);
  if(!opportunity)return;
  const registry=declarations(program),nodes=[],mapped=new Map();
  let fusedStages=0,pointwiseKernels=0,algebraicKernels=0,sourceIterations=0n;
  for(const n of graph.nodes){
    if(!reachable.has(n)||absorbed.has(n))continue;
    let next;
    const d=descriptions.get(n);
    if(d){
      const chain=[d];let parent=d.deps[0];
      while(absorbed.has(parent)){
        const prior=descriptions.get(parent);chain.push(prior);parent=prior.deps[0];
      }
      chain.reverse();
      // Large candidates can retain their original staged execution.
      if(chain.length>64)return;
      const lowered=kernel(chain,parent,mapped,registry);
      fusedStages+=chain.length-1;pointwiseKernels++;if(lowered.dense.algebraic)algebraicKernels++;
      sourceIterations+=lowered.dense.sourceIterations;
      next={...n,...lowered,work:{iterations:lowered.dense.active,copies:0n}};
    }else next={...n,...(n.deps?{deps:n.deps.map(dep=>mapped.get(dep))}:{})};
    next.id=nodes.length;nodes.push(next);mapped.set(n,next);
  }
  const demands=graph.demands.map(d=>d.node?{...d,node:mapped.get(d.node)}:{...d,deps:d.deps.map(n=>mapped.get(n))}),
    executable=registry.finish(),validated=new Map(executable.functions.map(f=>[f.name,f]));
  for(const n of nodes)if(n.fn){
    n.fn=validated.get(n.fn.name);
    if(n.freshFn)n.freshFn=validated.get(n.freshFn.name);
  }
  for(const d of demands)if(d.fn)d.fn=validated.get(d.fn.name);
  return {...graph,nodes,demands,executable,denseFusion:{fusedStages,pointwiseKernels,algebraicKernels,sourceIterations}};
}


// A captured derived version can become a scalar only if all its
// element reads select the current index. Its length remains invariant.
// The caller establishes equal logical lengths before applying this law.
function localCapture(step,position,first=2,clockPosition=1){
  const name=step.parameters[position+first].name,clock=step.parameters[clockPosition].name,
    seen=new Set(),pending=[step.body];
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
    if(e.op==="ints_get"&&e.args[0].name===name&&
      (e.args[1].op!=="var"||e.args[1].name!==clock))return false;
    pending.push(...(e.args??[]));
  }
  return true;
}

// Scalar consumers describe observations of the same immutable version
// graph. A fold is an ordered state transition, not an assumed associative
// reduction. Extract only admitted seeds/indices and scalar captures.
const scalarType=t=>t==="int"||t==="bool";
const literal=v=>typeof v==="boolean"?{op:"literal",type:"bool",value:v}:int(v);
const scalarKey=v=>typeof v+":"+String(v);
class UnsupportedStream extends Error {}
const declineStream=()=>{throw new UnsupportedStream();};
function streamExpression(root,program,functions,allScalar=false){
  const result=nativeRegionScalarExpression(root,program,functions,allScalar);
  if(!result)declineStream();
  return result;
}

function streamConsumers(graph,outputs){
  const program=graph.executable,functions=new Map(program.functions.map(f=>[f.name,f])),
    lanes=new Map(outputs.map((n,i)=>[n,i])),slots=[],intern=new Map(),consumers=[];
  function observe(key,description){
    let slot=intern.get(key);
    if(!slot){slot={...description,slot:slots.length};slots.push(slot);intern.set(key,slot);}
    return slot;
  }
  try{
    for(const d of graph.demands){
      if(d.node){consumers.push({lane:lanes.get(d.node)});continue;}
      let a=0,b=0;
      const env=new Map(d.fn.parameters.map(p=>[p.name,p.type==="ints"?d.deps[a++]:d.args[b++]])),
        names=new Set(env.keys()),observations=[];
      const binding=e=>{
        const v=nativeRegionScalarBinding(e,env,functions);
        if(typeof v!=="bigint"&&typeof v!=="boolean")declineStream();
        return v;
      };
      const collection=e=>{
        const n=e?.op==="var"?env.get(e.name):undefined;
        if(!n||typeof n!=="object"||!Number.isSafeInteger(n.length))declineStream();
        return n;
      };
      const reference=o=>{
        let name="gs_stream_"+observations.length;
        while(names.has(name))name+="_";
        names.add(name);observations.push({name,...o});
        return variable(name,o.type);
      };
      // Do not hoist a potentially expensive optional reduction out of
      // a lazy scalar branch. The ordinary evaluator keeps that demand.
      const root=streamExpression(d.fn.body,program,functions),
        mandatory=mapNativeExpressionGraph([root],(e,args)=>{
        const result=new Set(e.op==="fold"?[e]:[]);
        if(!args?.length)return result;
        for(const x of args[0])result.add(x);
        if(e.op==="if"){for(const x of args[1])if(args[2].has(x))result.add(x);}
        else if(e.op!=="and"&&e.op!=="or")for(const arg of args.slice(1))for(const x of arg)result.add(x);
        return result;
      })[0];
      const residual=mapNativeExpressionGraph([root],(e,args)=>{
        if(e.type==="ints")return undefined;
        if(!scalarType(e.type))declineStream();
        if(e.op==="ints_len")return int(collection(e.args[0]).length);
        if(e.op==="ints_get"){
          const node=collection(e.args[0]),index=binding(e.args[1]);
          if(typeof index!=="bigint")declineStream();
          if(index<0n||index>=BigInt(node.length))return literal(binding(e.args[2]));
          // Strict fallback is total and cheaply admitted even when unused.
          binding(e.args[2]);
          if(node.input)return literal(nativeSequenceAt(node.input.input,Number(index)));
          if(lanes.has(node))return reference({lane:lanes.get(node),index:Number(index),type:"int"});
          const slot=observe(JSON.stringify(["sample",node.id,String(index)]),{kind:"sample",node,index,seed:0n,type:"int"});
          return reference({slot:slot.slot,type:"int"});
        }
        if(e.op==="fold"){
          if(!mandatory.has(e))declineStream();
          const node=collection(e.args[0]),step=functions.get(e.callee),seed=binding(e.args[1]),
            captures=e.args.slice(2).map(a=>a.type==="ints"?collection(a):binding(a));
          if(!step||!nativeFunctionTotal(program,step.name)||step.requires.length||
            step.parameters[0]?.type!==e.type||step.resultType!==e.type||
            step.parameters[1]?.type!=="int"||step.parameters[2]?.type!=="int"||
            step.parameters.slice(3).some(p=>p.type!=="ints"&&!scalarType(p.type)))declineStream();
          if(!node.length)return literal(seed);
          const slot=observe(JSON.stringify(["fold",node.id,step.name,scalarKey(seed),
            captures.map((v,i)=>step.parameters[i+3].type==="ints"?["node",v.id]:scalarKey(v))]),
            {kind:"fold",node,step,seed,captures,type:e.type});
          return reference({slot:slot.slot,type:e.type});
        }
        if(args?.some(a=>!a)||e.op==="var"&&typeof env.get(e.name)==="object")declineStream();
        return args?{...e,args}:e;
      })[0];
      consumers.push({residual,env,observations});
    }
    if(slots.length>64)return;
    return {slots,consumers,functions,roots:[...outputs,...slots.flatMap(s=>[s.node,
      ...(s.captures??[]).filter((v,i)=>s.step.parameters[i+3].type==="ints")])],
      reductionIterations:slots.reduce((n,s)=>n+(s.kind==="fold"?BigInt(s.node.length):0n),0n)};
  }catch(error){if(!(error instanceof UnsupportedStream))throw error;}
}

// Derive a scalar recurrence over a complete pointwise version graph.
// A raw source is a distinct indeterminate, not an assumed constant.
// Prefix boundaries partition the traversal into exact intervals where
// every counted update either applies once or is the identity.
const algebraicPlans=new WeakMap();
function algebraicSlot(graph,slot,allowMoments,sourceProgram,metrics,resident=false){
  const admitted=value=>isAdmittedNativeSequence(value)||resident&&Object.isFrozen(value)&&(Array.isArray(value)||isNativePersistentSequence(value));
  const program=graph.executable,functions=new Map(program.functions.map(f=>[f.name,f])),
    length=slot.node.length,acc=variable("gs_acc"),clock=variable("gs_index");
  if(slot.kind==="fold"&&slot.type!=="int")return;
  const integerCaptures=slot.kind==="fold"&&slot.step.parameters.slice(3).every(p=>p.type==="int");
  if(integerCaptures){
    const recurrence=countedFoldRecurrence(slot.step);
    if(recurrence)return {intervals:[{start:0,end:length,recurrence,step:slot.step,
      captures:slot.captures,ignoreValue:true}],stages:0,raw:[]};
  }
  const roots=[slot.node,...(slot.captures??[]).filter((v,i)=>slot.step.parameters[i+3].type==="ints")],
    seen=new Set(),descriptions=new Map(),pending=roots.slice();
  while(pending.length){
    const n=pending.pop();
    if(seen.has(n))continue;seen.add(n);
    if(seen.size>64)return;
    if(n.input)continue;
    const d=describe(program,n,functions);
    if(!d)return;
    descriptions.set(n,d);pending.push(...d.deps);
  }
  if(slot.kind==="fold"&&!nativeScalarRegionTerm(program,slot.step))return;
  const nodes=graph.nodes.filter(n=>seen.has(n)),inputs=nodes.filter(n=>n.input),
    intervals=[],coordinates=[],rawVariables=[],raw=[],rawIds=new Map(),
    inputIds=new Map(inputs.map((n,i)=>[n,i]));
  const params=[parameter(acc.name),parameter(clock.name)];
  // Plans contain only symbolic expressions and exact scalar bindings.
  // Raw source identities are represented by local coordinates; attach
  // today's admitted arrays after lookup, never retain them in a plan.
  const ids=new Map(nodes.map((n,i)=>[n,i])),
    captureKey=(v,type)=>type==="ints"?["region",ids.get(v)]:scalarKey(v),
    key=JSON.stringify([allowMoments,length,slot.kind,ids.get(slot.node),slot.step?.name,
      slot.index===undefined?null:String(slot.index),
      (slot.captures??[]).map((v,i)=>captureKey(v,slot.step.parameters[i+3].type)),
      nodes.map(n=>{
        if(n.input)return ["input",n.length];
        const d=descriptions.get(n);
        return [d.law.step.name,d.law.map,n.length,String(d.active),ids.get(d.deps[0]),
          d.captures.map((v,i)=>captureKey(v,d.law.captures[i].type))];
      })]);
  let cache=algebraicPlans.get(sourceProgram);
  if(!cache){cache=new Map();algebraicPlans.set(sourceProgram,cache);}
  const cached=cache.get(key);
  if(cached){
    const raw=cached.coordinates.map(([i])=>inputs[i]);
    if(cached.intervals.some(p=>p.moment&&p.sources.some(i=>!admitted(raw[i].input.input))))return;
    cache.delete(key);cache.set(key,cached);metrics.planHits++;
    return {...cached,raw};
  }
  // Symbolic demand is indexed by (version, affine coordinate), not just
  // the version. Discover the next exact domain or active-prefix
  // boundary while expanding immutable reads through the producer DAG.
  // No arbitrary gather or evolving-state read is assumed affine.
  let work=0;
  const tick=()=>{if(++work>8192)declineStream();};
  const identity=[1n,0n],position=([slope,intercept],row)=>slope*row+intercept,
    coordinateKey=(node,index)=>node.id+":"+index[0]+":"+index[1];
  function rawCell(node,index){
    const key=coordinateKey(node,index);
    if(!rawIds.has(key)){
      if(coordinates.length>=64)declineStream();
      rawIds.set(key,coordinates.length);coordinates.push([inputIds.get(node),...index]);
      const v=variable("gs_raw_"+rawVariables.length);
      rawVariables.push(v);raw.push(node);params.push(parameter(v.name));
    }
    return rawVariables[rawIds.get(key)];
  }
  const first=slot.kind==="sample"?Number(slot.index):0,
    last=slot.kind==="sample"?first+1:length;
  for(let start=first;start<last;){
    if(intervals.length>=32)return;
    let end=last;
    const cells=new Map(),origin=BigInt(start);
    // Every affine index is monotone (or constant). Partition at the
    // first row where a half-open domain predicate changes truth value.
    // Derive the boundary in exact integers, including reverse strides.
    function boundary(index,threshold){
      const [slope]=index,at=position(index,origin);
      let delta;
      if(slope>0n&&at<threshold)delta=(threshold-at+slope-1n)/slope;
      else if(slope<0n&&at>=threshold)delta=(at-threshold)/(-slope)+1n;
      if(delta!==undefined&&origin+delta<BigInt(end))end=Number(origin+delta);
    }
    function coordinate(index){
      const [slope]=index,c=position(index,origin);
      if(!slope)return int(c);
      const term=slope===1n?clock:op("mul","int",clock,int(slope));
      return c?op("add","int",term,int(c)):term;
    }
    function affineIndex(expression){
      const expanded=streamExpression(expression,program,functions,true);
      const seen=new Set(),todo=[expanded];
      while(todo.length){
        const e=todo.pop();if(seen.has(e))continue;seen.add(e);tick();
        if(e.op==="var"&&e.name!==clock.name)declineStream();
        todo.push(...(e.args??[]));
      }
      const terms=recurrencePolynomialTerms(expanded,[parameter(clock.name)]);
      if(!terms)declineStream();
      let constant=0n,coefficient=0n;
      for(const t of terms){
        if(!t.powers.length)constant=t.coefficient;
        else if(t.powers.length===2&&t.powers[0]===0&&t.powers[1]===1)coefficient=t.coefficient;
        else declineStream();
      }
      return [coefficient,constant-coefficient*origin];
    }
    function read(node,index,fallback){
      const at=position(index,origin),length=BigInt(node.length);
      boundary(index,0n);boundary(index,length);
      return at<0n||at>=length?fallback:cell(node,index);
    }
    function transform(step,bindings,arrays,state){
      return mapNativeExpressionGraph([step.body],(e,children)=>{
        tick();
        if(e.op==="var"){
          if(!bindings.has(e.name))declineStream();
          return bindings.get(e.name);
        }
        if(e.op==="ints_get"||e.op==="ints_len"){
          const node=arrays.get(e.args[0].name);
          if(!node)declineStream();
          return e.op==="ints_len"?int(node.length):read(node,affineIndex(children[1]),children[2]);
        }
        if(state&&e.op==="ints_set")return children[2];
        if(state&&e.op==="if"&&e.type==="ints")return op("if","int",...children);
        return children?{...e,args:children}:e;
      })[0];
    }
    function cell(node,index){
      tick();
      const key=coordinateKey(node,index);
      if(cells.has(key))return cells.get(key);
      let body;
      if(node.input)body=rawCell(node,index);
      else{
        const d=descriptions.get(node);if(!d)declineStream();
        const base=d.deps[0],at=position(index,origin);
        boundary(index,d.active);
        if(at>=d.active)body=cell(base,index);
        else{
          const step=d.law.step,prior=cell(base,index),
            bindings=new Map([[step.parameters[0].name,prior],[step.parameters[1].name,coordinate(index)]]),
            arrays=new Map();
          if(!d.law.map)arrays.set(step.parameters[0].name,base);
          for(let i=0;i<d.captures.length;i++){
            const p=step.parameters[i+2],v=d.captures[i];
            if(p.type==="ints"){arrays.set(p.name,v);bindings.set(p.name,int(0));}
            else bindings.set(p.name,literal(v));
          }
          body=transform(step,bindings,arrays,!d.law.map);
        }
      }
      cells.set(key,body);return body;
    }
    let body=read(slot.node,identity,int(0));
    if(slot.kind==="fold"){
      const step=slot.step,bindings=new Map([[step.parameters[0].name,acc],[step.parameters[1].name,body],
        [step.parameters[2].name,coordinate(identity)]]),arrays=new Map();
      for(let i=0;i<slot.captures.length;i++){
        const p=step.parameters[i+3],v=slot.captures[i];
        if(p.type==="ints"){arrays.set(p.name,v);bindings.set(p.name,int(0));}
        else bindings.set(p.name,literal(v));
      }
      body=transform(step,bindings,arrays,false);
    }
    body=streamExpression(body,program,functions,true);
    const compact=nativeExpressionGraphStats(encodeNativeExpressionGraph([body]));
    if(compact.nodes>1024||compact.depth>192)return;
    // The canonical polynomial basis is also used by the recurrence
    // checker. Cancellation must be an exact identity for arbitrary
    // source cells, rather than an observation about today's input.
    const terms=recurrencePolynomialTerms(body,params);
    if(terms)body=termExpression(terms,params.map(p=>p.name));
    const used=new Set(),visited=new Set(),todo=[body];
    while(todo.length){
      const e=todo.pop();if(visited.has(e))continue;visited.add(e);
      if(e.op==="var")used.add(e.name);
      todo.push(...(e.args??[]));
    }
    const dependencies=rawVariables.flatMap((v,i)=>used.has(v.name)?[i]:[]);
    if(slot.kind==="sample"){
      intervals.push({start,end,body,dependencies});start=end;continue;
    }
    const step={parameters:[parameter(acc.name),parameter(clock.name)],resultType:"int",requires:[],ensures:[],body};
    if(!dependencies.length){
      const recurrence=countedRecurrence(step);
      if(!recurrence)return;
      intervals.push({start,end,step,recurrence,captures:[]});
    }else if(allowMoments&&terms){
      if(dependencies.some(i=>!admitted(raw[i].input.input)))return;
      const momentStep={...step,parameters:[...step.parameters,...dependencies.map(i=>parameter(rawVariables[i].name))]},
        moment=specializeNativeJointMoments(momentStep,(e,env)=>evaluateNative(e,env));
      if(!moment)return;
      intervals.push({start,end,moment,sources:dependencies});
    }else return;
    start=end;
  }
  const plan={intervals,rawVariables,coordinates,stages:descriptions.size};
  while(cache.size>=64)cache.delete(cache.keys().next().value);
  cache.set(key,plan);metrics.planBuilds++;
  return {...plan,raw};
}

function executeAlgebraicSlot(slot,plan,moments,metrics){
  let state=slot.seed;
  for(const part of plan.intervals){
    const count=BigInt(part.end-part.start);
    if(part.moment){
      state+=part.moment.result(moments.get(part),part.end-part.start);
      metrics.momentIntervals++;
    }else if(part.recurrence){
      const r=part.recurrence,f=part.step;
      state=evaluateNativeCountedRecurrence(count,state,part.captures,r,(a,i,...captures)=>{
        const args=part.ignoreValue?[a,0n,i,...captures]:[a,i,...captures];
        return evaluateNative(f.body,new Map(f.parameters.map((p,j)=>[p.name,args[j]])));
      },metrics);
      metrics.closedIntervals++;
    }else{
      const env=new Map([["gs_index",0n]]);
      for(const i of part.dependencies){
        const [,slope,intercept]=plan.coordinates[i];
        env.set(plan.rawVariables[i].name,nativeSequenceAt(plan.raw[i].input.input,Number(slope*BigInt(part.start)+intercept)));metrics.sourceReads++;
      }
      state=evaluateNative(part.body,env);
    }
  }
  return state;
}

// Share the stream's observation descriptors with exact symbolic
// execution. Closed consumers can disappear before machine planning;
// data-dependent moment summaries are worthwhile for scalar-only demand,
// not for rows which must already be materialized by another consumer.
const foldDemand=new WeakMap();
function hasFoldDemand(fn){
  if(foldDemand.has(fn))return foldDemand.get(fn);
  let result=false;
  const seen=new Set(),pending=[fn.body];
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
    if(e.op==="fold"){result=true;break;}
    pending.push(...(e.args??[]));
  }
  foldDemand.set(fn,result);return result;
}
export function prepareNativeAlgebraicGraph(graph,{resources,sourceProgram=graph.executable,blockSummary}={}){
  if(!graph.demands.some(d=>d.fn&&hasFoldDemand(d.fn)))return;
  const outputs=[...new Set(graph.demands.filter(d=>d.node).map(d=>d.node))];
  const stream=streamConsumers(graph,outputs);
  if(!stream?.slots.some(s=>s.kind==="fold"))return;
  const metrics={closedReductions:0,momentReductions:0,samples:0,closedIntervals:0,momentIntervals:0,
    momentHits:0,momentBuilds:0,momentShares:0,momentRows:0,momentPasses:0,momentSweeps:0,jointMomentBuilds:0,planHits:0,planBuilds:0,sourceReads:0,eliminatedReductionIterations:"0"};
  let eliminated=0n;
  const solved=new Map(),remaining=[],renumber=new Map(),plans=new Map(),
    requests=[],parts=[];
  // Admit all symbolic candidates before reading any numeric moments.
  // Missing monomials across overlapping intervals share a boundary
  // sweep, including different coordinates and local index origins.
  for(const slot of stream.slots){
    let plan;
    const trial={...metrics};
    try{plan=algebraicSlot(graph,slot,!outputs.length,sourceProgram,trial,!!blockSummary);}
    catch(error){if(!(error instanceof UnsupportedStream)&&!(error instanceof RangeError))throw error;}
    if(!plan)continue;
    Object.assign(metrics,trial);plans.set(slot,plan);
    for(const part of plan.intervals)if(part.moment){
      parts.push({slot,part});
      requests.push({sources:part.sources.map(i=>plan.raw[i].input.input),
        start:part.start,end:part.end,
        origins:part.sources.map(i=>{const [,slope,intercept]=plan.coordinates[i];return Number(slope*BigInt(part.start)+intercept);}),
        strides:part.sources.map(i=>part.end-part.start===1?0:Number(plan.coordinates[i][1])),
        families:part.moment.families});
    }
  }
  const moments=new Map();
  try{
    const values=evaluateNativeMomentBatch(requests,{resources,metrics,blockSummary});
    for(let i=0;i<parts.length;i++){
      const {slot,part}=parts[i];
      if(!moments.has(slot))moments.set(slot,new Map());
      moments.get(slot).set(part,values[i]);
    }
  }catch(error){
    if(!(error instanceof RangeError))throw error;
    return;
  }
  for(const slot of stream.slots){
    let plan=plans.get(slot),value;
    const trial={...metrics};
    try{if(plan)value=executeAlgebraicSlot(slot,plan,moments.get(slot),trial);}
    catch(error){
      if(!(error instanceof UnsupportedStream)&&!(error instanceof RangeError))throw error;
      plan=undefined;
    }
    if(plan){
      Object.assign(metrics,trial);
      solved.set(slot.slot,value);
      if(slot.kind==="sample")metrics.samples++;
      else{
        if(plan.intervals.some(p=>p.moment))metrics.momentReductions++;
        else metrics.closedReductions++;
        eliminated+=BigInt(slot.node.length);
      }
    }else{
      renumber.set(slot.slot,remaining.length);remaining.push({...slot,slot:remaining.length});
    }
  }
  if(!metrics.closedReductions&&!metrics.momentReductions)return;
  metrics.eliminatedReductionIterations=String(eliminated);
  const consumers=stream.consumers.map(c=>c.lane!==undefined?c:{...c,observations:c.observations.map(o=>
    o.slot===undefined?o:solved.has(o.slot)?{...o,exact:solved.get(o.slot)}:{...o,slot:renumber.get(o.slot)})}),
    next={...stream,consumers,slots:remaining,algebraic:metrics,
      roots:[...outputs,...remaining.flatMap(s=>[s.node,...(s.captures??[]).filter((v,i)=>s.step.parameters[i+3].type==="ints")])],
      reductionIterations:remaining.reduce((n,s)=>n+(s.kind==="fold"?BigInt(s.node.length):0n),0n)};
  return {stream:next,outputs,metrics,
    ...(!outputs.length&&!remaining.length?{values:finishNativeFanoutConsumers(next,[],[])}:{})};
}

// Identify actual joint collection work, not merely a function with
// two collection parameters. Independent unary reductions retain the
// existing resident evaluator and its sparse single-source deltas.
const residentCandidates=new WeakMap();
export function nativeJointMomentCandidate(program,fn){
  if(!fn||!["int","bool"].includes(fn.resultType)||!fn.parameters.some(p=>p.type==="ints")||
    !nativeFunctionTotal(program,fn.name))return false;
  let cache=residentCandidates.get(program);
  if(!cache){cache=new Map();residentCandidates.set(program,cache);}
  if(cache.has(fn.name))return cache.get(fn.name);
  const functions=new Map(program.functions.map(f=>[f.name,f])),
    pending=[fn],visited=new Set();
  let fold=false,mixed=false;
  while(pending.length){
    const f=pending.pop();if(!f||visited.has(f))continue;visited.add(f);
    const nodes=[f.body],seen=new Set();
    while(nodes.length){
      const e=nodes.pop();if(seen.has(e))continue;seen.add(e);
      if(e.op==="fold")fold=true;
      if(["fold","iterate","map_ints"].includes(e.op)&&
        e.args.slice(e.op==="map_ints"?1:2).some(a=>a.type==="ints"))mixed=true;
      if(e.callee)pending.push(functions.get(e.callee));
      if(e.args)nodes.push(...e.args);
    }
  }
  const result=fold&&mixed;cache.set(fn.name,result);return result;
}

// Resident bindings already own immutable typed values. Admit an
// algebraic graph without the physical-stage profitability threshold;
// direct reductions need no synthetic producer or array snapshot.
// A multi-source demand is the new route; ordinary unary and opaque
// state transitions keep their existing incremental evaluator.
export function tryNativeResidentAlgebraicGraph(program,rows,{blockSummary}={}){
  if(!blockSummary||!rows.length||!rows.some(({fn})=>nativeJointMomentCandidate(program,fn)))return;
  const snapshots=new WeakMap(),snapshot=input=>{
    if(!Object.isFrozen(input)||!(Array.isArray(input)||isNativePersistentSequence(input)))return;
    let source=snapshots.get(input);
    if(!source){source={input};snapshots.set(input,source);}
    return source;
  };
  const graph=prepareNativeMultiGraph(program,rows,{snapshot,allowPointwise:true,algebraicOnly:true,
    admitScalar:(v,t)=>t==="int"?typeof v==="bigint":t==="bool"&&typeof v==="boolean"});
  if(!graph)return;
  const result=prepareNativeAlgebraicGraph(graph,{sourceProgram:program,blockSummary});
  if(!result)return;
  if(result.values)return {values:result.values,metrics:result.metrics};
  // Retain exact answers for solved consumers without making other
  // requests give up their original evaluator or its observation trace.
  const values=new Map();
  for(let i=0;i<result.stream.consumers.length;i++){
    const c=result.stream.consumers[i];
    if(c.lane!==undefined||c.observations.some(o=>!Object.hasOwn(o,"exact")))continue;
    values.set(i,finishNativeFanoutConsumers({...result.stream,consumers:[c]},[],[])[0]);
  }
  if(values.size)return {partial:values,metrics:result.metrics};
}

export function finishNativeFanoutConsumers(fanout,arrays,slots){
  const memo=new Map();
  return fanout.consumers.map(c=>{
    if(c.lane!==undefined)return arrays[c.lane];
    const env=new Map(c.env);
    for(const o of c.observations){
      const v=Object.hasOwn(o,"exact")?o.exact:o.lane===undefined?slots[o.slot]:arrays[o.lane][o.index];
      env.set(o.name,o.type==="bool"?typeof v==="boolean"?v:v!==0n:v);
    }
    return evaluateNative(c.residual,env,fanout.functions,memo);
  });
}

// Fuse the complete demanded pointwise subgraph, rather than one
// predecessor chain. The scalar DAG for one row is shared across every
// output field. A tile owns a compact planar vector of final results;
// raw source regions remain read-only and keep their own lengths.
export function prepareNativeFanoutGraph(graph,algebraic){
  const outputs=algebraic?.outputs??[...new Set(graph.demands.filter(d=>d.node).map(d=>d.node))],
    stream=algebraic?.stream??streamConsumers(graph,outputs);
  if(!stream)return;
  const length=outputs[0]?.length??stream.roots.find(n=>!n.input)?.length??stream.roots[0]?.length,
    {slots,roots,reductionIterations}=stream;
  if(outputs.length>32||!length||outputs.some(n=>n.length!==length)||
    slots.some(s=>s.node.length>length)||(!outputs.length&&!reductionIterations)||
    outputs.length<2&&!slots.length&&graph.demands.every(d=>d.node)||
    length*Math.max(1,outputs.length+slots.length)<4096)return;
  const program=graph.executable,functions=stream.functions,
    descriptions=new Map(),reachable=new Set(),uses=new Map(),pending=roots.slice();
  const use=n=>uses.set(n,(uses.get(n)??0)+1);
  for(const n of roots)use(n);
  let sourceIterations=0n;
  while(pending.length){
    const n=pending.pop();if(reachable.has(n))continue;
    reachable.add(n);
    if(n.input)continue;
    if(!n.fn||n.length!==length||descriptions.size>=64)return;
    const d=describe(program,n,functions);
    if(!d)return;
    const scalarCaptures=new Set();
    for(let i=0;i<d.captures.length;i++){
      if(d.law.captures[i].type!=="ints")continue;
      const dep=d.captures[i];
      if(dep.input)continue;
      if(dep.length!==length||!localCapture(d.law.step,i))return;
      scalarCaptures.add(i);
    }
    descriptions.set(n,{...d,scalarCaptures});
    sourceIterations+=d.count>0n?d.count:0n;
    for(const dep of d.deps){use(dep);pending.push(dep);}
  }
  if(!descriptions.size||sourceIterations+reductionIterations<BigInt(length)||
    !stream.algebraic&&!reductionIterations&&![...uses.values()].some(n=>n>1))return;
  const nodes=graph.nodes.filter(n=>reachable.has(n)),inputs=nodes.filter(n=>n.input),
    stages=nodes.filter(n=>!n.input),ids=new Map(nodes.map((n,i)=>[n,i])),
    inputParams=inputs.map((_,i)=>parameter("r"+i,"ints")),
    raw=new Map(inputs.map((n,i)=>[n,variable(inputParams[i].name,"ints")])),
    parameters=[],actual=[],bindings=new Map(),scalarBindings=new Map();
  function capture(type,value){
    const key=typeof value+":"+String(value);
    if(scalarBindings.has(key))return scalarBindings.get(key);
    const p=parameter("p"+parameters.length,type),v=variable(p.name,type);
    parameters.push(p);actual.push(value);scalarBindings.set(key,v);
    return v;
  }
  for(const n of stages){
    const d=descriptions.get(n),args=[];
    if(!d.complete)args.push({value:capture("int",d.active)});
    for(let i=0;i<d.captures.length;i++){
      const v=d.captures[i],type=d.law.captures[i].type;
      args.push(type!=="ints"?{value:capture(type,v)}:d.scalarCaptures.has(i)?{node:v}:{value:raw.get(v)});
    }
    bindings.set(n,args);
  }
  // Ordered folds may capture raw regions, or consume same-index values
  // of derived versions. The latter uses the same structural locality
  // witness as a normal pointwise transition.
  const foldLocal=new Map();
  for(const s of slots)if(s.kind==="fold"){
    const local=new Set();
    for(let i=0;i<s.captures.length;i++){
      if(s.step.parameters[i+3].type!=="ints"||s.captures[i].input)continue;
      if(s.captures[i].length!==length||!nativeScalarRegionTerm(program,s.step)||
        !localCapture(s.step,i,3,2))return;
      local.add(i);
    }
    foldLocal.set(s,local);
  }
  const slotBindings=slots.map(s=>s.kind==="sample"?{index:capture("int",s.index)}:{
    args:s.captures.map((v,i)=>{
      const type=s.step.parameters[i+3].type;
      return type!=="ints"?{value:capture(type,v)}:foldLocal.get(s).has(i)?{node:v}:{value:raw.get(v)};
    }),
    extent:s.node.length===length?undefined:capture("int",BigInt(s.node.length))});
  const shape=JSON.stringify(["fanout",inputs.map(n=>ids.get(n)),stages.map(n=>{
    const d=descriptions.get(n);
    return [ids.get(n),d.law.step.name,d.law.map,d.complete,ids.get(d.deps[0]),[...d.scalarCaptures],
      bindings.get(n).map(a=>a.node?["node",ids.get(a.node)]:["var",a.value.name,a.value.type])];
  }),outputs.map(n=>ids.get(n)),slots.map((s,i)=>{
    const b=slotBindings[i];
    return [s.kind,s.type,ids.get(s.node),s.step?.name,b.index?.name,
      b.args?.map(a=>a.node?["node",ids.get(a.node)]:["var",a.value.name,a.value.type]),b.extent?.name];
  })]);
  const registry=declarations(program),absorbed=new Set();
  for(const [n,d] of descriptions){
    const parent=d.deps[0];
    if(uses.get(parent)===1&&descriptions.has(parent))absorbed.add(parent);
  }
  const {fn,algebraicChains}=registry.template(shape,()=>{
    const define=registry.define,owner=parameter("out","ints"),clock=parameter("j"),
      offset=parameter("offset"),count=parameter("count"),pitch=parameter("pitch"),size=parameter("length"),
      ov=variable("out","ints"),j=variable("j"),ix=op("add","int",variable("offset"),j),
      len=variable("length"),pv=variable("pitch"),values=new Map();
    function value(n){
      if(!values.has(n))values.set(n,op("ints_get","int",raw.get(n),ix,int(0)));
      return values.get(n);
    }
    let algebraicChains=0;
    for(const n of stages){
      if(absorbed.has(n))continue;
      const chain=[n];let base=descriptions.get(n).deps[0];
      while(absorbed.has(base)){
        chain.push(base);base=descriptions.get(base).deps[0];
      }
      chain.reverse();
      const applications=chain.map(node=>{
        const d=descriptions.get(node);
        return {fn:cellFunction(d,define,d.scalarCaptures),
          args:bindings.get(node).map(a=>a.node?value(a.node):a.value)};
      });
      const initial=value(base),composed=composeArithmetic(applications,initial,ix,len);
      let result=initial;
      if(composed){result=composed.value;if(composed.optimized)algebraicChains++;}
      else for(const {fn,args} of applications)result=call(fn,"int",result,ix,len,...args);
      values.set(n,result);
    }
    // All values in this update chain are read from the immutable
    // inputs. The record backend's common-expression scope binds each
    // shared scalar before stores, independent of output order.
    let body=ov;
    for(let lane=0;lane<outputs.length;lane++){
      const position=lane?op("add","int",j,op("mul","int",pv,int(lane))):j;
      body=op("ints_set","ints",body,position,value(outputs[lane]));
    }
    for(let i=0;i<slots.length;i++){
      const s=slots[i],b=slotBindings[i],position=op("add","int",op("mul","int",pv,int(outputs.length)),int(i)),
        previous=op("ints_get","int",ov,position,int(0)),cell=value(s.node);
      let next;
      if(s.kind==="sample")next=op("if","int",op("eq","bool",ix,b.index),cell,previous);
      else{
        const state=s.type==="bool"?op("ne","bool",previous,int(0)):previous,
          local=foldLocal.get(s),captures=b.args.map(a=>a.node?value(a.node):a.value);
        let step=s.step,extra=[];
        if(local.size){
          const names=new Set([...local].map(i=>step.parameters[i+3].name)),
            lengthName=step.parameters.some(p=>p.name==="gs_length")?"gs_length_":"gs_length";
          let name=lengthName;
          while(step.parameters.some(p=>p.name===name))name+="_";
          const body=mapNativeExpressionGraph([step.body],(e,args)=>{
            if(e.op==="var"&&names.has(e.name))return variable(e.name);
            if(e.op==="ints_get"&&names.has(e.args[0].name))return variable(e.args[0].name);
            if(e.op==="ints_len"&&names.has(e.args[0].name))return variable(name);
            return args?{...e,args}:e;
          })[0];
          step=define("fold_cell",[...step.parameters.map((p,i)=>local.has(i-3)?parameter(p.name):p),parameter(name)],
            s.type,body);
          extra=[len];
        }
        const result=call(step,s.type,state,cell,ix,...captures,...extra);
        next=s.type==="bool"?op("if","int",result,int(1),int(0)):result;
        if(b.extent)next=op("if","int",op("lt","bool",ix,b.extent),next,previous);
      }
      body=op("ints_set","ints",body,position,next);
    }
    const stepParams=[owner,clock,...inputParams,offset,pitch,size,...parameters],
      step=define("fanout_step",stepParams,"ints",body);
    return {fn:define("fanout",[owner,...inputParams,offset,count,pitch,size,...parameters],"ints",
      {op:"iterate",type:"ints",callee:step.name,args:[variable("count"),ov,...vars(inputParams),
        variable("offset"),pv,len,...vars(parameters)]}),algebraicChains};
  });
  const executable=registry.finish(),validated=executable.functions.find(f=>f.name===fn.name);
  return {executable,fn:validated,inputs,outputs,length,args:actual,
    consumers:stream.consumers,functions,slots,reductionIterations,algebraic:stream.algebraic,
    demandLanes:stream.consumers.map(c=>c.lane),
    sourceIterations:sourceIterations+reductionIterations,stages:stages.length,
    sharedVersions:stages.filter(n=>uses.get(n)>1).length,
    algebraicChains,logicalLengths:nodes.map(n=>n.length),sharedStages:graph.sharedStages,avoidedIterations:graph.avoidedIterations,
    scalarCaptureEdges:[...descriptions.values()].reduce((n,d)=>n+d.scalarCaptures.size,0)+
      [...foldLocal.values()].reduce((n,s)=>n+s.size,0)};
}

// --- Merged from src/native-dense-fusion.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Demand projection of independent indexed updates. The proof is
// structural: iteration i writes only cell i, and reads from the mutable
// state only that cell or its invariant length. Immutable captures may
// read any index. Hence a demanded cell needs at most one step per stage.

const caches=new WeakMap();
const scalarTypes=new Set(["int","bool"]);
const scalarOps=new Set(["var","literal","if","and","or","not","add","sub","mul","neg","eq","ne","lt","lte","gt","gte"]);
class Unsupported extends Error {}
const decline=()=>{throw new Unsupported();};
const _r12g1_variable=(e,name)=>e?.op==="var"&&e.name===name;

function context(program){
  let c=caches.get(program);
  if(!c){c={functions:new Map(program.functions.map(f=>[f.name,f])),stages:new Map(),steps:new Map(),candidates:new Map()};caches.set(program,c);}
  return c;
}
function scalarTerm(root,arrays,state,clock,functions){
  const scopes=[{root,arrays,state,clock}],checked=new Set();
  // Check each DAG node once per lexical scope. Scalar-only callees
  // cannot hide a mutable collection read.
  while(scopes.length){
    const scope=scopes.pop(),pending=[scope.root],seen=new Set();
    while(pending.length){
      const e=pending.pop();if(seen.has(e))continue;seen.add(e);
      if(!scalarTypes.has(e.type))return false;
      if(e.op==="ints_get"||e.op==="ints_len"){
        const a=e.args[0];
        if(a.op!=="var"||!scope.arrays.has(a.name))return false;
        if(e.op==="ints_get"&&a.name===scope.state&&!_r12g1_variable(e.args[1],scope.clock))return false;
        pending.push(...e.args.slice(1));continue;
      }
      if(e.op==="call"){
        const fn=functions.get(e.callee);
        if(!fn||fn.requires.length||fn.parameters.some(p=>!scalarTypes.has(p.type)))return false;
        if(!checked.has(fn)){checked.add(fn);scopes.push({root:fn.body,arrays:new Set()});}
      }else if(!scalarOps.has(e.op))return false;
      pending.push(...(e.args??[]));
    }
  }
  return true;
}
// The same scalar-region analysis is used when an ordered reduction
// turns a captured pointwise version into a current-cell operand.
export function nativeScalarRegionTerm(program,fn){
  return !!fn&&scalarTerm(fn.body,new Set(fn.parameters.filter(p=>p.type==="ints").map(p=>p.name)),
    undefined,undefined,context(program).functions);
}
function pointwiseStep(program,step,map){
  if(!step)return false;
  const c=context(program),key=step.name+":"+map;
  if(c.steps.has(key))return c.steps.get(key);
  let valid=false;
  if(!step.requires.length&&nativeFunctionTotal(program,step.name)&&
    step.parameters[0]?.type===(map?"int":"ints")&&step.parameters[1]?.type==="int"&&
    step.resultType===(map?"int":"ints")){
    const state=map?undefined:step.parameters[0].name,clock=step.parameters[1].name,
      arrays=new Set(step.parameters.filter(p=>p.type==="ints").map(p=>p.name));
    const scalar=v=>scalarTerm(v,arrays,state,clock,c.functions);
    function validUpdate(root){
      const pending=[root],seen=new Set();
      while(pending.length){
        const v=pending.pop();if(seen.has(v))continue;seen.add(v);
        if(_r12g1_variable(v,state))continue;
        if(v.op==="if"&&scalar(v.args[0])){pending.push(v.args[1],v.args[2]);continue;}
        if(v.op==="ints_set"&&_r12g1_variable(v.args[0],state)&&_r12g1_variable(v.args[1],clock)&&scalar(v.args[2]))continue;
        return false;
      }
      return true;
    }
    valid=map?scalar(step.body):validUpdate(step.body);
  }
  c.steps.set(key,valid);return valid;
}
export function nativePointwiseStage(program,fn){
  const c=context(program);
  if(c.stages.has(fn.name))return c.stages.get(fn.name);
  let plan;
  const e=fn.body,owner=fn.parameters.find(p=>p.type==="ints");
  if(owner&&fn.resultType==="ints"&&nativeFunctionTotal(program,fn.name)&&["iterate","map_ints"].includes(e.op)){
    const map=e.op==="map_ints",seed=e.args[map?0:1],step=c.functions.get(e.callee);
    if(_r12g1_variable(seed,owner.name)&&pointwiseStep(program,step,map)){
      const captures=e.args.slice(map?1:2),outerArrays=new Set(fn.parameters.filter(p=>p.type==="ints").map(p=>p.name));
      // The count and eager captures may only depend on scalar bindings
      // and invariant lengths, never on the evolving version.
      const geometry=v=>{
        if(v.type==="ints")return v.op==="var"&&outerArrays.has(v.name);
        if(v.op==="ints_len")return geometry(v.args[0]);
        return scalarTypes.has(v.type)&&scalarOps.has(v.op)&&(v.args??[]).every(geometry);
      };
      if(captures.every(geometry)&&(map||geometry(e.args[0])))
        plan={map,step,count:map?undefined:e.args[0],captures};
    }
  }
  c.stages.set(fn.name,plan??null);return plan;
}
export function nativePointwiseCandidate(program,fn){
  if(!fn||!["int","bool","ints"].includes(fn.resultType)||!fn.parameters.some(p=>p.type==="ints"))return false;
  const c=context(program);
  if(c.candidates.has(fn.name))return c.candidates.get(fn.name);
  let found=false,seen=new Set(),pending=[fn.name];
  if(nativeFunctionTotal(program,fn.name))while(pending.length){
    const name=pending.pop();if(seen.has(name))continue;seen.add(name);
    const f=c.functions.get(name),nodes=[f.body],visited=new Set();
    while(nodes.length){
      const e=nodes.pop();if(visited.has(e))continue;visited.add(e);
      if(e.type==="ints"&&["iterate","map_ints"].includes(e.op)&&
        pointwiseStep(program,c.functions.get(e.callee),e.op==="map_ints")){found=true;break;}
      nodes.push(...(e.args??[]));
    }
    if(found)break;
    pending.push(...nativeDependencies(f));
  }
  c.candidates.set(fn.name,found);return found;
}

// Exact scalar evaluation uses the canonical GS operators. Collection
// reads are demands on immutable graph nodes, not host arrays or guesses
// about an unmaterialized value. Failed cost admission publishes nothing.
export function executeNativePointwiseGraph(program,graph,{reserve=()=>true}={}){
  const prepared=new Map(),cache=new Map(),outputs=new Map(),original=context(program).functions;
  const functions=new Map(graph.executable.functions.map(f=>[f.name,f]));
  let steps=0,cells=0,cellHits=0,sourceReads=0,updates=0n,planned=0n,scheduled=0n;
  const tick=()=>{if(++steps>32768)decline();};
  const bind=(fn,deps,args)=>{
    let a=0,b=0;return new Map(fn.parameters.map(p=>[p.name,p.type==="ints"?deps[a++]:args[b++]]));
  };
  function scalar(e,env){
    tick();
    if(!scalarTypes.has(e.type))decline();
    if(e.op==="ints_len"||e.op==="ints_get"){
      const v=e.args[0],node=v.op==="var"?env.get(v.name):undefined;
      if(!node||typeof node!=="object"||!Number.isSafeInteger(node.length))decline();
      if(e.op==="ints_len")return BigInt(node.length);
      const i=scalar(e.args[1],env),fallback=scalar(e.args[2],env);
      return i>=0n&&i<BigInt(node.length)?cell(node,i):fallback;
    }
    if(e.op==="call"){
      const fn=functions.get(e.callee);
      if(!fn||fn.requires.length||!scalarTypes.has(fn.resultType))decline();
      const values=e.args.map(a=>{
        if(a.type!=="ints")return scalar(a,env);
        if(a.op!=="var")decline();
        const v=env.get(a.name);if(!v||typeof v!=="object")decline();return v;
      });
      return scalar(fn.body,new Map(fn.parameters.map((p,i)=>[p.name,values[i]])));
    }
    if(!scalarOps.has(e.op))decline();
    return evaluateNative(e,env,functions,new Map(),a=>scalar(a,env));
  }
  function stage(node){
    let p=prepared.get(node);
    if(p)return p;
    const law=nativePointwiseStage(original.has(node.fn.name)?program:graph.executable,node.fn);
    if(!law)decline();
    const env=bind(node.fn,node.deps,node.args),length=BigInt(node.length);
    const count=law.map?length:scalar(law.count,env);
    const captures=law.captures.map(e=>e.type==="ints"?env.get(e.name):scalar(e,env));
    // The number of writes is bounded by the intersection of the
    // counted iteration and the fixed-length region.
    const active=laws.storage_pointwise_extent(count,length);
    planned+=active;scheduled+=count>0n?count:0n;
    p={...law,count,active,captures};prepared.set(node,p);return p;
  }
  function cell(node,i){
    tick();
    if(node.input){sourceReads++;return node.input.input[Number(i)];}
    let values=cache.get(node);
    if(!values){values=new Map();cache.set(node,values);}
    if(values.has(i)){cellHits++;return values.get(i);}
    if(++cells>4096||cells%32===1&&!reserve(32*96))decline();
    const p=stage(node),base=node.deps[0];
    let value;
    if(i>=p.active)value=cell(base,i);
    else{
      const first=p.map?cell(base,i):base;
      const args=[first,i,...p.captures],env=new Map(p.step.parameters.map((p,j)=>[p.name,args[j]]));
      function update(e){
        tick();
        if(e.op==="var")return cell(base,i);
        if(e.op==="if")return update(e.args[scalar(e.args[0],env)?1:2]);
        return scalar(e.args[2],env);
      }
      updates++;value=p.map?scalar(p.step.body,env):update(p.step.body);
    }
    values.set(i,value);return value;
  }
  try{
    // Establish independence for every reachable producer even when
    // the scalar result only asks for length or an out-of-range cell.
    const seen=new Set(),pending=graph.demands.flatMap(d=>d.node?[d.node]:d.deps);
    while(pending.length){
      const n=pending.pop();if(seen.has(n))continue;seen.add(n);
      if(n.fn){stage(n);pending.push(...n.deps);}
    }
    if(scheduled<64n)return;
    const requested=new Set(graph.demands.filter(d=>d.node).map(d=>d.node));
    const outputCells=[...requested].reduce((sum,node)=>sum+node.length,0);
    // Dense outputs ordinarily use the faster linear machine path.
    // Exact cell materialization pays off when most counted iterations
    // provably cannot affect any output (including empty collections).
    if(outputCells>4096||BigInt(outputCells)*4n>scheduled)return;
    const values=graph.demands.map(d=>{
      if(!d.node)return scalar(d.fn.body,bind(d.fn,d.deps,d.args));
      if(!outputs.has(d.node)){
        const result=[];
        for(let i=0;i<d.node.length;i++)result.push(cell(d.node,BigInt(i)));
        outputs.set(d.node,Object.freeze(result));
      }
      return outputs.get(d.node);
    });
    // Do not trade an efficient dense loop for thousands of individual
    // graph traversals. This is a cost cut, not a semantic restriction.
    if(updates*4n>scheduled)return;
    return {values,execution:{stages:prepared.size,uniqueCells:cells,cellHits,sourceReads,
      evaluatedUpdates:String(updates),eliminatedUpdates:String(planned-updates),plannedUpdates:String(planned),
      eliminatedIterations:String(scheduled-updates),scheduledIterations:String(scheduled),scalarSteps:steps,
      materializedElements:outputCells,collectionOutputs:graph.demands.filter(d=>d.node).length}};
  }catch(error){if(!(error instanceof Unsupported)&&!(error instanceof RangeError))throw error;}
}
