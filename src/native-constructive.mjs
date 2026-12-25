import { mapNativeExpressionGraph, nativeExpressionObjectHash, shareNativeExpressionRoots, evaluateNativeGraph } from "./native-expression-graph.mjs";
import { nativeIntegerBox } from "./evolution.mjs";
import { nativeLazyOperators, nativeSequenceObservationMatches } from "./native-semantics.mjs";
import { nativeRecordFields, isNativeGenericSequenceType, nativeSequenceElementType, nativeChoiceCases, isNativeChoiceType } from "./native-values.mjs";

// Construct a result directly from relations over one typed output.
// The caller supplies the exact algebraic isolator and owns verification.
// Both declaration authoring and repair use this same semantic constructor.

const yes={op:"literal",type:"bool",value:true},one={op:"literal",type:"int",value:"1"};
const isTrue=e=>e.op==="literal"&&e.value===true;
const no={op:"literal",type:"bool",value:false};
const isFalse=e=>e.op==="literal"&&e.value===false;
const inverse=e=>isTrue(e)?no:isFalse(e)?yes:e.op==="not"?e.args[0]:negate(e);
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
function intervalResult({baseline,rows,resultName,isolate,force,syntheticBaseline=false,assumptions=null,piecewiseOnly=false}){
  if(baseline.type!=="int")return;
  let novel=force,found=false;
  const zero={op:"literal",type:"int",value:"0"},one={op:"literal",type:"int",value:"1"};
  const groups=new Map();
  let effectiveRows=rows;
  if(piecewiseOnly){
    const unpacked=productClauses(rows,resultName,assumptions);
    const guardKeys=new Set(unpacked.filter(c=>!c.contract).map(c=>nativeExpressionObjectHash(c.guard)));
    if(guardKeys.size<2)return;
    effectiveRows=unpacked.map(c=>({guard:c.guard,predicates:[c.predicate],contract:c.contract}));
    novel=true;
  }
  let unisolated=false;
  for(const {guard,predicates,contract} of effectiveRows){
    if(contract)continue;
    const key=nativeExpressionObjectHash(guard);
    let group=groups.get(key);
    if(!group){group={guard,lower:new Map(),upper:new Map(),exact:new Map(),scaledLower:new Map(),scaledUpper:new Map()};groups.set(key,group);}
    const stack=predicates.slice().reverse(),visited=new Set();
    while(stack.length){
      const predicate=stack.pop();
      if(visited.has(predicate))continue;
      visited.add(predicate);
      if(predicate.op==="and"){stack.push(predicate.args[1],predicate.args[0]);continue;}
      if(isTrue(predicate))continue;
      const bound=isolate(predicate,resultName);
      if(bound){
        found=true;
        if(bound.kind!=="exact"||!predicate.args.some(a=>a.op==="var"&&a.name===resultName))novel=true;
        group[bound.kind].set(nativeExpressionObjectHash(bound.expression),bound.expression);
        continue;
      }
      // One-sided unbounded scaled witness fallback for non-divisible a*result >= E / b*result <= F.
      let isolatedScaled=false;
      if(["lt","lte","gt","gte"].includes(predicate.op)&&predicate.args?.length===2&&predicate.args.every(a=>a.type==="int")){
        const [a,b]=predicate.args;
        const [L,R]=predicate.op==="lte"?[a,b]:predicate.op==="lt"?[{op:"add",type:"int",args:[a,one]},b]:
          predicate.op==="gte"?[b,a]:[{op:"add",type:"int",args:[b,one]},a];
        const form=isolate({op:"eq",type:"bool",args:[{op:"sub",type:"int",args:[L,R]},zero]},resultName,{affine:true});
        if(form?.coefficient){
          if(form.coefficient>0n){
            group.scaledUpper.set(nativeExpressionObjectHash(form.expression)+":"+form.coefficient,{coeff:form.coefficient,expr:form.expression});
          }else{
            const rhs=form.expression.op==="neg"?form.expression.args[0]:
              form.expression.op==="literal"?{op:"literal",type:"int",value:String(-BigInt(form.expression.value))}:
              {op:"neg",type:"int",args:[form.expression]};
            group.scaledLower.set(nativeExpressionObjectHash(rhs)+":"+(-form.coefficient),{coeff:-form.coefficient,expr:rhs});
          }
          found=true;novel=true;isolatedScaled=true;
        }
      }
      if(!isolatedScaled)unisolated=true;
    }
  }
  if(!novel||!found||(piecewiseOnly&&unisolated))return;
  const choose=(left,right,lower)=>conditional({op:lower?"lt":"gt",type:"bool",args:[left,right]},right,left);
  function extremum(values,lower){
    return values.size?reduce([...values.values()],(a,b)=>choose(a,b,lower)):undefined;
  }
  const groupList=[...groups.values()];
  let body=baseline;
  for(let gi=0;gi<groupList.length;gi++){
    const {guard,lower,upper,exact,scaledLower,scaledUpper}=groupList[gi];
    // One-sided scaled bounds: if no opposite bound exists, a*v >= E is satisfied by v = max(E, 0)
    // and b*v <= F is satisfied by v = min(F, 0), without division.
    const effLower=new Map(lower),effUpper=new Map(upper);
    let usedScaledLower=false,usedScaledUpper=false,usedExtremalUpper=false,usedExtremalLower=false;
    if(scaledLower.size&&!upper.size&&!scaledUpper.size){
      usedScaledLower=true;
      for(const {expr} of scaledLower.values()){
        const suf=choose(zero,expr,true);
        effLower.set(nativeExpressionObjectHash(suf),suf);
      }
    }else if(scaledUpper.size&&!lower.size&&!scaledLower.size){
      usedScaledUpper=true;
      for(const {expr} of scaledUpper.values()){
        const suf=choose(zero,expr,false);
        effUpper.set(nativeExpressionObjectHash(suf),suf);
      }
    }else if(scaledLower.size&&upper.size&&!scaledUpper.size){
      // Exact Extremal Endpoint Theorem: with a*v >= E (a >= 2) and unit upper bounds v <= U_k,
      // if any feasible integer exists, U = min(U_k) is guaranteed to satisfy all bounds without division.
      usedExtremalUpper=true;
    }else if(scaledUpper.size&&lower.size&&!scaledLower.size){
      // Dual Exact Extremal Endpoint Theorem: with b*v <= F (b >= 2) and unit lower bounds v >= L_j,
      // if any feasible integer exists, L = max(L_j) is guaranteed to satisfy all bounds without division.
      usedExtremalLower=true;
    }else if(piecewiseOnly&&(scaledLower.size||scaledUpper.size)&&!exact.size){
      return;
    }else if(!exact.size&&!effLower.size&&!effUpper.size){
      continue;
    }
    const lo=extremum(effLower,true),hi=extremum(effUpper,false);
    let projected=exact.values().next().value;
    if(!projected){
      if(syntheticBaseline&&usedScaledLower&&lo)projected=lo;
      else if(syntheticBaseline&&usedScaledUpper&&hi)projected=hi;
      else if(syntheticBaseline&&usedExtremalUpper&&hi)projected=hi;
      else if(syntheticBaseline&&usedExtremalLower&&lo)projected=lo;
      else if(!syntheticBaseline&&(usedScaledLower||usedScaledUpper||usedExtremalUpper||usedExtremalLower)){
        const checks=[];
        const checkLower=usedScaledLower||usedExtremalUpper;
        for(const {coeff,expr} of (checkLower?scaledLower:scaledUpper).values()){
          const lhs={op:"mul",type:"int",args:[{op:"literal",type:"int",value:String(coeff)},body]};
          checks.push({op:checkLower?"gte":"lte",type:"bool",args:[lhs,expr]});
        }
        for(const expr of lower.values())checks.push({op:"gte",type:"bool",args:[body,expr]});
        for(const expr of upper.values())checks.push({op:"lte",type:"bool",args:[body,expr]});
        const okCond=reduce(checks,both);
        const fallback=(usedScaledLower||usedExtremalLower)?lo:hi;
        projected=conditional(okCond,body,fallback);
      }else if(syntheticBaseline&&(isTrue(guard)||piecewiseOnly)&&(lo||hi)){
        projected=lo&&hi?(effLower.size<=effUpper.size?lo:hi):lo??hi;
      }else{
        projected=hi?choose(body,hi,false):body;
        if(lo)projected=conditional({op:"lt",type:"bool",args:[body,lo]},lo,projected);
      }
    }
    if(piecewiseOnly&&syntheticBaseline&&gi===0)body=projected;
    else if(projected!==body)body=conditional(guard,projected,body);
  }
  return body;
}
// Result-dependence is a structural fact shared by the constructive paths.
const resultVariable=(node,name)=>node.op==="var"&&node.name===name;
const sameExpression=(a,b)=>a===b||nativeExpressionObjectHash(a)===nativeExpressionObjectHash(b);
const integerComparison=e=>["eq","ne","lt","lte","gt","gte"].includes(e.op)&&
  e.args?.length===2&&e.args.every(a=>a.type==="int");
function resultDependence(roots,resultName){
  const facts=new Map();
  mapNativeExpressionGraph(roots,(node,children)=>{
    const dependent=resultVariable(node,resultName)||!!children?.some(Boolean);
    facts.set(node,dependent);return dependent;
  });
  return facts;
}
function exactValue(node,resultName,isolate,dependent){
  if(node.op!=="eq")return;
  const [a,b]=node.args;
  if(resultVariable(a,resultName)&&!dependent.get(b))return b;
  if(resultVariable(b,resultName)&&!dependent.get(a))return a;
  const bound=isolate(node,resultName);
  if(bound?.kind==="exact")return bound.expression;
}
// Specialize all occurrences of one shared decision in a comparison.
// This exposes ordinary affine boundaries without distributing unrelated
// decisions into a Cartesian product. The original relation is still proved.
function splitResultComparison(predicate,resultName,isolate,dependent=resultDependence([predicate],resultName)){
  if(!integerComparison(predicate)||!dependent.get(predicate))return;
  const stack=predicate.args.slice().reverse(),seen=new Set();
  let decision;
  while(stack.length){
    const node=stack.pop();
    if(seen.has(node)||!dependent.get(node))continue;
    seen.add(node);
    if(node.op==="if"&&node.type==="int"){decision=node.args[0];break;}
    for(let i=(node.args?.length??0)-1;i>=0;i--)stack.push(node.args[i]);
  }
  if(!decision)return;
  const identity=nativeExpressionObjectHash(decision);
  const bounds=[1,2].map(branch=>{
    const [specialized]=mapNativeExpressionGraph([predicate],(node,args)=>{
      if(node.op==="if"&&node.type==="int"&&nativeExpressionObjectHash(node.args[0])===identity)
        return args[branch];
      return args===undefined||args.every((a,i)=>a===node.args[i])?node:{...node,args};
    });
    return isolate(specialized.op==="ne"?{...specialized,op:"eq"}:specialized,resultName);
  });
  if(bounds.some(Boolean))return {decision,independent:!dependent.get(decision),bounds};
}
const opposite=Object.freeze({eq:"ne",ne:"eq",lt:"gte",gte:"lt",lte:"gt",gt:"lte"});
function complementary(a,b){
  return a.op==="not"&&sameExpression(a.args[0],b)||b.op==="not"&&sameExpression(a,b.args[0])||
    Object.hasOwn(opposite,a.op)&&opposite[a.op]===b.op&&
    a.args.every((arg,i)=>sameExpression(arg,b.args[i]));
}
// A partition of inputs with a uniquely determined result in each part
// is already executable. Construct the decision directly rather than
// enumerate boundary witnesses and retest the complete relation.
function functionalResult({baseline,rows,resultName,isolate}){
  const tasks=rows.filter(row=>!row.contract);
  if(tasks.length!==1)return;
  const {guard,predicates}=tasks[0],dependent=resultDependence(predicates,resultName);
  if(![...dependent].some(([node,value])=>value&&(node.op==="or"||node.op==="if")))return;
  const exact=value=>({value,piecewise:false}),piecewise=(condition,a,b)=>
    ({value:conditional(condition,a.value,b.value),piecewise:true});
  const facts=mapNativeExpressionGraph(predicates,(node,children)=>{
    if(!dependent.get(node)||node.type!=="bool")return;
    const args=node.args??[];
    if(resultVariable(node,resultName))return exact(yes);
    if(node.op==="not"&&resultVariable(args[0],resultName))
      return exact({op:"literal",type:"bool",value:false});
    if(node.op==="eq"){
      const value=exactValue(node,resultName,isolate,dependent);
      if(value)return exact(value);
      const split=splitResultComparison(node,resultName,isolate,dependent);
      if(split?.independent&&split.bounds.every(b=>b?.kind==="exact"))
        return piecewise(split.decision,...split.bounds.map(b=>exact(b.expression)));
    }
    if(node.op==="and")return children[0]??children[1];
    if(node.op==="if"&&!dependent.get(args[0])&&children[1]&&children[2])
      return piecewise(args[0],children[1],children[2]);
    if(node.op==="or"&&children.every(Boolean)&&args.every(a=>a.op==="and"&&!dependent.get(a.args[0]))&&
      complementary(args[0].args[0],args[1].args[0]))
      return piecewise(args[0].args[0],children[0],children[1]);
  });
  const solution=facts.find(f=>f?.piecewise);
  if(solution)return conditional(guard,solution.value,baseline);
}
// Substitute the requested result into the shared relation graph. Retain
// every result-independent vertex, including expensive input expressions.
function relationTester(rows,resultName){
  const roots=rows.flatMap(row=>row.predicates),dependent=resultDependence(roots,resultName);
  return value=>{
    const mapped=mapNativeExpressionGraph(roots,(node,args)=>
      resultVariable(node,resultName)?value:args===undefined?node:{...node,args},
      node=>!dependent.get(node));
    let offset=0;
    return reduce(rows.map(({guard,predicates})=>{
      const terms=mapped.slice(offset,offset+predicates.length);offset+=predicates.length;
      return conditional(guard,reduce(terms,both),yes);
    }),both);
  };
}
function orderedChoices(choices,fallback){
  if(!choices.length)return fallback;
  const choice=reduce(choices,(a,b)=>({
    condition:either(a.condition,b.condition),
    value:conditional(a.condition,a.value,b.value)
  }));
  return conditional(choice.condition,choice.value,fallback);
}
// A disjunction of exact (possibly guarded) equalities has a finite
// witness set. Its own equality is established by construction, so only
// remaining obligations need to be tested for each alternative.
function finiteResult({baseline,rows,resultName,isolate}){
  if(baseline.type==="bool")return;
  const tasks=rows.filter(row=>!row.contract);
  if(tasks.length!==1)return;
  const task=tasks[0],predicate=task.predicates.find(e=>e.op==="or");
  if(!predicate)return;
  const dependent=resultDependence([predicate],resultName),alternatives=[],seen=new Set(),stack=[predicate];
  while(stack.length){
    let node=stack.pop(),guard=yes;
    if(seen.has(node))continue;
    seen.add(node);
    if(node.op==="or"){stack.push(node.args[1],node.args[0]);continue;}
    while(node.op==="and"){
      const [left,right]=node.args;
      if(!dependent.get(left)){guard=both(guard,left);node=right;}
      else if(!dependent.get(right)){guard=both(guard,right);node=left;}
      else break;
    }
    const value=exactValue(node,resultName,isolate,dependent);
    if(!value)return;
    alternatives.push({guard,value});
  }
  if(!alternatives.length)return;
  const remaining=rows.map(row=>row===task?{...row,predicates:row.predicates.filter(e=>e!==predicate)}:row)
    .filter(row=>row.predicates.length);
  const admissible=relationTester(remaining,resultName),valid=relationTester(rows,resultName);
  const choices=alternatives.map(({guard,value})=>({condition:both(guard,admissible(value)),value}));
  return conditional(valid(baseline),baseline,conditional(task.guard,orderedChoices(choices,baseline),baseline));
}
// Normalize a translated integer coordinate: a shared input expression
// plus an exact constant. Independent non-additive terms are opaque,
// retaining their original semantics and identity.
function translatedIntegers(expressions){
  return mapNativeExpressionGraph(expressions,(node,children)=>{
    if(node.op==="literal"&&node.type==="int")return {offset:BigInt(node.value)};
    const [a,b]=children??[];
    if(node.op==="neg"&&!a.base)return {offset:-a.offset};
    if(node.op==="add"){
      if(!a.base)return {base:b.base,offset:a.offset+b.offset};
      if(!b.base)return {base:a.base,offset:a.offset+b.offset};
    }
    if(node.op==="sub"&&!b.base)return {base:a.base,offset:a.offset-b.offset};
    return {base:node,offset:0n};
  });
}
// In one translated coordinate, interval intersection and finite point
// subtraction are compile-time set operations. Project to the closest
// remaining integer, preserving every already admissible baseline.
// The balanced selector visits only the relevant surviving interval.
function translatedIntervalResult({baseline,rows,resultName,isolate}){
  if(baseline.type!=="int")return;
  const bounds=[];
  let guard,guardKey,exclusions=0,ranges=0;
  for(const row of rows){
    if(row.contract&&!isTrue(row.guard))return;
    const stack=row.predicates.slice().reverse(),seen=new Set();
    while(stack.length){
      const predicate=stack.pop();
      if(seen.has(predicate))continue;
      seen.add(predicate);
      if(isTrue(predicate))continue;
      if(predicate.op==="and"){stack.push(predicate.args[1],predicate.args[0]);continue;}
      const excluded=predicate.op==="ne",
        bound=isolate(excluded?{...predicate,op:"eq"}:predicate,resultName);
      if(!bound||excluded&&bound.kind!=="exact")return;
      if(!row.contract){
        const key=nativeExpressionObjectHash(row.guard);
        if(guardKey!==undefined&&key!==guardKey)return;
        guard=row.guard;guardKey=key;
      }
      bounds.push({kind:excluded?"excluded":bound.kind,expression:bound.expression});
      if(excluded)exclusions++;else ranges++;
    }
  }
  // The existing exact, convex, and unbounded exclusion constructors
  // remain the canonical representations for their simpler fragments.
  if(!guard||exclusions<2||!ranges)return;
  const parts=translatedIntegers([...bounds.map(b=>b.expression),baseline]),prior=parts.pop(),base=parts[0].base,
    identity=base&&nativeExpressionObjectHash(base),sameBase=p=>(p.base&&nativeExpressionObjectHash(p.base))===identity;
  if(parts.some(p=>!sameBase(p)))return;
  let lower,upper;
  const holes=new Set();
  for(const [i,bound] of bounds.entries()){
    const value=parts[i].offset;
    if(bound.kind==="excluded"){holes.add(value);continue;}
    if(bound.kind!=="upper")lower=lower===undefined||value>lower?value:lower;
    if(bound.kind!=="lower")upper=upper===undefined||value<upper?value:upper;
  }
  if(lower!==undefined&&upper!==undefined&&lower>upper)return;
  const intervals=[],ordered=[...holes].filter(v=>(lower===undefined||v>=lower)&&(upper===undefined||v<=upper))
    .sort((a,b)=>a<b?-1:a>b?1:0);
  let start=lower;
  for(const value of ordered){
    if(start===undefined||start<value)intervals.push({lo:start,hi:value-1n});
    start=value+1n;
  }
  if(upper===undefined||start===undefined||start<=upper)intervals.push({lo:start,hi:upper});
  if(!intervals.length)return;
  const int=value=>({op:"literal",type:"int",value:String(value)}),
    offset=base?{op:"sub",type:"int",args:[baseline,base]}:baseline,
    absolute=value=>!base?int(value):value===0n?base:{op:"add",type:"int",args:[base,int(value)]},
    compare=(op,value)=>({op,type:"bool",args:[offset,int(value)]});
  // A baseline expressed in the same coordinate can be projected entirely
  // during construction, without emitting a runtime selector.
  if(sameBase(prior)){
    let best,distance;
    for(const {lo,hi} of intervals){
      const value=lo!==undefined&&prior.offset<lo?lo:hi!==undefined&&prior.offset>hi?hi:prior.offset,
        delta=value<prior.offset?prior.offset-value:value-prior.offset;
      if(distance===undefined||delta<distance){best=value;distance=delta;}
      if(delta===0n)return baseline;
    }
    return conditional(guard,absolute(best),baseline);
  }
  function select(lo,hi){
    if(hi-lo===1){
      const range=intervals[lo];
      let value=baseline;
      if(range.hi!==undefined)value=conditional(compare("gt",range.hi),absolute(range.hi),value);
      if(range.lo!==undefined)value=conditional(compare("lt",range.lo),absolute(range.lo),value);
      return value;
    }
    const mid=lo+Math.floor((hi-lo)/2),
      // Arithmetic right shift is exact floor division for negative sums.
      split=(intervals[mid-1].hi+intervals[mid].lo)>>1n;
    return conditional(compare("lte",split),select(lo,mid),select(mid,hi));
  }
  return conditional(guard,select(0,intervals.length),baseline);
}
// A finite set of excluded integers does not need an adjacent witness
// test for every endpoint. When the baseline is excluded, an integer
// strictly below every forbidden value is a constructive witness.
function exclusionResult({baseline,rows,resultName,isolate}){
  if(baseline.type!=="int")return;
  const forbidden=new Map();
  let taskGuard,taskKey;
  for(const row of rows){
    const stack=row.predicates.slice(),seen=new Set();
    while(stack.length){
      const predicate=stack.pop();
      if(seen.has(predicate))continue;
      seen.add(predicate);
      if(isTrue(predicate))continue;
      if(predicate.op==="and"){stack.push(predicate.args[1],predicate.args[0]);continue;}
      if(predicate.op!=="ne"||predicate.args.length!==2)return;
      const bound=isolate({...predicate,op:"eq"},resultName);
      if(bound?.kind!=="exact")return;
      if(row.contract){
        if(!isTrue(row.guard))return;
      }else{
        const key=nativeExpressionObjectHash(row.guard);
        if(taskKey!==undefined&&key!==taskKey)return;
        taskKey=key;taskGuard=row.guard;
      }
      forbidden.set(nativeExpressionObjectHash(bound.expression),bound.expression);
    }
  }
  // Retain the existing single-point witness identity. For multiple
  // points the same balanced extremum is shared by the entire relation.
  if(!taskGuard||forbidden.size<2)return;
  const least=reduce([...forbidden.values()],(left,right)=>
    conditional({op:"lt",type:"bool",args:[left,right]},left,right));
  const outside={op:"sub",type:"int",args:[least,one]};
  const valid=relationTester(rows,resultName);
  return conditional(taskGuard,conditional(valid(baseline),baseline,outside),baseline);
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
  const nonConvex=e=>e.op==="if"||e.type==="bool"&&(["or","not","ne"].includes(e.op)||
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
    let dependent;
    function addBound(bound,domain){
      addEndpoint(bound.expression,domain);
      // Strict bounds have already been shifted by the isolator.
      // Include complementary regions on the other side.
      if(bound.kind!=="upper")addEndpoint({op:"sub",type:"int",args:[bound.expression,one]},domain);
      if(bound.kind!=="lower")addEndpoint({op:"add",type:"int",args:[bound.expression,one]},domain);
    }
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
          addBound(bound,guard);
          continue;
        }
        if(integerComparison(e)){
          dependent??=resultDependence(predicates,resultName);
          const split=splitResultComparison(e,resultName,isolate,dependent);
          if(split){
            if(taskGoal){mentionsResult=true;complex=true;}
            for(const [i,bound] of split.bounds.entries())if(bound)
              addBound(bound,split.independent?both(guard,i===0?split.decision:negate(split.decision)):guard);
          }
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
  const valid=relationTester(rows,resultName);
  if(type==="bool")return conditional(valid(baseline),baseline,negate(baseline));
  if(!endpoints.size)return;
  const choices=[...endpoints.values()].map(({expression,guard})=>
    ({condition:both(guard,valid(expression)),value:expression}));
  // When only the contract is disjunctive, retain the ordinary interval
  // projection whenever it is admissible. Search boundaries only when
  // the new interval and the old contract require a different witness.
  if(!taskComplex){
    const preferred=intervalResult(options);
    if(preferred)choices.unshift({condition:valid(preferred),value:preferred});
  }
  const preserved=valid(baseline);
  let body=baseline;
  for(let i=choices.length-1;i>=0;i--)body=conditional(choices[i].condition,choices[i].value,body);
  body=conditional(preserved,baseline,body);
  const [depth]=mapNativeExpressionGraph([body],(_node,children)=>
    children?.length?1+Math.max(...children):0);
  // Preserve existing compact straight-line choices when they fit.
  // Otherwise use an ordered decision tree, not a deeper source limit.
  return depth<=128?body:conditional(preserved,baseline,orderedChoices(choices,baseline));
}
// A product contract uses the same input-guarded clauses as task repair.
// Expose independent Boolean decisions without enumerating result values.
// Any residual relation stays intact for the existing proof obligations.
function intCmpInterval(pred){
  if(!pred)return null;
  let op=pred.op,args=pred.args;
  if(op==="not"&&args?.length===1&&args[0]&&Object.hasOwn(opposite,args[0].op)){
    op=opposite[args[0].op];
    args=args[0].args;
  }
  if(!Object.hasOwn(opposite,op)||args?.length!==2||args[0].type!=="int"||args[1].type!=="int")return null;
  const [a,b]=args;
  const intLit=e=>e?.op==="literal"&&e.type==="int"&&e.value.length<=128?BigInt(e.value):null;
  const aLit=intLit(a),bLit=intLit(b);
  let key,c;
  if(bLit!==null&&aLit===null){key=nativeExpressionObjectHash(a);c=bLit;}
  else if(aLit!==null&&bLit===null){
    key=nativeExpressionObjectHash(b);c=aLit;
    op={lt:"gt",lte:"gte",gt:"lt",gte:"lte",eq:"eq",ne:"ne"}[op];
  }else{
    const ha=nativeExpressionObjectHash(a),hb=nativeExpressionObjectHash(b);
    if(ha<=hb){key=ha+"-"+hb;c=0n;}
    else{key=hb+"-"+ha;c=0n;op={lt:"gt",lte:"gte",gt:"lt",gte:"lte",eq:"eq",ne:"ne"}[op];}
  }
  if(op==="eq")return {key,lo:c,hi:c};
  if(op==="gt")return {key,lo:c+1n,hi:null};
  if(op==="gte")return {key,lo:c,hi:null};
  if(op==="lt")return {key,lo:null,hi:c-1n};
  if(op==="lte")return {key,lo:null,hi:c};
  if(op==="ne")return {key,ne:c};
  return null;
}
function mutuallyExclusiveGuards(a,b,depth=0,assumptions=null){
  if(depth>4)return false;
  if(complementary(a,b))return true;
  if(a.op==="or")return mutuallyExclusiveGuards(a.args[0],b,depth+1,assumptions)&&mutuallyExclusiveGuards(a.args[1],b,depth+1,assumptions);
  if(b.op==="or")return mutuallyExclusiveGuards(a,b.args[0],depth+1,assumptions)&&mutuallyExclusiveGuards(a,b.args[1],depth+1,assumptions);
  const flat=expr=>{
    const out=[],stack=[expr],seen=new Set();
    while(stack.length){
      const e=stack.pop();
      if(seen.has(e))continue;
      seen.add(e);
      if(e.op==="and")stack.push(e.args[1],e.args[0]);
      else out.push(e);
    }
    return out;
  };
  const ca=flat(a),cb=flat(b);
  for(const p of ca){
    if(p.op==="or"&&mutuallyExclusiveGuards(p,b,depth+1,assumptions))return true;
    const ip=intCmpInterval(p);
    for(const q of cb){
      if(q.op==="or"&&mutuallyExclusiveGuards(p,q,depth+1,assumptions))return true;
      if(complementary(p,q))return true;
      if(ip){
        const iq=intCmpInterval(q);
        if(iq&&ip.key===iq.key){
          if(ip.ne!==undefined&&iq.lo!==undefined&&iq.hi!==undefined&&iq.lo===ip.ne&&iq.hi===ip.ne)return true;
          if(iq.ne!==undefined&&ip.lo!==undefined&&ip.hi!==undefined&&ip.lo===iq.ne&&ip.hi===iq.ne)return true;
          if(ip.ne===undefined&&iq.ne===undefined){
            if((ip.hi!==null&&iq.lo!==null&&ip.hi<iq.lo)||(iq.hi!==null&&ip.lo!==null&&iq.hi<ip.lo))return true;
          }
        }
      }
    }
  }
  return areGuardsMutuallyExclusive(a,b,assumptions);
}
function productClauses(rows,resultName,assumptions=null){
  const out=[];
  const intersect=(a,b)=>isFalse(a)||isFalse(b)||complementary(a,b)?no:sameExpression(a,b)?a:both(a,b);
  for(const row of rows){
    const dependent=resultDependence(row.predicates,resultName),
      pending=row.predicates.slice().reverse().map(predicate=>({predicate,guard:row.guard})),seen=new Set(),
      start=out.length,budget=32*(dependent.size+1);
    let work=0;
    while(pending.length){
      if(++work>budget){
        // Shared conditional graphs may have exponentially many paths.
        // Retain the ordinary conjunction form if splitting is costly.
        out.length=start;
        const stack=row.predicates.slice().reverse(),visited=new Set();
        while(stack.length){
          const predicate=stack.pop();
          if(visited.has(predicate))continue;
          visited.add(predicate);
          if(predicate.op==="and")stack.push(predicate.args[1],predicate.args[0]);
          else out.push({predicate,guard:row.guard,contract:row.contract});
        }
        break;
      }
      const {predicate,guard}=pending.pop();
      if(isFalse(guard))continue;
      const key=nativeExpressionObjectHash(predicate)+":"+nativeExpressionObjectHash(guard);
      if(seen.has(key))continue;
      seen.add(key);
      const [a,b,c]=predicate.args??[];
      if(predicate.op==="and"){
        pending.push({predicate:b,guard},{predicate:a,guard});continue;
      }
      if(predicate.op==="if"&&predicate.type==="bool"&&!dependent.get(a)){
        if(sameExpression(b,c))pending.push({predicate:b,guard});
        else pending.push({predicate:c,guard:intersect(guard,inverse(a))},{predicate:b,guard:intersect(guard,a)});
        continue;
      }
      // Lift input-only conditional expressions containing result-dependent arms out of
      // comparison predicates (e.g. result.x == if(flag, result.y + 1, result.y - 1) or
      // if(flag, result.x, result.y) >= k) so downstream linear/affine solvers see pure rows.
      if(["eq","ne","lt","lte","gt","gte"].includes(predicate.op)&&predicate.args?.length===2){
        let liftedIf=null;
        mapNativeExpressionGraph([predicate],n=>{
          if(!liftedIf&&n.op==="if"&&n.args?.length===3&&!dependent.get(n.args[0])&&
            (dependent.get(n.args[1])||dependent.get(n.args[2]))){
            liftedIf=n;
          }
        });
        if(liftedIf){
          const substIf=(root,replacement)=>mapNativeExpressionGraph([root],(n,args)=>{
            if(n===liftedIf)return replacement;
            return args===undefined||args.every((v,i)=>v===n.args[i])?n:{...n,args};
          })[0];
          const [cond,tArm,fArm]=liftedIf.args;
          const tPred=substIf(predicate,tArm),fPred=substIf(predicate,fArm);
          // Recompute dependence lazily for newly constructed nodes so nested lifts work cleanly.
          for(const [node,val] of resultDependence([tPred,fPred],resultName))dependent.set(node,val);
          if(sameExpression(tPred,fPred))pending.push({predicate:tPred,guard});
          else pending.push({predicate:fPred,guard:intersect(guard,inverse(cond))},{predicate:tPred,guard:intersect(guard,cond)});
          continue;
        }
      }
      if(predicate.op==="or"){
        if(!dependent.get(a)&&dependent.get(b)){
          pending.push({predicate:b,guard:intersect(guard,inverse(a))});continue;
        }
        if(!dependent.get(b)&&dependent.get(a)){
          pending.push({predicate:a,guard:intersect(guard,inverse(b))});continue;
        }
        // Flatten N-way piecewise disjunctions (g1 && P1) || (g2 && P2) || ... || (gk && Pk)
        // when the input-only guards g1..gk are pairwise mutually exclusive.
        const disjuncts=[],orStack=[predicate];
        while(orStack.length&&disjuncts.length<=12){
          const cur=orStack.pop();
          if(cur.op==="or")orStack.push(cur.args[1],cur.args[0]);
          else disjuncts.push(cur);
        }
        if(disjuncts.length>=2&&disjuncts.length<=12&&disjuncts.every(d=>d.op==="and")){
          function split(branch){
            const conditions=[],terms=[],stack=[branch],visited=new Set();
            while(stack.length){
              const e=stack.pop();
              if(visited.has(e))continue;
              visited.add(e);
              if(e.op==="and"){stack.push(e.args[1],e.args[0]);continue;}
              (dependent.get(e)?terms:conditions).push(e);
            }
            if(conditions.length&&terms.length)
              return {guard:reduce(conditions,both),terms};
          }
          const parts=disjuncts.map(split);
          if(parts.every(Boolean)){
            let pairwiseExclusive=true;
            for(let i=0;i<parts.length&&pairwiseExclusive;i++){
              for(let j=i+1;j<parts.length;j++){
                if(!mutuallyExclusiveGuards(parts[i].guard,parts[j].guard,0,assumptions)){pairwiseExclusive=false;break;}
              }
            }
            if(pairwiseExclusive){
              for(let k=parts.length-1;k>=0;k--){
                const choice=parts[k];
                for(let i=choice.terms.length-1;i>=0;i--)
                  pending.push({predicate:choice.terms[i],guard:intersect(guard,choice.guard)});
              }
              continue;
            }
            // Priority disjointification for overlapping N-way piecewise disjunctions:
            // (g1 && P1) || (g2 && P2) || ... -> strengthen each gk with !g_j for any prior
            // overlapping g_j (j < k). Resulting guards are pairwise disjoint by construction
            // and their union equals g1 || ... || gk, so any witness satisfies the disjunction.
            for(let k=parts.length-1;k>=0;k--){
              const choice=parts[k];
              let effGuard=choice.guard;
              for(let j=0;j<k;j++){
                if(!mutuallyExclusiveGuards(parts[j].guard,choice.guard,0,assumptions)){
                  effGuard=intersect(effGuard,inverse(parts[j].guard));
                }
              }
              if(isFalse(effGuard))continue;
              for(let i=choice.terms.length-1;i>=0;i--)
                pending.push({predicate:choice.terms[i],guard:intersect(guard,effGuard)});
            }
            continue;
          }
        }
      }
      out.push({predicate,guard,contract:row.contract});
    }
  }
  return out;
}
// Construct a fixed-shape integer product from its component relations.
// The existing integer isolator is a unit-pivot elimination kernel. Work
// on a sparse incidence graph and keep solved definitions as shared terms;
// do not enumerate possible vectors or construct a second numeric theory.
function fixedVectorResult({baseline,rows,resultName,isolate,force,syntheticBaseline=false,assumptions=null}){
  if(baseline.type!=="ints")return;
  const zero={op:"literal",type:"int",value:"0"},
    integer=n=>({op:"literal",type:"int",value:String(n)}),
    literal=n=>n?.op==="literal"&&n.type==="int"?BigInt(n.value):undefined,
    result=n=>n?.op==="var"&&n.name===resultName,
    projection=(n,op)=>n?.op===op&&result(n.args[0]);
  const clauses=productClauses(rows,resultName,assumptions),observed=new Set();
  let shape,taskShape=false;
  for(const {predicate:e,guard,contract} of clauses){
    if(isTrue(guard)&&e.op==="eq"){
      const [a,b]=e.args;
      const n=projection(a,"ints_len")?literal(b):projection(b,"ints_len")?literal(a):undefined;
      if(n!==undefined){
        if(n<0n||shape!==undefined&&shape!==n)return;
        shape=n;if(!contract)taskShape=true;
      }
    }
  }
  const baseWidth=baseline.op==="ints"?baseline.args.length:undefined;
  // Piecewise dynamic-shape vector construction: when no unconditional constant
  // length exists, handle pairwise mutually exclusive guarded length specs
  // (e.g. (n<=0 && ints_len(result)==0) || (n>0 && ints_len(result)==2 && ...)).
  if(shape===undefined){
    const byGuard=new Map();
    let conflict=false;
    for(const {predicate:e,guard,contract} of clauses){
      if(isTrue(guard)||isFalse(guard)||e.op!=="eq")continue;
      const [a,b]=e.args;
      const n=projection(a,"ints_len")?literal(b):projection(b,"ints_len")?literal(a):undefined;
      if(n===undefined)continue;
      if(n<0n||n>16n){conflict=true;break;}
      const gk=nativeExpressionObjectHash(guard);
      const prev=byGuard.get(gk);
      if(prev){
        if(prev.shape!==n){conflict=true;break;}
        if(!contract)prev.taskShape=true;
      }else byGuard.set(gk,{guard,shape:n,taskShape:!contract});
    }
    const branches=[...byGuard.values()];
    if(!conflict&&branches.length>=2&&branches.length<=8&&branches.some(b=>b.taskShape)){
      let pairwiseExclusive=true;
      for(let i=0;i<branches.length&&pairwiseExclusive;i++){
        for(let j=i+1;j<branches.length;j++){
          if(!mutuallyExclusiveGuards(branches[i].guard,branches[j].guard,0,assumptions)){
            pairwiseExclusive=false;break;
          }
        }
      }
      if(pairwiseExclusive){
        const bodies=[];
        let allSolved=true;
        for(const br of branches){
          const bShape=br.shape,bWidth=Number(bShape);
          if(bWidth===0){
            bodies.push({op:"ints",type:"ints",args:[]});
            continue;
          }
          const brAssumptions=assumptions?[...assumptions,br.guard]:[br.guard];
          const brClauses=[];
          for(const c of clauses){
            if(isTrue(c.guard)){brClauses.push(c);continue;}
            if(sameExpression(c.guard,br.guard)){brClauses.push({...c,guard:yes});continue;}
            if(!mutuallyExclusiveGuards(c.guard,br.guard,0,assumptions))brClauses.push(c);
          }
          const brObserved=new Set();
          mapNativeExpressionGraph(brClauses.map(c=>c.predicate),n=>{
            if(projection(n,"ints_get")){
              const i=literal(n.args[1]);
              if(i!==undefined&&i>=0n&&i<bShape)brObserved.add(i);
            }
          });
          if(bShape>BigInt((baseWidth??0)+brObserved.size)){allSolved=false;break;}
          const brFields=Array.from({length:bWidth},(_,i)=>({op:"var",type:"int",name:"$field_"+i}));
          const brProject=root=>mapNativeExpressionGraph([root],(n,args)=>{
            if(result(n))return null;
            if(projection(n,"ints_len"))return integer(bShape);
            if(projection(n,"ints_get")){
              const i=literal(n.args[1]);
              if(i===undefined)return null;
              return i>=0n&&i<bShape?brFields[Number(i)]:args[2];
            }
            return args?.includes(null)?null:args===undefined?n:{...n,args};
          })[0];
          const brBase=i=>baseWidth!==undefined?(baseline.args[i]??zero):
            {op:"ints_get",type:"int",args:[baseline,integer(i),zero]};
          const solved=solveProductCoordinates({
            fields:brFields,clauses:brClauses,project:brProject,base:brBase,isolate,
            forceShape:br.taskShape&&bShape!==BigInt(baseWidth??-1),
            syntheticBaseline,assumptions:brAssumptions,
            compose:vals=>({op:"ints",type:"ints",args:brFields.map(f=>vals.get(f.name))})
          });
          if(!solved){allSolved=false;break;}
          bodies.push(solved);
        }
        if(allSolved&&bodies.length===branches.length){
          if(syntheticBaseline){
            let acc=bodies[bodies.length-1];
            for(let i=bodies.length-2;i>=0;i--)acc=conditional(branches[i].guard,bodies[i],acc);
            return acc;
          }
          let acc=baseline;
          for(let i=bodies.length-1;i>=0;i--)acc=conditional(branches[i].guard,bodies[i],acc);
          return acc;
        }
      }
    }
    // An explicit constant shape or an existing literal product determines
    // the finite set of coordinates. Do not invent a length for an opaque
    // collection or allocate an enormous vector from a lone length literal.
    if(force||baseWidth===undefined)return;
    shape=BigInt(baseWidth);
  }
  mapNativeExpressionGraph(clauses.map(c=>c.predicate),n=>{
    if(projection(n,"ints_get")){
      const i=literal(n.args[1]);
      if(i!==undefined&&i>=0n&&i<shape)observed.add(i);
    }
  });
  // Dense materialization must be supported by actual component terms or
  // the baseline product. Sparse/opaque shapes retain the ordinary search.
  if(shape>BigInt((baseWidth??0)+observed.size))return;
  const width=Number(shape),fields=Array.from({length:width},(_,i)=>
    ({op:"var",type:"int",name:"$field_"+i}));
  // Rewrite only projections at statically known coordinates. Raw result
  // uses and dynamic indices remain obligations for the final verifier.
  function project(root){
    return mapNativeExpressionGraph([root],(n,args)=>{
      if(result(n))return null;
      if(projection(n,"ints_len"))return integer(shape);
      if(projection(n,"ints_get")){
        const i=literal(n.args[1]);
        if(i===undefined)return null;
        return i>=0n&&i<shape?fields[Number(i)]:args[2];
      }
      return args?.includes(null)?null:args===undefined?n:{...n,args};
    })[0];
  }
  const base=i=>baseWidth!==undefined?(baseline.args[i]??zero):
    {op:"ints_get",type:"int",args:[baseline,integer(i),zero]};
  return solveProductCoordinates({fields,clauses,project,base,isolate,forceShape:taskShape&&shape!==BigInt(baseWidth??-1),
    syntheticBaseline,assumptions,
    compose:solved=>({op:"ints",type:"ints",args:fields.map(f=>solved.get(f.name))})});
}

// The same sparse unit-pivot elimination handles a fixed integer vector
// and a named heterogeneous product. Coordinates keep their actual types.
// Guarded equations are simultaneous relations, not independent field
// assignments. Partition only within a connected coordinate component;
// unrelated conditions must never create a Cartesian product of cases.
// The leaf uses the ordinary sparse elimination kernel.
function guardedProductCoordinates({fields,clauses,project,base,isolate,forceShape,syntheticBaseline=false,assumptions=null,compose}){
  if(!clauses.some(c=>!c.contract&&!isTrue(c.guard)))return;
  const indices=new Map(fields.map((f,i)=>[f.name,i])),parent=fields.map((_,i)=>i),entries=[];
  function root(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  const projected=clauses.map(c=>({...c,predicate:project(c.predicate)})).filter(c=>c.predicate);
  // Each equation joins exactly the coordinates it actually mentions.
  // Walk each shared predicate once, preserving its typed input operands.
  for(const clause of projected){
    const names=new Set();
    mapNativeExpressionGraph([clause.predicate],n=>{
      if(n.op==="var"&&indices.has(n.name))names.add(indices.get(n.name));
    });
    const coordinates=[...names];
    if(!coordinates.length)continue;
    for(let i=1;i<coordinates.length;i++)parent[root(coordinates[i])]=root(coordinates[0]);
    entries.push({...clause,coordinates});
  }
  const components=new Map();
  for(const [i,field] of fields.entries()){
    const key=root(i);
    let component=components.get(key);
    if(!component){component={fields:[],entries:[]};components.set(key,component);}
    component.fields.push(field);
  }
  for(const entry of entries)components.get(root(entry.coordinates[0])).entries.push(entry);
  if(![...components.values()].some(c=>
    c.entries.some(e=>!e.contract&&!isTrue(e.guard))))return;
  const bases=new Map(fields.map((f,i)=>[f.name,base(i)])),solved=new Map(bases);
  // The ordinary constructive path remains available if a component
  // has too many distinct overlapping conditions for this bounded
  // symbolic construction. No constraint or proof is discarded.
  const exhausted=Symbol("guarded product construction effort"),
    budget=32*(fields.length+entries.length+1);
  let work=0;
  const tick=n=>{if((work+=n)>budget)throw exhausted;};
  const replace=(expression,values)=>mapNativeExpressionGraph([expression],(n,args)=>{
    if(n.op==="var"&&values.has(n.name))return values.get(n.name);
    return args===undefined||args.every((v,i)=>v===n.args[i])?n:{...n,args};
  })[0];
  try{
    for(const component of components.values()){
      const localFields=component.fields,local=component.entries;
      if(!local.some(e=>!e.contract))continue;
      const initial=new Map(localFields.map(f=>[f.name,bases.get(f.name)]));
      const solve=(active,unconditional)=> {
        tick(active.length+localFields.length);
        return solveProductCoordinates({fields:localFields,clauses:unconditional?
          active.map(e=>({...e,guard:yes})):active,project:e=>e,
          base:i=>initial.get(localFields[i].name),isolate,forceShape,syntheticBaseline,
          compose:values=>values,partition:false})??initial;
      };
      let values;
      if(local.every(e=>isTrue(e.guard)))values=solve(local,false);
      else{
        const active=[],decisions=[],byGuard=new Map();
        for(const entry of local){
          const guard=entry.guard;
          if(isTrue(guard)){active.push(entry);continue;}
          if(guard.op==="literal"&&guard.value===false)continue;
          const key=nativeExpressionObjectHash(guard);
          let choice=byGuard.get(key);
          if(!choice){
            let decision=decisions.find(d=>complementary(d.guard,guard));
            if(decision)choice=decision.no;
            else{
              decision={guard,yes:[],no:[]};decisions.push(decision);
              choice=decision.yes;
            }
            byGuard.set(key,choice);
          }
          choice.push(entry);
        }
        const taken=[];
        function select(i){
          tick(1);
          if(i===decisions.length)return active.some(e=>!e.contract)?solve(active,true):initial;
          const {guard,yes:positive,no:negative}=decisions[i],start=active.length;
          if(taken.some(g=>mutuallyExclusiveGuards(g,guard,0,assumptions))){
            active.push(...negative);const b=select(i+1);active.length=start;
            return b;
          }
          taken.push(guard);active.push(...positive);const a=select(i+1);active.length=start;taken.pop();
          active.push(...negative);const b=select(i+1);active.length=start;
          return new Map(localFields.map(({name})=>{
            const left=a.get(name),right=b.get(name);
            return [name,sameExpression(left,right)?left:conditional(guard,left,right)];
          }));
        }
        values=select(0);
      }
      for(const [name,value] of values)solved.set(name,value);
    }
    return compose(solved,replace);
  }catch(error){if(error!==exhausted)throw error;}
}
function solveProductCoordinates({fields,clauses,project,base,isolate,forceShape=false,syntheticBaseline=false,assumptions=null,compose,partition=true}){
  if(partition){
    const guarded=guardedProductCoordinates({fields,clauses,project,base,isolate,forceShape,syntheticBaseline,assumptions,compose});
    if(guarded)return guarded;
  }
  let taskField=false;
  const fieldSet=new Set(fields.map(f=>f.name));
  const definitions=new Map(),incidence=new Map(),entries=[],queue=[],queued=new Set(),pivotNames=new Set();
  const integerFields=new Set(fields.filter(f=>f.type==="int").map(f=>f.name));
  function dependencies(root){
    const names=new Set();
    mapNativeExpressionGraph([root],n=>{if(n.op==="var"&&fieldSet.has(n.name))names.add(n.name);});
    return names;
  }
  const replace=(root,values)=>mapNativeExpressionGraph([root],(n,args)=>{
    if(n.op==="var"&&values.has(n.name))return values.get(n.name);
    return args===undefined||args.every((v,i)=>v===n.args[i])?n:{...n,args};
  })[0];
  function enqueue(entry){
    if(entry.deps.size&&entry.predicate.op==="eq"&&isTrue(entry.guard)&&!queued.has(entry)){
      queued.add(entry);queue.push(entry);
    }
  }
  function attach(entry){
    entry.deps=dependencies(entry.predicate);
    for(const name of entry.deps){
      let adjacent=incidence.get(name);if(!adjacent)incidence.set(name,adjacent=new Set());
      adjacent.add(entry);
      if(integerFields.has(name)&&entry.predicate.op==="eq"&&isTrue(entry.guard))pivotNames.add(name);
    }
  }
  for(const clause of clauses){
    const predicate=project(clause.predicate);
    if(!predicate)continue;
    const entry={...clause,predicate};attach(entry);entries.push(entry);
    if(!entry.contract&&entry.deps.size)taskField=true;
  }
  if(!forceShape&&!taskField)return;
  // Prefer already isolated equations. Substitution can expose further
  // exact equations, including systems with unit pivots but no initially
  // isolated component. Only incident relations are rebuilt.
  for(const entry of entries.slice().sort((a,b)=>a.deps.size-b.deps.size))enqueue(entry);
  let cursor=0,constructed=false;
  function define(name,value){
    definitions.set(name,value);
    const affected=[...(incidence.get(name)??[])],replacement=new Map([[name,value]]);
    for(const entry of affected){
      for(const dependency of entry.deps)incidence.get(dependency).delete(entry);
      entry.predicate=replace(entry.predicate,replacement);
      attach(entry);enqueue(entry);
    }
  }
  // The scalar isolator also exposes an exact constant coefficient
  // and its residual expression. If no unit pivot exists, synthesize
  // one by integer row combinations, without introducing division.
  // Only incident equalities participate; guarded/inequality relations
  // remain obligations of the original system.
  const literal=value=>({op:"literal",type:"int",value:String(value)}),
    scale=(value,k)=>k===1n?value:k===-1n?{op:"neg",type:"int",args:[value]}:
      k===0n?literal(0):{op:"mul",type:"int",args:[literal(k),value]},
    sum=(a,b)=>({op:"add",type:"int",args:[a,b]});
  function primitivePivot(name){
    let divisor,rhs;
    for(const entry of incidence.get(name)??[]){
      if(entry.predicate.op!=="eq"||!isTrue(entry.guard))continue;
      const form=isolate(entry.predicate,name,{affine:true});
      if(!form?.coefficient||dependencies(form.expression).has(name))continue;
      let {coefficient,expression}=form;
      if(coefficient<0n){coefficient=-coefficient;expression=scale(expression,-1n);}
      if(divisor===undefined){divisor=coefficient;rhs=expression;}
      else if(coefficient%divisor!==0n){
        // Extended Euclid: u*divisor + v*coefficient = gcd.
        // Each derived row is an exact consequence of both premises.
        let a=divisor,b=coefficient,u=1n,v=0n,c=0n,d=1n;
        while(b){const q=a/b;[a,b]=[b,a-q*b];[u,c]=[c,u-q*c];[v,d]=[d,v-q*d];}
        rhs=u===0n?scale(expression,v):v===0n?scale(rhs,u):sum(scale(rhs,u),scale(expression,v));
        divisor=a;
      }
      if(divisor===1n)return rhs;
    }
    // A nonunit gcd can still give an exact integer expression if the
    // combined right-hand polynomial is divisible by that coefficient.
    // Reuse the ordinary scaled isolator instead of adding a quotient
    // operator or assuming divisibility from the surrounding domain.
    if(divisor!==undefined){
      const lhs=scale({op:"var",type:"int",name},divisor),
        bound=isolate({op:"eq",type:"bool",args:[lhs,rhs]},name);
      if(bound?.kind==="exact"&&!dependencies(bound.expression).has(name))return bound.expression;
    }
  }
  function eliminate(){
    for(;;){
      while(cursor<queue.length){
        const entry=queue[cursor++];queued.delete(entry);
        const orderedDeps=[...entry.deps].sort((a,b)=>(incidence.get(a)?.size??0)-(incidence.get(b)?.size??0));
        for(const name of orderedDeps){
          const value=exactValue(entry.predicate,name,isolate,resultDependence([entry.predicate],name));
          if(!value||dependencies(value).has(name))continue;
          define(name,value);constructed=true;break;
        }
      }
      if(!pivotNames.size)break;
      let name=null,bestDeg=Infinity;
      for(const cand of pivotNames){
        const deg=incidence.get(cand)?.size??0;
        if(deg<bestDeg){bestDeg=deg;name=cand;}
      }
      pivotNames.delete(name);
      if(definitions.has(name))continue;
      const value=primitivePivot(name);
      if(value){define(name,value);constructed=true;}
    }
  }
  eliminate();
  // Joint inequalities must be solved before selecting free coordinates.
  // Choosing each baseline independently can destroy a feasible product.
  const unresolved=fields.map((field,index)=>({field,index})).filter(({field})=>!definitions.has(field.name));
  if(unresolved.length>1&&entries.some(e=>e.deps.size>1)){
    if(entries.some(e=>e.deps.size>1&&e.predicate.op!=="eq")){
      const differences=nativeDifferenceProduct({fields:unresolved.map(e=>e.field),entries,
        base:i=>base(unresolved[i].index),isolate,preserveBaseline:!syntheticBaseline});
      if(differences){
        for(const [name,value] of differences){define(name,value);constructed=true;}
        eliminate();
      }
    }
    const remaining=fields.map((field,index)=>({field,index})).filter(({field})=>!definitions.has(field.name));
    if(remaining.length>1&&entries.some(e=>e.deps.size>1)){
      const linear=nativeLinearProduct({fields:remaining.map(e=>e.field),entries,
        base:i=>base(remaining[i].index),isolate,preserveBaseline:!syntheticBaseline});
      if(linear){
        for(const [name,value] of linear){define(name,value);constructed=true;}
        eliminate();
      }
    }
    const stillRemaining=fields.map((field,index)=>({field,index})).filter(({field})=>!definitions.has(field.name));
    if(stillRemaining.length>1&&entries.some(e=>e.deps.size>1)){
      const affine=nativeAffineProduct({fields:stillRemaining.map(e=>e.field),entries,
        base:i=>base(stillRemaining[i].index),isolate,preserveBaseline:!syntheticBaseline});
      if(affine){
        for(const [name,value] of affine){define(name,value);constructed=true;}
        eliminate();
      }
    }
  }
  for(const [i,field] of fields.entries()){
    if(definitions.has(field.name))continue;
    const local=[...(incidence.get(field.name)??[])].filter(e=>e.deps.size===1);
    const scalarRows=local.map(e=>({guard:e.guard,predicates:[e.predicate],contract:e.contract}));
    let candidate=scalarRows.some(r=>!r.contract)?nativeConstructiveResults({
      baseline:base(i),rows:scalarRows,resultName:field.name,isolate,force:true,syntheticBaseline
    }).next().value:undefined;
    if(!candidate){
      let value=base(i),changed=false;
      for(const row of scalarRows){
        if(row.contract)continue;
        const exact=exactValue(row.predicates[0],field.name,isolate,resultDependence(row.predicates,field.name));
        if(exact){value=conditional(row.guard,exact,value);changed=true;}
      }
      if(changed)candidate=value;
    }
    if(candidate&&!dependencies(candidate).size){
      define(field.name,candidate);constructed=true;
    }else define(field.name,base(i));
    eliminate();
  }
  if(!constructed&&!forceShape)return;
  // Reverse elimination resolves free coordinates first. Earlier symbolic
  // definitions reference only later coordinates and retain shared nodes.
  const solved=new Map();
  for(const [name,value] of [...definitions].reverse())
    solved.set(name,replace(value,solved));
  return compose(solved,replace);
}
const label=value=>({op:"literal",type:"text",value});
function recordNode(type,entries){
  return {op:"record",type,args:entries.flatMap(([name,value])=>[label(name),value])};
}
function fieldNode(value,name,type){
  if(value.op==="record"){
    for(let i=0;i<value.args.length;i+=2)if(value.args[i].value===name)return value.args[i+1];
  }
  return {op:"field",type,args:[value,label(name)]};
}
export function nativeDefaultExpression(type){
  const cases=nativeChoiceCases(type);
  if(cases)return {op:"variant",type,args:[label(type),label(cases[0].name),nativeDefaultExpression(cases[0].type)]};
  if(isNativeGenericSequenceType(type))return {op:"seq",type,args:[label(nativeSequenceElementType(type))]};
  const fields=nativeRecordFields(type);
  if(fields)return recordNode(type,fields.map(f=>[f.name,nativeDefaultExpression(f.type)]));
  return type==="int"?{op:"literal",type:"int",value:"0"}:
    type==="bool"?{op:"literal",type:"bool",value:false}:
    type==="text"?label(""):type==="ints"?{op:"ints",type:"ints",args:[]}:undefined;
}
function fixedRecordResult({baseline,rows,resultName,isolate,syntheticBaseline=false,assumptions=null}){
  if(!nativeRecordFields(baseline.type))return;
  const fields=[],bases=[],clauses=productClauses(rows,resultName,assumptions);
  function template(type,value){
    const descriptor=nativeRecordFields(type);
    if(!descriptor){
      const field={op:"var",type,name:"$field_"+fields.length};
      fields.push(field);bases.push(value);return field;
    }
    const byName=new Map(descriptor.map(f=>[f.name,f]));
    const order=value.op==="record"?value.args.filter((_,i)=>i%2===0).map(e=>byName.get(e.value)):descriptor;
    return recordNode(type,order.map(f=>[f.name,template(f.type,fieldNode(value,f.name,f.type))]));
  }
  const product=template(baseline.type,baseline);
  function project(root){
    return mapNativeExpressionGraph([root],(node,args)=>{
      if(resultVariable(node,resultName))return product;
      if(node.op==="field")return fieldNode(args[0],args[1].value,node.type);
      return args===undefined||args.every((v,i)=>v===node.args[i])?node:{...node,args};
    })[0];
  }
  // Equality of a structural product is the conjunction of its leaf
  // equalities. Use the same coordinates for a whole-record assignment
  // as for individually authored component relations.
  const projected=[];
  for(const clause of clauses){
    const pending=[project(clause.predicate)],seen=new Set();
    while(pending.length){
      const predicate=pending.pop();
      if(seen.has(predicate))continue;
      seen.add(predicate);
      const [a,b]=predicate.args??[];
      const members=predicate.op==="eq"?nativeRecordFields(a.type):undefined;
      if(members){
        for(let i=members.length-1;i>=0;i--){
          const {name,type}=members[i];
          pending.push({op:"eq",type:"bool",args:[fieldNode(a,name,type),fieldNode(b,name,type)]});
        }
      }else projected.push({...clause,predicate});
    }
  }
  return solveProductCoordinates({fields,clauses:projected,project:e=>e,base:i=>bases[i],isolate,syntheticBaseline,assumptions,
    compose:(solved,replace)=>replace(product,solved)});
}

// Invert exact observation laws, not the size of the sequence. A
// symbolic index can describe an immutable update or concatenation of
// arbitrarily long, recursively typed collections. The candidate is
// still checked against all original postconditions.
function observedSequenceResult({baseline,rows,resultName,assumptions}){
  if(!nativeSequenceElementType(baseline.type))return;
  const prefix=baseline.type==="ints"?"ints":"seq",get=prefix+"_get",
    read=e=>e?.op===get&&e.args[0].type===baseline.type,
    node=(op,...args)=>({op,type:baseline.type,args});
  let body=baseline,changed=false;
  for(const {predicate,guard,contract} of productClauses(rows,resultName,assumptions)){
    if(contract||predicate.op!=="eq")continue;
    const [a,b]=predicate.args,
      projection=e=>read(e)&&resultVariable(e.args[0],resultName),
      observation=projection(a)?a:projection(b)?b:undefined,
      desired=observation===a?b:a;
    if(!observation||desired.op!=="if")continue;
    const dependent=resultDependence([predicate],resultName);
    if(dependent.get(desired)||observation.args.slice(1).some(e=>dependent.get(e)))continue;
    const [,index,fallback]=observation.args,[condition,yesValue,noValue]=desired.args;
    const sameRead=e=>read(e)&&sameExpression(e.args[1],index)&&sameExpression(e.args[2],fallback);
    const matches=sequence=>nativeSequenceObservationMatches({...observation,args:[sequence,index,fallback]},desired,nativeExpressionObjectHash);
    let candidate;
    if(sameRead(yesValue)&&read(noValue)&&sameExpression(noValue.args[2],fallback)){
      const joined=node(prefix+"_concat",yesValue.args[0],noValue.args[0]);
      if(matches(joined))candidate=joined;
    }
    if(!candidate&&sameRead(noValue)){
      const pending=[condition],seen=new Set();
      while(pending.length){
        const e=pending.pop();
        if(seen.has(e))continue;
        seen.add(e);
        if(e.op==="and"){pending.push(...e.args);continue;}
        if(e.op!=="eq")continue;
        const [left,right]=e.args,at=sameExpression(left,index)?right:sameExpression(right,index)?left:undefined;
        if(at?.type!=="int")continue;
        const updated=node(prefix+"_set",noValue.args[0],at,yesValue);
        if(matches(updated)){candidate=updated;break;}
      }
    }
    if(candidate){body=conditional(guard,candidate,body);changed=true;}
  }
  if(changed)return body;
}
// A universal indexed equality over a source sequence specifies a map.
// The fold has its ordinary typed ABI: accumulator, element, index,
// followed by immutable captures. Expose the pointwise projection to
// both construction and independent proof, without enumerating values.
export function nativePointwiseEquation(fold,resolve,acceptTarget){
  if(!["fold","seq_fold"].includes(fold.op)||fold.type!=="bool"||!isTrue(fold.args[1]))return;
  const step=resolve(fold.callee);
  if(!step||step.requires.length||step.body.op!=="and"||step.parameters.length!==fold.args.length+1)return;
  const variable=p=>({op:"var",type:p.type,name:p.name}),
    [acc,element,index,...captures]=step.parameters.map(variable);
  const [a,b]=step.body.args,eq=sameExpression(a,acc)?b:sameExpression(b,acc)?a:undefined;
  if(eq?.op!=="eq")return;
  const bindings=new Map(captures.map((v,i)=>[v.name,fold.args[i+2]]));
  function read(e){
    if(!["ints_get","seq_get"].includes(e.op)||!sameExpression(e.args[1],index))return;
    const target=e.args[0].op==="var"&&bindings.get(e.args[0].name);
    if(target&&acceptTarget(target))return target;
  }
  const [left,right]=eq.args,target=read(left)??read(right);
  if(!target)return;
  const projection=read(left)?right:left,used=new Set();
  mapNativeExpressionGraph([projection],n=>{if(n.op==="var")used.add(n.name);});
  if(used.has(acc.name))return;
  const inputs=captures.filter(v=>used.has(v.name));
  if(inputs.some(v=>acceptTarget(bindings.get(v.name))))return;
  return {target,source:fold.args[0],projection,parameters:[element,index,...inputs],
    captures:inputs.map(v=>bindings.get(v.name))};
}
// A tagged result is a finite sum of ordinary payload problems. Fixing
// one tag specializes the existing match DAG, including the default of
// every inactive projection. This only constructs candidates. The proof
// still sees the original contract and all operand-definedness checks.
function specializeResult(roots,name,value,dependent=resultDependence(roots,name)){
  return mapNativeExpressionGraph(roots,(node,args)=>{
    if(resultVariable(node,name))return value;
    const [a,b,c]=args,selection=nativeLazyOperators[node.op];
    if(selection&&a.op==="literal")return args[selection[a.value?1:0]];
    if(a.op==="variant"&&(node.op==="is_case"||node.op==="case_get")){
      const active=a.args[1].value===b.value;
      return node.op==="is_case"?(active?yes:no):active?a.args[2]:c;
    }
    if(node.op==="field")return fieldNode(a,b.value,node.type);
    if(node.op==="not")return inverse(a);
    if(node.op==="and")return isFalse(b)?no:both(a,b);
    if(node.op==="or")return isFalse(b)?a:either(a,b);
    if(node.op==="if"){
      if(b===c)return b;
      if(isTrue(b)&&isFalse(c))return a;
      if(isFalse(b)&&isTrue(c))return inverse(a);
    }
    if(node.op==="eq"||node.op==="ne"){
      const eq=node.op==="eq";
      if(sameExpression(a,b))return eq?yes:no;
      if(a.op==="literal"&&b.op==="literal")return eq?no:yes;
      if(a.type==="bool"&&(a.op==="literal"||b.op==="literal")){
        const [bit,term]=a.op==="literal"?[a,b]:[b,a];
        return bit.value===eq?term:inverse(term);
      }
      if(a.op==="variant"&&b.op==="variant"){
        if(a.args[1].value!==b.args[1].value)return eq?no:yes;
        return {...node,args:[a.args[2],b.args[2]]};
      }
    }
    return {...node,args};
  },node=>!dependent.get(node));
}
// Recognize the exact canonical lazy match emitted by the typed parser.
// A singleton still observes its subject. Other decision DAGs remain
// available to ordinary specialization.
export function nativeMatchArms(root){
  if(root.op!=="if"||root.args[0].op!=="is_case")return;
  const subject=root.args[0].args[0],cases=nativeChoiceCases(subject.type);
  if(!cases||root.args[0].args[1].value!==cases[0].name)return;
  const arms=[];
  let node=root;
  for(let i=0;i<cases.length-1;i++){
    if(node.op!=="if")return;
    const [test,arm,next]=node.args;
    if(test.op!=="is_case"||test.args[1].value!==cases[i].name||!sameExpression(test.args[0],subject))return;
    arms.push(arm);node=next;
  }
  if(cases.length===1){
    if(!sameExpression(node.args[1],node.args[2]))return;
    node=node.args[1];
  }
  arms.push(node);
  return {subject,cases,arms};
}

// Each box over-approximates its arm. Disjoint projections on just one
// integer therefore suffice for a balanced selector. A gap or another
// unsatisfied obligation is still checked by the independent verifier.
function separatedChoices(branches){
  const variables=new Map();
  mapNativeExpressionGraph([branches[0].condition],n=>{
    if(n.op==="var"&&n.type==="int")variables.set(n.name,n);
  });
  if(!variables.size)return;
  const parameters=[...variables.values()];
  const boxes=branches.map(({condition})=>nativeIntegerBox({parameters,requires:[condition]}));
  if(boxes.some(b=>b.empty))return;
  for(const variable of parameters){
    const parts=boxes.map(({box},i)=>{
      const [lo,hi]=box.get(variable.name);
      return {lo,hi,value:branches[i].value};
    }).sort((a,b)=>a.lo===b.lo?0:a.lo===undefined?-1:b.lo===undefined?1:a.lo<b.lo?-1:1);
    if(parts.some((part,i)=>i&&(part.lo===undefined||parts[i-1].hi===undefined||parts[i-1].hi>=part.lo)))continue;
    function select(start,end){
      if(end-start===1)return parts[start].value;
      const mid=Math.floor((start+end)/2),cut={op:"literal",type:"int",value:String(parts[mid].lo)};
      return conditional({op:"lt",type:"bool",args:[variable,cut]},select(start,mid),select(mid,end));
    }
    return select(0,parts.length);
  }
}
function observedChoiceResult({baseline,rows,resultName,isolate,syntheticBaseline=false,assumptions}){
  const cases=nativeChoiceCases(baseline.type);
  if(!cases)return;
  const roots=rows.flatMap(r=>r.predicates),dependent=resultDependence(roots,resultName);
  if(![...dependent.keys()].some(n=>(n.op==="is_case"||n.op==="case_get")&&
    resultVariable(n.args[0],resultName)))return;
  const tasks=rows.filter(r=>!r.contract&&r.predicates.some(e=>dependent.get(e)));
  if(!tasks.length)return;
  const guards=new Map(tasks.map(r=>[nativeExpressionObjectHash(r.guard),r.guard]));
  const scope=reduce([...guards.values()],(a,b)=>complementary(a,b)?yes:either(a,b)),branches=[];
  const matches=roots.map(root=>{
    const match=nativeMatchArms(root);
    return match&&resultVariable(match.subject,resultName)?match.arms:undefined;
  });
  // A local obligation is vacuous outside its input guard.
  const admitted=({guard,predicate})=>isTrue(guard)||isTrue(predicate)?predicate:
    isFalse(predicate)?Object.hasOwn(opposite,guard.op)?{...guard,op:opposite[guard.op]}:inverse(guard):
      conditional(guard,predicate,yes);
  for(const [index,{name,type}] of cases.entries()){
    const slot={op:"var",type,name:resultName},
      inject=payload=>({op:"variant",type:baseline.type,args:[label(baseline.type),label(name),payload]}),
      projected=specializeResult(roots.map((root,i)=>matches[i]?.[index]??root),resultName,inject(slot),dependent);
    let offset=0;
    const clauses=productClauses(rows.map(row=>{
      const predicates=projected.slice(offset,offset+row.predicates.length);
      offset+=predicates.length;
      return {predicates,guard:sameExpression(row.guard,scope)?yes:row.guard};
    }),resultName,assumptions);
    const uses=resultDependence(clauses.map(c=>c.predicate),resultName),conditions=[],local=[];
    for(const clause of clauses){
      if(uses.get(clause.predicate))local.push(clause);
      else conditions.push(admitted(clause));
    }
    if(conditions.some(isFalse))continue;
    const condition=reduce(conditions,both);
    // Solve only the active payload. A state transition or an edit may
    // retain unaffected fields from the old payload of this same tag.
    const base=()=>baseline.op==="variant"?
      baseline.args[1].value===name?baseline.args[2]:nativeDefaultExpression(type):
      {op:"case_get",type,args:[baseline,label(name),nativeDefaultExpression(type)]};
    const normGuard=g=>g.op==="not"&&Object.hasOwn(opposite,g.args[0].op)?{...g.args[0],op:opposite[g.args[0].op]}:g;
    for(const c of local)if(sameExpression(normGuard(c.guard),normGuard(condition)))c.guard=yes;
    const branchAssumptions=assumptions?[...assumptions,condition]:[condition];
    let payload;
    if(type==="ints"&&local.length){
      payload=fixedVectorResult({
        baseline:base(),
        rows:local.map(c=>({guard:c.guard,predicates:[c.predicate],contract:Boolean(c.contract)})),
        resultName,isolate,force:false,syntheticBaseline,assumptions:branchAssumptions
      });
    }
    if(!payload){
      payload=solveProductCoordinates({fields:[slot],clauses:local,project:e=>e,base,isolate,syntheticBaseline,assumptions:branchAssumptions,
        compose:solved=>solved.get(resultName)})??base();
    }
    branches.push({condition,value:inject(payload),payload,local});
  }
  if(!branches.length)return;
  const [a,b]=branches;
  let body;
  // An input partition already selects a unique tag. Do not emit
  // runtime tests of the payload equations in this common case.
  if(branches.length===1)body=a.value;
  else if(branches.length===2&&complementary(a.condition,b.condition))
    body=a.condition.op==="not"?conditional(b.condition,b.value,a.value):
      conditional(a.condition,a.value,b.value);
  else body=separatedChoices(branches);
  if(!body&&branches.length>=2&&branches.length<=8){
    let pairwiseDisjoint=true;
    for(let i=0;i<branches.length&&pairwiseDisjoint;i++){
      for(let j=i+1;j<branches.length;j++){
        if(!mutuallyExclusiveGuards(branches[i].condition,branches[j].condition,0,assumptions)){
          pairwiseDisjoint=false;break;
        }
      }
    }
    if(pairwiseDisjoint){
      let allSatisfied=true;
      for(const br of branches){
        if(!br.local.length)continue;
        const terms=specializeResult(br.local.map(c=>c.predicate),resultName,br.payload);
        const residual=reduce(terms.map((predicate,i)=>admitted({guard:br.local[i].guard,predicate})),both);
        const brAssumptions=assumptions?[...assumptions,br.condition]:[br.condition];
        const simp=simplifyConstructiveExpression(residual,{assumptions:brAssumptions});
        if(!isTrue(simp)){allSatisfied=false;break;}
      }
      if(allSatisfied){
        let cascade=branches[branches.length-1].value;
        for(let i=branches.length-2;i>=0;i--){
          cascade=conditional(branches[i].condition,branches[i].value,cascade);
        }
        body=cascade;
      }
    }
  }
  if(!body){
    // For overlapping alternatives, test the residual equations after
    // construction, preferring any already admissible result.
    const choices=branches.map(({condition,value,payload,local})=>{
      const terms=specializeResult(local.map(c=>c.predicate),resultName,payload);
      return {value,condition:both(condition,reduce(terms.map((predicate,i)=>
        admitted({guard:local[i].guard,predicate})),both))};
    });
    const saved=specializeResult(roots,resultName,baseline,dependent);
    let offset=0;
    const valid=reduce(rows.map(({guard,predicates})=>{
      const predicate=reduce(saved.slice(offset,offset+predicates.length),both);
      offset+=predicates.length;return admitted({guard,predicate});
    }),both);
    const fallback=choices.pop().value;
    body=orderedChoices(choices,fallback);
    if(!isFalse(valid))body=conditional(valid,baseline,body);
  }
  return conditional(scope,body,baseline);
}
function exactStructuralResult({baseline,rows,resultName,isolate,assumptions}){
  if(!isNativeGenericSequenceType(baseline.type)&&!isNativeChoiceType(baseline.type))return;
  let value=baseline,changed=false;
  for(const {predicate,guard,contract} of productClauses(rows,resultName,assumptions)){
    if(contract)continue;
    const exact=exactValue(predicate,resultName,isolate,resultDependence([predicate],resultName));
    if(exact?.type===baseline.type){value=conditional(guard,exact,value);changed=true;}
  }
  if(changed)return value;
}
function dependentDisjunctionBranches(rows,resultName){
  function allConjunctsDependent(expr,dep){
    const stack=[expr],seen=new Set();
    while(stack.length){
      const e=stack.pop();
      if(seen.has(e))continue;
      seen.add(e);
      if(e.op==="and"){stack.push(e.args[1],e.args[0]);continue;}
      if(!dep.get(e))return false;
    }
    return true;
  }
  function flattenAnd(predicates){
    const out=[],stack=predicates.slice().reverse();
    while(stack.length){
      const e=stack.pop();
      if(e.op==="and"){stack.push(e.args[1],e.args[0]);continue;}
      out.push(e);
    }
    return out;
  }
  function flattenOr(expr){
    const out=[],stack=[expr];
    while(stack.length){
      const e=stack.pop();
      if(e.op==="or"&&e.args?.length===2){stack.push(e.args[1],e.args[0]);continue;}
      out.push(e);
      if(out.length>8)return null;
    }
    return out.length>=2?out:null;
  }
  for(let r=0;r<rows.length;r++){
    const row=rows[r];
    if(row.contract)continue;
    const flatPreds=flattenAnd(row.predicates);
    const dep=resultDependence(flatPreds,resultName);
    for(let p=0;p<flatPreds.length;p++){
      const pred=flatPreds[p];
      if(pred.op!=="or")continue;
      const arms=flattenOr(pred);
      if(arms&&arms.every(arm=>allConjunctsDependent(arm,dep))){
        return arms.map(branch=>rows.map((item,ri)=>ri!==r?item:
          {...item,predicates:flatPreds.map((q,qi)=>qi===p?branch:q)}));
      }
    }
  }
}
export function* nativeConstructiveResults(options){
  const seen=new Set();
  const assumptions=[];
  if(Array.isArray(options?.assumptions)){
    for(const p of options.assumptions)if(p)assumptions.push(p);
  }
  if(Array.isArray(options?.rows)){
    for(const row of options.rows){
      if(row.contract&&isTrue(row.guard)&&Array.isArray(row.predicates)){
        for(const p of row.predicates)assumptions.push(p);
      }
    }
  }
  const simplifyOpts=assumptions.length?{assumptions}:undefined;
  const runOpts=assumptions.length?{...options,assumptions}:options;
  for(const raw of rawNativeConstructiveResults(runOpts)){
    const simplified=simplifyConstructiveExpression(raw,simplifyOpts);
    const key=nativeExpressionObjectHash(simplified);
    if(!seen.has(key)){seen.add(key);yield simplified;}
  }
}
function* rawNativeConstructiveResults(options){
  const choice=observedChoiceResult(options);
  if(choice)yield choice;
  const structural=exactStructuralResult(options);
  if(structural)yield structural;
  const functional=functionalResult(options);
  if(functional)yield functional;
  const piecewiseInterval=intervalResult({...options,piecewiseOnly:true});
  if(piecewiseInterval)yield piecewiseInterval;
  const finite=finiteResult(options);
  if(finite)yield finite;
  const exclusion=exclusionResult(options);
  if(exclusion)yield exclusion;
  const translated=translatedIntervalResult(options);
  if(translated)yield translated;
  const observed=observedSequenceResult(options);
  if(observed)yield observed;
  // Existential disjunction choice on product types (record/ints):
  // when a task row contains a dependent disjunction A || B || ... that is not a
  // complementary guard partition, satisfying any branch satisfies the disjunction.
  const depth=options.disjunctionDepth??0;
  const isProduct=options.baseline?.type==="ints"||!!nativeRecordFields(options.baseline?.type);
  if(depth<2&&isProduct){
    const branches=dependentDisjunctionBranches(options.rows,options.resultName);
    if(branches){
      const taskRows=options.rows.filter(r=>!r.contract);
      const sharedGuard=taskRows.length&&taskRows.every(r=>sameExpression(r.guard,taskRows[0].guard))?taskRows[0].guard:null;
      const stripGuard=sharedGuard&&!isTrue(sharedGuard);
      const unguard=rows=>stripGuard?rows.map(r=>r.contract?r:{...r,guard:yes}):rows;
      const innerBranches=branches.map(unguard);
      const perBranch=innerBranches.map(branchRows=>
        [...nativeConstructiveResults({...options,rows:branchRows,disjunctionDepth:depth+1,syntheticBaseline:true})]);
      const yielded=new Set();
      const wrap=expr=>stripGuard?conditional(sharedGuard,expr,options.baseline):expr;
      const simplifyOpts=options.assumptions?.length?{assumptions:options.assumptions}:undefined;
      if(perBranch.length>=2&&perBranch.every(list=>list.length>0)){
        let combined=perBranch[perBranch.length-1][0];
        for(let i=perBranch.length-2;i>=0;i--){
          const ci=perBranch[i][0];
          if(sameExpression(ci,combined))continue;
          const rawTest=relationTester(innerBranches[i],options.resultName)(ci);
          const test=simplifyConstructiveExpression(rawTest,simplifyOpts);
          combined=conditional(test,ci,combined);
        }
        if(!options.syntheticBaseline&&!sameExpression(combined,options.baseline)){
          const baseOk=simplifyConstructiveExpression(relationTester(unguard(options.rows),options.resultName)(options.baseline),simplifyOpts);
          combined=conditional(baseOk,options.baseline,combined);
        }
        const finalCombined=wrap(combined);
        const key=nativeExpressionObjectHash(finalCombined);
        yielded.add(key);yield finalCombined;
      }
      for(const list of perBranch){
        for(const candidate of list){
          const wrapped=wrap(candidate);
          const key=nativeExpressionObjectHash(wrapped);
          if(!yielded.has(key)){yielded.add(key);yield wrapped;}
        }
      }
      if(yielded.size)return;
    }
  }
  const vector=fixedVectorResult(options);
  if(vector)yield vector;
  const record=fixedRecordResult(options);
  if(record)yield record;
  const boolean=booleanResult(options);
  if(boolean)yield boolean;
  const interval=intervalResult(options);
  if(interval)yield interval;
}

// --- Merged from src/native-constructive.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Construct integer product witnesses from difference constraints.
// The ordinary typed isolator owns arithmetic normalization. This module
// only schedules that exact relation graph; it is NOT a proof authority.

// Distances are shared typed expressions, not copies of path trees. For
// every edge u -> v of weight c, the original constraint is v <= u+c.
// N-1 synchronous relaxations suffice for N vertices without a negative
// cycle. All initial distances are finite: the baseline provides the
// implicit super-source edges. Subtracting the origin distance restores
// the fixed zero coordinate without changing any difference. Infeasible
// or unsupported obligations still fail the independent original proof.
export function nativeDifferenceProduct({fields,entries,base,isolate,preserveBaseline=true}){
  if(fields.length<2)return;
  // Never invoke the graph interner during ES module initialization.
  // Existing evaluator/model import cycles must remain order independent.
  const share=node=>shareNativeExpressionRoots([node])[0];
  const literal=value=>share({op:"literal",type:"int",value:String(value)});
  const zero=literal(0);
  const integer=node=>node.op==="literal"&&node.type==="int";
  const operation=(op,type,...args)=>share({op,type,args});
  const neg=value=>integer(value)?literal(-BigInt(value.value)):
    value.op==="neg"?value.args[0]:
    value.op==="add"&&integer(value.args[1])?add(neg(value.args[0]),literal(-BigInt(value.args[1].value))):
    value.op==="sub"&&integer(value.args[1])?add(neg(value.args[0]),value.args[1]):
    operation("neg","int",value);
  const add=(a,b)=>{
    if(integer(a)&&integer(b))return literal(BigInt(a.value)+BigInt(b.value));
    if(a===zero)return b;
    if(b===zero)return a;
    if(integer(a)&&!integer(b))return add(b,a);
    if(integer(b)){
      if(a.op==="add"&&integer(a.args[1]))return add(a.args[0],literal(BigInt(a.args[1].value)+BigInt(b.value)));
      if(a.op==="sub"&&integer(a.args[1]))return add(a.args[0],literal(BigInt(b.value)-BigInt(a.args[1].value)));
    }
    return operation("add","int",a,b);
  };
  const sub=(a,b)=>{
    if(integer(a)&&integer(b))return literal(BigInt(a.value)-BigInt(b.value));
    if(b===zero)return a;
    if(a===zero)return neg(b);
    if(a===b)return zero;
    if(integer(b))return add(a,literal(-BigInt(b.value)));
    if(b.op==="neg")return add(a,b.args[0]);
    return operation("sub","int",a,b);
  };
  const minimum=(a,b)=>a===b?a:integer(a)&&integer(b)?
    BigInt(a.value)<=BigInt(b.value)?a:b:
    operation("if","int",operation("lte","bool",a,b),a,b);

  const indices=new Map(fields.map((f,i)=>[f.name,i])),parent=fields.map((_,i)=>i);
  function root(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  const relevant=[];
  for(const entry of entries){
    const coordinates=[...entry.deps].filter(name=>indices.has(name)).map(name=>indices.get(name));
    if(!coordinates.length)continue;
    for(let i=1;i<coordinates.length;i++)parent[root(coordinates[i])]=root(coordinates[0]);
    relevant.push({...entry,coordinates});
  }
  const components=new Map();
  for(const [i,field] of fields.entries()){
    const key=root(i);
    let group=components.get(key);
    if(!group){group={fields:[],entries:[]};components.set(key,group);}
    group.fields.push({field,index:i});
  }
  for(const entry of relevant)components.get(root(entry.coordinates[0])).entries.push(entry);
  const values=new Map(),normalized=new WeakMap();
  // The isolator may retain input-only arithmetic such as 0+7. Fold it
  // once using canonical GS evaluation before it is copied into paths.
  // Never execute calls, collections, branches or nonconstant operands.
  const boundary=root=>mapNativeExpressionGraph([root],(node,args)=>{
    if(normalized.has(node))return normalized.get(node);
    let value=args===undefined?node:{...node,args};
    if(["neg","add","sub","mul"].includes(node.op)&&node.type==="int"&&
      args?.every(n=>integer(n)&&n.value.length<=128))
      value=literal(evaluateNativeGraph([value],new Map())[0]);
    else value=share(value);
    normalized.set(node,value);return value;
  },node=>normalized.has(node))[0];
  for(const component of components.values()){
    const local=component.fields,rows=component.entries;
    // Preserve ordinary scalar and equation-only construction identities.
    // Unsupported rows fence their whole connected component, not just
    // the one relation the constructor failed to understand.
    if(local.length<2||local.some(({field})=>field.type!=="int")||
      !rows.some(e=>!e.contract&&e.coordinates.length>1&&e.predicate.op!=="eq")||
      rows.some(e=>e.guard.op!=="literal"||e.guard.value!==true))continue;
    const localIndices=new Map(local.map(({field},i)=>[field.name,i+1]));
    const dependencies=expression=>{
      const result=new Set();
      mapNativeExpressionGraph([expression],node=>{
        if(node.op==="var"&&indices.has(node.name))result.add(node.name);
      });
      return result;
    };
    const edges=[],keys=new Set();
    function edge(from,to,weight){
      weight=boundary(weight);
      const key=from+":"+to+":"+nativeExpressionObjectHash(weight);
      if(!keys.has(key)){keys.add(key);edges.push({from,to,weight});}
    }
    let supported=true;
    for(const row of rows){
      // Exact elimination leaves reflexive rows in the original ledger.
      // Their typed operands are identical, so they constrain no distance.
      // They still remain among the caller's full proof obligations.
      const predicate=row.predicate;
      if(["eq","lte","gte"].includes(predicate.op)&&predicate.args?.length===2&&
        nativeExpressionObjectHash(predicate.args[0])===nativeExpressionObjectHash(predicate.args[1]))continue;
      const name=fields[row.coordinates[0]].name,
        bound=isolate(row.predicate,name);
      if(!bound){supported=false;break;}
      const others=[...dependencies(bound.expression)];
      let from=0,weight=bound.expression;
      if(others.length){
        if(others.length!==1||others[0]===name){supported=false;break;}
        // expression = other + offset, with exact unit coefficient.
        // Reuse the same polynomial basis rather than a second parser.
        const affine=isolate({op:"eq",type:"bool",args:[bound.expression,zero]},others[0],{affine:true});
        if(affine?.coefficient!==1n||dependencies(affine.expression).size){supported=false;break;}
        from=localIndices.get(others[0]);weight=neg(affine.expression);
      }
      const to=localIndices.get(name);
      if(from===undefined||to===undefined){supported=false;break;}
      if(bound.kind!=="lower")edge(from,to,weight);
      if(bound.kind!=="upper")edge(to,from,neg(weight));
    }
    if(!supported||!edges.length)continue;
    // Acyclic predecessors need one ordered pass, not N copies of every
    // relation. Kahn's prefix is final: no residual vertex reaches it.
    // Only the cyclic remainder and its descendants need bounded rounds.
    const count=local.length+1;
    const outgoing=Array.from({length:count},()=>[]),incoming=Array.from({length:count},()=>[]);
    for(const e of edges){outgoing[e.from].push(e);incoming[e.to].push(e);}
    const minOpt=(a,b)=>a===null?b:b===null?a:minimum(a,b);
    const addOpt=(a,w)=>a===null?null:add(a,w);
    function relaxGraph(adj,outOf,toOf,init,seedEdges){
      const degree=new Uint32Array(count);
      for(const e of seedEdges)degree[toOf(e)]++;
      const order=[];
      for(let i=0;i<count;i++)if(!degree[i])order.push(i);
      for(let i=0;i<order.length;i++)for(const e of adj[order[i]])if(--degree[toOf(e)]===0)order.push(toOf(e));
      const residual=seedEdges.filter(e=>degree[outOf(e)]>0),rounds=local.length-order.length;
      if(seedEdges.length+Math.max(0,rounds)*residual.length>32*(local.length+seedEdges.length+1))return null;
      let dist=init.slice();
      for(const u of order){
        if(dist[u]===null)continue;
        for(const e of adj[u])dist[toOf(e)]=minOpt(dist[toOf(e)],addOpt(dist[u],e.weight));
      }
      for(let pass=0;pass<rounds;pass++){
        const next=dist.slice();
        for(const e of residual){
          const u=outOf(e);
          if(dist[u]===null)continue;
          next[toOf(e)]=minOpt(next[toOf(e)],addOpt(dist[u],e.weight));
        }
        if(next.every((value,i)=>value===dist[i]))break;
        dist=next;
      }
      return dist;
    }
    let solved=false;
    if(!preserveBaseline){
      // For fresh implicit declarations (no user baseline to preserve),
      // avoid spurious min(0, ...) super-source branches whenever all
      // vertices are reachable from the origin (forward or reverse).
      const reach=adj=>{
        const seen=new Uint8Array(count),q=[0];seen[0]=1;
        for(let i=0;i<q.length;i++)for(const e of adj[q[i]]){
          const nxt=adj===outgoing?e.to:e.from;
          if(!seen[nxt]){seen[nxt]=1;q.push(nxt);}
        }
        return q.length===count;
      };
      const init=Array(count).fill(null);init[0]=zero;
      if(reach(incoming)){
        // Reverse shortest path to origin: r[u] <= w + r[v] => -r[v] <= -r[u] + w
        const rev=relaxGraph(incoming,e=>e.to,e=>e.from,init,edges);
        if(rev&&rev.every(v=>v!==null)){
          for(const [i,{field}] of local.entries())values.set(field.name,sub(rev[0],rev[i+1]));
          solved=true;
        }
      }else if(reach(outgoing)){
        const fwd=relaxGraph(outgoing,e=>e.from,e=>e.to,init,edges);
        if(fwd&&fwd.every(v=>v!==null)){
          for(const [i,{field}] of local.entries())values.set(field.name,sub(fwd[i+1],fwd[0]));
          solved=true;
        }
      }
    }
    if(!solved){
      const distance=relaxGraph(outgoing,e=>e.from,e=>e.to,[zero,...local.map(({index})=>boundary(base(index)))],edges);
      if(!distance)continue;
      for(const [i,{field}] of local.entries())values.set(field.name,sub(distance[i+1],distance[0]));
    }
  }
  if(values.size)return values;
}

// --- Merged from src/native-constructive.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Construct integer product witnesses from general coupled affine inequalities.
// Uses exact symbolic Fourier-Motzkin elimination over Z with unit-pivot
// projection and baseline-preserving back-substitution.
// The ordinary typed isolator owns arithmetic normalization; this module is
// NOT a proof authority. Independent checks of the original GS contracts,
// goals, definedness and collateral behavior remain authoritative.

const MAX_COMPONENT_VARS=16;
const MAX_CONSTRAINTS=192;
const MAX_NEW_PAIRS=128;

function bigAbs(n){return n<0n?-n:n;}
function bigGcd(a,b){
  a=bigAbs(a);b=bigAbs(b);
  while(b!==0n){const t=a%b;a=b;b=t;}
  return a;
}
function floorDiv(a,b){
  // Exact floor(a / b) for BigInt with b > 0n.
  const q=a/b,r=a%b;
  return r<0n?q-1n:q;
}

export function nativeAffineProduct({fields,entries,base,isolate}){
  if(fields.length<2)return;
  // Never invoke the graph interner during ES module initialization.
  const share=node=>shareNativeExpressionRoots([node])[0];
  const literal=value=>share({op:"literal",type:"int",value:String(value)});
  const yes=share({op:"literal",type:"bool",value:true});
  const zero=literal(0),one=literal(1);
  const integer=node=>node.op==="literal"&&node.type==="int";
  const operation=(op,type,...args)=>share({op,type,args});
  const neg=value=>integer(value)?literal(-BigInt(value.value)):
    value.op==="neg"?value.args[0]:operation("neg","int",value);
  const add=(a,b)=>{
    if(integer(a)&&integer(b))return literal(BigInt(a.value)+BigInt(b.value));
    if(a===zero)return b;
    if(b===zero)return a;
    if(integer(a)&&b.op==="add"&&integer(b.args[0]))return add(literal(BigInt(a.value)+BigInt(b.args[0].value)),b.args[1]);
    if(integer(a)&&b.op==="add"&&integer(b.args[1]))return add(literal(BigInt(a.value)+BigInt(b.args[1].value)),b.args[0]);
    if(integer(b)&&a.op==="add"&&integer(a.args[0]))return add(literal(BigInt(b.value)+BigInt(a.args[0].value)),a.args[1]);
    if(integer(b)&&a.op==="add"&&integer(a.args[1]))return add(literal(BigInt(b.value)+BigInt(a.args[1].value)),a.args[0]);
    return operation("add","int",a,b);
  };
  const sub=(a,b)=>integer(a)&&integer(b)?literal(BigInt(a.value)-BigInt(b.value)):
    b===zero?a:a===zero?neg(b):operation("sub","int",a,b);
  const scale=(value,k)=>{
    if(k===0n)return zero;
    if(k===1n)return value;
    if(k===-1n)return neg(value);
    if(integer(value))return literal(k*BigInt(value.value));
    return operation("mul","int",literal(k),value);
  };
  const minimum=(a,b)=>a===b?a:integer(a)&&integer(b)?
    (BigInt(a.value)<=BigInt(b.value)?a:b):
    operation("if","int",operation("lte","bool",a,b),a,b);
  const maximum=(a,b)=>a===b?a:integer(a)&&integer(b)?
    (BigInt(a.value)>=BigInt(b.value)?a:b):
    operation("if","int",operation("gte","bool",a,b),a,b);
  const both=(a,b)=>a===yes?b:b===yes?a:operation("and","bool",a,b);
  const conditional=(cond,a,b)=>cond===yes?a:a===b?a:operation("if",a.type,cond,a,b);

  function reduce(values,combine){
    if(!values.length)return;
    let cur=values.slice();
    while(cur.length>1){
      const next=[];
      for(let i=0;i<cur.length;i+=2)next.push(i+1<cur.length?combine(cur[i],cur[i+1]):cur[i]);
      cur=next;
    }
    return cur[0];
  }
  function isMinIf(e){
    return e.op==="if"&&e.args[0].op==="lte"&&
      e.args[0].args[0]===e.args[1]&&e.args[0].args[1]===e.args[2];
  }
  function isMaxIf(e){
    return e.op==="if"&&e.args[0].op==="gte"&&
      e.args[0].args[0]===e.args[1]&&e.args[0].args[1]===e.args[2];
  }
  // Sound structural check: does `expr >= b` hold identically because `b` (or a
  // tighter integer constant) is already a leaf of a max-tree (or -min-tree)?
  function loDominatesBase(expr,b){
    if(expr===b||nativeExpressionObjectHash(expr)===nativeExpressionObjectHash(b))return true;
    if(integer(expr)&&integer(b)&&BigInt(expr.value)>=BigInt(b.value))return true;
    if(isMaxIf(expr))return loDominatesBase(expr.args[1],b)||loDominatesBase(expr.args[2],b);
    if(expr.op==="neg")return hiDominatesBase(expr.args[0],neg(b));
    return false;
  }
  function hiDominatesBase(expr,b){
    if(expr===b||nativeExpressionObjectHash(expr)===nativeExpressionObjectHash(b))return true;
    if(integer(expr)&&integer(b)&&BigInt(expr.value)<=BigInt(b.value))return true;
    if(isMinIf(expr))return hiDominatesBase(expr.args[1],b)||hiDominatesBase(expr.args[2],b);
    if(expr.op==="neg")return loDominatesBase(expr.args[0],neg(b));
    return false;
  }
  function reduceBounds(values,isMax){
    if(!values.length)return;
    const seen=new Set(),nonConst=[];
    let bestConst=null;
    for(const v of values){
      if(integer(v)){
        const n=BigInt(v.value);
        if(bestConst===null||(isMax?n>bestConst:n<bestConst))bestConst=n;
      }else{
        const h=nativeExpressionObjectHash(v);
        if(!seen.has(h)){seen.add(h);nonConst.push(v);}
      }
    }
    if(bestConst!==null)nonConst.unshift(literal(bestConst));
    return reduce(nonConst,isMax?maximum:minimum);
  }

  const indices=new Map(fields.map((f,i)=>[f.name,i]));
  const parent=fields.map((_,i)=>i);
  function find(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  const relevant=[];
  for(const entry of entries){
    const coordinates=[...entry.deps].filter(name=>indices.has(name)).map(name=>indices.get(name));
    if(!coordinates.length)continue;
    for(let i=1;i<coordinates.length;i++)parent[find(coordinates[i])]=find(coordinates[0]);
    relevant.push({...entry,coordinates});
  }
  const components=new Map();
  for(const [i,field] of fields.entries()){
    const key=find(i);
    let group=components.get(key);
    if(!group){group={fields:[],entries:[]};components.set(key,group);}
    group.fields.push({field,index:i});
  }
  for(const entry of relevant)components.get(find(entry.coordinates[0])).entries.push(entry);

  const normalized=new WeakMap();
  const boundary=root=>mapNativeExpressionGraph([root],(node,args)=>{
    if(normalized.has(node))return normalized.get(node);
    let value=args===undefined?node:{...node,args};
    if(["neg","add","sub","mul"].includes(node.op)&&node.type==="int"&&
      args?.every(n=>integer(n)&&n.value.length<=128))
      value=literal(evaluateNativeGraph([value],new Map())[0]);
    else value=share(value);
    normalized.set(node,value);return value;
  },node=>normalized.has(node))[0];

  const dependencies=expression=>{
    const result=new Set();
    mapNativeExpressionGraph([expression],node=>{
      if(node.op==="var"&&indices.has(node.name))result.add(node.name);
    });
    return result;
  };

  function normalizeConstraint(coeffs,rhs){
    let g=0n;
    for(const c of coeffs)if(c!==0n)g=g===0n?bigAbs(c):bigGcd(g,c);
    if(g===0n)return null;
    if(g>1n&&integer(rhs)){
      const nextCoeffs=coeffs.map(c=>c/g);
      const nextRhs=literal(floorDiv(BigInt(rhs.value),g));
      return {coeffs:nextCoeffs,rhs:nextRhs};
    }
    return {coeffs,rhs:boundary(rhs)};
  }

  function deduplicate(list){
    const byKey=new Map();
    for(const item of list){
      const norm=normalizeConstraint(item.coeffs,item.rhs);
      if(!norm)continue;
      const key=norm.coeffs.join(",");
      const prior=byKey.get(key);
      if(!prior)byKey.set(key,norm);
      else prior.rhs=minimum(prior.rhs,norm.rhs);
    }
    return [...byKey.values()];
  }

  const values=new Map();
  for(const component of components.values()){
    const local=component.fields,rows=component.entries;
    if(local.length<2||local.length>MAX_COMPONENT_VARS||
      local.some(({field})=>field.type!=="int")||
      !rows.some(e=>!e.contract)||
      !rows.some(e=>e.coordinates.length>1&&e.predicate.op!=="eq")||
      rows.some(e=>e.guard.op!=="literal"||e.guard.value!==true))continue;

    const k=local.length;
    const localIndexByName=new Map(local.map(({field},i)=>[field.name,i]));
    const initial=[];
    let supported=true;

    const flatRows=[];
    for(const row of rows){
      const stack=[row.predicate];
      while(stack.length){
        const p=stack.pop();
        if(p.op==="literal"&&p.value===true)continue;
        if(p.op==="and"){stack.push(p.args[1],p.args[0]);continue;}
        flatRows.push(p);
      }
    }

    for(const predicate of flatRows){
      if(["eq","lte","gte"].includes(predicate.op)&&predicate.args?.length===2&&
        nativeExpressionObjectHash(predicate.args[0])===nativeExpressionObjectHash(predicate.args[1]))continue;
      if(!["eq","lt","lte","gt","gte"].includes(predicate.op)||
        predicate.args?.length!==2||predicate.args.some(a=>a.type!=="int")){
        supported=false;break;
      }
      const [left,right]=predicate.args;
      let diff;
      if(predicate.op==="lte"||predicate.op==="eq")diff=sub(left,right);
      else if(predicate.op==="lt")diff=add(sub(left,right),one);
      else if(predicate.op==="gte")diff=sub(right,left);
      else diff=add(sub(right,left),one);

      const coeffs=Array(k).fill(0n);
      let rem=diff;
      for(const vName of dependencies(diff)){
        const locIdx=localIndexByName.get(vName);
        if(locIdx===undefined){supported=false;break;}
        let form=isolate({op:"eq",type:"bool",args:[rem,zero]},vName,{affine:true});
        let coeff;
        if(form){
          coeff=form.coefficient;
        }else{
          // A variable may cancel algebraically after equality substitution
          // (e.g. (amount - fee - res) + fee + res == amount). Adding v shifts
          // its slope by +1 so the same exact isolator confirms slope == 0.
          const vNode=share({op:"var",type:"int",name:vName});
          form=isolate({op:"eq",type:"bool",args:[add(rem,vNode),zero]},vName,{affine:true});
          if(!form||form.coefficient!==1n){supported=false;break;}
          coeff=0n;
        }
        if(dependencies(form.expression).has(vName)){supported=false;break;}
        coeffs[locIdx]=coeff;
        rem=neg(form.expression);
      }
      if(!supported)break;
      if(dependencies(rem).size){supported=false;break;}
      const rhs=boundary(neg(rem));
      initial.push({coeffs,rhs});
      if(predicate.op==="eq"){
        initial.push({coeffs:coeffs.map(c=>-c),rhs:boundary(neg(rhs))});
      }
    }
    if(!supported)continue;

    let current=deduplicate(initial);
    if(!current.length||current.length>MAX_CONSTRAINTS)continue;

    // Forward symbolic Fourier-Motzkin elimination with unit-pivot preference
    // and bounded backtracking when non-unit coefficients force an order choice.
    let orderBudget=8;
    function eliminateOrder(activeSet,constraints){
      if(activeSet.size===0)return [];
      const candidates=[];
      for(const v of activeSet){
        const pos=[],negList=[],indep=[];
        let allPosUnit=true,allNegUnit=true,maxCoeff=1n;
        for(const c of constraints){
          const a=c.coeffs[v];
          if(a>0n){pos.push(c);if(a!==1n)allPosUnit=false;if(a>maxCoeff)maxCoeff=a;}
          else if(a<0n){negList.push(c);if(a!==-1n)allNegUnit=false;if(-a>maxCoeff)maxCoeff=-a;}
          else indep.push(c);
        }
        // Require at least one unit side so elimination is exact over Z
        // and back-substitution needs no division operator.
        if(!allPosUnit&&!allNegUnit)continue;
        const pairs=pos.length*negList.length;
        if(pairs>MAX_NEW_PAIRS)continue;
        const tier=(allPosUnit&&allNegUnit)?0:1;
        const score=pairs-(pos.length+negList.length);
        const coeffRank=maxCoeff>1000000n?1000000:Number(maxCoeff);
        candidates.push({v,tier,coeffRank,score,pos,negList,indep,allPosUnit,allNegUnit});
      }
      if(!candidates.length)return null;
      candidates.sort((a,b)=>a.tier-b.tier||a.coeffRank-b.coeffRank||a.score-b.score||a.v-b.v);
      const tryCount=candidates[0].tier===0?1:Math.min(candidates.length,3);
      for(let i=0;i<tryCount;i++){
        if(i>0){
          if(orderBudget<=0)break;
          orderBudget--;
        }
        const {v,pos,negList,indep,allPosUnit,allNegUnit}=candidates[i];
        const next=indep.slice();
        for(const lo of negList){
          const p=-lo.coeffs[v];
          for(const hi of pos){
            const q=hi.coeffs[v];
            const newCoeffs=Array(k).fill(0n);
            for(let j=0;j<k;j++){
              if(j===v)continue;
              newCoeffs[j]=p*hi.coeffs[j]+q*lo.coeffs[j];
            }
            const newRhs=boundary(add(scale(hi.rhs,p),scale(lo.rhs,q)));
            next.push({coeffs:newCoeffs,rhs:newRhs});
          }
        }
        const reduced=deduplicate(next);
        if(reduced.length>MAX_CONSTRAINTS)continue;
        const restActive=new Set(activeSet);
        restActive.delete(v);
        const tail=eliminateOrder(restActive,reduced);
        if(tail!==null)return [{varIdx:v,pos,negList,allPosUnit,allNegUnit},...tail];
      }
      return null;
    }

    const steps=eliminateOrder(new Set(Array.from({length:k},(_,i)=>i)),current);
    if(!steps)continue;

    // Back-substitution in reverse elimination order, preserving baseline
    // wherever it already satisfies all bounds for the current coordinate.
    const solved=Array(k).fill(null);
    for(let s=steps.length-1;s>=0;s--){
      const {varIdx,pos,negList,allPosUnit,allNegUnit}=steps[s];
      const b=boundary(base(local[varIdx].index));

      const evalLinearOther=c=>{
        let acc=zero;
        for(let j=0;j<k;j++){
          if(j===varIdx||c.coeffs[j]===0n)continue;
          acc=add(acc,scale(solved[j],c.coeffs[j]));
        }
        return acc;
      };

      // Lower bounds: (-a) * v >= sum_other - rhs, with p = -a > 0.
      const lowers=negList.map(c=>({
        p:-c.coeffs[varIdx],
        expr:boundary(sub(evalLinearOther(c),c.rhs))
      }));
      // Upper bounds: a * v <= rhs - sum_other, with q = a > 0.
      const uppers=pos.map(c=>({
        q:c.coeffs[varIdx],
        expr:boundary(sub(c.rhs,evalLinearOther(c)))
      }));

      const loHasBase=lowers.some(x=>x.p===1n&&loDominatesBase(x.expr,b));
      const hiHasBase=uppers.some(x=>x.q===1n&&hiDominatesBase(x.expr,b));

      let chosen;
      if(allPosUnit&&allNegUnit){
        const lo=lowers.length?reduceBounds(lowers.map(x=>x.expr),true):undefined;
        const hi=uppers.length?reduceBounds(uppers.map(x=>x.expr),false):undefined;
        if(loHasBase&&lo){
          // Baseline is already a lower bound, so lo >= b; on every feasible
          // point lo <= hi, making lo both exact and baseline-preserving without
          // nesting the upper-bound min tree.
          chosen=lo;
        }else if(hiHasBase&&hi){
          chosen=hi;
        }else{
          let v=hi?reduceBounds([b,hi],false):b;
          if(lo)v=reduceBounds([lo,v],true);
          chosen=v;
        }
      }else if(allNegUnit){
        // All lower bounds have p = 1; upper bounds may have q > 1.
        // If lowers exist, max(lowers) is guaranteed by exact FM projection
        // to satisfy every q_j * lo <= U_j. If no lowers exist, min(0, U_j)
        // is guaranteed <= floor(U_j / q_j) for all q_j >= 1.
        const fallback=lowers.length?
          reduceBounds(lowers.map(x=>x.expr),true):
          reduceBounds(uppers.map(x=>x.q===1n?x.expr:minimum(zero,x.expr)),false);
        if(loHasBase&&lowers.length){
          chosen=fallback;
        }else{
          let ok=yes;
          for(const {expr} of lowers)ok=both(ok,operation("gte","bool",b,expr));
          for(const {q,expr} of uppers)ok=both(ok,operation("lte","bool",scale(b,q),expr));
          chosen=conditional(ok,b,fallback);
        }
      }else{
        // Symmetric: all upper bounds have q = 1; lower bounds may have p > 1.
        const fallback=uppers.length?
          reduceBounds(uppers.map(x=>x.expr),false):
          reduceBounds(lowers.map(x=>x.p===1n?x.expr:maximum(zero,x.expr)),true);
        if(hiHasBase&&uppers.length){
          chosen=fallback;
        }else{
          let ok=yes;
          for(const {p,expr} of lowers)ok=both(ok,operation("gte","bool",scale(b,p),expr));
          for(const {expr} of uppers)ok=both(ok,operation("lte","bool",b,expr));
          chosen=conditional(ok,b,fallback);
        }
      }
      solved[varIdx]=boundary(chosen);
    }

    for(let i=0;i<k;i++)values.set(local[i].field.name,solved[i]);
  }

  if(values.size)return values;
}

// --- Merged from src/native-constructive-linear.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Construct integer product witnesses from coupled affine linear equalities
// and inequalities via unimodular Bezout-Hermite Diophantine reduction,
// exact unit-pivot Fourier-Motzkin elimination, and division-free
// back-substitution (including one-sided unbounded scaled witnesses).
// The ordinary typed isolator owns arithmetic normalization. This module
// only schedules exact integer projection; it is NOT a proof authority.

function gcdBigInt(a,b){
  a=a<0n?-a:a;b=b<0n?-b:b;
  while(b){const r=a%b;a=b;b=r;}
  return a;
}
function extGcdBigInt(a,b){
  // Returns {g, u, v} with g >= 0 and u*a + v*b === g
  let oldR=a,r=b,oldS=1n,s=0n,oldT=0n,t=1n;
  while(r!==0n){
    const q=oldR/r;
    [oldR,r]=[r,oldR-q*r];
    [oldS,s]=[s,oldS-q*s];
    [oldT,t]=[t,oldT-q*t];
  }
  if(oldR<0n)return {g:-oldR,u:-oldS,v:-oldT};
  return {g:oldR,u:oldS,v:oldT};
}
function floorDivBigInt(a,b){
  const q=a/b,r=a%b;
  return r<0n?q-1n:q;
}

export function nativeLinearProduct({fields,entries,base,isolate,preserveBaseline=true}){
  if(fields.length<2)return;
  // Never invoke the graph interner during ES module initialization.
  const share=node=>shareNativeExpressionRoots([node])[0];
  const literal=value=>share({op:"literal",type:"int",value:String(value)});
  const zero=literal(0),one=literal(1);
  const integer=node=>node.op==="literal"&&node.type==="int";
  const operation=(op,type,...args)=>share({op,type,args});
  const neg=value=>integer(value)?literal(-BigInt(value.value)):
    value.op==="neg"?value.args[0]:operation("neg","int",value);
  const add=(a,b)=>integer(a)&&integer(b)?literal(BigInt(a.value)+BigInt(b.value)):
    a===zero?b:b===zero?a:operation("add","int",a,b);
  const sub=(a,b)=>integer(a)&&integer(b)?literal(BigInt(a.value)-BigInt(b.value)):
    b===zero?a:a===zero?neg(b):operation("sub","int",a,b);
  const scale=(value,k)=>k===0n?zero:k===1n?value:k===-1n?neg(value):
    integer(value)?literal(BigInt(value.value)*k):operation("mul","int",literal(k),value);
  const minimum=(a,b)=>a===b?a:integer(a)&&integer(b)?
    (BigInt(a.value)<=BigInt(b.value)?a:b):
    operation("if","int",operation("lte","bool",a,b),a,b);
  const maximum=(a,b)=>a===b?a:integer(a)&&integer(b)?
    (BigInt(a.value)>=BigInt(b.value)?a:b):
    operation("if","int",operation("gte","bool",a,b),a,b);
  const reduce=(list,combine)=>{
    let cur=list.slice();
    while(cur.length>1){
      const next=[];
      for(let i=0;i<cur.length;i+=2)next.push(i+1<cur.length?combine(cur[i],cur[i+1]):cur[i]);
      cur=next;
    }
    return cur[0];
  };

  // Lightweight affine collector: combines identical additive atoms and folds
  // bounded integer constants without expanding nonlinear or branching nodes.
  function simplifyAffine(root){
    const atoms=new Map();
    let constant=0n,steps=0,aborted=false;
    function collect(node,mult){
      if(aborted||++steps>256){aborted=true;return;}
      if(integer(node)){
        if(node.value.length>128){aborted=true;return;}
        constant+=BigInt(node.value)*mult;
        return;
      }
      if(node.type==="int"&&node.op==="neg"){collect(node.args[0],-mult);return;}
      if(node.type==="int"&&node.op==="add"){collect(node.args[0],mult);collect(node.args[1],mult);return;}
      if(node.type==="int"&&node.op==="sub"){collect(node.args[0],mult);collect(node.args[1],-mult);return;}
      if(node.type==="int"&&node.op==="mul"){
        const [a,b]=node.args;
        if(integer(a)&&a.value.length<=128){collect(b,mult*BigInt(a.value));return;}
        if(integer(b)&&b.value.length<=128){collect(a,mult*BigInt(b.value));return;}
      }
      const key=nativeExpressionObjectHash(node);
      const prev=atoms.get(key);
      if(prev)prev.coeff+=mult;
      else atoms.set(key,{node:share(node),coeff:mult});
    }
    collect(root,1n);
    if(aborted)return share(root);
    const terms=[];
    for(const {node,coeff} of atoms.values()){
      if(coeff===0n)continue;
      terms.push({node,coeff});
    }
    if(!terms.length)return literal(constant);
    let acc=null;
    terms.sort((a,b)=>(b.coeff>0n?1:0)-(a.coeff>0n?1:0));
    for(const {node,coeff} of terms){
      if(acc===null){
        acc=scale(node,coeff);
      }else if(coeff>0n){
        acc=add(acc,scale(node,coeff));
      }else{
        acc=sub(acc,scale(node,-coeff));
      }
    }
    if(constant>0n)acc=add(acc,literal(constant));
    else if(constant<0n)acc=sub(acc,literal(-constant));
    return share(acc);
  }

  const indices=new Map(fields.map((f,i)=>[f.name,i])),parent=fields.map((_,i)=>i);
  function findRoot(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  const relevant=[];
  for(const entry of entries){
    const coordinates=[...entry.deps].filter(name=>indices.has(name)).map(name=>indices.get(name));
    if(!coordinates.length)continue;
    for(let i=1;i<coordinates.length;i++)parent[findRoot(coordinates[i])]=findRoot(coordinates[0]);
    relevant.push({...entry,coordinates});
  }
  const components=new Map();
  for(const [i,field] of fields.entries()){
    const key=findRoot(i);
    let group=components.get(key);
    if(!group){group={fields:[],entries:[]};components.set(key,group);}
    group.fields.push({field,index:i});
  }
  for(const entry of relevant)components.get(findRoot(entry.coordinates[0])).entries.push(entry);

  const values=new Map();
  const MAX_VARS=16,MAX_ROWS=128,MAX_DIOPH_STEPS=32;
  const dummyName="$__gs_linear_gcd_dummy",dummyVar={op:"var",type:"int",name:dummyName};

  for(const component of components.values()){
    const local=component.fields,rawRows=component.entries;
    if(local.length<2||local.length>MAX_VARS||local.some(({field})=>field.type!=="int")||
      !rawRows.some(e=>!e.contract&&e.coordinates.length>1)||
      rawRows.some(e=>e.guard.op!=="literal"||e.guard.value!==true))continue;

    const localSet=new Set(local.map(({field})=>field.name));
    const localBaseIndex=new Map(local.map(({field,index})=>[field.name,index]));
    const dependencies=expr=>{
      const set=new Set();
      mapNativeExpressionGraph([expr],node=>{
        if(node.op==="var"&&localSet.has(node.name))set.add(node.name);
      });
      return set;
    };

    // Exact division of an affine expression by positive BigInt g without a div operator:
    // if every non-constant atom coefficient is divisible by g:
    //   mode="exact": requires constant % g === 0n (else returns "infeasible")
    //   mode="floor": divides each atom by g and takes floorDivBigInt(constant, g)
    //   mode="ceil":  divides each atom by g and takes -floorDivBigInt(-constant, g)
    function exactAffineDiv(expr,g,mode){
      if(g<=1n)return simplifyAffine(expr);
      const atoms=new Map();
      let constant=0n,steps=0,aborted=false;
      function collect(node,mult){
        if(aborted||++steps>128){aborted=true;return;}
        if(integer(node)){
          if(node.value.length>128){aborted=true;return;}
          constant+=BigInt(node.value)*mult;
          return;
        }
        if(node.type==="int"&&node.op==="neg"){collect(node.args[0],-mult);return;}
        if(node.type==="int"&&node.op==="add"){collect(node.args[0],mult);collect(node.args[1],mult);return;}
        if(node.type==="int"&&node.op==="sub"){collect(node.args[0],mult);collect(node.args[1],-mult);return;}
        if(node.type==="int"&&node.op==="mul"){
          const [a,b]=node.args;
          if(integer(a)&&a.value.length<=128){collect(b,mult*BigInt(a.value));return;}
          if(integer(b)&&b.value.length<=128){collect(a,mult*BigInt(b.value));return;}
        }
        const key=nativeExpressionObjectHash(node);
        const prev=atoms.get(key);
        if(prev)prev.coeff+=mult;
        else atoms.set(key,{node:share(node),coeff:mult});
      }
      collect(expr,1n);
      if(aborted)return null;
      const terms=[];
      for(const {node,coeff} of atoms.values()){
        if(coeff===0n)continue;
        if(coeff%g!==0n)return null;
        terms.push({node,coeff:coeff/g});
      }
      let qConst;
      if(mode==="exact"){
        if(constant%g!==0n)return "infeasible";
        qConst=constant/g;
      }else if(mode==="floor"){
        qConst=floorDivBigInt(constant,g);
      }else{
        qConst=-floorDivBigInt(-constant,g);
      }
      if(!terms.length)return literal(qConst);
      terms.sort((a,b)=>(b.coeff>0n?1:0)-(a.coeff>0n?1:0));
      let acc=null;
      for(const {node,coeff} of terms){
        if(acc===null)acc=scale(node,coeff);
        else if(coeff>0n)acc=add(acc,scale(node,coeff));
        else acc=sub(acc,scale(node,-coeff));
      }
      if(qConst>0n)acc=add(acc,literal(qConst));
      else if(qConst<0n)acc=sub(acc,literal(-qConst));
      return share(acc);
    }

    function reduceIneqRow(coeffs,rhs){
      for(const [k,v] of coeffs)if(v===0n)coeffs.delete(k);
      rhs=simplifyAffine(rhs);
      if(!coeffs.size){
        if(integer(rhs)&&BigInt(rhs.value)<0n)return "infeasible";
        return null;
      }
      let g=0n;
      for(const v of coeffs.values()){g=gcdBigInt(g,v);if(g===1n)break;}
      if(g>1n){
        const divRhs=exactAffineDiv(rhs,g,"floor");
        if(divRhs&&divRhs!=="infeasible"){
          const next=new Map();
          for(const [k,v] of coeffs)next.set(k,v/g);
          return {coeffs:next,rhs:divRhs};
        }
        const scaled=isolate({op:"lte",type:"bool",args:[operation("mul","int",literal(g),dummyVar),rhs]},dummyName);
        if(scaled?.kind==="upper"){
          const next=new Map();
          for(const [k,v] of coeffs)next.set(k,v/g);
          return {coeffs:next,rhs:simplifyAffine(scaled.expression)};
        }
      }
      return {coeffs,rhs};
    }

    function reduceEqRow(coeffs,rhs){
      for(const [k,v] of coeffs)if(v===0n)coeffs.delete(k);
      rhs=simplifyAffine(rhs);
      if(!coeffs.size){
        if(integer(rhs)&&BigInt(rhs.value)!==0n)return "infeasible";
        return null;
      }
      let g=0n;
      for(const v of coeffs.values()){g=gcdBigInt(g,v);if(g===1n)break;}
      if(g>1n){
        const divRhs=exactAffineDiv(rhs,g,"exact");
        if(divRhs==="infeasible")return "infeasible";
        if(divRhs){
          const next=new Map();
          for(const [k,v] of coeffs)next.set(k,v/g);
          return {coeffs:next,rhs:divRhs};
        }
        const scaled=isolate({op:"eq",type:"bool",args:[operation("mul","int",literal(g),dummyVar),rhs]},dummyName);
        if(scaled?.kind==="exact"){
          const next=new Map();
          for(const [k,v] of coeffs)next.set(k,v/g);
          return {coeffs:next,rhs:simplifyAffine(scaled.expression)};
        }
        return "unsupported";
      }
      return {coeffs,rhs};
    }

    function rowKey(row){
      const parts=[...row.coeffs.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+":"+v).join(",");
      return parts+"<="+nativeExpressionObjectHash(row.rhs);
    }

    // Split an affine expression into (non-constant base node hash, BigInt constant).
    // Returns null if too large or malformed. Used to prune parallel dominated rows:
    //   c.x <= E + k1  and  c.x <= E + k2  with k1 <= k2  ==>  keep only k1.
    function rhsBaseAndConst(expr){
      const atoms=new Map();
      let constant=0n,steps=0,aborted=false;
      function collect(node,mult){
        if(aborted||++steps>64){aborted=true;return;}
        if(integer(node)){
          if(node.value.length>128){aborted=true;return;}
          constant+=BigInt(node.value)*mult;
          return;
        }
        if(node.type==="int"&&node.op==="neg"){collect(node.args[0],-mult);return;}
        if(node.type==="int"&&node.op==="add"){collect(node.args[0],mult);collect(node.args[1],mult);return;}
        if(node.type==="int"&&node.op==="sub"){collect(node.args[0],mult);collect(node.args[1],-mult);return;}
        if(node.type==="int"&&node.op==="mul"){
          const [a,b]=node.args;
          if(integer(a)&&a.value.length<=128){collect(b,mult*BigInt(a.value));return;}
          if(integer(b)&&b.value.length<=128){collect(a,mult*BigInt(b.value));return;}
        }
        const key=nativeExpressionObjectHash(node);
        atoms.set(key,(atoms.get(key)??0n)+mult);
      }
      collect(expr,1n);
      if(aborted)return null;
      const baseParts=[];
      for(const [k,v] of atoms)if(v!==0n)baseParts.push(k+":"+v);
      baseParts.sort();
      return {baseKey:baseParts.join(";"),constant};
    }

    function pruneDominated(rows){
      const best=new Map();
      const kept=[];
      for(const row of rows){
        const bc=rhsBaseAndConst(row.rhs);
        if(!bc){kept.push(row);continue;}
        const cPart=[...row.coeffs.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+":"+v).join(",");
        const gKey=cPart+"|"+bc.baseKey;
        const prev=best.get(gKey);
        if(!prev){
          best.set(gKey,{index:kept.length,constant:bc.constant});
          kept.push(row);
        }else if(bc.constant<prev.constant){
          prev.constant=bc.constant;
          kept[prev.index]=row;
        }
      }
      return kept;
    }

    function extractAffine(L,R){
      let diff=sub(L,R);
      const coeffs=new Map();
      for(;;){
        const deps=[...dependencies(diff)];
        if(!deps.length)break;
        const v=deps[0];
        const form=isolate({op:"eq",type:"bool",args:[diff,zero]},v,{affine:true});
        if(!form?.coefficient||dependencies(form.expression).has(v))return null;
        coeffs.set(v,(coeffs.get(v)??0n)+form.coefficient);
        diff=neg(form.expression);
      }
      if(dependencies(diff).size)return null;
      return {coeffs,rhs:neg(diff)};
    }

    const eqRows=[],ineqRows=[],neRows=[],seenKeys=new Set();
    let supported=true,infeasible=false;
    function reduceNeRow(coeffs,rhs){
      for(const [k,v] of coeffs)if(v===0n)coeffs.delete(k);
      rhs=simplifyAffine(rhs);
      if(!coeffs.size){
        if(integer(rhs)&&BigInt(rhs.value)===0n)return "infeasible";
        return null;
      }
      let g=0n;
      for(const v of coeffs.values()){g=gcdBigInt(g,v);if(g===1n)break;}
      if(g>1n){
        const divRhs=exactAffineDiv(rhs,g,"exact");
        if(divRhs==="infeasible")return null; // g*(...) != rhs is tautologically true
        if(divRhs){
          const next=new Map();
          for(const [k,v] of coeffs)next.set(k,v/g);
          return {coeffs:next,rhs:divRhs};
        }
      }
      return {coeffs,rhs};
    }
    const coeffSig=m=>[...m.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+":"+v).join(",");
    const negCoeffSig=m=>[...m.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+":"+(-v)).join(",");
    function tightenWithNe(ineqList,neList){
      if(!neList.length||!ineqList.length)return {ineqs:ineqList,nes:neList};
      let curIneq=ineqList.slice(),curNe=neList.slice();
      for(let pass=0;pass<4&&curNe.length&&curIneq.length;pass++){
        let changed=false;
        const satNe=new Set();
        for(let ni=0;ni<curNe.length;ni++){
          const nr=curNe[ni];
          const pSig=coeffSig(nr.coeffs),nSig=negCoeffSig(nr.coeffs);
          for(let ii=0;ii<curIneq.length;ii++){
            const ir=curIneq[ii];
            if(!ir)continue;
            const iSig=coeffSig(ir.coeffs);
            if(iSig===pSig){
              const diff=simplifyAffine(sub(ir.rhs,nr.rhs));
              if(integer(diff)&&BigInt(diff.value)===0n){
                const tight=reduceIneqRow(new Map(ir.coeffs),sub(ir.rhs,one));
                if(tight==="infeasible")return "infeasible";
                curIneq[ii]=tight;
                satNe.add(ni);changed=true;
              }
            }else if(iSig===nSig){
              const sum=simplifyAffine(add(ir.rhs,nr.rhs));
              if(integer(sum)&&BigInt(sum.value)===0n){
                const tight=reduceIneqRow(new Map(ir.coeffs),sub(ir.rhs,one));
                if(tight==="infeasible")return "infeasible";
                curIneq[ii]=tight;
                satNe.add(ni);changed=true;
              }
            }
          }
        }
        if(!changed)break;
        curIneq=curIneq.filter(Boolean);
        curNe=curNe.filter((_,idx)=>!satNe.has(idx));
      }
      return {ineqs:curIneq,nes:curNe};
    }

    for(const entry of rawRows){
      const pred=entry.predicate;
      if(!["lte","lt","gte","gt","eq","ne"].includes(pred.op)||pred.args?.length!==2||
        pred.args.some(a=>a.type!=="int")){supported=false;break;}
      if(["eq","lte","gte"].includes(pred.op)&&
        nativeExpressionObjectHash(pred.args[0])===nativeExpressionObjectHash(pred.args[1]))continue;
      if(pred.op==="ne"&&
        nativeExpressionObjectHash(pred.args[0])===nativeExpressionObjectHash(pred.args[1])){infeasible=true;break;}
      const [a,b]=pred.args;
      if(pred.op==="eq"){
        const aff=extractAffine(a,b);
        if(!aff){supported=false;break;}
        const reduced=reduceEqRow(aff.coeffs,aff.rhs);
        if(reduced==="infeasible"){infeasible=true;break;}
        if(reduced==="unsupported"){supported=false;break;}
        if(reduced)eqRows.push(reduced);
        continue;
      }
      if(pred.op==="ne"){
        const aff=extractAffine(a,b);
        if(!aff){supported=false;break;}
        const reduced=reduceNeRow(aff.coeffs,aff.rhs);
        if(reduced==="infeasible"){infeasible=true;break;}
        if(reduced)neRows.push(reduced);
        continue;
      }
      const [L,R]=pred.op==="lte"?[a,b]:
        pred.op==="lt"?[add(a,one),b]:
        pred.op==="gte"?[b,a]:
        [add(b,one),a];
      const aff=extractAffine(L,R);
      if(!aff){supported=false;break;}
      const reduced=reduceIneqRow(aff.coeffs,aff.rhs);
      if(reduced==="infeasible"){infeasible=true;break;}
      if(!reduced)continue;
      const key=rowKey(reduced);
      if(!seenKeys.has(key)){seenKeys.add(key);ineqRows.push(reduced);}
    }
    if(!supported||infeasible||(!eqRows.length&&!ineqRows.length&&!neRows.length))continue;

    // Tighten inequalities using matching disequalities before anti-parallel promotion.
    let activeNeInit=neRows.slice();
    if(activeNeInit.length&&ineqRows.length){
      const t=tightenWithNe(ineqRows,activeNeInit);
      if(t==="infeasible")continue;
      ineqRows.length=0;for(const r of t.ineqs)ineqRows.push(r);
      activeNeInit=t.nes;
    }

    // Promote anti-parallel tight inequality pairs (c.x <= E and -c.x <= -E) to
    // exact equalities c.x == E before Phase 1, and catch constant contradictions.
    if(ineqRows.length>=2){
      const byNegCoeffs=new Map();
      const promoted=new Set();
      for(let i=0;i<ineqRows.length;i++){
        const sig=coeffSig(ineqRows[i].coeffs);
        if(!byNegCoeffs.has(sig))byNegCoeffs.set(sig,[]);
        byNegCoeffs.get(sig).push(i);
      }
      for(let i=0;i<ineqRows.length;i++){
        if(promoted.has(i))continue;
        const mates=byNegCoeffs.get(negCoeffSig(ineqRows[i].coeffs));
        if(!mates)continue;
        for(const j of mates){
          if(j<=i||promoted.has(j))continue;
          const sumRhs=simplifyAffine(add(ineqRows[i].rhs,ineqRows[j].rhs));
          if(integer(sumRhs)){
            const sv=BigInt(sumRhs.value);
            if(sv<0n){infeasible=true;break;}
            if(sv===0n){
              const eq=reduceEqRow(new Map(ineqRows[i].coeffs),ineqRows[i].rhs);
              if(eq==="infeasible"){infeasible=true;break;}
              if(eq&&eq!=="unsupported"){
                eqRows.push(eq);
                promoted.add(i);promoted.add(j);
                break;
              }
            }
          }
        }
        if(infeasible)break;
      }
      if(infeasible)continue;
      if(promoted.size){
        const kept=ineqRows.filter((_,idx)=>!promoted.has(idx));
        ineqRows.length=0;
        for(const r of kept)ineqRows.push(r);
      }
    }

    // Phase 1: Unimodular Bezout-Hermite Diophantine reduction for exact equalities.
    // Every substitution is an exact integer ring map without division.
    const activeVars=new Set(local.map(({field})=>field.name));
    // Track how each eliminated/transformed variable is expressed in terms of later vars:
    // list of {target, coeffs: Map(var -> BigInt), rhs: Expr}
    const backSubst=[];
    let freshId=0,diophSteps=0,diophOk=true;

    function substInRow(row,varName,subCoeffs,subRhs){
      const c=row.coeffs.get(varName);
      if(!c)return row;
      const coeffs=new Map(row.coeffs);
      coeffs.delete(varName);
      for(const [u,cu] of subCoeffs)coeffs.set(u,(coeffs.get(u)??0n)+c*cu);
      const rhs=simplifyAffine(sub(row.rhs,scale(subRhs,c)));
      return {coeffs,rhs};
    }

    let curEqs=eqRows.slice(),curIneqs=ineqRows.slice(),curNes=activeNeInit.slice();
    while(curEqs.length&&diophOk){
      if(++diophSteps>MAX_DIOPH_STEPS){diophOk=false;break;}
      // Normalize and pick an equation with a unit coefficient if available.
      const nextEqs=[];
      for(const eq of curEqs){
        const r=reduceEqRow(new Map(eq.coeffs),eq.rhs);
        if(r==="infeasible"||r==="unsupported"){diophOk=false;break;}
        if(r)nextEqs.push(r);
      }
      if(!diophOk)break;
      curEqs=nextEqs;
      if(!curEqs.length)break;

      // Look for any equation with a unit coefficient +-1 (prefer shortest row,
      // then lowest total variable degree across active equations + inequalities).
      let pivotIdx=-1,pivotVar=null,pivotCoeff=0n,pivotSize=Infinity,pivotDeg=Infinity;
      const eqDeg=new Map();
      for(const r of curEqs)for(const v of r.coeffs.keys())eqDeg.set(v,(eqDeg.get(v)??0)+1);
      for(const r of curIneqs)for(const v of r.coeffs.keys())eqDeg.set(v,(eqDeg.get(v)??0)+1);
      for(let i=0;i<curEqs.length;i++){
        const sz=curEqs[i].coeffs.size;
        for(const [v,c] of curEqs[i].coeffs){
          if(c===1n||c===-1n){
            const dg=eqDeg.get(v)??0;
            if(sz<pivotSize||(sz===pivotSize&&dg<pivotDeg)){
              pivotIdx=i;pivotVar=v;pivotCoeff=c;pivotSize=sz;pivotDeg=dg;
            }
          }
        }
      }

      if(pivotIdx!==-1){
        // Exact elimination: pivotVar = pivotCoeff * (rhs - sum_{u!=v} c_u * u)
        const eq=curEqs.splice(pivotIdx,1)[0];
        const subCoeffs=new Map();
        for(const [u,cu] of eq.coeffs)if(u!==pivotVar)subCoeffs.set(u,-pivotCoeff*cu);
        const subRhs=simplifyAffine(scale(eq.rhs,pivotCoeff));
        backSubst.push({target:pivotVar,coeffs:subCoeffs,rhs:subRhs});
        activeVars.delete(pivotVar);
        curEqs=curEqs.map(r=>substInRow(r,pivotVar,subCoeffs,subRhs));
        const rebuilt=[];
        const rk=new Set();
        for(const r of curIneqs){
          const sr=substInRow(r,pivotVar,subCoeffs,subRhs);
          const rr=reduceIneqRow(sr.coeffs,sr.rhs);
          if(rr==="infeasible"){diophOk=false;break;}
          if(!rr)continue;
          const k=rowKey(rr);
          if(!rk.has(k)){rk.add(k);rebuilt.push(rr);}
        }
        curIneqs=rebuilt;
        if(diophOk&&curNes.length){
          const rebuiltNe=[];
          for(const r of curNes){
            const sr=substInRow(r,pivotVar,subCoeffs,subRhs);
            const rr=reduceNeRow(sr.coeffs,sr.rhs);
            if(rr==="infeasible"){diophOk=false;break;}
            if(rr)rebuiltNe.push(rr);
          }
          curNes=rebuiltNe;
        }
        continue;
      }

      // No unit coefficient in any equation: scan all equations with >= 2 variables
      // and perform a unimodular Bezout step on the best pair ranked by
      // (gcd, degSum, |c1|+|c2|).
      let bestPair=null;
      for(const eq of curEqs){
        const entriesArr=[...eq.coeffs.entries()];
        if(entriesArr.length<2)continue;
        for(let i=0;i<entriesArr.length;i++){
          for(let j=i+1;j<entriesArr.length;j++){
            const [v1,c1]=entriesArr[i],[v2,c2]=entriesArr[j];
            const g=gcdBigInt(c1,c2);
            const a1=c1<0n?-c1:c1,a2=c2<0n?-c2:c2;
            const degSum=(eqDeg.get(v1)??0)+(eqDeg.get(v2)??0);
            const score=a1+a2;
            if(!bestPair||g<bestPair.g||(g===bestPair.g&&(degSum<bestPair.degSum||(degSum===bestPair.degSum&&score<bestPair.score)))){
              bestPair={v1,c1,v2,c2,g,degSum,score};
            }
          }
        }
      }
      if(!bestPair){diophOk=false;break;} // single var with |c|>=2 and non-divisible rhs
      const {v1,c1,v2,c2,g}=bestPair;
      const a=c1/g,b=c2/g;
      const {u,v:w}=extGcdBigInt(a,b); // u*a + w*b === 1
      const sVar="$__gs_ds_"+(++freshId),kVar="$__gs_dk_"+(++freshId);
      // Unimodular change of variables (det = -(u*a + w*b) = -1):
      //   v1 = u*s + b*k
      //   v2 = w*s - a*k
      // Then c1*v1 + c2*v2 = g*(a*v1 + b*v2) = g*s.
      const sub1=new Map([[sVar,u],[kVar,b]]);
      const sub2=new Map([[sVar,w],[kVar,-a]]);
      backSubst.push({target:v1,coeffs:sub1,rhs:zero});
      backSubst.push({target:v2,coeffs:sub2,rhs:zero});
      activeVars.delete(v1);activeVars.delete(v2);
      activeVars.add(sVar);activeVars.add(kVar);
      if(activeVars.size>MAX_VARS+4){diophOk=false;break;}
      curEqs=curEqs.map(r=>substInRow(substInRow(r,v1,sub1,zero),v2,sub2,zero));
      const rebuilt=[],rk=new Set();
      for(const r of curIneqs){
        const sr=substInRow(substInRow(r,v1,sub1,zero),v2,sub2,zero);
        const rr=reduceIneqRow(sr.coeffs,sr.rhs);
        if(rr==="infeasible"){diophOk=false;break;}
        if(!rr)continue;
        const k=rowKey(rr);
        if(!rk.has(k)){rk.add(k);rebuilt.push(rr);}
      }
      curIneqs=rebuilt;
      if(diophOk&&curNes.length){
        const rebuiltNe=[];
        for(const r of curNes){
          const sr=substInRow(substInRow(r,v1,sub1,zero),v2,sub2,zero);
          const rr=reduceNeRow(sr.coeffs,sr.rhs);
          if(rr==="infeasible"){diophOk=false;break;}
          if(rr)rebuiltNe.push(rr);
        }
        curNes=rebuiltNe;
      }
    }
    if(!diophOk)continue;

    // Re-tighten inequalities with any residual disequalities after Phase 1 elimination.
    if(curNes.length&&curIneqs.length){
      const t=tightenWithNe(curIneqs,curNes);
      if(t==="infeasible")continue;
      curIneqs=t.ineqs;curNes=t.nes;
    }

    // Phase 2: Symbolic Fourier-Motzkin elimination over remaining activeVars.
    // Record both elimination steps and unimodular Bezout substitutions in ONE
    // unified trace so LIFO Phase 3 always resolves variables in dependency order.
    let currentRows=pruneDominated(curIneqs);
    let activeNes=curNes.slice();
    const trace=[];
    let eliminatedOk=true,unimodSteps=0;

    while(activeVars.size>1){
      let best=null;
      for(const v of activeVars){
        const pos=[],negRows=[],zeroRows=[];
        for(const r of currentRows){
          const c=r.coeffs.get(v)??0n;
          if(c>0n)pos.push(r);
          else if(c<0n)negRows.push(r);
          else zeroRows.push(r);
        }
        const posUnit=pos.every(r=>r.coeffs.get(v)===1n);
        const negUnit=negRows.every(r=>r.coeffs.get(v)===-1n);
        if(!posUnit&&!negUnit)continue;
        const tier=posUnit&&negUnit?0:1;
        const cost=pos.length*negRows.length;
        const deg=pos.length+negRows.length;
        if(!best||tier<best.tier||(tier===best.tier&&(cost<best.cost||(cost===best.cost&&deg<best.deg)))){
          best={v,pos,neg:negRows,zero:zeroRows,tier,cost,deg};
        }
      }
      if(!best){
        let bestPair=null;
        if(unimodSteps<8){
          const varDeg=new Map();
          for(const r of currentRows){
            for(const v of r.coeffs.keys())varDeg.set(v,(varDeg.get(v)??0)+1);
          }
          for(const r of currentRows){
            if(r.coeffs.size<2)continue;
            const arr=[...r.coeffs.entries()];
            for(let i=0;i<arr.length;i++){
              for(let j=i+1;j<arr.length;j++){
                const [v1,c1]=arr[i],[v2,c2]=arr[j];
                const a1=c1<0n?-c1:c1,a2=c2<0n?-c2:c2;
                if(a1<2n||a2<2n)continue;
                const d=gcdBigInt(a1,a2);
                if(d>=a1&&d>=a2)continue;
                // Prefer pairs involving free / lower-degree variables to avoid
                // coupling extra bound rows into the Bezout substitution.
                const degSum=(varDeg.get(v1)??0)+(varDeg.get(v2)??0);
                const score=a1+a2;
                if(!bestPair||d<bestPair.d||(d===bestPair.d&&(degSum<bestPair.degSum||(degSum===bestPair.degSum&&score<bestPair.score)))){
                  bestPair={v1,c1,v2,c2,d,degSum,score};
                }
              }
            }
          }
        }
        if(!bestPair){eliminatedOk=false;break;}
        unimodSteps++;
        const {v1,c1,v2,c2,d}=bestPair;
        const a=c1/d,b=c2/d;
        const {u,v:w}=extGcdBigInt(a,b);
        const sVar="$__gs_us_"+(++freshId),kVar="$__gs_uk_"+(++freshId);
        const sub1=new Map([[sVar,u],[kVar,b]]);
        const sub2=new Map([[sVar,w],[kVar,-a]]);
        trace.push({kind:"subst",target:v1,coeffs:sub1,rhs:zero});
        trace.push({kind:"subst",target:v2,coeffs:sub2,rhs:zero});
        activeVars.delete(v1);activeVars.delete(v2);
        activeVars.add(sVar);activeVars.add(kVar);
        const rebuilt=[],rk=new Set();
        for(const r of currentRows){
          const sr=substInRow(substInRow(r,v1,sub1,zero),v2,sub2,zero);
          const rr=reduceIneqRow(sr.coeffs,sr.rhs);
          if(rr==="infeasible"){eliminatedOk=false;break;}
          if(!rr)continue;
          const k=rowKey(rr);
          if(!rk.has(k)){rk.add(k);rebuilt.push(rr);}
        }
        if(!eliminatedOk)break;
        if(activeNes.length){
          const rebuiltNe=[];
          for(const r of activeNes){
            const sr=substInRow(substInRow(r,v1,sub1,zero),v2,sub2,zero);
            const rr=reduceNeRow(sr.coeffs,sr.rhs);
            if(rr==="infeasible"){eliminatedOk=false;break;}
            if(rr)rebuiltNe.push(rr);
          }
          if(!eliminatedOk)break;
          activeNes=rebuiltNe;
        }
        currentRows=pruneDominated(rebuilt);
        continue;
      }
      const {v,pos,neg:negRows,zero:zeroRows}=best;
      const nextRows=zeroRows.slice();
      const nextKeys=new Set(nextRows.map(rowKey));
      for(const p of pos){
        const b=p.coeffs.get(v);
        for(const q of negRows){
          const a=-q.coeffs.get(v);
          const coeffs=new Map();
          for(const [u,cu] of p.coeffs)if(u!==v)coeffs.set(u,(coeffs.get(u)??0n)+a*cu);
          for(const [u,cu] of q.coeffs)if(u!==v)coeffs.set(u,(coeffs.get(u)??0n)+b*cu);
          const rhs=add(scale(p.rhs,a),scale(q.rhs,b));
          const reduced=reduceIneqRow(coeffs,rhs);
          if(reduced==="infeasible"){eliminatedOk=false;break;}
          if(!reduced)continue;
          const key=rowKey(reduced);
          if(!nextKeys.has(key)){
            nextKeys.add(key);nextRows.push(reduced);
            if(nextRows.length>MAX_ROWS){eliminatedOk=false;break;}
          }
        }
        if(!eliminatedOk)break;
      }
      if(!eliminatedOk)break;
      const vNes=[],restNes=[];
      for(const nr of activeNes){
        if(nr.coeffs.has(v))vNes.push(nr);
        else restNes.push(nr);
      }
      activeNes=restNes;
      trace.push({kind:"elim",v,pos,neg:negRows,nes:vNes});
      activeVars.delete(v);
      currentRows=pruneDominated(nextRows);
    }
    if(!eliminatedOk)continue;

    if(activeVars.size===1){
      const lastVar=[...activeVars][0];
      const lastPos=[],lastNeg=[];
      for(const r of currentRows){
        const c=r.coeffs.get(lastVar)??0n;
        if(c>0n)lastPos.push(r);
        else if(c<0n)lastNeg.push(r);
      }
      trace.push({kind:"elim",v:lastVar,pos:lastPos,neg:lastNeg,nes:activeNes});
    }

    // Phase 3: Unified LIFO back-substitution (interleaving FM eliminations
    // and Phase 2 unimodular substitutions in exact reverse dependency order).
    function solveBackSubst(allowKeepBase){
      const vals=new Map();
      let ok=true,usedScaled=false;
      for(let idx=trace.length-1;idx>=0;idx--){
        const step=trace[idx];
        if(step.kind==="subst"){
          let val=step.rhs;
          for(const [u,cu] of step.coeffs){
            const uv=vals.get(u);
            if(!uv){ok=false;break;}
            val=add(val,scale(uv,cu));
          }
          if(!ok)break;
          vals.set(step.target,simplifyAffine(val));
          continue;
        }
        const {v,pos,neg:negRows}=step;
        const vNode={op:"var",type:"int",name:v};
        const lowers=[],uppers=[],lowerKeys=new Set(),upperKeys=new Set();
        let nonUnitLower=false,nonUnitUpper=false;
        const rawLowerChecks=[],rawUpperChecks=[];

        function substOther(row){
          let sum=zero;
          for(const [u,cu] of row.coeffs){
            if(u===v)continue;
            const uv=vals.get(u);
            if(!uv){ok=false;return zero;}
            sum=add(sum,scale(uv,cu));
          }
          return simplifyAffine(sum);
        }

        for(const p of pos){
          const b=p.coeffs.get(v);
          const boundExpr=simplifyAffine(sub(p.rhs,substOther(p)));
          if(!ok)break;
          if(b===1n){
            const k=nativeExpressionObjectHash(boundExpr);
            if(!upperKeys.has(k)){upperKeys.add(k);uppers.push(boundExpr);}
          }else{
            const divExpr=exactAffineDiv(boundExpr,b,"floor");
            if(divExpr&&divExpr!=="infeasible"){
              const k=nativeExpressionObjectHash(divExpr);
              if(!upperKeys.has(k)){upperKeys.add(k);uppers.push(divExpr);}
            }else{
              const scaled=isolate({op:"lte",type:"bool",args:[operation("mul","int",literal(b),vNode),boundExpr]},v);
              if(scaled?.kind==="upper"){
                const expr=simplifyAffine(scaled.expression);
                const k=nativeExpressionObjectHash(expr);
                if(!upperKeys.has(k)){upperKeys.add(k);uppers.push(expr);}
              }else{
                nonUnitUpper=true;
                rawUpperChecks.push({coeff:b,rhs:boundExpr});
              }
            }
          }
        }
        if(!ok)break;
        for(const q of negRows){
          const a=-q.coeffs.get(v);
          const boundExpr=simplifyAffine(sub(substOther(q),q.rhs));
          if(!ok)break;
          if(a===1n){
            const k=nativeExpressionObjectHash(boundExpr);
            if(!lowerKeys.has(k)){lowerKeys.add(k);lowers.push(boundExpr);}
          }else{
            const divExpr=exactAffineDiv(boundExpr,a,"ceil");
            if(divExpr&&divExpr!=="infeasible"){
              const k=nativeExpressionObjectHash(divExpr);
              if(!lowerKeys.has(k)){lowerKeys.add(k);lowers.push(divExpr);}
            }else{
              const scaled=isolate({op:"gte",type:"bool",args:[operation("mul","int",literal(a),vNode),boundExpr]},v);
              if(scaled?.kind==="lower"){
                const expr=simplifyAffine(scaled.expression);
                const k=nativeExpressionObjectHash(expr);
                if(!lowerKeys.has(k)){lowerKeys.add(k);lowers.push(expr);}
              }else{
                nonUnitLower=true;
                rawLowerChecks.push({coeff:a,rhs:boundExpr});
              }
            }
          }
        }
        if(!ok)break;

        // One-sided unbounded scaled witness theorem:
        // If a*v >= E (a >= 1) and v has NO upper bounds, v = max(E, 0) satisfies a*v >= v >= E.
        // Dually, if b*v <= F (b >= 1) and v has NO lower bounds, v = min(F, 0) satisfies b*v <= v <= F.
        const hasAnyUpper=uppers.length>0||nonUnitUpper;
        const hasAnyLower=lowers.length>0||nonUnitLower;
        if(nonUnitLower&&!hasAnyUpper){
          usedScaled=true;
          const zk=nativeExpressionObjectHash(zero);
          if(!lowerKeys.has(zk)){lowerKeys.add(zk);lowers.push(zero);}
          for(const {rhs} of rawLowerChecks){
            const k=nativeExpressionObjectHash(rhs);
            if(!lowerKeys.has(k)){lowerKeys.add(k);lowers.push(rhs);}
          }
          nonUnitLower=false;
        }else if(nonUnitUpper&&!hasAnyLower){
          usedScaled=true;
          const zk=nativeExpressionObjectHash(zero);
          if(!upperKeys.has(zk)){upperKeys.add(zk);uppers.push(zero);}
          for(const {rhs} of rawUpperChecks){
            const k=nativeExpressionObjectHash(rhs);
            if(!upperKeys.has(k)){upperKeys.add(k);uppers.push(rhs);}
          }
          nonUnitUpper=false;
        }

        const L=lowers.length?reduce(lowers,maximum):null;
        const U=uppers.length?reduce(uppers,minimum):null;
        const isOrig=localBaseIndex.has(v);
        const b0=isOrig?simplifyAffine(base(localBaseIndex.get(v))):zero;
        const keepBase=allowKeepBase&&isOrig;
        let chosen=null;

        if(!nonUnitLower&&!nonUnitUpper){
          if(keepBase){
            chosen=L&&U?minimum(maximum(b0,L),U):L?maximum(b0,L):U?minimum(b0,U):b0;
          }else{
            chosen=L&&U?(lowers.length<=uppers.length?L:U):L?L:U?U:b0;
          }
        }else if(!nonUnitLower&&nonUnitUpper&&L){
          if(keepBase){
            const conds=rawUpperChecks.map(c=>operation("lte","bool",scale(b0,c.coeff),c.rhs));
            if(L)conds.push(operation("gte","bool",b0,L));
            if(U)conds.push(operation("lte","bool",b0,U));
            const okCond=reduce(conds,(x,y)=>operation("and","bool",x,y));
            chosen=operation("if","int",okCond,b0,L);
          }else{
            chosen=L;
          }
        }else if(nonUnitLower&&!nonUnitUpper&&U){
          if(keepBase){
            const conds=rawLowerChecks.map(c=>operation("gte","bool",scale(b0,c.coeff),c.rhs));
            if(L)conds.push(operation("gte","bool",b0,L));
            if(U)conds.push(operation("lte","bool",b0,U));
            const okCond=reduce(conds,(x,y)=>operation("and","bool",x,y));
            chosen=operation("if","int",okCond,b0,U);
          }else{
            chosen=U;
          }
        }else{
          ok=false;break;
        }
        // Unit-Shift Disequality Witness: if residual affine disequalities c*v != E remain on v,
        // shift monotonically by +1 (from L or unbounded) or -1 (from U) whenever c*chosen == E.
        if(step.nes&&step.nes.length){
          if(nonUnitLower||nonUnitUpper){ok=false;break;}
          const activeChecks=[];
          for(const nr of step.nes){
            const c=nr.coeffs.get(v);
            if(!c)continue;
            const rhsExpr=simplifyAffine(sub(nr.rhs,substOther(nr)));
            if(!ok)break;
            const absC=c<0n?-c:c;
            if(absC>1n){
              const divE=exactAffineDiv(rhsExpr,absC,"exact");
              if(divE==="infeasible")continue; // c*v != rhsExpr holds for all integers v
            }
            activeChecks.push({c,rhs:rhsExpr});
          }
          if(!ok)break;
          if(activeChecks.length>2){ok=false;break;}
          if(activeChecks.length){
            const pickedUpper=U&&chosen===U&&!L;
            const pickedUpperOfBoth=U&&L&&chosen===U&&lowers.length>uppers.length;
            const delta=(pickedUpper||pickedUpperOfBoth)?literal(-1n):one;
            let cur=simplifyAffine(chosen);
            for(let stepIdx=0;stepIdx<activeChecks.length;stepIdx++){
              const eqConds=[];
              for(const chk of activeChecks){
                const lhs=simplifyAffine(scale(cur,chk.c));
                const diff=simplifyAffine(sub(lhs,chk.rhs));
                if(integer(diff)){
                  if(BigInt(diff.value)===0n){eqConds.length=0;eqConds.push({op:"literal",type:"bool",value:true});break;}
                  continue;
                }
                eqConds.push(operation("eq","bool",lhs,chk.rhs));
              }
              if(!eqConds.length)break;
              const hit=eqConds.length===1&&eqConds[0].op==="literal"&&eqConds[0].value===true
                ?null
                :reduce(eqConds,(a,b)=>operation("or","bool",a,b));
              const shifted=simplifyAffine(add(cur,delta));
              cur=hit===null?shifted:operation("if","int",hit,shifted,cur);
            }
            chosen=cur;
          }
        }
        vals.set(v,simplifyAffine(chosen));
      }
      return {ok,vals,usedScaled};
    }

    const hadUnimod=backSubst.length>0||trace.some(s=>s.kind==="subst")||neRows.length>0;
    let solved=solveBackSubst(preserveBaseline&&!hadUnimod);
    if(!solved.ok)continue;
    let usedGuard=hadUnimod;
    // When guarded repair hits one-sided scaled bounds (e.g. 2*x + y >= b, x + 2*y >= a),
    // clamping each variable individually explodes verifier branches. Instead guard the
    // branch-minimal witness with a single baseOk predicate (identical baseline preservation).
    if(preserveBaseline&&!hadUnimod&&solved.usedScaled){
      const minimal=solveBackSubst(false);
      if(minimal.ok){solved=minimal;usedGuard=true;}
    }
    const localValues=solved.vals;
    let backOk=true;

    // Replay Phase 1 Diophantine / equality substitutions in reverse LIFO order.
    for(let i=backSubst.length-1;i>=0;i--){
      const {target,coeffs,rhs}=backSubst[i];
      let val=rhs;
      for(const [u,cu] of coeffs){
        const uv=localValues.get(u);
        if(!uv){backOk=false;break;}
        val=add(val,scale(uv,cu));
      }
      if(!backOk)break;
      localValues.set(target,simplifyAffine(val));
    }
    if(!backOk)continue;

    let baseOk=null;
    if(preserveBaseline&&usedGuard){
      const checks=[];
      const evalAtBase=row=>{
        let sum=zero;
        for(const [u,cu] of row.coeffs){
          const idx=localBaseIndex.get(u);
          if(idx===undefined)return null;
          sum=add(sum,scale(simplifyAffine(base(idx)),cu));
        }
        return simplifyAffine(sum);
      };
      for(const r of eqRows){
        const lhs=evalAtBase(r);
        if(lhs)checks.push(operation("eq","bool",lhs,r.rhs));
      }
      for(const r of ineqRows){
        const lhs=evalAtBase(r);
        if(lhs)checks.push(operation("lte","bool",lhs,r.rhs));
      }
      for(const r of neRows){
        const lhs=evalAtBase(r);
        if(lhs)checks.push(operation("ne","bool",lhs,r.rhs));
      }
      if(checks.length)baseOk=reduce(checks,(a,b)=>operation("and","bool",a,b));
    }

    for(const {field,index} of local){
      if(!localValues.has(field.name)){backOk=false;break;}
      const synth=localValues.get(field.name);
      values.set(field.name,baseOk?operation("if","int",baseOk,simplifyAffine(base(index)),synth):synth);
    }
  }

  if(values.size)return values;
}

// --- Merged from src/native-constructive-simplify.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Pure, BigInt-exact algebraic, structural, lattice (min/max), and path-sensitive
// simplifier for synthesized GS expressions. Preserves DAG sharing via
// mapNativeExpressionGraph and shareNativeExpressionRoots. Never alters semantics;
// every simplified candidate is independently verified by src/native-proof.mjs.

const YES={op:"literal",type:"bool",value:true};
const NO={op:"literal",type:"bool",value:false};
const ZERO={op:"literal",type:"int",value:"0"};
const litInt=n=>({op:"literal",type:"int",value:String(n)});
const isIntLit=e=>e?.op==="literal"&&e.type==="int";
const isBoolLit=e=>e?.op==="literal"&&e.type==="bool";
const intVal=e=>BigInt(e.value);
const hash=e=>nativeExpressionObjectHash(e);
const same=(a,b)=>a===b||hash(a)===hash(b);
const _r14_1_opposite={eq:"ne",ne:"eq",lt:"gte",lte:"gt",gt:"lte",gte:"lt"};
const MAX_ENV=32;
const MAX_PATH_VISITS=512;

function evalIntCmp(op,c){
  if(op==="eq")return c===0n;
  if(op==="ne")return c!==0n;
  if(op==="lt")return c<0n;
  if(op==="lte")return c<=0n;
  if(op==="gt")return c>0n;
  if(op==="gte")return c>=0n;
  return undefined;
}

// Recognize integer max(a, b) / min(a, b) encoded as conditional comparisons.
function matchExtremum(node){
  if(!node||node.op!=="if"||node.type!=="int")return null;
  const [c,t,f]=node.args;
  if(!c||!c.args||c.args.length!==2||c.args[0].type!=="int"||c.args[1].type!=="int")return null;
  const [ca,cb]=c.args;
  const sameTF=(same(ca,t)&&same(cb,f));
  const swapTF=(same(ca,f)&&same(cb,t));
  if(!sameTF&&!swapTF)return null;
  if(c.op==="gte"||c.op==="gt")return {kind:sameTF?"max":"min",a:t,b:f};
  if(c.op==="lte"||c.op==="lt")return {kind:sameTF?"min":"max",a:t,b:f};
  return null;
}

function makeExtremum(kind,a,b){
  if(same(a,b))return a;
  if(isIntLit(a)&&isIntLit(b)){
    const va=intVal(a),vb=intVal(b);
    return kind==="max"?(va>=vb?a:b):(va<=vb?a:b);
  }
  return {op:"if",type:"int",args:[{op:kind==="max"?"gte":"lte",type:"bool",args:[a,b]},a,b]};
}

// Flatten associative/commutative/idempotent max/min nests and fold constants.
function simplifyExtremum(kind,t,f){
  const items=[];
  let lit=null,changed=false,count=0;
  const stack=[t,f];
  while(stack.length){
    const cur=stack.pop();
    if(++count>32)return null;
    const m=matchExtremum(cur);
    if(m&&m.kind===kind){
      changed=true;
      stack.push(m.b,m.a);
      continue;
    }
    if(isIntLit(cur)){
      const v=intVal(cur);
      if(lit===null){lit=v;}
      else{
        changed=true;
        lit=kind==="max"?(v>lit?v:lit):(v<lit?v:lit);
      }
      continue;
    }
    items.push(cur);
  }
  const seen=new Set(),unique=[];
  for(const item of items){
    const k=hash(item);
    if(seen.has(k)){changed=true;continue;}
    seen.add(k);
    unique.push(item);
  }
  // Constant-offset dominance: max(E + c1, E + c2) -> E + max(c1, c2), min -> min.
  const dominated=new Set();
  if(unique.length>1&&unique.length<=16){
    for(let i=0;i<unique.length;i++){
      if(dominated.has(i))continue;
      for(let j=i+1;j<unique.length;j++){
        if(dominated.has(j))continue;
        const diff=affineDifference(unique[i],unique[j],32);
        if(diff&&diff.terms.size===0){
          // unique[i] - unique[j] === diff.constant
          const c=diff.constant;
          if(kind==="max"){
            if(c>=0n)dominated.add(j);
            else{dominated.add(i);break;}
          }else{
            if(c<=0n)dominated.add(j);
            else{dominated.add(i);break;}
          }
          changed=true;
        }
      }
    }
  }
  // Lattice absorption: max(a, min(a, b)) -> a, min(a, max(a, b)) -> a.
  const dual=kind==="max"?"min":"max";
  const filtered=[];
  for(let i=0;i<unique.length;i++){
    if(dominated.has(i))continue;
    const item=unique[i];
    const m=matchExtremum(item);
    if(m&&m.kind===dual&&(seen.has(hash(m.a))||seen.has(hash(m.b)))){
      changed=true;
      continue;
    }
    filtered.push(item);
  }
  if(!changed)return null;
  if(lit!==null)filtered.push(litInt(lit));
  if(!filtered.length)return litInt(0n);
  let cur=filtered;
  while(cur.length>1){
    const next=[];
    for(let i=0;i<cur.length;i+=2)next.push(i+1<cur.length?makeExtremum(kind,cur[i],cur[i+1]):cur[i]);
    cur=next;
  }
  return cur[0];
}

// Collect exact affine normal form of an integer expression (bounded to avoid
// blowing up on huge shared graphs; returns null if budget exceeded).
function affineDifference(left,right,limit=64){
  const terms=new Map();
  let constant=0n,steps=0,rawAtoms=0;
  function addTerm(node,scale){
    if(scale===0n)return true;
    if(++steps>limit)return false;
    if(isIntLit(node)){constant+=intVal(node)*scale;rawAtoms++;return true;}
    if(node.op==="neg")return addTerm(node.args[0],-scale);
    if(node.op==="add")return addTerm(node.args[0],scale)&&addTerm(node.args[1],scale);
    if(node.op==="sub")return addTerm(node.args[0],scale)&&addTerm(node.args[1],-scale);
    if(node.op==="mul"){
      const [a,b]=node.args;
      if(isIntLit(a))return addTerm(b,scale*intVal(a));
      if(isIntLit(b))return addTerm(a,scale*intVal(b));
    }
    rawAtoms++;
    const key=hash(node);
    const prev=terms.get(key);
    const next=(prev?prev.coeff:0n)+scale;
    if(next===0n)terms.delete(key);
    else terms.set(key,{node:prev?prev.node:node,coeff:next});
    return true;
  }
  if(!addTerm(left,1n))return null;
  if(right!==null&&!addTerm(right,-1n))return null;
  return {constant,terms,rawAtoms};
}

function simplifyNeg(a){
  if(isIntLit(a))return litInt(-intVal(a));
  if(a.op==="neg")return a.args[0];
  return {op:"neg",type:"int",args:[a]};
}

function scaleAtom(node,coeff){
  if(coeff===0n)return ZERO;
  if(coeff===1n)return node;
  if(coeff===-1n)return simplifyNeg(node);
  return {op:"mul",type:"int",args:[litInt(coeff),node]};
}

function rebuildAffine(form){
  const list=[...form.terms.values()];
  if(!list.length)return litInt(form.constant);
  list.sort((a,b)=>(b.coeff>0n?1:0)-(a.coeff>0n?1:0));
  let acc=null;
  for(const {node,coeff} of list){
    if(acc===null)acc=scaleAtom(node,coeff);
    else if(coeff>0n)acc={op:"add",type:"int",args:[acc,scaleAtom(node,coeff)]};
    else acc={op:"sub",type:"int",args:[acc,scaleAtom(node,-coeff)]};
  }
  if(form.constant>0n)acc={op:"add",type:"int",args:[acc,litInt(form.constant)]};
  else if(form.constant<0n)acc={op:"sub",type:"int",args:[acc,litInt(-form.constant)]};
  return acc;
}

function simplifyNode(node,args){
  if(args===undefined)return node;
  const op=node.op;

  // Structural beta-reductions (record, ints, choice/variant)
  if(op==="field"&&args[0].op==="record"&&args[1].op==="literal"){
    const rec=args[0],name=args[1].value;
    for(let i=0;i<rec.args.length;i+=2)if(rec.args[i].value===name)return rec.args[i+1];
  }
  if(op==="ints_get"&&args[0].op==="ints"&&isIntLit(args[1])){
    const idx=intVal(args[1]),elems=args[0].args;
    if(idx>=0n&&idx<BigInt(elems.length))return elems[Number(idx)];
    return args[2];
  }
  if(op==="ints_len"&&args[0].op==="ints")return litInt(BigInt(args[0].args.length));
  if(op==="is_case"&&args[0].op==="variant"&&args[1].op==="literal"){
    return args[0].args[1].value===args[1].value?YES:NO;
  }
  if(op==="case_get"&&args[0].op==="variant"&&args[1].op==="literal"){
    return args[0].args[1].value===args[1].value?args[0].args[2]:args[2];
  }

  // Integer ring simplifications + bounded affine atom cancellation
  if(node.type==="int"){
    if(op==="neg"){
      if(args[0].op==="if"&&isIntLit(args[0].args[1])&&isIntLit(args[0].args[2])){
        return simplifyNode({op:"if",type:"int",args:[args[0].args[0],litInt(-intVal(args[0].args[1])),litInt(-intVal(args[0].args[2]))]},
          [args[0].args[0],litInt(-intVal(args[0].args[1])),litInt(-intVal(args[0].args[2]))]);
      }
      return simplifyNeg(args[0]);
    }
    if(op==="add"){
      const [a,b]=args;
      if(isIntLit(a)&&isIntLit(b))return litInt(intVal(a)+intVal(b));
      if(isIntLit(a)&&intVal(a)===0n)return b;
      if(isIntLit(b)&&intVal(b)===0n)return a;
      if(b.op==="neg"&&same(a,b.args[0]))return ZERO;
      if(a.op==="neg"&&same(b,a.args[0]))return ZERO;
      if(a.op==="if"&&isIntLit(a.args[1])&&isIntLit(a.args[2])&&isIntLit(b)){
        const bv=intVal(b);
        const t=litInt(intVal(a.args[1])+bv),f=litInt(intVal(a.args[2])+bv);
        return simplifyNode({op:"if",type:"int",args:[a.args[0],t,f]},[a.args[0],t,f]);
      }
      if(b.op==="if"&&isIntLit(b.args[1])&&isIntLit(b.args[2])&&isIntLit(a)){
        const av=intVal(a);
        const t=litInt(av+intVal(b.args[1])),f=litInt(av+intVal(b.args[2]));
        return simplifyNode({op:"if",type:"int",args:[b.args[0],t,f]},[b.args[0],t,f]);
      }
      const form=affineDifference({op:"add",type:"int",args:[a,b]},null,48);
      if(form&&form.terms.size+(form.constant!==0n?1:0)<form.rawAtoms)return rebuildAffine(form);
    }
    if(op==="sub"){
      const [a,b]=args;
      if(isIntLit(a)&&isIntLit(b))return litInt(intVal(a)-intVal(b));
      if(isIntLit(b)&&intVal(b)===0n)return a;
      if(isIntLit(a)&&intVal(a)===0n)return simplifyNeg(b);
      if(same(a,b))return ZERO;
      if(a.op==="if"&&isIntLit(a.args[1])&&isIntLit(a.args[2])&&isIntLit(b)){
        const bv=intVal(b);
        const t=litInt(intVal(a.args[1])-bv),f=litInt(intVal(a.args[2])-bv);
        return simplifyNode({op:"if",type:"int",args:[a.args[0],t,f]},[a.args[0],t,f]);
      }
      if(b.op==="if"&&isIntLit(b.args[1])&&isIntLit(b.args[2])&&isIntLit(a)){
        const av=intVal(a);
        const t=litInt(av-intVal(b.args[1])),f=litInt(av-intVal(b.args[2]));
        return simplifyNode({op:"if",type:"int",args:[b.args[0],t,f]},[b.args[0],t,f]);
      }
      const form=affineDifference(a,b,48);
      if(form&&form.terms.size+(form.constant!==0n?1:0)<form.rawAtoms)return rebuildAffine(form);
    }
    if(op==="mul"){
      const [a,b]=args;
      if(isIntLit(a)&&isIntLit(b))return litInt(intVal(a)*intVal(b));
      if((isIntLit(a)&&intVal(a)===0n)||(isIntLit(b)&&intVal(b)===0n))return ZERO;
      if(isIntLit(a)&&intVal(a)===1n)return b;
      if(isIntLit(b)&&intVal(b)===1n)return a;
      if(isIntLit(a)&&intVal(a)===-1n)return simplifyNeg(b);
      if(isIntLit(b)&&intVal(b)===-1n)return simplifyNeg(a);
      if(a.op==="if"&&isIntLit(a.args[1])&&isIntLit(a.args[2])&&isIntLit(b)){
        const bv=intVal(b);
        const t=litInt(intVal(a.args[1])*bv),f=litInt(intVal(a.args[2])*bv);
        return simplifyNode({op:"if",type:"int",args:[a.args[0],t,f]},[a.args[0],t,f]);
      }
      if(b.op==="if"&&isIntLit(b.args[1])&&isIntLit(b.args[2])&&isIntLit(a)){
        const av=intVal(a);
        const t=litInt(av*intVal(b.args[1])),f=litInt(av*intVal(b.args[2]));
        return simplifyNode({op:"if",type:"int",args:[b.args[0],t,f]},[b.args[0],t,f]);
      }
    }
  }

  // Exact integer comparison folding (including symbolic affine cancellation & indicator if-folding)
  if(node.type==="bool"&&Object.hasOwn(_r14_1_opposite,op)&&args.length===2&&args[0].type==="int"){
    const [a,b]=args;
    if(isIntLit(a)&&isIntLit(b))return evalIntCmp(op,intVal(a)-intVal(b))?YES:NO;
    if(same(a,b))return evalIntCmp(op,0n)?YES:NO;
    if(a.op==="if"&&isIntLit(a.args[1])&&isIntLit(a.args[2])&&isIntLit(b)){
      const tv=evalIntCmp(op,intVal(a.args[1])-intVal(b));
      const fv=evalIntCmp(op,intVal(a.args[2])-intVal(b));
      if(tv&&fv)return YES;
      if(!tv&&!fv)return NO;
      return tv?a.args[0]:simplifyNode({op:"not",type:"bool",args:[a.args[0]]},[a.args[0]]);
    }
    if(b.op==="if"&&isIntLit(b.args[1])&&isIntLit(b.args[2])&&isIntLit(a)){
      const tv=evalIntCmp(op,intVal(a)-intVal(b.args[1]));
      const fv=evalIntCmp(op,intVal(a)-intVal(b.args[2]));
      if(tv&&fv)return YES;
      if(!tv&&!fv)return NO;
      return tv?b.args[0]:simplifyNode({op:"not",type:"bool",args:[b.args[0]]},[b.args[0]]);
    }
    const diff=affineDifference(a,b);
    if(diff){
      if(diff.terms.size===0)return evalIntCmp(op,diff.constant)?YES:NO;
      const simplifiedAtoms=diff.terms.size+(diff.constant!==0n?1:0);
      if(simplifiedAtoms===1&&diff.rawAtoms>=3){
        return {op,type:"bool",args:[rebuildAffine(diff),ZERO]};
      }
    }
  }

  // Boolean simplifications
  if(node.type==="bool"){
    if(op==="not"){
      if(isBoolLit(args[0]))return args[0].value?NO:YES;
      if(args[0].op==="not")return args[0].args[0];
      if(Object.hasOwn(_r14_1_opposite,args[0].op)&&args[0].args?.length===2&&args[0].args[0].type==="int"){
        return {op:_r14_1_opposite[args[0].op],type:"bool",args:args[0].args};
      }
    }
    if(op==="and"){
      const [a,b]=args;
      if(isBoolLit(a))return a.value?b:NO;
      if(isBoolLit(b))return b.value?a:NO;
      if(same(a,b))return a;
      if((a.op==="not"&&same(a.args[0],b))||(b.op==="not"&&same(b.args[0],a)))return NO;
    }
    if(op==="or"){
      const [a,b]=args;
      if(isBoolLit(a))return a.value?YES:b;
      if(isBoolLit(b))return b.value?YES:a;
      if(same(a,b))return a;
      if((a.op==="not"&&same(a.args[0],b))||(b.op==="not"&&same(b.args[0],a)))return YES;
    }
    if(op==="eq"&&args.length===2&&args[0].type==="bool"){
      const [a,b]=args;
      if(isBoolLit(a)&&isBoolLit(b))return a.value===b.value?YES:NO;
      if(same(a,b))return YES;
    }
  }

  // Sequence literal projection folding
  if(op==="ints_len"&&args.length===1){
    if(args[0].op==="ints"){
      return {op:"literal",type:"int",value:String(args[0].args.length)};
    }
    if(args[0].op==="if"&&args[0].args[1].op==="ints"&&args[0].args[2].op==="ints"&&
      args[0].args[1].args.length===args[0].args[2].args.length){
      return {op:"literal",type:"int",value:String(args[0].args[1].args.length)};
    }
  }
  if(op==="ints_get"&&args.length===3&&isIntLit(args[1])){
    if(args[0].op==="ints"){
      const idx=Number(BigInt(args[1].value));
      if(idx>=0&&idx<args[0].args.length)return args[0].args[idx];
      return args[2];
    }
    if(args[0].op==="if"&&(args[0].args[1].op==="ints"||args[0].args[2].op==="ints")){
      const tEl=simplifyNode({op:"ints_get",type:node.type,args:[args[0].args[1],args[1],args[2]]},[args[0].args[1],args[1],args[2]]);
      const fEl=simplifyNode({op:"ints_get",type:node.type,args:[args[0].args[2],args[1],args[2]]},[args[0].args[2],args[1],args[2]]);
      return simplifyNode({op:"if",type:node.type,args:[args[0].args[0],tEl,fEl]},[args[0].args[0],tEl,fEl]);
    }
  }

  // Variant / choice projection folding
  if(op==="is_case"&&args.length===2&&args[1].op==="literal"){
    const [target,tagNode]=args;
    if(target.op==="variant"){
      return target.args[1].value===tagNode.value?YES:NO;
    }
    if(target.op==="if"&&(target.args[1].op==="variant"||target.args[2].op==="variant")){
      const tCase=simplifyNode({op:"is_case",type:"bool",args:[target.args[1],tagNode]},[target.args[1],tagNode]);
      const fCase=simplifyNode({op:"is_case",type:"bool",args:[target.args[2],tagNode]},[target.args[2],tagNode]);
      return simplifyNode({op:"if",type:"bool",args:[target.args[0],tCase,fCase]},[target.args[0],tCase,fCase]);
    }
  }
  if(op==="case_get"&&args.length===3&&args[1].op==="literal"){
    const [target,tagNode,defVal]=args;
    if(target.op==="variant"){
      return target.args[1].value===tagNode.value?target.args[2]:defVal;
    }
    if(target.op==="if"&&(target.args[1].op==="variant"||target.args[2].op==="variant")){
      const tGet=simplifyNode({op:"case_get",type:node.type,args:[target.args[1],tagNode,defVal]},[target.args[1],tagNode,defVal]);
      const fGet=simplifyNode({op:"case_get",type:node.type,args:[target.args[2],tagNode,defVal]},[target.args[2],tagNode,defVal]);
      return simplifyNode({op:"if",type:node.type,args:[target.args[0],tGet,fGet]},[target.args[0],tGet,fGet]);
    }
  }
  if((op==="eq"||op==="ne")&&args.length===2&&args[0].op==="variant"&&args[1].op==="variant"){
    const isEq=op==="eq";
    if(args[0].args[1].value!==args[1].args[1].value)return isEq?NO:YES;
    return simplifyNode({op,type:"bool",args:[args[0].args[2],args[1].args[2]]},[args[0].args[2],args[1].args[2]]);
  }
  // Structural equality/disequality folding on record and ints literals
  if((op==="eq"||op==="ne")&&args.length===2&&args[0].op==="record"&&args[1].op==="record"){
    const isEq=op==="eq",aMap=new Map(),bMap=new Map();
    for(let i=0;i<args[0].args.length;i+=2)aMap.set(args[0].args[i].value,args[0].args[i+1]);
    for(let i=0;i<args[1].args.length;i+=2)bMap.set(args[1].args[i].value,args[1].args[i+1]);
    if(aMap.size===bMap.size&&[...aMap.keys()].every(k=>bMap.has(k))){
      const parts=[];
      for(const [k,av] of aMap){
        const bv=bMap.get(k);
        parts.push(simplifyNode({op,type:"bool",args:[av,bv]},[av,bv]));
      }
      if(!parts.length)return isEq?YES:NO;
      const combOp=isEq?"and":"or";
      return parts.reduce((acc,cur)=>simplifyNode({op:combOp,type:"bool",args:[acc,cur]},[acc,cur]));
    }
  }
  if((op==="eq"||op==="ne")&&args.length===2&&args[0].op==="ints"&&args[1].op==="ints"){
    const isEq=op==="eq";
    if(args[0].args.length!==args[1].args.length)return isEq?NO:YES;
    if(!args[0].args.length)return isEq?YES:NO;
    const parts=args[0].args.map((av,i)=>simplifyNode({op,type:"bool",args:[av,args[1].args[i]]},[av,args[1].args[i]]));
    const combOp=isEq?"and":"or";
    return parts.reduce((acc,cur)=>simplifyNode({op:combOp,type:"bool",args:[acc,cur]},[acc,cur]));
  }

  // Record field projection folding
  if(op==="field"&&args.length===2&&args[1].op==="literal"){
    const [target,keyNode]=args;
    const fieldName=keyNode.value;
    if(target.op==="record"){
      for(let i=0;i<target.args.length;i+=2){
        if(target.args[i].value===fieldName)return target.args[i+1];
      }
    }
    if(target.op==="if"&&(target.args[1].op==="record"||target.args[2].op==="record")){
      const tField=simplifyNode({op:"field",type:node.type,args:[target.args[1],keyNode]},[target.args[1],keyNode]);
      const fField=simplifyNode({op:"field",type:node.type,args:[target.args[2],keyNode]},[target.args[2],keyNode]);
      return simplifyNode({op:"if",type:node.type,args:[target.args[0],tField,fField]},[target.args[0],tField,fField]);
    }
  }

  // Conditional & min/max lattice simplifications
  if(op==="if"){
    const [c,t,f]=args;
    if(isBoolLit(c))return c.value?t:f;
    if(same(t,f))return t;
    if(node.type==="bool"){
      if(isBoolLit(t)&&isBoolLit(f))return t.value?c:simplifyNode({op:"not",type:"bool",args:[c]},[c]);
      if(isBoolLit(t)&&t.value)return {op:"or",type:"bool",args:[c,f]};
      if(isBoolLit(f)&&!f.value)return {op:"and",type:"bool",args:[c,t]};
      if(isBoolLit(t)&&!t.value)return {op:"and",type:"bool",args:[simplifyNode({op:"not",type:"bool",args:[c]},[c]),f]};
      if(isBoolLit(f)&&f.value)return {op:"or",type:"bool",args:[simplifyNode({op:"not",type:"bool",args:[c]},[c]),t]};
    }
    if(node.type==="int"){
      const ext=matchExtremum({op:"if",type:"int",args:[c,t,f]});
      if(ext){
        const flat=simplifyExtremum(ext.kind,ext.a,ext.b);
        if(flat)return flat;
      }
    }
    // Merge duplicate branches in non-extremum nested conditionals:
    //   if(a, t, if(b, t, f)) -> if(a || b, t, f)
    //   if(a, if(b, t, f), f) -> if(a && b, t, f)
    if(f.op==="if"&&same(t,f.args[1])){
      return {op:"if",type:node.type,args:[{op:"or",type:"bool",args:[c,f.args[0]]},t,f.args[2]]};
    }
    if(t.op==="if"&&same(f,t.args[2])){
      return {op:"if",type:node.type,args:[{op:"and",type:"bool",args:[c,t.args[0]]},t.args[1],f]};
    }
    // Factor common leading conjunction guard across else-chain:
    //   if(G && A, T, if(G && B, U, E)) -> if(G, if(A, T, if(B, U, E)), E)
    //   if(G && A, T, if(G, U, E))      -> if(G, if(A, T, U), E)
    if(c.op==="and"&&f.op==="if"){
      const G=c.args[0],A=c.args[1],fc=f.args[0];
      if(fc.op==="and"&&same(G,fc.args[0])){
        const rest={op:"if",type:node.type,args:[fc.args[1],f.args[1],f.args[2]]};
        const inner=simplifyNode({op:"if",type:node.type,args:[A,t,rest]},[A,t,rest]);
        return {op:"if",type:node.type,args:[G,inner,f.args[2]]};
      }
      if(same(G,fc)){
        const inner=simplifyNode({op:"if",type:node.type,args:[A,t,f.args[1]]},[A,t,f.args[1]]);
        return {op:"if",type:node.type,args:[G,inner,f.args[2]]};
      }
    }
  }

  if(args.every((a,i)=>a===node.args[i]))return node;
  return {...node,args};
}

function affineTermsKey(terms,sign=1n){
  const parts=[];
  for(const [k,{coeff}] of terms){
    const c=coeff*sign;
    if(c!==0n)parts.push(k+":"+c);
  }
  parts.sort();
  return parts.join(";");
}

function recordAffineLower(affMap,key,k){
  const prev=affMap.get(key);
  if(prev===undefined||k>prev)affMap.set(key,k);
}

const ZERO_NODE="$0";
const MAX_DIFF_NODES=16;

function cloneDiffs(diffs){
  const next=new Map();
  for(const [u,m] of diffs)next.set(u,new Map(m));
  return next;
}

function diffEdgeKey(u,v){
  if(u===ZERO_NODE)return v+":-1";
  if(v===ZERO_NODE)return u+":1";
  return u<v?u+":1;"+v+":-1":v+":-1;"+u+":1";
}

function addDiffEdge(diffs,aff,u,v,k){
  if(u===v)return k>0n;
  if(!diffs.has(u)&&diffs.size>=MAX_DIFF_NODES)return false;
  if(!diffs.has(v)&&diffs.size>=MAX_DIFF_NODES)return false;
  let mu=diffs.get(u);
  if(!mu){mu=new Map();diffs.set(u,mu);}
  const prev=mu.get(v);
  if(prev!==undefined&&prev>=k)return false;
  mu.set(v,k);
  recordAffineLower(aff,diffEdgeKey(u,v),k);
  const revDirect=diffs.get(v)?.get(u);
  if(revDirect!==undefined&&k+revDirect>0n)return true;
  // Incremental transitive closure through edge (u -> v, weight k):
  // If x - u >= d1 and v - y >= d2, then x - y >= d1 + k + d2.
  const incoming=[[u,0n]];
  for(const [x,mx] of diffs){
    const d1=mx.get(u);
    if(d1!==undefined&&x!==u)incoming.push([x,d1]);
  }
  const outgoing=[[v,0n]];
  const mv=diffs.get(v);
  if(mv){
    for(const [y,d2] of mv)if(y!==v)outgoing.push([y,d2]);
  }
  for(const [x,d1] of incoming){
    let mx=diffs.get(x);
    if(!mx){mx=new Map();diffs.set(x,mx);}
    for(const [y,d2] of outgoing){
      const w=d1+k+d2;
      if(x===y){
        if(w>0n)return true;
        continue;
      }
      const old=mx.get(y);
      if(old===undefined||w>old){
        mx.set(y,w);
        if(aff.size<MAX_ENV*4)recordAffineLower(aff,diffEdgeKey(x,y),w);
        const rev=diffs.get(y)?.get(x);
        if(rev!==undefined&&w+rev>0n)return true;
      }
    }
  }
  return false;
}

function _r14_1_gcdBigInt(a,b){
  let x=a<0n?-a:a,y=b<0n?-b:b;
  while(y!==0n){const t=x%y;x=y;y=t;}
  return x;
}
function ceilDivBigInt(a,b){
  if(b<=0n)throw new RangeError("ceilDivBigInt requires positive divisor");
  const q=a/b,r=a%b;
  return r>0n?q+1n:q;
}
function normalizeAffineLower(terms,k){
  let g=0n;
  for(const {coeff} of terms.values()){g=_r14_1_gcdBigInt(g,coeff);if(g===1n)return {terms,k};}
  if(g<=1n)return {terms,k};
  const next=new Map();
  for(const [tk,tv] of terms)next.set(tk,{node:tv.node,coeff:tv.coeff/g});
  return {terms:next,k:ceilDivBigInt(k,g)};
}
function normalizeAffineEq(terms,k){
  let g=0n;
  for(const {coeff} of terms.values()){g=_r14_1_gcdBigInt(g,coeff);if(g===1n)return {terms,k};}
  if(g<=1n)return {terms,k};
  if(k%g!==0n)return null;
  const next=new Map();
  for(const [tk,tv] of terms)next.set(tk,{node:tv.node,coeff:tv.coeff/g});
  return {terms:next,k:k/g};
}

function recordDiffFromTerms(diffs,aff,terms,k){
  if(terms.size===1){
    const [[u,{coeff}]]=[...terms.entries()];
    if(coeff===1n)return addDiffEdge(diffs,aff,u,ZERO_NODE,k);
    if(coeff===-1n)return addDiffEdge(diffs,aff,ZERO_NODE,u,k);
  }else if(terms.size===2){
    const [[a,{coeff:ca}],[b,{coeff:cb}]]=[...terms.entries()];
    if(ca===1n&&cb===-1n)return addDiffEdge(diffs,aff,a,b,k);
    if(ca===-1n&&cb===1n)return addDiffEdge(diffs,aff,b,a,k);
  }
  return false;
}

function assumeFact(env,cond,truth){
  if(!cond||env.unsat)return env;
  if(isBoolLit(cond))return cond.value===truth?env:{...env,unsat:true};
  if(env.bools.size>=MAX_ENV)return env;
  if(cond.op==="not")return assumeFact(env,cond.args[0],!truth);
  if(cond.op==="and"&&truth){
    let next=env;
    for(const a of cond.args){next=assumeFact(next,a,true);if(next.unsat)return next;}
    return next;
  }
  if(cond.op==="or"&&!truth){
    let next=env;
    for(const a of cond.args){next=assumeFact(next,a,false);if(next.unsat)return next;}
    return next;
  }
  const key=hash(cond);
  const existing=env.bools.get(key);
  if(existing!==undefined){
    if(existing!==truth)return {...env,unsat:true};
    return env;
  }
  if(env.aff.size){
    const implied=checkAffineImplied(env.aff,cond);
    if(implied!==undefined&&implied!==truth)return {...env,unsat:true};
  }
  const bools=new Map(env.bools);
  const aff=new Map(env.aff);
  const diffs=cloneDiffs(env.diffs);
  let unsat=false;
  bools.set(key,truth);
  if(Object.hasOwn(_r14_1_opposite,cond.op)&&cond.args?.length===2&&cond.args[0].type==="int"){
    const effOp=truth?cond.op:_r14_1_opposite[cond.op];
    const negCond={op:_r14_1_opposite[cond.op],type:"bool",args:cond.args};
    bools.set(hash(negCond),!truth);
    // Also record flipped comparison forms (a >= b  <==>  b <= a)
    const flip={lt:"gt",lte:"gte",gt:"lt",gte:"lte",eq:"eq",ne:"ne"}[cond.op];
    const [la,lb]=cond.args;
    bools.set(hash({op:flip,type:"bool",args:[lb,la]}),truth);
    bools.set(hash({op:_r14_1_opposite[flip],type:"bool",args:[lb,la]}),!truth);
    // Record affine lower bound: terms(la - lb) >= k + GCD tightening + transitive difference closure
    if(aff.size<MAX_ENV*4){
      const diff=affineDifference(la,lb,32);
      if(diff&&diff.terms.size===0){
        const res=evalIntCmp(effOp,diff.constant);
        if(res===false)unsat=true;
      }else if(diff&&diff.terms.size>0){
        const negTerms=new Map([...diff.terms.entries()].map(([tk,tv])=>[tk,{node:tv.node,coeff:-tv.coeff}]));
        const c=diff.constant; // la - lb = terms + c
        const recordLower=(ts,k)=>{
          const norm=normalizeAffineLower(ts,k);
          const pKey=affineTermsKey(norm.terms,1n);
          const nKey=affineTermsKey(norm.terms,-1n);
          recordAffineLower(aff,pKey,norm.k);
          const hiNeg=aff.get(nKey);
          if(hiNeg!==undefined&&aff.get(pKey)+hiNeg>0n)unsat=true;
          if(recordDiffFromTerms(diffs,aff,norm.terms,norm.k))unsat=true;
        };
        if(effOp==="gte")recordLower(diff.terms,-c);
        else if(effOp==="gt")recordLower(diff.terms,1n-c);
        else if(effOp==="lte")recordLower(negTerms,c);
        else if(effOp==="lt")recordLower(negTerms,1n+c);
        else if(effOp==="eq"){
          const norm=normalizeAffineEq(diff.terms,-c);
          if(!norm){
            unsat=true;
          }else{
            const negNorm=new Map([...norm.terms.entries()].map(([tk,tv])=>[tk,{node:tv.node,coeff:-tv.coeff}]));
            const pKey=affineTermsKey(norm.terms,1n);
            const nKey=affineTermsKey(negNorm,1n);
            recordAffineLower(aff,pKey,norm.k);
            recordAffineLower(aff,nKey,-norm.k);
            if(aff.get(pKey)+aff.get(nKey)>0n)unsat=true;
            if(recordDiffFromTerms(diffs,aff,norm.terms,norm.k))unsat=true;
            if(recordDiffFromTerms(diffs,aff,negNorm,-norm.k))unsat=true;
          }
        }else if(effOp==="ne"){
          // Integer boundary tightening: (terms >= -c && terms != -c) => terms >= 1 - c,
          // including GCD-normalized equalities (e.g. 2*x >= 6 && 2*x != 6 => x >= 4).
          const normEq=normalizeAffineEq(diff.terms,-c);
          if(normEq){
            const pKey=affineTermsKey(normEq.terms,1n);
            const nKey=affineTermsKey(normEq.terms,-1n);
            const negNorm=new Map([...normEq.terms.entries()].map(([tk,tv])=>[tk,{node:tv.node,coeff:-tv.coeff}]));
            const lo=aff.get(pKey),hiNeg=aff.get(nKey);
            if(lo!==undefined&&hiNeg!==undefined&&lo===normEq.k&&hiNeg===-normEq.k){
              unsat=true;
            }else{
              if(lo===normEq.k){
                recordAffineLower(aff,pKey,normEq.k+1n);
                if(hiNeg!==undefined&&normEq.k+1n+hiNeg>0n)unsat=true;
                if(recordDiffFromTerms(diffs,aff,normEq.terms,normEq.k+1n))unsat=true;
              }
              if(hiNeg===-normEq.k){
                recordAffineLower(aff,nKey,1n-normEq.k);
                if(lo!==undefined&&lo+1n-normEq.k>0n)unsat=true;
                if(recordDiffFromTerms(diffs,aff,negNorm,1n-normEq.k))unsat=true;
              }
            }
          }
        }
      }
    }
  }
  return {bools,aff,diffs,unsat};
}

function checkAffineImplied(aff,node){
  if(!aff.size||!Object.hasOwn(_r14_1_opposite,node.op)||node.args?.length!==2||node.args[0].type!=="int")return undefined;
  const diff=affineDifference(node.args[0],node.args[1],32);
  if(!diff||!diff.terms.size)return undefined;
  const op=node.op;
  let terms=diff.terms,target=-diff.constant;
  let g=0n;
  for(const {coeff} of terms.values()){g=_r14_1_gcdBigInt(g,coeff);if(g===1n)break;}
  if(g>1n){
    const divTerms=new Map();
    for(const [tk,tv] of terms)divTerms.set(tk,{node:tv.node,coeff:tv.coeff/g});
    terms=divTerms;
    if(op==="gte"||op==="lt")target=ceilDivBigInt(target,g);
    else if(op==="lte"||op==="gt"){
      const q=target/g,r=target%g;
      target=r<0n?q-1n:q;
    }else if(op==="eq"||op==="ne"){
      if(target%g!==0n)return op==="ne";
      target=target/g;
    }
  }
  const posKey=affineTermsKey(terms,1n);
  const negKey=affineTermsKey(terms,-1n);
  const lo=aff.get(posKey); // terms >= lo
  const hiNeg=aff.get(negKey); // -terms >= hiNeg  <==>  terms <= -hiNeg
  const hi=hiNeg!==undefined?-hiNeg:undefined;
  if(op==="gte"){
    if(lo!==undefined&&lo>=target)return true;
    if(hi!==undefined&&hi<target)return false;
  }else if(op==="gt"){
    if(lo!==undefined&&lo>target)return true;
    if(hi!==undefined&&hi<=target)return false;
  }else if(op==="lte"){
    if(hi!==undefined&&hi<=target)return true;
    if(lo!==undefined&&lo>target)return false;
  }else if(op==="lt"){
    if(hi!==undefined&&hi<target)return true;
    if(lo!==undefined&&lo>=target)return false;
  }else if(op==="eq"){
    if(lo!==undefined&&hi!==undefined&&lo===target&&hi===target)return true;
    if((lo!==undefined&&lo>target)||(hi!==undefined&&hi<target))return false;
  }else if(op==="ne"){
    if(lo!==undefined&&hi!==undefined&&lo===target&&hi===target)return false;
    if((lo!==undefined&&lo>target)||(hi!==undefined&&hi<target))return true;
  }
  return undefined;
}

function pathSimplify(root,initialEnv){
  let visits=0;
  function walk(node,env){
    if(!node||++visits>MAX_PATH_VISITS)return node;
    if(node.op==="var"&&node.type==="int"&&env.aff.size){
      const k=hash(node);
      const lo=env.aff.get(k+":1");
      if(lo!==undefined&&env.aff.get(k+":-1")===-lo)return litInt(lo);
    }
    if(node.type==="bool"&&(env.bools.size||env.aff.size)){
      const known=env.bools.get(hash(node));
      if(known!==undefined)return known?YES:NO;
      if(node.op==="not"){
        const inner=env.bools.get(hash(node.args[0]));
        if(inner!==undefined)return inner?NO:YES;
      }
      const implied=checkAffineImplied(env.aff,node);
      if(implied!==undefined)return implied?YES:NO;
    }
    if(!node.args)return node;
    const op=node.op;
    if(op==="if"){
      const c=walk(node.args[0],env);
      if(isBoolLit(c))return c.value?walk(node.args[1],env):walk(node.args[2],env);
      const envT=assumeFact(env,c,true);
      if(!env.unsat&&envT.unsat)return walk(node.args[2],env);
      const envF=assumeFact(env,c,false);
      if(!env.unsat&&envF.unsat)return walk(node.args[1],env);
      const t=walk(node.args[1],envT);
      const f=walk(node.args[2],envF);
      return simplifyNode(node,[c,t,f]);
    }
    if(op==="and"&&node.type==="bool"){
      const a=walk(node.args[0],env);
      if(isBoolLit(a))return a.value?walk(node.args[1],env):NO;
      const envT=assumeFact(env,a,true);
      if(!env.unsat&&envT.unsat)return NO;
      const b=walk(node.args[1],envT);
      return simplifyNode(node,[a,b]);
    }
    if(op==="or"&&node.type==="bool"){
      const a=walk(node.args[0],env);
      if(isBoolLit(a))return a.value?YES:walk(node.args[1],env);
      const envF=assumeFact(env,a,false);
      if(!env.unsat&&envF.unsat)return YES;
      const b=walk(node.args[1],envF);
      return simplifyNode(node,[a,b]);
    }
    let changed=false;
    const nextArgs=node.args.map(a=>{
      const s=walk(a,env);
      if(s!==a)changed=true;
      return s;
    });
    return changed?simplifyNode(node,nextArgs):node;
  }
  return walk(root,initialEnv);
}

export function areGuardsMutuallyExclusive(a,b,assumptions=null,depth=0){
  if(!a||!b||depth>4)return false;
  if(a.op==="or")return areGuardsMutuallyExclusive(a.args[0],b,assumptions,depth+1)&&areGuardsMutuallyExclusive(a.args[1],b,assumptions,depth+1);
  if(b.op==="or")return areGuardsMutuallyExclusive(a,b.args[0],assumptions,depth+1)&&areGuardsMutuallyExclusive(a,b.args[1],assumptions,depth+1);
  let env={bools:new Map(),aff:new Map(),diffs:new Map(),unsat:false};
  if(Array.isArray(assumptions)){
    for(const fact of assumptions){
      if(fact)env=assumeFact(env,fact,true);
    }
    if(env.unsat)return false;
  }
  env=assumeFact(env,a,true);
  if(env.unsat)return true;
  env=assumeFact(env,b,true);
  return env.unsat;
}

export function simplifyConstructiveExpression(root,options={}){
  if(!root)return root;
  let current=root;
  // Pass 1: bottom-up DAG structural + ring + affine + min/max lattice simplification.
  const [p1]=mapNativeExpressionGraph([current],simplifyNode);
  current=p1;
  // Pass 2: bounded top-down path-sensitive dead-guard & affine-offset elimination.
  let env={bools:new Map(),aff:new Map(),diffs:new Map(),unsat:false};
  if(options?.assumptions){
    for(const fact of options.assumptions)env=assumeFact(env,fact,true);
  }
  current=pathSimplify(current,env);
  // Pass 3: bottom-up cleanup after path-sensitive folding + DAG sharing.
  const [p3]=mapNativeExpressionGraph([current],simplifyNode);
  return shareNativeExpressionRoots([p3])[0];
}
