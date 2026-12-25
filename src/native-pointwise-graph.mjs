// Demand projection of independent indexed updates. The proof is
// structural: iteration i writes only cell i, and reads from the mutable
// state only that cell or its invariant length. Immutable captures may
// read any index. Hence a demanded cell needs at most one step per stage.
import {nativeFunctionTotal,nativeDependencies,evaluateNative} from "./native-language.mjs";
import {nativeFunctions as laws} from "../scripts/legacy-archive/generated/native-storage.mjs";

const caches=new WeakMap();
const scalarTypes=new Set(["int","bool"]);
const scalarOps=new Set(["var","literal","if","and","or","not","add","sub","mul","neg","eq","ne","lt","lte","gt","gte"]);
class Unsupported extends Error {}
const decline=()=>{throw new Unsupported();};
const variable=(e,name)=>e?.op==="var"&&e.name===name;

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
        if(e.op==="ints_get"&&a.name===scope.state&&!variable(e.args[1],scope.clock))return false;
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
        if(variable(v,state))continue;
        if(v.op==="if"&&scalar(v.args[0])){pending.push(v.args[1],v.args[2]);continue;}
        if(v.op==="ints_set"&&variable(v.args[0],state)&&variable(v.args[1],clock)&&scalar(v.args[2]))continue;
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
    if(variable(seed,owner.name)&&pointwiseStep(program,step,map)){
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
