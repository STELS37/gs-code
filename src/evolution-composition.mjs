// Compose independently established portable identities inside a canonical
// typed goal DAG. The search never needs the source programs or experiments.
// A result is a proposed implementation; the receiving edit verifier still
// establishes its complete task, contracts and collateral behavior.
import {hashObject} from "./snapshot.mjs";
import {mapNativeExpressionGraph,shareNativeExpressionRoots,shareEncodedNativeExpressionGraph,
  encodeNativeExpressionGraph,nativeExpressionObjectHash} from "./native-expression-graph.mjs";
import {transitionRoot,transitionSignature} from "./evolution-chain.mjs";
import {createNativeUtilityQueue} from "./native-resources.mjs";
import {componentRecipeSchema} from "./evolution-component.mjs";
import {linkNativeComponent,declarationOperation} from "./native-components.mjs";
import {validateNativeProgram} from "./native-language.mjs";
import {instantiateChainedRecipe} from "./evolution-generalize.mjs";

const parameter=/^\$parameter\d+$/,base="$base",ringSchema="gs-code/evolution-parametric-transition-v1";
const exhausted=Symbol("portable composition work");
const compare=(a,b)=>a<b?-1:a>b?1:0;
const componentSlot=/^gs_portable_component_([a-f0-9]{64})$/;
const componentSymbol=id=>"gs_portable_component_"+id;
const componentReference=n=>n.op==="call"?componentSlot.exec(n.callee)?.[1]:undefined;
export function portablePatternRoot(recipe){
  const graph=recipe.pattern,node=graph?.nodes?.[graph.roots?.[0]];
  return node&&transitionRoot(node);
}
function variable(rule,node){
  return node.op==="var"&&(node.name===base||rule.schema===ringSchema&&parameter.test(node.name)||
    rule.schema===componentRecipeSchema&&/^\$\d+$/.test(node.name));
}
function substitute(id,rule,pattern,template,target,tick,fields){
  const pending=[[pattern,target]],seen=new Map(),bindings=new Map();
  while(pending.length){
    tick();
    const [a,b]=pending.pop();
    if(a.type!==b.type)return;
    if(variable(rule,a)){
      const prior=bindings.get(a.name);
      if(prior!==undefined&&prior!==b)return;
      bindings.set(a.name,b);continue;
    }
    let matches=seen.get(a);
    if(!matches)seen.set(a,matches=new Set());
    if(matches.has(b))continue;
    matches.add(b);
    const ac=a.args,bc=b.args;
    const key=node=>{
      let value=fields.get(node);
      if(value===undefined){const {args,...data}=node;value=hashObject(data);fields.set(node,value);}
      return value;
    };
    if((ac?.length??0)!==(bc?.length??0)||key(a)!==key(b))return;
    for(let i=0;i<(ac?.length??0);i++)pending.push([ac[i],bc[i]]);
  }
  let result;
  if(rule.schema===componentRecipeSchema){
    // Every argument of the declaration must be constructively bound.
    // The local verifier, not the shape match, checks its precondition.
    const args=rule.inputTypes.map((type,i)=>bindings.get("$"+i));
    if(args.some((arg,i)=>arg?.type!==rule.inputTypes[i]))return;
    result={op:"call",type:rule.resultType,callee:componentSymbol(id),args};
  }else [result]=mapNativeExpressionGraph([template],(n,args)=>{
    tick();
    if(variable(rule,n))return bindings.get(n.name);
    if(args?.some(a=>a===undefined))return;
    return args===undefined?n:{...n,args};
  });
  if(result)return {root:shareNativeExpressionRoots([result])[0],
    binding:hashObject([...bindings].sort(([a],[b])=>compare(a,b)).map(([name,node])=>[name,nativeExpressionObjectHash(node)]))};
}
function vertices(root,tick){
  const nodes=[];
  mapNativeExpressionGraph([root],node=>{tick();nodes.push(node);return node;});
  return nodes;
}
function replace(root,target,value,tick){
  return shareNativeExpressionRoots(mapNativeExpressionGraph([root],(node,args)=>{
    tick();
    return node===target?value:args===undefined||args.every((a,i)=>a===node.args[i])?node:{...node,args};
  }))[0];
}
// A canonical vertex replacement changes all equivalent occurrences at
// once. The frontier contains distinct semantic graph identities rather
// than permutations of independent changes. The existing topology and
// iteration budgets charge matching, candidate construction and traversal.
// Graph size ranks candidates for search, not measured execution speed.
export function* composePortableRecipes(goal,fn,available,{step=()=>true,maxIterations=12}={}){
  if(maxIterations<2)return;
  const signature=transitionSignature(fn),[initial]=shareNativeExpressionRoots([goal]),
    queue=createNativeUtilityQueue(),states=new Map(),visited=new Map(),decoded=new Map(),
    matches=new WeakMap(),fields=new WeakMap(),found=new Map(),buckets=new Map();
  let initialSize=0,goalIdentity;
  const tick=(n=1)=>{if(!step(n))throw exhausted;};
  const slots=new Map(fn.parameters.map((p,i)=>["$"+i,p.type]));slots.set(base,fn.resultType);
  function rulesFor(shape){
    if(!buckets.has(shape))buckets.set(shape,available(shape));
    return buckets.get(shape);
  }
  function state(root,tail,depth){
    const key=nativeExpressionObjectHash(root);
    // A shorter path has more remaining search capacity. It may replace a
    // previously queued route, but an identical graph is emitted only once.
    if(visited.has(key)&&visited.get(key)<=depth)return;
    const graph=encodeNativeExpressionGraph([root]);tick(graph.nodes.length);
    // Only canonical positional inputs may enter a receiving body.
    if(graph.nodes.some(n=>n.op==="var"&&slots.get(n.name)!==n.type))return;
    visited.set(key,depth);
    const next={root,graph,key,tail,depth};
    states.set(key,next);queue.set(key,graph.nodes.length);
    if(depth>0)found.set(key,next);
    return next;
  }
  function candidate(s){
    const chain=[];
    for(let p=s.tail;p;p=p.previous)chain.push(p.entry);
    chain.reverse();
    const components=[...new Set(s.graph.nodes.map(componentReference).filter(Boolean))].sort(compare);
    return {template:s.graph,signature,relative:s.graph.nodes.some(n=>n.op==="var"&&n.name===base),
      ...(components.length?{components}:{}),
      role:hashObject(["gs-code/evolution-portable-composition-v1",signature,goalIdentity,s.graph]),
      method:"portable-dag",chain,composition:{goal:goalIdentity,nodesBefore:initialSize,nodesAfter:s.graph.nodes.length,steps:chain.length}};
  }
  const yielded=new Set();
  try{
    const start=state(initial,undefined,0);
    if(!start)return;
    initialSize=start.graph.nodes.length;goalIdentity=start.key;
    while(queue.size){
      tick();
      const {key}=queue.pop(),current=states.get(key);states.delete(key);
      if(current.depth>=2&&!yielded.has(key)){
        yielded.add(key);yield candidate(current);
      }
      if(current.depth>=maxIterations)continue;
      const nodes=vertices(current.root,tick);
      // Prefer inner vertices before their enclosing computations, allowing
      // several independent or nested rules to cooperate in one graph.
      for(const node of nodes){
        let known=matches.get(node);
        if(!known){known=new Map();matches.set(node,known);}
        for(const {id,recipe} of rulesFor(transitionRoot(node))){
          tick();
          if(recipe.schema!==componentRecipeSchema&&recipe.signature!==signature)continue;
          let roots=decoded.get(id);
          if(!roots){
            const [pattern]=shareEncodedNativeExpressionGraph(recipe.pattern),
              [template]=recipe.schema===componentRecipeSchema?[]:shareEncodedNativeExpressionGraph(recipe.template);
            roots=[pattern,template];decoded.set(id,roots);
          }
          if(!known.has(id))known.set(id,substitute(id,recipe,...roots,node,tick,fields)??null);
          const result=known.get(id);
          if(!result||result.root===node)continue;
          const root=replace(current.root,node,result.root,tick);
          if(root===current.root)continue;
          const entry={role:recipe.identity,origin:{learned:id},relation:result.binding,
            vertex:nativeExpressionObjectHash(node),replacement:nativeExpressionObjectHash(result.root)};
          state(root,{entry,previous:current.tail},current.depth+1);
        }
      }
    }
  }catch(error){if(error!==exhausted)throw error;}
  // Budget exhaustion must not discard a completed composition that
  // is already in the frontier. Single-step alternatives are retained
  // as fallbacks, since a different local contract can reject a larger
  // composition even when each abstract identity was established.
  const remaining=[...found.values()].filter(s=>!yielded.has(s.key));
  remaining.sort((a,b)=>Number(b.depth>=2)-Number(a.depth>=2)||
    a.graph.nodes.length-b.graph.nodes.length||a.depth-b.depth||compare(a.key,b.key));
  for(const s of remaining)yield candidate(s);
}
// Materialize selected component references jointly. The linker is the
// ordinary native declaration-closure linker, so shared dependencies and
// already present components retain their canonical identities. No
// synthetic helper wrapper or duplicate source program is needed.
export function materializePortableComponents(program,fragments,readRecipe,reservedCallers=[]){
  const selected=fragments.filter(f=>f.componentRecipe);
  if(!selected.length)return fragments.map(f=>f.operation);
  // A partial composition may subsequently synthesize the remaining
  // receiving bodies. Do not link a learned helper to such a mutable
  // declaration merely because its current computation matches.
  const callers=[...new Set([...fragments.map(f=>f.operation.target.function),...reservedCallers])],
    functions=new Map(program.functions.map(f=>[f.name,f]));
  const ids=[...new Set(selected.flatMap(f=>f.componentRecipe.components))].sort(compare),
    symbols=new Map(),additions=[];
  let draft=program;
  for(const id of ids){
    const recipe=readRecipe(id);
    if(!recipe||recipe.schema!==componentRecipeSchema)return;
    const linked=linkNativeComponent(draft,recipe.component.program,recipe.component.entry,{callers});
    symbols.set(id,linked.entry);
    if(linked.declarations.length){
      additions.push(...linked.declarations.map(declarationOperation));
      draft=validateNativeProgram({schema:program.schema,functions:[...draft.functions,...linked.declarations]},{prior:draft});
    }
  }
  const operations=[];
  for(const f of fragments){
    if(!f.componentRecipe){operations.push(f.operation);continue;}
    const recipe=f.componentRecipe,fn=functions.get(f.operation.target.function);
    if(!fn)return;
    // Resolve only symbolic calls in the abstract graph, before the
    // actual baseline body is substituted. Local names cannot be mistaken
    // for a portable component reference.
    const [root]=mapNativeExpressionGraph(shareEncodedNativeExpressionGraph(recipe.template),(n,args)=>{
      const id=componentReference(n);
      return id?{...n,callee:symbols.get(id),args}:args===undefined?n:{...n,args};
    });
    const bound=instantiateChainedRecipe({...recipe,template:encodeNativeExpressionGraph([root])},program,fn);
    if(!bound)return;
    operations.push(bound.operation);
  }
  return [...additions,...operations];
}
