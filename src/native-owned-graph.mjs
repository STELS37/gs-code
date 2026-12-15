// Execution-only multi-input graph of immutable collection versions.
// The canonical source program is not rewritten. Only demanded, total
// expressions become physical stages; every remaining operation keeps
// the ordinary evaluator when the projection cannot establish ownership.
import {nativeDependencies,nativeFunctionTotal,evaluateNative,validateNativeProgram} from "./native-language.mjs";
import {nativeSequenceBuilderPlan} from "./native-append.mjs";
import {shareNativeExpressionRoots,mapNativeExpressionGraph} from "./native-expression-graph.mjs";

const plans=new WeakMap();
const scalarTypes=new Set(["int","bool"]);
const pureScalar=new Set(["var","literal","if","and","or","not","add","sub","mul","neg","eq","ne","lt","lte","gt","gte"]);
class Unsupported extends Error {}
const decline=()=>{throw new Unsupported();};

function programPlan(program){
  let plan=plans.get(program);
  if(!plan){
    plan={functions:new Map(program.functions.map(f=>[f.name,f])),candidates:new Map(),
      sinks:new Map(),names:new Set(program.functions.map(f=>f.name))};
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

// Replace the maximal demanded collections of a scalar expression with
// region parameters. Lazy non-variable collections must be demanded
// on every alternative; a pure but optional long recurrence is not hoisted.
function scalarSink(plan,fn){
  if(plan.sinks.has(fn.name))return plan.sinks.get(fn.name);
  const root=shareNativeExpressionRoots([fn.body])[0],collections=[],seen=new Set(),pending=[root];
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
function stageWork(fn,env,functions,length){
  const seen=new Set(),pending=[fn.body];let iterations=0n,copies=0n;
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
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
export function prepareNativeMultiGraph(program,requests,{snapshot,admitScalar}){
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
    if(e.op!=="call"||e.type!=="ints")decline();
    const fn=functions.get(e.callee);if(!fn)decline();
    return invoke(fn,e.args.map((a,i)=>fn.parameters[i].type==="ints"?collection(a,env):scalarBinding(a,env,functions)));
  }
  function invoke(fn,values){
    if(++work>8192||fn.resultType!=="ints"||fn.requires.length||!nativeFunctionTotal(program,fn.name))decline();
    const env=new Map(fn.parameters.map((p,i)=>[p.name,values[i]]));
    // A forwarding declaration can select any immutable input. A
    // mutating stage below still owns only its first collection.
    if(fn.body.op==="var"||fn.body.op==="call")return collection(fn.body,env);
    const deps=[],args=[];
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
      const sink=scalarSink(plan,fn);if(!sink)decline();
      const deps=sink.collections.map(e=>collection(e,bindings)),args=sink.scalar.map(p=>bindings.get(p.name));
      multi||=deps.length>1;sinks.set(sink.fn.name,sink.fn);
      return {index,fn:sink.fn,deps,args};
    });
    if(!multi||!uses||iterations<2048n&&(iterations<64n||copies<131072n))return;
    // A small synthetic declaration set is validated against the same
    // canonical signatures. The original functions and identity remain
    // untouched; generated names do not depend on runtime values.
    const executable=validateNativeProgram({schema:program.schema,functions:[...program.functions,...sinks.values()]});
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
