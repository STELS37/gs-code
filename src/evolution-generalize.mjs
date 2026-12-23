// Generalized research candidates are derived from verified experiments.
// The placeholders live only in a recipe, never in an executable program.
// Instantiation produces ordinary local edits; the native repair verifier
// remains responsible for goals, contracts and all unintended behavior.
import {hashObject} from "./snapshot.mjs";
import {nativeNodeIdentity} from "./native-language.mjs";
import {isNativeInvocation} from "./native-values.mjs";
import {encodeNativeExpressionGraph,mapNativeExpressionGraph,nativeExpressionGraphHash,
  nativeExpressionObject,nativeExpressionObjectHash,nativeExpressionTransport,
  shareEncodedNativeExpressionGraph} from "./native-expression-graph.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {transitionBase,transitionSignature,relativeGoalTransitions} from "./evolution-chain.mjs";

const schema="gs-code/evolution-body-recipe-v1",baseSlot=transitionBase;
const unique=values=>[...new Set(values)].sort();
const compare=(a,b)=>a<b?-1:a>b?1:0;
function groups(goals){
  const result=new Map();
  for(const goal of goals){
    if(!result.has(goal.function))result.set(goal.function,[]);
    result.get(goal.function).push(goal);
  }
  return result;
}
function bindings(fn,prefix=""){
  return new Map(fn.parameters.map((p,i)=>[prefix+p.name,"$"+i]));
}
function rename(roots,names){
  return mapNativeExpressionGraph(roots,(e,args)=>{
    if(e.op==="var")return {...e,name:names(e.name)};
    return args===undefined?e:{...e,args};
  });
}
function goalIdentity(goal,names){
  const roots=goal.graph?shareEncodedNativeExpressionGraph(goal.graph):[goal.when,...goal.ensures];
  const [guard,...post]=rename(roots,names);
  return hashObject([goal.domain,nativeExpressionGraphHash([guard]),
    unique(post.map(e=>nativeExpressionGraphHash([e])))]);
}
// This coarse index forgets function names and argument spelling, but keeps
// types, literal values, guards, operators and the grouping of obligations.
// It can have false positives, which exact positional matching resolves.
// Computing it does not read any baseline or candidate program records.
export function generalizedGoalIndex(goals,{families=true}={}){
  const erase=name=>name.startsWith("arg.")?"$arg":name;
  const roles=[...groups(goals)].map(([name,list])=>({name,goals:list,
    ...(families?{family:hashObject(unique(list.map(g=>goalIdentity(g,erase))))}:{})}));
  roles.sort((a,b)=>compare(a.name,b.name));
  return {family:families?hashObject(["gs-code/evolution-goal-family-v1",roles.map(r=>r.family).sort()]):undefined,roles};
}
export const generalizedGoalFamily=goals=>generalizedGoalIndex(goals).family;
function goalProfile(fn,list){
  const slots=bindings(fn,"arg.");
  return hashObject([fn.parameters.map(p=>p.type),fn.resultType,
    unique(list.map(g=>goalIdentity(g,name=>slots.get(name)??name)))]);
}
function bodyShape(fn){
  const slots=bindings(fn);
  return nativeExpressionGraphHash(rename([fn.body],name=>slots.get(name)??name));
}
// Abstract every structurally identical occurrence of the old return
// computation. This is structural anti-unification, not algebraic matching.
// Calls in a captured old body can be replaced by the local body; residual
// calls have no independent callee binding in this recipe representation.
function abstractBody(before,after){
  const slots=bindings(before),oldHash=nativeExpressionObjectHash(before.body);
  const [result]=mapNativeExpressionGraph([after.body],(node,children)=>{
    const hash=hashObject(nativeExpressionObject(node,children?.map(c=>c.hash)));
    if(hash===oldHash)return {hash,expr:{op:"var",type:node.type,name:baseSlot}};
    if(isNativeInvocation(node)||children?.some(c=>!c.expr))return {hash};
    if(node.op==="var"){
      const name=slots.get(node.name);
      return {hash,...(name===undefined?{}:{expr:{...node,name}})};
    }
    return {hash,expr:children===undefined?node:{...node,args:children.map(c=>c.expr)}};
  });
  if(!result.expr)return;
  const graph=encodeNativeExpressionGraph([result.expr]);
  return {graph,relative:graph.nodes.some(n=>n.op==="var"&&n.name===baseSlot)};
}
// The existing exact-patch compiler has already checked declaration and
// contract compatibility in the source experiment. Generalize only its
// goal-directed body replacements; edits to other roles need a richer
// dependency binding representation. Source names do not enter the recipe
// identity. Different source tasks can derive the same transformation.
export function compileGeneralizedRecipe(before,after,goals,exactPatch){
  if(!exactPatch)return;
  const old=new Map(before.functions.map(f=>[f.name,f])),next=new Map(after.functions.map(f=>[f.name,f]));
  const task=groups(goals),changed=new Set(exactPatch.operations.map(op=>op.target.function));
  if([...changed].some(name=>!task.has(name)))return;
  const roles=[];
  for(const [name,list] of task){
    const a=old.get(name),b=next.get(name);
    if(!a||!b)return;
    const profile=goalProfile(a,list);
    const template=changed.has(name)?abstractBody(a,b):null;
    if(changed.has(name)&&!template)return;
    const relative=template?.relative??false,shape=relative?null:bodyShape(a);
    // Relative recipes are independent of the original return expression;
    // absolute replacements retain its normalized structural identity.
    const role=hashObject([profile,shape,template?.graph??null]);
    roles.push({profile,shape,role,relative,template:template?.graph??null,
      ...(relative?{signature:transitionSignature(a),transitions:relativeGoalTransitions(list,a)}:{})});
  }
  roles.sort((a,b)=>compare(a.profile,b.profile)||Number(a.relative)-Number(b.relative)||
    compare(a.role,b.role));
  return {schema,identity:hashObject([schema,roles.map(r=>r.role)]),roles,sites:changed.size};
}
function instantiate(template,fn){
  const slots=new Map(fn.parameters.map((p,i)=>["$"+i,p]));
  const [root]=mapNativeExpressionGraph(shareEncodedNativeExpressionGraph(template),(e,args)=>{
    if(e.op==="var"){
      if(e.name===baseSlot){
        if(fn.body.type!==e.type)throw new Error("GS generalized recipe result type mismatch");
        return fn.body;
      }
      const p=slots.get(e.name);
      if(!p||p.type!==e.type)throw new Error("GS generalized recipe parameter type mismatch");
      return {...e,name:p.name};
    }
    return args===undefined?e:{...e,args};
  });
  return root;
}
function roleOperation(role,program,fn){
  if(!role.template)return;
  const expr=instantiate(role.template,fn);
  if(nativeExpressionObjectHash(expr)===nativeExpressionObjectHash(fn.body))return;
  return {kind:"replace-expression",target:{function:fn.name,section:"body",path:[]},
    expectedNode:nativeNodeIdentity(program,fn.body),
    expression:program.schema===nativeGraphSchema?nativeExpressionTransport(expr):expr};
}
// Compose the positional templates before substituting the receiving body.
// This retains a canonical reusable transformation rather than copying
// the local body through each intermediate step.
export function compileChainedRecipe(chain,fn,method="structural"){
  const signature=transitionSignature(fn);
  let body={op:"var",type:fn.resultType,name:baseSlot};
  const parameters=fn.parameters.map((p,i)=>({...p,name:"$"+i}));
  for(const {role} of chain){
    if(!role.relative||role.signature!==signature)return;
    body=instantiate(role.template,{parameters,body});
  }
  const template=encodeNativeExpressionGraph([body]);
  return {template,signature,role:hashObject(["gs-code/evolution-chain-recipe-v1",signature,template]),
    relative:true,method,chain:chain.map(({role,origin,relation})=>({role:role.role,origin,relation}))};
}
export function instantiateChainedRecipe(recipe,program,fn){
  if(recipe.signature!==transitionSignature(fn))return;
  const operation=roleOperation(recipe,program,fn);
  if(!operation)return;
  const {template,signature,...provenance}=recipe;
  return {operation,...provenance};
}
// A fragment of a previously verified joint experiment is just a candidate
// for one role. Its source proof may depend on the other source roles.
export function createGeneralizedRoleMatcher(program,fn,goals){
  const profile=goalProfile(fn,goals);
  let shape;
  return role=>{
    if(!role.template||role.profile!==profile||
       !role.relative&&(shape??=bodyShape(fn))!==role.shape)return;
    const operation=roleOperation(role,program,fn);
    if(operation)return {operation,role:role.role,relative:role.relative};
  };
}
// Strict roles are allocated first because they require a body match.
// Relative roles use a canonical ordering of the remaining functions with
// the exact same positional goal profile, independent of the source body.
// The resulting binding is a candidate, never a proof of applicability.
export function instantiateGeneralizedRecipe(recipe,program,goals,maxSites){
  if(!recipe||recipe.schema!==schema||recipe.sites>maxSites)return;
  const byName=new Map(program.functions.map(f=>[f.name,f])),local=new Map(),
    strict=new Set(recipe.roles.filter(r=>!r.relative).map(r=>r.profile));
  const task=groups(goals);
  if(task.size!==recipe.roles.length)return;
  for(const [name,list] of task){
    const fn=byName.get(name);if(!fn)return;
    const key=goalProfile(fn,list);
    if(!local.has(key))local.set(key,[]);
    local.get(key).push({fn,shape:strict.has(key)?bodyShape(fn):null});
  }
  for(const choices of local.values())choices.sort((a,b)=>compare(a.fn.name,b.fn.name));
  const operations=[];let relativeBodies=0;
  for(const role of recipe.roles){
    const choices=local.get(role.profile);
    if(!choices?.length)return;
    const i=role.relative?0:choices.findIndex(c=>c.shape===role.shape);
    if(i<0)return;
    const [{fn}]=choices.splice(i,1);
    const operation=roleOperation(role,program,fn);
    if(!operation)continue;
    if(role.relative)relativeBodies++;
    operations.push(operation);
  }
  if(!operations.length||[...local.values()].some(choices=>choices.length))return;
  operations.sort((a,b)=>compare(a.target.function,b.target.function));
  return {operations,patch:hashObject(operations),transformation:recipe.identity,relativeBodies};
}
