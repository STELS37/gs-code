// Construct a result directly from relations over one typed output.
// The caller supplies the exact algebraic isolator and owns verification.
// Both declaration authoring and repair use this same semantic constructor.
import {mapNativeExpressionGraph,nativeExpressionObjectHash} from "./native-expression-graph.mjs";

const yes={op:"literal",type:"bool",value:true},one={op:"literal",type:"int",value:"1"};
const isTrue=e=>e.op==="literal"&&e.value===true;
const conditional=(condition,a,b)=>isTrue(condition)?a:{op:"if",type:a.type,args:[condition,a,b]};
const both=(a,b)=>isTrue(a)?b:isTrue(b)?a:{op:"and",type:"bool",args:[a,b]};
const either=(a,b)=>isTrue(a)||isTrue(b)?yes:{op:"or",type:"bool",args:[a,b]};
const negate=a=>({op:"not",type:"bool",args:[a]});
function reduce(values,combine){
  if(!values.length)return yes;
  while(values.length>1){
    const next=[];
    for(let i=0;i<values.length;i+=2)next.push(i+1<values.length?combine(values[i],values[i+1]):values[i]);
    values=next;
  }
  return values[0];
}
// For feasible interval conjunctions, preserve the nearest baseline
// value. Exact equalities and overlapping guards share this construction.
function intervalResult({baseline,rows,resultName,isolate,force}){
  if(baseline.type!=="int")return;
  let novel=force,found=false;
  const groups=new Map();
  for(const {guard,predicates,contract} of rows){
    if(contract)continue;
    const key=nativeExpressionObjectHash(guard);
    let group=groups.get(key);
    if(!group){group={guard,lower:new Map(),upper:new Map(),exact:new Map()};groups.set(key,group);}
    const stack=predicates.slice().reverse(),visited=new Set();
    while(stack.length){
      const predicate=stack.pop();
      if(visited.has(predicate))continue;
      visited.add(predicate);
      if(predicate.op==="and"){stack.push(predicate.args[1],predicate.args[0]);continue;}
      const bound=isolate(predicate,resultName);
      if(!bound)continue;
      found=true;
      if(bound.kind!=="exact"||!predicate.args.some(a=>a.op==="var"&&a.name===resultName))novel=true;
      group[bound.kind].set(nativeExpressionObjectHash(bound.expression),bound.expression);
    }
  }
  if(!novel||!found)return;
  const choose=(left,right,lower)=>conditional({op:lower?"lt":"gt",type:"bool",args:[left,right]},right,left);
  function extremum(values,lower){
    return values.size?reduce([...values.values()],(a,b)=>choose(a,b,lower)):undefined;
  }
  let body=baseline;
  for(const {guard,lower,upper,exact} of groups.values()){
    const lo=extremum(lower,true),hi=extremum(upper,false);
    let projected=exact.values().next().value;
    if(!projected){
      projected=hi?choose(body,hi,false):body;
      if(lo)projected=conditional({op:"lt",type:"bool",args:[body,lo]},lo,projected);
    }
    if(projected!==body)body=conditional(guard,projected,body);
  }
  return body;
}
// For fixed inputs, a Boolean combination of isolated integer comparisons
// is constant between consecutive boundaries. A feasible integer is the
// baseline or a boundary/adjacent integer. Boolean outputs have just two
// possible values. No expansion into disjunctive normal form is needed.
// Unsupported residual predicates remain in the candidate tests and in
// the independent proof obligations, not treated as established facts.
function booleanResult(options){
  const {baseline,rows,resultName,isolate,force}=options,type=baseline.type;
  if(type!=="int"&&type!=="bool")return;
  const endpoints=new Map();
  let complex=false,mentionsResult=false,taskHasRange=false;
  const nonConvex=e=>e.type==="bool"&&(["or","not","ne","if"].includes(e.op)||
    e.op==="eq"&&e.args[0].type==="bool");
  function addEndpoint(expression,guard){
    const key=nativeExpressionObjectHash(expression),prior=endpoints.get(key);
    if(prior){
      if(nativeExpressionObjectHash(prior.guard)!==nativeExpressionObjectHash(guard))
        prior.guard=either(prior.guard,guard);
    }else endpoints.set(key,{expression,guard});
  }
  function collect(predicates,guard,taskGoal){
    const seen=new Set(),stack=predicates.slice().reverse();
    while(stack.length){
      const e=stack.pop();
      if(seen.has(e))continue;
      seen.add(e);
      if(e.op==="var"&&e.name===resultName){
        if(taskGoal){mentionsResult=true;if(type==="bool")complex=true;}
      }
      if(type==="bool"&&e.op==="eq"&&e.args.some(a=>a.op==="var"&&a.name===resultName)&&
        !e.args.every(a=>a.op==="var"&&a.name===resultName)){
        // Keep the existing exact equality path for ordinary repairs.
        const other=e.args.find(a=>!(a.op==="var"&&a.name===resultName));
        let nestedResult=false;
        mapNativeExpressionGraph([other],n=>{if(n.op==="var"&&n.name===resultName)nestedResult=true;});
        if(taskGoal)mentionsResult=true;
        if(!nestedResult)continue;
      }
      if(taskGoal&&nonConvex(e))complex=true;
      if(type==="int"){
        const bound=isolate(e.op==="ne"?{...e,op:"eq"}:e,resultName);
        if(bound){
          if(taskGoal){mentionsResult=true;if(bound.kind!=="exact")taskHasRange=true;}
          addEndpoint(bound.expression,guard);
          // Strict bounds have already been shifted by the isolator.
          // Include complementary regions on the other side.
          if(bound.kind!=="upper")addEndpoint({op:"sub",type:"int",args:[bound.expression,one]},guard);
          if(bound.kind!=="lower")addEndpoint({op:"add",type:"int",args:[bound.expression,one]},guard);
          continue;
        }
      }
      for(const child of e.args??[])stack.push(child);
    }
  }
  for(const {guard,predicates,contract} of rows)if(!contract)collect(predicates,guard,true);
  const taskComplex=complex||force&&type==="bool";
  if(!mentionsResult||!taskComplex&&!taskHasRange)return;
  // The admissible result space is the intersection of new goals with
  // the existing contract. Even a convex task can need disjunctive
  // construction when the contract has holes or disconnected regions.
  const contracts=rows.filter(row=>row.contract);
  if(!taskComplex){
    let contractComplex=false;
    mapNativeExpressionGraph(contracts.flatMap(row=>row.predicates),(node,children)=>{
      const dependent=node.op==="var"&&node.name===resultName||!!children?.some(Boolean);
      if(dependent&&nonConvex(node))contractComplex=true;
      return dependent;
    });
    if(!contractComplex)return;
  }
  for(const {guard,predicates} of contracts)collect(predicates,guard,false);
  function valid(value){
    return reduce(rows.map(({guard,predicates})=>{
      const substituted=mapNativeExpressionGraph(predicates,(e,args)=>
        e.op==="var"&&e.name===resultName?value:args===undefined?e:{...e,args});
      return conditional(guard,reduce(substituted,both),yes);
    }),both);
  }
  if(type==="bool")return conditional(valid(baseline),baseline,negate(baseline));
  if(!endpoints.size)return;
  let body=baseline;
  for(const {expression,guard} of [...endpoints.values()].reverse())
    body=conditional(both(guard,valid(expression)),expression,body);
  // When only the contract is disjunctive, retain the ordinary interval
  // projection whenever it is admissible. Search boundaries only when
  // the new interval and the old contract require a different witness.
  if(!taskComplex){
    const preferred=intervalResult(options);
    if(preferred)body=conditional(valid(preferred),preferred,body);
  }
  return conditional(valid(baseline),baseline,body);
}
export function* nativeConstructiveResults(options){
  const boolean=booleanResult(options);
  if(boolean)yield boolean;
  const interval=intervalResult(options);
  if(interval)yield interval;
}
