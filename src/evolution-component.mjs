// Portable declaration recipes share the ordinary component codec, native
// proof kernel and evolution journal. Unlike expression recipes, they
// retain named invocation dependencies (e.g. an iterate step function).
import {hashObject} from "./snapshot.mjs";
import {validateNativeProgram,nativeDependencies,nativeFunctionTotal,nativeNodeIdentity} from "./native-language.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {isNativeInvocation,nativeTypes} from "./native-values.mjs";
import {nativeComponentIndex,exportNativeComponent} from "./native-components.mjs";
import {algorithmGoalTransitions} from "./evolution-algorithm.mjs";
import {transitionSignature} from "./evolution-chain.mjs";
import {decodeNativeExpressionGraph,encodeNativeExpressionGraph,mapNativeExpressionGraph} from "./native-expression-graph.mjs";
import {createNativeVerifier,verifyNativeRelationCertificate} from "./native-proof.mjs";

export const componentRecipeSchema="gs-code/evolution-component-v1";
const identityOf=r=>hashObject([componentRecipeSchema,r.signature,r.pattern,r.component.identity]);
const rootOf=pattern=>"algorithm:"+hashObject(pattern);

// Ordinary total calls already have a compact closed-expression path.
// Keep declaration recipes for components that need named steps or
// preserve partial-call semantics rather than duplicate existing rules.
const declarationNeeds=new WeakMap();
function needsDeclarations(program,index,entry){
  let cached=declarationNeeds.get(program);
  if(!cached){cached=new Map();declarationNeeds.set(program,cached);}
  if(cached.has(entry))return cached.get(entry);
  const functions=index.functions,seen=new Set(),pending=[entry];
  const vertices=new Set();
  while(pending.length){
    const name=pending.pop();
    if(seen.has(name))continue;
    seen.add(name);
    if(cached.has(name)){
      if(cached.get(name)){cached.set(entry,true);return true;}
      continue;
    }
    const fn=functions.get(name),stack=[fn.body];
    while(stack.length){
      const node=stack.pop();
      if(vertices.has(node))continue;
      vertices.add(node);
      if(isNativeInvocation(node)&&(node.op!=="call"||!nativeFunctionTotal(program,node.callee))){
        cached.set(entry,true);return true;
      }
      if(node.args)stack.push(...node.args);
    }
    pending.push(...nativeDependencies(fn));
  }
  for(const name of seen)cached.set(name,false);
  return false;
}
function forward(fn){
  const body=fn.body;
  return body.op==="call"&&body.args.length===fn.parameters.length&&
    body.args.every((arg,i)=>arg.op==="var"&&arg.name===fn.parameters[i].name)?body.callee:undefined;
}
export function* acceptedComponentAlternatives(before,after,goals){
  const previous=nativeComponentIndex(before),next=nativeComponentIndex(after),byName=new Map();
  for(const goal of goals){
    if(!byName.has(goal.function))byName.set(goal.function,[]);
    byName.get(goal.function).push(goal);
  }
  for(const [name,list] of byName){
    const a=previous.functions.get(name),b=next.functions.get(name);
    if(!a||!b||transitionSignature(a)!==transitionSignature(b))continue;
    const targets=algorithmGoalTransitions(list,a).filter(target=>!target.relative);
    if(!targets.length||!needsDeclarations(after,next,name)||previous.get(name).identity===next.get(name).identity)continue;
    // A previously linked wrapper should not create a new recipe at
    // each acceptance. Try its innermost exact argument forwarder first.
    // If a wider domain is not proved, retain the wrapper as an alternative.
    const entries=[name];
    while(forward(next.functions.get(entries.at(-1)))){
      const child=forward(next.functions.get(entries.at(-1)));
      if(transitionSignature(next.functions.get(child))!==transitionSignature(b))break;
      entries.push(child);
    }
    const components=entries.reverse().map(entry=>exportNativeComponent(after,entry));
    for(const target of targets){
      yield components.map(component=>{
        const recipe={schema:componentRecipeSchema,signature:transitionSignature(a),inputTypes:a.parameters.map(p=>p.type),
          resultType:a.resultType,relative:false,parameters:0,pattern:target.pattern,root:target.root,component};
        return {...recipe,identity:identityOf(recipe)};
      });
    }
  }
}

function decodeRecipe(recipe){
  try{
    if(recipe?.schema!==componentRecipeSchema||recipe.relative!==false||recipe.parameters!==0||
      !Array.isArray(recipe.inputTypes)||recipe.inputTypes.some(t=>!nativeTypes.includes(t))||
      !nativeTypes.includes(recipe.resultType)||recipe.signature!==hashObject([recipe.inputTypes,recipe.resultType])||
      recipe.root!==rootOf(recipe.pattern)||recipe.identity!==identityOf(recipe))return;
    const program=validateNativeProgram(recipe.component.program);
    const fn=program.functions.find(f=>f.name===recipe.component.entry);
    if(!fn||transitionSignature(fn)!==recipe.signature||
      hashObject(exportNativeComponent(program,fn.name))!==hashObject(recipe.component))return;
    const bindings=new Map(recipe.inputTypes.map((type,i)=>["$"+i,type]));
    if(recipe.pattern?.roots?.length!==1)return;
    const [pattern]=decodeNativeExpressionGraph(recipe.pattern,bindings);
    if(pattern.type!==recipe.resultType||hashObject(encodeNativeExpressionGraph([pattern]))!==hashObject(recipe.pattern))return;
    return {program,fn,pattern};
  }catch{return;}
}
export function validComponentRecipe(recipe){return Boolean(decodeRecipe(recipe));}

export async function verifyComponentRecipe(recipe,{resources}={}){
  const decoded=decodeRecipe(recipe);if(!decoded)return false;
  const {program,fn,pattern}=decoded;
  // Prove the independently supplied specification on the declared
  // entry domain. Keep the complete canonical dependency graph, and
  // never treat the source task's evidence as a proof for this domain.
  const [body]=mapNativeExpressionGraph([pattern],(node,args)=>node.op==="var"?
    {...node,name:fn.parameters[Number(node.name.slice(1))].name}:args===undefined?node:{...node,args});
  const baseline=validateNativeProgram({schema:nativeGraphSchema,functions:program.functions.map(f=>f!==fn?f:{
    name:fn.name,parameters:fn.parameters,resultType:fn.resultType,requires:fn.requires,ensures:[],body})});
  const verifier=await createNativeVerifier({solver:"native",proofSpace:false,...(resources?{resources}:{})});
  try{
    const contracts=await verifier.checkProgram(program);
    if(contracts.functions.some(f=>!["proven","unchecked"].includes(f.status)))return false;
    const goal=fn.name+"=before.result",selector={kind:"goal",goal};
    if((await verifier.verifyGoals(baseline,program,[goal])).status!=="proven")return false;
    const evidence=await verifier.relationCertificate(baseline,program,selector);
    return evidence.status!=="available"||
      verifyNativeRelationCertificate(baseline,program,selector,evidence.certificate).status==="verified";
  }finally{await verifier.close();}
}

export function instantiateComponentRecipe(recipe,program,fn,target){
  if(target.relative||recipe.signature!==transitionSignature(fn)||recipe.root!==target.root||
    hashObject(recipe.pattern)!==hashObject(target.pattern)||!validComponentRecipe(recipe))return;
  return {operation:{kind:"link-component",target:{function:fn.name,section:"body",path:[]},
    expectedNode:nativeNodeIdentity(program,fn.body),component:recipe.component.program,entry:recipe.component.entry,
    arguments:fn.parameters.map(p=>({op:"var",type:p.type,name:p.name}))},
    role:recipe.identity,relative:false,algorithm:{identity:recipe.identity,component:recipe.component.identity,
      declarations:recipe.component.functions,specification:recipe.root}};
}
