import {additivePolynomialRecurrence} from "./native-recurrence.mjs";
import {countedRecurrence} from "./native-recurrence-state.mjs";
import {lowerScaledRecurrences} from "./native-recurrence-scaled.mjs";
import {NativeTheoryUndecided,requireNumericTheory,textPrimitives,isNativeInvocation,isNativeIteration,encodeNativeValue,decodeNativeValue,nativeEqual,nativeRecordFields,isNativeRecordType,isNativeGenericSequenceType,nativeSequenceElementType,nativeSequenceValue,nativeChoiceCases,isNativeChoiceType,variant} from "./native-values.mjs";
import {createLinearAlgebra,LinearUndecided} from "./native-linear.mjs";

import {createNativeIntegerBasis} from "./native-polynomial.mjs";

import {nativeSequenceBuilderPlan,nativeFixedSequenceLength} from "./native-append.mjs";
import {nativeSequenceObservation,nativeSequenceObservationMatches} from "./native-semantics.mjs";
import {nativePointwiseEquation} from "./native-constructive.mjs";
import {checkLinearRefutation} from "./native-linear-certificate.mjs";
import {nativeResourceClient,nativeResources} from "./native-resources.mjs";
import {createNativeWorkCoordinator} from "./native-work.mjs";
import {nativeProofSpaceDirectory} from "./native-proof-space.mjs";
import {nativeFormulaIdentity,nativeFormulaEvidence,reuseNativeFormula,nativeCanonicalFormulaEvidence,reuseNativeCanonicalFormula,nativeTheoremCores,nativeTheoremAnchors,transferNativeTheorem,createNativeBranchCandidates} from "./native-knowledge.mjs";
// Symbolic verifier for pure native programs. Proof identity is distinct from
// source identity; the execution identity of a dependency excludes its own
// postconditions, which are checked independently and are not runtime effects.
import {compileNative,parseNativeGoal,validateNativeProgram,isCanonicalNativeProgram,nativeDependencies,nativeFunctionTotal,validateNativeExpression,nativeArguments,nativeExactGoalResults,evaluateNative,evaluateNativeFunctionBody,NativePreconditionError} from "./native-language.mjs";
import {hashObject} from "./snapshot.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {nativeComputationIndex} from "./native-computation.mjs";
import {mapNativeExpressionGraph,encodeNativeExpressionGraph,decodeNativeExpressionGraph,nativeExpressionGraphStats,evaluateNativeGraph,everyNativeGraph,shareEncodedNativeExpressionGraph,shareNativeExpressionRoots,nativeExpressionObjectHash} from "./native-expression-graph.mjs";

function buildPlans(program,previous){
  const source=new Map(program.functions.map(f=>[f.name,f]));
  const byName=new Map(),byExecution=new Map(),next=new Map();
  function plan(name){
    if(byName.has(name))return byName.get(name);
    const fn=source.get(name),deps=new Map();
    for(const name of nativeDependencies(fn))deps.set(name,plan(name).executionHash);
    const key=deps.size?hashObject([fn.semanticHash,[...deps].sort()]):fn.semanticHash;
    let p=previous.get(key);
    if(!p){
      const names=new Map(fn.parameters.map(({name},i)=>[name,"$"+i]));
      names.set("result","result");
      const roots=shareNativeExpressionRoots(mapNativeExpressionGraph([fn.body,...fn.requires,...fn.ensures],(e,args)=>{
        if(e.op==="var")return {...e,name:names.get(e.name)};
        if(isNativeInvocation(e))return {...e,callee:deps.get(e.callee),args};
        return args===undefined?e:{...e,args};
      }));
      const graph=program.schema===nativeGraphSchema;
      const execution={schema:graph?"gs-code/native-execution-graph-v1":"gs-code/native-execution-v1",
        parameters:fn.parameters.map(({type},i)=>({name:"$"+i,type})),
        resultType:fn.resultType,requires:roots.slice(1,1+fn.requires.length),body:roots[0]};
      const executionHash=graph?hashObject(["gs-code/native-execution-graph-v1",
        execution.parameters,execution.resultType,execution.requires.map(nativeExpressionObjectHash),
        nativeExpressionObjectHash(execution.body)]):hashObject(execution);
      const proof={schema:"gs-code/native-obligation-v2",executionHash,ensures:roots.slice(1+fn.requires.length)};
      const proofHash=graph?hashObject(["gs-code/native-obligation-graph-v1",executionHash,
        proof.ensures.map(nativeExpressionObjectHash)]):hashObject(proof);
      p={execution,executionHash,proofHash,ensures:proof.ensures,hasCalls:deps.size>0,graph};
    }
    next.set(key,p);byName.set(name,p);
    byExecution.set(p.executionHash,p.execution);
    return p;
  }
  for(const f of program.functions)plan(f.name);
  return {source,byName,byExecution,next,total:name=>nativeFunctionTotal(program,name)};
}

// A contract is a mathematical interface, independent of the implementation.
// Only a currently established callee may be used as a premise.
const abstraction=Symbol("verified call abstraction");
function contractInterface(p){
  if(p.contractInterface)return p.contractInterface;
  const contract={parameters:p.execution.parameters,resultType:p.execution.resultType,
    requires:p.execution.requires,ensures:p.ensures};
  const hash=p.graph?hashObject(["gs-code/contract-interface-graph-v1",contract.parameters,contract.resultType,
    contract.requires.map(nativeExpressionObjectHash),contract.ensures.map(nativeExpressionObjectHash)]):
    hashObject(["gs-code/contract-interface-v1",contract]);
  return p.contractInterface={...contract,hash};
}
function compositionPlan(fn,p,established,prepared,memo){
  if(!p.hasCalls||!p.ensures.length||containsIteration(fn.body)||p.ensures.some(e=>anyExpression(e,isNativeInvocation)))return;
  const contracts=new Map(),dependencies=new Map();
  let usesExternal=false;
  for(const name of nativeDependencies(fn)){
    const proof=established.get(name);
    if(!proof)return;
    usesExternal||=proof.proofBackend==="z3";
    const contract=contractInterface(prepared.byName.get(name));
    if(contract.ensures.some(e=>anyExpression(e,isNativeInvocation)))return;
    dependencies.set(name,contract.hash);contracts.set(contract.hash,contract);
  }
  const key=[...dependencies.values()].join(":");
  const cached=memo.get(fn);
  if(cached?.key===key)return {...cached.plan,usesExternal};
  const names=new Map(fn.parameters.map((p,i)=>[p.name,"$"+i]));
  const slots=new Map(),parameters=[...p.execution.parameters];
  const normalize=e=>{
    if(e.op==="var")return {...e,name:names.get(e.name)};
    if(e.op==="call"){
      const callee=dependencies.get(e.callee);
      const node={...e,callee,args:e.args.map(normalize)};
      const name="$call"+slots.size;
      slots.set(node,name);parameters.push({name,type:e.type});
      return node;
    }
    return e.args?{...e,args:e.args.map(normalize)}:e;
  };
  const body=normalize(fn.body);
  const hash=p.graph?hashObject(["gs-code/composed-obligation-graph-v1",p.execution.parameters,p.execution.resultType,
    p.execution.requires.map(nativeExpressionObjectHash),p.ensures.map(nativeExpressionObjectHash),nativeExpressionObjectHash(body)]):
    hashObject(["gs-code/composed-obligation-v1",p.execution.parameters,
      p.execution.resultType,p.execution.requires,p.ensures,body]);
  const plan={hash,body,parameters,contracts,slots,p};
  memo.set(fn,{key,plan});
  return {...plan,usesExternal};
}
// Small constructive rules over compiler-owned, typed expressions.
// Unlike search, each rule establishes its conclusion by substitution or
// direct application of an already established contract.
function anyExpression(root,predicate){
  const seen=new Set(),pending=[root];
  while(pending.length){
    const e=pending.pop();
    if(seen.has(e))continue;
    if(predicate(e))return true;
    seen.add(e);for(const a of e.args??[])pending.push(a);
  }
  return false;
}
function containsIteration(e){return anyExpression(e,isNativeIteration);}
function sameExpression(a,b){
  return a===b||!!a&&!!b&&nativeExpressionObjectHash(a)===nativeExpressionObjectHash(b);
}
function substituteResult(e,body){
  return mapNativeExpressionGraph([e],(node,args)=>node.op==="var"&&node.name==="result"?body:
    args===undefined?node:{...node,args})[0];
}
// Equational laws of total immutable text operations. They are used only
// for call-free terms (contracts and pure bodies), never to discard a
// potentially failing call. Concrete text operations share runtime semantics.
const intTerm=value=>({op:"literal",type:"int",value:String(value)});
const textTerm=value=>({op:"literal",type:"text",value});
const exactInt=e=>e.op==="literal"&&e.type==="int"?BigInt(e.value):
  e.op==="neg"&&e.args[0].op==="literal"?-BigInt(e.args[0].value):undefined;
const isEmpty=e=>e.op==="literal"&&e.type==="text"&&e.value==="";
function normalizeText(e){
  if(!e.args)return e;
  const args=e.args.map(normalizeText),out={...e,args};
  const [a,b,c]=args;
  if(Object.hasOwn(textPrimitives,e.op)&&args.every(x=>x.op==="literal"||exactInt(x)!==undefined)){
    const values=args.map(x=>x.type==="int"?exactInt(x):x.value);
    const v=textPrimitives[e.op](...values);
    return typeof v==="bigint"?intTerm(v):textTerm(v);
  }
  if(e.op==="text_concat"){
    if(isEmpty(a))return b;
    if(isEmpty(b))return a;
  }
  if(e.op==="text_len"&&a.op==="text_concat"){
    return normalizeText({op:"add",type:"int",args:a.args.map(arg=>({op:"text_len",type:"int",args:[arg]}))});
  }
  if(e.op==="text_slice"){
    const start=exactInt(b),end=exactInt(c);
    if(isEmpty(a)||start!==undefined&&end!==undefined&&start>=end)return textTerm("");
    if(start!==undefined&&start<=0n&&c.op==="text_len"&&sameExpression(a,c.args[0]))return a;
  }
  if(e.op==="text_at"){
    const index=exactInt(b);
    if(isEmpty(a)||index!==undefined&&index<0n||b.op==="text_len"&&sameExpression(a,b.args[0]))return intTerm(-1);
  }
  return out;
}
// Free-word normal form for concatenation over immutable code units. Literal
// runs are merged; variable order is retained. This is an exact equational
// theory, not sampled string testing.
function textWord(e){
  if(e.type!=="text")return;
  const parts=[];
  function visit(node){
    if(node.op==="literal"){
      if(node.value==="")return true;
      if(typeof parts.at(-1)==="string")parts[parts.length-1]+=node.value;
      else parts.push(node.value);
      return true;
    }
    if(node.op==="var"){parts.push({name:node.name});return true;}
    return node.op==="text_concat"&&node.args.every(visit);
  }
  return visit(e)?parts:undefined;
}
function sameWord(a,b){
  const x=textWord(a),y=textWord(b);
  return x!==undefined&&y!==undefined&&x.length===y.length&&x.every((v,i)=>
    typeof v==="string"?v===y[i]:typeof y[i]==="object"&&v.name===y[i].name);
}
function wordWitness(a,b,parameters){
  const x=textWord(a),y=textWord(b);
  if(!x||!y||sameWord(a,b))return;
  // A fresh non-alphanumeric delimiter yields a uniquely decodable word
  // for every variable. No literal can contain that delimiter, so distinct
  // normalized words have different concrete expansions.
  const used=new Uint8Array(65536);
  for(const part of [...x,...y])if(typeof part==="string")
    for(let i=0;i<part.length;i++)used[part.charCodeAt(i)]=1;
  let marker=-1;
  for(let c=128;c<65536;c++)if(!used[c]){marker=c;break;}
  if(marker<0)for(let c=0;c<32;c++)if(!used[c]){marker=c;break;}
  if(marker<0)return; // No fresh delimiter: this witness construction is incomplete.
  const boundary=String.fromCharCode(marker);
  return new Map(parameters.map((p,i)=>[p.name,p.type==="text"?boundary+i.toString(36)+boundary:p.type==="int"?0n:p.type==="ints"?Object.freeze([]):false]));
}
function textBounds(e){
  if(e.op==="text_at")return [-1n,65535n];
  if(e.op==="text_len"||e.op==="ints_len")return [0n,undefined];
  const value=exactInt(e);
  if(value!==undefined)return [value,value];
  if(e.op==="add"||e.op==="sub"){
    const [al,au]=textBounds(e.args[0]),[bl,bu]=textBounds(e.args[1]);
    const add=(a,b)=>a!==undefined&&b!==undefined?a+b:undefined;
    const neg=a=>a===undefined?undefined:-a;
    return e.op==="add"?[add(al,bl),add(au,bu)]:[add(al,neg(bu)),add(au,neg(bl))];
  }
  return [undefined,undefined];
}
// Embed total integer-valued subterms in the existing exact ring algebra.
// An equality in this freer algebra holds for every valuation of the
// opaque terms (including lengths), so no assumptions about them are needed.
function sameTotalIntegerRing(a,b){
  if(a.type!=="int"||b.type!=="int"||anyExpression(a,isNativeInvocation)||anyExpression(b,isNativeInvocation))return false;
  const atoms=new Map(),memo=new Map(),exhausted=Symbol("ring proof budget");
  let work=0;
  const tick=(n=1)=>{if((work+=n)>100000)throw exhausted;};
  function abstract(e){
    if(memo.has(e))return memo.get(e);
    tick();
    let result;
    if(e.op==="literal")result=e;
    else if(e.op==="add"||e.op==="sub"||e.op==="mul"||e.op==="neg")
      result={...e,args:e.args.map(abstract)};
    else{
      const key=nativeExpressionObjectHash(e);
      if(!atoms.has(key))atoms.set(key,"$atom"+atoms.size);
      result={op:"var",type:"int",name:atoms.get(key)};
    }
    memo.set(e,result);return result;
  }
  try{
    const x=abstract(a),y=abstract(b);
    const basis=createNativeIntegerBasis([...atoms.values()],tick);
    return basis.normalForm(x)===basis.normalForm(y);
  }catch(error){if(error===exhausted)return false;throw error;}
}
function structurallyTrue(e,extended=false){
  if(e.op==="literal")return e.value===true;
  if(e.op==="and")return e.args.every(a=>structurallyTrue(a,extended));
  if(e.op==="or")return e.args.some(a=>structurallyTrue(a,extended));
  if(e.op==="not")return e.args[0].op==="literal"&&e.args[0].value===false;
  if(["eq","gte","lte"].includes(e.op)&&sameExpression(e.args[0],e.args[1]))return true;
  if(e.op==="eq"){
    const [a,b]=e.args;
    if((nativeSequenceObservationMatches(a,b,nativeExpressionObjectHash)||
      nativeSequenceObservationMatches(b,a,nativeExpressionObjectHash))&&!anyExpression(e,isNativeInvocation))return true;
  }
  if(!extended)return false;
  if(e.op==="eq"&&sameWord(e.args[0],e.args[1]))return true;

  if(e.op==="eq"&&sameTotalIntegerRing(e.args[0],e.args[1]))return true;
  if(["gte","lte","gt","lt"].includes(e.op)){
    const [a,b]=["gte","gt"].includes(e.op)?e.args:[e.args[1],e.args[0]];
    const [lower]=textBounds(a),[,upper]=textBounds(b);
    return lower!==undefined&&upper!==undefined&&
      (["gt","lt"].includes(e.op)?lower>upper:lower>=upper);
  }
  if(["eq","ne"].includes(e.op)&&e.args.every(a=>a.op==="literal"))
    return e.op==="eq"?e.args[0].value===e.args[1].value:e.args[0].value!==e.args[1].value;
  return false;
}
function usesText(e){return anyExpression(e,n=>n.type==="text");}
function normalizeCollection(root,appendFor){
  const memo=new Map(),derived=new Map(),exhausted=Symbol("collection normalization effort");
  let work=0;
  function tick(n=1){if((work+=n)>100000)throw exhausted;}
  function normalize(e){
    if(memo.has(e))return memo.get(e);
    tick(1+(e.args?.length??0));
    const value=rewrite(e);memo.set(e,value);return value;
  }
  function derive(e){
    const key=nativeExpressionObjectHash(e);
    if(!derived.has(key))derived.set(key,normalize(e));
    return derived.get(key);
  }
  const length=value=>({op:value.type==="ints"?"ints_len":"seq_len",type:"int",args:[value]});
  function projectLength(value){
    if(value.op==="ints")return intTerm(value.args.length);
    if(value.op==="seq")return intTerm(value.args.length-1);
    if(["map","map_ints","ints_set","seq_set"].includes(value.op))
      return derive(length(value.args[0]));
    if(value.op==="ints_concat"||value.op==="seq_concat")
      return {op:"add",type:"int",args:value.args.map(arg=>derive(length(arg)))};
    if(value.op==="if"){
      const lengths=value.args.slice(1).map(arg=>derive(length(arg)));
      if(sameExpression(...lengths))return lengths[0];
    }
    if(value.type!=="ints"||typeof appendFor!=="function")return;
    if(value.op==="call"&&appendFor(value.callee)?.kind==="set")
      return derive(length(value.args[0]));
    // Induction on a structurally certified, total append recurrence:
    // each admitted step adds exactly width elements, regardless of values.
    if(value.op==="fold"||value.op==="iterate"){
      const plan=appendFor(value.callee);
      if(plan&&(!plan.guard||plan.kind==="set")){
        const [source,seed]=value.args,op=(op,type,...args)=>({op,type,args});
        if(plan.kind==="set")return derive(length(seed));
        const iterations=value.op==="fold"?op(source.type==="text"?"text_len":"ints_len","int",source):
          op("if","int",op("gt","bool",source,intTerm(0)),source,intTerm(0));
        return derive(op("add","int",length(seed),op("mul","int",intTerm(plan.width),iterations)));
      }
    }
  }
  function rewrite(e){
    if(!e.args)return e;
    // A length observation must not materialize the values being counted.
    // This is especially important for a shared concat DAG of literals.
    const isLength=e.op==="ints_len"||e.op==="seq_len";
    if(isLength){
      const result=projectLength(e.args[0]);
      if(result)return result;
    }
    const args=e.args.map(normalize),out={...e,args};
    const [a,b,c]=args;
    if(isLength)return projectLength(a)??out;
    if(e.op==="ints_concat"){
      if(a.op==="ints"&&!a.args.length)return b;
      if(b.op==="ints"&&!b.args.length)return a;
      if(a.op==="ints"&&b.op==="ints"){
        tick(a.args.length+b.args.length);return {op:"ints",type:"ints",args:[...a.args,...b.args]};
      }
    }
    if(e.op==="ints_set"&&a.op==="ints"){
      const index=exactInt(b);
      if(index!==undefined){
        if(index<0n||index>=BigInt(a.args.length))return a;
        tick(a.args.length);const items=a.args.slice();items[Number(index)]=c;
        return {...a,args:items};
      }
    }
    const observation=nativeSequenceObservation(out);
    if(observation)return derive(observation);
    if(e.op==="ints_get"&&a.op==="ints"){
      const index=exactInt(b);
      if(index!==undefined)return index<0n||index>=BigInt(a.args.length)?c:a.args[Number(index)];
    }
    return out;
  }
  try{return normalize(root);}catch(error){if(error===exhausted)return root;throw error;}
}
function usesCollection(e){return anyExpression(e,n=>n.type==="ints"||isNativeGenericSequenceType(n.type));}
// A finite integer product can be lowered to the existing scalar theory
// without introducing a collection variable or another solver. Rewrite
// the shared graph, not its expanded tree. Erasing an unselected field
// requires totality of the entire original computation, including calls
// and unused arguments. Nontrivial call domains retain ordinary lowering.
function scalarProductPredicates(roots,functions,blocked){
  const exhausted=Symbol("finite product projection budget");
  let work=0;
  const tick=(n=1)=>{if((work+=n)>100000)throw exhausted;};
  const total=new Map(),calls=new Map();
  function totalFunction(name){
    if(total.has(name))return total.get(name);
    total.set(name,false);
    const fn=functions?.get(name);
    if(!fn||!fn.requires.every(e=>!anyExpression(e,isNativeInvocation)&&establishTotal(e)))return false;
    const value=totalRoots([fn.body]);
    total.set(name,value);return value;
  }
  function totalRoots(terms){
    const seen=new Set(),pending=terms.slice();
    while(pending.length){
      const e=pending.pop();
      if(seen.has(e))continue;
      seen.add(e);tick();
      if(blocked?.(e)||isNativeInvocation(e)&&(e.op!=="call"||!totalFunction(e.callee)))return false;
      pending.push(...(e.args??[]));
    }
    return true;
  }
  const node=(op,type,...args)=>{tick();return {op,type,args};},bool=value=>({op:"literal",type:"bool",value});
  const product=args=>{tick(args.length);return {op:"ints",type:"ints",args};};
  const vector=e=>e?.op==="ints";
  function equal(a,b){
    if(a.args.length!==b.args.length)return bool(false);
    let level=a.args.map((v,i)=>node("eq","bool",v,b.args[i]));
    while(level.length>1){
      const next=[];
      for(let i=0;i<level.length;i+=2)next.push(i+1<level.length?node("and","bool",level[i],level[i+1]):level[i]);
      level=next;
    }
    return level[0]??bool(true);
  }
  function expand(roots,bindings){
    return mapNativeExpressionGraph(roots,(e,args)=>{
      tick();
      if(e.op==="var"&&bindings?.has(e.name))return bindings.get(e.name);
      if(e.op==="call"){
        const fn=functions.get(e.callee),key=nativeExpressionObjectHash({...e,args});
        if(!calls.has(key))calls.set(key,expand([fn.body],
          new Map(fn.parameters.map(({name},i)=>[name,args[i]])))[0]);
        return calls.get(key);
      }
      if(args===undefined)return e;
      const [a,b,c]=args;
      if(e.op==="ints_concat"&&vector(a)&&vector(b)){
        tick(a.args.length+b.args.length);
        return {op:"ints",type:"ints",args:a.args.concat(b.args)};
      }
      if(e.op==="if"&&vector(b)&&vector(c)&&b.args.length===c.args.length)
        return product(b.args.map((v,i)=>node("if","int",a,v,c.args[i])));
      if(e.op==="ints_len"&&vector(a))return intTerm(a.args.length);
      if(e.op==="ints_get"&&vector(a)){
        const i=exactInt(b),n=BigInt(a.args.length);
        if(i!==undefined)return i<0n||i>=n?c:a.args[Number(i)];
        if(!a.args.length)return c;
        // Balanced indexed selection is exact, including both fallback
        // boundaries. No per-component variable or integer domain guess.
        function select(lo,hi){
          if(hi-lo===1)return a.args[lo];
          const mid=lo+Math.floor((hi-lo)/2);
          return node("if","int",node("lt","bool",b,intTerm(mid)),select(lo,mid),select(mid,hi));
        }
        return node("if","int",node("and","bool",node("gte","bool",b,intTerm(0)),
          node("lt","bool",b,intTerm(n))),select(0,a.args.length),c);
      }
      if(e.op==="ints_set"&&vector(a)){
        const i=exactInt(b);
        if(i!==undefined){
          if(i<0n||i>=BigInt(a.args.length))return a;
          tick(a.args.length);
          const values=a.args.slice();values[Number(i)]=c;return {...a,args:values};
        }
        return product(a.args.map((v,i)=>node("if","int",node("eq","bool",b,intTerm(i)),c,v)));
      }
      if((e.op==="eq"||e.op==="ne")&&vector(a)&&vector(b)){
        const equality=equal(a,b);
        return e.op==="eq"?equality:node("not","bool",equality);
      }
      return args.every((v,i)=>v===e.args[i])?e:{...e,args};
    });
  }
  try{
    if(!totalRoots(roots))return;
    const terms=expand(roots);
    if(terms.some(e=>anyExpression(e,n=>n.type!=="int"&&n.type!=="bool")))return;
    return terms;
  }catch(error){if(error!==exhausted)throw error;}
}
function productObligationTerms(old,current,goal){
  if(old.resultType!=="ints"||current.resultType!=="ints"||
    old.parameters.some(p=>p.type!=="int"&&p.type!=="bool")||
    [old.body,current.body].some(e=>anyExpression(e,isNativeInvocation)))return;
  const posts=goal?mapNativeExpressionGraph(goal.ensures,(e,args)=>
    e.op==="var"&&e.name==="$before"?old.body:e.op==="var"&&e.name==="$after"?current.body:
      args===undefined?e:{...e,args}):[{op:"eq",type:"bool",args:[old.body,current.body]}];
  const prefix=goal?[goal.when]:[],terms=scalarProductPredicates([...prefix,...old.requires,...current.requires,...posts]);
  if(!terms)return;
  const from=prefix.length,mid=from+old.requires.length,end=mid+current.requires.length;
  return {guard:goal?terms[0]:undefined,old:terms.slice(from,mid),current:terms.slice(mid,end),posts:terms.slice(end)};
}
// A guarded append adds either zero or exactly width elements at each
// admitted iteration. Induction gives bounds, not equality. Only use
// them in the positive direction of an ordered comparison, never as a
// substitution inside an arbitrary Boolean expression.
function guardedLengthExtreme(e,upper,appendFor){
  if(e.op!=="ints_len")return e;
  const loop=e.args[0];
  if(loop.op!=="fold"&&loop.op!=="iterate")return e;
  const plan=appendFor(loop.callee);
  if(plan?.kind!=="append"||!plan.guard)return e;
  const [source,seed]=loop.args,op=(op,type,...args)=>({op,type,args});
  const base=normalizeCollection(op("ints_len","int",seed),appendFor);
  if(!upper)return base;
  const iterations=loop.op==="fold"?op(source.type==="text"?"text_len":"ints_len","int",source):
    op("if","int",op("gt","bool",source,intTerm(0)),source,intTerm(0));
  const added=plan.width===1?iterations:op("mul","int",intTerm(plan.width),iterations);
  return normalizeCollection(exactInt(base)===0n?added:op("add","int",base,added),appendFor);
}
function establishGuardedLengthBound(e,appendFor){
  if(e.op==="and")return e.args.every(a=>establishTotal(a,appendFor));
  if(e.op==="or")return e.args.some(a=>establishTotal(a,appendFor));
  if(!["lt","lte","gt","gte"].includes(e.op))return false;
  const increasing=e.op==="lt"||e.op==="lte",[a,b]=e.args;
  const left=guardedLengthExtreme(a,increasing,appendFor),right=guardedLengthExtreme(b,!increasing,appendFor);
  if(left===a&&right===b)return false;
  const relation=normalizeCollection({...e,args:[left,right]},appendFor);
  return structurallyTrue(relation,true)||
    ((e.op==="lte"||e.op==="gte")&&sameTotalIntegerRing(...relation.args));
}
function establishTotal(e,appendFor){
  return structurallyTrue(e)||(usesText(e)&&structurallyTrue(normalizeText(e),true))||
    (usesCollection(e)&&(structurallyTrue(normalizeCollection(e,appendFor),true)||
      typeof appendFor==="function"&&establishGuardedLengthBound(e,appendFor)));
}
// Case splitting on an identical typed Boolean decision is valid for
// total, call-free terms of every value type. Specialize all shared
// occurrences together; do not enumerate the values of text or sequences.
function establishConditionalTotal(root){
  if(!anyExpression(root,e=>e.op==="if")||anyExpression(root,isNativeInvocation))return false;
  const memo=new Map(),exhausted=Symbol("conditional proof effort");
  let work=0;
  function tick(){if(++work>100000)throw exhausted;}
  function prove(e){
    const identity=nativeExpressionObjectHash(e);
    if(memo.has(identity))return memo.get(identity);
    if(establishTotal(e)){memo.set(identity,true);return true;}
    const pending=[e],seen=new Set();
    let decision;
    while(pending.length){
      const node=pending.pop();
      if(seen.has(node))continue;
      seen.add(node);tick();
      if(node.op==="if"){decision=node.args[0];break;}
      for(let i=(node.args?.length??0)-1;i>=0;i--)pending.push(node.args[i]);
    }
    if(!decision){memo.set(identity,false);return false;}
    const key=nativeExpressionObjectHash(decision),literal=value=>({op:"literal",type:"bool",value}),
      truth=n=>n?.op==="literal"&&n.type==="bool"?n.value:undefined;
    function specialize(value){
      return mapNativeExpressionGraph([e],(node,args)=>{
        tick();
        if(node.type==="bool"&&nativeExpressionObjectHash(node)===key)return literal(value);
        if(args===undefined)return node;
        const [a,b,c]=args,t=truth(a);
        if(node.op==="if"&&t!==undefined)return t?b:c;
        if(node.op==="not"&&t!==undefined)return literal(!t);
        if(node.op==="and"||node.op==="or"){
          const u=truth(b);
          if(t!==undefined)return node.op==="and"?(t?b:a):(t?a:b);
          if(u!==undefined)return node.op==="and"?(u?a:b):(u?b:a);
        }
        if(["eq","ne","lt","lte","gt","gte"].includes(node.op)&&sameExpression(a,b))
          return literal(["eq","lte","gte"].includes(node.op));
        const rewritten=args.every((a,i)=>a===node.args[i])?node:{...node,args};
        return rewritten.type==="bool"&&nativeExpressionObjectHash(rewritten)===key?literal(value):rewritten;
      })[0];
    }
    const left=specialize(true),right=specialize(false);
    const proven=prove(left)&&prove(right);memo.set(identity,proven);return proven;
  }
  try{return prove(root);}catch(error){if(error===exhausted)return false;throw error;}
}
const establishTypedTotal=e=>establishTotal(e)||
  (usesText(e)||usesCollection(e))&&establishConditionalTotal(e);
// Finite result membership and exclusion are mathematical relations over
// exact typed expressions. Independently check the actual body: a branch
// satisfies the relation by construction or by a sufficient selection
// condition. An extremum shifted outward strictly excludes every member.
const finiteMembershipMethod="finite-result-set";
function finiteMembershipProof(p,maxWork=100000){
  if(p.hasCalls||!p.ensures.some(e=>["or","and","ne"].includes(e.op)))return;
  const roots=[p.execution.body,...p.execution.requires,...p.ensures];
  if(roots.some(e=>anyExpression(e,isNativeInvocation))||
    !p.execution.requires.every(establishTotal))return;
  const exhausted=Symbol("finite membership effort"),hash=nativeExpressionObjectHash;
  let work=0,branches=0,matched=0;
  const tick=()=>{if(++work>maxWork)throw exhausted;};
  const isResult=e=>e.op==="var"&&e.name==="result";
  const extrema=new Map();
  function outsideBounds(value){
    if(extrema.has(value))return extrema.get(value);
    let bounds;
    if(value.type==="int"&&(value.op==="sub"||value.op==="add")&&
      (exactInt(value.args[1])??0n)>0n){
      const lower=value.op==="sub",stack=[value.args[0]],seen=new Set();
      bounds=new Set();
      while(stack.length){
        const node=stack.pop();
        if(seen.has(node))continue;
        seen.add(node);tick();bounds.add(hash(node));
        if(node.op!=="if"||node.type!=="int")continue;
        const [c,a,b]=node.args;
        if(!["lt","lte","gt","gte"].includes(c.op)||c.args.some(v=>v.type!=="int"))continue;
        const ordered=c.op==="lt"||c.op==="lte",direct=ordered===lower;
        if(sameExpression(c.args[0],direct?a:b)&&sameExpression(c.args[1],direct?b:a))
          stack.push(a,b);
      }
    }
    extrema.set(value,bounds);return bounds;
  }
  function proveMembership(predicate){
    const exclusion=predicate.op==="and"||predicate.op==="ne";
    if(!exclusion&&predicate.op!=="or")return false;
    const dependent=new Map();
    mapNativeExpressionGraph([predicate],(node,children)=>{
      tick();
      const value=isResult(node)||!!children?.some(Boolean);
      dependent.set(node,value);return value;
    });
    const allowed=new Set(),pending=[predicate],seen=new Set();
    while(pending.length){
      const e=pending.pop();
      if(seen.has(e))continue;
      seen.add(e);tick();
      if(e.op===(exclusion?"and":"or")){pending.push(...e.args);continue;}
      if(exclusion&&e.op==="literal"&&e.value===true)continue;
      if(e.op!==(exclusion?"ne":"eq"))return false;
      const [a,b]=e.args,value=isResult(a)&&!dependent.get(b)?b:isResult(b)&&!dependent.get(a)?a:undefined;
      if(!value)return false;
      allowed.add(hash(value));
    }
    if(!allowed.size)return false;
    // The condition is a sufficient premise, not a sample. For a
    // conjunction one true member suffices; for a disjunction both must
    // imply the target. Negation dualizes these rules.
    function implies(condition,truth,target,memo){
      tick();
      const key=(truth?"t":"f")+hash(condition);
      if(memo.has(key))return memo.get(key);
      let holds=false;
      if(condition.op==="literal")holds=condition.value!==truth;
      else if(truth&&hash(condition)===target)holds=true;
      else if(condition.op==="not")holds=implies(condition.args[0],!truth,target,memo);
      else if(condition.op==="and"||condition.op==="or"){
        const combine=(condition.op==="and")===truth?"some":"every";
        holds=condition.args[combine](e=>implies(e,truth,target,memo));
      }
      memo.set(key,holds);return holds;
    }
    const checked=new Map(),targets=new Map();
    function target(value){
      if(!targets.has(value)){
        const [expression]=mapNativeExpressionGraph([predicate],(node,args)=>{
          tick();return isResult(node)?value:args===undefined?node:{...node,args};
        },node=>!dependent.get(node));
        targets.set(value,hash(expression));
      }
      return targets.get(value);
    }
    function prove(value){
      if(checked.has(value))return checked.get(value);
      tick();
      const bounds=exclusion?outsideBounds(value):undefined;
      let ok=exclusion?!!bounds&&[...allowed].every(key=>{tick();return bounds.has(key);}):allowed.has(hash(value));
      if(!ok&&value.op==="if"){
        branches++;
        const [condition,left,right]=value.args;
        const side=(truth,child)=>condition.op==="literal"&&condition.value!==truth||
          prove(child)||implies(condition,truth,target(child),new Map());
        ok=side(true,left)&&side(false,right);
      }
      checked.set(value,ok);return ok;
    }
    return prove(p.execution.body);
  }
  try{
    // The declaration may spell a conjunction as many ensures clauses.
    // Use the same balanced conjunction as the canonical witness guard,
    // so the checker visits the guard once rather than once per clause.
    if(p.ensures.length>1&&p.ensures.every(e=>e.op==="ne"||e.op==="and"||e.op==="literal"&&e.value===true)){
      const truth=e=>e.op==="literal"&&e.value===true;
      let level=p.ensures.slice();
      while(level.length>1){
        const next=[];
        for(let i=0;i<level.length;i+=2){
          const a=level[i],b=level[i+1];tick();
          next.push(!b||truth(b)?a:truth(a)?b:{op:"and",type:"bool",args:[a,b]});
        }
        level=next;
      }
      if(proveMembership(level[0]))return {work,branches,matched:p.ensures.length};
    }
    for(const predicate of p.ensures){
      if(proveMembership(predicate)){matched++;continue;}
      if(!establishTotal(substituteResult(predicate,p.execution.body)))return;
    }
    if(matched)return {work,branches,matched};
  }catch(error){if(error!==exhausted)throw error;}
}
function finiteDomainWitness(execution){
  return Object.fromEntries(execution.parameters.map(({name,type})=>
    [name,type==="int"?"0":type==="bool"?false:type==="text"?"":[]]));
}
function finiteMembershipEvidence(p,maxWork){
  const proof=finiteMembershipProof(p,maxWork);
  if(!proof)return;
  const domainWitness=finiteDomainWitness(p.execution);
  return {proof,certificate:{schema:contractCertificateSchema,obligationHash:p.proofHash,
    claim:"proven",method:finiteMembershipMethod,domainWitness}};
}
function constructFiniteMembershipProof(p){
  const evidence=finiteMembershipEvidence(p);
  if(!evidence)return;
  return {postconditions:p.ensures.length,status:"proven",proofMethod:"finite-result-set-construction",
    proofBackend:"native",obligationHash:p.proofHash,certificate:evidence.certificate};
}
function constructPureProof(p){
  // All operators in the call-free scalar fragment are total. A tautological
  // precondition also establishes that the typed input domain is nonempty.
  if(p.hasCalls||!p.ensures.length||!p.execution.requires.every(establishTotal))return;
  if(!p.ensures.every(e=>establishTypedTotal(substituteResult(e,p.execution.body))))return;
  return {postconditions:p.ensures.length,status:"proven",proofMethod:"structural-construction",
    obligationHash:p.proofHash,proofBackend:"native"};
}
// Total observation equations use the same canonical execution graph
// for the implementation and specification. Check every reachable
// computation before projecting a record field or applying an equation.
// Proof replay does not depend on a previous synthesis decision.
const totalObservationMethod="total-observation-equation";
// Induction over the source index: map produces exactly one element per
// iteration and both step expressions have the same typed value binding.
function establishPointwiseMap(e,functions){
  const equation=nativePointwiseEquation(e,name=>functions.get(name),target=>["map","map_ints"].includes(target.op));
  if(!equation||!sameExpression(equation.source,equation.target.args[0]))return false;
  const step=functions.get(equation.target.callee);
  if(!step||step.requires.length||step.parameters.length!==equation.target.args.length+1)return false;
  const element={op:"var",type:equation.parameters[0].type,name:"$pointwiseElement"},
    index={op:"var",type:"int",name:"$pointwiseIndex"};
  const project=(body,parameters,captures)=>{
    const values=new Map(parameters.map((p,i)=>[p.name,[element,index,...captures][i]]));
    return mapNativeExpressionGraph([body],(node,args)=>node.op==="var"&&values.has(node.name)?values.get(node.name):
      args===undefined?node:{...node,args})[0];
  };
  return sameExpression(project(equation.projection,equation.parameters,equation.captures),
    project(step.body,step.parameters,equation.target.args.slice(1)));
}
function totalObservationProof(p,functions,maxWork=100000){
  if(!p.ensures.some(e=>anyExpression(e,isNativeInvocation)))return;
  const seen=new Set(),callees=new Set(),pending=[p.execution.body,...p.ensures];
  let work=0;
  while(pending.length){
    const e=pending.pop();
    if(seen.has(e))continue;
    seen.add(e);
    if((work+=1+(e.args?.length??0))>maxWork)return;
    if(isNativeInvocation(e)&&!callees.has(e.callee)){
      const fn=functions.get(e.callee);
      if(!fn||fn.requires.length)return;
      callees.add(e.callee);pending.push(fn.body);
    }
    pending.push(...(e.args??[]));
  }
  const predicates=mapNativeExpressionGraph(
    p.ensures.map(e=>substituteResult(e,p.execution.body)),(e,args)=>{
      const node=args===undefined?e:{...e,args};
      if(establishPointwiseMap(node,functions))return {op:"literal",type:"bool",value:true};
      if(e.op==="field"&&args[0].op==="record"){
        const i=args[0].args.findIndex((label,i)=>i%2===0&&label.value===args[1].value);
        if(i>=0)return args[0].args[i+1];
      }
      return args===undefined?e:{...e,args};
    });
  if(!predicates.every(e=>establishTypedTotal(e)))return;
  return {work};
}
function totalObservationEvidence(p,functions,maxWork){
  const proof=totalObservationProof(p,functions,maxWork);
  if(!proof)return;
  const domainWitness=Object.fromEntries(p.execution.parameters.map(x=>[x.name,encodeNativeValue(defaultProofValue(x.type))]));
  const values=nativeArguments(p.execution,domainWitness);
  if(!everyNativeGraph(p.execution.requires,values,functions))return;
  return {proof,certificate:{schema:contractCertificateSchema,obligationHash:p.proofHash,
    claim:"proven",method:totalObservationMethod,domainWitness}};
}
function constructTotalObservationProof(p,functions){
  const evidence=totalObservationEvidence(p,functions);
  if(!evidence)return;
  return {postconditions:p.ensures.length,status:"proven",callSafety:"proven",
    proofMethod:totalObservationMethod,proofBackend:"native",obligationHash:p.proofHash,
    certificate:evidence.certificate};
}
function constructCollectionProof(p,fn,prepared,established){
  const generic=anyExpression(p.execution.body,e=>["map","filter","seq_fold"].includes(e.op));
  if(!usesCollection(p.execution.body)||!p.hasCalls||!p.ensures.length&&!generic||
    !p.execution.requires.every(establishTotal))return;
  // Structural totality covers the complete acyclic call closure.
  // Shape induction does not require unrelated scalar postconditions
  // to have been established, even for a multilevel total helper.
  // Keep the existing composition route for other admitted callees.
  const total=prepared.total(fn.name);
  if(!total)for(const dep of nativeDependencies(fn)){
    const proof=established.get(dep),callee=prepared.byName.get(dep);
    if(!callee.execution.requires.every(establishTotal)||(!proof&&callee.hasCalls))return;
  }
  const shapeMemo=new Map(),resolve=name=>prepared.byExecution.get(name);
  const appendFor=name=>nativeSequenceBuilderPlan(resolve(name))??nativeFixedSequenceLength(resolve(name),resolve,shapeMemo);
  if(!p.ensures.every(e=>establishTotal(substituteResult(e,p.execution.body),appendFor)))return;
  const backend=!total&&nativeDependencies(fn).some(name=>established.get(name)?.proofBackend==="z3")?"z3":"native";
  return {postconditions:p.ensures.length,status:p.ensures.length?"proven":"unchecked",callSafety:"proven",
    ...(!p.ensures.length?{reason:"No declared postcondition"}:{}),proofMethod:"collection-construction",
    obligationHash:p.proofHash,proofBackend:backend};
}
function constructForwardingProof(plan){
  const {p,body,contracts}=plan;
  if(body.op!=="call"||body.args.length!==p.execution.parameters.length||
    !body.args.every((arg,i)=>arg.op==="var"&&arg.name===p.execution.parameters[i].name&&arg.type===p.execution.parameters[i].type))return;
  const contract=contracts.get(body.callee);
  if(!contract||contract.resultType!==p.execution.resultType||
    contract.parameters.length!==p.execution.parameters.length||
    contract.parameters.some((parameter,i)=>parameter.type!==p.execution.parameters[i].type))return;
  // Equality of preconditions transfers feasibility as well as definedness.
  if(contract.requires.length!==p.execution.requires.length||
    !contract.requires.every((e,i)=>sameExpression(e,p.execution.requires[i])))return;
  if(!p.ensures.every(e=>structurallyTrue(e)||contract.ensures.some(post=>sameExpression(e,post))))return;
  return {postconditions:p.ensures.length,status:"proven",callSafety:"proven",
    proofMethod:"contract-forwarding",obligationHash:plan.hash,proofBackend:"native"};
}

async function proveComposition(algebra,plan){
  const {p,body,contracts,slots}=plan;
  const env=new Map(p.execution.parameters.map(({name,type})=>[name,algebra.variable(type,name)]));
  // Allocate all solver variables, including unused conditional call sites.
  const values=new Map(plan.parameters.slice(env.size).map(({name,type})=>[name,algebra.variable(type,name)]));
  const memo=new Map(),assumptions=[];
  const all=xs=>xs.length?algebra.and(...xs):algebra.constant("bool",true);
  try{
    memo.set(abstraction,(call,args,safe)=>{
      const contract=contracts.get(call.callee);
      const local=new Map(contract.parameters.map((p,i)=>[p.name,args[i]]));
      const pre=all(contract.requires.map(e=>lower(algebra,e,local,contracts,memo).value));
      const value=values.get(slots.get(call));
      local.set("result",value);
      const posts=all(contract.ensures.map(e=>lower(algebra,e,local,contracts,memo).value));
      // Model all possible results satisfying the callee contract. A proof
      // over this larger set is sound; a countermodel need not be executable.
      assumptions.push(algebra.implies(pre,posts));
      return {value,safe:all([...(safe===null?[]:[safe]),pre])};
    });
    const pre=all(p.execution.requires.map(e=>lower(algebra,e,env,contracts,memo).value));
    const computed=lower(algebra,body,env,contracts,memo);
    const post=new Map(env);post.set("result",computed.value);
    const goals=[...(computed.safe===null?[]:[computed.safe]),...p.ensures.map(e=>lower(algebra,e,post,contracts,memo).value)];
    const violation=await algebra.solve(all([pre,...assumptions,algebra.not(all(goals))]));
    if(violation.status!=="unsat")return;
    // Check the real caller precondition without abstract assumptions. An
    // empty or undecidable domain is never promoted to a proven contract.
    if(p.execution.requires.length){
      const feasible=await algebra.solve(pre);
      if(feasible.status!=="sat"||!p.execution.requires.every(e=>evaluateNative(e,feasible.values)))return;
    }
    return {postconditions:p.ensures.length,status:"proven",callSafety:"proven",
      proofMethod:"contract-composition",obligationHash:plan.hash};
  }finally{algebra.close?.();}
}

// A private symbolic placeholder is used only by the synthesis algebra.
// It is not a source language operation and cannot enter validated IR.
// Every expression yields both its mathematical value and its definedness.
// In particular &&, || and ?: check only the branches actually evaluated.
// Structural types use the ordinary exact scalar algebra. The layout
// flattens named numeric coordinates only for proof; the executable
// signature, obligation identity and concrete witnesses stay unchanged.
const proofProduct=Symbol("proof product"),proofOpaque=Symbol("proof opaque field"),proofChoice=Symbol("proof choice");
const defaultProofValue=type=>{
  const cases=nativeChoiceCases(type);
  if(cases)return variant(type,cases[0].name,defaultProofValue(cases[0].type));
  if(isNativeGenericSequenceType(type))return nativeSequenceValue(type,[]);
  const fields=nativeRecordFields(type);
  if(fields)return Object.freeze(Object.fromEntries(fields.map(f=>[f.name,defaultProofValue(f.type)])));
  return type==="int"?0n:type==="bool"?false:type==="text"?"":Object.freeze([]);
};
function proofParameterLayout(parameters){
  const flat=[],roots=new Map();
  function layout(name,type){
    const cases=nativeChoiceCases(type);
    if(cases){
      const selectors=cases.slice(1).map((_,i)=>name+".$case"+i);
      for(const name of selectors)flat.push({name,type:"bool"});
      return {type,selectors,cases:cases.map(f=>[f.name,layout(name+"."+f.name,f.type)])};
    }
    const fields=nativeRecordFields(type);
    if(fields)return {type,fields:fields.map(f=>[f.name,layout(name+"."+f.name,f.type)])};
    // Equality over an infinite opaque domain is exactly representable
    // by integer class labels. Labels never enter source arithmetic.
    if(isNativeGenericSequenceType(type)||type==="text"||type==="ints"){
      flat.push({name,type:"int"});return {type,name,opaque:true};
    }
    requireNumericTheory(type);flat.push({name,type});return {type,name};
  }
  for(const {name,type} of parameters)roots.set(name,layout(name,type));
  return {parameters:flat,roots};
}
function recordProofAlgebra(base,layout){
  const product=entries=>({[proofProduct]:true,fields:new Map(entries)}),
    opaque=(type,term)=>({[proofOpaque]:true,type,term}),
    choice=entries=>({[proofChoice]:true,cases:new Map(entries)});
  const isProduct=v=>v?.[proofProduct]===true,isOpaque=v=>v?.[proofOpaque]===true,isChoice=v=>v?.[proofChoice]===true;
  const truth=b=>base.constant("bool",b),all=terms=>terms.length?base.and(...terms):truth(true);
  // Distinct literal values get distinct labels, in lowering order.
  // A finite model can always be realized in each infinite source domain.
  const classes=new Map();
  function domain(type){
    let d=classes.get(type);
    if(!d){d={byValue:new Map(),byLabel:new Map()};classes.set(type,d);}
    return d;
  }
  function literalClass(type,value){
    const d=domain(type),key=JSON.stringify(encodeNativeValue(value));
    if(!d.byValue.has(key)){
      const label=BigInt(d.byValue.size);
      d.byValue.set(key,label);d.byLabel.set(label,value);
    }
    return opaque(type,base.constant("int",d.byValue.get(key)));
  }
  let realizations;
  function concreteClass(type,label){
    const d=domain(type);
    if(d.byLabel.has(label))return d.byLabel.get(label);
    let model=realizations.get(type);
    if(!model){model={byLabel:new Map(),used:new Set(d.byValue.keys()),next:0n};realizations.set(type,model);}
    if(model.byLabel.has(label))return model.byLabel.get(label);
    let value,key;
    do{
      const n=model.next++;
      value=type==="text"?n.toString():type==="ints"?Object.freeze([n]):nativeSequenceValue(type,Array(Number(n)).fill(defaultProofValue(nativeSequenceElementType(type))));
      key=JSON.stringify(encodeNativeValue(value));
    }while(model.used.has(key));
    model.used.add(key);model.byLabel.set(label,value);return value;
  }
  function fromLayout(node){
    if(node.cases){
      let remaining=truth(true);
      return choice(node.cases.map(([tag,child],i)=>{
        const test=i<node.selectors.length?base.variable("bool",node.selectors[i]):truth(true);
        const active=base.and(remaining,test);
        remaining=base.and(remaining,base.not(test));
        return [tag,{active,value:fromLayout(child)}];
      }));
    }
    if(node.fields)return product(node.fields.map(([name,child])=>[name,fromLayout(child)]));
    return node.opaque?opaque(node.type,base.variable("int",node.name)):base.variable(node.type,node.name);
  }
  function unpack(node,values){
    if(node.cases){
      const selected=node.selectors.findIndex(name=>values.get(name)===true),
        [tag,child]=node.cases[selected<0?node.cases.length-1:selected];
      return variant(node.type,tag,unpack(child,values));
    }
    if(node.fields)return Object.freeze(Object.fromEntries(node.fields.map(([name,child])=>[name,unpack(child,values)])));
    return node.opaque?concreteClass(node.type,values.get(node.name)):values.get(node.name);
  }
  function constructChoice(type,tag,value){
    return choice(nativeChoiceCases(type).map(f=>[f.name,{active:truth(f.name===tag),
      value:f.name===tag?value:constant(f.type,defaultProofValue(f.type))}]));
  }
  function constant(type,value){
    const cases=nativeChoiceCases(type);
    if(cases)return constructChoice(type,value.tag,constant(cases.find(f=>f.name===value.tag).type,value.value));
    const fields=nativeRecordFields(type);
    if(fields)return product(fields.map(f=>[f.name,constant(f.type,value[f.name])]));
    if(type==="text"||type==="ints"||isNativeGenericSequenceType(type))return literalClass(type,value);
    return base.constant(type,value);
  }
  function equal(a,b){
    if(a===b)return truth(true);
    if(isChoice(a)&&isChoice(b)){
      return all([...a.cases].flatMap(([tag,x])=>{
        const y=b.cases.get(tag);
        return [base.binary("eq",x.active,y.active),base.implies(x.active,equal(x.value,y.value))];
      }));
    }
    if(isProduct(a)&&isProduct(b)){
      if(a.fields.size!==b.fields.size||[...a.fields.keys()].some(k=>!b.fields.has(k)))return truth(false);
      return all([...a.fields].map(([k,v])=>equal(v,b.fields.get(k))));
    }
    if(isOpaque(a)||isOpaque(b)){
      if(isOpaque(a)&&isOpaque(b)&&a.type===b.type)return base.binary("eq",a.term,b.term);
      throw new NativeTheoryUndecided("Symbolic equality over incompatible structural fields");
    }
    return base.binary("eq",a,b);
  }
  function select(condition,a,b){
    if(isChoice(a)&&isChoice(b))return choice([...a.cases].map(([tag,x])=>{
      const y=b.cases.get(tag);
      return [tag,{active:base.select(condition,x.active,y.active),value:select(condition,x.value,y.value)}];
    }));
    if(isProduct(a)&&isProduct(b)){
      if(a.fields.size!==b.fields.size||[...a.fields.keys()].some(k=>!b.fields.has(k)))
        throw new NativeTheoryUndecided("Symbolic conditional with different sequence lengths");
      return product([...a.fields].map(([k,v])=>[k,select(condition,v,b.fields.get(k))]));
    }
    if(isOpaque(a)||isOpaque(b)){
      if(isOpaque(a)&&isOpaque(b)&&a.type===b.type)return opaque(a.type,base.select(condition,a.term,b.term));
      throw new NativeTheoryUndecided("Symbolic conditional over opaque record fields");
    }
    return base.select(condition,a,b);
  }
  function identity(value){
    if(isChoice(value))return ["choice",[...value.cases].map(([tag,x])=>[tag,base.identity(x.active),identity(x.value)])];
    if(isProduct(value))return ["record",[...value.fields].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>[k,identity(v)])];
    if(isOpaque(value))return ["opaque",value.type,base.identity(value.term)];
    return base.identity(value);
  }
  function restore(result){
    if(result.status!=="sat")return result;
    realizations=new Map();
    try{return {...result,values:new Map([...layout.roots].map(([name,node])=>[name,unpack(node,result.values)]))};}
    finally{realizations=undefined;}
  }
  function sequenceItems(value){
    if(!isProduct(value))throw new NativeTheoryUndecided("Symbolic sequence shape is not fixed");
    return [...value.fields.values()];
  }
  const sequence=items=>product(items.map((v,i)=>[String(i),v]));
  function sequenceOperation(op,args){
    const [source,index,item]=args,items=sequenceItems(source),n=items.length,
      integer=i=>base.constant("int",BigInt(i));
    if(op==="seq_len")return integer(n);
    if(op==="seq_concat")return sequence(items.concat(sequenceItems(index)));
    if(op==="seq_set")return sequence(items.map((v,i)=>select(base.binary("eq",index,integer(i)),item,v)));
    // Balanced, total selection includes both fallback boundaries.
    if(!n)return item;
    function pick(lo,hi){
      if(hi-lo===1)return items[lo];
      const mid=lo+Math.floor((hi-lo)/2);
      return select(base.binary("lt",index,integer(mid)),pick(lo,mid),pick(mid,hi));
    }
    return select(all([base.binary("gte",index,integer(0)),base.binary("lt",index,integer(n))]),pick(0,n),item);
  }
  return {...base,proofParameters:layout.parameters,record:product,sequence,sequenceOperation,constructChoice,
    choiceTest(value,tag){return value.cases.get(tag).active;},
    choiceGet(value,tag,fallback){const x=value.cases.get(tag);return select(x.active,x.value,fallback);},
    field(value,name){
      if(!isProduct(value)||!value.fields.has(name))throw new NativeTheoryUndecided("Invalid symbolic product projection");
      return value.fields.get(name);
    },
    constant,variable(type,name){return fromLayout(layout.roots.get(name)??{type,name});},select,identity,
    binary(op,a,b){
      if(isProduct(a)||isProduct(b)||isOpaque(a)||isOpaque(b)||isChoice(a)||isChoice(b)){
        if(op==="eq"||op==="ne"){const result=equal(a,b);return op==="eq"?result:base.not(result);}
        throw new NativeTheoryUndecided("Symbolic operator "+op+" over structural value");
      }
      return base.binary(op,a,b);
    },
    solve(...args){
      const result=base.solve(...args);
      return result?.then?result.then(restore):restore(result);
    }};
}
function recordLinearAlgebra(parameters,options){
  const layout=proofParameterLayout(parameters);
  return recordProofAlgebra(createLinearAlgebra(layout.parameters,options),layout);
}
const loweredScopes=Symbol("lowered expressions by binding environment");
function lower(algebra,e,env,functions,memo){
  // Explicit synthesis holes and goal graph lowering provide their own
  // substitutions. Ordinary shared nodes retain both value AND safety,
  // scoped to this exact symbolic binding environment.
  if(memo.has(e))return {value:memo.get(e),safe:null};
  let scopes=memo.get(loweredScopes);
  if(!scopes){scopes=new WeakMap();memo.set(loweredScopes,scopes);}
  let nodes=scopes.get(env);
  if(!nodes){nodes=new WeakMap();scopes.set(env,nodes);}
  if(nodes.has(e))return nodes.get(e);
  const result=lowerNode(algebra,e,env,functions,memo);
  nodes.set(e,result);return result;
}
function lowerNode(algebra,e,env,functions,memo){
  if(e.op==="literal"&&e.type==="text")return {value:algebra.constant("text",e.value),safe:null};
  if(e.op==="variant"){
    const value=lower(algebra,e.args[2],env,functions,memo);
    return {value:algebra.constructChoice(e.type,e.args[1].value,value.value),safe:value.safe};
  }
  if(e.op==="is_case"||e.op==="case_get"){
    const subject=lower(algebra,e.args[0],env,functions,memo),tag=e.args[1].value;
    if(e.op==="is_case")return {value:algebra.choiceTest(subject.value,tag),safe:subject.safe};
    const fallback=lower(algebra,e.args[2],env,functions,memo),safety=[subject.safe,fallback.safe].filter(x=>x!==null);
    return {value:algebra.choiceGet(subject.value,tag,fallback.value),safe:safety.length?algebra.and(...safety):null};
  }
  if(e.op==="seq"||["seq_len","seq_get","seq_concat","seq_set"].includes(e.op)){
    const terms=(e.op==="seq"?e.args.slice(1):e.args).map(x=>lower(algebra,x,env,functions,memo));
    const values=terms.map(x=>x.value),safety=terms.map(x=>x.safe).filter(x=>x!==null);
    return {value:e.op==="seq"?algebra.sequence(values):algebra.sequenceOperation(e.op,values),
      safe:safety.length?algebra.and(...safety):null};
  }
  if(e.op==="record"){
    const fields=[],safety=[];
    for(let i=0;i<e.args.length;i+=2){
      const term=e.args[i+1],value=term.op==="literal"&&term.type==="text"?
        {value:algebra.constant("text",term.value),safe:null}:lower(algebra,term,env,functions,memo);
      fields.push([e.args[i].value,value.value]);
      if(value.safe!==null)safety.push(value.safe);
    }
    return {value:algebra.record(fields),safe:safety.length?algebra.and(...safety):null};
  }
  if(e.op==="field"){
    const base=lower(algebra,e.args[0],env,functions,memo);
    return {value:algebra.field(base.value,e.args[1].value),safe:base.safe};
  }
  if(!isNativeRecordType(e.type)&&!isNativeGenericSequenceType(e.type)&&!isNativeChoiceType(e.type)&&
    !(["var","if"].includes(e.op)&&(e.type==="text"||e.type==="ints")))requireNumericTheory(e.type);
  // Resolve an exact finite component before asking the scalar algebra
  // to represent its entire collection. Contract abstraction and explicit
  // synthesis holes must retain their own symbolic bindings.
  if((e.op==="ints_get"||e.op==="ints_len")&&!memo.has(abstraction)){
    const projected=scalarProductPredicates([e],functions,node=>memo.has(node))?.[0];
    if(projected)return lower(algebra,projected,env,functions,memo);
  }
  // A fixed-shape pure vector projection has a proved scalar polynomial
  // representation. The shared scaled lowerer rejects partial operands
  // and shape-changing initial states, so no safety obligation is erased.
  if(e.op==="ints_get"||e.op==="ints_len"||
    e.op==="iterate"&&!additivePolynomialRecurrence(functions.get(e.callee))){
    const parameters=[...env.keys()].map(name=>({name,type:"int"}));
    const projected=lowerScaledRecurrences(e,parameters,n=>countedRecurrence(functions.get(n.callee)));
    if(projected?.root){
      const exact=lower(algebra,projected.root,env,functions,memo);
      if(projected.scale===1n)return exact;
      if(!algebra.exactDivide)throw new NativeTheoryUndecided("Rational polynomial recurrence needs integer quotient reasoning");
      return {value:algebra.exactDivide(exact.value,projected.scale),safe:exact.safe};
    }
  }
  if(isNativeIteration(e)&&e.op!=="iterate")throw new NativeTheoryUndecided("Symbolic iteration theory not implemented");
  const truth=()=>algebra.constant("bool",true);
  const all=xs=>{const xs2=xs.filter(x=>x!==null);return xs2.length===0?null:xs2.length===1?xs2[0]:algebra.and(...xs2);};
  const guard=(condition,safety)=>safety===null?null:algebra.implies(condition,safety);
  if(e.op==="literal")return {value:algebra.constant(e.type,e.value),safe:null};
  if(e.op==="var")return {value:env.get(e.name),safe:null};
  const args=e.args.map(x=>lower(algebra,x,env,functions,memo));
  const [a,b,c]=args.map(x=>x.value);
  const safe=all(args.map(x=>x.safe));
  switch(e.op){
    case "iterate":{
      const recurrence=additivePolynomialRecurrence(functions.get(e.callee));
      if(!recurrence)throw new NativeTheoryUndecided("Counted iteration has no proved additive polynomial recurrence");
      const local=new Map([[recurrence.parameters[recurrence.index],a],
        ...recurrence.parameters.slice(recurrence.index+1).map((name,i)=>[name,args[i+2].value])]);
      const numerator=lower(algebra,recurrence.numerator,local,functions,memo).value;
      const sum=recurrence.denominator===1n?numerator:
        algebra.exactDivide?algebra.exactDivide(numerator,recurrence.denominator):
          (()=>{throw new NativeTheoryUndecided("Rational polynomial recurrence needs integer quotient reasoning");})();
      const positive=algebra.binary("gte",a,algebra.constant("int",0n));
      return {value:algebra.select(positive,algebra.binary("add",b,sum),b),safe};
    }
    case "call":{
      const abstract=memo.get(abstraction);
      if(abstract)return abstract(e,args.map(x=>x.value),safe);
      const fn=functions.get(e.callee);
      if(!fn)throw new Error("Unknown canonical execution "+e.callee);
      const values=args.map(x=>x.value),key=JSON.stringify([e.callee,values.map(algebra.identity)]);
      let shared=memo.get(key);
      if(!shared){
        const local=new Map(fn.parameters.map(({name},i)=>[name,values[i]]));
        const pre=all(fn.requires.map(r=>lower(algebra,r,local,functions,memo).value));
        const body=lower(algebra,fn.body,local,functions,memo);
        shared={values,value:body.value,safe:all([pre,body.safe])};
        memo.set(key,shared);
      }
      return {value:shared.value,safe:all([safe,shared.safe])};
    }
    case "if":{
      const yes=args[1].safe,no=args[2].safe;
      const branch=yes===null&&no===null?null:algebra.select(a,yes??truth(),no??truth());
      return {value:algebra.select(a,b,c),safe:all([args[0].safe,branch])};
    }
    case "and":return {value:algebra.and(a,b),safe:all([args[0].safe,guard(a,args[1].safe)])};
    case "or":return {value:algebra.or(a,b),safe:all([args[0].safe,guard(algebra.not(a),args[1].safe)])};
    case "residue_eq":{
      if(!algebra.residue)throw new LinearUndecided("Exact residue needs integer congruence reasoning");
      return {value:algebra.residue(a,b,c),safe};
    }
    case "not":case "neg":return {value:algebra.unary(e.op,a),safe};
    default:return {value:algebra.binary(e.op,a,b),safe};
  }
}
function z3Algebra(ctx,parameters,timeoutMs){
  const layout=proofParameterLayout(parameters);
  return recordProofAlgebra(scalarZ3Algebra(ctx,layout.parameters,timeoutMs),layout);
}
function scalarZ3Algebra(ctx,parameters,timeoutMs){
  for(const p of parameters)requireNumericTheory(p.type);
  const solver=new ctx.Solver(),variables=new Map();
  solver.set("timeout",timeoutMs);
  return {
    constant:(type,value)=>{requireNumericTheory(type);return type==="int"?ctx.Int.val(value):ctx.Bool.val(value);},
    variable(type,name){requireNumericTheory(type);const v=(type==="int"?ctx.Int:ctx.Bool).const("arg"+variables.size);variables.set(name,v);return v;},
    and:(...xs)=>ctx.And(...xs),or:(...xs)=>ctx.Or(...xs),not:a=>ctx.Not(a),
    implies:(a,b)=>ctx.Implies(a,b),select:(a,b,c)=>ctx.If(a,b,c),identity:a=>a.id(),
    unary:(op,a)=>op==="not"?ctx.Not(a):ctx.Int.val(0).sub(a),
    exactDivide:(a,d)=>a.div(ctx.Int.val(d)),
    residue:(a,b,c)=>a.mod(b).eq(c),
    binary(op,a,b){
      switch(op){
        case "add":return a.add(b);case "sub":return a.sub(b);case "mul":return a.mul(b);
        case "eq":return a.eq(b);case "ne":return ctx.Not(a.eq(b));
        case "lt":return a.lt(b);case "lte":return a.le(b);case "gt":return a.gt(b);case "gte":return a.ge(b);
        default:throw new Error("Unknown proof operator "+op);
      }
    },
    async solve(formula){
      const status=await solver.check(formula);
      if(status==="unknown")return {status,reason:solver.reasonUnknown()};
      if(status!=="sat")return {status};
      const model=solver.model();
      const values=new Map(parameters.map(({name,type})=>{
        const v=model.eval(variables.get(name),true);
        return [name,type==="int"?v.value():v.toString()==="true"];
      }));
      return {status,values};
    },
    close(){if(typeof solver.release==="function")solver.release();}
  };
}
const theoryUnknown=error=>({status:"unknown",reason:error.message,theoryUnsupported:true});
const jsonValue=encodeNativeValue;
const argsJSON=values=>Object.fromEntries([...values].map(([k,v])=>[k,jsonValue(v)]));
function witness(fn,values,functions){
  if(!everyNativeGraph(fn.requires,values,functions))
    throw new Error("Solver witness disagrees with native precondition semantics");
  let result;
  try{result=evaluateNativeFunctionBody(fn,values,functions);}
  catch(e){
    if(!(e instanceof NativePreconditionError))throw e;
    return {arguments:argsJSON(values),failure:"call-precondition",
      callee:e.callee,callArguments:argsJSON(e.argumentsMap),failedPostconditions:[]};
  }
  const post=new Map(values);post.set("result",result);
  const failedPostconditions=evaluateNativeGraph(fn.ensures,post,functions).flatMap((value,i)=>value?[]:[i+1]);
  if(!failedPostconditions.length)throw new Error("Solver witness disagrees with native postcondition semantics");
  return {arguments:argsJSON(values),result:jsonValue(result),failedPostconditions};
}
function present(fn,p,result,functions){
  const {certificate,...summary}=result;
  const out={...structuredClone(summary),name:fn.name,semanticHash:fn.semanticHash,
    proofHash:p.proofHash,executionHash:p.executionHash,
    ...(certificate?{certificateAvailable:true}:{})};
  if(out.counterexample){
    const args=out.counterexample.arguments;
    const values=new Map(fn.parameters.map(({name,type},i)=>[name,
      decodeNativeValue(type,args["$"+i])]));
    const current=witness(fn,values,functions),cached=out.counterexample;
    if(current.failure!==cached.failure||!nativeEqual(current.result,cached.result)||
      JSON.stringify(current.failedPostconditions)!==JSON.stringify(cached.failedPostconditions))
      throw new Error("Reused proof witness disagrees with source semantics");
    out.counterexample=current;
  }
  return out;
}
// Closed immutable collection and text terms have exactly one valuation.
// Exact execution checks the whole contract without a symbolic sequence theory.
function constructClosedValueProof(p,functions){
  const fn={...p.execution,ensures:p.ensures};
  if(fn.parameters.length||p.hasCalls||!fn.ensures.length)return;
  const terms=[...fn.requires,fn.body,...fn.ensures];
  const hasText=terms.some(usesText);
  if(!hasText&&!terms.some(e=>anyExpression(e,n=>n.type==="ints")))return;
  const env=new Map(),base={postconditions:fn.ensures.length,proofMethod:hasText?"closed-text-evaluation":"closed-collection-evaluation",proofBackend:"native"};
  if(!fn.requires.every(e=>evaluateNative(e,env)))return {...base,status:"unreachable",reason:"Preconditions admit no input"};
  const result=evaluateNative(fn.body,env),post=new Map([["result",result]]);
  if(fn.ensures.every(e=>evaluateNative(e,post)))return {...base,status:"proven"};
  return {...base,status:"failed",counterexample:witness(fn,env,functions)};
}
// Both proof production and certificate checking lower the exact same
// canonical obligation, including reachable callee preconditions.
function lowerContractObligation(algebra,p,functions){
  const fn={...p.execution,ensures:p.ensures};
  const env=new Map(fn.parameters.map(({name,type})=>[name,algebra.variable(type,name)])),memo=new Map();
  const all=xs=>xs.length?algebra.and(...xs):algebra.constant("bool",true);
  const projection=!p.hasCalls&&fn.resultType==="ints"&&fn.parameters.every(p=>p.type==="int"||p.type==="bool")?
    scalarProductPredicates([...fn.requires,...fn.ensures.map(e=>substituteResult(e,fn.body))]):undefined;
  const pre=all((projection?.slice(0,fn.requires.length)??fn.requires).map(e=>lower(algebra,e,env,functions,memo).value));
  const consequent=()=>{
    // Keep context-dependent simplifications out of the premise memo.
    const local=new Map();
    if(projection)return all(projection.slice(fn.requires.length).map(e=>lower(algebra,e,env,functions,local).value));
    const body=lower(algebra,fn.body,env,functions,local);
    const postEnv=new Map(env);postEnv.set("result",body.value);
    const posts=fn.ensures.map(e=>lower(algebra,e,postEnv,functions,local).value);
    return all([...(body.safe===null?[]:[body.safe]),...posts]);
  };
  const conclusion=algebra.under?algebra.under(pre,consequent):consequent();
  return {fn,pre,violation:algebra.and(pre,algebra.not(conclusion))};
}
async function proveWith(algebra,p,functions){
  try{
    const {fn,pre,violation:formula}=lowerContractObligation(algebra,p,functions);
    const base={postconditions:fn.ensures.length};
    const violation=await algebra.solve(formula);
    if(violation.status==="sat")return {...base,status:"failed",counterexample:witness(fn,violation.values,functions)};
    if(violation.status==="unknown")return {...base,status:"unknown",reason:violation.reason};
    if(violation.status!=="unsat")throw new Error("Unexpected proof result "+violation.status);
    let domainWitness=Object.fromEntries(fn.parameters.map(x=>[x.name,encodeNativeValue(defaultProofValue(x.type))]));
    if(fn.requires.length){
      const feasible=await algebra.solve(pre);
      if(feasible.status==="unsat")return {...base,status:"unreachable",reason:"Preconditions admit no input",
        ...(feasible.certificate?{certificate:contractEvidence(p,"unreachable",feasible.certificate)}:{})};
      if(feasible.status!=="sat")return {...base,status:"unknown",reason:feasible.reason};
      if(!fn.requires.every(e=>evaluateNative(e,feasible.values,functions)))
        throw new Error("Solver feasibility witness disagrees with native semantics");
      domainWitness=argsJSON(feasible.values);
    }
    const evidence=violation.certificate?{certificate:contractEvidence(p,certificateClaim(p),violation.certificate,domainWitness)}:{};
    if(!fn.ensures.length)return {...base,status:"unchecked",callSafety:"proven",reason:"No declared postcondition",...evidence};
    return {...base,status:"proven",...(p.hasCalls?{callSafety:"proven"}:{}),...evidence};
  }finally{algebra.close?.();}
}
const contractCertificateSchema="gs-code/native-contract-certificate-v1";
function certificatePlan(input,name){
  const program=typeof input==="string"?compileNative(input):validateNativeProgram(input);
  const prepared=buildPlans(program,new Map()),p=prepared.byName.get(name);
  if(!p)throw new Error("Unknown native function "+name);
  return {program,prepared,p};
}
function certificateInput(plan,options){
  const {prepared,p}=plan,algebra=recordLinearAlgebra(p.execution.parameters,options);
  const obligation=lowerContractObligation(algebra,p,prepared.byExecution);
  return {...plan,algebra,...obligation};
}
function certificateClaim(p){return p.ensures.length?"proven":"call-safe";}
function contractEvidence(p,claim,refutation,domainWitness){
  return {schema:contractCertificateSchema,obligationHash:p.proofHash,claim,
    ...(domainWitness===undefined?{}:{domainWitness}),refutation};
}

// The portable proof binds to normalized execution and postconditions, not
// source spelling, the generating agent, a local secret, or cached status.
export function createNativeCertificate(input,name,{timeoutMs=2000,maxWork=100000}={}){
  try{
    const plan=certificatePlan(input,name),finite=finiteMembershipEvidence(plan.p,maxWork);
    if(finite)return {status:"proven",certificate:finite.certificate};
    const observation=totalObservationEvidence(plan.p,plan.prepared.byExecution,maxWork);
    if(observation)return {status:"proven",certificate:observation.certificate};
    const {prepared,p,algebra,fn,pre,violation}=certificateInput(plan,{timeoutMs,maxWork,certificates:true});
    let domainWitness;
    if(fn.requires.length){
      const domain=algebra.solve(pre);
      if(domain.status==="unsat")return {status:"unreachable",certificate:contractEvidence(p,"unreachable",domain.certificate)};
      if(domain.status!=="sat")return {status:"unknown",reason:domain.reason};
      if(!fn.requires.every(e=>evaluateNative(e,domain.values,prepared.byExecution)))
        throw new Error("Certificate domain witness disagrees with source");
      domainWitness=argsJSON(domain.values);
    }else domainWitness=Object.fromEntries(fn.parameters.map(x=>[x.name,encodeNativeValue(defaultProofValue(x.type))]));
    const result=algebra.solve(violation);
    if(result.status==="sat")return {status:"failed",...present(prepared.source.get(name),p,
      {status:"failed",counterexample:witness(fn,result.values,prepared.byExecution)},prepared.source)};
    if(result.status!=="unsat")return {status:"unknown",reason:result.reason};
    const claim=certificateClaim(p);
    return {status:claim,certificate:contractEvidence(p,claim,result.certificate,domainWitness)};
  }catch(error){
    if(error instanceof LinearUndecided||error instanceof NativeTheoryUndecided)return {status:"unknown",reason:error.message};
    throw error;
  }
}
export function verifyNativeCertificate(input,name,certificate,{timeoutMs=2000,maxWork=200000,maxBits=65536}={}){
  try{
    const plan=certificatePlan(input,name),{p,prepared}=plan;
    if(!certificate||certificate.schema!==contractCertificateSchema||certificate.obligationHash!==p.proofHash)
      throw new Error("Certificate obligation identity mismatch");
    if(certificate.method===finiteMembershipMethod){
      if(certificate.claim!=="proven"||certificate.refutation!==undefined)
        throw new Error("Invalid finite membership certificate");
      const proof=finiteMembershipProof(p,maxWork);
      if(!proof)throw new Error("Finite membership derivation not established");
      const values=nativeArguments(p.execution,certificate.domainWitness);
      if(!everyNativeGraph(p.execution.requires,values,prepared.byExecution))
        throw new Error("Certificate domain witness is not admissible");
      return {status:"verified",claim:"proven",method:finiteMembershipMethod,obligationHash:p.proofHash,
        branches:proof.branches,steps:proof.work,work:proof.work};
    }
    if(certificate.method===totalObservationMethod){
      if(certificate.claim!=="proven"||certificate.refutation!==undefined)
        throw new Error("Invalid total observation evidence");
      const proof=totalObservationProof(p,prepared.byExecution,maxWork);
      if(!proof)throw new Error("Total observation equation not established");
      const values=nativeArguments(p.execution,certificate.domainWitness);
      if(!everyNativeGraph(p.execution.requires,values,prepared.byExecution))
        throw new Error("Certificate domain witness is not admissible");
      return {status:"verified",claim:"proven",method:totalObservationMethod,
        obligationHash:p.proofHash,work:proof.work};
    }
    if(certificate.method!==undefined)throw new Error("Unknown contract certificate method");
    const {fn,pre,violation,algebra}=certificateInput(plan,{timeoutMs,maxWork});
    if(certificate.claim==="unreachable"){
      if(certificate.domainWitness!==undefined)throw new Error("Unexpected domain witness");
    }else{
      if(certificate.claim!==certificateClaim(p))throw new Error("Certificate claim mismatch");
      const values=nativeArguments(fn,certificate.domainWitness);
      if(!fn.requires.every(e=>evaluateNative(e,values,prepared.byExecution)))
        throw new Error("Certificate domain witness is not admissible");
    }
    // No call to algebra.solve: only a deterministic derivation checker.
    const checked=checkLinearRefutation(certificate.claim==="unreachable"?pre:violation,
      algebra.proofParameters,certificate.refutation,{timeoutMs,maxWork,maxBits});
    if(checked.status!=="verified")return checked;
    return {...checked,claim:certificate.claim,obligationHash:p.proofHash};
  }catch(error){return {status:"rejected",reason:error.message};}
}
// Shared mathematical value/definedness relation, used by both behavioral
// preservation and independent task goals.
function lowerExecution(algebra,fn,env,functions,memo){
  const body=lower(algebra,fn.body,env,functions,memo);
  const domain=[...fn.requires.map(e=>lower(algebra,e,env,functions,memo).value),
    ...(body.safe===null?[]:[body.safe])];
  return {value:body.value,domain:domain.length?algebra.and(...domain):algebra.constant("bool",true)};
}

// Compare actual execution, not just declared postconditions. Only inputs
// admitted and defined by the old implementation belong to this relation.
// No synthetic source functions, reparsing, or extra program graph is needed.
const relationCertificateSchema="gs-code/native-relation-certificate-v1";
const behaviorKey=(left,right)=>hashObject(["gs-code/behavior-comparison-v2",left,right]);
const goalKey=(left,right,goal)=>hashObject([goal.graph?"gs-code/task-goal-dag-obligation-v1":"gs-code/task-goal-obligation-v1",
  goal.domain==="baseline"||goal.usesBefore?left:null,right,goal.domain,...(goal.graph?[goal.graph]:[goal.when,goal.ensures])]);
function relationEvidence(kind,key,claim,refutation,domainWitness){
  return {schema:relationCertificateSchema,kind,obligationHash:key,claim,
    ...(refutation?{refutation}:{}),...(domainWitness===undefined?{}:{domainWitness})};
}
function lowerBehaviorObligation(algebra,old,next,functions){
  const env=new Map(old.parameters.map(({name,type})=>[name,algebra.variable(type,name)])),memo=new Map();
  const projection=productObligationTerms(old,next);
  if(projection){
    const all=terms=>terms.length?algebra.and(...terms.map(e=>lower(algebra,e,env,functions,memo).value)):algebra.constant("bool",true);
    const domain=all(projection.old),holds=all([...projection.current,...projection.posts]);
    return {domain,violation:algebra.and(domain,algebra.not(holds))};
  }
  const a=lowerExecution(algebra,old,env,functions,memo),b=lowerExecution(algebra,next,env,functions,memo);
  return {domain:a.domain,violation:algebra.and(a.domain,
    algebra.or(algebra.not(b.domain),algebra.binary("ne",a.value,b.value)))};
}
async function proveRelation(algebra,kind,key,obligation,admissible){
  const {domain,violation}=obligation;
  const result=await algebra.solve(violation);
  if(result.status==="sat")return {status:kind==="goal"?"failed":"changed",arguments:argsJSON(result.values)};
  if(result.status!=="unsat")return {status:"unknown",reason:result.reason};
  const feasible=await algebra.solve(domain);
  if(feasible.status==="unsat")return {status:"unreachable",
    reason:kind==="goal"?"Goal domain admits no input":"Baseline admits no defined input",
    ...(feasible.certificate?{certificate:relationEvidence(kind,key,"unreachable",feasible.certificate)}:{})};
  if(feasible.status!=="sat")return {status:"unknown",reason:feasible.reason};
  if(!admissible(feasible.values))throw new Error("Relational feasibility witness disagrees with native semantics");
  const claim=kind==="goal"?"proven":"preserved";
  return {status:claim,...(result.certificate?{
    certificate:relationEvidence(kind,key,claim,result.certificate,argsJSON(feasible.values))
  }:{})};
}
async function compareExecutionWith(algebra,old,next,functions,key){
  try{
    return await proveRelation(algebra,"behavior",key,lowerBehaviorObligation(algebra,old,next,functions),
      values=>observed(old,values,functions).status==="ok");
  }finally{algebra.close?.();}
}
function observed(fn,values,functions){
  if(!everyNativeGraph(fn.requires,values,functions))
    return {status:"precondition"};
  try{return {status:"ok",value:jsonValue(evaluateNativeFunctionBody(fn,values,functions))};}
  catch(error){
    if(!(error instanceof NativePreconditionError))throw error;
    return {status:"call-precondition",callee:error.callee,arguments:argsJSON(error.argumentsMap)};
  }
}
// A pure positional forwarding wrapper without its own preconditions has
// exactly the callee's return value and defined input domain. Collapse that
// identity for relational comparisons only; keep ordinary proof fingerprints,
// source identities, call traces and runtime evaluation unchanged.
function behaviorRepresentative(prepared,hash){
  const memo=prepared.behaviorRepresentatives??=new Map();
  const visited=[];
  let current=hash;
  while(!memo.has(current)){
    const fn=prepared.byExecution.get(current);
    if(!fn)throw new Error("Missing canonical execution "+current);
    const call=fn.body;
    if(fn.requires.length||call.op!=="call"||call.args.length!==fn.parameters.length||
      !call.args.every((arg,i)=>arg.op==="var"&&arg.name===fn.parameters[i].name&&arg.type===fn.parameters[i].type)){
      memo.set(current,current);break;
    }
    const callee=prepared.byExecution.get(call.callee);
    if(!callee||callee.resultType!==fn.resultType||callee.parameters.length!==fn.parameters.length||
      callee.parameters.some((p,i)=>p.type!==fn.parameters[i].type)){
      throw new Error("Invalid canonical forwarding execution");
    }
    visited.push(current);current=call.callee;
  }
  const representative=memo.get(current);
  for(const alias of visited)memo.set(alias,representative);
  return representative;
}

// A shortest structural path to an edited declaration, computed once per
// snapshot, rather than a new whole-graph search for every affected caller.
function impactPaths(prepared,roots){
  const {source}=prepared;
  if(!prepared.parents){
    const parents=new Map();
    for(const fn of source.values())for(const dependency of nativeDependencies(fn)){
      if(!parents.has(dependency))parents.set(dependency,[]);
      parents.get(dependency).push(fn.name);
    }
    prepared.parents=parents;
  }
  const parents=prepared.parents;
  const toward=new Map(),distance=new Map(),queue=[];
  for(const name of roots)if(source.has(name)){
    toward.set(name,null);distance.set(name,0);queue.push(name);
  }
  for(let i=0;i<queue.length;i++)for(const parent of parents.get(queue[i])??[]){
    if(toward.has(parent))continue;
    toward.set(parent,queue[i]);distance.set(parent,distance.get(queue[i])+1);queue.push(parent);
  }
  return {distance,path(name){
    if(!toward.has(name))return undefined;
    const path=[];
    for(let current=name;current!==null;current=toward.get(current))path.push(current);
    return path;
  }};
}
function behaviorWitness(old,next,argumentsByPosition,oldFunctions,newFunctions){
  const bind=fn=>new Map(fn.parameters.map(({name,type},i)=>[name,
    decodeNativeValue(type,argumentsByPosition["$"+i])]));
  const values=bind(old),a=observed(old,values,oldFunctions),b=observed(next,bind(next),newFunctions);
  if(a.status!=="ok"||b.status==="ok"&&nativeEqual(a.value,b.value))
    throw new Error("Behavior comparison witness disagrees with native semantics");
  return {arguments:argsJSON(values),before:a,after:b};
}
// Task intent is an independent typed relation, never inserted into the
// candidate program. Names in a goal bind to the original signature.
const taskDefinitions=new WeakMap(),repairConjunctions=new WeakMap();
function compileTypedGoal(old,domain,typed,legacyTree=false){
  const names=new Map([...old.parameters.map((p,i)=>["arg."+p.name,"$"+i]),
    ["before.result","$before"],["after.result","$after"]]);
  let usesBefore=false;
  const normalized=mapNativeExpressionGraph(typed,(e,args)=>{
    if(e.op==="var"){
      if(e.name==="before.result")usesBefore=true;
      if(!names.has(e.name))throw new Error("GS unknown goal binding "+e.name);
      return Object.freeze({...e,name:names.get(e.name)});
    }
    return args===undefined?e:Object.freeze({...e,args:Object.freeze(args)});
  });
  // Choose the representation on normalized coordinates: renaming a
  // parameter must not affect the obligation's identity or reuse.
  const encoded=legacyTree?undefined:encodeNativeExpressionGraph(normalized);
  const stats=encoded&&nativeExpressionGraphStats(encoded);
  // A small saving does not justify changing legacy tree identities.
  // Use actual estimated encoding cost, without expanding the tree.
  const compact=stats&&(stats.expandedBytes>2*stats.graphBytes||stats.depth>128);
  const graph=compact?encoded:undefined;
  const typedGraph=compact?encodeNativeExpressionGraph(typed):undefined;
  if(compact)typed=shareEncodedNativeExpressionGraph(typedGraph);
  const [when,...ensures]=compact?shareEncodedNativeExpressionGraph(graph):normalized;
  const [typedWhen,...typedEnsures]=typed;
  const goal={domain,when,ensures,usesBefore};
  const definition=Object.freeze({function:old.name,domain,...(compact?{graph:typedGraph}:
    {when:typedWhen,ensures:Object.freeze(typedEnsures)})});
  const identity=compact?{domain,graph,usesBefore}:goal;
  return {function:old.name,...goal,...(graph?{graph}:{}),typed:Object.freeze(typed),definition,
    goalHash:hashObject([compact?"gs-code/task-goal-dag-v1":"gs-code/task-goal-v1",
      old.name,old.parameters.map(p=>p.type),old.resultType,identity])};
}
function compileGoal(raw,old,legacyTree=false){
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||typeof raw.function!=="string")
    throw new Error("Invalid native task goal");
  const compact=Object.hasOwn(raw,"graph");
  if(!Object.keys(raw).every(k=>(compact?["function","domain","graph"]:["function","domain","when","ensures"]).includes(k))||
    !compact&&(!Array.isArray(raw.ensures)||!raw.ensures.length))
    throw new Error("Invalid native task goal");
  if(!old)throw new Error("Unknown goal function "+raw.function);
  const domain=raw.domain===undefined?"baseline":raw.domain;
  if(domain!=="baseline"&&domain!=="inputs")throw new Error("Unknown task goal domain");
  const bindings=new Map(old.parameters.map(p=>["arg."+p.name,p.type]));
  const outputs=new Map([...bindings,["before.result",old.resultType],["after.result",old.resultType]]);
  if(compact){
    const typed=decodeNativeExpressionGraph(raw.graph,outputs);
    if(typed.length<2||typed.some(e=>e.type!=="bool"))throw new Error("GS goal graph requires Boolean guard and postconditions");
    mapNativeExpressionGraph([typed[0]],e=>{
      if(e.op==="var"&&!bindings.has(e.name))throw new Error("GS unknown guard binding "+e.name);
    });
    return compileTypedGoal(old,domain,typed);
  }
  const typedWhen=validateNativeExpression(raw.when===undefined?{op:"literal",value:true}:raw.when,bindings,"bool");
  const typedEnsures=raw.ensures.map(e=>validateNativeExpression(e,outputs,"bool"));
  return compileTypedGoal(old,domain,[typedWhen,...typedEnsures],legacyTree);
}
// An explicit forward delta is a relation on a result and on every
// baseline observation which returns that result directly, possibly with
// projected arguments. This uses source call edges, not coincidental
// equality of two implementations. The typed expansion is ordinary task
// intent: the candidate must establish every resulting relation separately.
const forwardGoalIndexes=new WeakMap();
function forwardGoalIndex(program,byName){
  let index=forwardGoalIndexes.get(program);
  if(index)return index;
  index=new Map();
  const callFree=e=>!isNativeInvocation(e)&&(e.args??[]).every(callFree);
  const toArguments=roots=>mapNativeExpressionGraph(roots,(e,args)=>
    e.op==="var"?Object.freeze({...e,name:"arg."+e.name}):
      args===undefined?e:Object.freeze({...e,args:Object.freeze(args)}));
  for(const caller of program.functions){
    const body=caller.body;
    if(body.op!=="call"||!body.args.every(callFree))continue;
    const callee=byName.get(body.callee);
    const args=toArguments(body.args);
    const bindings=new Map(callee.parameters.map((p,i)=>["arg."+p.name,args[i]]));
    const edges=index.get(callee.name)??[];
    edges.push({caller,bindings});
    index.set(callee.name,edges);
  }
  forwardGoalIndexes.set(program,index);
  return index;
}
function* expandForwardGoal(program,byName,root,visited){
  const index=forwardGoalIndex(program,byName),queue=[root];
  for(let i=0;i<queue.length;i++){
    const goal=queue[i];
    if(visited.has(goal.goalHash))continue;
    visited.add(goal.goalHash);
    yield goal;
    for(const {caller,bindings} of index.get(goal.function)??[]){
      // Simultaneous substitution over a shared graph. A projected argument
      // is a reference to the same immutable subgraph at every use.
      const typed=mapNativeExpressionGraph(goal.typed,(e,args)=>{
        if(e.op==="var")return bindings.get(e.name)??e;
        return args===undefined?e:Object.freeze({...e,args:Object.freeze(args)});
      });
      // before.result remains the old observation, not a copied body.
      queue.push(compileTypedGoal(caller,goal.domain,typed));
    }
  }
}
// Validate task intent independently before any edit is proposed.
function compileTask(program,goals,legacyTrees=false){
  program=validateNativeProgram(program);
  if(taskDefinitions.has(goals)){
    if(goals.baseline!==program.semanticHash)throw new Error("Task definition baseline mismatch");
    return goals;
  }
  if(!Array.isArray(goals)||!goals.length)throw new Error("Expected nonempty native task goals");
  const byName=new Map(program.functions.map(f=>[f.name,f]));
  let expanded=false;
  const visited=new Set();
  let compiled=goals.flatMap(input=>{
    const raw=typeof input==="string"?parseNativeGoal(input,byName):input;
    if(typeof input==="string"&&raw.forward){
      const {forward,...relation}=raw;
      expanded=true;
      return [...expandForwardGoal(program,byName,compileGoal(relation,byName.get(relation.function)),visited)];
    }
    return [compileGoal(raw,byName.get(raw?.function),legacyTrees)];
  });
  if(expanded){
    // A conjunction does not need to repeat an identical derived goal.
    // Retain differing goals for the same function; they must all hold.
    const seen=new Set();
    compiled=compiled.filter(g=>!seen.has(g.goalHash)&&seen.add(g.goalHash));
  }
  const task=Object.freeze({schema:"gs-code/native-task-definition-v1",baseline:program.semanticHash,
    goalsHash:hashObject(compiled.map(g=>g.goalHash)),goals:Object.freeze(compiled.map(g=>g.definition))});
  taskDefinitions.set(task,compiled);
  return task;
}
export function compileNativeTask(program,goals){return compileTask(program,goals);}
// A repair has one candidate program and any number of immutable goal
// origins. Its flattened goal ordinals identify samples, not a rebased task.
export function createNativeRepairConjunction(program,groups){
  program=validateNativeProgram(program);
  if(!Array.isArray(groups)||!groups.length)throw new Error("Expected repair goal origins");
  const current=new Map(program.functions.map(fn=>[fn.name,fn])),entries=[],definitions=[],origins=[];
  const parts=groups.map(({baseline,goals})=>{
    baseline=validateNativeProgram(baseline);
    const task=compileNativeTask(baseline,goals),source=new Map(baseline.functions.map(fn=>[fn.name,fn]));
    for(const goal of taskDefinitions.get(task)){
      const old=source.get(goal.function),next=current.get(goal.function);
      if(!next||old.resultType!==next.resultType||old.parameters.length!==next.parameters.length||
        old.parameters.some((p,i)=>p.type!==next.parameters[i].type))throw new Error("Goal function signature changed: "+goal.function);
      entries.push({goal,old,source,baseline});definitions.push(goal.definition);origins.push(old);
    }
    return Object.freeze({baseline,goals:task});
  });
  const conjunction=Object.freeze({baseline:program.semanticHash,
    goalsHash:hashObject(["gs-code/native-repair-conjunction-v1",parts.map(p=>[p.baseline.semanticHash,p.goals.goalsHash])]),
    goals:Object.freeze(definitions),origins:Object.freeze(origins),groups:Object.freeze(parts)});
  repairConjunctions.set(conjunction,entries);
  return conjunction;
}
function repairGoalEntries(program,task){
  if(repairConjunctions.has(task)){
    if(task.baseline!==program.semanticHash)throw new Error("Repair conjunction candidate baseline mismatch");
    return repairConjunctions.get(task);
  }
  const source=new Map(program.functions.map(fn=>[fn.name,fn]));
  return taskDefinitions.get(compileNativeTask(program,task)).map(goal=>({goal,old:source.get(goal.function),source}));
}
const historicalTree=g=>g&&typeof g==="object"&&!Array.isArray(g)&&!Object.hasOwn(g,"graph");
export function restoreNativeTask(program,goals,expectedGoalsHash){
  const current=compileTask(program,goals);
  if(current.goalsHash===expectedGoalsHash)return current;
  // Existing durable records contain expanded typed trees. Preserve their
  // exact historical fingerprint rather than silently migrating identity.
  if(Array.isArray(goals)&&goals.every(historicalTree)){
    const legacy=compileTask(program,goals,true);
    if(legacy.goalsHash===expectedGoalsHash)return legacy;
  }
  throw new Error("Native task fingerprint mismatch");
}
export function describeNativeGoals(program,goals){
  const task=compileNativeTask(program,goals);
  return {baseline:task.baseline,goalsHash:task.goalsHash,goals:taskDefinitions.get(task)
    .map(g=>({function:g.function,domain:g.domain,goalHash:g.goalHash,postconditions:g.ensures.length}))};
}
// Internal typed views are also used by consistency checks. They retain
// graph sharing; no consumer has to reconstruct an expanded definition.
export function nativeTaskGoalViews(program,task){
  return taskDefinitions.get(compileNativeTask(program,task)).map(g=>({
    function:g.function,domain:g.domain,when:g.typed[0],ensures:g.typed.slice(1),compact:!!g.graph}));
}
function lowerGoalPredicates(algebra,roots,env,functions,goal,memo){
  if(!goal.graph)return roots.map(e=>lower(algebra,e,env,functions,memo).value);
  const nodes=new Map();
  return mapNativeExpressionGraph(roots,e=>{
    const value=lower(algebra,e,env,functions,nodes).value;
    nodes.set(e,value);return value;
  });
}
function evaluateGoalPredicates(roots,env,goal,functions){
  return goal.graph?evaluateNativeGraph(roots,env):roots.map(e=>evaluateNative(e,env,functions));
}
function lowerGoalObligation(algebra,old,current,functions,goal){
  const env=new Map(old.parameters.map(p=>[p.name,algebra.variable(p.type,p.name)])),memo=new Map();
  const all=xs=>algebra.and(...xs);
  const projection=productObligationTerms(old,current,goal);
  if(projection){
    const values=terms=>terms.map(e=>lower(algebra,e,env,functions,memo).value),
      guard=values([projection.guard])[0],oldDomain=values(projection.old),currentDomain=values(projection.current);
    const domain=goal.domain==="baseline"?all([guard,...oldDomain]):guard;
    const obligation=all([...(goal.usesBefore?oldDomain:[]),...currentDomain,...values(projection.posts)]);
    return {domain,violation:all([domain,algebra.not(obligation)])};
  }
  const [guard]=lowerGoalPredicates(algebra,[goal.when],env,functions,goal,memo);
  const needOld=goal.domain==="baseline"||goal.usesBefore;
  const a=needOld?lowerExecution(algebra,old,env,functions,memo):undefined;
  const b=lowerExecution(algebra,current,env,functions,memo);
  const domain=goal.domain==="baseline"?all([guard,a.domain]):guard;
  const postEnv=new Map(env);
  if(a)postEnv.set("$before",a.value);
  postEnv.set("$after",b.value);
  const posts=lowerGoalPredicates(algebra,goal.ensures,postEnv,functions,goal,memo);
  const obligation=all([...(goal.usesBefore?[a.domain]:[]),b.domain,...posts]);
  return {domain,violation:all([domain,algebra.not(obligation)])};
}
function goalAdmissible(old,goal,values,functions){
  return evaluateGoalPredicates([goal.when],values,goal,functions)[0]&&
    (goal.domain!=="baseline"||observed(old,values,functions).status==="ok");
}
// Substitute the entire shared original computation by an independent
// typed value. For total call-free bodies and unconditional goals, a
// refutation for all such values implies the concrete original goal by
// substitution. This is a stronger obligation, never a guessed equality
// or a solver result about an invented concrete counterexample.
function relativeResultPlan(old,current,goal){
  if(!goal?.usesBefore||goal.when.op!=="literal"||goal.when.value!==true||
    old.requires.length||current.requires.length||!["int","bool"].includes(old.resultType)||
    old.parameters.some(p=>!["int","bool"].includes(p.type))||
    anyExpression(old.body,isNativeInvocation)||anyExpression(current.body,isNativeInvocation))return;
  const original=nativeExpressionObjectHash(old.body);
  let captured=false;
  const [body]=mapNativeExpressionGraph([current.body],(node,args)=>{
    if(nativeExpressionObjectHash(node)===original){captured=true;return {op:"var",type:old.resultType,name:"$relativeBase"};}
    return args===undefined?node:{...node,args};
  });
  if(!captured)return;
  return {body,parameters:[...old.parameters,{name:"$relativeBase",type:old.resultType}]};
}
function relativeResultViolation(algebra,plan,goal){
  const env=new Map(plan.parameters.map(p=>[p.name,algebra.variable(p.type,p.name)])),functions=new Map(),memo=new Map();
  const body=lower(algebra,plan.body,env,functions,memo),post=new Map(env);
  post.set("$before",env.get("$relativeBase"));post.set("$after",body.value);
  const holds=algebra.and(...lowerGoalPredicates(algebra,goal.ensures,post,functions,goal,memo));
  return body.safe===null?algebra.not(holds):algebra.or(algebra.not(body.safe),algebra.not(holds));
}
async function checkGoalWith(algebra,old,current,functions,goal,key){
  try{
    return await proveRelation(algebra,"goal",key,lowerGoalObligation(algebra,old,current,functions,goal),
      values=>goalAdmissible(old,goal,values,functions));
  }finally{algebra.close?.();}
}
// Equality here is constructive. Both transitive computations have a
// defined result for every typed input. This rule never proves task intent.
function sharedComputation(before,after,name,legacyDecisionIdentity=false){
  const left=nativeComputationIndex(before,{legacyDecisionIdentity}),bucket=left.bucket(name);
  if(bucket===undefined)return;
  const right=nativeComputationIndex(after,{legacyDecisionIdentity});
  if(bucket!==right.bucket(name))return;
  const key=left.get(name)?.key;
  if(key&&right.get(name)?.key===key)return key;
}
function relationSpec(before,after,a,b,selector,computationIdentity,expectedKey){
  if(!selector||!["behavior","goal"].includes(selector.kind))throw new Error("Unknown relation certificate kind");
  let goal=selector.kind==="goal"?taskDefinitions.get(compileNativeTask(before,[selector.goal]))[0]:undefined;
  const name=goal?.function??selector.function;
  const old=a.source.get(name),current=b.source.get(name);
  if(!old||!current||old.resultType!==current.resultType||old.parameters.length!==current.parameters.length||
    old.parameters.some((p,i)=>p.type!==current.parameters[i].type))throw new Error("Relation function signature changed: "+name);
  const left=behaviorRepresentative(a,a.byName.get(name).executionHash);
  const right=behaviorRepresentative(b,b.byName.get(name).executionHash);
  let key=goal?goalKey(left,right,goal):behaviorKey(left,right);
  if(goal&&expectedKey!==undefined&&key!==expectedKey&&historicalTree(selector.goal)){
    const legacy=taskDefinitions.get(compileTask(before,[selector.goal],true))[0];
    const historicalKey=goalKey(left,right,legacy);
    if(historicalKey===expectedKey){goal=legacy;key=historicalKey;}
  }
  return {kind:selector.kind,goal,key,
    computationHash:computationIdentity&&!goal&&left!==right?sharedComputation(before,after,name):undefined,
    identical:!goal&&left===right,old:a.byExecution.get(left),current:b.byExecution.get(right)};
}
function identityEvidence(spec){
  const evidence=relationEvidence("behavior",spec.key,"preserved");
  return spec.computationHash?{...evidence,method:"computation-identity",computationHash:spec.computationHash}:
    {...evidence,method:"execution-identity"};
}
// The certificate is an untrusted mathematical object. Reconstruct its
// exact obligation from both programs and the independent goal definition.
export function verifyNativeRelationCertificate(before,after,selector,certificate,{timeoutMs=2000,maxWork=200000,maxBits=65536}={}){
  try{
    before=typeof before==="string"?compileNative(before):validateNativeProgram(before);
    after=typeof after==="string"?compileNative(after):validateNativeProgram(after);
    const a=buildPlans(before,new Map()),b=buildPlans(after,new Map());
    const spec=relationSpec(before,after,a,b,selector,certificate?.method==="computation-identity",certificate?.obligationHash);
    const {kind,key,old,current,goal}=spec;
    if(!certificate||certificate.schema!==relationCertificateSchema||certificate.kind!==kind||
      certificate.obligationHash!==key)throw new Error("Relation certificate obligation identity mismatch");
    if(certificate.method==="computation-identity"){
      // Old identity certificates are replayed using the old exact
      // quotient, not trusted simply because a newer quotient exists.
      const accepted=kind==="behavior"&&typeof certificate.computationHash==="string"&&
        (certificate.computationHash===spec.computationHash||
          certificate.computationHash===sharedComputation(before,after,selector.function,true));
      if(!accepted||certificate.claim!=="preserved"||certificate.refutation!==undefined||certificate.domainWitness!==undefined)
        throw new Error("Invalid computation identity evidence");
      return {status:"verified",claim:"preserved",obligationHash:key,method:"computation-identity",
        computationHash:certificate.computationHash,branches:0,steps:0,work:0};
    }
    if(certificate.method==="execution-identity"){
      if(!spec.identical||certificate.claim!=="preserved"||certificate.refutation!==undefined||
        certificate.domainWitness!==undefined)throw new Error("Invalid execution identity evidence");
      return {status:"verified",claim:"preserved",obligationHash:key,method:"execution-identity",branches:0,steps:0,work:0};
    }
    if(certificate.method===finiteMembershipMethod){
      if(kind!=="goal"||certificate.claim!=="proven"||certificate.refutation!==undefined)
        throw new Error("Invalid finite result set relation evidence");
      const proof=finiteGoalProof(old,current,goal,maxWork);
      if(!proof||!goalAdmissible(old,goal,nativeArguments(old,certificate.domainWitness),new Map([...a.byExecution,...b.byExecution])))
        throw new Error("Finite result set relation not established");
      return {status:"verified",claim:"proven",method:finiteMembershipMethod,obligationHash:key,
        branches:proof.branches,steps:proof.work,work:proof.work};
    }
    if(certificate.method==="relative-result-abstraction"){
      const plan=relativeResultPlan(old,current,goal);
      if(kind!=="goal"||!plan||certificate.claim!=="proven"||
        !goalAdmissible(old,goal,nativeArguments(old,certificate.domainWitness),new Map([...a.byExecution,...b.byExecution])))
        throw new Error("Invalid relative result abstraction evidence");
      const algebra=recordLinearAlgebra(plan.parameters,{timeoutMs,maxWork});
      const checked=checkLinearRefutation(relativeResultViolation(algebra,plan,goal),plan.parameters,
        certificate.refutation,{timeoutMs,maxWork,maxBits});
      return checked.status==="verified"?{...checked,claim:"proven",obligationHash:key,method:certificate.method}:checked;
    }
    if(certificate.method!==undefined)throw new Error("Unknown relation certificate method");
    const algebra=recordLinearAlgebra(old.parameters,{timeoutMs,maxWork});
    const functions=new Map([...a.byExecution,...b.byExecution]);
    const {domain,violation}=goal?lowerGoalObligation(algebra,old,current,functions,goal):
      lowerBehaviorObligation(algebra,old,current,functions);
    if(certificate.claim==="unreachable"){
      if(certificate.domainWitness!==undefined)throw new Error("Unexpected domain witness");
    }else{
      if(certificate.claim!==(goal?"proven":"preserved"))throw new Error("Relation certificate claim mismatch");
      const values=nativeArguments(old,certificate.domainWitness);
      if(!(goal?goalAdmissible(old,goal,values,functions):observed(old,values,functions).status==="ok"))
        throw new Error("Relation certificate domain witness is not admissible");
    }
    const checked=checkLinearRefutation(certificate.claim==="unreachable"?domain:violation,
      algebra.proofParameters,certificate.refutation,{timeoutMs,maxWork,maxBits});
    return checked.status==="verified"?{...checked,claim:certificate.claim,obligationHash:key}:checked;
  }catch(error){return {status:"rejected",reason:error.message};}
}
function inspectGoalSample(old,current,goal,canonicalArgs,oldFunctions,newFunctions){
  const bind=fn=>new Map(fn.parameters.map((p,i)=>[p.name,
    decodeNativeValue(p.type,canonicalArgs["$"+i])]));
  const canonical=new Map(old.parameters.map((p,i)=>["$"+i,
    decodeNativeValue(p.type,canonicalArgs["$"+i])]));
  const oldArgs=bind(old),before=observed(old,oldArgs,oldFunctions),
    after=observed(current,bind(current),newFunctions);
  if(!evaluateGoalPredicates([goal.when],canonical,goal)[0]||goal.domain==="baseline"&&before.status!=="ok")
    throw new Error("Task goal witness outside declared domain");
  const base={arguments:argsJSON(oldArgs),before,after};
  if(goal.usesBefore&&before.status!=="ok")return {...base,failure:"baseline-undefined"};
  if(after.status!=="ok")return {...base,failure:"candidate-undefined"};
  if(before.status==="ok")canonical.set("$before",decodeNativeValue(old.resultType,before.value));
  canonical.set("$after",decodeNativeValue(current.resultType,after.value));
  const failedPostconditions=evaluateGoalPredicates(goal.ensures,canonical,goal).flatMap((value,i)=>value?[]:[i+1]);
  return {...base,failedPostconditions};
}
// A goal is itself an immutable relation. Substitute the two total bodies
// rather than creating synthetic source or asking a numeric solver to model
// strings. Distinct free words construct a concrete counterexample directly.
// An unconditional typed task over total bodies is the same equational
// obligation as a declaration after substituting both pinned results.
// In particular, a collection result need not be encoded as integers in
// a scalar solver. Nontrivial domains retain the ordinary relation path.
// Apply the same checked result-set theorem to a pinned task relation.
// Historical results are substituted, not assumed equal to the current
// implementation. The conservative total-domain path requires both
// definedness and a nonempty task domain before issuing evidence.
function finiteGoalProof(old,current,goal,maxWork){
  if(!goal?.ensures.some(e=>["or","and","ne"].includes(e.op)))return;
  const needsOld=goal.domain==="baseline"||goal.usesBefore;
  if(needsOld&&anyExpression(old.body,isNativeInvocation))return;
  const ensures=mapNativeExpressionGraph(goal.ensures,(node,args)=>{
    if(node.op==="var"&&node.name==="$before")return old.body;
    if(node.op==="var"&&node.name==="$after")return {...node,name:"result"};
    return args===undefined?node:{...node,args};
  });
  const execution={...current,requires:[goal.when,...current.requires,...(needsOld?old.requires:[])]};
  return finiteMembershipProof({execution,ensures,hasCalls:false},maxWork);
}
function constructFiniteGoal(old,current,goal,key){
  if(!finiteGoalProof(old,current,goal))return;
  return {status:"proven",method:finiteMembershipMethod,
    certificate:{...relationEvidence("goal",key,"proven",undefined,finiteDomainWitness(old)),method:finiteMembershipMethod}};
}
function constructConditionalGoal(old,current,goal){
  const terms=[...old.requires,old.body,...current.requires,current.body,goal.when,...goal.ensures];
  const conditional=terms.some(e=>anyExpression(e,n=>n.op==="if"));
  if(!(terms.some(usesCollection)||conditional&&terms.some(usesText))||
    terms.some(e=>anyExpression(e,isNativeInvocation)))return;
  const needsOld=goal.domain==="baseline"||goal.usesBefore;
  if(!establishTypedTotal(goal.when)||needsOld&&!old.requires.every(establishTypedTotal)||
    !current.requires.every(establishTypedTotal))return;
  const predicates=mapNativeExpressionGraph(goal.ensures,(node,args)=>{
    if(node.op==="var"&&node.name==="$before")return old.body;
    if(node.op==="var"&&node.name==="$after")return current.body;
    return args===undefined?node:{...node,args};
  });
  if(predicates.every(establishTypedTotal))return {status:"proven",method:conditional?"conditional-equational-construction":"collection-equational-construction"};
}
function constructTextGoal(old,current,goal,functions){
  // The legacy word-normalization algorithm consumes trees. Compact goals
  // use symbolic graph lowering; unsupported theories remain undecided.
  if(goal.graph)return;
  const terms=[...old.requires,old.body,...current.requires,current.body,goal.when,...goal.ensures];
  if(!terms.some(usesText)&&!old.parameters.some(p=>p.type==="text"))return;
  if(terms.some(function hasCall(e){return isNativeInvocation(e)||(e.args??[]).some(hasCall);}))return;
  const substitute=e=>{
    if(e.op==="var"&&e.name==="$before")return old.body;
    if(e.op==="var"&&e.name==="$after")return current.body;
    return e.args?{...e,args:e.args.map(substitute)}:e;
  };
  const predicates=goal.ensures.map(substitute);
  const needsOld=goal.domain==="baseline"||goal.usesBefore;
  if(establishTotal(goal.when)&&(!needsOld||old.requires.every(establishTotal))&&
    current.requires.every(establishTotal)&&predicates.every(establishTotal))
    return {status:"proven",method:"text-equational-construction"};
  function* equalities(e){
    if(e.op==="eq")yield e;
    else if(e.op==="and")for(const arg of e.args)yield* equalities(arg);
  }
  for(const predicate of predicates)for(const equality of equalities(predicate)){
    const [a,b]=equality.args.map(normalizeText);
    const env=wordWitness(a,b,old.parameters);
    if(!env||!evaluateNative(goal.when,env))continue;
    if(goal.domain==="baseline"&&observed(old,env,functions).status!=="ok")continue;
    const argumentsMap=argsJSON(env),evidence=inspectGoalSample(old,current,goal,argumentsMap,functions,functions);
    if(evidence.failure||evidence.failedPostconditions.length)
      return {status:"failed",arguments:argumentsMap,method:"text-word-counterexample"};
  }
}
function constructTextBehavior(old,current,functions){
  if(!usesText(old.body)&&!usesText(current.body))return;
  if(!old.requires.every(establishTotal)||!current.requires.every(establishTotal))return;
  const a=normalizeText(old.body),b=normalizeText(current.body);
  if(sameExpression(a,b)||sameWord(a,b))return {status:"preserved",method:"text-equational-construction"};
  const env=wordWitness(a,b,old.parameters);
  if(!env)return;
  const previous=observed(old,env,functions),next=observed(current,env,functions);
  if(previous.status==="ok"&&(next.status!=="ok"||previous.value!==next.value))
    return {status:"changed",arguments:argsJSON(env),method:"text-word-counterexample"};
}
function taskGoalWitness(old,current,goal,canonicalArgs,oldFunctions,newFunctions){
  const evidence=inspectGoalSample(old,current,goal,canonicalArgs,oldFunctions,newFunctions);
  if(!evidence.failure&&!evidence.failedPostconditions.length)
    throw new Error("Task goal witness disagrees with native semantics");
  return evidence;
}

// Concrete samples are necessary conditions, not substitutes for proof.
// Share the interpreter and goal semantics with the solver witness path.
// A single changed function overlays the immutable source map without copying
// the rest of the program. The interpreter only needs name-based lookup.
// Speculative screening is not canonical compilation or proof. The caller
// supplies a generated typed body; every survivor is independently compiled
// and verified before it can become a preview.
export function createNativeRepairScreen(before,task){
  before=validateNativeProgram(before);
  const goals=repairGoalEntries(before,task);
  const a=new Map(before.functions.map(f=>[f.name,f]));
  return function screen(replacements,samples,prepared){
    const changed=new Map();
    // A validated candidate may append declarations and change its
    // call graph. Screen against that complete graph, not only old names.
    // Ordinary speculative body edits retain the sparse overlay path.
    if(prepared){
      for(const fn of validateNativeProgram(prepared).functions)
        if(a.get(fn.name)!==fn)changed.set(fn.name,fn);
    }else for(const [name,body] of replacements){
      const fn=a.get(name);
      if(!fn)throw new Error("Unknown repair function "+name);
      changed.set(name,{...fn,body,...(before.schema===nativeGraphSchema?{schema:"gs-code/native-execution-graph-v1"}:{})});
    }
    const b={get:name=>changed.get(name)??a.get(name)};
    let checked=0;
    for(const sample of samples){
      const origin=sample.kind==="goal"?goals[sample.goal]:undefined;
      const old=origin?.old??a.get(sample.function),current=b.get(sample.function);
      if(!old||!current)throw new Error("Unknown repair sample function");
      const input=nativeArguments(old,sample.arguments);
      let satisfied;
      if(sample.kind==="goal"){
        if(!origin||origin.goal.function!==sample.function)throw new Error("Invalid repair goal sample");
        const args=Object.fromEntries(old.parameters.map((p,i)=>["$"+i,jsonValue(input.get(p.name))]));
        const evidence=inspectGoalSample(old,current,origin.goal,args,origin.source,b);
        satisfied=!evidence.failure&&evidence.failedPostconditions.length===0;
      }else{
        const result=observed(current,input,b);
        if(sample.kind==="preserve"){
          const previous=observed(old,input,a);
          if(previous.status!=="ok")throw new Error("Invalid repair preservation sample");
          satisfied=result.status==="ok"&&nativeEqual(result.value,previous.value);
        }else if(sample.kind==="contract"){
          if(!old.requires.every(e=>evaluateNative(e,input,a)))throw new Error("Invalid repair contract sample");
          const post=new Map(input);
          if(result.status==="ok")post.set("result",decodeNativeValue(current.resultType,result.value));
          satisfied=result.status==="ok"&&current.ensures.every(e=>evaluateNative(e,post,b));
        }else throw new Error("Unknown repair sample kind");
      }
      checked++;
      if(!satisfied)return {status:"rejected",checked,sample};
    }
    return {status:"passed",checked};
  };
}

// A single literal is replaced by a symbolic value inside a private template.
// Keep source function identities here: equal functions may have different
// edit sites. Ordinary proof and final validation still use canonical IR.
function literalTemplate(source,targets){
  if(!Array.isArray(targets)||!targets.length)throw new Error("Expected synthesis targets");
  const replacements=new Map(),holes=[],seen=new Set();
  for(const target of targets){
    if(!target||target.section!=="body"||target.clause!==undefined||!Array.isArray(target.path))
      throw new Error("Literal synthesis requires a body expression path");
    const key=JSON.stringify([target.function,target.path]);
    if(seen.has(key))throw new Error("Duplicate synthesis target");
    seen.add(key);
    const fn=replacements.get(target.function)??source.get(target.function);
    if(!fn)throw new Error("Unknown synthesis function "+target.function);
    const hole=Object.freeze({});let literal;
    function replace(e,depth){
      if(depth===target.path.length){
        if(e.op!=="literal")throw new Error("Synthesis target must be a literal");
        literal=e;return hole;
      }
      const index=target.path[depth];
      if(!Number.isSafeInteger(index)||index<0||!e.args||index>=e.args.length)
        throw new Error("Synthesis expression path not found");
      const args=e.args.slice();args[index]=replace(args[index],depth+1);return {...e,args};
    }
    const body=replace(fn.body,0);
    replacements.set(fn.name,{...fn,body});
    holes.push({hole,literal,name:"$hole"+holes.length});
  }
  return {source,candidate:{get:name=>replacements.get(name)??source.get(name)},holes};
}
async function solveLiteralWith(algebra,template,goals,samples,excluded){
  const {source,candidate,holes}=template;
  const variables=holes.map(({name,literal})=>algebra.variable(literal.type,name));
  const constant=(type,value)=>algebra.constant(type,jsonValue(value));
  const all=xs=>xs.length?algebra.and(...xs):constant("bool",true);
  const constraints=[];
  try{
    // Search exact-size edit sets: each selected literal must change.
    for(let i=0;i<holes.length;i++)
      constraints.push(algebra.binary("ne",variables[i],constant(holes[i].literal.type,holes[i].literal.value)));
    for(const vector of excluded){
      if(!Array.isArray(vector)||vector.length!==holes.length)throw new Error("Invalid excluded synthesis vector");
      constraints.push(algebra.or(...vector.map((value,i)=>algebra.binary("ne",variables[i],constant(holes[i].literal.type,value)))));
    }
    for(const sample of samples){
      const origin=sample.kind==="goal"?goals[sample.goal]:undefined;
      const fn=origin?.old??source.get(sample.function),next=candidate.get(sample.function);
      if(!fn||!next)throw new Error("Unknown synthesis sample function");
      if(sample.kind==="goal"&&(!origin||origin.goal.function!==sample.function))throw new Error("Invalid goal sample");
      const input=nativeArguments(fn,sample.arguments);
      const env=new Map(next.parameters.map((p,i)=>[p.name,constant(p.type,input.get(fn.parameters[i].name))]));
      const concrete=observed(fn,input,origin?.source??source);
      const memo=new Map(holes.map(({hole},i)=>[hole,variables[i]]));
      const b=lowerExecution(algebra,next,env,candidate,memo);
      if(sample.kind==="preserve"){
        if(concrete.status!=="ok")throw new Error("Invalid preservation sample");
        constraints.push(all([b.domain,algebra.binary("eq",b.value,constant(fn.resultType,concrete.value))]));
      }else if(sample.kind==="contract"){
        if(!fn.requires.every(e=>evaluateNative(e,input,source)))throw new Error("Invalid contract sample");
        const post=new Map(env);post.set("result",b.value);
        constraints.push(all([b.domain,...fn.ensures.map(e=>lower(algebra,e,post,candidate,memo).value)]));
      }else if(sample.kind==="goal"){
        const {goal}=origin;
        const canonical=new Map(fn.parameters.map((p,i)=>["$"+i,input.get(p.name)]));
        if(!evaluateGoalPredicates([goal.when],canonical,goal)[0]||goal.domain==="baseline"&&concrete.status!=="ok")
          throw new Error("Goal sample outside task domain");
        if(goal.usesBefore&&concrete.status!=="ok")constraints.push(constant("bool",false));
        else{
          const post=new Map(next.parameters.map((p,i)=>["$"+i,env.get(p.name)]));
          if(goal.usesBefore)post.set("$before",constant(fn.resultType,concrete.value));
          post.set("$after",b.value);
          constraints.push(all([b.domain,...lowerGoalPredicates(algebra,goal.ensures,post,candidate,goal,memo)]));
        }
      }else throw new Error("Unknown synthesis sample kind");
    }
    const result=await algebra.solve(all(constraints));
    return result.status==="sat"?{status:"sat",values:holes.map(({name})=>jsonValue(result.values.get(name)))}:
      {status:result.status,...(result.reason?{reason:result.reason}:{})};
  }finally{algebra.close?.();}
}

export async function createNativeVerifier({timeoutMs=2000,proofCacheDir,proofSpace=false,knowledge=proofSpace!==false,theoremTransfer=true,theoremAbstraction=true,theoremCanonical=theoremAbstraction,computationIdentity=true,solver="auto",resources=nativeResources,coordination}={}){
  if(typeof computationIdentity!=="boolean")throw new Error("Invalid native computation identity policy");
  if(typeof knowledge!=="boolean"||typeof theoremTransfer!=="boolean"||typeof theoremAbstraction!=="boolean"||typeof theoremCanonical!=="boolean")throw new Error("Invalid native knowledge policy");
  if(proofCacheDir===undefined&&proofSpace!==false)proofCacheDir=nativeProofSpaceDirectory(proofSpace);
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1)throw new Error("Expected positive proof timeout in milliseconds");
  if(!["auto","native","z3"].includes(solver))throw new Error("Unknown native proof solver "+solver);
  let api,ctx,killThreads,openDisk,externalUnavailable,readingPass=false;
  const disks=new Map(),diskErrors=new Map();
  const primary=solver==="z3"?"z3":"native";
  function diskFor(backend){
    if(!openDisk||diskErrors.has(backend))return undefined;
    if(!disks.has(backend)){
      try{
        const disk=openDisk(proofCacheDir,{solver:backend,resources});
        if(readingPass)disk.beginRead();
        disks.set(backend,disk);
      }
      catch(error){diskErrors.set(backend,String(error?.message??error));}
    }
    return disks.get(backend);
  }
  if(proofCacheDir!==undefined){
    try{({openNativeProofCache:openDisk}=await import("./native-proof-cache.mjs"));diskFor(primary);}
    catch(error){diskErrors.set(primary,String(error?.message??error));}
  }
  const work=createNativeWorkCoordinator(disks.size?proofCacheDir:undefined,coordination);
  const sharedWork=coordination!==false&&disks.size>0;
  const nativeGroupPolicy=coordination?.nativeGroups??"auto";
  if(![true,false,"auto"].includes(nativeGroupPolicy))throw new Error("Invalid native group policy");
  const groupedNative=sharedWork&&solver!=="z3"&&nativeGroupPolicy!==false;
  const formulaPolicy=coordination?.formulas??"auto";
  if(![true,false,"auto"].includes(formulaPolicy))throw new Error("Invalid native formula policy");
  const coordinatedFormulas=sharedWork&&formulaPolicy!==false;
  let nativeGroupedPasses=0,nativeBatchPasses=0;
  const coordinationStats=()=>({...work.stats(),nativeGroupPolicy,nativeGroupedPasses,nativeBatchPasses});
  // A bounded structural cost proxy: wide arithmetic, nonlinear
  // expressions and substantial symbolic lowering benefit most from
  // cross-batch sharing. Tiny affine proofs retain batched publication.
  const complexity=new WeakMap();
  function costly(execution,extra=[]){
    if(execution.parameters.length>=12)return true;
    if(!extra.length&&complexity.has(execution))return complexity.get(execution);
    const pending=[execution.body,...execution.requires,...extra];
    let count=0,heavy=false;
    while(pending.length){
      const e=pending.pop();
      if(!e)continue;
      if(++count>=64||isNativeInvocation(e)||
        e.op==="mul"&&e.args.every(a=>a.op!=="literal")){heavy=true;break;}
      for(const child of e.args??[])pending.push(child);
    }
    if(!extra.length)complexity.set(execution,heavy);
    return heavy;
  }
  // Drain a ready semantic group under one claim, including newly ready
  // members of the same group. Publish before release. Never hold two
  // native group claims simultaneously, even across dependent functions.
  async function nativeFrontier(items,{groupOf,dependencies=()=>[],execute,flush,expensive}){
    const disk=disks.get("native");
    if(!groupedNative||!disk||nativeGroupPolicy==="auto"&&!items.some(expensive)){
      nativeBatchPasses++;
      for(const item of items)await execute(item);
      return;
    }
    nativeGroupedPasses++;
    const pending=new Map(),consumers=new Map(),ready=new Map();
    function enqueue(item){
      const group=groupOf(item,disk);
      if(!ready.has(group))ready.set(group,new Set());
      ready.get(group).add(item);
    }
    for(const item of items){
      const deps=dependencies(item);
      pending.set(item,deps.length);
      if(!deps.length)enqueue(item);
      for(const dep of deps){
        if(!consumers.has(dep))consumers.set(dep,[]);
        consumers.get(dep).push(item);
      }
    }
    let completed=0;
    async function drain(group){
      const queue=ready.get(group);
      if(group!==undefined){disk.refreshGroup(group);theoremAliasReads.clear();}
      // New dependency-ready items in this group join the same batch.
      while(queue.size){
        const item=queue.values().next().value;queue.delete(item);
        await execute(item);completed++;
        for(const consumer of consumers.get(item)??[]){
          const left=pending.get(consumer)-1;pending.set(consumer,left);
          if(!left)enqueue(consumer);
        }
      }
      ready.delete(group);
      if(group!==undefined)await flush();
    }
    while(ready.size){
      let ran=false;
      for(const group of ready.keys()){
        if(group===undefined){await drain(group);ran=true;break;}
        const attempt=await work.tryExclusive("nativeGroup",[disk.namespace,group],()=>drain(group));
        if(attempt.ran){ran=true;break;}
      }
      if(!ran){
        const group=ready.keys().next().value;
        await work.exclusive("nativeGroup",[disk.namespace,group],()=>drain(group));
      }
    }
    if(completed!==items.length)throw new Error("Incomplete native proof frontier");
  }

  const publish=fn=>work.exclusive("publication","proof-packs",fn);
  // The same bounded pack store carries both exact source obligations
  // and independently checkable refutations of lowered formulas.
  const knowledgeEnabled=knowledge&&proofCacheDir!==undefined&&solver!=="z3";
  const knowledgeCounters={hits:0,refutationHits:0,witnessHits:0,misses:0,invalid:0,writes:0,searches:0,checks:0,
    theoremHits:0,theoremShapeHits:0,theoremCoreHits:0,theoremPlanHits:0,theoremChecks:0,theoremRejected:0,theoremWrites:0,theoremAssemblyHits:0,theoremPartialHits:0,branchReuses:0,branchSearches:0,branchChecks:0,theoremAbstractHits:0,abstractBranchReuses:0,theoremCanonicalHits:0,canonicalBranchReuses:0,canonicalFormulaHits:0,canonicalFormulaChecks:0,canonicalFormulaRejected:0,formulaClaimHits:0,formulaPublications:0};
  const knowledgePending=new Map(),theoremReferences=new Map(),theoremPlans=new Map(),theoremAliasReads=new Map();
  let knowledgeBytes=0;
  const knowledgeStats=()=>({enabled:knowledgeEnabled&&disks.has("native"),theoremTransfer,theoremAbstraction,theoremCanonical,formulaPolicy,...knowledgeCounters});
  function forgetKnowledge(key){
    const old=knowledgePending.get(key);
    if(old){
      knowledgeBytes-=old.size;knowledgePending.delete(key);
      for(const alias of old.aliases){
        const refs=theoremReferences.get(alias)?.filter(id=>id!==key)??[];
        if(refs.length)theoremReferences.set(alias,refs);else theoremReferences.delete(alias);
      }
      if(old.planShape&&theoremPlans.get(old.planShape)===key)theoremPlans.delete(old.planShape);
    }
  }
  function retainKnowledge(key,value,dirty,verified,aliases,planShape){
    const size=Buffer.byteLength(JSON.stringify(value))+128;
    if(size>60*1024)return;
    const old=knowledgePending.get(key);
    dirty||=old?.dirty===true;
    aliases=aliases??old?.aliases??[];
    planShape=planShape??old?.planShape;
    forgetKnowledge(key);
    while(knowledgePending.size>=256||knowledgeBytes+size>1024*1024)
      forgetKnowledge(knowledgePending.keys().next().value);
    knowledgePending.set(key,{value,size,dirty,verified,aliases,planShape});knowledgeBytes+=size;
    for(const alias of aliases)theoremReferences.set(alias,[key,...(theoremReferences.get(alias)??[]).filter(id=>id!==key)].slice(0,6));
    if(planShape)theoremPlans.set(planShape,key);
  }
  function readTheoremReferences(disk,alias,current,fresh=false){
    const local=theoremReferences.get(alias)??[];
    // A pass pins its authenticated pack snapshots. Reuse the decoded
    // aliases without treating their contents as mathematical evidence.
    if(fresh||!theoremAliasReads.has(alias)){
      const persisted=disk.readTheorem(alias,{fresh}).result;
      if(theoremAliasReads.size>=256)theoremAliasReads.delete(theoremAliasReads.keys().next().value);
      theoremAliasReads.set(alias,persisted?.references??(persisted?[persisted.reference]:[]));
    }
    return [...new Set([...local,...theoremAliasReads.get(alias)])].filter(id=>id!==current).slice(0,6);
  }
  function readKnowledgeCandidate(disk,reference,fresh=false){
    const retained=knowledgePending.get(reference);
    let value=retained?.value;
    if(!value||fresh&&!retained.dirty&&!retained.verified){
      value=disk.readKnowledge(reference,{fresh}).result;
      if(value)retainKnowledge(reference,value,false,false);
    }
    return value;
  }
  function findCanonicalFormula(formula,parameters,identity,disk,fresh=false){
    const canonical=identity.canonical;
    if(!canonical||!disks.has("native"))return;
    try{
      for(const reference of readTheoremReferences(disk,canonical.key,identity.key,fresh).slice(0,3)){
        const value=readKnowledgeCandidate(disk,reference,fresh);
        if(!value?.canonicalFormula)continue;
        knowledgeCounters.canonicalFormulaChecks++;
        const result=reuseNativeCanonicalFormula(formula,parameters,value,identity,{timeoutMs});
        if(result){
          knowledgeCounters.canonicalFormulaHits++;knowledgeCounters.hits++;
          knowledgeCounters[result.status==="unsat"?"refutationHits":"witnessHits"]++;
          // The independent checker established the current coordinates,
          // not just the source alias. Keep no duplicate durable record.
          retainKnowledge(identity.key,nativeFormulaEvidence(result,parameters,identity),false,true);
          return result;
        }
        knowledgeCounters.canonicalFormulaRejected++;
      }
    }catch(error){disableDisk("native",error);}
  }
  function theoremLookup(disk,current){
    const aliases=new Map(),loaded=new Map();
    const lookup=(alias,limit=6)=>{
      if(!disks.has("native"))return [];
      try{
        if(!aliases.has(alias))aliases.set(alias,readTheoremReferences(disk,alias,current));
        const result=[];
        for(const reference of aliases.get(alias)){
          if(result.length>=limit)break;
          if(!loaded.has(reference)){
            if(loaded.size>=24)break;
            loaded.set(reference,readKnowledgeCandidate(disk,reference));
          }
          const value=loaded.get(reference);
          if(value?.status==="unsat")result.push([reference,value]);
        }
        return result;
      }catch(error){disableDisk("native",error);return [];}
    };
    lookup.hasMulti=()=>[...loaded.values()].some(value=>value?.cores?.length);
    return lookup;
  }
  function findTheorem(formula,parameters,identity,lookup){
    const tried=new Set([identity.key]);
    let attempts=0;
    function tryAlias(alias,sameShape){
      if(attempts>=3)return;
      for(const [reference,value] of lookup(alias)){
        if(attempts>=3)break;
        if(tried.has(reference))continue;
        tried.add(reference);
        attempts++;knowledgeCounters.theoremChecks++;
        const result=transferNativeTheorem(formula,parameters,value,{sameShape,allowCore:!identity.branching,timeoutMs});
        if(result){
          knowledgeCounters.theoremHits++;
          knowledgeCounters[result.method==="shape"?"theoremShapeHits":"theoremCoreHits"]++;
          const {method,...proved}=result;
          return proved;
        }
        knowledgeCounters.theoremRejected++;
      }
    }
    // A prior remapping in this pass has already chosen the row order.
    // Its derivation still has to prove the new bounds independently.
    const planKey=theoremPlans.get(identity.shape),plan=knowledgePending.get(planKey)?.value;
    if(plan&&planKey!==identity.key){
      tried.add(planKey);attempts++;knowledgeCounters.theoremChecks++;
      const proved=transferNativeTheorem(formula,parameters,plan,{sameShape:true,allowCore:!identity.branching,timeoutMs});
      if(proved){
        knowledgeCounters.theoremHits++;knowledgeCounters.theoremPlanHits++;
        return {status:"unsat",certificate:proved.certificate};
      }
      knowledgeCounters.theoremRejected++;
    }
    const shape=tryAlias(identity.shape,true);
    if(shape)return shape;
    // The unified branch frontier handles positional and abstract
    // cores together. Do not enumerate and index the same rows twice.
    if(identity.branching||theoremAbstraction||theoremCanonical)return;
    for(const anchor of nativeTheoremAnchors(formula,parameters,{timeoutMs:Math.min(timeoutMs,100)})){
      if(attempts>=3||!disks.has("native"))break;
      const result=tryAlias(anchor,false);
      if(result)return result;
    }
  }
  function nativeAlgebra(parameters,options){
    const layout=proofParameterLayout(parameters);
    return recordProofAlgebra(scalarNativeAlgebra(layout.parameters,options),layout);
  }
  function scalarNativeAlgebra(parameters,{certificates=false}={}){
    const disk=knowledgeEnabled?diskFor("native"):undefined;
    const base=createLinearAlgebra(parameters,{timeoutMs,certificates:certificates||!!disk});
    if(!disk)return base;
    const solve=base.solve;
    return {...base,async solve(formula){
      const identity=nativeFormulaIdentity(formula,parameters,{canonical:theoremTransfer&&theoremCanonical});
      if(!identity)return solve(formula);
      const {key}=identity;
      const retained=knowledgePending.get(key);
      let candidate=retained?.value,invalidRead=false;
      function load(fresh=false){
        if(disks.get("native")!==disk)return;
        try{
          const loaded=disk.readKnowledge(key,{fresh});
          if(loaded.status==="hit")return loaded.result;
          if(loaded.status==="invalid"&&!invalidRead){knowledgeCounters.invalid++;invalidRead=true;}
        }catch(error){disableDisk("native",error);}
      }
      function checkCandidate(value,entry){
        if(!entry?.verified)knowledgeCounters.checks++;
        const reused=reuseNativeFormula(formula,parameters,value,{verified:entry?.verified===true,identity,timeoutMs});
        if(reused){
          knowledgeCounters.hits++;
          knowledgeCounters[reused.status==="unsat"?"refutationHits":"witnessHits"]++;
          if(!entry?.verified)retainKnowledge(key,value,entry?.dirty===true,true);
          return reused;
        }
        knowledgeCounters.invalid++;forgetKnowledge(key);
      }
      candidate??=load();
      if(candidate){
        const reused=checkCandidate(candidate,retained);
        if(reused)return reused;
      }else knowledgeCounters.misses++;
      // First try an already available canonical alias without a claim.
      // A miss is not a proof and is refreshed after acquiring the claim.
      if(!candidate&&theoremTransfer&&theoremCanonical){
        const reused=findCanonicalFormula(formula,parameters,identity,disk);
        if(reused)return reused;
      }
      function search(){
        let branchCandidates;
        if(!candidate){
          if(theoremTransfer&&disks.has("native")){
            const lookup=theoremLookup(disk,key);
            const proved=findTheorem(formula,parameters,identity,lookup);
            if(proved){
              // Keep one checked in-pass identity, but do not copy the
              // persistent theorem to every specialization of its bounds.
              retainKnowledge(key,nativeFormulaEvidence(proved,parameters,identity),false,true,[],identity.shape);
              return proved;
            }
            if(identity.branching||lookup.hasMulti()||theoremAbstraction||theoremCanonical)
              branchCandidates=createNativeBranchCandidates(parameters,lookup,{timeoutMs:Math.min(timeoutMs,100),abstraction:theoremAbstraction,canonical:theoremCanonical});
          }
        }
        let result;
        try{result=solve(formula,{branchCandidates});}
        catch(error){knowledgeCounters.searches++;throw error;}
        const value=nativeFormulaEvidence(result,parameters,identity);
        if(branchCandidates){
          knowledgeCounters.branchReuses+=result.reusedBranches??0;
          knowledgeCounters.branchSearches+=result.searchedBranches??0;
          knowledgeCounters.branchChecks+=result.branchChecks??0;
          const origins=(result.reusedProofs??[]).map(proof=>branchCandidates.origin(proof));
          const abstract=origins.filter(o=>o?.abstract).length;
          const canonical=origins.filter(o=>o?.canonical).length;
          knowledgeCounters.abstractBranchReuses+=abstract;
          knowledgeCounters.canonicalBranchReuses+=canonical;
          if(result.status==="unsat"&&result.reusedBranches&&!result.searchedBranches){
            knowledgeCounters.theoremHits++;
            if(abstract)knowledgeCounters.theoremAbstractHits++;
            if(canonical)knowledgeCounters.theoremCanonicalHits++;
            if(origins.length&&origins.every(o=>o?.single&&o.reference===origins[0]?.reference))
              knowledgeCounters.theoremCoreHits++;
            else knowledgeCounters.theoremAssemblyHits++;
            if(value)retainKnowledge(key,value,false,true,[],identity.shape);
            return result;
          }
          if(result.reusedBranches)knowledgeCounters.theoremPartialHits++;
        }
        knowledgeCounters.searches++;
        if(value&&disks.has("native")){
          const aliases=[];
          if(theoremTransfer&&theoremCanonical){
            const canonical=nativeCanonicalFormulaEvidence(result,parameters,identity);
            if(canonical){value.canonicalFormula=canonical;aliases.push(canonical.key);}
          }
          if(theoremTransfer&&value.status==="unsat"){
            aliases.push(identity.shape);
            const cores=nativeTheoremCores(formula,parameters,result.certificate,{timeoutMs:Math.min(timeoutMs,100),abstraction:theoremAbstraction,canonical:theoremCanonical});
            if(cores.length){
              if(result.certificate.branches.length===1){const {branch,...core}=cores[0];value.core=core;}
              else value.cores=cores;
              aliases.push(...new Set(cores.flatMap(core=>[core.anchor,core.pattern,core.canonical?.key].filter(Boolean))));
            }
          }
          retainKnowledge(key,value,true,false,aliases);
        }
        return result;
      }
      // Native solves are awaited by contract, composition, relation and
      // synthesis callers. One claim covers only one formula, never a
      // second formula or another source group. Publication is nested
      // inside that claim, in the same order as ordinary proof writes.
      // Small formulas keep batched writes; the identity's weight is a
      // cost proxy, not a mathematical condition.
      // Cheap native formulas keep the synchronous fast path. Expensive
      // searches share CPU permits with external proofs and hosted workers.
      const computeSearch=()=>identity.weight<512?search():
        work.computeGroup(1,search,{kind:"native-proof"}).then(r=>r.value);
      if(!coordinatedFormulas||disks.get("native")!==disk||
        formulaPolicy==="auto"&&identity.weight<512)return computeSearch();
      const claim=identity.canonical?.key??key;
      return work.exclusive("formula",[disk.namespace,claim],async()=>{
        const latest=load(true);
        // Do not recheck an identical known-invalid disk candidate just
        // because the shard was refreshed.
        if(latest&&(!candidate||JSON.stringify(latest)!==JSON.stringify(candidate))){
          const reused=checkCandidate(latest);
          if(reused){knowledgeCounters.formulaClaimHits++;return reused;}
        }
        if(!candidate&&theoremTransfer&&theoremCanonical){
          const reused=findCanonicalFormula(formula,parameters,identity,disk,true);
          if(reused){knowledgeCounters.formulaClaimHits++;return reused;}
        }
        const result=await computeSearch(),entry=knowledgePending.get(key);
        // Publish only definitive retained evidence, before releasing
        // ownership. Failed, oversized or unknown evidence is not a
        // scheduling result; the next agent may compute independently.
        if(entry?.dirty&&disks.get("native")===disk){
          const references=new Map(entry.aliases.map(alias=>[alias,[key]]));
          await publish(()=>{
            try{
              const saved=disk.writeKnowledge([[key,entry.value]],references);
              knowledgeCounters.writes+=saved.writes;knowledgeCounters.theoremWrites+=saved.theorems;
              knowledgeCounters.formulaPublications+=saved.writes;
              entry.dirty=false;
            }catch(error){disableDisk("native",error);}
          });
        }
        return result;
      });
    }};
  }
  async function flushKnowledge(){
    if(!knowledgePending.size)return;
    try{
      const disk=disks.get("native"),writes=[...knowledgePending].filter(([,r])=>r.dirty).map(([key,r])=>[key,r.value]);
      if(disk&&writes.length)await publish(()=>{
        try{
          const dirty=new Set(writes.map(([key])=>key));
          const references=new Map([...theoremReferences].map(([alias,ids])=>[alias,ids.filter(id=>dirty.has(id))])
            .filter(([,ids])=>ids.length));
          const saved=disk.writeKnowledge(writes,references);
          knowledgeCounters.writes+=saved.writes;knowledgeCounters.theoremWrites+=saved.theorems;
        }catch(error){disableDisk("native",error);}
      });
    }finally{knowledgePending.clear();theoremReferences.clear();theoremPlans.clear();theoremAliasReads.clear();knowledgeBytes=0;}
  }
  // Lock a normalized batch before starting its stable read pass. Identical
  // batches keep the efficient existing batched pack publication.
  async function coordinatedPass(kind,key,fn){
    const disk=disks.get(primary);
    const run=()=>withReadPass(fn);
    const report=disk?await work.exclusive("batch",[disk.namespace,solver,kind,key],run):await run();
    return {...report,coordination:coordinationStats(),...(knowledgeEnabled?{knowledge:knowledgeStats()}:{}),...(proofSpace!==false?{proofSpace:{shared:proofCacheDir!==undefined,enabled:disks.size>0}}:{})};
  }
  function checkCoordinated(program){
    if(!sharedWork)return coordinatedPass("contracts",null,()=>check(program));
    const keys=[...new Set([...prepare(program).byName.values()].map(p=>p.proofHash))].sort();
    return coordinatedPass("contracts",keys,()=>check(program));
  }
  // An expensive external obligation can overlap otherwise different
  // batches. Recheck authenticated evidence after winning its claim and
  // publish the result before releasing it. No peer outcome is trusted
  // merely because a scheduling claim existed.
  async function externalWork(identity,lookup,compute,remember,reserved=false){
    const disk=identity&&sharedWork?diskFor("z3"):undefined;
    if(!disk)return {value:await work.compute(compute),hit:false,published:false};
    const run=async()=>{
      const hit=lookup?.();
      if(hit)return {value:hit,hit:true,published:false};
      const value=await work.compute(compute);
      if(value&&remember)await publish(()=>remember(value));
      return {value,hit:false,published:true};
    };
    return reserved?run():work.exclusive("obligation",[disk.namespace,identity],run);
  }
  // Immutable authenticated evidence is independent of the time of the read.
  // A pass observes each shard once; concurrent additions become visible on
  // the next pass. Writes always merge from the latest visible shard.
  async function withReadPass(run){
    evidenceResource.begin();readingPass=true;
    try{
      for(const disk of disks.values())disk.beginRead();
      const report=await run();
      await flushKnowledge();
      return report;
    }finally{
      knowledgePending.clear();theoremReferences.clear();theoremPlans.clear();theoremAliasReads.clear();knowledgeBytes=0;
      readingPass=false;
      try{for(const disk of disks.values())disk.endRead();}
      finally{evidenceResource.update(evidenceBytes());evidenceResource.end();}
    }
  }
  async function context(){
    if(externalUnavailable)return undefined;
    if(!ctx){
      let backend;
      try{backend=await import("z3-solver");}
      catch(error){
        if(solver!=="auto"||error.code!=="ERR_MODULE_NOT_FOUND")throw error;
        externalUnavailable="Optional Z3 backend is unavailable";
        return undefined;
      }
      killThreads=backend.killThreads;
      api=await backend.init();ctx=new api.Context("gs_native_v0");
    }
    return ctx;
  }
  function disableDisk(backend,error){
    diskErrors.set(backend,String(error?.message??error));
    try{disks.get(backend)?.close();}catch{}
    disks.delete(backend);
  }
  let cache=new Map(),plans=new Map(),composedCache=new Map(),behaviorCache=new Map(),behaviorCacheBytes=0,queue=Promise.resolve(),closed=false,closing;
  let contractBytes=0,composedBytes=0;
  const resultSizes=new WeakMap();
  function resultBytes(result){
    if(!resultSizes.has(result))resultSizes.set(result,256+2*Buffer.byteLength(JSON.stringify(result)));
    return resultSizes.get(result);
  }
  const evidenceBytes=()=>contractBytes+composedBytes+2*behaviorCacheBytes+256*behaviorCache.size;
  const evidenceResource=nativeResourceClient(resources,"proof-evidence",target=>{
    while(evidenceBytes()>target&&behaviorCache.size){
      const key=behaviorCache.keys().next().value;
      behaviorCacheBytes-=behaviorCache.get(key).bytes;behaviorCache.delete(key);
    }
    while(evidenceBytes()>target&&composedCache.size){
      const key=composedCache.keys().next().value;
      composedBytes-=resultBytes(composedCache.get(key));composedCache.delete(key);
    }
    while(evidenceBytes()>target&&cache.size){
      const key=cache.keys().next().value;
      contractBytes-=resultBytes(cache.get(key));cache.delete(key);
    }
    return evidenceBytes();
  },{priority:2});
  const preparedPrograms=new WeakMap(),compositionPlans=new WeakMap();
  function prepare(program){
    let prepared=preparedPrograms.get(program);
    if(!prepared){prepared=buildPlans(program,plans);preparedPrograms.set(program,prepared);}
    return prepared;
  }
  // Both relational analyses share a bounded memo and backend dispatch.
  function retainRelations(entries){
    for(const [key,result] of entries){
      if(result.status==="unknown")continue;
      const known=behaviorCache.get(key);
      if(known){behaviorCache.delete(key);behaviorCache.set(key,known);continue;}
      const bytes=Buffer.byteLength(JSON.stringify(result))+key.length;
      if(bytes<=64*1024){behaviorCache.set(key,{result,bytes});behaviorCacheBytes+=bytes;}
    }
    while(behaviorCache.size>4096||behaviorCacheBytes>8*1024*1024){
      const key=behaviorCache.keys().next().value;
      behaviorCacheBytes-=behaviorCache.get(key).bytes;behaviorCache.delete(key);
    }
  }
  // Durable relational evidence shares the same bounded authenticated
  // semantic memo as function contracts. Results are still checked against
  // the current source whenever they carry a concrete counterexample.
  function relationPersistence(kind){
    const writes=new Map();
    let hits=0,misses=0,invalid=0,written=0;
    return {
      lookup(backend,key,witness,fresh=false){
        const disk=diskFor(backend);
        if(!disk)return;
        try{
          const entry=disk.readRelation(kind,key,{fresh});
          if(entry.status==="hit"){
            try{if(entry.result.arguments)witness(entry.result.arguments);}
            catch{invalid++;return;}
            hits++;return entry.result;
          }
          if(entry.status==="invalid")invalid++;else misses++;
        }catch(error){disableDisk(backend,error);}
      },
      remember(backend,key,result){
        if(!disks.has(backend)||result.status==="unknown")return;
        if(!writes.has(backend))writes.set(backend,new Map());
        writes.get(backend).set(key,result);
      },
      publishExternal(key,result){
        const disk=disks.get("z3");
        if(disk&&result.status!=="unknown")try{written+=disk.writeRelations(kind,new Map([[key,result]]));}
        catch(error){disableDisk("z3",error);}
      },
      async flush(){
        if(writes.size)await publish(()=>{
          for(const [backend,entries] of writes){
            const disk=disks.get(backend);
            if(disk)try{written+=disk.writeRelations(kind,entries);}catch(error){disableDisk(backend,error);}
          }
        });
        writes.clear();
      },
      async finish(){
        await this.flush();
        return proofCacheDir===undefined?{}:{persistent:{enabled:disks.size>0,hits,misses,invalid,writes:written,
          ...(diskErrors.size?{error:[...diskErrors].map(([name,message])=>name+": "+message).join("; ")}:{})}};
      }
    };
  }
  async function solveRelation(parameters,run,lookupExternal,certificates=false,identity,publishExternal){
    let result,nativeChecked=0,externalChecked=0,backend=primary,persistentHit=false,published=false;
    if(solver!=="z3"){
      nativeChecked++;
      try{result=await run(nativeAlgebra(parameters,{certificates}));}
      catch(error){
        if(error instanceof NativeTheoryUndecided)result=theoryUnknown(error);
        else if(error instanceof LinearUndecided)result={status:"unknown",reason:error.message};
        else throw error;
      }
    }
    if(solver==="z3"||solver==="auto"&&result.status==="unknown"&&!result.theoryUnsupported){
      try{
        proofParameterLayout(parameters);
        const reused=solver==="auto"?lookupExternal?.():undefined;
        if(reused){result=reused;backend="z3";persistentHit=true;}
        else{
          const solved=await externalWork(identity,()=>lookupExternal?.(true),async()=>{
            const active=await context();
            if(active){externalChecked++;return run(z3Algebra(active,parameters,timeoutMs));}
            return {...result,reason:result?.reason+"; "+externalUnavailable,status:"unknown"};
          },publishExternal);
          backend="z3";result=solved.value;persistentHit=solved.hit;published=solved.published;
        }
      }catch(error){
        if(!(error instanceof NativeTheoryUndecided))throw error;
        result=theoryUnknown(error);
      }
    }
    return {result,nativeChecked,externalChecked,backend,persistentHit,published};
  }
  async function checkConjunctionConflict(conjunction){
    // Only a common admissible input with two different required exact
    // results establishes a contradiction. No solver miss is evidence.
    const groups=new Map();
    for(const [index,entry] of repairConjunctions.get(conjunction).entries()){
      const {goal,old,baseline}=entry;
      const names=new Map([...old.parameters.map((p,i)=>["arg."+p.name,"$"+i]),["before.result","$before"]]);
      const plan=prepare(baseline),execution=plan.byExecution.get(plan.byName.get(old.name).executionHash);
      for(const rhs of goal.typed.slice(1).flatMap(nativeExactGoalResults)){
        const expression=mapNativeExpressionGraph([rhs],(node,args)=>node.op==="var"?
          {...node,name:names.get(node.name)}:args===undefined?node:{...node,args})[0];
        const rows=groups.get(old.name)??[];
        rows.push({...entry,index,expression,execution,functions:plan.byExecution});groups.set(old.name,rows);
      }
    }
    let nativeChecked=0,externalChecked=0;
    for(const [name,rows] of groups)for(let i=0;i<rows.length;i++)for(let j=0;j<i;j++){
      const a=rows[j],b=rows[i];
      if(a.baseline.semanticHash===b.baseline.semanticHash)continue;
      const parameters=a.execution.parameters;
      const solved=await solveRelation(parameters,async algebra=>{
        try{
          const env=new Map(parameters.map(p=>[p.name,algebra.variable(p.type,p.name)]));
          function obligation(row){
            const {goal,execution,functions}=row,memo=new Map(),post=new Map(env);
            const guard=lowerGoalPredicates(algebra,[goal.when],env,functions,goal,memo)[0];
            let domain=guard;
            if(goal.domain==="baseline"||goal.usesBefore){
              const old=lowerExecution(algebra,execution,env,functions,memo);
              domain=algebra.and(domain,old.domain);post.set("$before",old.value);
            }
            return {domain,value:lowerGoalPredicates(algebra,[row.expression],post,functions,goal,memo)[0]};
          }
          const left=obligation(a),right=obligation(b);
          return await algebra.solve(algebra.and(left.domain,right.domain,algebra.binary("ne",left.value,right.value)));
        }finally{algebra.close?.();}
      });
      nativeChecked+=solved.nativeChecked;externalChecked+=solved.externalChecked;
      if(solved.result.status!=="sat")continue;
      // Independently replay the historical input and both required values
      // using the ordinary interpreter before reporting an impossibility.
      const values=solved.result.values;
      const witnesses=[a,b].map(row=>{
        const input=new Map(row.old.parameters.map((p,k)=>[p.name,values.get("$"+k)]));
        const before=observed(row.old,input,row.source),env=new Map(values);
        if(!evaluateGoalPredicates([row.goal.when],env,row.goal)[0]||
          (row.goal.domain==="baseline"||row.goal.usesBefore)&&before.status!=="ok")
          throw new Error("Historical goal conflict witness outside domain");
        if(before.status==="ok")env.set("$before",decodeNativeValue(row.old.resultType,before.value));
        const [value]=evaluateNativeGraph([row.expression],env);
        return {value,baseline:row.baseline.semanticHash,arguments:argsJSON(input),before};
      });
      if(nativeEqual(witnesses[0].value,witnesses[1].value))throw new Error("Historical goal conflict witness agrees");
      return {nativeChecked,externalChecked,conflict:{function:name,goalIndices:[a.index,b.index],
        requiredValues:witnesses.map(w=>jsonValue(w.value)),
        counterexample:{arguments:witnesses[0].arguments,historical:witnesses.map(({value,...row})=>row)}}};
    }
    return {nativeChecked,externalChecked};
  }
  async function solveLiteralSetSamples(program,task,targets,samples,excluded){
    const compiled=repairGoalEntries(program,task);
    const template=literalTemplate(prepare(program).source,targets);
    if(!Array.isArray(samples)||!samples.length||!Array.isArray(excluded))
      throw new Error("Expected synthesis samples and excluded values");
    const solved=await solveRelation(template.holes.map(({name,literal})=>({name,type:literal.type})),algebra=>
      solveLiteralWith(algebra,template,compiled,samples,excluded));
    return {...solved.result,nativeChecked:solved.nativeChecked,externalChecked:solved.externalChecked};
  }
  async function solveLiteralSamples(program,task,target,samples,excluded){
    const result=await solveLiteralSetSamples(program,task,[target],samples,excluded.map(v=>[v]));
    const {values,...rest}=result;
    return values?{...rest,value:values[0]}:rest;
  }
  async function verifyGoals(before,after,goals,task=compileNativeTask(before,goals)){
    const definitionReused=taskDefinitions.has(goals);
    const a=prepare(before),b=prepare(after);
    const compiled=taskDefinitions.get(task);
    for(const goal of compiled){
      const old=a.source.get(goal.function),current=b.source.get(goal.function);
      if(!current||old.resultType!==current.resultType||old.parameters.length!==current.parameters.length||
        old.parameters.some((p,i)=>p.type!==current.parameters[i].type))
        throw new Error("Goal function signature changed: "+goal.function);
    }
    let functions;
    const executions=()=>functions??=new Map([...a.byExecution,...b.byExecution]);
    const results=[],nextCache=new Map(),persistent=relationPersistence("goal");
    let checked=0,reused=0,nativeChecked=0,externalChecked=0,constructionChecked=0;
    const tasks=compiled.map((goal,i)=>{
      const old=a.source.get(goal.function),current=b.source.get(goal.function);
      const left=behaviorRepresentative(a,a.byName.get(goal.function).executionHash);
      const right=behaviorRepresentative(b,b.byName.get(goal.function).executionHash);
      return {goal,i,old,current,left,right,key:goalKey(left,right,goal)};
    });
    async function verifyOne({goal,i,old,current,left,right,key}){
      let counterexample;
      const witness=args=>counterexample=taskGoalWitness(old,current,goal,args,a.source,b.source);
      let result=nextCache.get(key)??behaviorCache.get(key)?.result??persistent.lookup(primary,key,witness);
      if(result)reused++;
      else{
        checked++;
        const oldExecution=a.byExecution.get(left),newExecution=b.byExecution.get(right);
        result=(solver!=="z3"?constructFiniteGoal(oldExecution,newExecution,goal,key):undefined)??
          constructConditionalGoal(oldExecution,newExecution,goal)??constructTextGoal(oldExecution,newExecution,goal);
        if(result){constructionChecked++;persistent.remember("native",key,result);}
        else{
          const solved=await solveRelation(oldExecution.parameters,algebra=>
            checkGoalWith(algebra,oldExecution,newExecution,executions(),goal,key),
            fresh=>persistent.lookup("z3",key,witness,fresh),true,["goal",key],
            result=>persistent.publishExternal(key,result));
          result=solved.result;nativeChecked+=solved.nativeChecked;externalChecked+=solved.externalChecked;
          if(solved.persistentHit&&!solved.nativeChecked){checked--;reused++;}
          if(result.status==="unknown"&&solver!=="z3"){
            const plan=relativeResultPlan(oldExecution,newExecution,goal);
            if(plan){
              const algebra=nativeAlgebra(plan.parameters,{certificates:true});nativeChecked++;
              try{
                const proof=await algebra.solve(relativeResultViolation(algebra,plan,goal));
                if(proof.status==="unsat"&&proof.certificate){
                  const domainWitness=Object.fromEntries(oldExecution.parameters.map(p=>[p.name,p.type==="int"?"0":false]));
                  if(goalAdmissible(oldExecution,goal,nativeArguments(oldExecution,domainWitness),executions())){
                    const method="relative-result-abstraction";
                    result={status:"proven",method,certificate:{...relationEvidence("goal",key,"proven",proof.certificate,domainWitness),method}};
                    persistent.remember("native",key,result);
                  }
                }
              }catch(error){if(!(error instanceof LinearUndecided)&&!(error instanceof NativeTheoryUndecided))throw error;}
              finally{algebra.close?.();}
            }
          }
          if(!solved.persistentHit&&!solved.published&&result.method!=="relative-result-abstraction")persistent.remember(solved.backend,key,result);
        }
      }
      const {arguments:args,certificate,...evidence}=result;
      if(certificate)evidence.certificateAvailable=true;
      if(args&&!counterexample)witness(args);
      nextCache.set(key,result);
      results[i]={function:goal.function,domain:goal.domain,goalHash:goal.goalHash,obligationHash:key,
        ...evidence,...(counterexample?{counterexample}:{})};
    }
    await nativeFrontier(tasks,{groupOf:({key},disk)=>behaviorCache.has(key)?undefined:disk.group(key,"goal"),
      expensive:({key,left,right,goal})=>!behaviorCache.has(key)&&
        (costly(a.byExecution.get(left),[goal.when,...goal.ensures])||costly(b.byExecution.get(right))),
      execute:verifyOne,flush:()=>persistent.flush()});
    retainRelations(nextCache);
    return {schema:"gs-code/native-task-goals-v1",baseline:before.semanticHash,candidate:after.semanticHash,
      goalsHash:task.goalsHash,definitionReused,
      status:results.some(g=>g.status==="failed")?"failed":results.every(g=>g.status==="proven")?"proven":"not-established",
      checked,reused,nativeChecked,externalChecked,constructionChecked,...await persistent.finish(),goals:results,
      scope:"Independent typed predicates on existing pure scalar functions. Baseline domain restricts to previously defined inputs; inputs domain checks all inputs satisfying when. Candidate definedness is required; before.result also requires baseline definedness."};
  }
  async function compareBehavior(before,after,intendedChanges){
    const a=prepare(before),b=prepare(after);
    const intended=new Set(intendedChanges??[]);
    for(const name of intended)if(!a.source.has(name)&&!b.source.has(name))
      throw new Error("Unknown intended function "+name);
    let functions;
    const executions=()=>functions??=new Map([...a.byExecution,...b.byExecution]);
    const results=[],nextCache=new Map(),roots=new Set(),persistent=relationPersistence("behavior");
    let identical=0,checked=0,reused=0,nativeChecked=0,externalChecked=0,forwardingCanonicalized=0,forwardingEquivalent=0,computationEquivalent=0,constructionChecked=0;
    const tasks=[];
    for(const old of before.functions){
      const current=b.source.get(old.name);
      if(old.semanticHash!==current?.semanticHash)roots.add(old.name);
      const p=a.byName.get(old.name),q=b.byName.get(old.name);
      // The execution identity already covers the entire typed signature.
      // Unchanged functions need neither signature serialization nor result rows.
      if(q&&p.executionHash===q.executionHash){identical++;continue;}
      const intent=intendedChanges===undefined?{}:{intended:intended.has(old.name)};
      if(!current||old.resultType!==current.resultType||old.parameters.length!==current.parameters.length||
        old.parameters.some((parameter,i)=>parameter.type!==current.parameters[i].type)){
        results.push({name:old.name,status:"interface-changed",...intent,reason:current?"Signature changed":"Function removed"});
        continue;
      }
      const left=behaviorRepresentative(a,p.executionHash),right=behaviorRepresentative(b,q.executionHash);
      if(left!==p.executionHash||right!==q.executionHash)forwardingCanonicalized++;
      const key=behaviorKey(left,right);
      if(left===right){
        forwardingEquivalent++;
        results.push({name:old.name,...intent,status:"preserved",method:"transparent-forwarding",comparisonHash:key,certificateAvailable:true});
        continue;
      }
      const computationHash=computationIdentity&&sharedComputation(before,after,old.name);
      if(computationHash){
        computationEquivalent++;
        results.push({name:old.name,...intent,status:"preserved",method:"computation-identity",
          comparisonHash:key,computationHash,certificateAvailable:true});
        continue;
      }
      const i=results.length;results.push(undefined);
      tasks.push({i,old,current,p,q,left,right,key,intent});
    }
    async function compareOne({i,old,current,p,q,left,right,key,intent}){
      const oldExecution=a.byExecution.get(left),newExecution=b.byExecution.get(right);
      let counterexample;
      const witness=args=>counterexample=behaviorWitness(old,current,args,a.source,b.source);
      let result=nextCache.get(key)??behaviorCache.get(key)?.result??persistent.lookup(primary,key,witness);
      if(result)reused++;
      else{
        checked++;
        result=!p.hasCalls&&!q.hasCalls?constructTextBehavior(oldExecution,newExecution):undefined;
        if(result){constructionChecked++;persistent.remember("native",key,result);}
        else{
          const solved=await solveRelation(oldExecution.parameters,algebra=>
            compareExecutionWith(algebra,oldExecution,newExecution,executions(),key),
            fresh=>persistent.lookup("z3",key,witness,fresh),true,["behavior",key],
            result=>persistent.publishExternal(key,result));
          result=solved.result;nativeChecked+=solved.nativeChecked;externalChecked+=solved.externalChecked;
          if(solved.persistentHit&&!solved.nativeChecked){checked--;reused++;}
          if(!solved.persistentHit&&!solved.published)persistent.remember(solved.backend,key,result);
        }
      }
      const {arguments:args,certificate,...evidence}=result;
      if(certificate)evidence.certificateAvailable=true;
      if(args&&!counterexample)witness(args);
      if(result.status!=="unknown")nextCache.set(key,result);
      results[i]={name:old.name,...intent,...evidence,
        ...(counterexample?{counterexample}:{}),comparisonHash:key};
    }
    await nativeFrontier(tasks,{groupOf:({key},disk)=>behaviorCache.has(key)?undefined:disk.group(key,"behavior"),
      expensive:({key,left,right})=>!behaviorCache.has(key)&&(costly(a.byExecution.get(left))||costly(b.byExecution.get(right))),
      execute:compareOne,flush:()=>persistent.flush()});
    for(const f of after.functions)if(!a.source.has(f.name)){
      roots.add(f.name);
      results.push({name:f.name,status:"added",...(intendedChanges===undefined?{}:{intended:intended.has(f.name)})});
    }
    // Keep a bounded working set across alternative previews, not just the
    // last candidate. Do not retain unknown results or oversized witnesses.
    retainRelations(nextCache);
    if(results.length){
      const oldPaths=impactPaths(a,roots),newPaths=impactPaths(b,roots);
      for(const result of results){
        const oldDistance=oldPaths.distance.get(result.name)??Infinity;
        const newDistance=newPaths.distance.get(result.name)??Infinity;
        if(Math.min(oldDistance,newDistance)===Infinity)continue;
        const useNew=newDistance<=oldDistance;
        result.dependencyPath={snapshot:useNew?"candidate":"baseline",
          functions:(useNew?newPaths:oldPaths).path(result.name)};
      }
    }
    const changed=results.filter(f=>["changed","interface-changed"].includes(f.status));
    const unresolved=results.filter(f=>["unknown","unreachable"].includes(f.status));
    const unexpected=intendedChanges===undefined?undefined:changed.filter(f=>!f.intended).length;
    return {schema:"gs-code/native-behavior-impact-v1",baseline:before.semanticHash,candidate:after.semanticHash,
      status:changed.length?"changed":unresolved.length?"not-established":"preserved",
      identical,checked,reused,nativeChecked,externalChecked,constructionChecked,forwardingCanonicalized,forwardingEquivalent,computationEquivalent,...await persistent.finish(),changed:changed.length,
      preserved:results.filter(f=>f.status==="preserved").length,unresolved:unresolved.length,added:results.filter(f=>f.status==="added").length,
      ...(unexpected!==undefined?{unexpectedChanges:unexpected}:{}),functions:results,
      scope:"Return values and definedness on previously defined inputs of existing pure functions. Typed computation identities include collection steps. General symbolic comparison covers the supported scalar fragment."};
  }
  async function check(program){
    const prepared=prepare(program);
    const next=new Map(),byFunction=new Map(),writes=new Map(),established=new Map(),composedNext=new Map();
    let checked=0,reused=0,nativeChecked=0,externalChecked=0,nativeUndecided=0,persistentHits=0,persistentMisses=0,persistentInvalid=0,persistentWrites=0;
    let compositionChecked=0,compositionReused=0,compositionFallback=0,constructionChecked=0;
    function lookup(backend,fn,p,plan,fresh=false){
      const disk=diskFor(backend);
      if(!disk)return undefined;
      try{
        const loaded=disk.read(p.proofHash,{fresh});
        if(loaded.status==="hit"){
          try{
            const result={...loaded.result,proofBackend:backend};
            const shown=present(fn,p,result,prepared.source);
            persistentHits++;
            return {result,shown};
          }catch{persistentInvalid++;}
        }else if(loaded.status==="invalid")persistentInvalid++;
        if(plan){
          const entry=disk.read(plan.hash,{fresh}),theorem=entry.result;
          if(entry.status==="hit"&&theorem.status==="proven"&&
            ["contract-composition","contract-forwarding"].includes(theorem.proofMethod)&&theorem.obligationHash===plan.hash&&
            theorem.postconditions===p.ensures.length&&theorem.callSafety==="proven"){
            persistentHits++;
            return {theorem:{...theorem,proofBackend:backend}};
          }
          if(entry.status!=="miss")persistentInvalid++;
        }
        if(loaded.status!=="invalid")persistentMisses++;
      }catch(error){disableDisk(backend,error);}
    }
    function remember(backend,p,result){
      if(!disks.has(backend)||!["proven","failed","unreachable"].includes(result.status))return;
      if(!writes.has(backend))writes.set(backend,new Map());
      writes.get(backend).set(p.proofHash,result);
    }
    function publishExternal(key,result){
      const disk=disks.get("z3");
      if(disk&&result&&["proven","failed","unreachable"].includes(result.status))
        try{persistentWrites+=disk.write(new Map([[key,result]]));}catch(error){disableDisk("z3",error);}
    }
    function freshTheorem(plan,p){
      const disk=disks.get("z3");
      if(!disk)return;
      try{
        const entry=disk.read(plan.hash,{fresh:true}),theorem=entry.result;
        if(entry.status==="hit"&&theorem.status==="proven"&&
          ["contract-composition","contract-forwarding"].includes(theorem.proofMethod)&&theorem.obligationHash===plan.hash&&
          theorem.postconditions===p.ensures.length&&theorem.callSafety==="proven"){
          persistentHits++;return {...theorem,proofBackend:"z3"};
        }
        if(entry.status!=="miss")persistentInvalid++;
      }catch(error){disableDisk("z3",error);}
    }
    async function flush(){
      if(writes.size)await publish(()=>{
        for(const [backend,entries] of writes){
          const disk=disks.get(backend);
          if(disk)try{persistentWrites+=disk.write(entries);}catch(error){disableDisk(backend,error);}
        }
      });
      writes.clear();
    }
    async function checkOne(name,p,reserved=false){
      const fn=prepared.source.get(name);
      let result=next.get(p.proofHash)??cache.get(p.proofHash),shown,plan,diskTheorem;
      if(!result){
        plan=compositionPlan(fn,p,established,prepared,compositionPlans);
        const local=plan&&(composedNext.get(plan.hash)??composedCache.get(plan.hash));
        if(!local){
          const hit=lookup(primary,fn,p,plan);
          if(hit)({result,shown,theorem:diskTheorem}=hit);
        }
      }
      let newComposition=false;
      if(!result){
        if(plan){
          let theorem=composedNext.get(plan.hash)??composedCache.get(plan.hash)??diskTheorem;
          if(theorem)compositionReused++;
          else{
            let externalShared=false,externalPublished=false;
            compositionChecked++;
            // A countermodel of the abstraction is not a program failure.
            // Fall back to concrete semantics without importing Z3 here.
            if(solver!=="z3"){
              theorem=constructForwardingProof(plan);
              if(theorem)constructionChecked++;
              else{
                nativeChecked++;
                try{theorem=await proveComposition(nativeAlgebra(plan.parameters),plan);}
                catch(error){if(!(error instanceof LinearUndecided)&&!(error instanceof NativeTheoryUndecided))throw error;}
              }
            }else{
              try{
                proofParameterLayout(plan.parameters);
                const solved=await externalWork(["composition",plan.hash],()=>freshTheorem(plan,p),async()=>{
                  externalChecked++;
                  const result=await proveComposition(z3Algebra(await context(),plan.parameters,timeoutMs),plan);
                  return result?{...result,proofBackend:"z3"}:undefined;
                },result=>publishExternal(plan.hash,result));
                theorem=solved.value;externalShared=solved.hit;externalPublished=solved.published;
                if(externalShared){compositionChecked--;compositionReused++;}
              }catch(error){if(!(error instanceof NativeTheoryUndecided))throw error;}
            }
            if(theorem){
              theorem={...theorem,proofBackend:primary};
              newComposition=!externalShared;
              // Persist one conditional theorem, not a duplicate for every
              // concrete implementation satisfying its premises.
              if(!externalShared&&!externalPublished)remember(primary,{proofHash:plan.hash},theorem);
            }else compositionFallback++;
          }
          if(theorem){
            composedNext.set(plan.hash,theorem);
            // The conditional theorem is reusable, but the resulting concrete
            // guarantee also inherits the backend provenance of its premises.
            result={...theorem,proofBackend:plan.usesExternal?"z3":theorem.proofBackend};
          }
        }
      }
      if(result){if(newComposition)checked++;else reused++;}
      else{
        checked++;
        if(!p.ensures.length&&!p.hasCalls)result={postconditions:0,status:"unchecked",reason:"No declared postcondition"};
        else{
          if(solver!=="z3"){
            result=constructFiniteMembershipProof(p)??constructPureProof(p)??constructTotalObservationProof(p,prepared.byExecution)??constructCollectionProof(p,fn,prepared,established)??constructClosedValueProof(p,prepared.byExecution);
            if(result)constructionChecked++;
            else{
              nativeChecked++;
              try{result=await proveWith(nativeAlgebra(p.execution.parameters,{certificates:true}),p,prepared.byExecution);}
              catch(error){
                if(error instanceof NativeTheoryUndecided)result={postconditions:p.ensures.length,...theoryUnknown(error)};
                else if(error instanceof LinearUndecided)result={postconditions:p.ensures.length,status:"unknown",reason:error.message};
                else throw error;
              }
            }
            if(result.status==="unknown")nativeUndecided++;
            else{result={...result,proofBackend:result.proofBackend??"native"};remember(result.proofBackend,p,result);}
          }
          if(solver==="z3"||solver==="auto"&&result.status==="unknown"&&!result.theoryUnsupported){
            // Only unresolved native obligations need the external cache or backend.
            const hit=solver==="auto"?lookup("z3",fn,p):undefined;
            if(hit)({result,shown}=hit);
            else{
              try{
                proofParameterLayout(p.execution.parameters);
                const solved=await externalWork(["contract",p.proofHash],()=>{
                  const hit=lookup("z3",fn,p,undefined,true);
                  return hit?.result?hit:undefined;
                },async()=>{
                  const active=await context();
                  if(active){
                    externalChecked++;
                    const proved=await proveWith(z3Algebra(active,p.execution.parameters,timeoutMs),p,prepared.byExecution);
                    return {result:{...proved,proofBackend:"z3"}};
                  }
                  return {result:{...result,reason:result?.reason+"; "+externalUnavailable,status:"unknown"}};
                },value=>publishExternal(p.proofHash,value.result),reserved);
                ({result,shown}=solved.value);
                if(solved.hit&&solver==="z3"){checked--;reused++;}
                if(!solved.hit&&!solved.published)remember("z3",p,result);
              }catch(error){
                if(!(error instanceof NativeTheoryUndecided))throw error;
                result={postconditions:p.ensures.length,...theoryUnknown(error)};
              }
            }
          }
        }
        shown??=present(fn,p,result,prepared.source);
      }
      if(result.status!=="unknown")next.set(p.proofHash,result);
      if(result.status==="proven")established.set(name,result);
      byFunction.set(name,shown??present(fn,p,result,prepared.source));
    }
    if(solver==="z3"&&sharedWork&&disks.has("z3")){
      // A dependency-ready frontier makes blocking on a peer the last
      // resort, not the default. Hold at most one concrete obligation
      // reservation per agent. Composition has its own distinct claim.
      const remaining=new Map(),consumers=new Map(),ready=new Set();
      for(const [name,fn] of prepared.source){
        const deps=nativeDependencies(fn);
        remaining.set(name,deps.length);
        if(!deps.length)ready.add(name);
        for(const dep of deps){
          if(!consumers.has(dep))consumers.set(dep,[]);
          consumers.get(dep).push(name);
        }
      }
      while(ready.size){
        let selected;
        for(const name of ready){
          const p=prepared.byName.get(name),disk=disks.get("z3");
          if(!disk||next.has(p.proofHash)||cache.has(p.proofHash)||!p.ensures.length&&!p.hasCalls){
            await checkOne(name,p);selected=name;break;
          }
          const key=[disk.namespace,["contract",p.proofHash]];
          const attempt=await work.tryExclusive("obligation",key,held=>checkOne(name,p,held));
          if(attempt.ran){selected=name;break;}
        }
        if(selected===undefined){
          // Every ready obligation is currently owned by another worker.
          // Wait for one rather than polling the whole dependency graph.
          selected=ready.values().next().value;
          const p=prepared.byName.get(selected),disk=disks.get("z3");
          if(disk)await work.exclusive("obligation",[disk.namespace,["contract",p.proofHash]],()=>checkOne(selected,p,true));
          else await checkOne(selected,p);
        }
        ready.delete(selected);
        for(const name of consumers.get(selected)??[]){
          const count=remaining.get(name)-1;remaining.set(name,count);
          if(!count)ready.add(name);
        }
      }
      if(byFunction.size!==prepared.byName.size)throw new Error("Incomplete proof dependency frontier");
    }else{
      await nativeFrontier([...prepared.byName.keys()],{
        groupOf:(name,disk)=>{
          const p=prepared.byName.get(name);
          return next.has(p.proofHash)||cache.has(p.proofHash)||!p.ensures.length&&!p.hasCalls?undefined:disk.group(p.proofHash);
        },
        dependencies:name=>nativeDependencies(prepared.source.get(name)),
        expensive:name=>{
          const p=prepared.byName.get(name);
          return !cache.has(p.proofHash)&&(p.ensures.length||p.hasCalls)&&costly(p.execution,p.ensures);
        },
        execute:name=>checkOne(name,prepared.byName.get(name)),flush
      });
    }
    for(const [key,result] of composedNext){
      if(composedCache.has(key))composedBytes-=resultBytes(composedCache.get(key));
      composedCache.delete(key);composedCache.set(key,result);composedBytes+=resultBytes(result);
    }
    while(composedCache.size>4096){
      const key=composedCache.keys().next().value;
      composedBytes-=resultBytes(composedCache.get(key));composedCache.delete(key);
    }
    const functions=program.functions.map(fn=>byFunction.get(fn.name));
    await flush();
    cache=next;contractBytes=0;for(const result of cache.values())contractBytes+=resultBytes(result);plans=prepared.next;
    const statuses=functions.map(f=>f.status);
    const status=statuses.includes("failed")||statuses.includes("unreachable")?"failed":
      statuses.includes("unknown")?"unknown":statuses.includes("unchecked")?"unchecked":"proven";
    return {schema:"gs-code/native-proof-v0",semanticHash:program.semanticHash,status,checked,reused,functions,
      solverInitialized:!!ctx,solver,nativeChecked,externalChecked,nativeUndecided,compositionChecked,compositionReused,compositionFallback,constructionChecked,
      ...(externalUnavailable?{externalUnavailable}:{}),
      ...(proofCacheDir!==undefined?{persistent:{enabled:disks.size>0,hits:persistentHits,misses:persistentMisses,
        invalid:persistentInvalid,writes:persistentWrites,backends:[...disks.keys()],
        ...(diskErrors.size?{error:[...diskErrors].map(([name,message])=>name+": "+message).join("; ")}:{})}}:{}),
      scope:"All admissible inputs of acyclic pure native int/bool expressions; declared postconditions and reachable call preconditions."};
  }
  return {
    check(source){
      if(closed)return Promise.reject(new Error("Native verifier is closed"));
      const run=queue.then(()=>checkCoordinated(compileNative(source)));
      queue=run.catch(()=>{});
      return run;
    },
    checkProgram(input){
      if(closed)return Promise.reject(new Error("Native verifier is closed"));
      // Capture caller-owned data before queuing; never trust supplied fingerprints.
      let captured;
      try{captured=isCanonicalNativeProgram(input)?input:structuredClone(input);}catch(error){return Promise.reject(error);}
      const run=queue.then(()=>checkCoordinated(validateNativeProgram(captured)));
      queue=run.catch(()=>{});
      return run;
    },
    certificate(input,name){
      if(closed)return Promise.reject(new Error("Native verifier is closed"));
      let captured;
      try{captured=isCanonicalNativeProgram(input)?input:structuredClone(input);}
      catch(error){return Promise.reject(error);}
      const run=queue.then(()=>{
        const prepared=prepare(validateNativeProgram(captured)),p=prepared.byName.get(name);
        if(!p)throw new Error("Unknown native function "+name);
        const local=cache.get(p.proofHash);
        if(local?.certificate)return {status:"available",certificate:structuredClone(local.certificate)};
        const disk=diskFor("native");
        if(disk){
          try{
            const entry=disk.read(p.proofHash);
            if(entry.status==="hit"&&entry.result.certificate)
              return {status:"available",certificate:entry.result.certificate};
          }catch(error){disableDisk("native",error);}
        }
        return {status:"not-available",obligationHash:p.proofHash};
      });
      queue=run.catch(()=>{});return run;
    },
    relationCertificate(before,after,selector,expectedKey){
      if(closed)return Promise.reject(new Error("Native verifier is closed"));
      let a,b,request;
      try{
        a=isCanonicalNativeProgram(before)?before:structuredClone(before);
        b=isCanonicalNativeProgram(after)?after:structuredClone(after);
        request=structuredClone(selector);
      }catch(error){return Promise.reject(error);}
      const run=queue.then(()=>{
        const old=validateNativeProgram(a),next=validateNativeProgram(b);
        const spec=relationSpec(old,next,prepare(old),prepare(next),request,computationIdentity,expectedKey);
        if(spec.identical||spec.computationHash)return {status:"available",certificate:identityEvidence(spec)};
        const local=behaviorCache.get(spec.key)?.result;
        if(local?.certificate)return {status:"available",certificate:structuredClone(local.certificate)};
        const disk=diskFor("native");
        if(disk)try{
          const entry=disk.readRelation(spec.kind,spec.key);
          if(entry.status==="hit"&&entry.result.certificate)return {status:"available",certificate:entry.result.certificate};
        }catch(error){disableDisk("native",error);}
        return {status:"not-available",obligationHash:spec.key};
      });
      queue=run.catch(()=>{});return run;
    },
    compareBehavior(before,after,{intendedChanges}={}){
      if(closed)return Promise.reject(new Error("Native verifier is closed"));
      let a,b,intent;
      try{
        a=isCanonicalNativeProgram(before)?before:structuredClone(before);
        b=isCanonicalNativeProgram(after)?after:structuredClone(after);
        if(intendedChanges!==undefined){
          if(!Array.isArray(intendedChanges)||intendedChanges.some(n=>typeof n!=="string"))
            throw new Error("Expected intended function names");
          intent=intendedChanges.slice();
        }
      }catch(error){return Promise.reject(error);}
      const run=queue.then(()=>{
        const old=validateNativeProgram(a),next=validateNativeProgram(b);
        return coordinatedPass("behavior",[old.semanticHash,next.semanticHash],()=>compareBehavior(old,next,intent));
      });
      queue=run.catch(()=>{});
      return run;
    },
    checkConjunctionConflict(conjunction){
      if(closed)return Promise.reject(new Error("Native verifier is closed"));
      if(!repairConjunctions.has(conjunction))return Promise.reject(new Error("Expected compiled repair conjunction"));
      const run=queue.then(()=>checkConjunctionConflict(conjunction));
      queue=run.catch(()=>{});return run;
    },
    solveLiteralSetSamples(input,task,targets,samples,excluded=[]){
      if(closed)return Promise.reject(new Error("Native verifier is closed"));
      let program,definition,sites,examples,vectors;
      try{
        program=isCanonicalNativeProgram(input)?input:structuredClone(input);
        definition=taskDefinitions.has(task)||repairConjunctions.has(task)?task:structuredClone(task);
        sites=structuredClone(targets);examples=structuredClone(samples);vectors=structuredClone(excluded);
      }catch(error){return Promise.reject(error);}
      const run=queue.then(()=>solveLiteralSetSamples(validateNativeProgram(program),definition,sites,examples,vectors));
      queue=run.catch(()=>{});return run;
    },
    solveLiteralSamples(input,task,target,samples,excluded=[]){
      if(closed)return Promise.reject(new Error("Native verifier is closed"));
      let program,definition,site,examples,values;
      try{
        program=isCanonicalNativeProgram(input)?input:structuredClone(input);
        definition=taskDefinitions.has(task)||repairConjunctions.has(task)?task:structuredClone(task);
        site=structuredClone(target);examples=structuredClone(samples);values=structuredClone(excluded);
      }catch(error){return Promise.reject(error);}
      const run=queue.then(()=>solveLiteralSamples(validateNativeProgram(program),definition,site,examples,values));
      queue=run.catch(()=>{});return run;
    },
    verifyGoals(before,after,goals){
      if(closed)return Promise.reject(new Error("Native verifier is closed"));
      let a,b,captured;
      try{
        a=isCanonicalNativeProgram(before)?before:structuredClone(before);
        b=isCanonicalNativeProgram(after)?after:structuredClone(after);
        captured=taskDefinitions.has(goals)?goals:structuredClone(goals);
      }catch(error){return Promise.reject(error);}
      const run=queue.then(()=>{
        const old=validateNativeProgram(a),next=validateNativeProgram(b);
        const task=compileNativeTask(old,captured);
        return coordinatedPass("goals",[old.semanticHash,next.semanticHash,task.goalsHash],()=>verifyGoals(old,next,captured,task));
      });
      queue=run.catch(()=>{});return run;
    },
    resourceStats(){return {evidenceBytes:evidenceBytes(),coordination:coordinationStats(),...(knowledgeEnabled?{knowledge:knowledgeStats()}:{}),...(resources===false?{}:{resources:resources.stats()})};},
    close(){
      if(!closing){closed=true;closing=queue.then(async()=>{evidenceResource.close();contractBytes=0;composedBytes=0;cache.clear();plans.clear();composedCache.clear();behaviorCache.clear();behaviorCacheBytes=0;try{if(api)await killThreads(api.em);}finally{for(const disk of disks.values())disk.close();disks.clear();}});}
      return closing;
    }
  };
}
export async function verifyNative(source,options){
  const session=await createNativeVerifier(options);
  try{return await session.check(source);}finally{await session.close();}
}
