// Source-level single-site repair space, derived from typed semantics.
// Discovery is deliberately separate from proof: ranking is a heuristic,
// while acceptance of a proposed repair uses the existing verifier.
import {nativeDependencies} from "./native-language.mjs";
import {hashObject} from "./snapshot.mjs";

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

function equalityResults(e){
  if(e.op==="and")return e.args.flatMap(equalityResults);
  if(e.op!=="eq")return [];
  const [a,b]=e.args;
  if(a.op==="var"&&a.name==="after.result")return [b];
  if(b.op==="var"&&b.name==="after.result")return [a];
  return [];
}
function substitute(e,fn){
  if(e.op==="var"){
    if(e.name==="before.result")return fn.body;
    if(!e.name.startsWith("arg."))return undefined;
    const name=e.name.slice(4),p=fn.parameters.find(p=>p.name===name);
    return p?{op:"var",type:p.type,name}:undefined;
  }
  if(!e.args)return e;
  const args=e.args.map(a=>substitute(a,fn));
  return args.every(Boolean)?{...e,args}:undefined;
}
function withinDepth(e,depth=0){
  return depth<=128&&(e.args??[]).every(a=>withinDepth(a,depth+1));
}
function* goalExpressions(fn,goal){
  for(const predicate of goal.ensures)for(const rhs of equalityResults(predicate)){
    const expression=substitute(rhs,fn);
    if(!expression||expression.type!==fn.resultType)continue;
    const condition=substitute(goal.when,fn);
    if(!condition)continue;
    // Preserve the original computation outside the stated input predicate.
    const body=condition.op==="literal"&&condition.value===true?expression:
      {op:"if",type:fn.resultType,args:[condition,expression,fn.body]};
    if(withinDepth(body))yield body;
  }
}

export function discoverNativeRepairs(program,task,goalReport){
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
  const local=[],derived=[];
  for(const [name,ranking] of ordered){
    const fn=functions.get(name);
    const queue=[[fn.body,[]]];
    for(let i=0;i<queue.length;i++){
      const [node,path]=queue[i];
      const target={function:name,section:"body",path};
      const variants=positional(node,fn);
      if(node.op==="literal"||variants.length){
        sites++;
        local.push({target,node,variants,literal:node.op==="literal",...ranking});
      }
      for(let j=0;j<(node.args?.length??0);j++)queue.push([node.args[j],[...path,j]]);
    }
    for(const goal of task.goals)if(goal.function===name&&failed.has(name)){
      for(const expression of goalExpressions(fn,goal))
        derived.push({target:{function:name,section:"body",path:[]},node:fn.body,
          expression,...ranking});
    }
  }
  function* candidates(){
    // Prefer small symbolic literal replacements, then typed local
    // restructurings, then whole-result expressions derived from the goal.
    // Prioritize common dependencies within each tier.
    for(const site of local)if(site.literal)
      yield {kind:"literal",target:site.target,expectedNode:hashObject(site.node)};
    const seen=new Set();
    function* concrete(site,expression,kind){
      const expectedNode=hashObject(site.node),replacement=hashObject(expression);
      if(expectedNode===replacement)return;
      const key=hashObject([site.target,replacement]);
      if(seen.has(key))return;
      seen.add(key);
      yield {kind,target:site.target,expectedNode,operation:{kind:"replace-expression",
        target:site.target,expectedNode,expression}};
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
      const todo=[[functions.get(name).body,[]]];
      for(let i=0;i<todo.length;i++){
        const [node,path]=todo[i];
        if(node.op==="literal")literalSites.push({target:{function:name,section:"body",path},
          expectedNode:hashObject(node),mask:ranking.mask});
        for(let j=0;j<(node.args?.length??0);j++)todo.push([node.args[j],[...path,j]]);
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
        const expectedNode=hashObject(fn.body),target={function:name,section:"body",path:[]};
        for(const goal of task.goals)if(goal.function===name)
          for(const expression of goalExpressions(fn,goal)){
            const key=hashObject(expression);
            if(key!==expectedNode)variants.set(key,{kind:"replace-expression",target,expectedNode,expression});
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
  return {reachableFunctions:reach.size,eligibleFunctions:ordered.length,sites,failedFunctions:[...failed],candidates,jointSearch};
}
