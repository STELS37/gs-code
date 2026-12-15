// Lower independently indexed GS stages to one scalar pipeline and
// one owned record traversal. The pointwise analysis is shared with
// sparse demand: no second definition of independence is introduced.
import {nativePointwiseStage} from "./native-pointwise-graph.mjs";
import {nativeRegionScalarBinding} from "./native-owned-graph.mjs";
import {validateNativeProgram} from "./native-language.mjs";
import {mapNativeExpressionGraph,encodeNativeExpressionGraph,shareNativeExpressionRoots,nativeExpressionGraphStats} from "./native-expression-graph.mjs";
import {recurrencePolynomialTerms,termExpression} from "./native-recurrence.mjs";
import {hashObject} from "./snapshot.mjs";
import {nativeFunctions as laws} from "./generated/native-storage.mjs";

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
function cellFunction(d,define,scalarCaptures=new Set()){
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
    if(e.op==="ints_get"&&localCells.has(e.args[0].name))return bindings.get(e.args[0].name);
    if(e.op==="ints_len"&&localCells.has(e.args[0].name))return length;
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
function localCapture(step,position){
  const name=step.parameters[position+2].name,clock=step.parameters[1].name,
    seen=new Set(),pending=[step.body];
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
    if(e.op==="ints_get"&&e.args[0].name===name&&
      (e.args[1].op!=="var"||e.args[1].name!==clock))return false;
    pending.push(...(e.args??[]));
  }
  return true;
}

// Fuse the complete demanded pointwise subgraph, rather than one
// predecessor chain. The scalar DAG for one row is shared across every
// output field. A tile owns a compact planar vector of final results;
// raw source regions remain read-only and keep their own lengths.
export function prepareNativeFanoutGraph(graph){
  if(graph.demands.some(d=>!d.node))return;
  const outputs=[...new Set(graph.demands.map(d=>d.node))],length=outputs[0]?.length;
  if(outputs.length<2||outputs.length>32||!length||
    outputs.some(n=>n.length!==length)||length*outputs.length<4096)return;
  const program=graph.executable,functions=new Map(program.functions.map(f=>[f.name,f])),
    descriptions=new Map(),reachable=new Set(),uses=new Map(),pending=outputs.slice();
  const use=n=>uses.set(n,(uses.get(n)??0)+1);
  for(const n of outputs)use(n);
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
  if(!descriptions.size||sourceIterations<BigInt(length)||
    ![...uses.values()].some(n=>n>1))return;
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
  const shape=JSON.stringify(["fanout",inputs.map(n=>ids.get(n)),stages.map(n=>{
    const d=descriptions.get(n);
    return [ids.get(n),d.law.step.name,d.law.map,d.complete,ids.get(d.deps[0]),[...d.scalarCaptures],
      bindings.get(n).map(a=>a.node?["node",ids.get(a.node)]:["var",a.value.name,a.value.type])];
  }),outputs.map(n=>ids.get(n))]);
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
    const stepParams=[owner,clock,...inputParams,offset,pitch,size,...parameters],
      step=define("fanout_step",stepParams,"ints",body);
    return {fn:define("fanout",[owner,...inputParams,offset,count,pitch,size,...parameters],"ints",
      {op:"iterate",type:"ints",callee:step.name,args:[variable("count"),ov,...vars(inputParams),
        variable("offset"),pv,len,...vars(parameters)]}),algebraicChains};
  });
  const executable=registry.finish(),validated=executable.functions.find(f=>f.name===fn.name),
    lanes=new Map(outputs.map((n,i)=>[n,i]));
  return {executable,fn:validated,inputs,outputs,length,args:actual,
    demandLanes:graph.demands.map(d=>lanes.get(d.node)),
    sourceIterations,stages:stages.length,sharedVersions:stages.filter(n=>uses.get(n)>1).length,
    algebraicChains,logicalLengths:nodes.map(n=>n.length),sharedStages:graph.sharedStages,avoidedIterations:graph.avoidedIterations,
    scalarCaptureEdges:[...descriptions.values()].reduce((n,d)=>n+d.scalarCaptures.size,0)};
}
