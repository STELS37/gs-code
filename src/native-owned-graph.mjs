// Execution-only multi-input graph of immutable collection versions.
// The canonical source program is not rewritten. Only demanded, total
// expressions become physical stages; every remaining operation keeps
// the ordinary evaluator when the projection cannot establish ownership.
import {nativeDependencies,nativeFunctionTotal,evaluateNative,validateNativeProgram} from "./native-language.mjs";
import {nativeSequenceBuilderPlan} from "./native-owned-sequence.mjs";
import {shareNativeExpressionRoots,mapNativeExpressionGraph} from "./native-expression-graph.mjs";
import {nativeScalarProductType,nativeSequenceElementType} from "./native-values.mjs";

const plans=new WeakMap();
const scalarTypes=new Set(["int","bool"]);
const pureScalar=new Set(["var","literal","if","and","or","not","add","sub","mul","neg","eq","ne","lt","lte","gt","gte"]);
class Unsupported extends Error {}
const decline=()=>{throw new Unsupported();};

function programPlan(program){
  let plan=plans.get(program);
  if(!plan){
    plan={functions:new Map(program.functions.map(f=>[f.name,f])),candidates:new Map(),
      sinks:new Map(),transitions:new Map(),executables:new Map(),names:new Set(program.functions.map(f=>f.name))};
    plans.set(program,plan);
  }
  return plan;
}
export function nativeMultiRegionCandidate(program,fn){
  if(!fn)return false;
  const plan=programPlan(program),known=plan.candidates.get(fn.name);
  if(known!==undefined)return known;
  let multi=false,valid=nativeFunctionTotal(program,fn.name),pending=[fn.name],seen=new Set();
  while(valid&&pending.length){
    const name=pending.pop();if(seen.has(name))continue;seen.add(name);
    const f=plan.functions.get(name);
    if(!f||!["ints","int","bool"].includes(f.resultType)||
      f.parameters.some(p=>!["ints","int","bool"].includes(p.type))){valid=false;break;}
    multi||=f.parameters.filter(p=>p.type==="ints").length>1;
    pending.push(...nativeDependencies(f));
  }
  const result=valid&&multi&&fn.parameters.some(p=>p.type==="ints");
  plan.candidates.set(fn.name,result);return result;
}

// Total scalar wrappers are transparent to this demand cut. Keep
// collection producers and iteration declarations in their ordinary
// canonical form; substitute only scalar calls consuming regions.
export function nativeRegionScalarExpression(root,program,functions,allScalar=false,typedProducts=false){
  const expanded=new Map(),mandatory=new WeakMap(),
    scalar=typedProducts?nativeScalarProductType:t=>scalarTypes.has(t),
    sequence=typedProducts?t=>nativeSequenceElementType(t)!==undefined:t=>t==="ints";
  let work=0;
  const tick=()=>{if(++work>8192)decline();};
  // Do not turn a strict collection argument into an optional producer.
  // A region variable is already admitted; other expressions must
  // remain demanded on every lazy alternative after substitution.
  function required(template){
    if(mandatory.has(template))return mandatory.get(template);
    const names=mapNativeExpressionGraph([template],(e,args)=>{
      tick();
      if(e.op==="var")return new Set([e.name]);
      if(!args?.length)return new Set();
      const out=new Set(args[0]);
      if(e.op==="if"){
        for(const name of args[1])if(args[2].has(name))out.add(name);
      }else if(e.op!=="and"&&e.op!=="or"){
        for(const arg of args.slice(1))for(const name of arg)out.add(name);
      }
      return out;
    })[0];
    mandatory.set(template,names);return names;
  }
  function expand(body,depth){
    if(depth>64)decline();
    return mapNativeExpressionGraph([body],(e,args)=>{
      tick();
      if(e.op==="call"&&scalar(e.type)&&(allScalar||e.args.some(a=>sequence(a.type)))){
        const fn=functions.get(e.callee);
        if(!fn||fn.requires.length||!nativeFunctionTotal(program,fn.name)||
          fn.parameters.some(p=>!sequence(p.type)&&!scalar(p.type)))decline();
        let template=expanded.get(fn.name);
        if(!template){template=expand(fn.body,depth+1);expanded.set(fn.name,template);}
        if(!allScalar&&args.some((arg,i)=>sequence(arg.type)&&arg.op!=="var"&&!required(template).has(fn.parameters[i].name)))
          return {...e,args};
        const bindings=new Map(fn.parameters.map((p,i)=>[p.name,args[i]]));
        return mapNativeExpressionGraph([template],(node,children)=>{
          tick();
          if(node.op==="var"){
            if(!bindings.has(node.name))decline();
            return bindings.get(node.name);
          }
          return children?{...node,args:children}:node;
        })[0];
      }
      return args?{...e,args}:e;
    })[0];
  }
  try{return shareNativeExpressionRoots([expand(root,0)])[0];}
  catch(error){if(!(error instanceof Unsupported))throw error;}
}

// Compute the demanded record coordinates over the canonical execution
// DAG. A whole-value consumer dominates narrower paths; reconstructions
// and conditional alternatives transport their output demand backwards.
// The plan is a conservative observation cut, not a source rewrite.
const recordReadPlans=new WeakMap();
function recordDemandPlan(root,invocation,select){
  if(!invocation&&!select&&recordReadPlans.has(root))return recordReadPlans.get(root);
  const ordered=[],demands=new Map(),reads=new Map(),variables=new Map();
  mapNativeExpressionGraph([root],e=>{ordered.push(e);});
  function add(e,path){
    let paths=demands.get(e);
    if(!paths){paths=new Map();demands.set(e,paths);}
    if(paths.has("[]"))return;
    const key=JSON.stringify(path);
    if(!path.length||paths.size>=32||path.length>64){paths.clear();paths.set("[]",[]);}
    else paths.set(key,path);
  }
  add(root,[]);
  for(let i=ordered.length-1;i>=0;i--){
    const e=ordered[i],paths=demands.get(e);
    if(!paths)continue;
    const args=e.args??[],whole=paths.has("[]");
    if(e.op==="var"){
      // Interned variables normally share one node; retain the union
      // even when an execution graph supplies distinct occurrences.
      let known=variables.get(e.name);
      if(!known)variables.set(e.name,known=new Map());
      for(const [key,path] of paths)known.set(key,path);
      if(known.has("[]"))variables.set(e.name,new Map([["[]",[]]]));
    }else if(e.op==="field"&&args[1]?.op==="literal"){
      for(const path of paths.values())add(args[0],[args[1].value,...path]);
    }else if(e.op==="record"&&!whole){
      for(let j=0;j<args.length;j+=2)
        for(const path of paths.values())if(path[0]===args[j].value)add(args[j+1],path.slice(1));
    }else if(e.op==="if"){
      add(args[0],[]);
      const choice=select?.(args[0]);
      for(const path of paths.values()){
        if(choice!==false)add(args[1],path);
        if(choice!==true)add(args[2],path);
      }
    }else if(e.op==="and"||e.op==="or"){
      add(args[0],[]);
      const choice=select?.(args[0]);
      if(choice===undefined||choice===(e.op==="and"))add(args[1],[]);
    }else if(e.op==="seq_get"&&!whole&&nativeScalarProductType(e.type)){
      const sorted=[...paths.values()].sort((a,b)=>a.length-b.length||(JSON.stringify(a)<JSON.stringify(b)?-1:1)),
        minimal=[];
      for(const path of sorted)if(!minimal.some(p=>p.every((name,j)=>name===path[j])))minimal.push(path);
      reads.set(e,minimal.sort((a,b)=>JSON.stringify(a)<JSON.stringify(b)?-1:1));
      add(args[0],[]);add(args[1],[]);
      for(const path of minimal)add(args[2],path);
    }else{
      const admitted=invocation?.(e);
      if(admitted)for(let j=0;j<args.length;j++){
        // Only an admitted invocation supplies a narrower exact
        // argument demand. Unrecognized operands keep whole demand.
        const needed=admitted[j];
        if(needed===undefined)add(args[j],[]);
        else for(const path of needed)add(args[j],path);
      }
      else for(const arg of args)add(arg,[]);
    }
  }
  const result={reads,variables:new Map([...variables].map(([name,paths])=>[name,[...paths.values()]]))};
  if(!invocation&&!select)recordReadPlans.set(root,result);
  return result;
}
export const nativeRecordReadPaths=(root,invocation,select)=>recordDemandPlan(root,invocation,select).reads;
export const nativeRecordVariablePaths=root=>recordDemandPlan(root).variables;

// Replace the maximal demanded collections of a scalar expression with
// region parameters. Lazy non-variable collections must be demanded
// on every alternative; a pure but optional long recurrence is not hoisted.
function scalarSink(plan,fn,program){
  if(plan.sinks.has(fn.name))return plan.sinks.get(fn.name);
  const root=nativeRegionScalarExpression(fn.body,program,plan.functions)??shareNativeExpressionRoots([fn.body])[0],
    collections=[],seen=new Set(),pending=[root];
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
    if(e.type==="ints"){collections.push(e);continue;}
    const args=e.args??[];for(let i=args.length-1;i>=0;i--)pending.push(args[i]);
  }
  if(!collections.length){plan.sinks.set(fn.name,null);return;}
  const mandatory=mapNativeExpressionGraph([root],(node,args)=>{
    if(node.type==="ints")return new Set([node]);
    if(!args?.length)return new Set();
    const out=new Set(args[0]);
    if(node.op==="if"){
      for(const e of args[1])if(args[2].has(e))out.add(e);
    }else if(node.op!=="and"&&node.op!=="or")for(let i=1;i<args.length;i++)for(const e of args[i])out.add(e);
    return out;
  })[0];
  if(collections.some(e=>e.op!=="var"&&!mandatory.has(e))){plan.sinks.set(fn.name,null);return;}
  const scalar=fn.parameters.filter(p=>p.type!=="ints"),names=new Set(scalar.map(p=>p.name)),substitutions=new Map();
  for(const e of collections){
    let name="gs_region_"+substitutions.size;
    while(names.has(name))name+="_";
    names.add(name);substitutions.set(e,{op:"var",type:"ints",name});
  }
  let name="gs_region_sink_"+fn.name;
  while(plan.names.has(name))name+="_";
  plan.names.add(name);
  const body=mapNativeExpressionGraph([root],(node,args)=>substitutions.get(node)??
    (args?{...node,args}:node))[0];
  const sink={name,parameters:[...substitutions.values()].map(e=>({name:e.name,type:"ints"})).concat(scalar),
    resultType:fn.resultType,requires:[],ensures:[],body};
  const result={fn:sink,collections,scalar};plan.sinks.set(fn.name,result);return result;
}

// Inline iteration expressions use the same stage ABI as named
// declarations. The normalized callable is independent of the concrete
// seed expression and runtime values, so distinct callers can share it.
function iterationStage(plan,e){
  const key=e.op+":"+e.callee,known=plan.transitions.get(key);
  if(known)return known;
  const step=plan.functions.get(e.callee),map=e.op==="map_ints";
  if(!step||step.requires.length||step.parameters[0]?.type!==(map?"int":"ints")||
    step.parameters[1]?.type!=="int"||step.resultType!==(map?"int":"ints"))decline();
  const parameters=[{name:"s",type:"ints"},...(map?[]:[{name:"n",type:"int"}]),
    ...step.parameters.slice(2).map((p,i)=>({name:"c"+i,type:p.type}))];
  const vars=parameters.map(p=>({op:"var",type:p.type,name:p.name}));
  let name="gs_region_"+e.op+"_"+e.callee;
  while(plan.names.has(name))name+="_";
  plan.names.add(name);
  const fn={name,parameters,resultType:"ints",requires:[],ensures:[],
    body:{op:e.op,type:"ints",callee:e.callee,args:map?vars:[vars[1],vars[0],...vars.slice(2)]}};
  plan.transitions.set(key,fn);return fn;
}

// Scalar bindings can be reduced without touching physical data. Length
// is known geometry, not a materialized array read. The evaluator owns the
// arithmetic and lazy semantics; this planner does not reimplement them.
function scalarBinding(e,env,functions){
  let steps=0;
  function read(node){
    if(++steps>128||!scalarTypes.has(node.type))decline();
    if(node.op==="ints_len"){
      const a=node.args[0],value=a.op==="var"?env.get(a.name):undefined;
      if(!value||typeof value!=="object"||!Number.isSafeInteger(value.length))decline();
      return BigInt(value.length);
    }
    if(!pureScalar.has(node.op)||node.op==="var"&&!env.has(node.name))decline();
    return evaluateNative(node,env,functions,new Map(),read);
  }
  const value=read(e);
  if(typeof value!=="bigint"&&typeof value!=="boolean")decline();
  return value;
}
export function nativeRegionScalarBinding(e,env,functions){
  try{return scalarBinding(e,env,functions);}
  catch(error){if(!(error instanceof Unsupported))throw error;}
}
function stageWork(fn,env,functions,length){
  const seen=new Set(),pending=[fn.body];let iterations=0n,copies=0n;
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
    if(e.op==="map_ints"&&e.type==="ints")iterations+=BigInt(length);
    if(e.op==="iterate"&&e.type==="ints"){
      let n;
      try{n=scalarBinding(e.args[0],env,functions);}catch(error){if(!(error instanceof Unsupported))throw error;}
      if(typeof n==="bigint"&&n>0n){
        iterations+=n;
        if(!nativeSequenceBuilderPlan(functions.get(e.callee))?.inline)copies+=n*BigInt(length);
      }
    }
    pending.push(...(e.args??[]));
  }
  return {iterations,copies};
}
const scalarKey=v=>typeof v==="boolean"?(v?"t":"f"):"i"+v;

// Build exact producer identities from admitted arrays and typed scalar
// values. Source declarations with nested collection calls are transparent
// at this boundary; atomic stages use their canonical GS bodies unchanged.
export function prepareNativeMultiGraph(program,requests,{snapshot,admitScalar,allowPointwise=false,algebraicOnly=false}){
  const plan=programPlan(program),functions=plan.functions,nodes=[],intern=new Map(),inputs=new Map(),sinks=new Map();
  let work=0,uses=0,sharedStages=0,avoidedIterations=0n,iterations=0n,copies=0n,multi=false;
  function input(value){
    const source=snapshot(value);if(!source)decline();
    let node=inputs.get(source);
    if(!node){node={id:nodes.length,length:value.length,input:source};nodes.push(node);inputs.set(source,node);}
    return node;
  }
  function collection(e,env){
    if(++work>8192)decline();
    if(e.op==="var"){
      const node=env.get(e.name);if(!node||typeof node!=="object")decline();
      return node;
    }
    if(e.type!=="ints")decline();
    if(e.op==="if")return collection(e.args[scalarBinding(e.args[0],env,functions)?1:2],env);
    if(e.op==="iterate"||e.op==="map_ints"){
      const fn=iterationStage(plan,e);
      if(!nativeFunctionTotal(program,e.callee))decline();
      const map=e.op==="map_ints",seed=e.args[map?0:1],values=[collection(seed,env)];
      if(!map)values.push(scalarBinding(e.args[0],env,functions));
      for(const a of e.args.slice(map?1:2))
        values.push(a.type==="ints"?collection(a,env):scalarBinding(a,env,functions));
      sinks.set(fn.name,fn);
      return appendStage(fn,values);
    }
    if(e.op!=="call")decline();
    const fn=functions.get(e.callee);if(!fn)decline();
    return invoke(fn,e.args.map((a,i)=>fn.parameters[i].type==="ints"?collection(a,env):scalarBinding(a,env,functions)));
  }
  function invoke(fn,values){
    if(++work>8192||fn.resultType!=="ints"||fn.requires.length||!nativeFunctionTotal(program,fn.name))decline();
    const env=new Map(fn.parameters.map((p,i)=>[p.name,values[i]]));
    // A forwarding declaration can select any immutable input. A
    // mutating stage below still owns only its first collection.
    if(fn.body.op==="var"||fn.body.op==="call")return collection(fn.body,env);
    if(fn.body.op==="if"&&allowPointwise){
      let choice;
      try{choice=scalarBinding(fn.body.args[0],env,functions);}
      catch(error){if(!(error instanceof Unsupported))throw error;}
      if(typeof choice==="boolean")return collection(fn.body.args[choice?1:2],env);
    }
    if(["iterate","map_ints"].includes(fn.body.op)){
      const seed=fn.body.args[fn.body.op==="iterate"?1:0],
        owner=fn.parameters.find(p=>p.type==="ints");
      if(seed.op!=="var"||seed.name!==owner?.name)return collection(fn.body,env);
    }
    return appendStage(fn,values);
  }
  function appendStage(fn,values){
    if(++work>8192||fn.parameters.some(p=>p.type!=="ints"&&!scalarTypes.has(p.type)))decline();
    const env=new Map(fn.parameters.map((p,i)=>[p.name,values[i]])),deps=[],args=[];
    for(let i=0;i<fn.parameters.length;i++){
      const p=fn.parameters[i],v=values[i];
      if(p.type==="ints"){if(!v||typeof v!=="object")decline();deps.push(v);}
      else{if(!admitScalar(v,p.type))decline();args.push(v);}
    }
    if(!deps.length)decline();
    multi||=deps.length>1;
    uses++;
    const key=JSON.stringify([fn.name,deps.map(n=>n.id),args.map(scalarKey)]);
    let node=intern.get(key);
    if(node){sharedStages++;avoidedIterations+=node.work.iterations;return node;}
    const estimate=stageWork(fn,env,functions,deps[0].length);
    iterations+=estimate.iterations;copies+=estimate.copies;
    node={id:nodes.length,fn,deps,args,length:deps[0].length,work:estimate};
    nodes.push(node);intern.set(key,node);return node;
  }
  try{
    const demands=requests.map(({fn,env},index)=>{
      if(!fn||!nativeFunctionTotal(program,fn.name)||
        !["ints","int","bool"].includes(fn.resultType)||
        fn.parameters.some(p=>!["ints","int","bool"].includes(p.type)))decline();
      const bindings=new Map(fn.parameters.map(p=>{
        const v=env.get(p.name);
        if(p.type==="ints")return [p.name,input(v)];
        if(!admitScalar(v,p.type))decline();
        return [p.name,v];
      }));
      if(fn.resultType==="ints")return {index,node:invoke(fn,fn.parameters.map(p=>bindings.get(p.name)))};
      const sink=scalarSink(plan,fn,program);if(!sink)decline();
      const deps=sink.collections.map(e=>collection(e,bindings)),args=sink.scalar.map(p=>bindings.get(p.name));
      multi||=deps.length>1;sinks.set(sink.fn.name,sink.fn);
      return {index,fn:sink.fn,deps,args};
    });
    if(!algebraicOnly&&(!uses||(!multi&&!allowPointwise)||
      (allowPointwise?iterations<64n:iterations<2048n&&(iterations<64n||copies<131072n))))return;
    // A small synthetic declaration set is validated against the same
    // canonical signatures. The original functions and identity remain
    // untouched; generated names do not depend on runtime values.
    const names=[...sinks.keys()].sort(),key=names.join("\u0000");
    let executable=plan.executables.get(key)?.deref();
    if(executable){plan.executables.delete(key);}
    else executable=validateNativeProgram({schema:program.schema,functions:[...program.functions,...names.map(name=>sinks.get(name))]});
    // Generated declarations have stable identities and immutable bodies.
    // Weak retention avoids keeping a second copy of large source graphs.
    while(plan.executables.size>=8)plan.executables.delete(plan.executables.keys().next().value);
    plan.executables.set(key,new WeakRef(executable));
    const validated=new Map(executable.functions.map(f=>[f.name,f]));
    for(const node of nodes)if(node.fn)node.fn=validated.get(node.fn.name);
    for(const demand of demands)if(demand.fn)demand.fn=validated.get(demand.fn.name);
    return {nodes,demands,executable,iterations,copies,sharedStages,avoidedIterations};
  }catch(error){if(!(error instanceof Unsupported))throw error;}
}

// Topological, demand-driven scheduling. Sources are loaded only on
// first use. Compare original demand order with a high fan-in-first
// order using the same independently verified physical allocator.
export function nativeMultiGraphEvents(graph,order=graph.demands){
  const events=[],ids=new Map();
  function ensure(node){
    const pending=[node];
    while(pending.length){
      const n=pending[pending.length-1];
      if(ids.has(n)){pending.pop();continue;}
      const missing=n.deps?.find(p=>!ids.has(p));
      if(missing){pending.push(missing);continue;}
      const write=ids.size;ids.set(n,write);pending.pop();
      events.push({write,node:n,reads:n.deps?.map(p=>ids.get(p))??[]});
    }
    return ids.get(node);
  }
  for(const d of order){
    if(d.node)events.push({demand:d,reads:[ensure(d.node)]});
    else events.push({demand:d,reads:d.deps.map(ensure)});
  }
  return events;
}
