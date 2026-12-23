// Source-level single-site repair space, derived from typed semantics.
// Discovery is deliberately separate from proof: ranking is a heuristic,
// while acceptance of a proposed repair uses the existing verifier.
import {nativeDependencies,nativeExactGoalResults,nativeIntegerResultBound,nativeNodeIdentity,nativeFunctionTotal} from "./native-language.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {nativeConstructiveResults,nativeDefaultExpression} from "./native-constructive.mjs";
import {planNativeArithmetic} from "./native-arithmetic-opt.mjs";
import {isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {isNativeInvocation} from "./native-values.mjs";
import {hashObject} from "./snapshot.mjs";
import {mapNativeExpressionGraph,encodeNativeExpressionGraph,decodeNativeExpressionGraph,nativeExpressionGraphStats,nativeExpressionTransport,nativeExpressionObjectHash,shareNativeExpressionRoots,evaluateNativeGraph} from "./native-expression-graph.mjs";

const arithmetic=["add","sub","mul"];
const comparison=["eq","ne","lt","lte","gt","gte"];
const logical=["and","or"];
const positional=(node,fn)=>{
  const out=[];
  if(node.op==="var"){
    for(const p of fn.parameters)if(p.type===node.type&&p.name!==node.name)
      out.push({op:"var",type:p.type,name:p.name});
  }
  if(node.args?.length===2){
    const [a,b]=node.args;
    let operators=[];
    if(node.type==="int"&&a.type==="int"&&b.type==="int")operators=arithmetic;
    if(node.type==="bool"&&a.type==="int"&&b.type==="int")operators=comparison;
    if(node.type==="bool"&&a.type==="bool"&&b.type==="bool")operators=[...logical,"eq","ne"];
    if(node.type==="bool"&&a.type==="text"&&b.type==="text")operators=["eq","ne"];
    // A call is not a binary operator, even if its signature matches.
    if(node.op!=="call"&&operators.includes(node.op)){
      for(const op of operators)if(op!==node.op)out.push({op,type:node.type,args:node.args});
      if(["sub","lt","lte","gt","gte"].includes(node.op))
        out.push({op:node.op,type:node.type,args:[b,a]});
    }
  }
  if(node.op==="if")
    out.push({op:"if",type:node.type,args:[node.args[0],node.args[2],node.args[1]]});
  // Simplify a subtree by projecting an existing operand of the same type.
  for(const arg of node.args??[])if(arg.type===node.type)out.push(arg);
  // Secondary positional perturbations: off-by-one/sign literal adjustments and
  // boolean negation (skipping comparisons whose direct negated operator is already tried above).
  if(node.op==="literal"&&node.type==="int"){
    const v=BigInt(node.value);
    for(const delta of [1n,-1n])out.push({op:"literal",type:"int",value:(v+delta).toString()});
    if(v!==0n)out.push({op:"literal",type:"int",value:(-v).toString()});
    if(v!==0n&&v!==1n&&v!==-1n)out.push({op:"literal",type:"int",value:"0"});
  }
  if(node.op==="literal"&&node.type==="bool")
    out.push({op:"literal",type:"bool",value:!node.value});
  if(node.op==="not"&&node.args?.length===1){
    out.push(node.args[0]);
  }else if(node.type==="bool"&&node.op!=="literal"&&!comparison.includes(node.op)){
    out.push({op:"not",type:"bool",args:[node]});
  }
  return out;
};

function substitute(e,fn,origin=fn,result){
  const names=new Map(origin.parameters.map((p,i)=>["arg."+p.name,{op:"var",type:p.type,name:fn.parameters[i].name}]));
  const rename=new Map(origin.parameters.map((p,i)=>[p.name,fn.parameters[i].name]));
  // These are candidate expressions only. Historical call results are
  // checked by the original goal verifier, never assumed from this seed.
  const before=origin===fn?fn.body:mapNativeExpressionGraph([origin.body],(node,args)=>
    node.op==="var"?{...node,name:rename.get(node.name)}:args===undefined?node:{...node,args})[0];
  names.set("before.result",before);
  if(result!==undefined)names.set("after.result",result);
  return mapNativeExpressionGraph([e],(node,args)=>{
    if(node.op==="var")return names.get(node.name);
    return args===undefined?node:args.every(Boolean)?{...node,args}:undefined;
  })[0];
}
// The program-body IR still uses trees. Construct small candidates from
// either task encoding, and report costly body materialization as deferred
// search work. The graph task itself is neither limited nor discarded.
function goalParts(goal,origin){
  let {when,ensures}=goal;
  if(goal.graph){
    const bindings=new Map([...origin.parameters.map(p=>["arg."+p.name,p.type]),
      ["before.result",origin.resultType],["after.result",origin.resultType]]);
    [when,...ensures]=decodeNativeExpressionGraph(goal.graph,bindings);
  }
  return {when,ensures};
}
function goalCondition(fn,goal,when,origin){
  let condition=substitute(when,fn,origin);
  if(condition&&origin!==fn&&goal.domain!=="inputs"){
    const rename=new Map(origin.parameters.map((p,i)=>[p.name,fn.parameters[i].name]));
    for(const requirement of origin.requires){
      const guard=mapNativeExpressionGraph([requirement],(node,args)=>
        node.op==="var"?{...node,name:rename.get(node.name)}:args===undefined?node:{...node,args})[0];
      condition={op:"and",type:"bool",args:[guard,condition]};
    }
  }
  return condition;
}
function* goalClauses(fn,goal,origin=fn){
  const {when,ensures}=goalParts(goal,origin),condition=goalCondition(fn,goal,when,origin);
  if(!condition)return;
  for(const predicate of ensures)for(const rhs of nativeExactGoalResults(predicate)){
    const expression=substitute(rhs,fn,origin);
    if(expression&&expression.type===fn.resultType)yield {condition,expression};
  }
}
// Map historical goals and current contracts to a single result
// coordinate, then use the same witness constructor as declarations.
function* relationalGoalExpressions(fn,entries,construction,graph){
  const result={op:"var",type:fn.resultType,name:"$result"},rows=[];
  for(const {goal,origin:historical} of entries){
    const origin=historical??fn,{when,ensures}=goalParts(goal,origin),
      guard=goalCondition(fn,goal,when,origin);
    if(!guard)continue;
    const predicates=ensures.map(e=>substitute(e,fn,origin,result));
    if(!predicates.every(Boolean))continue;
    rows.push({guard,predicates});
  }
  const contracts=mapNativeExpressionGraph(fn.ensures,(e,args)=>
    e.op==="var"&&e.name==="result"?result:args===undefined?e:{...e,args});
  rows.push({guard:{op:"literal",type:"bool",value:true},predicates:contracts,contract:true});
  for(const body of nativeConstructiveResults({baseline:fn.body,rows,assumptions:fn.requires,resultName:result.name,isolate:nativeIntegerResultBound}))
    if(affordableBody(body,construction,graph))yield body;
}
function guardedBody(fn,{condition,expression},fallback=fn.body){
  return condition.op==="literal"&&condition.value===true?expression:
    {op:"if",type:fn.resultType,args:[condition,expression,fallback]};
}
function affordableBody(body,construction,graph){
  const cost=nativeExpressionGraphStats(encodeNativeExpressionGraph([body]));
  if(cost.depth>128||!graph&&cost.expandedNodes>262144){construction.deferred++;return false;}
  return true;
}
function* goalExpressions(fn,goal,construction,graph=false,origin=fn){
  for(const clause of goalClauses(fn,goal,origin)){
    const body=guardedBody(fn,clause);
    if(affordableBody(body,construction,graph))yield body;
  }
}
// Several input observations may require one piecewise result, whether
// they originate in the current revision or different historical domains.
// The complete candidate is proved against every original goal; overlapping
// guards are never assumed disjoint.
function* conjunctiveGoalExpressions(fn,entries,construction,graph){
  const clauses=[];
  for(const {goal,origin} of entries){
    const first=goalClauses(fn,goal,origin??fn).next().value;
    if(first)clauses.push(first);
  }
  if(clauses.length<2)return;
  let body=fn.body;
  for(let i=clauses.length-1;i>=0;i--)body=guardedBody(fn,clauses[i],body);
  if(affordableBody(body,construction,graph))yield body;
}

// Turn declared contract failures into ordinary independently verified
// task goals. No new proof or publication mechanism is needed. A repair
// covers the entire original admission domain (including formerly
// undefined calls); the preservation goal retains the exact old result
// wherever the old execution was defined and satisfied its contract.
export function nativeContractRepairGoals(program,report){
  const functions=new Map(program.functions.map(fn=>[fn.name,fn]));
  const definitions=[],targets=[],unresolved=[];
  const truth={op:"literal",type:"bool",value:true};
  const conjunction=terms=>{
    if(!terms.length)return truth;
    while(terms.length>1){
      const next=[];
      for(let i=0;i<terms.length;i+=2)next.push(i+1<terms.length?
        {op:"and",type:"bool",args:[terms[i],terms[i+1]]}:terms[i]);
      terms=next;
    }
    return terms[0];
  };
  function project(roots,result){
    let supported=true;
    const projected=mapNativeExpressionGraph(roots,(node,args)=>{
      // Task predicates are typed observations, not an independent
      // invocation language. Leave unsupported contracts to explicit tasks.
      if(node.op==="call"||node.callee!==undefined)supported=false;
      if(node.op==="var")return {...node,name:node.name==="result"?result:"arg."+node.name};
      return args===undefined?node:{...node,args};
    });
    return supported?projected:undefined;
  }
  for(const evidence of report.functions){
    if(evidence.status!=="failed"){
      if(evidence.status==="unknown"||evidence.status==="unreachable")
        unresolved.push({function:evidence.name,status:evidence.status});
      continue;
    }
    const fn=functions.get(evidence.name);
    if(!fn||!evidence.counterexample){
      unresolved.push({function:evidence.name,status:evidence.status,reason:"No executable contract witness"});
      continue;
    }
    const requires=project(fn.requires,"after.result"),posts=project(fn.ensures,"after.result");
    if(!requires||!posts){
      unresolved.push({function:fn.name,status:evidence.status,reason:"Contract observations require callable task predicates"});
      continue;
    }
    const before={op:"var",type:fn.resultType,name:"before.result"},
      after={op:"var",type:fn.resultType,name:"after.result"};
    const repairIndex=definitions.length;
    definitions.push({function:fn.name,domain:"inputs",
      graph:encodeNativeExpressionGraph([conjunction(requires),...(posts.length?posts:[truth])])});
    const valid=conjunction(project(fn.ensures,"before.result"));
    // The guard is deliberately unconditional on the baseline domain.
    // An empty set of correct results is then a vacuous preservation
    // implication, not a fictitious unreachable task.
    const preserveIndex=definitions.length;
    definitions.push({function:fn.name,domain:"baseline",graph:encodeNativeExpressionGraph([truth,
      {op:"or",type:"bool",args:[{op:"not",type:"bool",args:[valid]},
        {op:"eq",type:"bool",args:[before,after]}]}])});
    targets.push({function:fn.name,repairGoal:repairIndex,preservationGoal:preserveIndex,
      failedPostconditions:evidence.counterexample.failedPostconditions,
      ...(evidence.counterexample.failure?{failure:evidence.counterexample.failure}:{}),
      establishedProperties:(evidence.properties??[]).filter(p=>p.status==="proven").length});
  }
  // Only effects inherited along actual call dependencies belong to
  // automatic repair intent. All other observable behavior is compared
  // against the original program by the ordinary repair verifier.
  const consumers=new Map();
  for(const fn of program.functions)for(const dependency of nativeDependencies(fn)){
    if(!consumers.has(dependency))consumers.set(dependency,[]);
    consumers.get(dependency).push(fn.name);
  }
  const scope=targets.map(target=>target.function),seen=new Set(scope);
  for(let i=0;i<scope.length;i++)for(const name of consumers.get(scope[i])??[]){
    if(!seen.has(name)){seen.add(name);scope.push(name);}
  }
  return {definitions,targets,unresolved,scope};
}

// Reify the domain of a pure body as a typed, lazy expression. This is
// candidate construction, not proof authority: the ordinary task and
// contract verifier independently establishes every resulting edit.
function restorationAdmission(program,functions,fn){
  const truth={op:"literal",type:"bool",value:true},isTrue=e=>e.op==="literal"&&e.value===true;
  const both=(a,b)=>isTrue(a)?b:isTrue(b)?a:{op:"and",type:"bool",args:[a,b]};
  const choose=(condition,a,b)=>a===b||isTrue(a)&&isTrue(b)?a:
    {op:"if",type:"bool",args:[condition,a,b]};
  const exhausted=Symbol("admission construction effort"),known=new Map();
  let work=0;
  const tick=()=>{if(++work>4096)throw exhausted;};
  function declared(name){
    if(known.has(name))return known.get(name);
    if(nativeFunctionTotal(program,name))return truth;
    const callee=functions.get(name);
    if(!callee)throw exhausted;
    let guard=truth;
    for(const req of callee.requires)guard=both(guard,both(safe(req),req));
    guard=both(guard,safe(callee.body));known.set(name,guard);return guard;
  }
  function safe(root){
    return mapNativeExpressionGraph([root],(node,children)=>{
      tick();
      const parts=children??[],args=node.args??[];
      if(node.op==="if")return both(parts[0],choose(args[0],parts[1],parts[2]));
      if(node.op==="and")return both(parts[0],choose(args[0],parts[1],truth));
      if(node.op==="or")return both(parts[0],choose(args[0],truth,parts[1]));
      let guard=parts.reduce(both,truth);
      if(!isNativeInvocation(node))return guard;
      if(nativeFunctionTotal(program,node.callee))return guard;
      if(node.op!=="call")throw exhausted;
      const callee=functions.get(node.callee);
      if(!callee)throw exhausted;
      const inputs=new Map(callee.parameters.map((p,i)=>[p.name,args[i]]));
      const admitted=mapNativeExpressionGraph([declared(node.callee)],(term,children)=>{
        tick();
        if(term.op==="var")return inputs.get(term.name);
        return children===undefined?term:{...term,args:children};
      })[0];
      return both(guard,admitted);
    })[0];
  }
  try{return safe(fn.body);}catch(error){if(error!==exhausted)throw error;}
}
// Source compaction of synthesized candidates, using the canonical DAG and
// the existing exact integer cost planner. Do not erase a partial operand
// merely because its value is irrelevant. The candidate still goes through
// the ordinary restoration, contract and behavior proofs.
export function compactNativeRepairExpression(root,{maxNodes=256,maxArithmeticRegions=24}={}){
  const [shared]=shareNativeExpressionRoots([root]);
  const before=nativeExpressionGraphStats(encodeNativeExpressionGraph([shared]));
  if(before.nodes>maxNodes||before.depth>96)return {root,before,after:before,changed:false};
  const safeMemo=new WeakMap();
  function total(e){
    if(!safeMemo.has(e))safeMemo.set(e,!isNativeInvocation(e)&&(e.args??[]).every(total));
    return safeMemo.get(e);
  }
  const same=(a,b)=>a===b||nativeExpressionObjectHash(a)===nativeExpressionObjectHash(b);
  const bool=value=>({op:"literal",type:"bool",value});
  const known=e=>e.op==="literal"&&e.type==="bool"?e.value:undefined;
  const opposite={eq:"ne",ne:"eq",lt:"gte",gte:"lt",lte:"gt",gt:"lte"};
  function decision(a,b){
    if(same(a,b))return true;
    if(a.op==="not"&&same(a.args[0],b)||b.op==="not"&&same(b.args[0],a))return false;
    if(opposite[a.op]===b.op&&a.args.every((e,i)=>same(e,b.args[i])))return false;
  }
  const scalarOps=new Set(["neg","add","sub","mul","not","and","or","eq","ne","lt","lte","gt","gte"]);
  function reduce(e){
    const [a,b,c]=e.args??[];
    if(e.op==="if"){
      const value=known(a);
      if(value!==undefined)return value?b:c;
      if(a.op==="not")return {...e,args:[a.args[0],c,b]};
      if(same(b,c)&&total(a))return b;
      if(e.type==="bool"&&known(b)===true&&known(c)===false)return a;
      if(e.type==="bool"&&known(b)===false&&known(c)===true)return {op:"not",type:"bool",args:[a]};
      // The successful evaluation of a pure decision already determines
      // its value within each selected branch, even if it is partial.
      let yes=b,no=c;
      if(b.op==="if"){
        const match=decision(a,b.args[0]);
        if(match!==undefined)yes=b.args[match?1:2];
      }
      if(c.op==="if"){
        const match=decision(a,c.args[0]);
        if(match!==undefined)no=c.args[match?2:1];
      }
      if(yes!==b||no!==c)return {...e,args:[a,yes,no]};
    }else if(e.op==="and"||e.op==="or"){
      const and=e.op==="and",left=known(a),right=known(b);
      if(left!==undefined)return left===and?b:a;
      if(right===and||same(a,b))return a;
      if(right!==undefined&&total(a))return b;
    }else if(e.op==="not"&&a.op==="not")return a.args[0];
    else if(Object.hasOwn(opposite,e.op)&&same(a,b)&&total(a))
      return bool(["eq","lte","gte"].includes(e.op));
    if(scalarOps.has(e.op)&&["int","bool"].includes(e.type)&&
      e.args.every(n=>n.op==="literal"&&["int","bool"].includes(n.type)&&String(n.value).length<=128)){
      const [value]=evaluateNativeGraph([e],new Map());
      return typeof value==="boolean"?bool(value):{op:"literal",type:"int",value:String(value)};
    }
    return e;
  }
  const reduceDecisions=root=>mapNativeExpressionGraph([root],(node,args)=>{
    if(!args)return node;
    let e=args.every((a,i)=>a===node.args[i])?node:{...node,args};
    // Bounded local convergence, not recursive expansion of branch paths.
    for(let i=0;i<4;i++){
      const next=reduce(e);if(next===e)break;e=next;
    }
    return e;
  })[0];
  const decisions=reduceDecisions(shared);
  const regions=new Set();
  if(isNativeArithmeticRegion(decisions))regions.add(decisions);
  mapNativeExpressionGraph([decisions],node=>{
    if(!isNativeArithmeticRegion(node))for(const arg of node.args??[])
      if(isNativeArithmeticRegion(arg))regions.add(arg);
  });
  let planned=0;
  const [arithmeticRoot]=mapNativeExpressionGraph([decisions],(node,args)=>{
    const e=args===undefined||args.every((a,i)=>a===node.args[i])?node:{...node,args};
    if(!regions.has(node)||!e.args||planned>=maxArithmeticRegions)return e;
    planned++;
    const plan=planNativeArithmetic(e);
    if(!plan)return e;
    // Executable plans carry private node IDs and BigInt constants.
    // Reify them as the ordinary typed source graph, retaining sharing.
    return mapNativeExpressionGraph([plan.root],(n,children)=>n.op==="literal"?
      {op:"literal",type:"int",value:String(n.value)}:n.op==="var"?
      {op:"var",type:"int",name:n.name}:{op:n.op,type:"int",args:children})[0];
  });
  // Arithmetic equality can expose a constant decision at its parent.
  const [candidate]=shareNativeExpressionRoots([reduceDecisions(arithmeticRoot)]);
  const after=nativeExpressionGraphStats(encodeNativeExpressionGraph([candidate]));
  const changed=after.nodes<=before.nodes&&after.expandedNodes<=before.expandedNodes&&
    (after.nodes<before.nodes||after.expandedNodes<before.expandedNodes||after.graphBytes<before.graphBytes);
  return changed?{root:candidate,before,after,changed:true,arithmeticRegions:planned}:
    {root,before,after:before,changed:false,arithmeticRegions:planned};
}

function* restorationExpressions(program,functions,fn,construction,graph){
  const truth={op:"literal",type:"bool",value:true};
  const admitted=restorationAdmission(program,functions,fn);
  if(!admitted)return;
  const total=admitted.op==="literal"&&admitted.value===true;
  const fallback=total?undefined:nativeDefaultExpression(fn.resultType);
  if(!total&&!fallback)return;
  const baseline=total?fn.body:{op:"if",type:fn.resultType,args:[admitted,fn.body,fallback]};
  // Construct from the declared result relation, not from the full
  // preservation implication. The latter remains a separate theorem
  // checked by the common acceptance path. Nearest-value projections
  // usually preserve it by construction.
  const rows=[{guard:truth,predicates:fn.ensures}];
  const variants=new Map();
  const add=body=>{
    if(!body)return;
    const compact=compactNativeRepairExpression(body);
    for(const candidate of compact.changed?[compact.root,body]:[body]){
      if(!affordableBody(candidate,construction,graph))continue;
      const identity=nativeExpressionObjectHash(candidate);
      if(identity===nativeExpressionObjectHash(fn.body)||variants.has(identity))continue;
      const cost=nativeExpressionGraphStats(encodeNativeExpressionGraph([candidate]));
      variants.set(identity,{body:candidate,cost});
    }
  };
  add(baseline);
  for(const body of nativeConstructiveResults({baseline,rows,resultName:"result",isolate:nativeIntegerResultBound,force:true}))add(body);
  // A candidate's structural cost guides ordering only; no cost metric
  // substitutes for the preservation and correctness proofs.
  const ordered=[...variants.values()].sort((a,b)=>a.cost.nodes-b.cost.nodes||a.cost.expandedNodes-b.cost.expandedNodes);
  for(const {body} of ordered)yield body;
}

export function discoverNativeRepairs(program,task,goalReport,{contractRestoration=false}={}){
  const identity=e=>nativeNodeIdentity(program,e),graph=program.schema===nativeGraphSchema;
  const transport=e=>graph?nativeExpressionTransport(e):e;
  const functions=new Map(program.functions.map(f=>[f.name,f]));
  const failed=new Set(goalReport.goals.filter(g=>g.status==="failed").map(g=>g.function));
  const goalIndex=new Map();
  for(const [index,goal] of task.goals.entries()){
    const entries=goalIndex.get(goal.function)??[];
    entries.push({goal,origin:task.origins?.[index]});goalIndex.set(goal.function,entries);
  }
  const goalsFor=name=>goalIndex.get(name)??[];
  const reach=new Map(),deps=new Map(),incoming=new Map(),queue=[];
  function dependencies(name){
    if(!deps.has(name))deps.set(name,nativeDependencies(functions.get(name)));
    return deps.get(name);
  }
  function discover(name){
    if(!reach.has(name)){
      reach.set(name,{distance:Infinity,mask:0n});incoming.set(name,0);queue.push(name);
    }
    return reach.get(name);
  }
  // Discover the relevant call DAG once. Propagate exact goal membership
  // and minimum distance along its edges in dependency order, rather than
  // revisiting the same transitive closure separately for each observation.
  // The compiler already establishes that this graph is acyclic.
  let bit=1n;
  for(const root of failed){
    const ranking=discover(root);ranking.mask|=bit;ranking.distance=0;bit<<=1n;
  }
  const required=bit-1n;
  for(let i=0;i<queue.length;i++)for(const child of dependencies(queue[i])){
    discover(child);incoming.set(child,incoming.get(child)+1);
  }
  const ready=queue.filter(name=>incoming.get(name)===0);
  for(let i=0;i<ready.length;i++){
    const name=ready[i],ranking=reach.get(name);
    for(const child of dependencies(name)){
      const target=reach.get(child);
      target.mask|=ranking.mask;target.distance=Math.min(target.distance,ranking.distance+1);
      const count=incoming.get(child)-1;incoming.set(child,count);
      if(count===0)ready.push(child);
    }
  }
  if(ready.length!==queue.length)throw new Error("Invalid cyclic native repair dependencies");
  // One site must be able to affect every failing observation. Exact mask
  // equality avoids counting bits on the common single-site path.
  const ordered=[...reach].filter(([,ranking])=>ranking.mask===required)
    .sort((a,b)=>a[1].distance-b[1].distance||a[0].localeCompare(b[0]));
  const counts=new Map([[0n,0],[required,failed.size]]);
  function coverage(mask){
    if(!counts.has(mask)){
      let n=0;for(const digit of mask.toString(2))if(digit==="1")n++;
      counts.set(mask,n);
    }
    return counts.get(mask);
  }
  let sites=0;
  const local=[],derived=[],construction={deferred:0,sharedOccurrencesDeferred:0};
  const projectionCache=new Map(),restorationCache=new Map();
  const rootOperation=(name,expression)=>{
    const fn=functions.get(name);
    return expression&&identity(expression)!==identity(fn.body)?{
      kind:"replace-expression",target:{function:name,section:"body",path:[]},
      expectedNode:identity(fn.body),expression:transport(expression)}:undefined;
  };
  function restoration(name){
    if(!contractRestoration)return [];
    if(!restorationCache.has(name))restorationCache.set(name,
      [...restorationExpressions(program,functions,functions.get(name),construction,graph)]
        .map(expression=>rootOperation(name,expression)).filter(Boolean));
    return restorationCache.get(name);
  }
  function ordinaryProjection(name){
    const fn=functions.get(name),entries=goalsFor(name);
    return rootOperation(name,relationalGoalExpressions(fn,entries,construction,graph).next().value??
      conjunctiveGoalExpressions(fn,entries,construction,graph).next().value);
  }
  function projection(name){
    if(!projectionCache.has(name))projectionCache.set(name,restoration(name)[0]??ordinaryProjection(name));
    return projectionCache.get(name);
  }
  // Exact result expressions may already be constructive even when the
  // general relational witness constructor has no alternative. Reuse the
  // ordinary goal body generator rather than creating another expression
  // language or synthesizer.
  const componentProjectionCache=new Map();
  function componentProjection(name){
    if(componentProjectionCache.has(name))return componentProjectionCache.get(name);
    let operation=projection(name);
    if(!operation){
      const fn=functions.get(name),expectedNode=identity(fn.body);
      for(const {goal,origin} of goalsFor(name)){
        for(const expression of goalExpressions(fn,goal,construction,graph,origin??fn)){
          if(identity(expression)===expectedNode)continue;
          operation={kind:"replace-expression",target:{function:name,section:"body",path:[]},
            expectedNode,expression:transport(expression)};
          break;
        }
        if(operation)break;
      }
    }
    componentProjectionCache.set(name,operation);return operation;
  }
  // Construct a dependency frontier in one postorder walk. A selected
  // descendant may establish the result of its callers without replacing
  // their bodies. Reachability is only a candidate-selection fact; the
  // original task verifier still checks the behavior of every observation.
  function componentFrontier(required,seed=[],force=new Set()){
    const covered=new Map(),operations=[...seed];
    const known=new Set(seed.filter(op=>op.kind!=="declare-function").map(op=>op.target.function));
    for(const root of [...required].sort()){
      const stack=[{name:root,expanded:false}];
      while(stack.length){
        const {name,expanded}=stack.pop();
        if(covered.has(name))continue;
        const children=dependencies(name);
        if(!expanded){
          stack.push({name,expanded:true});
          for(const child of children)if(!covered.has(child))stack.push({name:child,expanded:false});
          continue;
        }
        let changed=known.has(name)||children.some(child=>covered.get(child));
        if(!known.has(name)&&required.has(name)&&(!changed||force.has(name))){
          const operation=componentProjection(name);
          if(operation){operations.push(operation);changed=true;}
        }
        covered.set(name,changed);
      }
    }
    return [...required].every(name=>covered.get(name))?operations:undefined;
  }
  // Deterministic construction is separate from combinatorial site
  // search. A common one-site explanation should first get the ordinary
  // local repair opportunity, so we do not unnecessarily rewrite callers.
  const requiredGoals=new Set(goalReport.goals.filter(g=>g.status!=="proven").map(g=>g.function));
  let frontierComputed=false,frontier;
  // Complete a partial research patch in the same dependency frontier
  // as ordinary deterministic construction. A reused body is never
  // synthesized again merely because another observation is novel.
  // Coverage is a search lead; only the full original verifier can
  // establish that a changed descendant actually repairs its callers.
  function completeKnownComponents(seed,componentSites,unmet=[]){
    if(!seed.length)return;
    const operations=componentFrontier(requiredGoals,seed,new Set(unmet));
    if(!operations||operations.filter(op=>op.kind!=="declare-function").length>componentSites)return;
    const generated=operations.slice(seed.length);
    return {operations,generatedFunctions:generated.map(op=>op.target.function),
      reusedFunctions:[...new Set(seed.filter(op=>op.kind!=="declare-function").map(op=>op.target.function))]};
  }
  function* componentPlans(componentSites,deferred=false){
    if(requiredGoals.size<2)return;
    if(!frontierComputed){frontier=componentFrontier(requiredGoals);frontierComputed=true;}
    if(!frontier?.length||(frontier.length===1)!==deferred)return;
    const selected=new Map(frontier.map(op=>[op.target.function,op]));
    if(frontier.length<=componentSites&&(frontier.length>1||!projection(frontier[0].target.function))){
      // Failed observations are evidence for adding another projection,
      // not for replacing all forwarding declarations. Refine only the
      // selected component and recheck the complete original task.
      let feedback=yield {kind:frontier.length===1?"constructive-relation":"joint-constructive-relation",operations:[...selected.values()]};
      while(feedback?.unmet?.length&&selected.size<componentSites){
        const prior=selected.size;
        for(const name of feedback.unmet){
          if(selected.size>=componentSites)break;
          if(!requiredGoals.has(name)||selected.has(name))continue;
          const operation=componentProjection(name);
          if(operation)selected.set(name,operation);
        }
        if(selected.size===prior)break;
        feedback=yield {kind:"joint-constructive-relation",operations:[...selected.values()]};
      }
    }
    // Reachability is not behavioral equivalence. A separate exact
    // projection of every target is a fallback, never an accepted proof.
    if(requiredGoals.size>selected.size&&requiredGoals.size<=componentSites){
      const operations=[...requiredGoals].map(componentProjection);
      if(operations.every(Boolean))yield {kind:"joint-constructive-relation",operations};
    }
  }
  function* constructive(maxSites,componentSites){
    // Explicit historical search configurations retain their existing
    // relational construction and literal/topology strategy. Automatic
    // authoring adds the dependency-frontier construction to that path.
    const required=componentSites===undefined?
      (failed.size?failed:new Set(goalReport.goals.filter(g=>g.status==="unknown").map(g=>g.function))):requiredGoals;
    const names=failed.size?ordered.map(([name])=>name).filter(name=>required.has(name)):
      required.size===1?[...required]:[];
    for(const name of names){
      const alternatives=restoration(name);
      for(const operation of alternatives)yield {kind:"contract-restoration",operations:[operation]};
      const operation=alternatives.length?ordinaryProjection(name):projection(name);
      if(operation&&!alternatives.some(a=>hashObject(a.expression)===hashObject(operation.expression)))
        yield {kind:"constructive-relation",operations:[operation]};
    }
    if(componentSites!==undefined)yield* componentPlans(componentSites);
    else if(required.size>1&&required.size<=maxSites){
      const operations=[...required].map(projection);
      if(operations.every(Boolean))yield {kind:"joint-constructive-relation",operations};
    }
  }
  // Preserve exact source paths for normal-sized expressions. When a
  // graph has an enormous number of paths, enumerate one representative
  // of each node and explicitly report the remaining occurrence search.
  function* sitesOf(root){
    const compact=graph&&nativeExpressionGraphStats(encodeNativeExpressionGraph([root])).expandedNodes>262144;
    const queue=[[root,[]]],seen=new Set();
    for(let i=0;i<queue.length;i++){
      const [node,path]=queue[i];
      if(compact&&seen.has(node)){construction.sharedOccurrencesDeferred++;continue;}
      seen.add(node);yield [node,path];
      for(let j=0;j<(node.args?.length??0);j++)queue.push([node.args[j],[...path,j]]);
    }
  }
  let prepared=false;
  function prepare(){
    if(prepared)return;prepared=true;
    for(const [name,ranking] of ordered){
      const fn=functions.get(name);
      for(const [node,path] of sitesOf(fn.body)){
        const target={function:name,section:"body",path};
        const variants=positional(node,fn);
        if(node.op==="literal"||variants.length){
          sites++;
          local.push({target,node,variants,literal:node.op==="literal",...ranking});
        }
      }
      if(failed.has(name))for(const {goal,origin} of goalsFor(name)){
        for(const expression of goalExpressions(fn,goal,construction,graph,origin??fn))
          derived.push({target:{function:name,section:"body",path:[]},node:fn.body,
            expression,...ranking});
      }
      if(failed.has(name))for(const expression of conjunctiveGoalExpressions(fn,goalsFor(name),construction,graph))
        derived.push({target:{function:name,section:"body",path:[]},node:fn.body,expression,...ranking});
    }
  }
  function* candidates(){
    prepare();
    // An isolated constructive relation precedes search. Otherwise prefer
    // symbolic literal replacements, local restructuring and exact goals.
    // Prioritize common dependencies within each tier.
    const seen=new Set();
    function* concrete(site,expression,kind){
      const expectedNode=identity(site.node),replacement=identity(expression);
      if(expectedNode===replacement)return;
      const key=hashObject([site.target,replacement]);
      if(seen.has(key))return;
      seen.add(key);
      yield {kind,target:site.target,expectedNode,operation:{kind:"replace-expression",
        target:site.target,expectedNode,expression:transport(expression)}};
    }
    for(const site of local)if(site.literal)
      yield {kind:"literal",target:site.target,expectedNode:identity(site.node)};
    for(const site of local)for(const expression of site.variants)
      yield* concrete(site,expression,"local-expression");
    for(const site of derived)yield* concrete(site,site.expression,"goal-expression");
  }
  function jointSearch(maxSites,budget){
    // Add transitive callers as possible compensation sites. They may need
    // a coordinated change to preserve behavior outside the goal scope.
    const parents=new Map();
    for(const fn of functions.values())for(const dep of dependencies(fn.name)){
      if(!parents.has(dep))parents.set(dep,[]);
      parents.get(dep).push(fn.name);
    }
    const region=new Map(reach),queue=[...reach.keys()];
    for(let i=0;i<queue.length;i++)for(const parent of parents.get(queue[i])??[]){
      if(region.has(parent))continue;
      region.set(parent,{distance:region.get(queue[i]).distance+1,mask:0n});queue.push(parent);
    }
    const literalSites=[];
    for(const [name,ranking] of [...region].sort((a,b)=>coverage(b[1].mask)-coverage(a[1].mask)||
      a[1].distance-b[1].distance||a[0].localeCompare(b[0]))){
      for(const [node,path] of sitesOf(functions.get(name).body)){
        if(node.op==="literal")literalSites.push({target:{function:name,section:"body",path},
          expectedNode:identity(node),mask:ranking.mask});
      }
    }
    const suffix=Array(literalSites.length+1).fill(0n);
    for(let i=literalSites.length-1;i>=0;i--)suffix[i]=suffix[i+1]|literalSites[i].mask;
    const stats={regionFunctions:region.size,literalSites:literalSites.length,topologySteps:0,coveragePruned:0,exhausted:false};
    function* combinations(){
      const chosen=[];
      // A bounded traversal with exact coverage pruning. The budget counts
      // topology steps, including branches with no candidate to verify.
      function* visit(start,remaining,covered){
        if(stats.exhausted)return;
        if(stats.topologySteps>=budget){stats.exhausted=true;return;}
        stats.topologySteps++;
        if((covered|suffix[start])!==required||literalSites.length-start<remaining){
          stats.coveragePruned++;return;
        }
        if(!remaining){
          if(covered===required)yield chosen.map(({target,expectedNode})=>({target,expectedNode}));
          else stats.coveragePruned++;
          return;
        }
        for(let i=start;i<=literalSites.length-remaining&&!stats.exhausted;i++){
          chosen.push(literalSites[i]);
          yield* visit(i+1,remaining-1,covered|literalSites[i].mask);
          chosen.pop();
        }
      }
      for(let width=2;width<=Math.min(maxSites,literalSites.length)&&!stats.exhausted;width++)
        yield* visit(0,width,0n);
    }
    function* expressions(){
      if(failed.size<2||failed.size>maxSites)return;
      // Construct one complete body for each failed goal function. Unlike
      // literal synthesis this tier can change the expression structure.
      const groups=[];
      for(const name of failed){
        const fn=functions.get(name),variants=new Map();
        const expectedNode=identity(fn.body),target={function:name,section:"body",path:[]};
        const relation=projection(name);
        if(relation)variants.set(hashObject(relation.expression),relation);
        for(const {goal,origin} of goalsFor(name))
          for(const expression of goalExpressions(fn,goal,construction,graph,origin??fn)){
            const key=identity(expression);
            if(key!==expectedNode)variants.set(key,{kind:"replace-expression",target,expectedNode,expression:transport(expression)});
          }
        for(const expression of conjunctiveGoalExpressions(fn,goalsFor(name),construction,graph)){
          const key=identity(expression);
          if(key!==expectedNode)variants.set(key,{kind:"replace-expression",target,expectedNode,expression:transport(expression)});
        }
        if(!variants.size)return;
        groups.push([...variants.values()]);
      }
      const selected=[];
      function* visit(index){
        if(stats.exhausted)return;
        if(stats.topologySteps>=budget){stats.exhausted=true;return;}
        stats.topologySteps++;
        if(index===groups.length){yield selected.slice();return;}
        for(const op of groups[index]){
          if(stats.exhausted)return;
          selected.push(op);yield* visit(index+1);selected.pop();
        }
      }
      yield* visit(0);
    }
    return {stats,combinations,expressions};
  }
  return {reachableFunctions:reach.size,eligibleFunctions:ordered.length,get sites(){return sites;},
    failedFunctions:[...failed],construction,constructive,
    deferredConstructive:componentSites=>componentPlans(componentSites,true),completeKnownComponents,candidates,jointSearch};
}
