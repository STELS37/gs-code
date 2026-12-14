// Closed algorithm graphs reuse the existing learned record space. A
// source call graph contributes a shared typed computation, not names or
// source declarations. Total ordinary calls can be substituted without
// losing eager argument definedness. Receiving edits remain body edits.
import {hashObject} from "./snapshot.mjs";
import {nativeExactGoalResults,nativeFunctionTotal,nativeNodeIdentity,validateNativeProgram,nativeDependencies} from "./native-language.mjs";
import {nativeTypes,isNativeInvocation} from "./native-values.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {mapNativeExpressionGraph,encodeNativeExpressionGraph,decodeNativeExpressionGraph,
  shareEncodedNativeExpressionGraph,shareNativeExpressionRoots,nativeExpressionObjectHash,nativeExpressionTransport} from "./native-expression-graph.mjs";
import {transitionSignature,isRingTransition} from "./evolution-chain.mjs";
import {createNativeVerifier,verifyNativeRelationCertificate} from "./native-proof.mjs";

export const algorithmSchema="gs-code/evolution-algorithm-v1";
const baseSlot="$base",compare=(a,b)=>a<b?-1:a>b?1:0;
const graphRoot=pattern=>"algorithm:"+hashObject(pattern);
const identityOf=r=>hashObject([algorithmSchema,r.signature,r.relative,r.pattern,r.template]);
const signatureOf=r=>hashObject([r.inputTypes,r.resultType]);
const namesOf=fn=>new Map(fn.parameters.map((p,i)=>["arg."+p.name,"$"+i]));
function relative(root){
  return mapNativeExpressionGraph([root],(n,args)=>n.op==="var"&&n.name===baseSlot||Boolean(args?.some(Boolean)))[0];
}
export function algorithmGoalTransitions(goals,fn){
  const names=namesOf(fn);names.set("before.result",baseSlot);
  const result=new Map();
  for(const goal of goals){
    const [guard,...post]=goal.graph?shareEncodedNativeExpressionGraph(goal.graph):[goal.when,...goal.ensures];
    if(guard.op!=="literal"||guard.value!==true)continue;
    for(const predicate of post)for(const root of nativeExactGoalResults(predicate)){
      if(root.type!==fn.resultType||!root.args?.length)continue;
      const [normalized]=mapNativeExpressionGraph([root],(n,args)=>n.op==="var"?{...n,name:names.get(n.name)}:
        args===undefined?n:{...n,args});
      const pattern=encodeNativeExpressionGraph([normalized]),key=graphRoot(pattern);
      result.set(key,{root:key,pattern,relative:relative(normalized)});
    }
  }
  return [...result.values()].sort((a,b)=>compare(a.root,b.root));
}

// Expand a closed acyclic call graph by positional substitution. The memo
// shares repeated invocations with identical actual DAG roots; expansion
// never enumerates repeated expression paths. The source function's old
// body is a distinguished input only when the exact goal uses it.
function stableBaseDependencies(fn,old,next){
  const seen=new Set(),pending=nativeDependencies(fn);
  while(pending.length){
    const name=pending.pop();
    if(seen.has(name))continue;
    seen.add(name);
    const previous=old.get(name),current=next.get(name);
    if(!previous||previous.semanticHash!==current?.semanticHash)return false;
    pending.push(...nativeDependencies(previous));
  }
  return true;
}
function closeBody(before,after,program,usesBase,old,functions){
  const memo=new Map();
  const oldHash=usesBase&&stableBaseDependencies(before,old,functions)?nativeExpressionObjectHash(before.body):undefined;
  let work=0,expanded=0;
  const exhausted=Symbol("algorithm closure work");
  const tick=()=>{if(++work>100000)throw exhausted;};
  function expand(root,env){
    return mapNativeExpressionGraph([root],(node,args)=>{
      tick();

      if(node.op==="var")return env.get(node.name);
      if(args?.some(a=>a===undefined))return;
      if(isNativeInvocation(node)){
        // Iteration carries a named step declaration and cannot be erased
        // by ordinary substitution. Retain the existing native semantics.
        if(node.op!=="call"||!nativeFunctionTotal(program,node.callee))return;
        const fn=functions.get(node.callee);
        if(!fn)return;
        const key=hashObject([node.callee,args.map(nativeExpressionObjectHash)]);
        if(memo.has(key))return memo.get(key);
        const body=expand(fn.body,new Map(fn.parameters.map((p,i)=>[p.name,args[i]])));
        const shared=body?shareNativeExpressionRoots([body])[0]:undefined;
        memo.set(key,shared);expanded++;
        return shared;
      }
      return args===undefined?node:{...node,args};
    })[0];
  }
  try{
    const env=new Map(after.parameters.map((p,i)=>[p.name,{op:"var",type:p.type,name:"$"+i}]));
    // Capture the historical result before expanding dependencies: a
    // callee inside the captured subgraph is not part of the new recipe.
    const base={op:"var",type:before.resultType,name:baseSlot};
    env.set(baseSlot,base);
    const [template]=oldHash===undefined?[after.body]:mapNativeExpressionGraph([after.body],(node,args)=>
      nativeExpressionObjectHash(node)===oldHash?base:args===undefined?node:{...node,args});
    const root=expand(template,env);
    return root?{root,expanded}:undefined;
  }catch(error){if(error===exhausted||error instanceof RangeError)return;throw error;}
}
export function* acceptedAlgorithmAlternatives(before,after,goals){
  const old=new Map(before.functions.map(f=>[f.name,f])),next=new Map(after.functions.map(f=>[f.name,f])),groups=new Map();
  for(const goal of goals){
    if(!groups.has(goal.function))groups.set(goal.function,[]);
    groups.get(goal.function).push(goal);
  }
  for(const [name,list] of groups){
    const a=old.get(name),b=next.get(name);
    if(!a||!b||transitionSignature(a)!==transitionSignature(b)||
      nativeExpressionObjectHash(a.body)===nativeExpressionObjectHash(b.body))continue;
    const closures=new Map();
    for(const target of algorithmGoalTransitions(list,a)){
      if(!closures.has(target.relative))closures.set(target.relative,closeBody(a,b,after,target.relative,old,next));
      const closed=closures.get(target.relative);
      if(!closed)continue;
      const [pattern]=shareEncodedNativeExpressionGraph(target.pattern);
      // Preserve the smaller, stronger polynomial abstraction for the
      // already supported relative ring transformations. A genuine call
      // closure or non-ring computation adds a new algorithmic capability.
      if(!closed.expanded&&isRingTransition(pattern))continue;
      if(!closed.expanded&&relative(closed.root)!==target.relative)continue;
      const recipe={schema:algorithmSchema,signature:transitionSignature(a),inputTypes:a.parameters.map(p=>p.type),
        resultType:a.resultType,relative:target.relative,pattern:target.pattern,
        template:encodeNativeExpressionGraph([closed.root]),parameters:0,root:target.root};
      recipe.identity=identityOf(recipe);
      yield [recipe];
    }
  }
}

// Decode exactly the canonical typed relation and implementation before
// making a synthetic proof obligation. Signatures and derived metadata
// are checked, even if a record's outer content hash is valid.
function decodeRecipe(recipe){
  try{
    if(recipe?.schema!==algorithmSchema||!Array.isArray(recipe.inputTypes)||
      recipe.inputTypes.some(t=>!nativeTypes.includes(t))||!nativeTypes.includes(recipe.resultType)||
      typeof recipe.relative!=="boolean"||recipe.parameters!==0||
      recipe.signature!==signatureOf(recipe)||recipe.identity!==identityOf(recipe)||
      recipe.root!==graphRoot(recipe.pattern))return;
    const bindings=new Map(recipe.inputTypes.map((type,i)=>["$"+i,type]));
    if(recipe.relative)bindings.set(baseSlot,recipe.resultType);
    const roots=[recipe.pattern,recipe.template].map(graph=>{
      if(graph?.roots?.length!==1)throw new Error("Expected a single algorithm root");
      const [node]=decodeNativeExpressionGraph(graph,bindings);
      if(node.type!==recipe.resultType||hashObject(encodeNativeExpressionGraph([node]))!==hashObject(graph))
        throw new Error("Noncanonical algorithm graph");
      return node;
    });
    if(relative(roots[0])!==recipe.relative)return;
    return roots;
  }catch{return;}
}
export function validAlgorithmRecipe(recipe){return Boolean(decodeRecipe(recipe));}

export async function verifyAlgorithmRecipe(recipe,{resources}={}){
  const roots=decodeRecipe(recipe);if(!roots)return false;
  const parameters=recipe.inputTypes.map((type,i)=>({name:"p"+i,type}));
  if(recipe.relative)parameters.push({name:"base",type:recipe.resultType});
  const names=new Map(recipe.inputTypes.map((_,i)=>["$"+i,"p"+i]));names.set(baseSlot,"base");
  const programs=roots.map(root=>{
    const [body]=mapNativeExpressionGraph([root],(node,args)=>node.op==="var"?{...node,name:names.get(node.name)}:
      args===undefined?node:{...node,args});
    return validateNativeProgram({schema:nativeGraphSchema,functions:[{name:"algorithm",parameters,resultType:recipe.resultType,
      requires:[],ensures:[],body}]});
  });
  const verifier=await createNativeVerifier({solver:"native",proofSpace:false,...(resources?{resources}:{})});
  try{
    const goal="algorithm=before.result",selector={kind:"goal",goal};
    const report=await verifier.verifyGoals(programs[0],programs[1],[goal]);
    if(report.status!=="proven")return false;
    // When the ordinary native verifier emits a portable proof, replay
    // it independently as well. Other constructive native proofs retain
    // the same established status used by the rest of GS.
    const certificate=await verifier.relationCertificate(programs[0],programs[1],selector);
    return certificate.status!=="available"||
      verifyNativeRelationCertificate(programs[0],programs[1],selector,certificate.certificate).status==="verified";
  }finally{await verifier.close();}
}

export function instantiateAlgorithmRecipe(recipe,program,fn,target){
  if(recipe.signature!==transitionSignature(fn)||recipe.root!==target.root||recipe.relative!==target.relative||
    hashObject(recipe.pattern)!==hashObject(target.pattern))return;
  const roots=decodeRecipe(recipe);if(!roots)return;
  const slots=new Map(fn.parameters.map((p,i)=>["$"+i,p.name]));
  const [body]=mapNativeExpressionGraph([roots[1]],(node,args)=>{
    if(node.op==="var")return node.name===baseSlot?fn.body:{...node,name:slots.get(node.name)};
    return args===undefined?node:{...node,args};
  });
  if(nativeExpressionObjectHash(body)===nativeExpressionObjectHash(fn.body))return;
  return {operation:{kind:"replace-expression",target:{function:fn.name,section:"body",path:[]},
    expectedNode:nativeNodeIdentity(program,fn.body),expression:program.schema===nativeGraphSchema?nativeExpressionTransport(body):body},
    role:recipe.identity,relative:recipe.relative,algorithm:{identity:recipe.identity,nodes:recipe.template.nodes.length,
      specification:recipe.root}};
}
