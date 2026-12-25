import path from "node:path";
import { additivePolynomialRecurrence, termExpression, lowerScaledRecurrences } from "./native-recurrence-scaled.mjs";
import { countedRecurrence } from "./native-sequence-demand.mjs";
import { NativeTheoryUndecided, requireNumericTheory, textPrimitives, isNativeInvocation, isNativeIteration, encodeNativeValue, decodeNativeValue, nativeEqual, nativeRecordFields, isNativeRecordType, isNativeGenericSequenceType, nativeSequenceElementType, nativeSequenceValue, nativeChoiceCases, isNativeChoiceType, variant } from "./native-values.mjs";
import { createLinearAlgebra, LinearUndecided } from "./native-linear.mjs";
import { createNativeIntegerBasis } from "./native-polynomial.mjs";
import { nativeSequenceBuilderPlan, nativeFixedSequenceLength } from "./native-owned-sequence.mjs";
import { nativeSequenceObservation, nativeSequenceObservationMatches, nativeSequenceUpdate } from "./native-semantics.mjs";
import { nativePointwiseEquation } from "./native-constructive.mjs";
import { checkLinearRefutation, linearRefutationSchema, linearBranches } from "./native-codegen.mjs";
import { nativeResourceClient, nativeResources } from "./native-resources.mjs";
import { createNativeWorkCoordinator } from "./evolution.mjs";
import { compileNative, parseNativeGoal, validateNativeProgram, isCanonicalNativeProgram, nativeDependencies, nativeFunctionTotal, validateNativeExpression, nativeArguments, nativeExactGoalResults, evaluateNative, evaluateNativeFunctionBody, NativePreconditionError } from "./native-language.mjs";
import { hashObject } from "./snapshot.mjs";
import { nativeGraphSchema } from "./native-program-codec.mjs";
import { nativeComputationIndex } from "./native-computation.mjs";
import { mapNativeExpressionGraph, encodeNativeExpressionGraph, decodeNativeExpressionGraph, nativeExpressionGraphStats, evaluateNativeGraph, everyNativeGraph, shareEncodedNativeExpressionGraph, shareNativeExpressionRoots, nativeExpressionObjectHash } from "./native-expression-graph.mjs";
import { homedir } from "node:os";
import { readFileSync } from "node:fs";
import { compileNativeRecordBuffer } from "./native-record-buffer.mjs";
import { createHash } from "node:crypto";
import { canonicalNativeCore, canonicalNativeBranch, canonicalNativeEmbedding } from "./native-machine-verify.mjs";

// Symbolic verifier for pure native programs. Proof identity is distinct from
// source identity; the execution identity of a dependency excludes its own
// postconditions, which are checked independently and are not runtime effects.

// Canonical proof-plan identity is shared by source declarations and
// internally derived universal substitution obligations.
function executableProofPlan(execution,ensures,hasCalls,graph){
  const executionHash=graph?hashObject(["gs-code/native-execution-graph-v1",
    execution.parameters,execution.resultType,execution.requires.map(nativeExpressionObjectHash),
    nativeExpressionObjectHash(execution.body)]):hashObject(execution);
  const proof={schema:"gs-code/native-obligation-v2",executionHash,ensures};
  const proofHash=graph?hashObject(["gs-code/native-obligation-graph-v1",executionHash,
    ensures.map(nativeExpressionObjectHash)]):hashObject(proof);
  return {execution,executionHash,proofHash,ensures,hasCalls,graph};
}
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
      p=executableProofPlan(execution,roots.slice(1+fn.requires.length),deps.size>0,graph);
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
// Contracts used as premises are total Boolean observations. Their
// conjunction has no ordering or duplicate-sensitive semantics. Keep
// source obligation identities unchanged for diagnostics; share only
// the mathematical interface used by dependent proofs.
export function interfaceConjuncts(roots){
  const seen=new Set(),pending=roots.slice(),terms=new Map();
  while(pending.length){
    const e=pending.pop();
    if(seen.has(e))continue;
    seen.add(e);
    if(e.op==="and"){pending.push(...e.args);continue;}
    if(e.op==="literal"&&e.value===true)continue;
    const canonical=mapNativeExpressionGraph([e],(node,args)=>{
      if(args===undefined)return node;
      let op=node.op;
      if(op==="gt"||op==="gte"){op=op==="gt"?"lt":"lte";args=[args[1],args[0]];}
      if((op==="eq"||op==="ne")&&nativeExpressionObjectHash(args[0])>nativeExpressionObjectHash(args[1]))
        args=[args[1],args[0]];
      return {...node,op,args};
    })[0];
    terms.set(nativeExpressionObjectHash(canonical),canonical);
  }
  return shareNativeExpressionRoots([...terms].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,e])=>e));
}
// The common exact integer quotient represents opaque total integer
// observations by their typed graph identities. Both value identities
// and predicate rows use the same polynomial kernel and coordinate order.
function semanticIntegerPolynomial(root,tick){
  const atoms=new Map(),ring=new Set(["neg","add","sub","mul"]);
  const [expression]=mapNativeExpressionGraph([root],(e,args)=>{
    tick();
    if(e.type!=="int"||e.op==="literal")return e;
    if(ring.has(e.op))return {...e,args};
    const key=nativeExpressionObjectHash(e);
    atoms.set(key,e);return {op:"var",type:"int",name:key};
  });
  const names=[...atoms.keys()].sort(),basis=createNativeIntegerBasis(names,tick);
  const terms=basis.terms(basis.normalForm(expression));
  const monomial=t=>JSON.stringify(t.powers.map((v,i)=>i%2?v:names[v]));
  const nonconstant=terms.filter(t=>t.powers.length).map(t=>({term:t,key:monomial(t)}))
    .sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0).map(t=>t.term);
  return {terms:nonconstant,constant:terms.find(t=>!t.powers.length)?.coefficient??0n,names,atoms};
}

// A derived semantic view of total predicates. The source contract,
// obligation hashes and persisted recipe encoding retain their original
// syntax. Exact integer rows use the existing polynomial basis, including
// arbitrary total integer observations as independent opaque coordinates.
export function semanticInterfaceView(roots,{maxWork=12000}={}){
  const syntax=terms=>({terms,key:hashObject(["gs-code/predicate-syntax-v1",encodeNativeExpressionGraph(terms)])});
  // Partial predicates retain their original evaluation order. Even
  // the ordinary conjunction quotient would be unjustified here.
  if(roots.some(e=>anyExpression(e,isNativeInvocation)))return syntax(roots);
  const original=interfaceConjuncts(roots);
  const exhausted=Symbol("semantic predicate work"),tick=(n=1)=>{
    if((work+=n)>maxWork)throw exhausted;
  };
  let work=0;
  const abs=n=>n<0n?-n:n;
  const gcd=(a,b)=>{b=abs(b);while(b){tick();[a,b]=[b,a%b];}return a;};
  const ceil=(a,b)=>a/b+(a>0n&&a%b!==0n?1n:0n);
  const integer=n=>({op:"literal",type:"int",value:String(n)});
  const bool=value=>({op:"literal",type:"bool",value});
  const op=(name,...args)=>({op:name,type:"bool",args});
  const value=e=>e.op==="literal"&&e.type==="bool"?e.value:undefined;
  const sorted=(a,b)=>a<b?-1:a>b?1:0;
  const hash=nativeExpressionObjectHash;
  const rows=new Map();
  const polynomial=(a,b)=>semanticIntegerPolynomial({op:"sub",type:"int",args:[a,b]},tick);
  function row(p,sign=1n,shift=0n){
    const constant=sign*p.constant+shift;
    if(!p.terms.length)return bool(constant<=0n);
    let divisor=0n;
    for(const t of p.terms){tick();divisor=gcd(divisor,t.coefficient);}
    const terms=p.terms.map(t=>({powers:t.powers,coefficient:sign*t.coefficient/divisor}));
    const c=ceil(constant,divisor);
    if(c!==0n)terms.push({powers:[],coefficient:c});
    const expr=termExpression(terms,p.names);
    const [root]=mapNativeExpressionGraph([expr],(n,args)=>{
      tick();
      return n.op==="var"?p.atoms.get(n.name):args===undefined?n:{...n,args};
    });
    const predicate=op("lte",root,integer(0));
    const family=direction=>hashObject(terms.filter(t=>t.powers.length).map(t=>[
      t.powers.map((v,i)=>i%2?v:p.names[v]),String(direction*t.coefficient)]));
    rows.set(hash(predicate),{family:family(1n),opposite:family(-1n),constant:c});
    return predicate;
  }
  // Store both polarities of every normalized observation. Flatten and
  // sort the total Boolean DAG, not the expanded tree of its occurrences.
  const opposites=new Map(),expressions=new Map();
  function pair(a,b){
    const x=hash(a),y=hash(b);
    opposites.set(x,y);opposites.set(y,x);expressions.set(x,a);expressions.set(y,b);
    return [a,b];
  }
  function junction(kind,items){
    const neutral=kind==="and",out=new Map(),families=new Map(),seen=new Set(),pending=items.slice();
    while(pending.length){
      tick();
      const e=pending.pop();if(seen.has(e))continue;seen.add(e);
      const v=value(e);if(v!==undefined){if(v!==neutral)return bool(!neutral);continue;}
      if(e.op===kind){pending.push(...e.args);continue;}
      const key=hash(e);
      if(out.has(opposites.get(key)))return bool(!neutral);
      const row=rows.get(key);
      if(row){
        const old=families.get(row.family);
        if(old){
          if(neutral?old.constant>=row.constant:old.constant<=row.constant)continue;
          out.delete(old.key);
        }
        const opposite=families.get(row.opposite);
        if(opposite&&(neutral?row.constant+opposite.constant>0n:row.constant+opposite.constant<=1n))
          return bool(!neutral);
        families.set(row.family,{...row,key});
      }
      out.set(key,e);
    }
    // Absorption: A and (A or B) = A, and its dual. No distribution
    // into exponentially large normal forms is required.
    const other=neutral?"or":"and";
    for(const [key,e] of out)if(e.op===other){
      const parts=[e],visited=new Set();let absorbed=false;
      while(parts.length&&!absorbed){
        tick();const part=parts.pop();
        if(visited.has(part))continue;visited.add(part);
        if(part.op===other)parts.push(...part.args);
        else if(out.has(hash(part)))absorbed=true;
      }
      if(absorbed)out.delete(key);
    }
    let level=[...out].sort(([a],[b])=>sorted(a,b)).map(([,e])=>e);
    if(!level.length)return bool(neutral);
    while(level.length>1){
      const next=[];
      for(let i=0;i<level.length;i+=2)next.push(i+1<level.length?op(kind,level[i],level[i+1]):level[i]);
      level=next;
    }
    return level[0];
  }
  // Reduced ordered Boolean decision identity. Canonical integer atoms
  // and their exact complements share one decision coordinate. A bounded
  // graph operation recognizes Boolean distributivity without expanding
  // a formula into all of its truth-table rows.
  function decisionIdentity(root){
    const unique=new Map(),applied=new Map(),nodes=[null,null],digests=["false","true"];
    function node(atom,low,high){
      if(low===high)return low;
      tick();
      const key=atom+":"+low+":"+high;
      if(unique.has(key))return unique.get(key);
      const id=nodes.length;
      nodes.push({atom,low,high});
      digests.push(hashObject([atom,digests[low],digests[high]]));
      unique.set(key,id);return id;
    }
    function combine(kind,a,b,depth=0){
      tick();
      if(a===b)return a;
      if(a>b)[a,b]=[b,a];
      if(kind==="and"){if(a===0)return 0;if(a===1)return b;}
      else{if(a===0)return b;if(a===1)return 1;}
      if(depth>128)throw exhausted;
      const key=kind+":"+a+":"+b;
      if(applied.has(key))return applied.get(key);
      const x=nodes[a],y=nodes[b],atom=x.atom<y.atom?x.atom:y.atom;
      const result=node(atom,
        combine(kind,x.atom===atom?x.low:a,y.atom===atom?y.low:b,depth+1),
        combine(kind,x.atom===atom?x.high:a,y.atom===atom?y.high:b,depth+1));
      applied.set(key,result);return result;
    }
    const [id]=mapNativeExpressionGraph([root],(n,args)=>{
      tick();
      if(n.type!=="bool")return undefined;
      const v=value(n);if(v!==undefined)return v?1:0;
      if(n.op==="and"||n.op==="or")return combine(n.op,...args);
      const key=hash(n),inverse=opposites.get(key),negative=inverse!==undefined&&inverse<key;
      return node(negative?inverse:key,negative?1:0,negative?0:1);
    });
    const key=hashObject(["gs-code/predicate-decision-v1",digests[id]]);
    // Keep independently composable clauses when the reduced decision
    // graph is a conjunction or disjunction of literals. This also drops
    // genuinely irrelevant Boolean coordinates exposed by cancellation.
    function chain(kind){
      const and=kind==="and",terminal=and?1:0,blocking=and?0:1,items=[];
      let current=id;
      while(current>1){
        tick();
        const {atom,low,high}=nodes[current];
        if(low!==blocking&&high!==blocking)return;
        const positive=and?low===blocking:high===blocking;
        const expression=expressions.get(positive?atom:opposites.get(atom));
        if(!expression)return;
        items.push(expression);current=low===blocking?high:low;
      }
      if(current===terminal)return junction(kind,items);
    }
    return {key,projection:id<2?bool(id===1):chain("and")??chain("or")};
  }
  try{
    const roots=mapNativeExpressionGraph(original,(n,args)=>{
      tick();
      if(n.type!=="bool")return undefined;
      if(n.op==="literal")return pair(n,bool(!n.value));
      if(n.op==="not")return pair(args[0][1],args[0][0]);
      if(n.op==="and"||n.op==="or"){
        const inverse=n.op==="and"?"or":"and";
        return pair(junction(n.op,args.map(x=>x[0])),junction(inverse,args.map(x=>x[1])));
      }
      if(n.op==="if"){
        const [c,a,b]=args;
        return pair(junction("or",[junction("and",[c[0],a[0]]),junction("and",[c[1],b[0]])]),
          junction("or",[junction("and",[c[0],a[1]]),junction("and",[c[1],b[1]])]));
      }
      if(["eq","ne","lt","lte","gt","gte"].includes(n.op)&&n.args?.every(e=>e.type==="int")){
        const p=polynomial(...n.args);
        if(n.op==="eq"||n.op==="ne"){
          const a=row(p),b=row(p,-1n),na=row(p,-1n,1n),nb=row(p,1n,1n);
          pair(a,na);pair(b,nb);
          const equal=junction("and",[a,b]),different=junction("or",[na,nb]);
          return n.op==="eq"?pair(equal,different):pair(different,equal);
        }
        const sign=n.op==="gte"||n.op==="gt"?-1n:1n,shift=n.op==="lt"||n.op==="gt"?1n:0n;
        return pair(row(p,sign,shift),row(p,-sign,1n-shift));
      }
      if((n.op==="eq"||n.op==="ne")&&n.args?.every(e=>e.type==="bool")){
        const [a,b]=args;
        const eq=junction("or",[junction("and",[a[0],b[0]]),junction("and",[a[1],b[1]])]),
          ne=junction("or",[junction("and",[a[0],b[1]]),junction("and",[a[1],b[0]])]);
        return n.op==="eq"?pair(eq,ne):pair(ne,eq);
      }
      if(n.op==="ne")return pair(n,op("eq",...n.args));
      if(n.op==="eq")return pair(n,op("ne",...n.args));
      return pair(n,op("not",n));
    });
    const root=junction("and",roots.map(x=>x[0])),terms=interfaceConjuncts([root]);
    try{
      const {key,projection}=decisionIdentity(root);
      return {terms:projection?interfaceConjuncts([projection]):terms,key};
    }
    catch(error){if(error!==exhausted&&!(error instanceof RangeError))throw error;return syntax(terms);}
  }catch(error){if(error!==exhausted&&!(error instanceof RangeError))throw error;return syntax(original);}
}
export function semanticInterfaceConjuncts(roots,options){return semanticInterfaceView(roots,options).terms;}

function contractInterface(p){
  if(p.contractInterface)return p.contractInterface;
  if([...p.execution.requires,...p.ensures].some(e=>anyExpression(e,isNativeInvocation)))return;
  const contract={parameters:p.execution.parameters,resultType:p.execution.resultType,
    requires:interfaceConjuncts(p.execution.requires),ensures:interfaceConjuncts(p.ensures)};
  const hash=hashObject(["gs-code/contract-interface-conjunction-v2",contract.parameters,contract.resultType,
    contract.requires.map(nativeExpressionObjectHash),contract.ensures.map(nativeExpressionObjectHash)]);
  const signatureHash=hashObject(["gs-code/contract-signature-v1",contract.parameters,contract.resultType]);
  return p.contractInterface={...contract,hash,signatureHash,
    requiresKeys:contract.requires.map(nativeExpressionObjectHash),ensuresKeys:contract.ensures.map(nativeExpressionObjectHash)};
}
// The full declared contract remains the report's obligation. A partial
// component premise is a projection of independently established facts,
// with the same typed input domain and body-call safety.
function projectedComponentInterface(contract,keys){
  if(keys===undefined)return contract;
  const allowed=new Set(keys);
  const ensures=contract.ensures.filter((_,i)=>allowed.has(contract.ensuresKeys[i]));
  const ensuresKeys=ensures.map(nativeExpressionObjectHash);
  return {...contract,ensures,ensuresKeys,
    hash:hashObject(["gs-code/contract-interface-conjunction-v2",contract.parameters,contract.resultType,
      contract.requiresKeys,ensuresKeys])};
}
function propertyObservations(p){
  if(p.propertyObservations!==undefined)return p.propertyObservations;
  const contract=contractInterface(p);
  if(!contract||!contract.ensures.length)return p.propertyObservations=null;
  const positions=new Map(contract.ensuresKeys.map(key=>[key,[]]));
  p.ensures.forEach((root,index)=>{
    for(const term of interfaceConjuncts([root]))
      positions.get(nativeExpressionObjectHash(term))?.push(index+1);
  });
  return p.propertyObservations=contract.ensures.map((expression,i)=>({
    expression,key:contract.ensuresKeys[i],postconditions:positions.get(contract.ensuresKeys[i])
  }));
}
// Exact executable identities for positive evidence. The current source
// proof hash continues to own diagnostics and portable certificates.
// Partial expressions keep their evaluation topology; a call edge may
// change identity only when the entire callee (including its admission)
// has the same derived executable semantics.
const semanticExecutions=new WeakMap();
function semanticExecutionIdentity(executionHash,byExecution){
  const execution=byExecution.get(executionHash);
  const fallback=()=>hashObject(["gs-code/semantic-execution-exact-v1",executionHash]);
  if(!execution)return fallback();
  const old=semanticExecutions.get(execution);if(old)return old;
  const exhausted=Symbol("semantic execution work"),partial=new Map(),keys=new Map();
  let work=0;
  const tick=(n=1)=>{if((work+=n)>16000)throw exhausted;};
  function valueKey(root){
    const stack=[[root,false]];
    while(stack.length){
      const [n,ready]=stack.pop();
      if(keys.has(n))continue;
      tick();
      if(!partial.get(n)&&n.type==="int"){
        const p=semanticIntegerPolynomial(n,tick);
        keys.set(n,hashObject(["gs-code/exact-integer-value-v1",String(p.constant),
          p.terms.map(t=>[t.powers.map((v,i)=>i%2?v:p.names[v]),String(t.coefficient)])]));
      }else if(!partial.get(n)&&n.type==="bool"){
        keys.set(n,hashObject(["gs-code/exact-boolean-value-v1",semanticInterfaceView([n]).key]));
      }else if(ready){
        const {args,...fields}=n;
        if(isNativeInvocation(n))fields.callee=semanticExecutionIdentity(n.callee,byExecution);
        keys.set(n,hashObject(["gs-code/typed-executable-node-v1",fields,args?.map(a=>keys.get(a))??null]));
      }else{
        stack.push([n,true]);
        for(const a of n.args??[])if(!keys.has(a))stack.push([a,false]);
      }
    }
    return keys.get(root);
  }
  let key;
  try{
    mapNativeExpressionGraph([execution.body,...execution.requires],(n,children)=>{
      tick();
      const value=isNativeInvocation(n)||children?.some(Boolean)||false;
      partial.set(n,value);return value;
    });
    const domain=execution.requires.some(e=>partial.get(e))?
      hashObject(["gs-code/ordered-partial-admission-v1",execution.requires.map(valueKey)]):
      semanticInterfaceView(execution.requires).key;
    key=hashObject(["gs-code/semantic-execution-v1",execution.parameters,execution.resultType,domain,valueKey(execution.body)]);
  }catch(error){
    if(error!==exhausted&&!(error instanceof RangeError))throw error;
    key=fallback();
  }
  semanticExecutions.set(execution,key);
  return key;
}
// A family stores only positive facts. A full Boolean relation and its
// normalized conjuncts share this compact representation; source
// postcondition positions are projected anew for each receiving proof.
function semanticPropertyView(roots){
  const view=semanticInterfaceView(roots);
  const clauses=view.terms.length<=1?(view.terms.length?[view.key]:[]):
    [...new Set(view.terms.map(e=>semanticInterfaceView([e]).key))];
  return {whole:view.key,clauses,terms:view.terms};
}
const semanticPropertyPlans=new WeakMap();
function semanticPropertyPlan(p){
  if(semanticPropertyPlans.has(p))return semanticPropertyPlans.get(p);
  const observations=propertyObservations(p);
  if(!observations?.length)return;
  const properties=new Map(observations.map(x=>[x.key,semanticPropertyView([x.expression])]));
  const view={whole:observations.length===1?properties.get(observations[0].key):semanticPropertyView(p.ensures),
    observations,properties};
  semanticPropertyPlans.set(p,view);return view;
}
function semanticFactBackend(facts,view){
  const direct=facts.get(view.whole);
  if(direct==="native")return direct;
  if(view.clauses.length&&view.clauses.every(key=>facts.has(key)))
    return view.clauses.some(key=>facts.get(key)==="z3")?"z3":"native";
  return direct;
}

function propertyObligation(p,properties){
  const ensures=properties.map(property=>property.expression);
  return {...p,ensures,contractInterface:undefined,propertyObservations:undefined,
    proofHash:hashObject(["gs-code/contract-property-obligation-v1",p.executionHash,properties.map(x=>x.key)])};
}
function propertyWitnessValues(p,counterexample){
  return new Map(p.execution.parameters.map(({name,type})=>[name,
    decodeNativeValue(type,counterexample.arguments[name])]));
}
function violatedProperties(p,properties,counterexample){
  if(counterexample.failure==="call-precondition")return properties;
  const values=propertyWitnessValues(p,counterexample);
  values.set("result",decodeNativeValue(p.execution.resultType,counterexample.result));
  const observations=evaluateNativeGraph(properties.map(x=>x.expression),values);
  return properties.filter((_,i)=>observations[i]===false);
}
// Call safety is a useful independent guarantee even when the author has
// not specified an output property. An unchecked declaration is never
// interpreted as having established an unstated postcondition.
const establishedCallSafety=proof=>proof?.status==="proven"||
  proof?.status==="unchecked"&&proof.callSafety==="proven"&&proof.postconditions===0;
function compositionPlan(fn,p,established,prepared,memo){
  if(!p.hasCalls||containsIteration(fn.body)||
    [...p.execution.requires,...p.ensures].some(e=>anyExpression(e,isNativeInvocation)))return;
  const dependencies=new Map(),feasibleNames=new Set();
  let usesExternal=false;
  for(const name of nativeDependencies(fn)){
    const proof=established.get(name),callee=prepared.byName.get(name);
    // A leaf with no declared output guarantee has no nested call to
    // discharge. Its input requirements still participate in the theorem.
    if(!establishedCallSafety(proof)&&(callee.hasCalls||callee.ensures.length))return;
    if(establishedCallSafety(proof))feasibleNames.add(name);
    usesExternal||=proof?.proofBackend==="z3";
    const contract=contractInterface(callee);
    if(!contract)return;
    dependencies.set(name,projectedComponentInterface(contract,proof?.propertyKeys));
  }
  const key=JSON.stringify([p.ensures.map(nativeExpressionObjectHash),
    [...dependencies].map(([name,contract])=>[name,contract.hash,feasibleNames.has(name)])]);
  const cached=memo.get(fn);
  if(cached?.key===key)return {...cached.plan,usesExternal};
  const names=new Map(fn.parameters.map((p,i)=>[p.name,"$"+i]));
  const contracts=new Map(),groups=new Map(),feasible=new Set(),slots=new Map(),parameters=[...p.execution.parameters];
  // Local function labels encode the equality partition, not implementation
  // bytes or source names. Distinct declarations sharing a specification do
  // not acquire a common result. Equal calls of one pure declaration do.
  const [body]=shareNativeExpressionRoots(mapNativeExpressionGraph([fn.body],(e,args)=>{
    if(e.op==="var")return {...e,name:names.get(e.name)};
    if(e.op==="call"){
      let group=groups.get(e.callee);
      if(group===undefined){
        const contract=dependencies.get(e.callee);
        group=contract.signatureHash+":"+groups.size;
        groups.set(e.callee,group);contracts.set(group,contract);
        if(feasibleNames.has(e.callee)||!contract.requires.length)feasible.add(group);
      }
      return {...e,callee:group,args};
    }
    return args===undefined?e:{...e,args};
  }));
  mapNativeExpressionGraph([body],e=>{
    if(e.op==="call"){
      const name="$call"+slots.size;
      slots.set(e,name);parameters.push({name,type:e.type});
    }
  });
  const hash=hashObject(["gs-code/composed-obligation-family-v3",p.execution.parameters,p.execution.resultType,
    p.execution.requires.map(nativeExpressionObjectHash),p.ensures.map(nativeExpressionObjectHash),nativeExpressionObjectHash(body)]);
  const premises=[...contracts].flatMap(([group,contract])=>contract.ensures.map((expression,i)=>({group,expression,key:contract.ensuresKeys[i]})));
  const plan={hash,body,parameters,contracts,slots,p,feasible,premises};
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
function normalizeCollection(root,appendFor,maxWork=100000){
  const memo=new Map(),derived=new Map(),exhausted=Symbol("collection normalization effort");
  let work=0;
  function tick(n=1){if((work+=n)>maxWork)throw exhausted;}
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
    const update=nativeSequenceUpdate(out,nativeExpressionObjectHash);
    if(update)return derive(update);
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
    // The general set/read equation collapses for distinct exact
    // coordinates, including out-of-range and negative write indices.
    // Preserve the original base and fallback without inspecting length.
    if((e.op==="ints_get"&&a.op==="ints_set")||(e.op==="seq_get"&&a.op==="seq_set")){
      const written=exactInt(a.args[1]),read=exactInt(b);
      if(written!==undefined&&(written<0n||read!==undefined&&read!==written))
        return derive({...out,args:[a.args[0],b,c]});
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
function scalarProductPredicates(roots,functions,blocked,{bindings,structural=false,maxWork=100000}={}){
  const exhausted=Symbol("finite product projection budget");
  let work=0;
  const tick=(n=1)=>{if((work+=n)>maxWork)throw exhausted;};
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
  const record=e=>structural&&e?.op==="record";
  function fields(e){
    const result=new Map();
    for(let i=0;i<e.args.length;i+=2)result.set(e.args[i].value,e.args[i+1]);
    return result;
  }
  function conjunction(level){
    while(level.length>1){
      const next=[];
      for(let i=0;i<level.length;i+=2)next.push(i+1<level.length?node("and","bool",level[i],level[i+1]):level[i]);
      level=next;
    }
    return level[0]??bool(true);
  }
  function equal(a,b){
    tick();
    if(structural&&a===b)return bool(true);
    if(vector(a)&&vector(b)){
      if(a.args.length!==b.args.length)return bool(false);
      return conjunction(a.args.map((v,i)=>equal(v,b.args[i])));
    }
    if(record(a)&&record(b)){
      const right=fields(b);
      return conjunction([...fields(a)].map(([name,value])=>equal(value,right.get(name))));
    }
    return node("eq","bool",a,b);
  }
  function selectProduct(condition,a,b){
    tick();
    if(a===b)return a;
    if(record(a)&&record(b)){
      const right=fields(b);
      return {...a,args:a.args.flatMap((value,i)=>i%2?[]:[value,selectProduct(condition,a.args[i+1],right.get(value.value))])};
    }
    if(vector(a)&&vector(b)&&a.args.length===b.args.length)
      return product(a.args.map((v,i)=>selectProduct(condition,v,b.args[i])));
    return node("if",a.type,condition,a,b);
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
      if(structural&&e.op==="field"&&record(a))return fields(a).get(b.value);
      if(structural&&e.op==="if"&&record(b)&&record(c))return selectProduct(a,b,c);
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
      if((e.op==="eq"||e.op==="ne")&&(vector(a)&&vector(b)||record(a)&&record(b)||structural&&a===b)){
        const equality=equal(a,b);
        return e.op==="eq"?equality:node("not","bool",equality);
      }
      return args.every((v,i)=>v===e.args[i])?e:{...e,args};
    });
  }
  try{
    if(!totalRoots(roots))return;
    const terms=expand(roots,bindings);
    if(!structural&&terms.some(e=>anyExpression(e,n=>n.type!=="int"&&n.type!=="bool")))return;
    return terms;
  }catch(error){if(error!==exhausted)throw error;}
}
// The transition fact planner consumes the same total product and
// collection laws as the verifier, with its own small economic budget.
export function normalizeNativeTotalObservation(root,{maxWork=512}={}){
  const projected=scalarProductPredicates([root],undefined,undefined,{structural:true,maxWork})?.[0];
  if(!projected)return root;
  return usesCollection(projected)?normalizeCollection(projected,undefined,maxWork):projected;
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
// Specialize a total observation under exact Boolean decisions. The
// same rewrite is used for both exhaustive conditional identities and
// premise-relative projection into the scalar verifier.
function specializeTotalObservation(root,facts,tick){
  const literal=value=>({op:"literal",type:"bool",value}),
    truth=n=>n?.op==="literal"&&n.type==="bool"?n.value:undefined;
  return mapNativeExpressionGraph([root],(node,args)=>{
    tick();
    if(node.type==="bool"){
      const value=facts.get(nativeExpressionObjectHash(node));
      if(value!==undefined)return literal(value);
    }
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
    if(rewritten.type==="bool"){
      const value=facts.get(nativeExpressionObjectHash(rewritten));
      if(value!==undefined)return literal(value);
    }
    return rewritten;
  })[0];
}
// Case splitting on an identical typed Boolean decision is valid for
// total, call-free terms of every value type. Specialize all shared
// occurrences together; do not enumerate the values of text or sequences.
function establishConditionalTotal(root,{maxWork=100000,integerRing=false}={}){
  if(!anyExpression(root,e=>e.op==="if")||anyExpression(root,isNativeInvocation))return false;
  const memo=new Map(),exhausted=Symbol("conditional proof effort");
  let work=0;
  function tick(){if(++work>maxWork)throw exhausted;}
  function prove(e){
    const identity=nativeExpressionObjectHash(e);
    if(memo.has(identity))return memo.get(identity);
    if(establishTotal(e)||integerRing&&structurallyTrue(e,true)){memo.set(identity,true);return true;}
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
    const key=nativeExpressionObjectHash(decision),
      left=specializeTotalObservation(e,new Map([[key,true]]),tick),
      right=specializeTotalObservation(e,new Map([[key,false]]),tick);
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
    const allowed=new Set(),allowedValues=[],pending=[predicate],seen=new Set();
    while(pending.length){
      const e=pending.pop();
      if(seen.has(e))continue;
      seen.add(e);tick();
      if(e.op===(exclusion?"and":"or")){pending.push(...e.args);continue;}
      if(exclusion&&e.op==="literal"&&e.value===true)continue;
      if(e.op!==(exclusion?"ne":"eq"))return false;
      const [a,b]=e.args,value=isResult(a)&&!dependent.get(b)?b:isResult(b)&&!dependent.get(a)?a:undefined;
      if(!value)return false;
      const key=hash(value);
      if(!allowed.has(key)){allowed.add(key);allowedValues.push(value);}
    }
    if(!allowed.size)return false;
    const affineSplit=e=>{
      if(e.type!=="int")return;
      const c=exactInt(e);
      if(c!==undefined)return {base:"",offset:c};
      if(e.op==="add"||e.op==="sub"){
        const r=exactInt(e.args[1]);
        if(r!==undefined)return {base:hash(e.args[0]),offset:e.op==="add"?r:-r};
        if(e.op==="add"){const l=exactInt(e.args[0]);if(l!==undefined)return {base:hash(e.args[1]),offset:l};}
      }
      return {base:hash(e),offset:0n};
    };
    const affineOutside=value=>{
      const v=affineSplit(value);
      if(!v)return false;
      let below=true,above=true;
      for(const member of allowedValues){
        tick();
        const m=affineSplit(member);
        if(!m||m.base!==v.base)return false;
        if(!(m.offset>v.offset))below=false;
        if(!(m.offset<v.offset))above=false;
        if(!below&&!above)return false;
      }
      return below||above;
    };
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
      let ok=exclusion?(!!bounds&&[...allowed].every(key=>{tick();return bounds.has(key);}))||affineOutside(value):allowed.has(hash(value));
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
function totalObservationClosure(roots,functions,maxWork){
  const seen=new Set(),callees=new Set(),pending=roots.slice();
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
  return work;
}
function scaledTotalObservation(predicate,parameters,functions){
  if(!anyExpression(predicate,e=>e.op==="iterate"))return;
  const projected=lowerScaledRecurrences(predicate,parameters,n=>countedRecurrence(functions.get(n.callee)));
  if(projected?.root&&projected.scale===1n&&projected.root.type==="bool"&&
    !anyExpression(projected.root,isNativeInvocation))return projected.root;
}
// Compose existing total helper projection and sequence observation equations
// before demanding a symbolic representation of an entire unknown collection.
// Projection checks every eager operand/callee, including discarded fields.
// The result is proved for arbitrary typed values, never sampled array contents.
function collectionTotalObservation(predicate,functions,maxWork){
  if(!usesCollection(predicate))return false;
  const expanded=scalarProductPredicates([predicate],functions,undefined,{structural:true,maxWork})?.[0];
  if(!expanded)return false;
  const projected=normalizeCollection(expanded,undefined,maxWork);
  return establishTypedTotal(projected);
}
function totalObservationProof(p,functions,maxWork=100000){
  if(!p.ensures.length)return;
  const existing=p.ensures.some(e=>anyExpression(e,isNativeInvocation))||
    anyExpression(p.execution.body,e=>e.op==="iterate");
  // Keep established collection-construction proofs for mapped/folded shapes;
  // this extension admits observations, not a competing induction mechanism.
  if(!existing&&(!usesCollection(p.execution.body)&&!p.ensures.some(usesCollection)||
    [p.execution.body,...p.ensures].some(e=>anyExpression(e,isNativeIteration))))return;
  const work=totalObservationClosure([p.execution.body,...p.ensures],functions,maxWork);
  if(work===undefined)return;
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
  // A counted recurrence can produce an integer-valued rational
  // polynomial even when no individual coefficient is divisible by its
  // denominator. Transport the entire Boolean observation through the
  // existing scaled algebra, eliminating denominators at comparisons.
  // The complete total call closure was checked above. Conditional
  // specialization proves both cases, including the empty iteration.
  let scaled=0;
  for(const predicate of predicates){
    if(establishTypedTotal(predicate)||collectionTotalObservation(predicate,functions,maxWork))continue;
    const root=scaledTotalObservation(predicate,p.execution.parameters,functions);
    if(!root)return;
    if(!structurallyTrue(root,true)&&!establishConditionalTotal(root,{maxWork,integerRing:true})){
      // Preconditions are assumptions of the declared observation, not
      // facts about the recurrence's count on arbitrary other inputs.
      // Try the exact implication, without discarding the negative branch.
      const admission=p.execution.requires.reduce((a,b)=>a?{op:"and",type:"bool",args:[a,b]}:b,undefined);
      if(!admission||!establishConditionalTotal({op:"or",type:"bool",args:[{op:"not",type:"bool",args:[admission]},root]},
        {maxWork,integerRing:true}))return;
    }
    scaled++;
  }
  return {work,scaled};
}
function totalObservationEvidence(p,functions,maxWork=100000){
  const proof=totalObservationProof(p,functions,maxWork);
  if(!proof)return;
  const fn=p.execution;
  let domainWitness=Object.fromEntries(fn.parameters.map(x=>[x.name,encodeNativeValue(defaultProofValue(x.type))]));
  const values=nativeArguments(fn,domainWitness);
  if(!everyNativeGraph(fn.requires,values,functions)){
    // Feasibility is independent of the proved observation. Use the
    // existing exact admission solver only when the default typed witness
    // is outside the domain; the certificate checker replays that witness.
    try{
      const algebra=recordLinearAlgebra(fn.parameters,{maxWork}),
        env=new Map(fn.parameters.map(p=>[p.name,algebra.variable(p.type,p.name)])),memo=new Map(),
        pre=algebra.and(...fn.requires.map(e=>lower(algebra,e,env,functions,memo).value)),domain=algebra.solve(pre);
      if(domain.status!=="sat"||!everyNativeGraph(fn.requires,domain.values,functions))return;
      domainWitness=argsJSON(domain.values);
    }catch(error){if(error instanceof LinearUndecided||error instanceof NativeTheoryUndecided)return;throw error;}
  }
  return {proof,certificate:{schema:contractCertificateSchema,obligationHash:p.proofHash,
    claim:"proven",method:totalObservationMethod,domainWitness}};
}
function constructTotalObservationProof(p,functions){
  const evidence=totalObservationEvidence(p,functions);
  if(!evidence)return;
  return {postconditions:p.ensures.length,status:"proven",callSafety:"proven",
    proofMethod:totalObservationMethod,proofBackend:"native",obligationHash:p.proofHash,
    ...(evidence.proof.scaled?{scaledObservations:evidence.proof.scaled}:{}),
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
function substituteVar(expr,varName,replacement){
  return mapNativeExpressionGraph([expr],(e,args)=>{
    if(e.op==="var"&&e.name===varName)return replacement;
    return args===undefined?e:{...e,args};
  })[0];
}
function exprMentionsVar(expr,varName){
  return anyExpression(expr,e=>e.op==="var"&&e.name===varName);
}
function termKey(x){return JSON.stringify(x,(k,v)=>k==="id"?undefined:typeof v==="bigint"?`${v}n`:v);}
function makeBranchAlgebra(params,assumptions,recordedKeys){
  const inner=recordLinearAlgebra(params,{maxWork:250000});
  const branchGuards=[];
  const origSelect=inner.select;
  function wrappedSelect(c,a,b){
    if(c&&c.kind!=="bool"){
      const k=termKey(c);
      if(recordedKeys&&!recordedKeys.includes(k)&&recordedKeys.length<5)recordedKeys.push(k);
      if(assumptions&&assumptions.has(k)){
        const tv=assumptions.get(k);
        branchGuards.push(tv?c:inner.not(c));
        return tv?a:b;
      }
    }
    return origSelect(c,a,b);
  }
  return {...inner,select:wrappedSelect,
    solve(formula,...rest){
      const q=branchGuards.length?inner.and(...branchGuards,formula):formula;
      return inner.solve(q,...rest);
    }};
}
function solveWithFreshBranchSplit(params,runAttempt,maxSplits=4){
  const keys=[];
  try{return runAttempt(makeBranchAlgebra(params,null,keys));}
  catch(error){if(!(error instanceof LinearUndecided)||!keys.length)throw error;}
  const splitKeys=keys.slice(0,maxSplits);
  function branch(depth,assumptions){
    try{return runAttempt(makeBranchAlgebra(params,assumptions,null));}
    catch(error){
      if(!(error instanceof LinearUndecided)||depth>=splitKeys.length)throw error;
      const k=splitKeys[depth];
      const a1=new Map(assumptions);a1.set(k,true);
      const r1=branch(depth+1,a1);
      if(r1.status!=="unsat")return r1;
      const a0=new Map(assumptions);a0.set(k,false);
      return branch(depth+1,a0);
    }
  }
  return branch(0,new Map());
}
function constructFoldInductionProof(p,functions){
  const body=p.execution.body;
  if(!body||body.op!=="fold"||!p.ensures.length)return;
  const stepFn=functions.get(body.callee);
  if(!stepFn||stepFn.parameters.length!==3||stepFn.requires.length)return;
  const initExpr=body.args[1];
  if(!initExpr||initExpr.op!=="var")return;
  const initName=initExpr.name,accName=stepFn.parameters[0].name;
  if(stepFn.parameters[0].type!==initExpr.type)return;
  try{
    for(const ensure of p.ensures){
      // Case A: Conservation / Frame invariant E(result) == E(init)
      let proved=false;
      if(ensure.op==="eq"){
        const [lhs,rhs]=ensure.args;
        if(exprMentionsVar(lhs,"result")&&!exprMentionsVar(lhs,initName)&&!exprMentionsVar(rhs,"result")){
          const expectedRhs=substituteVar(lhs,"result",{op:"var",type:initExpr.type,name:initName});
          if(JSON.stringify(rhs)===JSON.stringify(expectedRhs)){
            const check=solveWithFreshBranchSplit(stepFn.parameters,alg=>{
              const env=new Map(stepFn.parameters.map(x=>[x.name,alg.variable(x.type,x.name)])),memo=new Map();
              const stepRes=lower(alg,stepFn.body,env,functions,memo);
              if(stepRes.safe!==null)return {status:"unknown"};
              const envAfter=new Map([...env,["result",stepRes.value]]);
              const envBefore=new Map([...env,["result",env.get(accName)]]);
              const eAfter=lower(alg,lhs,envAfter,functions,new Map());
              const eBefore=lower(alg,lhs,envBefore,functions,new Map());
              if(eAfter.safe!==null||eBefore.safe!==null)return {status:"unknown"};
              return alg.solve(alg.not(alg.binary("eq",eAfter.value,eBefore.value)));
            });
            if(check.status==="unsat")proved=true;
          }
        }
      }
      // Case B: Preserved-Predicate Induction P(result)
      if(!proved&&exprMentionsVar(ensure,"result")&&!exprMentionsVar(ensure,initName)){
        const baseCheck=solveWithFreshBranchSplit(p.execution.parameters,baseAlg=>{
          const baseEnv=new Map(p.execution.parameters.map(x=>[x.name,baseAlg.variable(x.type,x.name)])),baseMemo=new Map();
          const preTerms=p.execution.requires.map(r=>lower(baseAlg,r,baseEnv,functions,baseMemo));
          const baseP=lower(baseAlg,ensure,new Map([...baseEnv,["result",baseEnv.get(initName)]]),functions,new Map());
          if(baseP.safe!==null||!preTerms.every(x=>x.safe===null))return {status:"unknown"};
          const baseQuery=preTerms.length?baseAlg.and(...preTerms.map(x=>x.value),baseAlg.not(baseP.value)):baseAlg.not(baseP.value);
          return baseAlg.solve(baseQuery);
        });
        if(baseCheck.status==="unsat"){
          const stepCheck=solveWithFreshBranchSplit(stepFn.parameters,stepAlg=>{
            const stepEnv=new Map(stepFn.parameters.map(x=>[x.name,stepAlg.variable(x.type,x.name)])),stepMemo=new Map();
            const stepRes=lower(stepAlg,stepFn.body,stepEnv,functions,stepMemo);
            const pBefore=lower(stepAlg,ensure,new Map([...stepEnv,["result",stepEnv.get(accName)]]),functions,new Map());
            const pAfter=lower(stepAlg,ensure,new Map([...stepEnv,["result",stepRes.value]]),functions,new Map());
            if(stepRes.safe!==null||pBefore.safe!==null||pAfter.safe!==null)return {status:"unknown"};
            return stepAlg.solve(stepAlg.and(pBefore.value,stepAlg.not(pAfter.value)));
          });
          if(stepCheck.status==="unsat")proved=true;
        }
      }
      if(!proved)return;
    }
    return {postconditions:p.ensures.length,status:"proven",callSafety:"proven",
      proofMethod:"fold-induction",obligationHash:p.proofHash,proofBackend:"native"};
  }catch(error){
    if(error instanceof LinearUndecided||error instanceof NativeTheoryUndecided)return;
    throw error;
  }
}
function constructExtensionalEqualityProof(p,functions){
  if(p.execution.body.type!=="ints"||!p.ensures.length)return;
  if(!p.ensures.every(e=>e.op==="eq"&&((e.args[0].op==="var"&&e.args[0].name==="result")||(e.args[1].op==="var"&&e.args[1].name==="result"))))return;
  const unwrap=x=>{
    const writes=[];let cur=x;
    while(cur?.meta?.write){writes.push(cur.meta.write.idx);cur=cur.meta.write.base;}
    return cur?.meta?.derived?null:{root:cur,writes};
  };
  const flattenKey=(k,out)=>{
    if(k?.kind==="choice"){flattenKey(k.yes,out);flattenKey(k.no,out);}
    else out.push(k);
  };
  try{
    for(const ensure of p.ensures){
      const otherExpr=ensure.args[0].op==="var"&&ensure.args[0].name==="result"?ensure.args[1]:ensure.args[0];
      // First discover all write indices and check shared root
      const probeAlg=recordLinearAlgebra(p.execution.parameters,{maxWork:250000});
      const probeEnv=new Map(p.execution.parameters.map(x=>[x.name,probeAlg.variable(x.type,x.name)])),probeMemo=new Map();
      const probeBody=lower(probeAlg,p.execution.body,probeEnv,functions,probeMemo);
      const probeOther=lower(probeAlg,otherExpr,probeEnv,functions,probeMemo);
      if(probeBody.safe!==null||probeOther.safe!==null)return;
      const wa=unwrap(probeBody.value),wb=unwrap(probeOther.value);
      if(!wa||!wb||wa.root!==wb.root)return;
      const rawKeys=[];
      for(const k of [...wa.writes,...wb.writes])flattenKey(k,rawKeys);
      const seen=new Set(),keyCount=[];
      for(let i=0;i<rawKeys.length;i++){
        const id=termKey(rawKeys[i]);
        if(!seen.has(id)){seen.add(id);keyCount.push(i);}
      }
      for(const keyIdx of keyCount){
        const check=solveWithFreshBranchSplit(p.execution.parameters,alg=>{
          const env=new Map(p.execution.parameters.map(x=>[x.name,alg.variable(x.type,x.name)])),memo=new Map();
          const preTerms=p.execution.requires.map(r=>lower(alg,r,env,functions,memo));
          if(preTerms.some(x=>x.safe!==null))return {status:"unknown"};
          const bodyRes=lower(alg,p.execution.body,env,functions,memo);
          const otherRes=lower(alg,otherExpr,env,functions,memo);
          if(bodyRes.safe!==null||otherRes.safe!==null)return {status:"unknown"};
          const ua=unwrap(bodyRes.value),ub=unwrap(otherRes.value);
          if(!ua||!ub||ua.root!==ub.root)return {status:"unknown"};
          const rk=[];for(const k of [...ua.writes,...ub.writes])flattenKey(k,rk);
          const k=rk[keyIdx];
          if(!k)return {status:"unknown"};
          const zero=alg.constant("int",0n);
          const aGet=alg.collectionOperation("ints_get",[bodyRes.value,k,zero]);
          const bGet=alg.collectionOperation("ints_get",[otherRes.value,k,zero]);
          const neq=alg.not(alg.binary("eq",aGet,bGet));
          const q=preTerms.length?alg.and(...preTerms.map(x=>x.value),neq):neq;
          return alg.solve(q);
        });
        if(check.status!=="unsat")return;
      }
    }
    return {postconditions:p.ensures.length,status:"proven",callSafety:"proven",
      proofMethod:"extensional-collection-equality",obligationHash:p.proofHash,proofBackend:"native"};
  }catch(error){
    if(error instanceof LinearUndecided||error instanceof NativeTheoryUndecided)return;
    throw error;
  }
}
// A theorem establishes the caller with exactly these sufficient premises.
// The family identifies the typed call partition and caller observation,
// not the complete current specifications of its dependencies.
function compositionCoreIdentity(core){return hashObject(["gs-code/composition-core-v1",core]);}
function compositionEvidence(plan,method,selected=plan.premises){
  const postconditions=plan.p.ensures.length,used=new Map();
  for(const {group,key} of selected){
    if(!used.has(group))used.set(group,new Set());
    used.get(group).add(key);
  }
  const compositionCore={family:plan.hash,components:[...plan.contracts].map(([group,contract])=>({
    group,requires:contract.requiresKeys,ensures:[...(used.get(group)??[])].sort()
  }))};
  return {postconditions,status:postconditions?"proven":"unchecked",callSafety:"proven",
    ...(!postconditions?{reason:"No declared postcondition"}:{}),
    proofMethod:method,obligationHash:compositionCoreIdentity(compositionCore),compositionCore,
    abstractCalls:plan.slots.size,abstractComponents:plan.contracts.size,
    availablePremises:plan.premises.length,requiredPremises:selected.length};
}
// Several incomparable sufficient cores may serve the same caller. Keep
// the nondominated alternatives in its existing bounded memo row.
function compositionCandidates(row){
  if(!row)return [];
  const {compositionAlternatives,...primary}=row;
  return [primary,...(Array.isArray(compositionAlternatives)?compositionAlternatives.slice(0,3):[])];
}
function validCompositionCore(result,family){
  const core=result?.compositionCore;
  if(core?.family!==family||!Array.isArray(core.components)||
    !["contract-forwarding","contract-composition"].includes(result.proofMethod)||
    !establishedCallSafety(result)||result.callSafety!=="proven"||
    result.obligationHash!==compositionCoreIdentity(core))return false;
  const names=new Set(),validKeys=keys=>Array.isArray(keys)&&keys.every(k=>typeof k==="string");
  return core.components.every(c=>{
    if(!c||typeof c.group!=="string"||names.has(c.group)||!validKeys(c.requires)||!validKeys(c.ensures))return false;
    names.add(c.group);return true;
  });
}
function compositionCovers(a,b){
  const left=new Map(a.compositionCore.components.map(c=>[c.group,c]));
  return left.size===b.compositionCore.components.length&&b.compositionCore.components.every(c=>{
    const old=left.get(c.group);
    if(!old)return false;
    const guards=new Set(old.requires),guarantees=new Set(c.ensures);
    return c.requires.every(k=>guards.has(k))&&old.ensures.every(k=>guarantees.has(k));
  });
}
function mergeCompositionCores(family,...rows){
  const kept=[];
  for(const row of rows)for(const result of compositionCandidates(row)){
    if(!validCompositionCore(result,family)||kept.some(old=>compositionCovers(old,result)))continue;
    for(let i=kept.length-1;i>=0;i--)if(compositionCovers(result,kept[i]))kept.splice(i,1);
    kept.push(result);
  }
  if(!kept.length)return;
  return {...kept[0],...(kept.length>1?{compositionAlternatives:kept.slice(1,4)}:{})};
}
function matchesComposition(result,plan,p=plan.p){
  if(result?.status!==(p.ensures.length?"proven":"unchecked")||
    !["contract-composition","contract-forwarding"].includes(result.proofMethod)||
    result.postconditions!==p.ensures.length||result.callSafety!=="proven")return false;
  const core=result.compositionCore;
  if(core?.family!==plan.hash||!Array.isArray(core.components)||core.components.length!==plan.contracts.size)return false;
  const seen=new Set();
  for(const entry of core.components){
    const contract=plan.contracts.get(entry?.group);
    if(!contract||seen.has(entry.group)||!Array.isArray(entry.requires)||!Array.isArray(entry.ensures))return false;
    seen.add(entry.group);
    // A weaker admission is safe: the old proof established the stronger
    // original guard at every executed call. Output facts may be removed
    // only when they were absent from the theorem's sufficient core.
    const admitted=new Set(entry.requires),guaranteed=new Set(contract.ensuresKeys);
    if(!contract.requiresKeys.every(key=>admitted.has(key))||
      !entry.ensures.every(key=>guaranteed.has(key)))return false;
  }
  return result.obligationHash===compositionCoreIdentity(core);
}
const cacheableContractEvidence=result=>!!result&&
  (["proven","failed","unreachable"].includes(result.status)||establishedCallSafety(result));
function constructForwardingProof(plan){
  const {p,body,contracts}=plan;
  if(body.op!=="call"||body.args.length!==p.execution.parameters.length||
    !body.args.every((arg,i)=>arg.op==="var"&&arg.name===p.execution.parameters[i].name&&arg.type===p.execution.parameters[i].type))return;
  const contract=contracts.get(body.callee);
  if(!contract||!plan.feasible.has(body.callee)||contract.resultType!==p.execution.resultType||
    contract.parameters.length!==p.execution.parameters.length||
    contract.parameters.some((parameter,i)=>parameter.type!==p.execution.parameters[i].type))return;
  // Equality of preconditions transfers feasibility as well as definedness.
  const caller=contractInterface(p);
  if(!caller||contract.requires.length!==caller.requires.length||
    !contract.requires.every((e,i)=>sameExpression(e,caller.requires[i])))return;
  const selected=[];
  for(const e of caller.ensures){
    if(structurallyTrue(e))continue;
    const key=nativeExpressionObjectHash(e);
    if(!contract.ensuresKeys.includes(key))return;
    selected.push({group:body.callee,key});
  }
  return compositionEvidence(plan,"contract-forwarding",selected);
}

// An abstract countermodel is only a demand hint. Evaluate cheap scalar
// interface clauses in its invented values; the solver must still prove
// the actual weakened implication. Unsupported hints never prove a fact.
function compositionPremiseHints(plan,applications,callSlots,model,selected){
  if(!(model instanceof Map)||plan.premises.length>64||applications.size>32)return;
  const allowed=new Set(["literal","var","add","sub","neg","and","or","not","if","eq","ne","lt","lte","gt","gte"]);
  const exhausted=Symbol("premise hint effort"),unsupported=Symbol("premise hint fragment");
  const scalar=value=>typeof value==="boolean"||typeof value==="bigint"&&value.toString().length<=256;
  let work=0;
  const hints=new Set();
  function observe(roots,values,abstract=false){
    const terms=mapNativeExpressionGraph(roots,(node,args)=>{
      if(++work>4096)throw exhausted;
      if(!["int","bool"].includes(node.type)||
        node.op==="literal"&&node.type==="int"&&String(node.value).length>128)throw unsupported;
      if(abstract&&node.op==="call"){
        const name=callSlots.get(node);
        if(!name||!scalar(values.get(name)))throw unsupported;
        return {op:"var",type:node.type,name};
      }
      if(!allowed.has(node.op)||node.op==="var"&&!scalar(values.get(node.name)))throw unsupported;
      return args===undefined?node:{...node,args};
    });
    return evaluateNativeGraph(terms,values);
  }
  try{
    for(const application of applications.values()){
      const {call,slot}=application,contract=plan.contracts.get(call.callee);
      const candidates=plan.premises.filter(p=>p.group===call.callee&&!selected.has(p));
      if(!candidates.length)continue;
      let argumentsMap;
      try{
        const args=observe(call.args,model,true);
        argumentsMap=new Map(contract.parameters.map((p,i)=>[p.name,args[i]]));
        argumentsMap.set("result",model.get(slot));
        if(!observe(contract.requires,argumentsMap).every(Boolean))continue;
      }catch(error){if(error===unsupported)continue;throw error;}
      // A large or opaque independent clause must not hide a cheap
      // useful observation in the same interface.
      for(const premise of candidates){
        try{if(observe([premise.expression],argumentsMap)[0]===false)hints.add(premise);}
        catch(error){if(error!==unsupported)throw error;}
      }
    }
  }catch(error){if(error!==exhausted)throw error;}
  return [...hints];
}
async function proveComposition(algebra,plan,{refine=true}={}){
  const {p,body,contracts,slots}=plan;
  const env=new Map(p.execution.parameters.map(({name,type})=>[name,algebra.variable(type,name)]));
  // Allocate all solver variables, including unused conditional call sites.
  const values=new Map(plan.parameters.slice(env.size).map(({name,type})=>[name,algebra.variable(type,name)]));
  const memo=new Map(),assumptions=new Map(),applications=new Map(),callSlots=new Map(),selected=new Set(),attempted=new Set();
  const all=xs=>xs.length?algebra.and(...xs):algebra.constant("bool",true);
  try{
    memo.set(abstraction,(call,args,safe)=>{
      // Equal symbolic arguments denote one application. Each occurrence
      // still retains its own argument-definedness check.
      const key=JSON.stringify([call.callee,args.map(algebra.identity)]);
      let application=applications.get(key);
      if(!application){
        const contract=contracts.get(call.callee);
        const local=new Map(contract.parameters.map((p,i)=>[p.name,args[i]]));
        const pre=all(contract.requires.map(e=>lower(algebra,e,local,contracts,memo).value));
        const slot=slots.get(call),value=values.get(slot);
        local.set("result",value);
        application={pre,value,slot,call,local};applications.set(key,application);
      }
      callSlots.set(call,application.slot);
      return {value:application.value,safe:all([...(safe===null?[]:[safe]),application.pre])};
    });
    const pre=all(p.execution.requires.map(e=>lower(algebra,e,env,contracts,memo).value));
    const computed=lower(algebra,body,env,contracts,memo);
    const post=new Map(env);post.set("result",computed.value);
    const goals=[...(computed.safe===null?[]:[computed.safe]),...p.ensures.map(e=>lower(algebra,e,post,contracts,memo).value)];
    const violation=algebra.not(all(goals));
    function activate(candidates){
      for(const premise of candidates){
        if(attempted.has(premise))continue;
        attempted.add(premise);
        try{
          const terms=[...applications.values()].filter(a=>a.call.callee===premise.group).map(a=>
            algebra.implies(a.pre,lower(algebra,premise.expression,a.local,contracts,memo).value));
          assumptions.set(premise,terms);selected.add(premise);
        }catch(error){
          // An unsupported premise can be omitted: the remaining
          // implication has a larger counterexample domain, never a smaller one.
          if(!(error instanceof NativeTheoryUndecided))throw error;
        }
      }
    }
    const formula=omit=>all([pre,...[...assumptions].flatMap(([premise,terms])=>premise===omit?[]:terms),violation]);
    let rounds=0,solved;
    // Native search starts from the weakest observation, then adds only
    // premises contradicted by a model. Bound speculative searches and
    // retain the full supported interface as the final ordinary route.
    if(!refine||plan.premises.length>64)activate(plan.premises);
    while(true){
      rounds++;
      solved=await algebra.solve(formula());
      if(solved.status==="unsat")break;
      if(attempted.size===plan.premises.length)return;
      const hints=refine&&rounds<=2&&solved.status==="sat"?
        compositionPremiseHints(plan,applications,callSlots,solved.values,attempted):undefined;
      activate(hints?.length?hints:plan.premises);
    }
    // Check the real caller precondition without abstract assumptions.
    if(p.execution.requires.length){
      const feasible=await algebra.solve(pre);
      if(feasible.status!=="sat"||!p.execution.requires.every(e=>evaluateNative(e,feasible.values)))return;
    }
    // A successful proof already suffices. A small optional deletion
    // pass removes redundant jointly contradicted clauses, without
    // sacrificing an established theorem if its economic budget expires.
    if(refine&&selected.size>1&&selected.size<=8){
      const candidates=[...selected].filter(p=>[...selected].some(q=>p!==q&&p.group===q.group));
      for(const premise of candidates.slice(0,2)){
        if(selected.size<=1)break;
        try{
          rounds++;
          if((await algebra.solve(formula(premise))).status==="unsat"){
            selected.delete(premise);assumptions.delete(premise);
          }
        }catch(error){
          if(!(error instanceof LinearUndecided)&&!(error instanceof NativeTheoryUndecided))throw error;
          break;
        }
      }
    }
    return {...compositionEvidence(plan,"contract-composition",[...selected]),abstractValues:applications.size,premiseRounds:rounds};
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
export const defaultProofValue=type=>{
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
      flat.push({name,type:"int"});
      if(type==="ints"||type==="text"){
        const lenName=name+".$len";
        flat.push({name:lenName,type:"int"});
        const getSlots=type==="ints"?Array.from({length:8},(_,i)=>name+".$get"+i):[];
        for(const slot of getSlots)flat.push({name:slot,type:"int"});
        return {type,name,opaque:true,lenName,getSlots};
      }
      return {type,name,opaque:true};
    }
    requireNumericTheory(type);flat.push({name,type});return {type,name};
  }
  for(const {name,type} of parameters)roots.set(name,layout(name,type));
  return {parameters:flat,roots};
}
function recordProofAlgebra(base,layout){
  const product=entries=>({[proofProduct]:true,fields:new Map(entries)}),
    opaque=(type,term,meta=null)=>({[proofOpaque]:true,type,term,meta}),
    choice=entries=>({[proofChoice]:true,cases:new Map(entries)});
  const collectionAxioms=[],opaqueLengths=[],opaqueReads=[];
  let derivedOpaqueId=0n;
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
    const meta=(type==="ints"||type==="text")?{len:base.constant("int",BigInt(value.length)),literal:value}:null;
    return opaque(type,base.constant("int",d.byValue.get(key)),meta);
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
    if(node.opaque){
      const term=base.variable("int",node.name);
      if(node.lenName){
        const len=base.variable("int",node.lenName);
        collectionAxioms.push(base.binary("gte",len,base.constant("int",0n)));
        for(const other of opaqueLengths){
          if(other.type===node.type)collectionAxioms.push(base.implies(base.binary("eq",term,other.term),base.binary("eq",len,other.len)));
        }
        opaqueLengths.push({type:node.type,term,len});
        return opaque(node.type,term,{len,getSlots:node.getSlots??[],nextSlot:0,reads:new Map()});
      }
      return opaque(node.type,term);
    }
    return base.variable(node.type,node.name);
  }
  const intParamNames=layout.parameters.filter(p=>p.type==="int").map(p=>p.name);
  function evalLinear(term,values){
    if(!term||term.kind!=="affine")return undefined;
    let sum=term.constant;
    for(let i=0;i<term.coeff.length;i++){
      if(term.coeff[i]!==0n)sum+=term.coeff[i]*(values.get(intParamNames[i])??0n);
    }
    return sum;
  }
  function concreteCollection(node,values){
    const label=values.get(node.name);
    if(node.lenName&&values.has(node.lenName)){
      const len=values.get(node.lenName);
      if(len>=0n&&len<=4096n){
        if(node.type==="text")return "a".repeat(Number(len));
        if(node.type==="ints"){
          const arr=Array(Number(len)).fill(0n);
          for(const r of opaqueReads){
            const rLabel=evalLinear(r.term,values);
            if(rLabel!==label)continue;
            const idx=evalLinear(r.idx,values);
            const val=evalLinear(r.val,values);
            if(idx!==undefined&&val!==undefined&&idx>=0n&&idx<len)arr[Number(idx)]=val;
          }
          return Object.freeze(arr);
        }
      }
    }
    return concreteClass(node.type,label);
  }
  function unpack(node,values){
    if(node.cases){
      const selected=node.selectors.findIndex(name=>values.get(name)===true),
        [tag,child]=node.cases[selected<0?node.cases.length-1:selected];
      return variant(node.type,tag,unpack(child,values));
    }
    if(node.fields)return Object.freeze(Object.fromEntries(node.fields.map(([name,child])=>[name,unpack(child,values)])));
    return node.opaque?concreteCollection(node,values):values.get(node.name);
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
      if(isOpaque(a)&&isOpaque(b)&&a.type===b.type){
        if(a.meta?.derived||b.meta?.derived){
          if(a.type==="ints"){
            const unwrap=x=>{
              const writes=[];let cur=x;
              while(cur?.meta?.write){writes.push(cur.meta.write.idx);cur=cur.meta.write.base;}
              return cur?.meta?.derived?null:{root:cur,writes};
            };
            const wa=unwrap(a),wb=unwrap(b);
            if(wa&&wb&&wa.root===wb.root){
              const zero=base.constant("int",0n),seen=new Set(),keys=[];
              for(const k of [...wa.writes,...wb.writes]){
                const id=JSON.stringify(base.identity(k));
                if(!seen.has(id)){seen.add(id);keys.push(k);}
              }
              return all(keys.map(k=>base.binary("eq",resolveIntsGet(a,k,zero),resolveIntsGet(b,k,zero))));
            }
          }
          throw new NativeTheoryUndecided("Symbolic equality over derived collection");
        }
        return base.binary("eq",a.term,b.term);
      }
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
      if(isOpaque(a)&&isOpaque(b)&&a.type===b.type){
        const meta=(a.meta?.len&&b.meta?.len)?{len:base.select(condition,a.meta.len,b.meta.len),branch:{condition,yes:a,no:b},derived:!!(a.meta.derived||b.meta.derived)}:null;
        return opaque(a.type,base.select(condition,a.term,b.term),meta);
      }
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
  function resolveIntsGet(source,idx,fb){
    const zero=base.constant("int",0n);
    if(!isOpaque(source)||source.type!=="ints"||!source.meta)throw new NativeTheoryUndecided("Symbolic operator ints_get over structural value");
    if(idx?.kind==="choice")return base.select(idx.condition,resolveIntsGet(source,idx.yes,fb),resolveIntsGet(source,idx.no,fb));
    if(source.meta.literal){
      const arr=source.meta.literal,n=arr.length;
      if(!n)return fb;
      function pick(lo,hi){
        if(hi-lo===1)return base.constant("int",BigInt(arr[lo]));
        const mid=lo+Math.floor((hi-lo)/2);
        return base.select(base.binary("lt",idx,base.constant("int",BigInt(mid))),pick(lo,mid),pick(mid,hi));
      }
      return base.select(all([base.binary("gte",idx,zero),base.binary("lt",idx,base.constant("int",BigInt(n)))]),pick(0,n),fb);
    }
    if(source.meta.branch){
      const {condition,yes,no}=source.meta.branch;
      return base.select(condition,resolveIntsGet(yes,idx,fb),resolveIntsGet(no,idx,fb));
    }
    if(source.meta.write){
      const {base:prev,idx:wIdx,val:wVal}=source.meta.write;
      const checkWrite=wi=>{
        const eq=base.binary("eq",idx,wi);
        if(eq.kind==="bool"&&!eq.value)return resolveIntsGet(prev,idx,fb);
        const inBounds=all([base.binary("gte",wi,zero),base.binary("lt",wi,prev.meta.len)]);
        return base.select(base.and(inBounds,eq),wVal,resolveIntsGet(prev,idx,fb));
      };
      if(wIdx?.kind==="choice")return base.select(wIdx.condition,checkWrite(wIdx.yes),checkWrite(wIdx.no));
      return checkWrite(wIdx);
    }
    if(!source.meta.getSlots)throw new NativeTheoryUndecided("Symbolic operator ints_get over structural value");
    const key=JSON.stringify([base.identity(source.term),base.identity(idx),base.identity(fb)]);
    if(source.meta.reads.has(key))return source.meta.reads.get(key);
    if(source.meta.nextSlot>=source.meta.getSlots.length)throw new NativeTheoryUndecided("Symbolic ints_get read budget exceeded");
    const v=base.variable("int",source.meta.getSlots[source.meta.nextSlot++]);
    const oob=base.or(base.binary("lt",idx,zero),base.binary("gte",idx,source.meta.len));
    collectionAxioms.push(base.implies(oob,base.binary("eq",v,fb)));
    for(const r of opaqueReads){
      const eqT=base.binary("eq",source.term,r.term),eqI=base.binary("eq",idx,r.idx),eqF=base.binary("eq",fb,r.fb);
      if((eqT.kind==="bool"&&!eqT.value)||(eqI.kind==="bool"&&!eqI.value)||(eqF.kind==="bool"&&!eqF.value))continue;
      collectionAxioms.push(base.implies(all([eqT,eqI,eqF]),base.binary("eq",v,r.val)));
    }
    source.meta.reads.set(key,v);
    opaqueReads.push({term:source.term,idx,fb,val:v});
    return v;
  }
  function collectionOperation(op,args){
    const [source,a1,a2]=args;
    if(op==="ints_len"||op==="text_len"){
      if(isOpaque(source)&&source.meta?.len!==undefined)return source.meta.len;
      throw new NativeTheoryUndecided("Symbolic operator "+op+" over structural value");
    }
    if(op==="ints_get")return resolveIntsGet(source,a1,a2);
    if(op==="ints_set"){
      if(!isOpaque(source)||source.type!=="ints"||!source.meta?.len)throw new NativeTheoryUndecided("Symbolic operator ints_set over structural value");
      derivedOpaqueId++;
      return opaque("ints",base.constant("int",-1000000n-derivedOpaqueId),{len:source.meta.len,write:{base:source,idx:a1,val:a2},derived:true});
    }
    if(op==="ints_concat"){
      if(!isOpaque(source)||!isOpaque(a1)||source.type!=="ints"||a1.type!=="ints"||!source.meta?.len||!a1.meta?.len)throw new NativeTheoryUndecided("Symbolic operator ints_concat over structural value");
      derivedOpaqueId++;
      return opaque("ints",base.constant("int",-1000000n-derivedOpaqueId),{len:base.binary("add",source.meta.len,a1.meta.len),derived:true});
    }
    throw new NativeTheoryUndecided("Symbolic operator "+op+" over structural value");
  }
  return {...base,proofParameters:layout.parameters,record:product,sequence,sequenceOperation,collectionOperation,constructChoice,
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
    solve(formula,...rest){
      const guarded=collectionAxioms.length?base.and(...collectionAxioms,formula):formula;
      const result=base.solve(guarded,...rest);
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
    !(["var","if","call","ints_set","ints_concat"].includes(e.op)&&(e.type==="text"||e.type==="ints")))requireNumericTheory(e.type);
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
  if(["ints_len","text_len","ints_get","ints_set","ints_concat"].includes(e.op)&&algebra.collectionOperation){
    const terms=e.args.map(x=>lower(algebra,x,env,functions,memo));
    const values=terms.map(x=>x.value),safety=terms.map(x=>x.safe).filter(x=>x!==null);
    return {value:algebra.collectionOperation(e.op,values),safe:safety.length?algebra.and(...safety):null};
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
  if(e.op==="u32"||e.op.startsWith("u32_")){
    if(!algebra.word32)throw new LinearUndecided("Exact word operations need finite bit-vector theory");
    return {value:algebra.word32(e.op,a,b,c),safe};
  }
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
  const solver=new ctx.Solver(),variables=new Map(),word32Values=new Map();
  solver.set("timeout",timeoutMs);
  return {
    constant:(type,value)=>{requireNumericTheory(type);return type==="int"?ctx.Int.val(value):ctx.Bool.val(value);},
    variable(type,name){requireNumericTheory(type);const v=(type==="int"?ctx.Int:ctx.Bool).const("arg"+variables.size);variables.set(name,v);return v;},
    and:(...xs)=>ctx.And(...xs),or:(...xs)=>ctx.Or(...xs),not:a=>ctx.Not(a),
    implies:(a,b)=>ctx.Implies(a,b),select:(a,b,c)=>ctx.If(a,b,c),identity:a=>a.id(),
    unary:(op,a)=>op==="not"?ctx.Not(a):ctx.Int.val(0).sub(a),
    exactDivide:(a,d)=>a.div(ctx.Int.val(d)),
    residue:(a,b,c)=>a.mod(b).eq(c),
    word32(op,a,b,c){
      // Avoid passing an already lowered word through BV->Int->BV.
      // This is a type-preserving reuse of the same Z3 expression.
      const word=v=>word32Values.get(v.id())?.value??ctx.Int2BV(v,32);
      const x=word(a),y=b===undefined?undefined:word(b),n=y?.and(ctx.BitVec.val(31,32));
      const value=op==="u32"?x:op==="u32_add"?x.add(y):op==="u32_sub"?x.sub(y):op==="u32_mul"?x.mul(y):
        op==="u32_mul_hi"?x.zeroExt(32).mul(y.zeroExt(32)).extract(63,32):
        op==="u32_rotl_pair"?y.zeroExt(32).shl(ctx.BitVec.val(32,64)).or(x.zeroExt(32)).rotateLeft(ctx.Int2BV(c,64).and(ctx.BitVec.val(63,64))).extract(31,0):
        op==="u32_and"?x.and(y):op==="u32_or"?x.or(y):op==="u32_xor"?x.xor(y):
        op==="u32_shl"?x.shl(n):op==="u32_shr"?x.lshr(n):op==="u32_rotl"?x.rotateLeft(n):
        op==="u32_rotr"?x.rotateRight(n):undefined;
      if(value===undefined)throw new NativeTheoryUndecided("Unknown word operation");
      const result=ctx.BV2Int(value,false);word32Values.set(result.id(),{result,value});return result;
    },
    binary(op,a,b){
      // BV2Int with unsigned interpretation is injective. Comparing two
      // established word values in their original sort avoids a redundant
      // bit-vector-to-integer bridge in both proofs and counterexamples.
      if(op==="eq"||op==="ne"){
        const x=word32Values.get(a.id())?.value,y=word32Values.get(b.id())?.value;
        if(x!==undefined&&y!==undefined){
          const equal=x.eq(y);return op==="eq"?equal:ctx.Not(equal);
        }
      }
      switch(op){
        case "add":return a.add(b);case "sub":return a.sub(b);case "mul":return a.mul(b);
        case "eq":return a.eq(b);case "ne":return ctx.Not(a.eq(b));
        case "lt":return a.lt(b);case "lte":return a.le(b);case "gt":return a.gt(b);case "gte":return a.ge(b);
        case "int_div":
        case "int_rem":{
          const zero=ctx.Int.val(0);
          const absA=ctx.If(a.lt(zero),zero.sub(a),a);
          const absB=ctx.If(b.lt(zero),zero.sub(b),b);
          const qAbs=absA.div(absB);
          const sameSign=a.lt(zero).eq(b.lt(zero));
          const q=ctx.If(b.eq(zero),zero,ctx.If(sameSign,qAbs,zero.sub(qAbs)));
          return op==="int_div"?q:ctx.If(b.eq(zero),zero,a.sub(b.mul(q)));
        }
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
  const {certificate,compositionCore,compositionAlternatives,...summary}=result;
  const out={...structuredClone(summary),name:fn.name,semanticHash:fn.semanticHash,
    proofHash:p.proofHash,executionHash:p.executionHash,
    ...(certificate?{certificateAvailable:true}:{})};
  function replay(cached){
    const args=cached.arguments;
    const values=new Map(fn.parameters.map(({name,type},i)=>[name,
      decodeNativeValue(type,args["$"+i])]));
    const current=witness(fn,values,functions);
    if(current.failure!==cached.failure||!nativeEqual(current.result,cached.result)||
      JSON.stringify(current.failedPostconditions)!==JSON.stringify(cached.failedPostconditions))
      throw new Error("Reused proof witness disagrees with source semantics");
    return current;
  }
  if(out.counterexample)out.counterexample=replay(out.counterexample);
  if(out.propertyCounterexamples)out.propertyCounterexamples=out.propertyCounterexamples.map(replay);
  return out;
}
// Closed immutable collection and text terms have exactly one valuation.
// Exact execution checks the whole contract without a symbolic sequence theory.
// Economical exact execution is shared across contracts, behavior and task
// goals. It runs only after the ordinary native proof cannot decide.
// Flatten only structural coordinates whose complete value domain is known.
// Records are products of their declared fields. An integer vector can be
// expanded only if a conjunctive guard fixes its exact length. Every other
// value remains opaque; no length bound is inferred from a sampled value.
function structuralExecutionDecision({parameters,guards,predicates,observations,functions,examine}){
  const raw=[...guards,...predicates,...observations];
  if(!parameters.some(p=>isNativeRecordType(p.type)||p.type==="ints")&&
    !raw.some(e=>anyExpression(e,n=>isNativeRecordType(n.type)||n.type==="ints")))return;
  const allowed=new Set(["literal","var","add","sub","mul","neg","not","and","or","if",
    "eq","ne","lt","lte","gt","gte","record","field","ints","ints_len","ints_get","ints_set","ints_concat"]);
  const exceeded=Symbol("structural execution budget");
  try{
    let nodes=0;
    // Bound actual replay work as well as the cheaper projected observation.
    // This fragment is total: dropping an unused coordinate never erases
    // a potentially failing call or an unbounded iteration.
    const estimates=mapNativeExpressionGraph(raw,(node,children=[])=>{
      if(++nodes>512||!allowed.has(node.op))throw exceeded;
      let bits=children.length?Math.max(...children.map(c=>c.bits)):512,
        cost=1+children.reduce((n,c)=>n+c.cost,0),depth=children.length?1+Math.max(...children.map(c=>c.depth)):0;
      if(node.op==="literal"){
        if(node.type==="int"){
          if(String(node.value).length>128)throw exceeded;
          const v=BigInt(node.value);bits=(v<0n?-v:v).toString(2).length;
        }else if(node.type==="text"&&node.value.length>256)throw exceeded;
      }else if(node.op==="mul"){
        bits=children[0].bits+children[1].bits;
        cost+=Math.ceil(children[0].bits*children[1].bits/65536);
      }else if(node.op==="add"||node.op==="sub")bits++;
      if(["ints","ints_set","ints_concat","record"].includes(node.op))cost+=8;
      if(bits>16384||cost>16384||depth>64)throw exceeded;
      return {bits,cost,depth};
    });
    const replayWork=estimates.reduce((sum,e)=>sum+e.cost,0);
    if(replayWork>8192)return;
    const lengths=new Map(),pending=guards.slice(),seen=new Set();
    function coordinate(node){
      const parts=[];
      while(node?.op==="field"&&parts.length<32){parts.unshift(node.args[1].value);node=node.args[0];}
      if(node?.op==="var")return [node.name,...parts].join(".");
    }
    while(pending.length){
      const term=pending.pop();
      if(seen.has(term))continue;seen.add(term);
      if(term.op==="and"){pending.push(...term.args);continue;}
      if(term.op!=="eq")continue;
      for(const [a,b] of [term.args,[term.args[1],term.args[0]]]){
        if(a.op!=="ints_len")continue;
        const name=coordinate(a.args[0]),n=exactInt(b);
        if(name!==undefined&&n!==undefined&&n>=0n&&n<=32n&&!lengths.has(name))lengths.set(name,Number(n));
      }
    }
    const flat=[],bindings=new Map();
    let products=0,projectedCoordinates=0;
    function layout(name,type,depth=0,part=false){
      if(depth>32||flat.length>128||products>128||type.length>2048)throw exceeded;
      const fields=nativeRecordFields(type);
      if(fields){
        products++;
        return {op:"record",type,args:fields.flatMap(f=>[textTerm(f.name),layout(name+"."+f.name,f.type,depth+1,true)])};
      }
      if(type==="ints"&&lengths.has(name)){
        products++;
        return {op:"ints",type,args:Array.from({length:lengths.get(name)},(_,i)=>layout(name+"."+i,"int",depth+1,true))};
      }
      flat.push({name,type});if(part)projectedCoordinates++;
      return {op:"var",name,type};
    }
    for(const p of parameters)bindings.set(p.name,layout(p.name,p.type));
    const projected=scalarProductPredicates([...guards,...predicates],functions,undefined,{bindings,structural:true});
    if(!projected)return;
    const decision=decideNativeExecution({projectUnobserved:true,defaultValue:defaultProofValue,
      parameters:flat,guards:projected.slice(0,guards.length),predicates:projected.slice(guards.length),
      functions,extraWork:replayWork,examine:values=>{
        const env=new Map(parameters.map(p=>[p.name,evaluateNative(bindings.get(p.name),values)]));
        return examine(env);
      }});
    return decision?{...decision,...(products?{projectedProducts:products,projectedCoordinates}:{})}:undefined;
  }catch(error){if(error!==exceeded)throw error;}
}
function executionDecision(options,predicates,observations){
  // Ordinary scalar and alias reasoning remains the least expensive route.
  const decision=decideNativeExecution(options);
  if(decision)return decision;
  if(!options.parameters.some(p=>isNativeRecordType(p.type)||p.type==="ints")&&
    ![...options.guards,...options.predicates,...observations].some(e=>anyExpression(e,n=>isNativeRecordType(n.type)||n.type==="ints")))return;
  return structuralExecutionDecision({...options,predicates:predicates(),observations});
}
function executionDecisionEvidence(decision){
  if(!decision)return;
  const {kind,outcome,...counts}=decision;
  return {method:kind==="exhaustive"?"finite-domain-execution":"generated-counterexample",...counts};
}
// Sampling a proved scalar projection only proposes a witness. Replay
// the actual source before returning a violation; successful samples
// cannot establish an unbounded contract.
function scaledContractCounterexample(fn,functions){
  const predicates=scaledContractProjection(fn,functions);
  if(!predicates)return;
  const decision=decideNativeExecution({parameters:fn.parameters,guards:fn.requires,predicates,functions,
    projectUnobserved:true,defaultValue:defaultProofValue,examine:env=>{
      if(!everyNativeGraph(fn.requires,env,functions))return;
      if(everyNativeGraph(predicates,env,functions))return true;
      return witness(fn,env,functions);
    }});
  if(decision?.kind==="counterexample")return decision;
}
function executionContract(p,functions){
  const fn={...p.execution,ensures:p.ensures};
  if(!fn.ensures.length&&!p.hasCalls)return;
  const decision=executionDecision({projectUnobserved:true,defaultValue:defaultProofValue,parameters:fn.parameters,guards:fn.requires,
    predicates:fn.ensures,bodies:[["result",fn.body]],functions,examine:env=>{
      if(!everyNativeGraph(fn.requires,env,functions))return;
      let value;
      try{value=evaluateNativeFunctionBody(fn,env,functions);}
      catch(error){if(!(error instanceof NativePreconditionError))throw error;return witness(fn,env,functions);}
      const post=new Map(env);post.set("result",value);
      if(evaluateNativeGraph(fn.ensures,post,functions).every(Boolean))return true;
      return witness(fn,env,functions);
    }},()=>fn.ensures.map(e=>substituteResult(e,fn.body)),[fn.body,...fn.ensures])??
    (p.hasCalls?scaledContractCounterexample(fn,functions):undefined);
  if(!decision)return;
  const {method,...counts}=executionDecisionEvidence(decision);
  const base={postconditions:fn.ensures.length,proofMethod:method,...counts,proofBackend:"native"};
  if(decision.kind==="counterexample")return {...base,status:"failed",counterexample:decision.outcome};
  return decision.admittedCells?{...base,status:fn.ensures.length?"proven":"unchecked",
    ...(p.hasCalls?{callSafety:"proven"}:{}),...(!fn.ensures.length?{reason:"No declared postcondition"}:{})}:
    {...base,status:"unreachable",reason:"Preconditions admit no input"};
}
function executionBehavior(old,current,functions){
  const decision=executionDecision({projectUnobserved:true,defaultValue:defaultProofValue,parameters:old.parameters,guards:old.requires,
    predicates:current.requires,bodies:[["$before",old.body],["$after",current.body]],functions,examine:env=>{
      const a=observed(old,env,functions);
      if(a.status!=="ok")return;
      const b=observed(current,env,functions);
      return b.status==="ok"&&nativeEqual(a.value,b.value)?true:argsJSON(env);
    }},()=>[...current.requires,{op:"eq",type:"bool",args:[old.body,current.body]}],[old.body,current.body,...current.requires]);
  if(!decision)return;
  const evidence=executionDecisionEvidence(decision);
  if(decision.kind==="counterexample")return {...evidence,status:"changed",arguments:decision.outcome};
  return decision.admittedCells?{...evidence,status:"preserved"}:
    {...evidence,status:"unreachable",reason:"Baseline admits no defined input"};
}
function executionGoal(old,current,goal,functions){
  // For an inputs-domain goal, old preconditions are not domain bounds,
  // even when before.result is required: missing baseline is a violation.
  const guards=[goal.when,...(goal.domain==="baseline"?old.requires:[])];
  const decision=executionDecision({projectUnobserved:true,defaultValue:defaultProofValue,parameters:old.parameters,guards,
    predicates:[...old.requires,...current.requires,...goal.ensures],
    bodies:[["$before",old.body],["$after",current.body]],functions,examine:env=>{
      if(!evaluateGoalPredicates([goal.when],env,goal)[0]||
        goal.domain==="baseline"&&observed(old,env,functions).status!=="ok")return;
      const args=argsJSON(env),e=inspectGoalSample(old,current,goal,args,functions,functions);
      return e.failure||e.failedPostconditions.length?args:true;
    }},()=>[...old.requires,...current.requires,...mapNativeExpressionGraph(goal.ensures,(node,args)=>
      node.op==="var"&&node.name==="$before"?old.body:node.op==="var"&&node.name==="$after"?current.body:
      args===undefined?node:{...node,args})],[old.body,current.body,...old.requires,...current.requires,...goal.ensures]);
  if(!decision)return;
  const evidence=executionDecisionEvidence(decision);
  if(decision.kind==="counterexample")return {...evidence,status:"failed",arguments:decision.outcome};
  return decision.admittedCells?{...evidence,status:"proven"}:
    {...evidence,status:"unreachable",reason:"Goal domain admits no input"};
}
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
// Equality-only text is an infinite type with a finite observational quotient.
// Every valuation is equivalent, under a permutation fixing the literal
// strings, to one assignment of literal classes and anonymous equality
// classes. Boolean operators, conditionals and admitted calls respect that
// equivalence. Enumerate canonical partitions, not sampled strings or all
// permutations. Other text operations retain their ordinary proof paths.
function constructCategoricalProof(p,functions){
  const fn={...p.execution,ensures:p.ensures};
  const categorical=t=>t==="text"||t==="bool";
  if(!fn.parameters.every(x=>categorical(x.type)))return;
  const literals=new Set(),visitedFunctions=new Set(),seen=[new Set(),new Set()];
  const operators=new Set(["literal","var","eq","ne","not","and","or","if","call"]);
  let hasText=fn.parameters.some(x=>x.type==="text");
  function admit(terms,allowCalls){
    const pending=[...terms],known=seen[allowCalls?1:0];
    while(pending.length){
      const e=pending.pop();
      if(known.has(e))continue;
      known.add(e);
      if(!categorical(e.type)||!operators.has(e.op)||!allowCalls&&e.op==="call")return false;
      hasText||=e.type==="text";
      if(e.op==="literal"&&e.type==="text")literals.add(e.value);
      if(e.op==="call"&&!visitedFunctions.has(e.callee)){
        const callee=functions.get(e.callee);
        if(!callee||!callee.parameters.every(x=>categorical(x.type)))return false;
        visitedFunctions.add(e.callee);
        if(!admit(callee.requires,false))return false;
        pending.push(callee.body);
      }
      pending.push(...(e.args??[]));
    }
    return true;
  }
  if(!admit([...fn.requires,...fn.ensures],false)||!admit([fn.body],true)||!hasText)return;
  const fixed=[...literals].sort(),fresh=[];
  // Decide whether the exact quotient fits the ordinary construction effort
  // before evaluating it. Failure to fit is not a proof or a counterexample.
  const budget=Math.min(65536,Math.floor(4000000/Math.max(1,seen[0].size+seen[1].size)));
  let counts=[1];
  for(const {type} of fn.parameters){
    if(type==="bool")counts=counts.map(n=>2*n);
    else{
      const next=Array(counts.length+1).fill(0);
      for(let k=0;k<counts.length;k++){
        next[k]+=counts[k]*(fixed.length+k);
        next[k+1]+=counts[k];
      }
      counts=next;
    }
    if(counts.reduce((a,b)=>a+b,0)>budget)return;
  }
  const cells=counts.reduce((a,b)=>a+b,0);
  for(let i=0;fresh.length<fn.parameters.filter(x=>x.type==="text").length;i++){
    const value="\u0000gs-equality-class:"+i;
    if(!literals.has(value))fresh.push(value);
  }
  const values=new Map();
  let examined=0,feasible=0,counterexample;
  function visit(index,used){
    if(index===fn.parameters.length){
      examined++;
      if(!everyNativeGraph(fn.requires,values,functions))return false;
      feasible++;
      let result;
      try{result=evaluateNativeFunctionBody(fn,values,functions);}
      catch(error){
        if(!(error instanceof NativePreconditionError))throw error;
        counterexample=witness(fn,values,functions);return true;
      }
      const post=new Map(values);post.set("result",result);
      if(!everyNativeGraph(fn.ensures,post,functions)){
        counterexample=witness(fn,values,functions);return true;
      }
      return false;
    }
    const {name,type}=fn.parameters[index];
    if(type==="bool"){
      for(const value of [false,true]){
        values.set(name,value);if(visit(index+1,used))return true;
      }
    }else{
      for(const value of fixed){
        values.set(name,value);if(visit(index+1,used))return true;
      }
      for(let i=0;i<=used;i++){
        values.set(name,fresh[i]);if(visit(index+1,Math.max(used,i+1)))return true;
      }
    }
    values.delete(name);
    return false;
  }
  visit(0,0);
  const base={postconditions:p.ensures.length,proofMethod:"categorical-equality-quotient",
    proofBackend:"native",obligationHash:p.proofHash,quotientCells:cells,examinedCells:examined};
  if(counterexample)return {...base,status:"failed",counterexample};
  if(examined!==cells)throw new Error("Incomplete categorical equality quotient");
  if(!feasible)return {...base,status:"unreachable",reason:"Preconditions admit no input"};
  if(!p.ensures.length)return {...base,status:"unchecked",callSafety:"proven",reason:"No declared postcondition"};
  return {...base,status:"proven",...(p.hasCalls?{callSafety:"proven"}:{})};
}
// A complete scalar observation can be transported without asking the
// integer algebra to represent an intermediate fractional polynomial.
// Only a checked total call closure permits eliminating the body and
// substituting its result. Exact premises specialize shared decisions.
function scaledContractProjection(fn,functions,maxWork=100000){
  if(!fn.ensures.length||![fn.body,...fn.ensures].some(e=>anyExpression(e,n=>n.op==="iterate")))return;
  if(totalObservationClosure([fn.body,...fn.ensures],functions,maxWork)===undefined)return;
  const posts=fn.ensures.map(e=>substituteResult(e,fn.body)),facts=new Map(),pending=fn.requires.slice(),
    exhausted=Symbol("scaled contract projection"),tick=()=>{if(++work>maxWork)throw exhausted;};
  let work=0,scaled=0;
  try{
    while(pending.length){
      const e=pending.pop();tick();
      if(e.op==="and"){pending.push(...e.args);continue;}
      facts.set(nativeExpressionObjectHash(e),true);
      if(e.op==="not")facts.set(nativeExpressionObjectHash(e.args[0]),false);
    }
    const result=[];
    for(const post of posts){
      const projected=scaledTotalObservation(post,fn.parameters,functions);
      if(projected){scaled++;result.push(specializeTotalObservation(projected,facts,tick));}
      else if(!anyExpression(post,isNativeInvocation))result.push(specializeTotalObservation(post,facts,tick));
      else return;
    }
    return scaled?result:undefined;
  }catch(error){if(error!==exhausted)throw error;}
}
// Both proof production and certificate checking lower the exact same
// canonical obligation, including reachable callee preconditions.
// Compute the counterexample formula on the actual result DAG. At a
// decision, either its evaluation fails or one guarded child fails.
// The postcondition sees only that child's value. In particular, a match
// on a concrete tag need not cross all other symbolic payloads.
const choiceBranchLowering="choice-branches-v1";
const branchesOnChoice=fn=>fn.body.op==="if"&&isNativeChoiceType(fn.resultType);
function lowerChoiceViolation(algebra,fn,env,functions,memo,holds){
  const visited=new Map(),term=e=>lower(algebra,e,env,functions,memo);
  function visit(e){
    if(visited.has(e))return visited.get(e);
    let failure,safe;
    if(e.op==="if"){
      const [test,a,b]=e.args,guard=term(test);
      safe=guard.safe;
      failure=algebra.or(algebra.and(guard.value,visit(a)),algebra.and(algebra.not(guard.value),visit(b)));
    }else{
      const leaf=term(e);safe=leaf.safe;
      failure=algebra.not(holds(leaf.value));
    }
    if(safe!==null)failure=algebra.or(algebra.not(safe),failure);
    visited.set(e,failure);return failure;
  }
  return visit(fn.body);
}
const scaledObservationLowering="scaled-observation-v1";
function lowerContractObligation(algebra,p,functions,{scaledObservations=true,choiceBranches=true}={}){
  const fn={...p.execution,ensures:p.ensures};
  let lowering;
  const env=new Map(fn.parameters.map(({name,type})=>[name,algebra.variable(type,name)])),memo=new Map();
  const all=xs=>xs.length?algebra.and(...xs):algebra.constant("bool",true);
  const projection=!p.hasCalls&&fn.resultType==="ints"&&fn.parameters.every(p=>p.type==="int"||p.type==="bool")?
    scalarProductPredicates([...fn.requires,...fn.ensures.map(e=>substituteResult(e,fn.body))]):undefined;
  const pre=all((projection?.slice(0,fn.requires.length)??fn.requires).map(e=>lower(algebra,e,env,functions,memo).value));
  const consequent=()=>{
    // Keep context-dependent simplifications out of the premise memo.
    const local=new Map();
    if(projection)return all(projection.slice(fn.requires.length).map(e=>lower(algebra,e,env,functions,local).value));
    const scaled=scaledObservations&&p.hasCalls?scaledContractProjection(fn,functions):undefined;
    if(scaled){
      lowering=scaledObservationLowering;
      return all(scaled.map(e=>lower(algebra,e,env,functions,local).value));
    }
    if(choiceBranches&&fn.ensures.length&&branchesOnChoice(fn)){
      lowering=choiceBranchLowering;
      return algebra.not(lowerChoiceViolation(algebra,fn,env,functions,local,value=>{
        const postEnv=new Map(env);postEnv.set("result",value);
        return all(fn.ensures.map(e=>lower(algebra,e,postEnv,functions,local).value));
      }));
    }
    const body=lower(algebra,fn.body,env,functions,local);
    const postEnv=new Map(env);postEnv.set("result",body.value);
    const posts=fn.ensures.map(e=>lower(algebra,e,postEnv,functions,local).value);
    return all([...(body.safe===null?[]:[body.safe]),...posts]);
  };
  const conclusion=algebra.under?algebra.under(pre,consequent):consequent();
  return {fn,pre,violation:algebra.and(pre,algebra.not(conclusion)),lowering};
}
async function tryStructuralFeasibleFallback(algebra,p,functions,base,preFormula,lowering){
  // Sound structural construction fallback with decidable domain feasibility:
  // If all callees (if any) are total with no preconditions (`requires.length === 0`)
  // and every postcondition holds tautologically over all typed inputs after
  // substituting `result := body` (even over text_len / ints_len / nonlinear products),
  // we only need to verify that `requires` is satisfiable (not unreachable).
  const fnDirect={...p.execution,ensures:p.ensures};
  const allCalleesUnconditional=!p.hasCalls||[...functions.values()].every(f=>!f.requires?.length);
  if(!(allCalleesUnconditional&&fnDirect.ensures.length&&fnDirect.requires.length&&
    fnDirect.ensures.every(e=>establishTypedTotal(substituteResult(e,fnDirect.body)))))return undefined;
  let pre=preFormula;
  if(pre===undefined){
    const env=new Map(fnDirect.parameters.map(({name,type})=>[name,algebra.variable(type,name)])),memo=new Map();
    const reqs=fnDirect.requires.map(e=>lower(algebra,e,env,functions,memo).value);
    pre=reqs.length?algebra.and(...reqs):algebra.constant("bool",true);
  }
  const feasible=await algebra.solve(pre);
  if(feasible.status==="unsat")return {...base,status:"unreachable",reason:"Preconditions admit no input",
    ...(feasible.certificate?{certificate:contractEvidence(p,"unreachable",feasible.certificate,undefined,lowering)}:{})};
  if(feasible.status==="sat"){
    if(!fnDirect.requires.every(e=>evaluateNative(e,feasible.values,functions)))
      throw new Error("Solver feasibility witness disagrees with native semantics");
    return {...base,status:"proven",...(p.hasCalls?{callSafety:"proven"}:{}),proofMethod:"structural-construction-feasible-domain"};
  }
  return undefined;
}
async function proveWith(algebra,p,functions){
  try{
    const base={postconditions:p.ensures.length};
    let lowered;
    try{
      lowered=lowerContractObligation(algebra,p,functions);
    }catch(error){
      if(error instanceof NativeTheoryUndecided||error instanceof LinearUndecided){
        const fallback=await tryStructuralFeasibleFallback(algebra,p,functions,base,undefined,undefined);
        if(fallback)return fallback;
      }
      throw error;
    }
    const {fn,pre,violation:formula,lowering}=lowered;
    const violation=await algebra.solve(formula);
    if(violation.status==="sat")return {...base,status:"failed",counterexample:witness(fn,violation.values,functions)};
    if(violation.status==="unknown"){
      const fallback=await tryStructuralFeasibleFallback(algebra,p,functions,base,pre,lowering);
      if(fallback)return fallback;
      return {...base,status:"unknown",reason:violation.reason};
    }
    if(violation.status!=="unsat")throw new Error("Unexpected proof result "+violation.status);
    let domainWitness=Object.fromEntries(fn.parameters.map(x=>[x.name,encodeNativeValue(defaultProofValue(x.type))]));
    if(fn.requires.length){
      const feasible=await algebra.solve(pre);
      if(feasible.status==="unsat")return {...base,status:"unreachable",reason:"Preconditions admit no input",
        ...(feasible.certificate?{certificate:contractEvidence(p,"unreachable",feasible.certificate,undefined,lowering)}:{})};
      if(feasible.status!=="sat")return {...base,status:"unknown",reason:feasible.reason};
      if(!fn.requires.every(e=>evaluateNative(e,feasible.values,functions)))
        throw new Error("Solver feasibility witness disagrees with native semantics");
      domainWitness=argsJSON(feasible.values);
    }
    const evidence=violation.certificate?{certificate:contractEvidence(p,certificateClaim(p),violation.certificate,domainWitness,lowering)}:{};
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
  const obligation=lowerContractObligation(algebra,p,prepared.byExecution,options);
  return {...plan,algebra,...obligation};
}
function certificateClaim(p){return p.ensures.length?"proven":"call-safe";}
function contractEvidence(p,claim,refutation,domainWitness,lowering){
  return {schema:contractCertificateSchema,obligationHash:p.proofHash,claim,
    ...(lowering===undefined?{}:{lowering}),
    ...(domainWitness===undefined?{}:{domainWitness}),refutation};
}

// The portable proof binds to normalized execution and postconditions, not
// source spelling, the generating agent, a local secret, or cached status.
export function createNativeCertificate(input,name,{timeoutMs=2000,maxWork=100000}={}){
  let plan;
  function undecided(reason){
    if(plan?.p.hasCalls){
      const {p,prepared}=plan,fn={...p.execution,ensures:p.ensures},
        decision=scaledContractCounterexample(fn,prepared.byExecution);
      if(decision)return present(prepared.source.get(name),p,
        {status:"failed",counterexample:decision.outcome},prepared.source);
    }
    return {status:"unknown",reason};
  }
  try{
    plan=certificatePlan(input,name);
    const finite=finiteMembershipEvidence(plan.p,maxWork);
    if(finite)return {status:"proven",certificate:finite.certificate};
    const observation=totalObservationEvidence(plan.p,plan.prepared.byExecution,maxWork);
    if(observation)return {status:"proven",certificate:observation.certificate};
    const {prepared,p,algebra,fn,pre,violation,lowering}=certificateInput(plan,{timeoutMs,maxWork,certificates:true});
    let domainWitness;
    if(fn.requires.length){
      const domain=algebra.solve(pre);
      if(domain.status==="unsat")return {status:"unreachable",certificate:contractEvidence(p,"unreachable",domain.certificate,undefined,lowering)};
      if(domain.status!=="sat")return {status:"unknown",reason:domain.reason};
      if(!fn.requires.every(e=>evaluateNative(e,domain.values,prepared.byExecution)))
        throw new Error("Certificate domain witness disagrees with source");
      domainWitness=argsJSON(domain.values);
    }else domainWitness=Object.fromEntries(fn.parameters.map(x=>[x.name,encodeNativeValue(defaultProofValue(x.type))]));
    const result=algebra.solve(violation);
    if(result.status==="sat")return {status:"failed",...present(prepared.source.get(name),p,
      {status:"failed",counterexample:witness(fn,result.values,prepared.byExecution)},prepared.source)};
    if(result.status!=="unsat")return undecided(result.reason);
    const claim=certificateClaim(p);
    return {status:claim,certificate:contractEvidence(p,claim,result.certificate,domainWitness,lowering)};
  }catch(error){
    if(error instanceof LinearUndecided||error instanceof NativeTheoryUndecided)return undecided(error.message);
    throw error;
  }
}
// Existing source, goal, witness and obligation binding remains shared.
// An explicit backend choice is not a trusted caller-supplied verdict.
function certificateRefutationChecker(kernel){
  if(kernel==="host")return checkLinearRefutation;
  if(kernel==="gs-wasm")return checkNativeFormulaRefutation;
  throw new Error("Unknown certificate refutation kernel "+kernel);
}
export function verifyNativeCertificate(input,name,certificate,{timeoutMs=2000,maxWork=200000,maxBits=65536,refutationKernel="host"}={}){
  try{
    const checkLinearRefutation=certificateRefutationChecker(refutationKernel);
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
    // Existing linear certificates retain the original lowering.
    // A new certificate authenticates the exact projection it uses.
    if(certificate.lowering!==undefined&&certificate.lowering!==scaledObservationLowering&&certificate.lowering!==choiceBranchLowering)
      throw new Error("Unknown contract certificate lowering");
    const {fn,pre,violation,algebra,lowering}=certificateInput(plan,{timeoutMs,maxWork,
      scaledObservations:certificate.lowering===scaledObservationLowering,choiceBranches:certificate.lowering===choiceBranchLowering});
    if(lowering!==certificate.lowering)throw new Error("Contract certificate lowering mismatch");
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
// The original task and obligation IDs remain the journal/certificate
// identities. Only positive goal evidence uses this derived family.
// Baseline observations and baseline-domain feasibility are independent
// obligations, even if normalization removes a before.result occurrence.
const semanticGoalPredicates=new WeakMap(),semanticAdmissionKeys=new WeakMap();
function semanticAdmissionKey(execution){
  let key=semanticAdmissionKeys.get(execution);
  if(key===undefined){key=semanticInterfaceView(execution.requires).key;semanticAdmissionKeys.set(execution,key);}
  return key;
}
function contractGoalTerms(roots,toContract=true){
  const from=toContract?"$after":"result",to=toContract?"result":"$after";
  return mapNativeExpressionGraph(roots,(node,args)=>node.op==="var"&&node.name===from?
    {...node,name:to}:args===undefined?node:{...node,args});
}
function semanticGoalView(a,b,left,right,goal){
  let predicates=semanticGoalPredicates.get(goal);
  if(!predicates){
    predicates={guard:semanticInterfaceView([goal.when]).key};
    semanticGoalPredicates.set(goal,predicates);
  }
  const needsOld=goal.domain==="baseline"||goal.usesBefore;
  const contract=b.byName.get(goal.function);
  // A goal on exactly the admitted input domain is the same positive
  // observation as a declared contract. Use the actual receiving
  // declaration, not its forwarding representative: a wrapper's own
  // admission may be wider than that of its partial callee.
  if(!needsOld&&contract&&!contract.execution.requires.some(e=>anyExpression(e,isNativeInvocation))&&
    ![goal.when,...goal.ensures].some(e=>anyExpression(e,isNativeInvocation))&&
    semanticAdmissionKey(contract.execution)===predicates.guard){
    return {family:semanticExecutionIdentity(contract.executionHash,b.byExecution),
      post:predicates.contractPost??=semanticPropertyView(contractGoalTerms(goal.ensures)),
      contract};
  }
  return {family:hashObject(["gs-code/semantic-goal-family-v1",goal.domain,goal.usesBefore,
    needsOld?semanticExecutionIdentity(left,a.byExecution):null,
    semanticExecutionIdentity(right,b.byExecution),predicates.guard]),post:predicates.post??=semanticPropertyView(goal.ensures)};
}
// Independently quantified base-result substitution. The source body
// is replaced by one fresh positional value, never treated as an
// arbitrary value by an ordinary concrete proof. Only a positive
// universal result can be instantiated; a negative abstract model
// need not be reachable in the actual old program.
function universalGoalPlan(old,current,goal,templates,pairs,posts){
  if(old===current||(!goal.usesBefore&&goal.domain==="baseline")||
    [goal.when,...goal.ensures].some(e=>anyExpression(e,isNativeInvocation)))return;
  const admission=goal.domain==="baseline"?
    goal.when.op==="literal"&&goal.when.value===true?semanticAdmissionKey(old):
      semanticInterfaceView([...old.requires,goal.when]).key:
    semanticGoalPredicates.get(goal)?.guard??semanticInterfaceView([goal.when]).key;
  if(semanticAdmissionKey(current)!==admission||
    goal.usesBefore&&semanticAdmissionKey(old)!==admission)return;
  let byOld=pairs.get(current);
  if(!byOld){byOld=new WeakMap();pairs.set(current,byOld);}
  if(!byOld.has(old)){
    let template;
    if(![...old.requires,old.body,...current.requires,current.body].some(e=>anyExpression(e,isNativeInvocation))){
      const original=nativeExpressionObjectHash(old.body),name="$"+old.parameters.length,
        base={op:"var",type:old.resultType,name};
      let captured=false;
      const [body]=mapNativeExpressionGraph([current.body],(node,args)=>{
        if(nativeExpressionObjectHash(node)===original){captured=true;return base;}
        return args===undefined?node:{...node,args};
      });
      if(captured&&body!==base){
        const execution={schema:"gs-code/native-execution-graph-v1",
          parameters:[...old.parameters,{name,type:old.resultType}],resultType:current.resultType,
          requires:current.requires,body:shareNativeExpressionRoots([body])[0]};
        const p=executableProofPlan(execution,[],false,true);
        template=templates.get(p.executionHash);
        if(!template){
          const functions=new Map([[p.executionHash,execution]]);
          template={p,base,functions,family:semanticExecutionIdentity(p.executionHash,functions)};
          templates.set(p.executionHash,template);
        }
      }
    }
    byOld.set(old,template??null);
  }
  const template=byOld.get(old);if(!template)return;
  const {base,functions,family}=template;
  const ensures=shareNativeExpressionRoots(mapNativeExpressionGraph(goal.ensures,(node,args)=>{
    if(node.op==="var"){
      if(node.name==="$before")return base;
      if(node.name==="$after")return {...node,name:"result"};
    }
    return args===undefined?node:{...node,args};
  }));
  const key=hashObject(ensures.map(nativeExpressionObjectHash));
  let post=posts.get(key);
  if(!post){post=semanticPropertyView(ensures);posts.set(key,post);}
  return {template,functions,view:{family,post},ensures};
}
function relationEvidence(kind,key,claim,refutation,domainWitness,lowering){
  return {schema:relationCertificateSchema,kind,obligationHash:key,claim,
    ...(lowering===undefined?{}:{lowering}),
    ...(refutation?{refutation}:{}),...(domainWitness===undefined?{}:{domainWitness})};
}
function choiceRelation(algebra,fn,env,functions,memo,domain,holds,premises=[]){
  const required=[...premises,...fn.requires.map(e=>lower(algebra,e,env,functions,memo).value)];
  const failure=lowerChoiceViolation(algebra,fn,env,functions,memo,holds);
  return {domain,lowering:choiceBranchLowering,violation:algebra.and(domain,
    required.length?algebra.or(algebra.not(algebra.and(...required)),failure):failure)};
}
function lowerBehaviorObligation(algebra,old,next,functions,choiceBranches=true){
  const env=new Map(old.parameters.map(({name,type})=>[name,algebra.variable(type,name)])),memo=new Map();
  const projection=productObligationTerms(old,next);
  if(projection){
    const all=terms=>terms.length?algebra.and(...terms.map(e=>lower(algebra,e,env,functions,memo).value)):algebra.constant("bool",true);
    const domain=all(projection.old),holds=all([...projection.current,...projection.posts]);
    return {domain,violation:algebra.and(domain,algebra.not(holds))};
  }
  const a=lowerExecution(algebra,old,env,functions,memo);
  if(choiceBranches&&branchesOnChoice(next))
    return choiceRelation(algebra,next,env,functions,memo,a.domain,value=>algebra.binary("eq",a.value,value));
  const b=lowerExecution(algebra,next,env,functions,memo);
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
    ...(feasible.certificate?{certificate:relationEvidence(kind,key,"unreachable",feasible.certificate,undefined,obligation.lowering)}:{})};
  if(feasible.status!=="sat")return {status:"unknown",reason:feasible.reason};
  if(!admissible(feasible.values))throw new Error("Relational feasibility witness disagrees with native semantics");
  const claim=kind==="goal"?"proven":"preserved";
  return {status:claim,...(result.certificate?{
    certificate:relationEvidence(kind,key,claim,result.certificate,argsJSON(feasible.values),obligation.lowering)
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
    const resultProjection=typeof input==="string"||input!==null&&typeof input==="object"&&Object.hasOwn(input,"result");
    const raw=resultProjection?parseNativeGoal(input,byName):input;
    if(resultProjection&&raw.forward){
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
function lowerGoalObligation(algebra,old,current,functions,goal,choiceBranches=true){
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
  const domain=goal.domain==="baseline"?all([guard,a.domain]):guard;
  const observe=value=>{
    const postEnv=new Map(env);
    if(a)postEnv.set("$before",a.value);
    postEnv.set("$after",value);
    return lowerGoalPredicates(algebra,goal.ensures,postEnv,functions,goal,memo);
  };
  if(choiceBranches&&branchesOnChoice(current))
    return choiceRelation(algebra,current,env,functions,memo,domain,value=>all(observe(value)),goal.usesBefore?[a.domain]:[]);
  const b=lowerExecution(algebra,current,env,functions,memo);
  const posts=observe(b.value);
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
function sharedSemanticExecution(a,b,left,right){
  const key=semanticExecutionIdentity(left,a.byExecution);
  return key===semanticExecutionIdentity(right,b.byExecution)?key:undefined;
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
  const equivalent=computationIdentity&&!goal&&left!==right;
  const computationHash=equivalent?sharedComputation(before,after,name):undefined;
  return {kind:selector.kind,goal,key,computationHash,
    semanticExecutionHash:equivalent?sharedSemanticExecution(a,b,left,right):undefined,
    identical:!goal&&left===right,left,right,old:a.byExecution.get(left),current:b.byExecution.get(right)};
}
function identityEvidence(spec){
  const evidence=relationEvidence("behavior",spec.key,"preserved");
  return spec.computationHash?{...evidence,method:"computation-identity",computationHash:spec.computationHash}:
    spec.semanticExecutionHash?{...evidence,method:"semantic-execution-identity",semanticExecutionHash:spec.semanticExecutionHash}:
    {...evidence,method:"execution-identity"};
}
// The certificate is an untrusted mathematical object. Reconstruct its
// exact obligation from both programs and the independent goal definition.
export function verifyNativeRelationCertificate(before,after,selector,certificate,{timeoutMs=2000,maxWork=200000,maxBits=65536,refutationKernel="host"}={}){
  try{
    const checkLinearRefutation=certificateRefutationChecker(refutationKernel);
    before=typeof before==="string"?compileNative(before):validateNativeProgram(before);
    after=typeof after==="string"?compileNative(after):validateNativeProgram(after);
    const a=buildPlans(before,new Map()),b=buildPlans(after,new Map());
    const spec=relationSpec(before,after,a,b,selector,["computation-identity","semantic-execution-identity"].includes(certificate?.method),certificate?.obligationHash);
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
    if(certificate.method==="semantic-execution-identity"){
      if(!spec.semanticExecutionHash||certificate.semanticExecutionHash!==spec.semanticExecutionHash||
        certificate.claim!=="preserved"||certificate.refutation!==undefined||certificate.domainWitness!==undefined)
        throw new Error("Invalid semantic execution identity evidence");
      return {status:"verified",claim:"preserved",obligationHash:key,method:"semantic-execution-identity",
        semanticExecutionHash:spec.semanticExecutionHash,branches:0,steps:0,work:0};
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
    const split=certificate.lowering===choiceBranchLowering;
    const {domain,violation,lowering}=goal?lowerGoalObligation(algebra,old,current,functions,goal,split):
      lowerBehaviorObligation(algebra,old,current,functions,split);
    if(certificate.lowering!==lowering)throw new Error("Relation certificate lowering mismatch");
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
// Reuse the existing typed goal construction for complete result equality.
// This is not evidence from candidate ensures: the goal is synthesized here,
// and constructConditionalGoal independently checks totality, both admission
// predicates and invocation absence before any collection rewrite can erase work.
function constructCollectionBehavior(old,current){
  if(!usesCollection(old.body)&&!usesCollection(current.body))return;
  const proof=constructConditionalGoal(old,current,{
    domain:"baseline",usesBefore:true,when:{op:"literal",type:"bool",value:true},
    ensures:[{op:"eq",type:"bool",args:[
      {op:"var",name:"$before",type:old.resultType},
      {op:"var",name:"$after",type:current.resultType}]}]
  });
  if(proof?.status==="proven")return {status:"preserved",method:proof.method};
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

// The reader is a private verifier capability. Caller-supplied objects,
// serialized proof claims and replacement methods cannot certify a law.
const nativeFactReaders=new WeakMap();
export function reuseEstablishedNativeContracts(verifier,program){
  return nativeFactReaders.get(verifier)?.(program)??Promise.resolve(false);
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
      if(known){
        behaviorCache.delete(key);
        if(!result.semanticGoalFacts){behaviorCache.set(key,known);continue;}
        // A growing fact family occupies one bounded resident entry.
        behaviorCacheBytes-=known.bytes;
      }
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
    const writes=new Map(),factWrites=new Map();
    let hits=0,misses=0,invalid=0,written=0,factHits=0,factInvalid=0,factWritten=0;
    return {
      lookupFacts(family,facts){
        for(const [backend,disk] of disks){
          try{
            const entry=disk.readProperties(family);
            if(entry.status==="hit"){
              factHits++;
              for(const key of entry.result.facts)
                if(!facts.has(key)||backend==="native")facts.set(key,backend);
            }else if(entry.status==="invalid")factInvalid++;
          }catch(error){disableDisk(backend,error);}
        }
      },
      rememberFacts(backend,family,keys){
        if(!disks.has(backend)||!keys.length)return;
        if(!factWrites.has(backend))factWrites.set(backend,new Map());
        const families=factWrites.get(backend);
        if(!families.has(family))families.set(family,new Set());
        for(const key of keys)families.get(family).add(key);
      },
      lookup(backend,key,witness,fresh=false){
        const disk=diskFor(backend);
        if(!disk)return;
        try{
          const entry=disk.readRelation(kind,key,{fresh});
          if(entry.status==="hit"){
            try{if(entry.result.arguments)witness(entry.result.arguments);}
            catch{invalid++;return;}
            hits++;return kind==="goal"?{...entry.result,proofBackend:backend}:entry.result;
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
        if(writes.size||factWrites.size)await publish(()=>{
          for(const [backend,entries] of writes){
            const disk=disks.get(backend);
            if(disk)try{written+=disk.writeRelations(kind,entries);}catch(error){disableDisk(backend,error);}
          }
          for(const [backend,entries] of factWrites){
            const disk=disks.get(backend);
            if(disk)try{factWritten+=disk.writeProperties(entries);}catch(error){disableDisk(backend,error);}
          }
        });
        writes.clear();factWrites.clear();
      },
      async finish(){
        await this.flush();
        return proofCacheDir===undefined?{}:{persistent:{enabled:disks.size>0,hits,misses,invalid,writes:written,
          ...(diskErrors.size?{error:[...diskErrors].map(([name,message])=>name+": "+message).join("; ")}:{})},
          ...(kind==="goal"?{semanticPersistent:{hits:factHits,invalid:factInvalid,writes:factWritten}}:{})};
      }
    };
  }
  async function solveRelation(parameters,run,lookupExternal,certificates=false,identity,publishExternal,executionFallback){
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
    if(solver!=="z3"&&result.status==="unknown"&&executionFallback){
      const execution=executionFallback();
      if(execution)result=execution;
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
  async function relativeGoalEvidence(old,current,goal,key,functions){
    const plan=relativeResultPlan(old,current,goal);
    if(!plan)return {checked:0};
    const algebra=nativeAlgebra(plan.parameters,{certificates:true});
    try{
      const proof=await algebra.solve(relativeResultViolation(algebra,plan,goal));
      if(proof.status==="unsat"&&proof.certificate){
        const domainWitness=Object.fromEntries(old.parameters.map(p=>[p.name,p.type==="int"?"0":false]));
        if(goalAdmissible(old,goal,nativeArguments(old,domainWitness),functions)){
          const method="relative-result-abstraction";
          return {checked:1,result:{status:"proven",method,certificate:{
            ...relationEvidence("goal",key,"proven",proof.certificate,domainWitness),method}}};
        }
      }
    }catch(error){if(!(error instanceof LinearUndecided)&&!(error instanceof NativeTheoryUndecided))throw error;}
    finally{algebra.close?.();}
    return {checked:1};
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
    let checked=0,reused=0,nativeChecked=0,externalChecked=0,constructionChecked=0,semanticReused=0,semanticResidual=0,semanticClausesReused=0;
    const families=new Map(),deferred=[],universalAttempts=new Set(),
      universalTemplates=new Map(),universalPairs=new WeakMap(),universalPosts=new Map();
    let universalChecked=0,universalReused=0,universalFallback=0;
    function factsFor(view,load=true){
      let entry=families.get(view.family);
      if(!entry){
        const retained=behaviorCache.get(view.family)?.result;
        entry={facts:new Map(retained?.semanticGoalFacts?retained.facts:[]),loaded:false};
        families.set(view.family,entry);
      }
      if(view.contract){
        const p=view.contract,result=cache.get(p.proofHash),plan=semanticPropertyPlan(p);
        // Exact contract hits are deliberately lazy about derived
        // identities. Project their actual established observations
        // here only if a receiving goal requests them.
        const include=(observation,backend)=>{
          if(!observation)return;
          for(const key of [observation.whole,...observation.clauses])
            if(!entry.facts.has(key)||backend==="native")entry.facts.set(key,backend);
        };
        if(plan&&result?.status==="proven"){
          include(plan.whole,result.proofBackend??primary);
          for(const property of plan.properties.values())include(property,result.proofBackend??primary);
        }else if(plan)for(const property of result?.properties??[])
          if(property.status==="proven")include(plan.properties.get(property.key),property.proofBackend??primary);
      }
      if(load&&!entry.loaded){
        entry.loaded=true;persistent.lookupFacts(view.family,entry.facts);
      }
      return entry.facts;
    }
    function retainGoal(view,backend,persist){
      const facts=factsFor(view,false),keys=[...new Set([view.post.whole,...view.post.clauses])];
      for(const key of keys)if(!facts.has(key)||backend==="native")facts.set(key,backend);
      if(persist)persistent.rememberFacts(backend,view.family,keys);
    }
    function flushDeferred(){
      for(const {goal,left,right,backend} of deferred)
        retainGoal(semanticGoalView(a,b,left,right,goal),backend,false);
      deferred.length=0;
    }
    // Reuse the existing contract solver and authenticated fact family
    // for universally quantified templates. No learned recipe or search
    // metadata is allowed to assert a theorem to this verifier.
    async function universalEvidence(old,current,goal){
      if(solver==="z3")return;
      const plan=universalGoalPlan(old,current,goal,universalTemplates,universalPairs,universalPosts);
      if(!plan)return;
      const {template,functions,view,ensures}=plan,
        facts=factsFor(view),backend=semanticFactBackend(facts,view.post);
      if(backend){
        universalReused++;
        return {result:{status:"proven",method:"universal-parameter-substitution",proofBackend:backend,semanticProofReuse:true},reused:true};
      }
      const key=view.family+":"+view.post.whole;
      if(universalAttempts.has(key))return;
      universalAttempts.add(key);universalChecked++;
      const p=executableProofPlan(template.p.execution,ensures,false,true);
      let proof=constructFiniteMembershipProof(p)??constructPureProof(p)??
        constructTotalObservationProof(p,functions)??constructClosedValueProof(p,functions)??constructCategoricalProof(p,functions);
      if(proof)constructionChecked++;
      else{
        nativeChecked++;
        try{proof=await proveWith(nativeAlgebra(p.execution.parameters),p,functions);}
        catch(error){if(!(error instanceof LinearUndecided)&&!(error instanceof NativeTheoryUndecided))throw error;}
      }
      if(!proof||proof.status==="unknown")proof=executionContract(p,functions)??proof;
      if(proof?.status!=="proven"){universalFallback++;return;}
      retainGoal(view,"native",true);
      return {result:{status:"proven",method:"universal-parameter-substitution",proofBackend:"native",semanticProofReuse:true}};
    }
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
      if(result){
        reused++;
        if(result.status==="proven")deferred.push({goal,left,right,backend:result.proofBackend??primary});
      }else{
        flushDeferred();
        const view=semanticGoalView(a,b,left,right,goal),facts=factsFor(view);
        const backend=semanticFactBackend(facts,view.post);
        if(backend){
          result={status:"proven",method:"semantic-goal-reuse",proofBackend:backend,semanticProofReuse:true};
          reused++;semanticReused++;semanticClausesReused+=view.post.clauses.length;
        }else{
          checked++;
          const oldExecution=a.byExecution.get(left),newExecution=b.byExecution.get(right);
          const construct=(proofGoal,proofKey)=>(solver!=="z3"?constructFiniteGoal(oldExecution,newExecution,proofGoal,proofKey):undefined)??
            constructConditionalGoal(oldExecution,newExecution,proofGoal)??constructTextGoal(oldExecution,newExecution,proofGoal,executions());
          // Keep the cheapest concrete constructive route, including
          // its existing portable certificates. Only on a miss seek an
          // independently quantified substitution law.
          const direct=construct(goal,key);
          if(direct){
            constructionChecked++;result={...direct,proofBackend:"native"};
            persistent.remember("native",key,result);
            if(result.status==="proven")retainGoal(view,"native",true);
          }else{
            const universal=await universalEvidence(oldExecution,newExecution,goal);
            if(universal){
              result=universal.result;
              if(universal.reused){checked--;reused++;semanticReused++;}
              retainGoal(view,result.proofBackend,true);
            }
          }
          async function attempt(proofGoal,proofKey,exact){
            let result=exact?undefined:construct(proofGoal,proofKey);
            if(result){constructionChecked++;return {result,backend:"native"};}
            const solved=await solveRelation(oldExecution.parameters,algebra=>
              checkGoalWith(algebra,oldExecution,newExecution,executions(),proofGoal,proofKey),
              exact?fresh=>persistent.lookup("z3",proofKey,witness,fresh):undefined,exact,
              exact?["goal",proofKey]:undefined,exact?value=>persistent.publishExternal(proofKey,value):undefined,
              ()=>executionGoal(oldExecution,newExecution,proofGoal,executions()));
            result=solved.result;nativeChecked+=solved.nativeChecked;externalChecked+=solved.externalChecked;
            if(result.status==="unknown"&&solver!=="z3"){
              const proof=await relativeGoalEvidence(oldExecution,newExecution,proofGoal,proofKey,executions());
              nativeChecked+=proof.checked;
              if(proof.result)return {result:proof.result,backend:"native"};
            }
            return {...solved,result};
          }
          // Only actual established conjuncts may reduce the obligation.
          // Keep the original domain and definedness demand, including
          // any syntactically mentioned before.result.
          const residual=view.post.terms.length>1?view.post.terms.filter(term=>!facts.has(semanticInterfaceView([term]).key)):undefined;
          let solved;
          if(!result&&residual?.length&&residual.length<view.post.terms.length){
            const remaining=view.contract?contractGoalTerms(residual,false):residual;
            const reduced={...goal,ensures:remaining,graph:encodeNativeExpressionGraph([goal.when,...remaining])};
            solved=await attempt(reduced,goalKey(left,right,reduced),false);
            if(solved.result.status==="unreachable")throw new Error("Goal facts contradict residual domain");
            if(solved.result.status!=="unknown"){
              semanticResidual++;semanticClausesReused+=view.post.terms.length-residual.length;
              if(solved.result.status==="proven"){
                const residualView=semanticPropertyView(residual);
                // The exact projected conjunction entails each original
                // residual term, even if a smaller normalization budget
                // or another Boolean reduction changes its own view.
                const establishedKeys=[...new Set([...residualView.clauses,
                  ...residual.map(term=>semanticInterfaceView([term]).key)])];
                retainGoal({...view,post:{...residualView,clauses:establishedKeys}},solved.backend,true);
                const combined=semanticFactBackend(facts,view.post);
                if(!combined)throw new Error("Incomplete semantic goal composition");
                result={status:"proven",method:"semantic-goal-composition",proofBackend:combined,semanticProofReuse:true};
                retainGoal(view,combined,true);
              }else{
                result={...solved.result,proofBackend:solved.backend};
                delete result.certificate;
                persistent.remember(solved.backend,key,result);
              }
            }
          }
          if(!result){
            solved=await attempt(goal,key,true);
            result={...solved.result,proofBackend:solved.backend};
            if(solved.persistentHit&&!solved.nativeChecked){checked--;reused++;}
            if(!solved.persistentHit&&!solved.published)persistent.remember(solved.backend,key,result);
            if(result.status==="proven")retainGoal(view,solved.backend,true);
          }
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
    // Families and raw source evidence share the same resident budget.
    // A fully reused goal does not publish a duplicate durable raw row.
    // Exact goal cache hits may be the only available evidence when a
    // contract is checked immediately afterwards in the same transaction.
    for(const {goal,left,right,backend} of deferred){
      const view=semanticGoalView(a,b,left,right,goal);
      if(view.contract)retainGoal(view,backend,false);
    }
    for(const [family,{facts}] of families)if(facts.size)nextCache.set(family,{
      status:"proven",semanticGoalFacts:true,facts:[...facts].slice(0,512)});
    retainRelations(nextCache);
    return {schema:"gs-code/native-task-goals-v1",baseline:before.semanticHash,candidate:after.semanticHash,
      goalsHash:task.goalsHash,definitionReused,
      status:results.some(g=>g.status==="failed")?"failed":results.every(g=>g.status==="proven")?"proven":"not-established",
      checked,reused,nativeChecked,externalChecked,constructionChecked,semanticReused,semanticResidual,semanticClausesReused,
      universalChecked,universalReused,universalFallback,...await persistent.finish(),goals:results,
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
    let identical=0,checked=0,reused=0,nativeChecked=0,externalChecked=0,forwardingCanonicalized=0,forwardingEquivalent=0,computationEquivalent=0,semanticEquivalent=0,constructionChecked=0;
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
      const semanticExecutionHash=computationIdentity&&sharedSemanticExecution(a,b,left,right);
      if(semanticExecutionHash){
        semanticEquivalent++;
        results.push({name:old.name,...intent,status:"preserved",method:"semantic-execution-identity",
          comparisonHash:key,semanticExecutionHash,certificateAvailable:true});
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
        result=!p.hasCalls&&!q.hasCalls?
          constructCollectionBehavior(oldExecution,newExecution)??constructTextBehavior(oldExecution,newExecution):undefined;
        // Reuse the exact categorical contract quotient for relational
        // behavior: on each previously admitted input, the candidate must
        // admit it too and produce the identical value. This is a proof
        // across all equality classes, not a finite sample of strings.
        if(!result&&!p.hasCalls&&!q.hasCalls){
          const relation=constructCategoricalProof({
            execution:oldExecution,
            ensures:[...newExecution.requires,{op:"eq",type:"bool",args:[
              {op:"var",name:"result",type:oldExecution.resultType},newExecution.body]}],
            hasCalls:false,proofHash:key
          },executions());
          if(relation){
            const evidence={method:"categorical-equality-quotient",
              quotientCells:relation.quotientCells,examinedCells:relation.examinedCells};
            if(relation.status==="proven")result={status:"preserved",...evidence};
            else if(relation.status==="failed")result={status:"changed",arguments:relation.counterexample.arguments,...evidence};
            else if(relation.status==="unreachable")result={status:"unreachable",reason:relation.reason,...evidence};
          }
        }
        if(result){constructionChecked++;persistent.remember("native",key,result);}
        else{
          const solved=await solveRelation(oldExecution.parameters,algebra=>
            compareExecutionWith(algebra,oldExecution,newExecution,executions(),key),
            fresh=>persistent.lookup("z3",key,witness,fresh),true,["behavior",key],
            result=>persistent.publishExternal(key,result),()=>executionBehavior(oldExecution,newExecution,executions()));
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
      identical,checked,reused,nativeChecked,externalChecked,constructionChecked,forwardingCanonicalized,forwardingEquivalent,computationEquivalent,semanticEquivalent,...await persistent.finish(),changed:changed.length,
      preserved:results.filter(f=>f.status==="preserved").length,unresolved:unresolved.length,added:results.filter(f=>f.status==="added").length,
      ...(unexpected!==undefined?{unexpectedChanges:unexpected}:{}),functions:results,
      scope:"Return values and definedness on previously defined inputs of existing pure functions. Typed computation identities include collection steps. General symbolic comparison covers the supported scalar fragment."};
  }
  async function check(program){
    const prepared=prepare(program);
    const next=new Map(),byFunction=new Map(),writes=new Map(),established=new Map(),composedNext=new Map();
    let checked=0,reused=0,nativeChecked=0,externalChecked=0,nativeUndecided=0,persistentHits=0,persistentMisses=0,persistentInvalid=0,persistentWrites=0;
    let compositionChecked=0,compositionReused=0,compositionFallback=0,constructionChecked=0;
    // Property evidence is keyed by exact executable semantics, not by
    // an aggregate postcondition list. The existing cache owns its lifetime.
    const propertyKnown=new Map(),propertyLoaded=new Set(),propertyWrites=new Map(),deferredPropertyFacts=[];
    let previousPropertyPlans,propertyChecked=0,propertyReused=0,propertyWitnessed=0,semanticReused=0,
      propertyCompositionChecked=0,propertyCompositionReused=0,
      propertyPersistentHits=0,propertyPersistentWrites=0,propertyPersistentInvalid=0;
    function addPropertyFact(facts,key,backend){
      if(!facts.has(key)||backend==="native")facts.set(key,backend);
    }
    function semanticFamily(p,executions=prepared.byExecution){
      return semanticExecutionIdentity(p.executionHash,executions);
    }
    function factKeys(p,properties,complete=false){
      const plan=semanticPropertyPlan(p),keys=new Set();
      if(!plan)return keys;
      function include(view){
        if(!view)return;
        keys.add(view.whole);for(const key of view.clauses)keys.add(key);
      }
      if(complete)include(plan.whole);
      for(const property of properties)include(plan.properties.get(property.key));
      return keys;
    }
    function familyFacts(family){
      if(!propertyKnown.has(family)){
        const retained=behaviorCache.get(family)?.result;
        propertyKnown.set(family,new Map(retained?.semanticGoalFacts?retained.facts:[]));
      }
      return propertyKnown.get(family);
    }
    function propertyFactsFor(p){
      const plan=semanticPropertyPlan(p);
      if(!plan)return new Map();
      // Exact cache hits need no semantic normalization unless another
      // obligation actually requests facts in this pass.
      for(const [old,properties,backend,complete] of deferredPropertyFacts)
        recordPropertyFacts(old,properties,backend,false,complete);
      deferredPropertyFacts.length=0;
      const family=semanticFamily(p),facts=familyFacts(family);
      if(!propertyLoaded.has(family)){
        propertyLoaded.add(family);
        if(!previousPropertyPlans){
          previousPropertyPlans=new Map();
          const oldExecutions=new Map([...plans.values()].map(old=>[old.executionHash,old.execution]));
          for(const old of plans.values()){
            const result=cache.get(old.proofHash);
            if(!result||!(result.status==="proven"||result.properties?.some(x=>x.status==="proven")))continue;
            const identity=semanticFamily(old,oldExecutions);
            if(!previousPropertyPlans.has(identity))previousPropertyPlans.set(identity,[]);
            previousPropertyPlans.get(identity).push(old);
          }
        }
        for(const old of previousPropertyPlans.get(family)??[]){
          const result=cache.get(old.proofHash);
          if(result?.status==="proven"){
            for(const key of factKeys(old,propertyObservations(old)??[],true))
              addPropertyFact(facts,key,result.proofBackend??primary);
          }else for(const property of result?.properties??[]){
            if(property.status==="proven")for(const key of factKeys(old,[property]))
              addPropertyFact(facts,key,property.proofBackend??primary);
          }
        }
        for(const [backend,disk] of disks){
          try{
            const entry=disk.readProperties(family);
            if(entry.status==="hit"){
              propertyPersistentHits++;
              for(const key of entry.result.facts)addPropertyFact(facts,key,backend);
            }else if(entry.status==="invalid")propertyPersistentInvalid++;
          }catch(error){disableDisk(backend,error);}
        }
      }
      const known=new Map(),whole=semanticFactBackend(facts,plan.whole);
      for(const property of plan.observations){
        const backend=semanticFactBackend(facts,plan.properties.get(property.key))??whole;
        if(backend)known.set(property.key,backend);
      }
      return known;
    }
    function retainPropertyFacts(p,properties,backend,persist=true,complete=false){
      if(!properties.length)return;
      if(!persist&&!semanticPropertyPlans.has(p)){
        deferredPropertyFacts.push([p,properties,backend,complete]);return;
      }
      recordPropertyFacts(p,properties,backend,persist,complete);
    }
    function recordPropertyFacts(p,properties,backend,persist,complete){
      const keys=factKeys(p,properties,complete);
      if(!keys.size)return;
      const family=semanticFamily(p),facts=familyFacts(family);
      for(const key of keys)addPropertyFact(facts,key,backend);
      if(!persist||!disks.has(backend))return;
      if(!propertyWrites.has(backend))propertyWrites.set(backend,new Map());
      const rows=propertyWrites.get(backend);
      if(!rows.has(family))rows.set(family,new Set());
      for(const key of keys)rows.get(family).add(key);
    }
    // Whole contracts and projected property groups use one native proof
    // pipeline. Only the requested observation list and accounting differ.
    async function nativeContractAttempt(p,fn,{certificates=false}={}){
      let result=constructFiniteMembershipProof(p)??constructPureProof(p)??
        constructTotalObservationProof(p,prepared.byExecution)??
        constructCollectionProof(p,fn,prepared,established)??
        constructFoldInductionProof(p,prepared.byExecution)??
        constructExtensionalEqualityProof(p,prepared.byExecution)??
        constructClosedValueProof(p,prepared.byExecution)??constructCategoricalProof(p,prepared.byExecution);
      const constructed=!!result;
      const calleesUnconditional=root=>{
        const seen=new Set(),visited=new Set(),stack=[root];
        while(stack.length){
          const node=stack.pop();if(!node||visited.has(node))continue;visited.add(node);
          if(node.op==="call"){
            const callee=prepared.byExecution.get(node.callee);
            if(!callee)return false;
            if(callee.requires?.length)return false;
            if(!seen.has(node.callee)){seen.add(node.callee);stack.push(callee.body);}
          }
          if(node.args)for(const a of node.args)stack.push(a);
        }
        return true;
      };
      if(!result&&!p.ensures.length&&(!p.hasCalls||calleesUnconditional(p.execution.body))){
        if(!p.execution.requires.length)result={postconditions:0,status:"unchecked",proofBackend:"native"};
        else{
          try{
            const alg=nativeAlgebra(p.execution.parameters,{certificates});
            const env=new Map(p.execution.parameters.map(x=>[x.name,alg.variable(x.type,x.name)]));
            const reqs=p.execution.requires.map(r=>lower(alg,r,env,prepared.byExecution,new Map()).value);
            const sat=await alg.solve(reqs.length===1?reqs[0]:alg.and(...reqs));
            if(sat.status==="sat")result={postconditions:0,status:"unchecked",proofBackend:"native"};
          }catch(error){if(!(error instanceof LinearUndecided)&&!(error instanceof NativeTheoryUndecided))throw error;}
        }
      }
      if(!result){
        try{result=await proveWith(nativeAlgebra(p.execution.parameters,{certificates}),p,prepared.byExecution);}
        catch(error){
          if(error instanceof NativeTheoryUndecided)result={postconditions:p.ensures.length,...theoryUnknown(error)};
          else if(error instanceof LinearUndecided)result={postconditions:p.ensures.length,status:"unknown",reason:error.message};
          else throw error;
        }
      }
      if(result.status==="unknown")result=executionContract(p,prepared.byExecution)??result;
      return {result,constructed};
    }
    async function provePropertyGroup(p,properties,fn){
      const q=propertyObligation(p,properties);
      // A projected observation can itself be proved using just the
      // established premises of the callees, without expanding bodies.
      const plan=compositionPlan(fn,q,established,prepared,compositionPlans);
      let theorem=plan&&localComposition(plan);
      if(plan&&!theorem){
        const disk=disks.get(primary);
        if(disk)try{
          const entry=disk.read(plan.hash);
          if(entry.status==="hit"){
            retainComposition(plan,entry.result);
            theorem=localComposition(plan);
          }else if(entry.status==="invalid")persistentInvalid++;
        }catch(error){disableDisk(primary,error);}
      }
      if(theorem){
        propertyCompositionReused++;
        return {...theorem,proofBackend:plan.usesExternal?"z3":theorem.proofBackend};
      }
      propertyChecked++;
      if(plan){
        propertyCompositionChecked++;
        try{
          if(solver==="z3"){
            proofParameterLayout(plan.parameters);
            theorem=await proveComposition(z3Algebra(await context(),plan.parameters,timeoutMs),plan,{refine:false});
          }else theorem=constructForwardingProof(plan)??await proveComposition(nativeAlgebra(plan.parameters),plan);
        }catch(error){if(!(error instanceof LinearUndecided)&&!(error instanceof NativeTheoryUndecided))throw error;}
        if(theorem){
          theorem={...theorem,proofBackend:primary};
          remember(primary,{proofHash:plan.hash},retainComposition(plan,theorem));
          return {...theorem,proofBackend:plan.usesExternal?"z3":theorem.proofBackend};
        }
      }
      let result;
      if(solver!=="z3"){
        ({result}=await nativeContractAttempt(q,fn));
        result={...result,proofBackend:result.proofBackend??"native"};
      }
      if(solver==="z3"||solver==="auto"&&result.status==="unknown"&&!result.theoryUnsupported){
        try{
          proofParameterLayout(q.execution.parameters);
          const active=await context();
          if(active){
            const proved=await proveWith(z3Algebra(active,q.execution.parameters,timeoutMs),q,prepared.byExecution);
            result={...proved,proofBackend:"z3"};
            // Establish the correct cache namespace before retaining facts.
            if(proved.status==="proven")diskFor("z3");
          }
        }catch(error){
          if(!(error instanceof NativeTheoryUndecided)&&!(error instanceof LinearUndecided))throw error;
          result={status:"unknown",reason:error.message};
        }
      }
      return result??{status:"unknown",reason:"No available property proof backend"};
    }
    async function isolateProperties(p,fn,result,{persist=true,search=true}={}){
      const observations=propertyObservations(p);
      if(!observations?.length||result.status==="unreachable"||result.status==="unchecked")return result;
      // Store one semantic family even for a single established property:
      // its source-specific obligation cannot serve an equivalent rewrite.
      if(result.status==="proven"){
        retainPropertyFacts(p,observations,result.proofBackend??primary,persist,true);
        if(observations.length>1){
          return {...result,properties:observations.map(({key,postconditions})=>({
            key,postconditions,status:"proven",proofBackend:result.proofBackend??primary
          }))};
        }
        return result;
      }
      const known=propertyFactsFor(p),states=new Map();
      for(const property of observations){
        const backend=known.get(property.key);
        if(backend){
          states.set(property.key,{status:"proven",proofBackend:backend});
          propertyReused++;
        }
      }
      let aggregate=result,callSafetyFailure;
      const propertyCounterexamples=[];
      function refute(counterexample,properties){
        const violated=violatedProperties(p,properties,counterexample);
        if(violated.some(property=>states.get(property.key)?.status==="proven"))
          throw new Error("Independent property evidence contradicts an executable counterexample");
        const newlyFailed=violated.filter(property=>!states.has(property.key));
        const callFailure=counterexample.failure==="call-precondition";
        if(!newlyFailed.length&&(!callFailure||callSafetyFailure!==undefined))return;
        // Reference zero is the primary report witness; positive numbers
        // refer to the additional, independently replayable witnesses.
        let index=0;
        if(counterexample!==aggregate.counterexample){
          propertyCounterexamples.push(counterexample);index=propertyCounterexamples.length;
        }
        if(callFailure&&callSafetyFailure===undefined)callSafetyFailure=index;
        for(const property of newlyFailed){
          states.set(property.key,{status:"failed",witness:index});propertyWitnessed++;
        }
      }
      if(result.counterexample)refute(result.counterexample,observations);
      const pending=observations.filter(property=>!states.has(property.key));
      // Try the whole remaining conjunction before splitting. One bad
      // observation normally leaves one group to prove, not N searches.
      const groups=search&&pending.length&&observations.length>1?[pending]:[];
      let effort=0;
      while(groups.length&&effort++<24){
        const group=groups.pop().filter(property=>!states.has(property.key));
        if(!group.length)continue;
        const proof=await provePropertyGroup(p,group,fn);
        if(proof.status==="proven"){
          const backend=proof.proofBackend??primary;
          for(const property of group)states.set(property.key,{status:"proven",proofBackend:backend});
          retainPropertyFacts(p,group,backend,persist);
        }else if(proof.status==="failed"){
          const evidence=proof.counterexample;
          const witnessAll=witness({...p.execution,ensures:p.ensures},propertyWitnessValues(p,evidence),prepared.byExecution);
          if(aggregate.status==="unknown")aggregate={postconditions:p.ensures.length,status:"failed",
            counterexample:witnessAll,proofBackend:proof.proofBackend??primary,proofMethod:"independent-property-composition"};
          refute(witnessAll,observations);
          const remaining=group.filter(property=>!states.has(property.key));
          if(remaining.length&&remaining.length<group.length)groups.push(remaining);
        }else if(proof.status==="unreachable"){
          if(aggregate.counterexample||[...states.values()].some(x=>x.status==="proven"))
            throw new Error("Independent domain proof contradicts admitted contract evidence");
          return {postconditions:p.ensures.length,status:"unreachable",reason:proof.reason??"Preconditions admit no input",
            proofBackend:proof.proofBackend??primary};
        }else if(group.length>1){
          const middle=Math.ceil(group.length/2);
          groups.push(group.slice(middle),group.slice(0,middle));
        }
      }
      const properties=observations.map(({key,postconditions})=>({key,postconditions,...(states.get(key)??{status:"unknown"})}));
      const proven=properties.filter(x=>x.status==="proven");
      if(proven.length===properties.length&&aggregate.status==="unknown"){
        aggregate={postconditions:p.ensures.length,status:"proven",proofMethod:"independent-property-composition",
          proofBackend:proven.some(x=>x.proofBackend==="z3")?"z3":"native",...(p.hasCalls?{callSafety:"proven"}:{})};
      }
      return {...aggregate,properties,
        ...(proven.some(property=>property.proofBackend==="z3")?{proofBackend:"z3"}:{}),
        ...(propertyCounterexamples.length?{propertyCounterexamples}:{}),
        ...(callSafetyFailure!==undefined?{independentCallSafety:"failed",callSafetyWitness:callSafetyFailure}:
          proven.length||!p.hasCalls&&aggregate.counterexample?{independentCallSafety:"proven"}:{})};
    }
    function componentEvidence(p,result){
      if(establishedCallSafety(result))return result;
      const facts=result.properties?.filter(property=>property.status==="proven")??[];
      // A real admitted witness of a call-free body also establishes
      // feasibility and call safety, but supplies no false output claim.
      if(result.independentCallSafety==="failed"||
        !facts.length&&(p.hasCalls||!result.counterexample||result.counterexample.failure))return;
      return {status:"unchecked",postconditions:0,callSafety:"proven",
        proofBackend:facts.some(property=>property.proofBackend==="z3")?"z3":"native",
        propertyKeys:facts.map(property=>property.key)};
    }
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
          const entry=disk.read(plan.hash,{fresh});
          if(entry.status==="hit"){
            retainComposition(plan,entry.result);
            const theorem=localComposition(plan);
            if(theorem){persistentHits++;return {theorem:{...theorem,proofBackend:backend}};}
          }
          if(entry.status==="invalid")persistentInvalid++;
        }
        if(loaded.status!=="invalid")persistentMisses++;
      }catch(error){disableDisk(backend,error);}
    }
    function remember(backend,p,result){
      if(!disks.has(backend)||!cacheableContractEvidence(result))return;
      if(!writes.has(backend))writes.set(backend,new Map());
      writes.get(backend).set(p.proofHash,result);
    }
    function publishExternal(key,result){
      const disk=disks.get("z3");
      if(disk&&cacheableContractEvidence(result))
        try{persistentWrites+=disk.write(new Map([[key,result]]));}catch(error){disableDisk("z3",error);}
    }
    function freshTheorem(plan,p){
      const disk=disks.get("z3");
      if(!disk)return;
      try{
        const entry=disk.read(plan.hash,{fresh:true});
        if(entry.status==="hit"){
          retainComposition(plan,entry.result);
          const theorem=localComposition(plan);
          if(theorem){persistentHits++;return {...theorem,proofBackend:"z3"};}
        }
        if(entry.status==="invalid")persistentInvalid++;
      }catch(error){disableDisk("z3",error);}
    }
    async function flush(){
      if(writes.size||propertyWrites.size)await publish(()=>{
        for(const [backend,entries] of writes){
          const disk=disks.get(backend);
          if(disk)try{persistentWrites+=disk.write(entries);}catch(error){disableDisk(backend,error);}
        }
        for(const [backend,entries] of propertyWrites){
          const disk=disks.get(backend);
          if(disk)try{propertyPersistentWrites+=disk.writeProperties(entries);}catch(error){disableDisk(backend,error);}
        }
      });
      writes.clear();propertyWrites.clear();
    }
    function retainComposition(plan,result){
      const merged=mergeCompositionCores(plan.hash,result,composedNext.get(plan.hash),composedCache.get(plan.hash));
      if(merged)composedNext.set(plan.hash,merged);
      return merged;
    }
    function localComposition(plan){
      return [composedNext.get(plan.hash),composedCache.get(plan.hash)].flatMap(compositionCandidates)
        .find(result=>matchesComposition(result,plan));
    }
    async function checkOne(name,p,reserved=false){
      const fn=prepared.source.get(name);
      let result=next.get(p.proofHash)??cache.get(p.proofHash),shown,plan,diskTheorem;
      if(!result){
        plan=compositionPlan(fn,p,established,prepared,compositionPlans);
        const local=plan&&localComposition(plan);
        if(!local){
          const hit=lookup(primary,fn,p,plan);
          if(hit)({result,shown,theorem:diskTheorem}=hit);
        }
      }
      let newComposition=false,newPropertyProof=false,partitioned=false,projectedAttempt;
      // Preserve the exact and conditional theorem fast paths. A new
      // proof search is unnecessary when the current semantic family
      // already establishes every required observation.
      if(!result&&!(plan&&(localComposition(plan)??diskTheorem))){
        const observations=propertyObservations(p);
        if(observations?.length){
          const known=propertyFactsFor(p);
          if(observations.every(property=>known.has(property.key))){
            result=await isolateProperties(p,fn,{postconditions:p.ensures.length,status:"unknown"},
              {persist:false,search:false});
            if(result.status==="proven"){result={...result,semanticProofReuse:true};partitioned=true;semanticReused++;}
            else result=undefined;
          }
        }
      }
      if(!result){
        if(plan){
          let theorem=localComposition(plan)??diskTheorem;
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
                  const result=await proveComposition(z3Algebra(await context(),plan.parameters,timeoutMs),plan,{refine:false});
                  return result?{...result,proofBackend:"z3"}:undefined;
                },result=>publishExternal(plan.hash,retainComposition(plan,result)));
                theorem=solved.value;externalShared=solved.hit;externalPublished=solved.published;
                if(externalShared){compositionChecked--;compositionReused++;}
              }catch(error){if(!(error instanceof NativeTheoryUndecided))throw error;}
            }
            if(theorem){
              theorem={...theorem,proofBackend:primary};
              newComposition=!externalShared;
              // Persist one conditional theorem, not a duplicate for every
              // concrete implementation satisfying its premises.
              if(!externalShared&&!externalPublished)remember(primary,{proofHash:plan.hash},retainComposition(plan,theorem));
            }else compositionFallback++;
          }
          if(theorem){
            retainComposition(plan,theorem);
            // The conditional theorem is reusable, but the resulting concrete
            // guarantee also inherits the backend provenance of its premises.
            result={...theorem,availablePremises:plan.premises.length,proofBackend:plan.usesExternal?"z3":theorem.proofBackend};
          }
        }
      }
      if(!result&&p.ensures.length){
        const observations=propertyObservations(p);
        if(observations?.length){
          const known=propertyFactsFor(p);
          if(observations.some(property=>known.has(property.key))){
            const before=propertyChecked;
            const projected=await isolateProperties(p,fn,{postconditions:p.ensures.length,status:"unknown"});
            if(projected.status!=="unknown"){
              result=projected;partitioned=true;newPropertyProof=propertyChecked!==before;
              remember(result.proofBackend??primary,p,result);
            }else projectedAttempt=projected;
          }
        }
      }
      const newEvidence=!result||newComposition||newPropertyProof;
      if(result){if(newComposition||newPropertyProof)checked++;else reused++;}
      else{
        checked++;
        if(!p.ensures.length&&!p.hasCalls)result={postconditions:0,status:"unchecked",reason:"No declared postcondition"};
        else{
          if(solver!=="z3"){
            const attempt=await nativeContractAttempt(p,fn,{certificates:true});
            result=attempt.result;
            if(attempt.constructed)constructionChecked++;else nativeChecked++;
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
      if(!partitioned){
        if(result.properties){
          if(result.status==="proven")retainPropertyFacts(p,propertyObservations(p)??[],result.proofBackend??primary,false,true);
          for(const property of result.properties)if(property.status==="proven"){
            if(result.status!=="proven")retainPropertyFacts(p,[property],property.proofBackend??primary,false);
            propertyReused++;
          }
        }else{
          // The projected residual was already searched. If the ordinary
          // aggregate route is also undecided, preserve its independent
          // results without searching the same residual a second time.
          const isolated=projectedAttempt&&result.status==="unknown"?
            {...projectedAttempt,...result,properties:projectedAttempt.properties,
              ...(projectedAttempt.independentCallSafety?{independentCallSafety:projectedAttempt.independentCallSafety}:{})}:
            await isolateProperties(p,fn,result,{persist:newEvidence||result.status!=="proven",search:!projectedAttempt});
          if(isolated!==result){
            result=isolated;shown=undefined;
            // A completely classified failure includes independently
            // replayable refutations, not just the first failed conjunct.
            // Retain it once, under the strongest backend provenance.
            if(result.status==="failed"&&result.properties?.every(property=>property.status!=="unknown"))
              remember(result.proofBackend??primary,p,result);
          }
        }
      }
      if(result.status!=="unknown")next.set(p.proofHash,result);
      const premise=componentEvidence(p,result);
      if(premise)established.set(name,premise);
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
    // Contracts and independent input-domain goals share positive fact
    // families in the existing bounded resident relation memo.
    retainRelations(new Map([...propertyKnown].filter(([,facts])=>facts.size).map(([family,facts])=>
      [family,{status:"proven",semanticGoalFacts:true,facts:[...facts].slice(0,512)}])));
    cache=next;contractBytes=0;for(const result of cache.values())contractBytes+=resultBytes(result);plans=prepared.next;
    const statuses=functions.map(f=>f.status);
    const status=statuses.includes("failed")||statuses.includes("unreachable")?"failed":
      statuses.includes("unknown")?"unknown":statuses.includes("unchecked")?"unchecked":"proven";
    return {schema:"gs-code/native-proof-v0",semanticHash:program.semanticHash,status,checked,reused,functions,
      solverInitialized:!!ctx,solver,nativeChecked,externalChecked,nativeUndecided,compositionChecked,compositionReused,compositionFallback,constructionChecked,
      propertyChecked,propertyReused,propertyWitnessed,propertyCompositionChecked,propertyCompositionReused,semanticReused,
      ...(proofCacheDir!==undefined?{propertyPersistent:{hits:propertyPersistentHits,writes:propertyPersistentWrites,invalid:propertyPersistentInvalid}}:{}),
      ...(externalUnavailable?{externalUnavailable}:{}),
      ...(proofCacheDir!==undefined?{persistent:{enabled:disks.size>0,hits:persistentHits,misses:persistentMisses,
        invalid:persistentInvalid,writes:persistentWrites,backends:[...disks.keys()],
        ...(diskErrors.size?{error:[...diskErrors].map(([name,message])=>name+": "+message).join("; ")}:{})}}:{}),
      scope:"Declared postconditions and reachable call preconditions over admitted pure expressions, including exact int/bool reasoning and finite text-equality quotients."};
  }
  const verifier={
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
      const run=queue.then(async()=>{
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
        // Semantic reuse avoids rebuilding source-specific refutations
        // during ordinary verification. Explicit portable export can
        // materialize the current obligation through the existing
        // native certificate/knowledge route; never relabel an old cert.
        if(local?.status==="proven"&&local.semanticProofReuse&&solver!=="z3"){
          const report=await coordinatedPass("contract-certificate",p.proofHash,async()=>{
            let result;
            try{
              result=constructFiniteMembershipProof(p)??constructTotalObservationProof(p,prepared.byExecution)??
                await proveWith(nativeAlgebra(p.execution.parameters,{certificates:true}),p,prepared.byExecution);
            }catch(error){
              if(!(error instanceof LinearUndecided)&&!(error instanceof NativeTheoryUndecided))throw error;
            }
            if(result?.status==="failed"||result?.status==="unreachable")
              throw new Error("Semantic evidence contradicts current certificate obligation");
            if(result?.status==="proven"&&result.certificate){
              const exact={...result,proofBackend:"native"};
              if(cache.has(p.proofHash))contractBytes-=resultBytes(cache.get(p.proofHash));
              cache.set(p.proofHash,exact);contractBytes+=resultBytes(exact);
              const active=disks.get("native");
              if(active)await publish(()=>{
                try{active.write(new Map([[p.proofHash,exact]]));}catch(error){disableDisk("native",error);}
              });
              return {status:"available",certificate:structuredClone(exact.certificate)};
            }
            return {status:"not-available",obligationHash:p.proofHash};
          });
          return report.status==="available"?{status:report.status,certificate:report.certificate}:
            {status:report.status,obligationHash:p.proofHash};
        }
        return {status:"not-available",obligationHash:p.proofHash};
      });
      queue=run.catch(()=>{});return run;
    },
    // Internal lifecycle selection uses the same constructive equality
    // as behavior comparison, not a solver's one-directional result.
    // Both definedness and returned values must remain identical.
    executionEquivalent(before,after,name){
      if(closed)throw new Error("Native verifier is closed");
      const a=prepare(validateNativeProgram(before)),b=prepare(validateNativeProgram(after));
      const p=a.byName.get(name),q=b.byName.get(name);
      if(!p||!q)return false;
      if(p.executionHash===q.executionHash)return true;
      if(!computationIdentity)return false;
      const left=behaviorRepresentative(a,p.executionHash),right=behaviorRepresentative(b,q.executionHash);
      return left===right||!!sharedSemanticExecution(a,b,left,right);
    },
    relationCertificate(before,after,selector,expectedKey){
      if(closed)return Promise.reject(new Error("Native verifier is closed"));
      let a,b,request;
      try{
        a=isCanonicalNativeProgram(before)?before:structuredClone(before);
        b=isCanonicalNativeProgram(after)?after:structuredClone(after);
        request=structuredClone(selector);
      }catch(error){return Promise.reject(error);}
      const run=queue.then(async()=>{
        const old=validateNativeProgram(a),next=validateNativeProgram(b),prior=prepare(old),current=prepare(next);
        const spec=relationSpec(old,next,prior,current,request,computationIdentity,expectedKey);
        if(spec.identical||spec.computationHash||spec.semanticExecutionHash)return {status:"available",certificate:identityEvidence(spec)};
        const local=behaviorCache.get(spec.key)?.result;
        if(local?.certificate)return {status:"available",certificate:structuredClone(local.certificate)};
        const disk=diskFor("native");
        if(disk)try{
          const entry=disk.readRelation(spec.kind,spec.key);
          if(entry.status==="hit"&&entry.result.certificate)return {status:"available",certificate:entry.result.certificate};
        }catch(error){disableDisk("native",error);}
        if(spec.goal&&solver!=="z3"){
          // Semantic goal evidence is a local authenticated theorem.
          // A portable certificate must bind the current source goal,
          // so materialize its exact derivation only on explicit export.
          const report=await coordinatedPass("goal-certificate",spec.key,async()=>{
            const view=semanticGoalView(prior,current,spec.left,spec.right,spec.goal);
            const retained=behaviorCache.get(view.family)?.result,
              facts=new Map(retained?.semanticGoalFacts?retained.facts:[]),
              persistent=relationPersistence("goal");
            if(!local?.semanticProofReuse){
              persistent.lookupFacts(view.family,facts);
              if(!semanticFactBackend(facts,view.post))return {status:"not-available"};
            }
            const functions=new Map([...prior.byExecution,...current.byExecution]);
            let result;
            try{
              result=constructFiniteGoal(spec.old,spec.current,spec.goal,spec.key)??
                await checkGoalWith(nativeAlgebra(spec.old.parameters,{certificates:true}),
                  spec.old,spec.current,functions,spec.goal,spec.key);
            }catch(error){
              if(!(error instanceof LinearUndecided)&&!(error instanceof NativeTheoryUndecided))throw error;
            }
            if(!result||result.status==="unknown")
              result=(await relativeGoalEvidence(spec.old,spec.current,spec.goal,spec.key,functions)).result??result;
            if(result?.status==="failed"||result?.status==="unreachable")
              throw new Error("Semantic goal evidence contradicts current certificate obligation");
            if(result?.status==="proven"&&result.certificate){
              const exact={...result,proofBackend:"native"};
              // Replace the disposable source alias with the checked
              // derivation. The family remains the only reusable fact row.
              const previous=behaviorCache.get(spec.key);
              if(previous){behaviorCacheBytes-=previous.bytes;behaviorCache.delete(spec.key);}
              retainRelations(new Map([[spec.key,exact]]));
              persistent.remember("native",spec.key,exact);
              await persistent.flush();
              return {status:"available",certificate:structuredClone(exact.certificate)};
            }
            return {status:"not-available"};
          });
          if(report.status==="available")return {status:report.status,certificate:report.certificate};
        }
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
  nativeFactReaders.set(verifier,input=>{
    if(closed)return Promise.resolve(false);
    let program;
    try{program=validateNativeProgram(input);}catch(error){return Promise.reject(error);}
    const run=queue.then(()=>{
      const prepared=prepare(program);
      for(const p of prepared.byName.values()){
        const exact=cache.get(p.proofHash);
        if(exact?.status==="proven"&&(exact.proofBackend??primary)==="native")continue;
        const plan=semanticPropertyPlan(p);
        if(!plan)return false;
        const family=semanticExecutionIdentity(p.executionHash,prepared.byExecution),facts=new Map();
        const retained=behaviorCache.get(family)?.result;
        for(const [key,backend] of retained?.semanticGoalFacts?retained.facts:[])
          if(backend==="native")facts.set(key,backend);
        const established=()=>semanticFactBackend(facts,plan.whole)==="native"||
          plan.observations.every(property=>semanticFactBackend(facts,plan.properties.get(property.key))==="native");
        if(established())continue;
        const disk=disks.get("native");
        if(disk)try{
          const entry=disk.readProperties(family);
          if(entry.status==="hit")for(const key of entry.result.facts)facts.set(key,"native");
        }catch(error){disableDisk("native",error);}
        if(!established())return false;
      }
      return true;
    });
    queue=run.catch(()=>{});return run;
  });
  return verifier;
}
export async function verifyNative(source,options){
  const session=await createNativeVerifier(options);
  try{return await session.check(source);}finally{await session.close();}
}

// --- merged from src/native-proof-space.mjs (R8) ---
// A private per-user semantic space, shared by ordinary tools and durable
// projects. The existing authenticated, bounded pack store is its backend.
// Library callers can still choose an explicit isolated cache or no cache.

export function nativeProofSpaceDirectory(space=true,env=process.env){
  if(space===false)return undefined;
  if(typeof space==="string"){
    if(!path.isAbsolute(space))throw new Error("Expected an absolute native proof space path");
    return path.normalize(space);
  }
  if(space!==true)throw new Error("Invalid native proof space selection");
  if(env.GS_CODE_PROOF_SPACE!==undefined){
    if(!path.isAbsolute(env.GS_CODE_PROOF_SPACE))throw new Error("GS_CODE_PROOF_SPACE must be an absolute directory");
    return path.normalize(env.GS_CODE_PROOF_SPACE);
  }
  const base=process.platform==="win32"?env.LOCALAPPDATA:env.XDG_CACHE_HOME;
  return path.join(base&&path.isAbsolute(base)?base:path.join(homedir(),".cache"),"gs-code","proof-space-v1");
}

// --- Merged from src/native-proof.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Exact execution is the last cheap native proof route before a general solver.
// A finite envelope must cover every admitted input. On an open or expensive
// domain, execution can only refute a claim, never establish it.

const scalar=new Set(["int","bool"]);
const operations=new Set(["literal","var","add","sub","mul","neg","not","and","or","if","eq","ne","lt","lte","gt","gte","call"]);
const reverse={lt:"gt",lte:"gte",gt:"lt",gte:"lte",eq:"eq",ne:"ne"};
const comparison=new Set(Object.keys(reverse));
const maxCases=128,maxWork=16384,maxBits=16384,maxNodes=512,maxDepth=64;
function literalInteger(node){
  if(node?.type!=="int")return;
  if(node.op==="literal"&&String(node.value).length<=128)return BigInt(node.value);
  if(node.op==="neg"&&node.args?.[0]?.op==="literal"&&String(node.args[0].value).length<=128)
    return -BigInt(node.args[0].value);
}
// Account for the expanded execution, not just the number of distinct DAG
// nodes. The bound includes callee guards, both branches, integer growth and
// the postcondition work with the actual abstract width of each result.
// Contracts/predicates stay call-free here: the ordinary witness interpreter
// has explicit definedness semantics for calls in function bodies.
function inspect(parameters,guards,predicates,bodies,functions,definitions){
  const literals=new Set(),active=new Set(),callPlans=new Map();
  let nodes=0;
  const scope=(bindings,allowCalls)=>({bindings,allowCalls,memo:new Map()});
  const initial=new Map(parameters.map(p=>[p.name,p.type==="int"?512:1]));
  function visit(node,depth,context){
    if(depth>maxDepth||!node||!scalar.has(node.type)||!operations.has(node.op))return;
    const cached=context.memo.get(node);
    if(cached)return depth+cached.height<=maxDepth?cached:undefined;
    if(++nodes>maxNodes)return;
    const children=[];
    for(const arg of node.args??[]){
      const checked=visit(arg,depth+1,context);
      if(!checked)return;
      children.push(checked);
    }
    let cost=1+children.reduce((n,c)=>n+c.cost,0),
      height=children.length?1+Math.max(...children.map(c=>c.height)):0,
      bits=node.type==="bool"?1:512;
    if(node.op==="call"){
      if(!context.allowCalls||active.has(node.callee))return;
      const fn=functions?.get(node.callee);
      if(!fn||fn.resultType!==node.type||fn.parameters.length!==children.length||
        fn.parameters.some((p,i)=>!scalar.has(p.type)||p.type!==node.args[i].type))return;
      const key=JSON.stringify([node.callee,children.map(c=>c.bits)]);
      let plan=callPlans.get(key);
      if(!plan){
        active.add(node.callee);
        try{
          const bindings=new Map(fn.parameters.map((p,i)=>[p.name,children[i].bits]));
          const guardScope=scope(bindings,false),bodyScope=scope(bindings,true);
          let total=0,h=0;
          for(const guard of fn.requires){
            const checked=visit(guard,depth+1,guardScope);
            if(!checked||(total+=checked.cost)>maxWork)return;
            h=Math.max(h,checked.height+1);
          }
          const body=visit(fn.body,depth+1,bodyScope);
          if(!body)return;
          plan={bits:body.bits,cost:total+body.cost,height:Math.max(h,body.height+1)};
          callPlans.set(key,plan);
        }finally{active.delete(node.callee);}
      }
      bits=plan.bits;cost+=plan.cost;height=Math.max(height,plan.height);
    }else if(node.op==="literal"&&node.type==="int"){
      const v=literalInteger(node);
      if(v===undefined)return;
      literals.add(v);bits=(v<0n?-v:v).toString(2).length;
    }else if(node.op==="var"){
      bits=context.bindings.get(node.name);
      if(bits===undefined)return;
    }else if(node.type==="int"&&children.length){
      bits=node.op==="mul"?children[0].bits+children[1].bits:
        node.op==="add"||node.op==="sub"?Math.max(children[0].bits,children[1].bits)+1:
        Math.max(...children.map(c=>c.bits));
    }
    // Large intermediate integers consume a larger portion of the same
    // work budget. A failed admission simply leaves the solver route intact.
    if(node.op==="mul")cost+=Math.ceil(children[0].bits*children[1].bits/65536);
    if(bits>maxBits||cost>maxWork||depth+height>maxDepth)return;
    const result={cost,bits,height};context.memo.set(node,result);return result;
  }
  let cost=0;
  // Bound derived intermediate widths before estimating the full observation.
  for(const {name,expression} of definitions){
    const plan=visit(expression,0,scope(initial,false));
    if(!plan||(cost+=plan.cost)>maxWork)return;
    initial.set(name,plan.bits);
  }
  const guardScope=scope(initial,false),bodyScope=scope(initial,true),bindings=new Map(initial);
  for(const root of guards){
    const plan=visit(root,0,guardScope);
    if(!plan||(cost+=plan.cost)>maxWork)return;
  }
  for(const [name,root] of bodies){
    const plan=visit(root,0,bodyScope);
    if(!plan||(cost+=plan.cost)>maxWork)return;
    bindings.set(name,plan.bits);
  }
  const predicateScope=scope(bindings,false);
  for(const root of predicates){
    const plan=visit(root,0,predicateScope);
    if(!plan||(cost+=plan.cost)>maxWork)return;
  }
  return {cost:Math.max(1,cost),literals:[...literals]};
}
// A projection is an over-approximation of the admissible input domain.
// Intersect conjunctions and unite alternatives; never intersect alternatives.
// Sparse finite alternatives retain their exact integer intervals.
const universal=()=>[{lo:undefined,hi:undefined}];
const loMax=(a,b)=>a===undefined?b:b===undefined?a:a>b?a:b;
const hiMin=(a,b)=>a===undefined?b:b===undefined?a:a<b?a:b;
function normalizeIntervals(intervals){
  const sorted=intervals.filter(({lo,hi})=>lo===undefined||hi===undefined||lo<=hi)
    .sort((a,b)=>a.lo===b.lo?0:a.lo===undefined?-1:b.lo===undefined?1:a.lo<b.lo?-1:1);
  const out=[];
  for(const interval of sorted){
    const last=out.at(-1);
    if(last&&(last.hi===undefined||interval.lo===undefined||interval.lo<=last.hi+1n)){
      if(last.hi!==undefined&&(interval.hi===undefined||interval.hi>last.hi))last.hi=interval.hi;
    }else out.push({...interval});
  }
  // Widen unusually complicated projections rather than expand a large
  // symbolic disjunction into its Cartesian product.
  return out.length>maxCases?[{lo:out[0].lo,hi:out.at(-1).hi}]:out;
}
function intersectIntervals(a,b){
  const out=[];
  let i=0,j=0;
  while(i<a.length&&j<b.length){
    const x=a[i],y=b[j],lo=loMax(x.lo,y.lo),hi=hiMin(x.hi,y.hi);
    if(lo===undefined||hi===undefined||lo<=hi)out.push({lo,hi});
    if(x.hi===y.hi){i++;j++;}
    else if(y.hi===undefined||x.hi!==undefined&&x.hi<y.hi)i++;
    else j++;
  }
  return normalizeIntervals(out);
}
function domainSize(intervals){
  let count=0n;
  for(const {lo,hi} of intervals){
    if(lo===undefined||hi===undefined)return;
    count+=hi-lo+1n;
  }
  return count;
}
function conjuncts(guards){
  const seen=new Set(),pending=[...guards],out=[];
  while(pending.length){
    const node=pending.pop();
    if(seen.has(node))continue;seen.add(node);
    if(seen.size>maxNodes)return;
    if(node.op==="and")pending.push(...node.args);else out.push(node);
  }
  return out;
}
function integerDomains(parameters,guards){
  const names=new Set(parameters.filter(p=>p.type==="int").map(p=>p.name)),memo=new Map();
  function merge(a,b,intersection){
    const out=new Map();
    for(const [name,left] of a){
      const right=b.get(name);
      if(right)out.set(name,intersection?intersectIntervals(left,right):normalizeIntervals([...left,...right]));
      else if(intersection)out.set(name,left);
    }
    if(intersection)for(const [name,right] of b)if(!out.has(name))out.set(name,right);
    return out;
  }
  function visit(node,depth=0){
    if(depth>maxDepth||!node)return new Map();
    if(memo.has(node))return memo.get(node);
    if(memo.size>=maxNodes)return new Map();
    let result=new Map();
    if(node.op==="and"||node.op==="or"){
      const left=visit(node.args[0],depth+1),right=visit(node.args[1],depth+1);
      result=merge(left,right,node.op==="and");
    }else if(comparison.has(node.op)){
      let [a,b]=node.args,op=node.op;
      if(a.op!=="var"){[a,b]=[b,a];op=reverse[op];}
      const value=literalInteger(b);
      if(a.op==="var"&&names.has(a.name)&&value!==undefined){
        const intervals=op==="eq"?[{lo:value,hi:value}]:
          op==="ne"?[{hi:value-1n},{lo:value+1n}]:
          op==="gt"?[{lo:value+1n}]:op==="gte"?[{lo:value}]:
          op==="lt"?[{hi:value-1n}]:[{hi:value}];
        result.set(a.name,intervals);
      }
    }
    memo.set(node,result);return result;
  }
  let domains=new Map();
  for(const guard of guards)domains=merge(domains,visit(guard),true);
  return new Map([...names].map(name=>[name,domains.get(name)??universal()]));
}
function expressionReferences(root){
  const refs=new Set(),seen=new Set(),stack=[root];
  while(stack.length){
    const node=stack.pop();
    if(seen.has(node))continue;seen.add(node);
    if(seen.size>maxNodes)return;
    if(node.op==="var")refs.add(node.name);
    else stack.push(...(node.args??[]));
  }
  return refs;
}
// A conjunct x = E, with x absent from E, is a total functional
// coordinate definition in the admitted scalar fragment. Choose an
// acyclic set of such equations. All other conjuncts are still evaluated.
function coordinateProjection(parameters,guards,domains){
  const terms=conjuncts(guards);
  if(!terms)return;
  const byName=new Map(parameters.map((p,i)=>[p.name,{...p,index:i}]));
  const sizes=new Map(parameters.map(p=>[p.name,p.type==="bool"?2n:p.type==="int"?domainSize(domains.get(p.name)):undefined]));
  const candidates=[];
  for(const term of terms){
    if(term.op!=="eq")continue;
    for(const [left,right] of [term.args,[term.args[1],term.args[0]]]){
      if(left.op!=="var"||!byName.has(left.name)||sizes.get(left.name)===1n)continue;
      const refs=expressionReferences(right);
      if(!refs||refs.has(left.name)||[...refs].some(name=>!byName.has(name)))continue;
      candidates.push({name:left.name,expression:right,refs,term});
    }
  }
  candidates.sort((a,b)=>{
    const x=sizes.get(a.name),y=sizes.get(b.name);
    if(x!==y)return x===undefined?-1:y===undefined?1:x>y?-1:1;
    return byName.get(b.name).index-byName.get(a.name).index;
  });
  const selected=new Map(),selectedTerms=new Set();
  function reaches(name,from,seen=new Set()){
    if(name===from)return true;
    if(seen.has(name))return false;seen.add(name);
    return [...(selected.get(name)?.refs??[])].some(dep=>reaches(dep,from,seen));
  }
  for(const item of candidates){
    if(selected.has(item.name)||selectedTerms.has(item.term)||
      [...item.refs].some(dep=>reaches(dep,item.name)))continue;
    selected.set(item.name,item);selectedTerms.add(item.term);
  }
  const ordered=[],done=new Set();
  function order(name){
    if(done.has(name)||!selected.has(name))return;
    done.add(name);
    const item=selected.get(name);
    for(const dep of item.refs)order(dep);
    ordered.push(item);
  }
  for(const name of selected.keys())order(name);
  return {definitions:ordered,selected,remaining:terms.filter(term=>!selectedTerms.has(term))};
}
// A selected conjunct x = y makes equality of any aliases in that
// component independent of their shared value. Retain the defining
// equations for reconstruction; reduce only the remaining observation.
function reduceAliasEqualities(roots,selected){
  const representative=node=>{
    if(node?.op!=="var")return;
    let name=node.name;
    while(selected.get(name)?.expression.op==="var")name=selected.get(name).expression.name;
    return name;
  };
  let nodes=0;
  const exceeded=Symbol("alias projection budget");
  try{
    return mapNativeExpressionGraph(roots,(node,args)=>{
      if(++nodes>maxNodes*2)throw exceeded;
      if(node.op==="eq"||node.op==="ne"){
        const a=representative(args[0]),b=representative(args[1]);
        if(a!==undefined&&a===b&&args[0].type===args[1].type)
          return {op:"literal",type:"bool",value:node.op==="eq"};
      }
      return args===undefined?node:{...node,args};
    });
  }catch(error){if(error!==exceeded)throw error;}
}
function observedCoordinates(roots,selected){
  const seen=new Set(),used=new Set(),stack=[...roots];
  while(stack.length){
    const node=stack.pop();
    if(seen.has(node))continue;seen.add(node);
    if(seen.size>maxNodes*2)return;
    if(node.op==="var"){
      const derived=selected.get(node.name);
      if(derived)stack.push(derived.expression);else used.add(node.name);
    }else stack.push(...(node.args??[]));
  }
  return used;
}
function samples(intervals,literals,limit){
  const out=new Set();
  const add=v=>{
    if(v!==undefined&&out.size<limit&&intervals.some(({lo,hi})=>
      (lo===undefined||v>=lo)&&(hi===undefined||v<=hi)))out.add(v);
  };
  for(const v of [0n,1n,-1n,2n,-2n])add(v);
  for(const {lo,hi} of intervals){
    add(lo);add(hi);add(lo===undefined?undefined:lo+1n);add(hi===undefined?undefined:hi-1n);
    if(lo!==undefined&&hi!==undefined)add(lo+(hi-lo)/2n);
  }
  for(const v of literals){add(v);add(v-1n);add(v+1n);}
  return [...out];
}
function finiteValues(intervals){
  return intervals.flatMap(({lo,hi})=>Array.from({length:Number(hi-lo+1n)},(_,i)=>lo+BigInt(i)));
}
function* exhaustiveRows(dimensions,index=0,row=[]){
  if(index===dimensions.length){yield row.slice();return;}
  for(const value of dimensions[index]){
    row[index]=value;yield* exhaustiveRows(dimensions,index+1,row);
  }
}
function* sampledRows(dimensions,limit){
  if(dimensions.some(d=>!d.length))return;
  const base=dimensions.map(d=>d[0]),seen=new Set();
  function* emit(row){
    if(seen.size>=limit)return;
    const key=row.map(v=>typeof v==="boolean"?(v?"t":"f"):v.toString()).join(",");
    if(!seen.has(key)){seen.add(key);yield row;}
  }
  // Cover boundary values jointly, then vary one input, then pairs.
  for(let j=0;j<Math.max(1,...dimensions.map(d=>d.length))&&seen.size<limit;j++)
    yield* emit(dimensions.map(d=>d[j%d.length]));
  for(let j=1;j<limit&&seen.size<limit;j++){
    let any=false;
    for(let i=0;i<dimensions.length&&seen.size<limit;i++)if(j<dimensions[i].length){
      const row=base.slice();row[i]=dimensions[i][j];yield* emit(row);any=true;
    }
    if(!any)break;
  }
  for(let i=0;i<dimensions.length&&seen.size<limit;i++)
    for(let j=i+1;j<dimensions.length&&seen.size<limit;j++)
      for(let a=1;a<dimensions[i].length&&seen.size<limit;a++)
        for(let b=1;b<dimensions[j].length&&seen.size<limit;b++){
          const row=base.slice();row[i]=dimensions[i][a];row[j]=dimensions[j][b];yield* emit(row);
        }
  for(const row of exhaustiveRows(dimensions)){
    if(seen.size>=limit)break;
    yield* emit(row);
  }
}
// examine: undefined = outside the semantic domain, true = satisfied,
// object = concrete violation, using the existing native interpreter.
export function decideNativeExecution({parameters,guards,predicates=[],bodies=[],functions,examine,projectUnobserved=false,defaultValue,extraWork=0}){
  if(parameters.length>128)return;
  const domains=integerDomains(parameters,guards);
  const projection=coordinateProjection(parameters,guards,domains);
  if(!projection)return;
  const {definitions,selected}=projection;
  let {remaining}=projection;
  if(projectUnobserved&&definitions.some(d=>d.expression.op==="var"&&!scalar.has(d.expression.type))){
    const terms=reduceAliasEqualities([...remaining,...predicates,...bodies.map(([,e])=>e)],selected);
    if(!terms)return;
    const split=remaining.length,end=split+predicates.length;
    remaining=terms.slice(0,split);predicates=terms.slice(split,end);
    bodies=bodies.map(([name],i)=>[name,terms[end+i]]);
  }
  const free=parameters.filter(p=>!selected.has(p.name));
  // The verifier supplies the entire semantic observation. An arbitrary
  // callback is not sufficient authority for dropping unobserved inputs.
  const used=projectUnobserved?observedCoordinates([...remaining,...predicates,...bodies.map(([,e])=>e)],selected):undefined;
  const independent=used?free.filter(p=>used.has(p.name)):free;
  const irrelevant=used?free.filter(p=>!used.has(p.name)):[];
  if(independent.length>32||independent.some(p=>!scalar.has(p.type)))return;
  // Opaque values may be carried unchanged through an exact alias equation.
  // They are not sampled as if an infinite collection type were finite.
  // Every actual observation of such a value retains the normal proof route.
  const types=new Map(parameters.map(p=>[p.name,p.type]));
  const opaqueAliases=definitions.filter(d=>!scalar.has(types.get(d.name)));
  if(opaqueAliases.some(d=>d.expression.op!=="var"||types.get(d.expression.name)!==types.get(d.name)))return;
  const opaqueTerms=new Set(opaqueAliases.map(d=>d.term));
  const checkedGuards=opaqueTerms.size?[...remaining,...definitions.filter(d=>!opaqueTerms.has(d.term)).map(d=>d.term)]:guards;
  const checkedDefinitions=definitions.filter(d=>!opaqueTerms.has(d.term));
  const plan=inspect(parameters,checkedGuards,predicates,bodies,functions,checkedDefinitions);
  if(!plan)return;
  const irrelevantValues=new Map();
  for(const p of irrelevant){
    const value=p.type==="bool"?false:p.type==="int"?0n:p.type.length<=2048?defaultValue?.(p.type):undefined;
    if(value===undefined)return;
    irrelevantValues.set(p.name,value);
  }
  const limit=Math.min(maxCases,Math.floor(maxWork/(plan.cost+opaqueAliases.length*4+extraWork)));
  if(limit<1)return;
  const projectionEvidence={...(definitions.length?{derivedCoordinates:definitions.length}:{}),
    ...(irrelevant.length?{unobservedCoordinates:irrelevant.length}:{})};
  let cardinality=1n,finite=true;
  // A contradiction in any coordinate projection makes the whole domain
  // empty, even if that coordinate is functionally determined.
  if([...domains.values()].some(intervals=>!intervals.length))
    return {kind:"exhaustive",examinedCells:0,admittedCells:0,domainCells:0,...projectionEvidence};
  for(const p of independent){
    if(p.type==="bool"){cardinality*=2n;continue;}
    const size=domainSize(domains.get(p.name));
    if(size===undefined)finite=false;else cardinality*=size;
  }
  const exhaustive=finite&&cardinality<=BigInt(limit);
  const dimensions=independent.map(p=>p.type==="bool"?[false,true]:
    exhaustive?finiteValues(domains.get(p.name)):samples(domains.get(p.name),plan.literals,limit));
  let examinedCells=0,admittedCells=0;
  for(const row of (exhaustive?exhaustiveRows(dimensions):sampledRows(dimensions,limit))){
    examinedCells++;
    const env=new Map(independent.map((p,i)=>[p.name,row[i]]));
    for(const [name,value] of irrelevantValues)env.set(name,value);
    for(const {name,expression} of definitions)env.set(name,evaluateNative(expression,env,functions));
    // Restore declaration order for the existing positional witness ABI.
    const outcome=examine(new Map(parameters.map(p=>[p.name,env.get(p.name)])));
    if(outcome===undefined)continue;
    admittedCells++;
    if(outcome!==true)return {kind:"counterexample",examinedCells,admittedCells,outcome,
      ...(exhaustive?{domainCells:Number(cardinality)}:{}),...projectionEvidence};
  }
  if(exhaustive)return {kind:"exhaustive",examinedCells,admittedCells,domainCells:Number(cardinality),...projectionEvidence};
}

// --- Merged from src/native-formula-checker.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Optional transport/packing bridge. Boolean decomposition and arithmetic verdicts
// execute in GS; neither packing nor this wrapper is source/formula authentication.

export const formulaCheckerLimits=Object.freeze({...linearCheckerLimits,nodes:4096,edges:32768,
  branches:65536,steps:65536,maxInputCells:835596,maxWorkspaceCells:405543});
// Literal resource identities keep evaluator invalidation scoped to the exact
// GS dependency closure; a computed filename would force whole-tree hashing.
export const formulaCheckerSource=()=>
  readFileSync(new URL("./selfhost/linear-refutation.gs",import.meta.url),"utf8")+"\n"+
  readFileSync(new URL("./selfhost/linear-formula.gs",import.meta.url),"utf8");
export const formulaCheckerProgram=()=>compileNative(formulaCheckerSource());
export function compileFormulaCheckerWasm(program=formulaCheckerProgram()){
  return compileNativeRecordBuffer(program,{fields:[{base:0,stride:4,offset:0,kind:"s32"}],
    entries:["linear_formula_refutation"],relocatable:true,multiRegion:true,wordABI:true,preciseDomains:true});
}
class AdmissionError extends Error{
  constructor(status,message){super(message);this.name="FormulaCheckerAdmissionError";this.status=status;}
}
const reject=message=>{throw new AdmissionError("rejected",message);};
const outside=message=>{throw new AdmissionError("unknown",message);};
function integer(value,what){
  if(!Number.isSafeInteger(value)||value< -2147483648||value>2147483647)reject(`Invalid ${what}`);
  return value;
}
function coefficient(value){
  if(typeof value!=="bigint")reject("Expected an exact integer affine coefficient");
  if(value< -formulaCheckerLimits.coefficient||value>formulaCheckerLimits.coefficient)
    outside("Affine coefficient exceeds the declared native exact range");
  return Number(value);
}
function budgetValue(value=formulaCheckerLimits.defaultWork){
  integer(value,"work budget");
  if(value<0||value>formulaCheckerLimits.maxWork)reject("Invalid native formula work budget");
  return value;
}
export function formulaWorkspaceCells(width,nodes,edges,bools,maxRows){
  // This public geometry helper is not input admission. All dimensions are
  // validated by the caller and, independently, by the GS entry point.
  return 6+maxRows*(width+1)+32+17*nodes+2*bools+2*edges+1;
}

// Iterative topological serialization preserves shared object identity and child
// order, including separate Boolean nodes carrying the same name. No branch
// enumeration, truth simplification, sign normalization or proof checking here.
export function packLinearFormula(formula,parameters,certificate,{maxWork,maxRows}={}){
  const budget=budgetValue(maxWork);
  if(!Array.isArray(parameters))reject("Expected parameter declarations");
  if(parameters.length>formulaCheckerLimits.nodes+formulaCheckerLimits.width)outside("Too many parameter declarations");
  if(Array.from(parameters).some(p=>!p||!["int","bool"].includes(p.type)))
    reject("Expected integer/Boolean parameter declarations");
  const width=parameters.filter(p=>p.type==="int").length;
  if(width>formulaCheckerLimits.width)outside("Formula width exceeds native capacity");
  if(!certificate||certificate.schema!==linearRefutationSchema||!Array.isArray(certificate.branches))
    reject("Invalid linear-refutation-v2 certificate");
  if(certificate.branches.length>formulaCheckerLimits.branches)outside("Too many branch certificates");
  const proofs=certificate.branches.slice();
  const ids=new Map(),active=new Set(),snapshots=new Map(),nodes=[],edges=[],atoms=[],names=new Map();
  let totalEdges=0,totalAtomCells=0;
  function snapshot(object){
    if(!object||typeof object!=="object")reject("Invalid Boolean formula node");
    if(snapshots.has(object))return snapshots.get(object);
    if(snapshots.size>=formulaCheckerLimits.nodes)outside("Formula DAG exceeds native capacity");
    const kind=object.kind;let children=[],payload;
    switch(kind){
      case "bool":payload=object.value;if(typeof payload!=="boolean")reject("Invalid Boolean literal");break;
      case "boolean-variable":payload=object.name;if(typeof payload!=="string")reject("Invalid Boolean variable name");break;
      case "le":{
        const expr=object.expr,coeff=expr?.coeff;
        if(!Array.isArray(coeff)||coeff.length!==width)reject("Invalid affine row width");
        totalAtomCells+=width+1;
        if(totalAtomCells>formulaCheckerLimits.rowCells)outside("Formula atoms exceed native row capacity");
        payload=[...Array.from(coeff,coefficient),coefficient(expr.constant)];break;
      }
      case "not":children=[object.arg];break;
      case "and":case "or":{
        const args=object.args;
        if(!Array.isArray(args))reject("Invalid Boolean gate arguments");
        totalEdges+=args.length;
        if(totalEdges>formulaCheckerLimits.edges)outside("Formula edges exceed native capacity");
        children=args.slice();break;
      }
      default:reject("Unsupported Boolean formula node: "+String(kind));
    }
    const snap={kind,children,payload};snapshots.set(object,snap);return snap;
  }
  const stack=[{object:formula,next:0}];
  while(stack.length){
    const frame=stack[stack.length-1],{object}=frame,snap=snapshot(object);
    if(!active.has(object))active.add(object);
    if(frame.next<snap.children.length){
      const child=snap.children[frame.next++];
      if(ids.has(child))continue;
      if(active.has(child))reject("Cyclic Boolean formula DAG");
      snapshot(child);stack.push({object:child,next:0});continue;
    }
    let node;
    switch(snap.kind){
      case "bool":node=[0,snap.payload?1:0,0,0];break;
      case "boolean-variable":{
        if(!names.has(snap.payload))names.set(snap.payload,names.size);
        node=[1,names.get(snap.payload),0,0];break;
      }
      case "le":node=[2,atoms.length,0,0];atoms.push(snap.payload);break;
      case "not":node=[5,ids.get(snap.children[0]),0,0];break;
      default:{
        node=[snap.kind==="and"?3:4,edges.length,snap.children.length,0];
        for(const child of snap.children)edges.push(ids.get(child));
      }
    }
    ids.set(object,nodes.length);nodes.push(node);active.delete(object);stack.pop();
  }
  if(atoms.length*(width+1)>formulaCheckerLimits.rowCells)outside("Formula atoms exceed native row capacity");
  const descriptors=[],steps=[];let largestSteps=0;
  for(const proof of proofs){
    if(!proof||!Array.isArray(proof.steps))reject("Invalid branch refutation");
    if(proof.steps.length>formulaCheckerLimits.steps-steps.length)outside("Too many inference steps");
    const source=proof.steps.slice(),contradiction=integer(proof.contradiction,"contradiction row");
    if(contradiction<0||contradiction>=formulaCheckerLimits.rows)reject("Invalid contradiction row");
    if(steps.length+source.length>formulaCheckerLimits.steps)outside("Too many inference steps");
    descriptors.push([steps.length,source.length,contradiction,0]);
    largestSteps=Math.max(largestSteps,source.length);
    for(const instruction of source){
      if(!Array.isArray(instruction))reject("Invalid inference instruction");
      if(instruction[0]==="d"&&instruction.length===2)steps.push([0,integer(instruction[1],"row reference"),0,0]);
      else if(instruction[0]==="e"&&instruction.length===4)steps.push([1,integer(instruction[1],"positive reference"),
        integer(instruction[2],"negative reference"),integer(instruction[3],"pivot")]);
      else reject("Invalid inference instruction");
    }
  }
  maxRows=maxRows===undefined?atoms.length+largestSteps:integer(maxRows,"row capacity");
  if(maxRows<0)reject("Invalid row capacity");
  if(maxRows>formulaCheckerLimits.rows||maxRows*(width+1)>formulaCheckerLimits.rowCells)
    outside("Formula row arena exceeds native capacity");
  const count=12+4*nodes.length+edges.length+atoms.length*(width+1)+4*descriptors.length+4*steps.length;
  const input=new Int32Array(count);
  input.set([1,width,nodes.length,edges.length,names.size,ids.get(formula),atoms.length,
    descriptors.length,steps.length,maxRows,budget,0]);
  let at=12;
  for(const group of [nodes,[edges],atoms,descriptors,steps])for(const values of group){input.set(values,at);at+=values.length;}
  return {input,workspaceCells:formulaWorkspaceCells(width,nodes.length,edges.length,names.size,maxRows)};
}
export const encodeFormulaCheckerRequest=encodeLinearCheckerRequest;
const reasons={2:"Invalid formula or incomplete/invalid branch evidence",3:"Exact affine range exhausted",
  4:"Native formula capacity exhausted",5:"Native formula work budget exhausted"};
function failed(error){
  return {status:error instanceof AdmissionError?error.status:"unknown",reason:error.message,
    branches:0,steps:0,work:0,kernel:"gs-linear-formula-v1",scope:"integer-affine-formula"};
}
export function createNativeFormulaChecker(){
  const artifact=compileFormulaCheckerWasm(),memory=new WebAssembly.Memory({initial:1,maximum:formulaCheckerLimits.memoryPages});
  const module=new WebAssembly.Module(artifact.bytes),instance=new WebAssembly.Instance(module,{env:{memory}});
  const invoke=instance.exports.linear_formula_refutation$word;
  function checkEncoded(input,workspaceCells){
    try{
      if(!(input instanceof Int32Array)||!Number.isSafeInteger(workspaceCells)||workspaceCells<0)
        reject("Expected signed input cells and a nonnegative workspace length");
      if(input.length>formulaCheckerLimits.maxInputCells||workspaceCells>formulaCheckerLimits.maxWorkspaceCells)
        outside("Encoded formula request exceeds native capacity");
      const base=64,inputBase=Math.ceil((base+4*workspaceCells+64)/16)*16;
      const bytes=inputBase+4*input.length+64,pages=Math.ceil(bytes/65536);
      if(pages>formulaCheckerLimits.memoryPages)outside("Native formula memory capacity exhausted");
      if(bytes>memory.buffer.byteLength)memory.grow(pages-memory.buffer.byteLength/65536);
      const words=new Int32Array(memory.buffer);words.set(input,inputBase/4);
      invoke(workspaceCells,base,input.length,inputBase);
      const code=workspaceCells?words[base/4]:4;
      const m=6+Number(input[9])*(Number(input[1])+1);
      // Never expose stale counters for an invalid geometry or failed admission.
      const counters=code===1&&Number.isSafeInteger(m)&&m>=6&&m+32<=workspaceCells;
      const get=slot=>counters?words[base/4+m+slot]:0;
      return {status:code===1?"verified":code===2?"rejected":"unknown",code,
        ...(code===1?{}:{reason:reasons[code]??"No complete native formula verdict"}),
        branches:get(11),steps:workspaceCells>=6?words[base/4+1]:0,work:workspaceCells>=6?words[base/4+2]:0,
        metrics:{facts:get(17),splits:get(18),unitPropagations:get(19),booleanClosures:get(20),peakDepth:get(16),
          branchStateCopies:0},kernel:"gs-linear-formula-v1",scope:"integer-affine-formula"};
    }catch(error){return failed(error);}
  }
  function checkFormula(formula,parameters,certificate,options={}){
    try{
      const start=performance.now();
      if(options.maxBits!==undefined){
        if(!Number.isSafeInteger(options.maxBits)||options.maxBits<0)reject("Invalid coefficient bit budget");
        if(options.maxBits<31)outside("This native kernel requires its declared 31-bit stored coefficient budget");
      }
      if(options.timeoutMs!==undefined&&(!Number.isFinite(options.timeoutMs)||options.timeoutMs<0))
        reject("Invalid formula checking time budget");
      const packed=packLinearFormula(formula,parameters,certificate,options);
      if(options.timeoutMs!==undefined&&performance.now()-start>=options.timeoutMs)outside("Formula checking time budget exhausted");
      const result=checkEncoded(packed.input,packed.workspaceCells);
      if(options.timeoutMs!==undefined&&performance.now()-start>options.timeoutMs)outside("Formula checking time budget exhausted");
      return result;
    }catch(error){return failed(error);}
  }
  return Object.freeze({checkFormula,checkEncoded,
    stats:()=>({wasmBytes:artifact.bytes.length,memoryBytes:memory.buffer.byteLength,
      maxMemoryBytes:formulaCheckerLimits.memoryPages*65536})});
}
// Lazily initialized optional backend for the existing source-bound verifier.
// No compilation on default-host verification; no silent hosted fallback after
// native rejection or exhaustion. Request counters and facts are reset in GS.
let sharedFormulaChecker;
export function checkNativeFormulaRefutation(formula,parameters,certificate,options={}){
  try{
    const start=performance.now();
    if(options.timeoutMs!==undefined&&(!Number.isFinite(options.timeoutMs)||options.timeoutMs<0))
      reject("Invalid formula checking time budget");
    if(options.timeoutMs===0)outside("Formula checking time budget exhausted");
    sharedFormulaChecker??=createNativeFormulaChecker();
    const remaining=options.timeoutMs===undefined?undefined:options.timeoutMs-(performance.now()-start);
    if(remaining!==undefined&&remaining<=0)outside("Formula checker initialization exhausted the time budget");
    return sharedFormulaChecker.checkFormula(formula,parameters,certificate,{...options,
      ...(remaining===undefined?{}:{timeoutMs:remaining})});
  }catch(error){return failed(error);}
}

// --- merged from src/native-linear-checker-format.mjs (R8) ---
// Shared bounded wire geometry. Intentionally has no compiler/prover imports:
// loading either checker must not depend on cyclic ESM initialization order.
export const linearCheckerLimits=Object.freeze({coefficient:2147483647n,width:1024,
  rows:65536,rowCells:262144,maxWork:2000000,defaultWork:200000,memoryPages:128});

export function encodeLinearCheckerRequest(input,workspaceCells){
  if(!(input instanceof Int32Array)||!Number.isSafeInteger(workspaceCells)||workspaceCells<0)
    throw new TypeError("Expected signed cells and a nonnegative workspace length");
  const frame=Buffer.alloc(16+input.length*4);
  frame.writeBigUInt64LE(BigInt(workspaceCells));frame.writeBigUInt64LE(BigInt(input.length),8);
  input.forEach((value,i)=>frame.writeInt32LE(value,16+i*4));return frame;
}

// --- Merged from src/native-knowledge.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Knowledge of a mathematical formula, not of a source function. The
// ordered DAG encoding preserves checker branch order and sharing without
// allocation-specific node IDs. Sparse rows avoid serializing zeroes.

export const nativeKnowledgeSchema="gs-code/native-formula-knowledge-v2";
export const nativeTheoremSchema="gs-code/native-theorem-reference-v1";
const digest=value=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const atomSignature=row=>{
  const values=[];
  for(let i=0;i<row.a.length;i++)if(row.a[i]!==0n)values.push(i,row.a[i].toString());
  return JSON.stringify(values);
};
const theoremAnchor=(parameters,signature)=>digest([nativeTheoremSchema,"row",parameters.map(p=>p.type),signature]);

// Translation is shared by positional and permutation-independent
// identities. Both operate on exact sparse integer coefficients.
function translateNodes(nodes,width,weighted=false){
  // Choose a deterministic integer origin in each connected component
  // of the unit-difference constraints. A tree edge fixes one relative
  // coordinate. The distinguished zero vertex anchors absolute bounds.
  // Traversal order depends only on coefficient support, not constants.
  // For x = y + offset, every atom a*x+c <= 0 becomes
  // a*y+(c+a*offset) <= 0. No atom or Boolean edge is removed.
  const edges=Array.from({length:width+1},()=>[]);
  const add=(from,to,delta)=>{
    edges[from].push([to,delta]);edges[to].push([from,-delta]);
  };
  // For a*u+b*v+c <= 0, choose v's integer origin after u's
  // origin is known. Floor commutes with an integral translation of v.
  // The remainder stays in the resulting atom; no rounding of the
  // original obligation or scaling of an inequality is performed.
  const floorDivide=(n,d)=>{
    if(d<0n){n=-n;d=-d;}
    const q=n/d;
    return n<0n&&n%d!==0n?q-1n:q;
  };
  const weightedEdge=(from,to,a,b,c)=>{
    edges[from].push([to,c,a,b]);
    if(from!==width)edges[to].push([from,c,b,a]);
  };
  for(const row of nodes){
    if(row[0]!=="l")continue;
    const values=row[1];
    if(values[0].length>2048)return undefined;
    const constant=BigInt(values[0]);
    if(weighted){
      if(values.length===3||values.length===5){
        if(values[2].length>2048||values[4]?.length>2048)return undefined;
        const a=BigInt(values[2]);
        if(values.length===3)weightedEdge(width,values[1],0n,a,constant);
        else weightedEdge(values[1],values[3],a,BigInt(values[4]),constant);
      }
    }else if(values.length===3&&(values[2]==="1"||values[2]==="-1"))
      add(width,values[1],values[2]==="1"?-constant:constant);
    else if(values.length===5&&
      (values[2]==="1"&&values[4]==="-1"||values[2]==="-1"&&values[4]==="1")){
      const positive=values[2]==="1"?values[1]:values[3];
      const negative=values[2]==="-1"?values[1]:values[3];
      add(negative,positive,-constant);
    }
  }
  const offsets=Array(width+1);
  function anchor(root){
    if(offsets[root]!==undefined)return true;
    offsets[root]=0n;
    const queue=[root];
    for(let i=0;i<queue.length;i++){
      const from=queue[i];
      for(const [to,delta,a,b] of edges[from])if(offsets[to]===undefined){
        offsets[to]=weighted?floorDivide(-delta-a*offsets[from],b):offsets[from]+delta;
        if(offsets[to].toString().length>4096)return false;
        queue.push(to);
      }
    }
    return true;
  }
  if(!anchor(width))return undefined;
  for(let i=0;i<width;i++)if(!anchor(i))return undefined;
  offsets.pop();
  if(offsets.some(v=>v!==0n)){
    let translatedCharacters=0;
    for(const row of nodes){
      if(row[0]!=="l")continue;
      const values=row[1];let constant=BigInt(values[0]);
      for(let i=1;i<values.length;i+=2){
        if(values[i+1].length>2048)return undefined;
        constant+=BigInt(values[i+1])*offsets[values[i]];
      }
      values[0]=constant.toString();
      translatedCharacters+=values[0].length;
      if(translatedCharacters>131072)return undefined;
    }
  }
  return offsets;
}
const canonicalFormulaSchema="gs-code/theorem-canonical-formula-v2";
function orderedCanonicalFormula(nodes,constants,root){
  // Column profiles are the complete signed coefficient incidence in
  // ordered atom occurrences. Equal profiles are interchangeable, so
  // sorting them is a canonical labeling without graph search.
  const profiles=new Map(),boolIds=new Map(),booleans=[];
  for(let i=0;i<nodes.length;i++){
    const row=nodes[i];
    if(row[0]==="v"&&!boolIds.has(row[1])){
      boolIds.set(row[1],booleans.length);booleans.push(row[1]);
    }
    if(row[0]!=="l")continue;
    const values=row[1];
    for(let j=1;j<values.length;j+=2){
      const column=values[j];
      if(!profiles.has(column))profiles.set(column,[]);
      profiles.get(column).push(i,values[j+1]);
    }
  }
  const columns=[...profiles].map(([column,profile])=>[column,JSON.stringify(profile)])
    .sort((a,b)=>a[1]<b[1]?-1:a[1]>b[1]?1:a[0]-b[0]).map(([column])=>column);
  const positions=new Map(columns.map((column,i)=>[column,i]));
  const normalized=nodes.map((row,i)=>{
    if(row[0]==="v")return ["v",boolIds.get(row[1])];
    if(row[0]!=="l")return row;
    const values=row[1],pairs=[];
    for(let j=1;j<values.length;j+=2)pairs.push([positions.get(values[j]),values[j+1]]);
    pairs.sort((a,b)=>a[0]-b[0]);
    return ["l",[constants[i],...pairs.flat()]];
  });
  const offsets=translateNodes(normalized,columns.length,true);
  if(!offsets)return;
  const key=digest([canonicalFormulaSchema,linearRefutationSchema,columns.length,booleans.length,normalized,root]);
  return {key,columns,booleans,offsets};
}
export function nativeFormulaIdentity(formula,parameters,{canonical=false}={}){
  if(formula.kind==="bool")return undefined;
  const positions=new Map(parameters.map((p,i)=>[p.name,i]));
  const width=parameters.filter(p=>p.type==="int").length;
  const nodes=[],ids=new Map(),stack=[[formula,false]];
  let work=0,weight=0,characters=0;
  while(stack.length){
    if(++work>8192)return undefined;
    const [node,ready]=stack.pop();
    if(ids.has(node))continue;
    const children=node.kind==="not"?[node.arg]:
      node.kind==="and"||node.kind==="or"?node.args:[];
    if(!ready&&children.length){
      stack.push([node,true]);
      for(let i=children.length-1;i>=0;i--)if(!ids.has(children[i]))stack.push([children[i],false]);
      continue;
    }
    let row;
    switch(node.kind){
      case "bool":row=["b",node.value];weight++;break;
      case "boolean-variable":{
        const i=positions.get(node.name);
        if(i===undefined||parameters[i].type!=="bool")return undefined;
        row=["v",i];weight++;break;
      }
      case "le":{
        const {coeff,constant}=node.expr;
        if(!Array.isArray(coeff)||coeff.length!==width||width>512||typeof constant!=="bigint")return undefined;
        const values=[constant.toString()];
        characters+=values[0].length;
        for(let i=0;i<coeff.length;i++){
          const value=coeff[i];
          if(typeof value!=="bigint")return undefined;
          if(value===0n)continue;
          const encoded=value.toString();
          characters+=encoded.length+8;
          if(characters>131072)return undefined;
          values.push(i,encoded);
        }
        if(characters>131072)return undefined;
        row=["l",values];weight+=width+1;break;
      }
      case "not":case "and":case "or":
        row=[node.kind,...children.map(c=>ids.get(c))];weight+=children.length+1;break;
      default:return undefined;
    }
    if(nodes.length>=4096||weight>32768)return undefined;
    ids.set(node,nodes.length);nodes.push(row);
  }
  // Trivial proof search is normally cheaper than a second memo lookup.
  if(weight<128)return undefined;
  const originalConstants=canonical?nodes.map(row=>row[0]==="l"?row[1][0]:undefined):undefined;
  const offsets=translateNodes(nodes,width);
  if(!offsets)return undefined;
  const types=parameters.map(p=>p.type);
  const key=digest([nativeKnowledgeSchema,linearRefutationSchema,types,nodes,ids.get(formula)]);
  // Constants do not participate in this secondary lookup identity.
  // A matching family is only a candidate, never an equivalence claim.
  let shape,canonicalIdentity,canonicalReady=false;
  return {key,offsets,weight,get canonical(){
    if(!canonical)return undefined;
    if(!canonicalReady){
      canonicalReady=true;
      canonicalIdentity=orderedCanonicalFormula(nodes,originalConstants,ids.get(formula));
    }
    return canonicalIdentity;
  },branching:nodes.some(row=>row[0]==="or"||row[0]==="not"&&nodes[row[1]][0]==="and"),get shape(){
    return shape??=digest([nativeTheoremSchema,"shape",types,nodes.map(row=>row[0]==="l"?["l",row[1].slice(1)]:row),ids.get(formula)]);
  }};
}
export function nativeFormulaKey(formula,parameters){return nativeFormulaIdentity(formula,parameters)?.key;}

export function nativeFormulaEvidence(result,parameters,identity){
  if(result.status==="unsat"&&result.certificate)return {schema:nativeKnowledgeSchema,status:"unsat",certificate:result.certificate};
  if(result.status==="sat"){
    let i=0;
    return {schema:nativeKnowledgeSchema,status:"sat",
      witness:parameters.map(p=>p.type==="int"?
        String(result.values.get(p.name)-(identity?.offsets[i++]??0n)):result.values.get(p.name))};
  }
}
function witnessValues(evidence,parameters,identity){
  if(!Array.isArray(evidence.witness)||evidence.witness.length!==parameters.length)return;
  const values=new Map();let index=0;
  for(let i=0;i<parameters.length;i++){
    const p=parameters[i],v=evidence.witness[i];
    if(p.type==="bool"&&typeof v==="boolean")values.set(p.name,v);
    else if(p.type==="int"&&typeof v==="string"&&v.length<=19730&&/^-?(0|[1-9][0-9]*)$/.test(v))values.set(p.name,BigInt(v)+(identity?.offsets[index++]??0n));
    else return;
  }
  return values;
}
function satisfies(formula,parameters,values,{timeoutMs=2000,maxWork=200000}={}){
  const ints=parameters.filter(p=>p.type==="int").map(p=>values.get(p.name));
  const memo=new Map(),stack=[[formula,false]];
  let work=0;const deadline=performance.now()+timeoutMs;
  while(stack.length){
    if(++work>maxWork||performance.now()>deadline)return false;
    const [node,ready]=stack.pop();
    if(memo.has(node))continue;
    const children=node.kind==="not"?[node.arg]:node.kind==="and"||node.kind==="or"?node.args:[];
    if(!ready&&children.length){
      stack.push([node,true]);
      for(const child of children)if(!memo.has(child))stack.push([child,false]);
      continue;
    }
    let value;
    switch(node.kind){
      case "bool":value=node.value;break;
      case "boolean-variable":value=values.get(node.name);break;
      case "le":{
        const {coeff,constant}=node.expr;
        if(coeff.length!==ints.length)return false;
        let sum=constant;
        for(let i=0;i<coeff.length;i++){
          if(++work>maxWork)return false;
          if(coeff[i]!==0n)sum+=coeff[i]*ints[i];
        }
        value=sum<=0n;break;
      }
      case "not":value=!memo.get(node.arg);break;
      case "and":value=children.every(c=>memo.get(c));break;
      case "or":value=children.some(c=>memo.get(c));break;
      default:return false;
    }
    if(typeof value!=="boolean")return false;
    memo.set(node,value);
  }
  return memo.get(formula)===true;
}

// The original formula evidence remains in its original coordinate
// system. A canonical alias carries only the transport metadata (or
// a compact canonical witness), never a duplicate proof record.
export function nativeCanonicalFormulaEvidence(result,parameters,identity){
  const canonical=identity?.canonical;
  if(!canonical)return;
  const {key,columns,booleans,offsets}=canonical;
  if(result.status==="unsat"&&result.certificate)return {key,columns};
  if(result.status==="sat"){
    const ints=parameters.filter(p=>p.type==="int");
    return {key,witness:[
      ...columns.map((column,i)=>String(result.values.get(ints[column].name)-offsets[i])),
      ...booleans.map(position=>result.values.get(parameters[position].name))
    ]};
  }
}
export function reuseNativeCanonicalFormula(formula,parameters,evidence,identity,options){
  const canonical=identity?.canonical,source=evidence?.canonicalFormula;
  if(!canonical||source?.key!==canonical.key||evidence.schema!==nativeKnowledgeSchema)return;
  if(evidence.status==="unsat"){
    if(!Array.isArray(source.columns)||source.columns.length!==canonical.columns.length||
      evidence.certificate?.schema!==linearRefutationSchema||!Array.isArray(evidence.certificate.branches))return;
    const mapping=new Map();
    for(let i=0;i<source.columns.length;i++){
      const column=source.columns[i];
      if(!Number.isSafeInteger(column)||column<0||mapping.has(column))return;
      mapping.set(column,canonical.columns[i]);
    }
    const branches=[];
    for(const branch of evidence.certificate.branches){
      if(!Array.isArray(branch?.steps))return;
      const steps=[];
      for(const step of branch.steps){
        if(!Array.isArray(step))return;
        if(step[0]==="d"&&step.length===2)steps.push(step);
        else if(step[0]==="e"&&step.length===4&&mapping.has(step[3]))steps.push(["e",step[1],step[2],mapping.get(step[3])]);
        else return;
      }
      branches.push({steps,contradiction:branch.contradiction});
    }
    const certificate={schema:linearRefutationSchema,branches};
    if(checkLinearRefutation(formula,parameters,certificate,options).status==="verified")return {status:"unsat",certificate};
  }else if(evidence.status==="sat"){
    const {columns,booleans,offsets}=canonical;
    if(!Array.isArray(source.witness)||source.witness.length!==columns.length+booleans.length)return;
    const ints=parameters.filter(p=>p.type==="int");
    const values=new Map(parameters.map(p=>[p.name,p.type==="int"?0n:false]));
    for(let i=0;i<columns.length;i++){
      const value=source.witness[i];
      if(typeof value!=="string"||value.length>19730||!/^[-]?(0|[1-9][0-9]*)$/.test(value))return;
      values.set(ints[columns[i]].name,BigInt(value)+offsets[i]);
    }
    for(let i=0;i<booleans.length;i++){
      const value=source.witness[columns.length+i];
      if(typeof value!=="boolean")return;
      values.set(parameters[booleans[i]].name,value);
    }
    if(satisfies(formula,parameters,values,options))return {status:"sat",values};
  }
}

// A verified key identifies the ordered Boolean DAG modulo an exact
// integer translation. Refutation steps commute with that translation:
// elimination is linear; gcd division changes floor(b/d) by the integer
// (a/d)*offset; a contradiction has zero coefficients and is unchanged.
// A satisfying assignment is translated back into the current coordinates.
// Disk evidence still requires independent checking on first use.
export function reuseNativeFormula(formula,parameters,evidence,{verified=false,identity,...options}={}){
  if(evidence?.schema!==nativeKnowledgeSchema)return;
  if(evidence.status==="unsat"){
    if(!verified&&checkLinearRefutation(formula,parameters,evidence.certificate,options).status!=="verified")return;
    return {status:"unsat",certificate:evidence.certificate};
  }
  if(evidence.status==="sat"){
    const values=witnessValues(evidence,parameters,identity);
    if(values&&(verified||satisfies(formula,parameters,values,options)))return {status:"sat",values};
  }
}


// A theorem core is a compact row-interface for an existing derivation.
// It contains no premise bounds: the new proof uses only the actual rows
// of the new obligation. Selecting the tightest matching row can even
// strengthen a derivation when an additional premise has been supplied.
function boundedBranches(formula,{maxWork=24000,timeoutMs=100}={}){
  let work=0;const deadline=performance.now()+timeoutMs;
  const tick=(cost=1)=>{work+=cost;if(work>maxWork||performance.now()>deadline)throw new Error("Theorem transfer budget exhausted");};
  return {branches:linearBranches(formula,tick),tick};
}
function coreForRows(rows,parameters,proof,tick,abstraction,canonical){
  const inputCount=rows.length;
  if(!inputCount||inputCount>256||!Array.isArray(proof?.steps)||proof.steps.length>2048)return;
  const needed=new Set();
  const use=index=>{
    if(!Number.isSafeInteger(index)||index<0)throw new Error("Invalid theorem input");
    if(index<inputCount)needed.add(index);
  };
  for(const step of proof.steps){
    tick();use(step[1]);if(step[0]==="e")use(step[2]);
  }
  use(proof.contradiction);
  if(!needed.size)return;
  const inputs=[...needed].sort((a,b)=>a-b).map(i=>{
    tick(rows[i].a.length+1);return [i,atomSignature(rows[i])];
  });
  const anchor=theoremAnchor(parameters,inputs.map(([,signature])=>signature).sort()[0]);
  const tree=canonical?canonicalNativeCore(inputs,tick):undefined;
  const pattern=abstraction?nativePatternAnchor(inputs,tick):undefined;
  return {inputCount,inputs,anchor,...(pattern?{pattern}:{}),...(tree?{canonical:tree}:{})};
}
export function nativeTheoremCores(formula,parameters,certificate,options){
  if(certificate?.schema!==linearRefutationSchema||!Array.isArray(certificate.branches)||
    !certificate.branches.length||certificate.branches.length>32)return [];
  try{
    const {branches,tick}=boundedBranches(formula,options),cores=[];
    let i=0;
    for(const branch of branches){
      if(i>=certificate.branches.length)return [];
      const core=coreForRows(branch.rows,parameters,certificate.branches[i],tick,options?.abstraction!==false,options?.canonical===true);
      if(core)cores.push({...core,branch:i});
      i++;
    }
    return i===certificate.branches.length?cores:[];
  }catch{return [];}
}
export function nativeTheoremCore(formula,parameters,certificate,options){
  if(certificate?.branches?.length!==1)return;
  const core=nativeTheoremCores(formula,parameters,certificate,options)[0];
  if(core){const {branch,...rest}=core;return rest;}
}
function rowIndex(rows,tick){
  const best=new Map();
  for(let i=0;i<rows.length;i++){
    tick(rows[i].a.length+1);
    const signature=atomSignature(rows[i]),previous=best.get(signature);
    if(previous===undefined||rows[i].b<rows[previous].b)best.set(signature,i);
  }
  return best;
}
export function nativeTheoremAnchors(formula,parameters,options){
  try{
    const {branches,tick}=boundedBranches(formula,options),first=branches.next();
    if(first.done)return [];
    return [...rowIndex(first.value.rows,tick).keys()].sort().slice(0,6).map(signature=>theoremAnchor(parameters,signature));
  }catch{return [];}
}
function remapBranchCore(rows,best,core,proof,tick,embedding){
  if(!core||!Number.isSafeInteger(core.inputCount)||core.inputCount<1||core.inputCount>256||
    !Array.isArray(core.inputs)||!core.inputs.length||core.inputs.length>core.inputCount||
    !Array.isArray(proof?.steps)||proof.steps.length>2048)return;
  const inputs=new Map();
  for(const input of core.inputs){
    tick();
    if(!Array.isArray(input)||input.length!==2||!Number.isSafeInteger(input[0])||
      input[0]<0||input[0]>=core.inputCount||typeof input[1]!=="string"||inputs.has(input[0]))return;
    const index=embedding?embedding.inputs.get(input[0]):best.get(input[1]);
    if(index===undefined)return;
    inputs.set(input[0],index);
  }
  function reference(id,steps){
    if(!Number.isSafeInteger(id)||id<0)return undefined;
    if(id<core.inputCount)return inputs.get(id);
    if(id-core.inputCount>=steps)return undefined;
    return rows.length+id-core.inputCount;
  }
  const steps=[];
  for(const step of proof.steps){
    tick();
    if(!Array.isArray(step))return;
    const first=reference(step[1],steps.length);
    if(first===undefined)return;
    if(step[0]==="d"&&step.length===2)steps.push(["d",first]);
    else if(step[0]==="e"&&step.length===4){
      const second=reference(step[2],steps.length);
      if(second===undefined)return;
      const pivot=embedding?embedding.columns.get(step[3]):step[3];
      if(pivot===undefined)return;
      steps.push(["e",first,second,pivot]);
    }else return;
  }
  const contradiction=reference(proof.contradiction,steps.length);
  if(contradiction===undefined)return;
  return {steps,contradiction};
}
function remapCore(formula,core,proof,options){
  const result=[];
  const {branches,tick}=boundedBranches(formula,options);
  for(const branch of branches){
    if(result.length>=64)return;
    const remapped=remapBranchCore(branch.rows,rowIndex(branch.rows,tick),core,proof,tick);
    if(!remapped)return;
    result.push(remapped);
  }
  return {schema:linearRefutationSchema,branches:result};
}
// Build candidates lazily from each actual Boolean branch. A bounded
// alias lookup can retrieve different learned derivations for different
// branches. The native solver independently checks every candidate.
export function createNativeBranchCandidates(parameters,lookup,{timeoutMs=100,maxWork=48000,abstraction=false,canonical=false}={}){
  const deadline=performance.now()+timeoutMs;
  let work=0,branches=0,references=0;
  const loaded=new Map(),known=new Map(),origins=new WeakMap();
  const tick=(cost=1)=>{
    work+=cost;if(work>maxWork||performance.now()>deadline)throw new Error("Branch transfer budget exhausted");
  };
  function* candidates(rows){
    if(++branches>64||work>maxWork||performance.now()>deadline)return;
    try{
      const best=rowIndex(rows,tick),seen=new Set(),abstractSeen=new Set();
      let attempts=0;
      const load=alias=>{
        if(!loaded.has(alias)){
          if(loaded.size>=24||references>=16)return [];
          const values=lookup(alias,16-references);
          loaded.set(alias,values);references+=values.length;
          for(const [reference,value] of values)known.set(reference,value);
        }
        return loaded.get(alias);
      };
      function* offer(reference,value){
        if(seen.has(reference)||value?.schema!==nativeKnowledgeSchema||value.status!=="unsat")return;
        seen.add(reference);
        const cores=Array.isArray(value.cores)?value.cores:
          value.core?[{...value.core,branch:0}]:[];
        for(const core of cores.slice(0,32)){
          tick();
          if(attempts>=6)return;
          const proof=value.certificate?.branches?.[core.branch];
          const remapped=remapBranchCore(rows,best,core,proof,tick);
          if(remapped){attempts++;origins.set(remapped,{reference,single:!!value.core&&!value.cores});yield remapped;}
        }
      }
      for(const [reference,value] of known){yield* offer(reference,value);if(attempts>=6)return;}
      if(canonical){
        // A complete connected tree can be placed directly. This path
        // never enumerates alternative variable assignments.
        for(const component of canonicalNativeBranch(best,tick)){
          for(const [reference,value] of load(component.key)){
            if(value?.schema!==nativeKnowledgeSchema||value.status!=="unsat")continue;
            const cores=Array.isArray(value.cores)?value.cores:
              value.core?[{...value.core,branch:0}]:[];
            for(const core of cores.slice(0,32)){
              if(attempts>=6)return;
              const embedding=canonicalNativeEmbedding(core.canonical,component,tick);
              if(!embedding)continue;
              const proof=value.certificate?.branches?.[core.branch];
              const remapped=remapBranchCore(rows,best,core,proof,tick,embedding);
              if(remapped){
                attempts++;origins.set(remapped,{reference,single:!!value.core&&!value.cores,abstract:true,canonical:true});
                yield remapped;
              }
            }
          }
        }
      }
      for(const signature of [...best.keys()].sort().slice(0,6)){
        const alias=theoremAnchor(parameters,signature);
        for(const [reference,value] of load(alias)){
          yield* offer(reference,value);if(attempts>=6)return;
        }
      }
      if(!abstraction)return;
      let patternIndex;
      const patterns=()=>patternIndex??=createNativePatternIndex(best,tick);
      function* offerAbstract(reference,value){
        if(abstractSeen.has(reference)||value?.schema!==nativeKnowledgeSchema||value.status!=="unsat")return;
        abstractSeen.add(reference);
        const cores=Array.isArray(value.cores)?value.cores:value.core?[{...value.core,branch:0}]:[];
        for(const core of cores.slice(0,32)){
          if(!core.pattern)continue;
          tick();
          const proof=value.certificate?.branches?.[core.branch];
          for(const embedding of nativePatternEmbeddings(patterns(),core,tick)){
            if(attempts>=6)return;
            // The original positional candidate was already offered.
            if(seen.has(reference)&&[...embedding.columns].every(([from,to])=>from===to))continue;
            const remapped=remapBranchCore(rows,best,core,proof,tick,embedding);
            if(remapped){
              attempts++;
              origins.set(remapped,{reference,single:!!value.core&&!value.cores,abstract:true});
              yield remapped;
            }
          }
        }
      }
      for(const [reference,value] of known){
        yield* offerAbstract(reference,value);if(attempts>=6)return;
      }
      for(const alias of patterns().anchors()){
        for(const [reference,value] of load(alias)){
          yield* offerAbstract(reference,value);if(attempts>=6)return;
        }
      }
    }catch{
      // Bad speculative evidence or budget exhaustion cannot obstruct
      // ordinary search of any remaining branch.
    }
  }
  candidates.origin=proof=>origins.get(proof);
  return candidates;
}
export function transferNativeTheorem(formula,parameters,evidence,{sameShape=false,allowCore=true,timeoutMs=2000}={}){
  if(evidence?.schema!==nativeKnowledgeSchema||evidence.status!=="unsat")return;
  const options={timeoutMs:Math.min(timeoutMs,100),maxWork:100000};
  // The trusted checker, not the index or signature, decides transfer.
  if(sameShape&&checkLinearRefutation(formula,parameters,evidence.certificate,options).status==="verified")
    return {status:"unsat",certificate:evidence.certificate,method:"shape"};
  if(!allowCore||evidence.certificate?.branches?.length!==1)return;
  try{
    const certificate=remapCore(formula,evidence.core,evidence.certificate.branches[0],{timeoutMs:options.timeoutMs});
    if(certificate&&checkLinearRefutation(formula,parameters,certificate,options).status==="verified")
      return {status:"unsat",certificate,method:"core"};
  }catch{}
}

// --- Merged from src/native-knowledge.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Sparse coefficient-incidence patterns for transporting an integer
// derivation into a different variable space. Patterns are retrieval and
// matching hints only; the existing certificate kernel checks the result.
const schema="gs-code/theorem-incidence-v1";
const _r12g1_digest=value=>createHash("sha256").update(JSON.stringify([schema,value])).digest("hex");
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function sparseTheoremRow(signature){
  const flat=JSON.parse(signature),pairs=[];
  if(!Array.isArray(flat)||flat.length%2||flat.length>128)throw new Error("Invalid sparse theorem row");
  let last=-1;
  for(let i=0;i<flat.length;i+=2){
    const index=flat[i],coefficient=flat[i+1];
    if(!Number.isSafeInteger(index)||index<=last||index>=512||
      typeof coefficient!=="string"||coefficient.length>2048||!/^[-]?[1-9][0-9]*$/.test(coefficient))
      throw new Error("Invalid sparse theorem column");
    last=index;pairs.push([index,coefficient]);
  }
  return pairs;
}
const rowShape=pairs=>JSON.stringify(pairs.map(p=>p[1]).sort(cmp));
function pairShape(left,right){
  const columns=new Map(left.map(([i,v])=>[i,[v,"0"]]));
  for(const [i,v] of right){
    if(columns.has(i))columns.get(i)[1]=v;
    else columns.set(i,["0",v]);
  }
  const a=[...columns.values()].map(v=>JSON.stringify(v)).sort(cmp);
  const b=[...columns.values()].map(([x,y])=>JSON.stringify([y,x])).sort(cmp);
  const x=JSON.stringify(a),y=JSON.stringify(b);
  return x<y?x:y;
}
// A pair motif records incidence, signs and exact coefficients but not
// source column numbers, bounds, ambient dimension or row ordering.
function motifs(rows,tick){
  const incidence=new Map(),result=new Set(),seen=new Set();
  for(let i=0;i<rows.length;i++){
    for(const [column] of rows[i]){
      tick();
      const prior=incidence.get(column)??[];
      for(const j of prior){
        tick();
        const key=i*rows.length+j;
        if(seen.has(key))continue;
        seen.add(key);tick(rows[i].length+rows[j].length);
        result.add(pairShape(rows[i],rows[j]));
      }
      prior.push(i);incidence.set(column,prior);
    }
  }
  return [...result].sort(cmp);
}
export function nativePatternAnchor(inputs,tick){
  try{
    const rows=inputs.map(([,signature])=>sparseTheoremRow(signature));
    const keys=motifs(rows,tick);
    if(keys.length)return _r12g1_digest(["pair",keys[0]]);
    if(rows.length===1)return _r12g1_digest(["row",rowShape(rows[0])]);
  }catch{}
}
// One sparse representation and inverted column index per target
// branch, shared by all candidate cores. Motif retrieval is lazy.
export function createNativePatternIndex(best,tick){
  const rows=[],byShape=new Map(),byColumn=new Map();
  for(const [signature,id] of best){
    const pairs=sparseTheoremRow(signature),shape=rowShape(pairs);
    const target={id,pairs,columns:new Map(pairs)};
    rows.push(pairs);
    if(!byShape.has(shape))byShape.set(shape,[]);
    byShape.get(shape).push(target);
    for(const [column,value] of pairs){
      tick();
      const key=JSON.stringify([shape,column,value]);
      if(!byColumn.has(key))byColumn.set(key,[]);
      byColumn.get(key).push(target);
    }
  }
  let anchors;
  return {byShape,byColumn,anchors(){
    if(anchors)return anchors;
    const pairs=motifs(rows,tick).slice(0,8).map(key=>_r12g1_digest(["pair",key]));
    anchors=[...pairs,...[...byShape.keys()].map(key=>_r12g1_digest(["row",key]))].slice(0,10);
    return anchors;
  }};
}
// Find injective embeddings of the source coefficient-incidence graph.
// Bounds are intentionally not used as equivalence evidence. The target
// proof checker decides whether the mapped inequalities are sufficient.
export function* nativePatternEmbeddings(index,core,tick){
  if(!Array.isArray(core?.inputs)||!core.inputs.length||core.inputs.length>128)return;
  const {byShape,byColumn}=index;
  const source=core.inputs.map(input=>{
    if(!Array.isArray(input)||input.length!==2)throw new Error("Invalid theorem pattern");
    const [id,signature]=input,pairs=sparseTheoremRow(signature);
    const shape=rowShape(pairs);
    return {id,pairs,shape,choices:byShape.get(shape)??[]};
  });
  if(source.some(row=>!row.choices.length))return;
  const mapping=new Map(),used=new Set(),assigned=new Map(),pending=new Set(source);
  function compatible(row,target){
    tick(row.pairs.length+1);
    for(const [i,value] of row.pairs)
      if(mapping.has(i)&&target.columns.get(mapping.get(i))!==value)return false;
    return true;
  }
  function* bind(row,target,k=0){
    tick();
    if(k===row.pairs.length){yield true;return;}
    const [from,value]=row.pairs[k];
    if(mapping.has(from)){
      if(target.columns.get(mapping.get(from))===value)yield* bind(row,target,k+1);
      return;
    }
    for(const [to,coefficient] of target.pairs){
      tick();
      if(coefficient!==value||used.has(to))continue;
      mapping.set(from,to);used.add(to);
      try{yield* bind(row,target,k+1);}
      finally{mapping.delete(from);used.delete(to);}
    }
  }
  function* search(){
    tick();
    if(!pending.size){yield {inputs:new Map(assigned),columns:new Map(mapping)};return;}
    let selected,choices;
    // Fail first on the row with fewest currently compatible targets.
    // Prefer already-bound columns on ties to propagate connected paths.
    let bound=-1;
    for(const row of pending){
      tick(row.pairs.length+1);
      let candidates=row.choices,count=0;
      for(const [i,value] of row.pairs)if(mapping.has(i)){
        count++;
        const constrained=byColumn.get(JSON.stringify([row.shape,mapping.get(i),value]))??[];
        if(constrained.length<candidates.length)candidates=constrained;
      }
      if(!candidates.length)return;
      if(!selected||candidates.length<choices.length||candidates.length===choices.length&&count>bound){
        selected=row;choices=candidates;bound=count;
      }
      if(choices.length===1&&bound===selected.pairs.length)break;
    }
    pending.delete(selected);
    try{
      for(const target of choices){
        if(!compatible(selected,target))continue;
        for(const _ of bind(selected,target)){
          assigned.set(selected.id,target.id);
          try{yield* search();}finally{assigned.delete(selected.id);}
        }
      }
    }finally{pending.add(selected);}
  }
  yield* search();
}
