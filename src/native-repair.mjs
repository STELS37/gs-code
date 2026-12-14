// Source-level single-site repair space, derived from typed semantics.
// Discovery is deliberately separate from proof: ranking is a heuristic,
// while acceptance of a proposed repair uses the existing verifier.
import {nativeDependencies,nativeExactGoalResults,nativeNodeIdentity} from "./native-language.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {hashObject} from "./snapshot.mjs";
import {mapNativeExpressionGraph,encodeNativeExpressionGraph,decodeNativeExpressionGraph,nativeExpressionGraphStats,nativeExpressionTransport} from "./native-expression-graph.mjs";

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
  return out;
};

function substitute(e,fn,origin=fn){
  const names=new Map(origin.parameters.map((p,i)=>["arg."+p.name,{op:"var",type:p.type,name:fn.parameters[i].name}]));
  const rename=new Map(origin.parameters.map((p,i)=>[p.name,fn.parameters[i].name]));
  // These are candidate expressions only. Historical call results are
  // checked by the original goal verifier, never assumed from this seed.
  const before=origin===fn?fn.body:mapNativeExpressionGraph([origin.body],(node,args)=>
    node.op==="var"?{...node,name:rename.get(node.name)}:args===undefined?node:{...node,args})[0];
  names.set("before.result",before);
  return mapNativeExpressionGraph([e],(node,args)=>{
    if(node.op==="var")return names.get(node.name);
    return args===undefined?node:args.every(Boolean)?{...node,args}:undefined;
  })[0];
}
// The program-body IR still uses trees. Construct small candidates from
// either task encoding, and report costly body materialization as deferred
// search work. The graph task itself is neither limited nor discarded.
function* goalClauses(fn,goal,origin=fn){
  let {when,ensures}=goal;
  if(goal.graph){
    const bindings=new Map([...origin.parameters.map(p=>["arg."+p.name,p.type]),
      ["before.result",origin.resultType],["after.result",origin.resultType]]);
    [when,...ensures]=decodeNativeExpressionGraph(goal.graph,bindings);
  }
  for(const predicate of ensures)for(const rhs of nativeExactGoalResults(predicate)){
    const expression=substitute(rhs,fn,origin);
    if(!expression||expression.type!==fn.resultType)continue;
    let condition=substitute(when,fn,origin);
    if(condition&&origin!==fn&&goal.domain!=="inputs"){
      const rename=new Map(origin.parameters.map((p,i)=>[p.name,fn.parameters[i].name]));
      for(const requirement of origin.requires){
        const guard=mapNativeExpressionGraph([requirement],(node,args)=>
          node.op==="var"?{...node,name:rename.get(node.name)}:args===undefined?node:{...node,args})[0];
        condition={op:"and",type:"bool",args:[guard,condition]};
      }
    }
    if(condition)yield {condition,expression};
  }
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
// Different historical input domains may require one piecewise result
// rather than a globally constant replacement. Each guard retains its
// own historical preconditions. The complete candidate is still proved
// against every original goal; overlapping guards are not assumed disjoint.
function* conjunctiveGoalExpressions(fn,task,construction,graph){
  if(!task.origins)return;
  const clauses=[];
  for(const [index,goal] of task.goals.entries()){
    if(goal.function!==fn.name)continue;
    const first=goalClauses(fn,goal,task.origins[index]).next().value;
    if(first)clauses.push(first);
  }
  if(clauses.length<2)return;
  let body=fn.body;
  for(let i=clauses.length-1;i>=0;i--)body=guardedBody(fn,clauses[i],body);
  if(affordableBody(body,construction,graph))yield body;
}

export function discoverNativeRepairs(program,task,goalReport){
  const identity=e=>nativeNodeIdentity(program,e),graph=program.schema===nativeGraphSchema;
  const transport=e=>graph?nativeExpressionTransport(e):e;
  const functions=new Map(program.functions.map(f=>[f.name,f]));
  const failed=new Set(goalReport.goals.filter(g=>g.status==="failed").map(g=>g.function));
  const reach=new Map(),deps=new Map();
  // Count which distinct failing goal functions can be affected by each site.
  // Static reachability includes unexecuted branches: a witness alone cannot
  // establish that a dormant expression is irrelevant to the repair.
  let bit=1n;
  for(const root of failed){
    const seen=new Set([root]),queue=[[root,0]];
    for(let i=0;i<queue.length;i++){
      const [name,distance]=queue[i],old=reach.get(name);
      if(old){old.coverage++;old.distance=Math.min(old.distance,distance);old.mask|=bit;}
      else reach.set(name,{coverage:1,distance,mask:bit});
      if(!deps.has(name))deps.set(name,nativeDependencies(functions.get(name)));
      for(const callee of deps.get(name))if(!seen.has(callee)){
        seen.add(callee);queue.push([callee,distance+1]);
      }
    }
    bit<<=1n;
  }
  const required=bit-1n;
  // In this pure acyclic fragment a single body edit outside any failed
  // goal's transitive dependency closure cannot change that goal at all.
  // The intersection, not the union, is the necessary single-site space.
  const ordered=[...reach].filter(([,ranking])=>ranking.coverage===failed.size)
    .sort((a,b)=>a[1].distance-b[1].distance||a[0].localeCompare(b[0]));
  let sites=0;
  const local=[],derived=[],construction={deferred:0,sharedOccurrencesDeferred:0};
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
    for(const [index,goal] of task.goals.entries())if(goal.function===name&&failed.has(name)){
      for(const expression of goalExpressions(fn,goal,construction,graph,task.origins?.[index]??fn))
        derived.push({target:{function:name,section:"body",path:[]},node:fn.body,
          expression,...ranking});
    }
    if(failed.has(name))for(const expression of conjunctiveGoalExpressions(fn,task,construction,graph))
      derived.push({target:{function:name,section:"body",path:[]},node:fn.body,expression,...ranking});
  }
  function* candidates(){
    // Prefer small symbolic literal replacements, then typed local
    // restructurings, then whole-result expressions derived from the goal.
    // Prioritize common dependencies within each tier.
    for(const site of local)if(site.literal)
      yield {kind:"literal",target:site.target,expectedNode:identity(site.node)};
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
    for(const site of local)for(const expression of site.variants)
      yield* concrete(site,expression,"local-expression");
    for(const site of derived)yield* concrete(site,site.expression,"goal-expression");
  }
  function jointSearch(maxSites,budget){
    // Add transitive callers as possible compensation sites. They may need
    // a coordinated change to preserve behavior outside the goal scope.
    const parents=new Map();
    for(const fn of functions.values())for(const dep of nativeDependencies(fn)){
      if(!parents.has(dep))parents.set(dep,[]);
      parents.get(dep).push(fn.name);
    }
    const region=new Map(reach),queue=[...reach.keys()];
    for(let i=0;i<queue.length;i++)for(const parent of parents.get(queue[i])??[]){
      if(region.has(parent))continue;
      region.set(parent,{coverage:0,distance:region.get(queue[i]).distance+1,mask:0n});queue.push(parent);
    }
    const literalSites=[];
    for(const [name,ranking] of [...region].sort((a,b)=>b[1].coverage-a[1].coverage||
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
        for(const [index,goal] of task.goals.entries())if(goal.function===name)
          for(const expression of goalExpressions(fn,goal,construction,graph,task.origins?.[index]??fn)){
            const key=identity(expression);
            if(key!==expectedNode)variants.set(key,{kind:"replace-expression",target,expectedNode,expression:transport(expression)});
          }
        for(const expression of conjunctiveGoalExpressions(fn,task,construction,graph)){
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
  return {reachableFunctions:reach.size,eligibleFunctions:ordered.length,sites,failedFunctions:[...failed],construction,candidates,jointSearch};
}
