import { nativeDependencies, nativeFunctionTotal, validateNativeProgram, evaluateNativeEntries } from "./native-language.mjs";
import { isNativeInvocation, encodeNativeValue, nativeRecordValueObject, nativeGenericSequenceType, nativeSequenceElementType, persistentNativeSequenceValue, nativeCollectionAt } from "./native-values.mjs";
import { isNativeSequence, isNativePersistentSequence, isNativePersistentStorage, nativeProjectionNodeOwnership } from "./native-persistent-sequence.mjs";
import { createNativeSequenceObservations, visitNativeValueObjects, equalNativeObservationPayload } from "./native-read-observation.mjs";
import { countedFoldRecurrence } from "./native-recurrence-state.mjs";
import { evaluateNativeOwnedBatch } from "./native-owned-sequence.mjs";
import { nativeResources, nativeResourceClient, reserveNativeWorkspace, quoteNativeWorkspace } from "./native-resources.mjs";
import { createStorageOwnership } from "./native-storage-lifetime.mjs";
import { isNativeArithmeticRegion, createNativeIntegerBasis } from "./native-polynomial.mjs";
import { nativeFunctions as costModel } from "../scripts/legacy-archive/generated/native-optimization.mjs";
import { digest } from "./snapshot.mjs";
import { nativeComponentIndex } from "./native-components.mjs";
import { createNativeSequenceExecution } from "./native-sequence-demand.mjs";

// Typed identities for total computations. Source revisions, implementation
// identities and proof obligations describe different things. Only immutable
// compiler-owned code reaches this index.

const schema="gs-code/native-computation-v1";
const indexes=new WeakMap(),summaries=new WeakMap(),plans=new WeakMap();
const legacyIndexes=new WeakMap(),legacySummaries=new WeakMap();
class Exhausted extends Error {}

const forwards=fn=>fn.body.op==="call"&&fn.body.args.length===fn.parameters.length&&
  fn.body.args.every((a,i)=>a.op==="var"&&a.name===fn.parameters[i].name);

// Cheap necessary condition, never proof. Project integer polynomials into
// Z/(2^32) at one fixed point. Other operations deliberately lose information:
// commutative mixing also covers reversed comparisons and renamed callees.
// Collisions go to the full typed normal form, including the whole call DAG.
const projections=new WeakMap(),legacyProjections=new WeakMap();
function projection(e,legacy=false){
  const cache=legacy?legacyProjections:projections;
  if(cache.has(e))return cache.get(e);
  const value=project(e,legacy);cache.set(e,value);return value;
}
function project(e,legacy){
  const value=x=>projection(x,legacy);
  // Evaluate the decision quotient at one fixed Boolean valuation. Each
  // opaque positive predicate is true, its explicit complement false.
  // This is a necessary-condition bucket, never mathematical evidence.
  if(!legacy){
    if(e.op==="if")return value(e.args[value(e.args[0])?1:2]);
    if(e.type==="bool"){
      if(e.op==="literal")return Number(e.value);
      if(e.op==="and")return Number(!!value(e.args[0])&&!!value(e.args[1]));
      if(e.op==="or")return Number(!!value(e.args[0])||!!value(e.args[1]));
      if(e.op==="not")return Number(!value(e.args[0]));
      if((e.op==="eq"||e.op==="ne")&&e.args[0].type==="bool")
        return Number((value(e.args[0])===value(e.args[1]))===(e.op==="eq"));
      if(["ne","gte","lte"].includes(e.op)&&e.args[0].type==="int"&&e.args.every(isNativeArithmeticRegion))return 0;
      return 1;
    }
  }
  if(e.op==="var")return 3;
  if(e.op==="literal"){
    if(e.type!=="int")return e.type==="bool"?Number(e.value):e.value.length;
    return e.value.length<16?Number(e.value)|0:Number(BigInt.asIntN(32,BigInt(e.value)));
  }
  if(isNativeInvocation(e))return 7;
  switch(e.op){
    case "neg":return -value(e.args[0])|0;
    case "add":return value(e.args[0])+value(e.args[1])|0;
    case "sub":return value(e.args[0])-value(e.args[1])|0;
    case "mul":return Math.imul(value(e.args[0]),value(e.args[1]));
    default:{
      let sum=11;
      for(const arg of e.args)sum=sum+value(arg)|0;
      return sum;
    }
  }
}

// Exact scalar decision regions contain only total ring leaves, Boolean
// connectives and predicates on ring leaves. Treat different predicates as
// independent Boolean atoms (a stronger equality than on feasible inputs).
// Never erase a call, iteration or partial observation with this quotient.
function scalarDecisionRegion(root,eligible){
  if(eligible.has(root))return eligible.get(root);
  const e=root,children=e.args??[];
  let result;
  if(e.type==="int")result=isNativeArithmeticRegion(e)||
    e.op==="if"&&children.every(x=>scalarDecisionRegion(x,eligible));
  else if(e.type==="bool")result=e.op==="var"||e.op==="literal"||
    ["if","and","or","not"].includes(e.op)&&children.every(x=>scalarDecisionRegion(x,eligible))||
    ["eq","ne","lt","lte","gt","gte"].includes(e.op)&&children.every(isNativeArithmeticRegion)||
    ["eq","ne"].includes(e.op)&&children[0].type==="bool"&&children.every(x=>scalarDecisionRegion(x,eligible));
  else result=false;
  eligible.set(root,result);return result;
}
function scalarDecisionIdentity(root,encodeRaw,tick){
  let serial=0;
  const allocate=n=>({...n,id:++serial});
  const yes=allocate({kind:"boolean",value:true,encoded:["literal","bool",true]}),
    no=allocate({kind:"boolean",value:false,encoded:["literal","bool",false]});
  const {branch,ite}=createNativeDecisionGraph({yes,no,tick,allocate});
  const leaves=new Map(),memo=new WeakMap(),hashes=new Map();
  function leaf(encoded){
    const key=JSON.stringify(encoded);tick(1+Math.ceil(key.length/64));
    if(!leaves.has(key))leaves.set(key,allocate({kind:"leaf",encoded}));
    return leaves.get(key);
  }
  function atom(encoded){
    const key=JSON.stringify(encoded);tick(1+Math.ceil(key.length/64));
    return branch({key,encoded},yes,no);
  }
  function visit(e){
    if(memo.has(e))return memo.get(e);
    tick();let n;
    if(e.type==="int"&&isNativeArithmeticRegion(e))n=leaf(encodeRaw(e));
    else if(e.type==="bool"&&e.op==="literal")n=e.value?yes:no;
    else if(e.type==="bool"&&e.op==="var")n=atom(encodeRaw(e));
    else if(e.op==="if")n=ite(visit(e.args[0]),visit(e.args[1]),visit(e.args[2]));
    else if(e.op==="and")n=ite(visit(e.args[0]),visit(e.args[1]),no);
    else if(e.op==="or")n=ite(visit(e.args[0]),yes,visit(e.args[1]));
    else if(e.op==="not")n=ite(visit(e.args[0]),no,yes);
    else if(e.args[0].type==="bool"){
      const a=visit(e.args[0]),b=visit(e.args[1]);
      n=e.op==="eq"?ite(a,b,ite(b,no,yes)):ite(a,ite(b,no,yes),b);
    }else{
      // Use one atom for a predicate and its complement, and one order
      // orientation for equivalent comparisons.
      const op=e.op==="eq"||e.op==="ne"?"eq":"lt";
      const args=e.op==="gt"||e.op==="lte"?[e.args[1],e.args[0]]:e.args;
      n=atom(encodeRaw({...e,op,args}));
      if(["ne","gte","lte"].includes(e.op))n=ite(n,no,yes);
    }
    memo.set(e,n);return n;
  }
  function identity(n){
    if(hashes.has(n))return hashes.get(n);
    tick();
    const key=digest(JSON.stringify(n.kind==="branch"?
      ["decision",n.guard.encoded,identity(n.yes),identity(n.no)]:["terminal",n.encoded]));
    hashes.set(n,key);return key;
  }
  const n=visit(root);
  if(n.kind!=="branch")return n.encoded;
  if(n.yes===yes&&n.no===no)return n.guard.encoded;
  return ["ordered-scalar-decision-v1",root.type,identity(n)];
}

// Keep every call/iteration edge in the key. Total scalar ring and decision
// regions can normalize; all other observations retain their topology.
// A transparent forwarding edge is the sole exception. Its implementation
// is always chosen at a non-forwarding definition.
function describe(fn,dependencies,legacy){
  const body=fn.body;
  if(forwards(fn)){
    return Object.freeze({key:dependencies.get(body.callee),forward:true});
  }
  let work=0,operations=0,products=0,calls=0;
  const tick=(n=1)=>{if((work+=n)>20000)throw new Exhausted();};
  const slots=new Map(fn.parameters.map((p,i)=>[p.name,i]));
  const integers=fn.parameters.filter(p=>p.type==="int").map(p=>p.name);
  let basis;
  function count(e){
    tick();
    if(!e.args){
      if(e.op==="literal"&&typeof e.value==="string")tick(Math.ceil(e.value.length/16));
      return;
    }
    operations++;
    if(e.op==="mul")products++;
    if(isNativeInvocation(e))calls++;
    for(const child of e.args)count(child);
  }
  const eligible=new WeakMap();
  function encode(e){
    if(!legacy&&e.args&&scalarDecisionRegion(e,eligible)&&!isNativeArithmeticRegion(e))
      return scalarDecisionIdentity(e,encodeRaw,tick);
    return encodeRaw(e);
  }
  function encodeRaw(e){
    tick();
    if(isNativeArithmeticRegion(e)){
      basis??=createNativeIntegerBasis(integers,tick);
      const terms=basis.terms(basis.normalForm(e));
      return ["ring",terms.map(({powers,coefficient})=>[powers,coefficient.toString()])];
    }
    if(e.op==="var")return ["var",e.type,slots.get(e.name)];
    if(e.op==="literal")return ["literal",e.type,e.value];
    const args=e.args.map(encode);
    if(isNativeInvocation(e))return [e.op,e.type,dependencies.get(e.callee),args];
    let op=e.op;
    // Only eager, symmetric operands may trade places. Preserve control
    // flow, the argument order of calls and the order of collection steps.
    if(op==="gt"||op==="gte"){op=op==="gt"?"lt":"lte";args.reverse();}
    else if(op==="eq"||op==="ne"||op==="add"||op==="mul"){
      const left=JSON.stringify(args[0]),right=JSON.stringify(args[1]);
      tick(Math.ceil((left.length+right.length)/64));
      if(left>right)args.reverse();
    }
    return [op,e.type,args];
  }
  count(body);
  const key=digest(JSON.stringify([schema,fn.parameters.map(p=>p.type),fn.resultType,encode(body)]));
  const cost=costModel.arithmetic_cost(BigInt(operations-products-calls),BigInt(products),0n,BigInt(calls));
  return Object.freeze({key,forward:false,cost,operations:BigInt(operations)});
}

// Cache on the declaration and the *current* transitive callee keys. A
// structurally reused caller can acquire a partial callee in a later edit.
export function nativeComputationIndex(input,{legacyDecisionIdentity=false}={}){
  const program=validateNativeProgram(input);
  const indexCache=legacyDecisionIdentity?legacyIndexes:indexes,
    summaryCache=legacyDecisionIdentity?legacySummaries:summaries;
  if(indexCache.has(program))return indexCache.get(program);
  const source=new Map(program.functions.map(f=>[f.name,f])),current=new Map();
  function get(name){
    if(current.has(name))return current.get(name);
    const fn=source.get(name);
    if(!nativeFunctionTotal(program,name)){current.set(name,undefined);return;}
    const dependencies=new Map();
    for(const dep of nativeDependencies(fn)){
      const child=get(dep);
      if(!child){current.set(name,undefined);return;}
      dependencies.set(dep,child.key);
    }
    let entry=summaryCache.get(fn);
    if(!entry||[...dependencies].some(([dep,key])=>entry.dependencies.get(dep)!==key)){
      let value;
      try{value=describe(fn,dependencies,legacyDecisionIdentity);}
      catch(error){
        if(!(error instanceof Exhausted))throw error;
        // A wider quotient must not displace an already affordable
        // structural identity when its decision graph is expensive.
        if(!legacyDecisionIdentity)try{value=describe(fn,dependencies,true);}
        catch(fallback){if(!(fallback instanceof Exhausted))throw fallback;}
      }
      entry={dependencies,value};summaryCache.set(fn,entry);
    }
    current.set(name,entry.value);
    return entry.value;
  }
  const buckets=new Map();
  function bucket(name){
    if(!nativeFunctionTotal(program,name))return;
    if(!buckets.has(name)){
      const fn=source.get(name);
      buckets.set(name,forwards(fn)?bucket(fn.body.callee):
        fn.resultType+":"+fn.parameters.length+":"+projection(fn.body,legacyDecisionIdentity));
    }
    return buckets.get(name);
  }
  const index=Object.freeze({get,bucket});
  indexCache.set(program,index);return index;
}

export function nativeImplementationPlan(input){
  const program=validateNativeProgram(input);
  if(plans.has(program))return plans.get(program);
  const index=nativeComputationIndex(program),best=new Map(),aliases=new Map(),changes=[];
  const seen=new Set(),repeated=new Set();
  for(const fn of program.functions){
    const bucket=index.bucket(fn.name);
    if(bucket===undefined)continue;
    if(seen.has(bucket))repeated.add(bucket);
    else seen.add(bucket);
  }
  const candidates=program.functions.filter(f=>repeated.has(index.bucket(f.name)));
  for(const fn of candidates){
    const candidate=index.get(fn.name);
    if(!candidate||candidate.forward)continue;
    const known=best.get(candidate.key);
    if(!known||costModel.prefer_implementation(candidate.cost,candidate.operations,known.cost,known.operations))
      best.set(candidate.key,{name:fn.name,cost:candidate.cost,operations:candidate.operations});
  }
  for(const fn of candidates){
    const component=index.get(fn.name);
    if(!component)continue;
    const implementation=best.get(component.key).name;
    if(implementation===fn.name)continue;
    aliases.set(fn.name,implementation);
    changes.push(Object.freeze({function:fn.name,section:"body",path:Object.freeze([]),
      method:"computation-sharing",implementation,computationHash:component.key,
      beforeCost:0,afterCost:0,beforeOperations:0,afterOperations:0}));
  }
  const result=Object.freeze({implementation:name=>aliases.get(name)??name,total:name=>nativeFunctionTotal(program,name),changes:Object.freeze(changes)});
  plans.set(program,result);return result;
}

// A repeated call with the same immutable inputs can use a local slot.
// The emitter initializes it on demand at the original call sites. Thus
// the first use may be inside either branch, or may never be reached.
// Walk only operands that survive arithmetic and collection lowering.
export function nativeCallSharing(fn,plan,arithmetic,collection){
  if(!plan||!nativeDependencies(fn).length)return;
  const groups=new Map();
  function visit(e){
    if(!e.args||arithmetic?.get(e))return;
    const sequence=collection?.get(e);
    if(sequence){for(const operand of sequence.operands)visit(operand);return;}
    if(e.op==="call"&&plan.total(e.callee)&&e.args.every(a=>a.op==="var"||a.op==="literal")){
      const key=JSON.stringify([plan.implementation(e.callee),e.args]);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(e);return;
    }
    for(const arg of e.args)visit(arg);
  }
  visit(fn.body);
  const slots=new WeakMap();
  let size=0,uses=0;
  for(const group of groups.values())if(group.length>1){
    const slot="s"+size++;
    uses+=group.length;
    for(const call of group)slots.set(call,slot);
  }
  if(!size)return;
  return {size,get:e=>slots.get(e),change:{function:fn.name,section:"body",path:[],
    method:"call-sharing",beforeCalls:uses,afterCalls:size,
    beforeCost:0,afterCost:0,beforeOperations:0,afterOperations:0}};
}

// One bounded demand scope for an ordered group of pure requests. The
// compiler's existing exact total-computation equivalence is the only
// cross-name aliasing authority. Partial functions keep their own name
// and failing calls never publish results. All keys include exact values,
// not a sampling fingerprint. Nothing is persisted or retained between
// demand scopes; memory pressure changes performance, never semantics.
export function createNativeDemandScope(input,{resources=nativeResources,maxMemoBytes,sharing=true,incrementalInvocations=false,revisionReuse=false}={}){
  let program=validateNativeProgram(input);
  const allowance=limit=>{
    if(limit!==undefined&&(!Number.isSafeInteger(limit)||limit<0))
      throw new Error("Invalid native execution memo budget");
    return Math.min(limit??Number.MAX_SAFE_INTEGER,resources===false?Number.MAX_SAFE_INTEGER:resources.budget());
  };
  let budget=allowance(maxMemoBytes);
  const start=process.hrtime.bigint();
  // A retained demand is keyed by the computation itself, never by the
  // representative name chosen for one particular program revision.
  const retainRevisions=revisionReuse;
  let plan=sharing&&budget>0&&!retainRevisions?nativeImplementationPlan(program):undefined,
    computationIndex,componentIndex,identities=new Map(),codeEpoch=0,requestEpoch=0,closed=false,
    programHash=program.semanticHash;
  function computationIdentity(name){
    if(!retainRevisions||!budget)return plan?.implementation(name)??name;
    if(identities.has(name))return identities.get(name);
    let identity;
    if(sharing){
      computationIndex??=nativeComputationIndex(program);
      const total=computationIndex.get(name);
      if(total)identity="total:"+total.key;
    }
    if(identity===undefined){
      // Exact normalized declaration closure includes contracts, types
      // and every transitive invocation, including named iteration.
      // Partial functions never acquire a different name's entry.
      componentIndex??=nativeComponentIndex(program);
      const component=componentIndex.get(name);
      identity=(sharing&&nativeFunctionTotal(program,name)?"component:":"named:"+name+":")+component.identity;
    }
    identities.set(name,identity);return identity;
  }
  const entries=new Set(),resultEntries=new Set(),tuples=new Map(),liveTuples=new Map(),summaries=new Map(),
    stats={evaluated:0,reused:0,semanticReuses:0,
      evictions:0,bypassed:0,peakMemoBytes:0,priorEvaluationNs:0,measuredEvaluationNs:0,tupleIdentityHits:0},
    codeStats={crossRequestReuses:0,crossProgramReuses:0,programChanges:0};
  const track=incrementalInvocations,
    revisionStats={crossEpochReuses:0,exactEpochReuses:0,observationalReuses:0,
      observationChecks:0,invalidatedInvocations:0,wholeSequenceDependencies:0,collapsedObservations:0,
      structuredArgumentBindings:0,structuredResultRebindings:0,boundedArgumentBypasses:0};
  const evidenceBuckets=new Map();
  let ownershipGraph,ownershipRegionBytes=0,sharedStorageNodes=0,sharedEvidenceNodes=0,
    sharedEvidenceBytes=0,sharedEvidenceHits=0;
  // The index is an ownership index, not an additional cache. A
  // candidate is shared only after byte-exact equality, and the last
  // retained owner removes its index entry and its accounted bytes.
  function internEvidence(candidate){
    const bucket=evidenceBuckets.get(candidate.digest);
    if(bucket)for(const prior of bucket)if(equalNativeObservationPayload(prior,candidate)){
      sharedEvidenceHits++;return prior;
    }
    return candidate;
  }
  // The same machine-owned graph pins projection blocks and exact
  // evidence. The digest buckets are lookup indexes only: they neither
  // maintain a second owner count nor keep an evicted payload alive.
  function graph(){
    return ownershipGraph??=createStorageOwnership({onChange(delta,key,value){
      const size=delta*value.size;
      bytes+=size;summaryBytes+=size;
      if(value.kind==="storage"){
        sharedStorageNodes+=delta;sharedStorageBytes+=size;
      }else{
        sharedEvidenceNodes+=delta;sharedEvidenceBytes+=size;
        let bucket=evidenceBuckets.get(key.digest);
        if(delta>0){
          if(!bucket)evidenceBuckets.set(key.digest,bucket=new Set());
          bucket.add(key);
        }else{
          bucket.delete(key);if(!bucket.size)evidenceBuckets.delete(key.digest);
        }
      }
    }});
  }
  function accountOwnershipRegion(){
    const current=ownershipGraph?.storageMetrics().regionBytes??0,delta=current-ownershipRegionBytes;
    bytes+=delta;summaryBytes+=delta;ownershipRegionBytes=current;
  }
  function retainOwnership(storage,evidence){
    const leases=[];
    try{
      if(storage)leases.push(graph().acquireGraph(storage,node=>{
        const {bytes:size,children}=nativeProjectionNodeOwnership(node,valueBytes);
        return {value:{kind:"storage",size},children};
      }));
      for(const payload of evidence??[])leases.push(graph().acquireGraph(payload,key=>({
        value:{kind:"evidence",size:key.bytes+128}
      })));
      return leases;
    }catch(error){
      for(const lease of leases)lease.close();
      throw error;
    }finally{accountOwnershipRegion();}
  }
  function releaseOwnership(leases){
    for(const lease of leases??[])lease.close();
    accountOwnershipRegion();
  }
  let sharedStorageBytes=0,bytes=0,tupleBytes=0,nextTuple=0,summaryBytes=0,sources=new Map(),sourceIds=new Map(),
    arrayTuples=new WeakMap(),epoch=0,epochToken,trace;
  const observations=createNativeSequenceObservations({maxBytes:()=>Math.min(budget,64*1024),valueBytes,
    onCollapse:()=>revisionStats.collapsedObservations++,onCheck:()=>revisionStats.observationChecks++});
  // A trace owns only identities, revision tokens and numerical read
  // facts. Each source is independently valid, even in a call that
  // observes several roots or conditionally returns one of them.
  const sourceId=value=>sourceIds.get(value);
  // Inspect structural edges, never the cells of an integer sequence.
  // The source capability is recognized at any depth, including a
  // generic sequence of records. The shape itself remains exact.
  function visitSourceReferences(value,visit){
    visitNativeValueObjects(value,v=>{
      const id=sourceId(v);
      if(id!==undefined){visit(id,v);return false;}
    });
  }
  function sourceReferences(values){
    if(!track||!budget||!sources.size)return;
    const ids=new Set();
    for(const value of values)visitSourceReferences(value,id=>ids.add(id));
    if(ids.size&&values.some(v=>sourceId(v)===undefined&&v&&typeof v==="object"&&!isNativeSequence(v)))
      revisionStats.structuredArgumentBindings++;
    return ids;
  }
  // A symbolic result is a recipe for rebuilding only the structural
  // paths containing live source capabilities. Other subtrees retain
  // their immutable values. No old input root is owned by the recipe.
  function captureResult(value,limit){
    let remaining=limit;
    const exhausted=Symbol("result recipe budget");
    const spend=n=>{remaining-=n;if(remaining<0)throw exhausted;};
    function capture(v){
      const id=sourceId(v);
      if(id!==undefined){spend(96);return {kind:"source",id};}
      const sequence=nativeGenericSequenceType(v),element=sequence?nativeSequenceElementType(sequence):undefined;
      if(element==="int"||element==="bool"||element==="text")return;
      const fields=sequence?(function*(){let i=0;for(const item of v.values)yield [i++,item];})():nativeRecordValueObject(v)?Object.entries(v):undefined;
      if(!fields)return;
      let children,position=0;
      // Do not allocate descriptors for a large subtree which contains
      // no source. Allocate only when a reference is first found.
      for(const [key,item] of fields){
        const child=capture(item);
        if(child&&!children){
          spend(96+80*position);children=[];
          if(sequence)for(let i=0;i<position;i++)children.push([i,{kind:"literal",value:nativeCollectionAt(v,i)}]);
          else for(const name of Object.keys(v).slice(0,position))children.push([name,{kind:"literal",value:v[name]}]);
        }
        if(children){spend(80);children.push([key,child??{kind:"literal",value:item}]);}
        position++;
      }
      if(children)return {kind:sequence?"sequence":"record",type:sequence,children};
    }
    try{return capture(value);}
    catch(error){if(error===exhausted)return null;throw error;}
  }
  function restoreResult(template){
    if(template.kind==="source")return sources.get(template.id).value;
    if(template.kind==="literal")return template.value;
    if(template.kind==="sequence")return persistentNativeSequenceValue(template.type,template.children.map(([,child])=>restoreResult(child)));
    return Object.freeze(Object.fromEntries(template.children.map(([key,child])=>[key,restoreResult(child)])));
  }
  function fact(target,id){
    let entry=target.facts.get(id);
    if(!entry){
      entry={token:sources.get(id).token,reads:observations.create()};
      target.facts.set(id,entry);
    }
    return entry.reads;
  }
  function newTrace(ids){
    const result={facts:new Map(),bytes:64,whole:false};
    for(const id of ids)fact(result,id);
    sizeTrace(result);return result;
  }
  function sizeTrace(target){
    if(!target)return;
    const size=()=>64+[...target.facts.values()].reduce((n,e)=>n+64+e.reads.bytes,0);
    target.bytes=size();
    if(target.bytes>Math.min(budget,64*1024)){
      let collapsed=false;
      for(const {reads} of target.facts.values())if(!reads.whole){
        observations.whole(reads);collapsed=true;
      }
      if(collapsed){revisionStats.collapsedObservations++;target.bytes=size();}
    }
    target.whole=[...target.facts.values()].some(e=>e.reads.whole);
  }
  function dependOnWhole(target,id){
    if(!target||id===undefined)return;
    observations.whole(fact(target,id));sizeTrace(target);
  }
  function mergeTrace(target,source){
    if(!target||!source)return;
    for(const [id,{reads}] of source.facts)observations.merge(fact(target,id),reads);
    sizeTrace(target);
  }
  function validTrace(target){
    if(!target)return true;
    for(const [id,{token,reads}] of target.facts){
      const current=sources.get(id);
      if(!current||(current.token!==token&&!observations.valid(reads,current.value)))return false;
    }
    for(const [id,entry] of target.facts)entry.token=sources.get(id).token;
    return true;
  }
  function remove(entry,eviction=true){
    if(!entries.delete(entry))return;
    bytes-=entry.bytes;if(eviction)stats.evictions++;
    if(entry.summary){
      summaries.delete(entry.key);summaryBytes-=entry.bytes;releaseOwnership(entry.ownership);
      return;
    }
    resultEntries.delete(entry);
    const tuple=entry.tuple;
    tuple.results.delete(entry.representative);
    if(!tuple.results.size){
      tuples.delete(tuple.key);liveTuples.delete(tuple.id);bytes-=tuple.bytes;tupleBytes-=tuple.bytes;
    }
  }
  function reclaim(target){
    while(bytes>target&&entries.size)remove(entries.values().next().value);
    return bytes;
  }
  // Build the same exact wire equality key with source markers at
  // arbitrary structural depth. Bound key construction before walking
  // an oversized integer collection. Unlike encoding a resident root,
  // this never installs a whole decimal array as a side effect.
  function tupleKey(values){
    const limit=Math.floor((budget-128)/2),parts=[];
    let length=0;
    function put(part){
      length+=part.length;if(length>limit)return false;
      parts.push(part);return true;
    }
    function list(items,write){
      if(!put("["))return false;
      let first=true;
      for(const value of items){
        if(!first&&!put(","))return false;
        first=false;if(!write(value))return false;
      }
      return put("]");
    }
    function write(v){
      const id=sourceId(v);
      if(id!==undefined)return put('{"sequence":'+id+'}');
      if(typeof v==="bigint")return put(JSON.stringify(v.toString()));
      if(typeof v==="string")return v.length<=limit-length&&put(JSON.stringify(v));
      if(typeof v==="boolean")return put(v?"true":"false");
      if(isNativeSequence(v)){
        // Each encoded integer requires at least three characters,
        // plus separators. Test that lower bound before reading cells.
        if(4*v.length+1>limit-length&&v.length)return false;
        return list(v,write);
      }
      if(nativeGenericSequenceType(v)){
        if(3*v.values.length+1>limit-length&&v.values.length)return false;
        return list(v.values,write);
      }
      if(nativeRecordValueObject(v)){
        if(!put("{"))return false;
        let first=true;
        for(const name of Object.keys(v).sort()){
          if(!first&&!put(","))return false;
          first=false;
          if(!put(JSON.stringify(name))||!put(":")||!write(v[name]))return false;
        }
        return put("}");
      }
      return put(JSON.stringify(encodeNativeValue(v)));
    }
    if(limit<2||!list(values,write)){revisionStats.boundedArgumentBypasses++;return;}
    return parts.join("");
  }
  function findTuple(values){
    if(!budget)return {};
    // Frozen records and structural sequences can share their exact
    // argument tuple just as immutable integer arrays already do.
    const array=values.length===1&&values[0]&&typeof values[0]==="object"&&Object.isFrozen(values[0])?values[0]:undefined;
    const known=array&&liveTuples.get(arrayTuples.get(array));
    if(known){stats.tupleIdentityHits++;return {key:known.key,tuple:known,array};}
    const key=tupleKey(values);
    if(key===undefined)return {};
    const tuple=tuples.get(key);
    if(array&&tuple)arrayTuples.set(array,tuple.id);
    return {key,tuple,array};
  }
  const client=nativeResourceClient(resources,"native-demand-results",reclaim);
  // Logical accounting includes the full equality key and an estimate
  // of retained host values. It is not a measurement of process RSS.
  function valueBytes(value,limit=Infinity){
    // The same accounting admits ordinary results, summaries and
    // transition states. A finite limit stops before scanning an entire
    // value which cannot fit; no approximate key is ever accepted.
    let total=0;
    const add=n=>(total+=n)<=limit;
    function visit(v){
      if(typeof v==="bigint")return add(32+Math.ceil(v.toString(16).length/2));
      if(typeof v==="string")return add(32+2*v.length);
      if(Array.isArray(v)||isNativePersistentStorage(v)){
        if(!add(32+8*v.length))return false;
        for(const item of v)if(!visit(item))return false;
        return true;
      }
      if(v&&typeof v==="object"){
        if(!add(32))return false;
        for(const [name,item] of Object.entries(v))
          if(!add(16+2*name.length)||!visit(item))return false;
        return true;
      }
      return add(8);
    }
    return visit(value)?total:Infinity;
  }
  const memo={
    invoke(name,values,evaluate){
      const representative=computationIdentity(name);
      const ids=sourceReferences(values),
        bound=Boolean(ids?.size),{key,tuple:initial,array}=findTuple(values);
      let known=initial?.results.get(representative);
      if(known&&track&&known.epoch!==epoch){
        if(known.trace&&!validTrace(known.trace)){
          remove(known,false);client.update(bytes);known=undefined;
          revisionStats.invalidatedInvocations++;
        }else{
          revisionStats.crossEpochReuses++;
          if(known.trace)revisionStats.observationalReuses++;
          else revisionStats.exactEpochReuses++;
          known.epoch=epoch;
        }
      }
      if(known){
        entries.delete(known);entries.add(known);
        if(retainRevisions){
          if(known.requestEpoch!==requestEpoch)codeStats.crossRequestReuses++;
          if(known.codeEpoch!==codeEpoch)codeStats.crossProgramReuses++;
          known.requestEpoch=requestEpoch;known.codeEpoch=codeEpoch;
        }
        stats.reused++;if(known.name!==name)stats.semanticReuses++;
        stats.priorEvaluationNs+=known.ns;
        mergeTrace(trace,known.trace);
        if(known.rootResult!==undefined)return sources.get(known.rootResult).value;
        if(known.template){revisionStats.structuredResultRebindings++;return restoreResult(known.template);}
        if(trace&&sources.size)visitSourceReferences(known.value,id=>dependOnWhole(trace,id));
        return known.value;
      }
      stats.evaluated++;
      const started=process.hrtime.bigint(),parent=trace,observed=bound?newTrace(ids):undefined;
      if(observed)trace=observed;
      let value;
      try{value=evaluate();}
      finally{trace=parent;}
      const ns=Number(process.hrtime.bigint()-started);
      mergeTrace(parent,observed);
      const resultId=sourceId(value);
      let unbound=false,hasResultSources=false;
      if(track&&budget&&sources.size)visitSourceReferences(value,id=>{
        hasResultSources=true;
        if(!ids?.has(id)){unbound=true;dependOnWhole(parent,id);}
      });
      if(observed?.whole)revisionStats.wholeSequenceDependencies++;
      stats.measuredEvaluationNs+=ns;
      // In a zero-retention demand, do not encode or size a large
      // result merely to discover that it cannot enter the table.
      if(!budget||key===undefined||unbound){stats.bypassed++;return value;}
      // A forwarding root can be equivalent to its nested callee.
      // Re-read the live tuple because nested execution may have
      // inserted or evicted it while the root was running.
      let tuple=key===undefined?undefined:tuples.get(key);
      if(tuple?.results.has(representative))return value;
      const rootResult=bound&&ids.has(resultId)?resultId:undefined,
        template=rootResult===undefined&&hasResultSources?captureResult(value,budget):undefined;
      if(template===null){stats.bypassed++;return value;}
      const overhead=128+2*representative.length+(observed?.bytes??0),
        size=overhead+(rootResult===undefined?valueBytes(template??value,Math.max(0,budget-overhead)):8),
        keyBytes=key===undefined?Infinity:128+2*key.length;
      if(size+keyBytes>budget){stats.bypassed++;return value;}
      while(bytes+size+(tuple?0:keyBytes)>budget&&entries.size){
        remove(entries.values().next().value);tuple=tuples.get(key);
      }
      if(!tuple){
        tuple={id:++nextTuple,key,bytes:keyBytes,results:new Map()};
        tuples.set(key,tuple);liveTuples.set(tuple.id,tuple);bytes+=keyBytes;tupleBytes+=keyBytes;
      }
      if(array)arrayTuples.set(array,tuple.id);
      // A returned source root denotes the current input, never a
      // reference retaining a previous revision. Other results are
      // immutable values with their own retained-byte accounting.
      const entry={name,representative,value:rootResult===undefined&&!template?value:undefined,rootResult,template,trace:observed,epoch,
        ...(retainRevisions?{codeEpoch,requestEpoch}:{}),ns,bytes:size,tuple};
      tuple.results.set(representative,entry);entries.add(entry);resultEntries.add(entry);bytes+=size;
      client.update(bytes);
      stats.peakMemoBytes=Math.max(stats.peakMemoBytes,bytes);
      return value;
    }
  };
  if(track)memo.observe=(op,values,fn)=>{
    if(!trace||!sources.size)return;
    // These operators transport typed structural references without
    // inspecting integer sequence contents. The exact shape, selected
    // index and other scalar operands are already part of the demand.
    if(op==="record"||op==="field"||op==="seq")return;
    if(op==="seq_len"||op==="seq_get"||op==="seq_concat"||op==="seq_set"){
      // A generic source can itself change length or content. A
      // constructed collection only transports its nested references.
      for(const value of (op==="seq_concat"?values:values.slice(0,1))){
        const id=sourceId(value);
        if(id!==undefined)observations.observe(fact(trace,id),value,op,values);
      }
      sizeTrace(trace);return;
    }
    let changed=false;
    for(const value of new Set(values)){
      const id=sourceId(value);
      if(id!==undefined){
        const reads=fact(trace,id);
        if(op==="fold"&&values[0]===value&&!values.slice(1).includes(value)&&countedFoldRecurrence(fn))
          observations.observe(reads,value,"ints_len",[value]);
        else observations.observe(reads,value,op,values);
        changed=true;
      }else visitSourceReferences(value,nested=>{
        observations.whole(fact(trace,nested));changed=true;
      });
    }
    if(changed)sizeTrace(trace);
  };
  // Derived summaries and ordinary result entries compete in the same
  // bounded scope. A summary owns no input array or previous revision.
  const summary={
    // A planning quote must not promote a rejected alternative.
    peek:key=>summaries.get(key)?.value,
    get(key){
      const entry=summaries.get(key);
      if(!entry)return;
      entries.delete(entry);entries.add(entry);return entry.value;
    },
    internEvidence,
    put(key,value,payloadBytes,ownership){
      const prior=summaries.get(key);
      const evidence=ownership?.evidence?[...new Set(ownership.evidence)]:undefined,
        size=128+2*key.length+payloadBytes+(evidence?32+8*evidence.length:0),
        evidenceBytes=evidence?.reduce((n,p)=>n+p.bytes+128,0)??0;
      if(size+(ownership?.upperBytes??0)+evidenceBytes>budget){
        if(prior)remove(prior,false);client.update(bytes);return false;
      }
      // Acquire new edges BEFORE replacing the same key or evicting an
      // old summary. Unchanged descendants are never retired/recreated
      // just because the new owner replaces the last old owner.
      const leases=retainOwnership(ownership?.root,evidence);
      if(prior)remove(prior,false);
      while(bytes+size>budget&&entries.size)remove(entries.values().next().value);
      if(bytes+size>budget){
        releaseOwnership(leases);
        client.update(bytes);return false;
      }
      const entry={summary:true,key,value,bytes:size,ownership:leases};
      summaries.set(key,entry);entries.add(entry);bytes+=size;summaryBytes+=size;
      client.update(bytes);stats.peakMemoBytes=Math.max(stats.peakMemoBytes,bytes);
      return summaries.has(key);
    },
    // Optional planning metadata must not evict an existing numerical
    // result merely to improve a future decision. Use the same local
    // accounting and shared pool quotation as ordinary workspace.
    offer(key,value,payloadBytes){
      const delta=128+2*key.length+payloadBytes-(summaries.get(key)?.bytes??0);
      if(bytes+delta>budget)return false;
      if(delta>0){
        const quote=quoteNativeWorkspace(resources,delta);
        if(!quote.feasible||quote.reclaimBytes>0)return false;
      }
      return summary.put(key,value,payloadBytes);
    },
    usage:()=>({bytes,evictions:stats.evictions}),
    delete(key){
      const prior=summaries.get(key);if(prior){remove(prior,false);client.update(bytes);}
    },
    keys:()=>[...summaries.keys()]
  };
  return {
    memo,summary,get budget(){return budget;},valueBytes,implementation:computationIdentity,
    reserveWorkspace(kind,bytes){return reserveNativeWorkspace(resources,kind,bytes,{maxEvictedUtilityNs:0});},
    resize(limit){
      if(closed)throw new Error("Native demand scope closed");
      if(!revisionReuse)throw new Error("Native demand scope has a fixed request budget");
      budget=allowance(limit);
      reclaim(budget);client.update(bytes);
      if(!budget){identities.clear();arrayTuples=new WeakMap();}
    },
    beginProgram(next){
      if(closed)throw new Error("Native demand scope closed");
      if(!revisionReuse)throw new Error("Native demand scope is bound to one program");
      next=validateNativeProgram(next);
      requestEpoch++;
      if(next.semanticHash!==programHash){
        programHash=next.semanticHash;codeEpoch++;codeStats.programChanges++;identities.clear();
      }
      if(next===program)return;
      program=next;computationIndex=undefined;componentIndex=undefined;
      plan=sharing&&budget>0&&!retainRevisions?nativeImplementationPlan(program):undefined;
    },
    endProgram(){
      if(revisionReuse){
        // A session can accept many edits without executing anything.
        // The result scope must not pin the last executed source graph
        // or any historical component/implementation index in that gap.
        program=undefined;computationIndex=undefined;componentIndex=undefined;plan=undefined;
      }
    },
    beginSources(current,token){
      if(!track)for(const entry of resultEntries)remove(entry,false);
      // One transaction epoch; each input also owns an independent
      // revision token. Failed transactions never recycle either.
      if(token!==epochToken){epoch++;epochToken=token;}
      sources=current;sourceIds=new Map();
      for(const [id,{value}] of sources){
        if(sourceIds.has(value))throw new Error("Duplicate native source identity");
        sourceIds.set(value,id);
      }
      arrayTuples=new WeakMap();client.update(bytes);
    },
    endSequence(){sources=new Map();sourceIds=new Map();arrayTuples=new WeakMap();},
    work(){
      return {invocationsEvaluated:stats.evaluated,invocationsReused:stats.reused,...revisionStats,
        ...(revisionReuse?codeStats:{})};
    },
    report(requests){
      return {schema:"gs-code/native-demand-scope-v1",semanticHash:programHash,
        requests,...stats,...(track?revisionStats:{}),...(revisionReuse?{...codeStats,scopeRequests:requestEpoch}:{}),retainedEntries:entries.size-summaries.size,retainedArgumentTuples:tuples.size,argumentTupleBytes:tupleBytes,
        ...(summaries.size?{retainedSummaries:summaries.size,summaryBytes}:{}),
        ...(sharedStorageNodes?{sharedStorageNodes,sharedStorageBytes}:{}),
        ...(sharedEvidenceNodes?{sharedEvidenceNodes,sharedEvidenceBytes,sharedEvidenceHits}:{}),
        ...(ownershipGraph?{ownershipRegionBytes,ownershipMachine:ownershipGraph.storageMetrics()}:{}),
        retainedBytes:bytes,memoBudgetBytes:budget,wallNs:Number(process.hrtime.bigint()-start),
        scope:revisionReuse?"Session-local exact computation/declaration identities and typed values across accepted programs. Measured invocation times are inclusive; memory accounting is estimated, not physical RSS.":
          "Exact same-program demand; measured invocation times are inclusive and may overlap. Memory accounting is estimated, not physical RSS."};
    },
    close(){
      if(closed)return;
      closed=true;ownershipGraph?.close();accountOwnershipRegion();
      entries.clear();resultEntries.clear();tuples.clear();liveTuples.clear();summaries.clear();evidenceBuckets.clear();
      bytes=summaryBytes=tupleBytes=0;
      sources.clear();sourceIds.clear();program=undefined;plan=undefined;computationIndex=undefined;componentIndex=undefined;
      identities.clear();arrayTuples=new WeakMap();client.close();
    }
  };
}
export function runNativeBatch(input,requests,options={}){
  if(!Array.isArray(requests)||!requests.length)throw new Error("Expected native execution requests");
  const program=validateNativeProgram(input),scope=createNativeDemandScope(program,options);
  try{
    if(options.physicalRegions!==false&&options.sharing!==false&&scope.budget>0){
      const result=evaluateNativeOwnedBatch(program,requests,scope.memo,{resources:options.resources??nativeResources,pointwiseDemand:options.pointwiseDemand!==false,denseFusion:options.denseFusion!==false,fanoutFusion:options.fanoutFusion!==false,algebraicDemand:options.algebraicDemand!==false});
      return {values:result.value,execution:{...scope.report(requests.length),
        ...(result.execution?{ownedRegion:result.execution}:{})}};
    }
    const values=evaluateNativeEntries(program,requests,scope.memo);
    return {values,execution:scope.report(requests.length)};
  }finally{scope.close();}
}

const revisionCounters=["evaluated","reused","semanticReuses","evictions","bypassed","priorEvaluationNs",
  "measuredEvaluationNs","tupleIdentityHits","crossRequestReuses","crossProgramReuses","programChanges",
  "crossEpochReuses","exactEpochReuses","observationalReuses","observationChecks","invalidatedInvocations",
  "wholeSequenceDependencies","collapsedObservations"];
export function createNativeRevisionDemand(options={}){
  let scope,sequences,closed=false,totalRequests=0,maxMemoBytes=options.maxMemoBytes;
  return {
    resize(limit){
      if(closed)throw new Error("Native revision demand closed");
      if(limit!==undefined&&(!Number.isSafeInteger(limit)||limit<0))
        throw new Error("Invalid native execution memo budget");
      scope?.resize(limit);maxMemoBytes=limit;
    },
    run(input,requests,sequence){
      if(closed)throw new Error("Native revision demand closed");
      if(!Array.isArray(requests)||!requests.length)throw new Error("Expected native execution requests");
      const program=validateNativeProgram(input),started=process.hrtime.bigint();
      scope??=createNativeDemandScope(program,{...options,maxMemoBytes,revisionReuse:true,incrementalInvocations:options.incremental!==false});
      const before=scope.report(0);
      // Follow the same resource pool even if its available allowance
      // changed since the previous request. Inputs are not cache entries.
      scope.resize(maxMemoBytes);
      scope.beginProgram(program);
      try{
        let result,count=requests.length;
        if(sequence!==undefined){
          sequences??=createNativeSequenceExecution(scope,{incremental:options.incremental!==false,initialRevision:options.initialSequenceRevision??0,retainHistory:true,jointMoments:options.jointMoments!==false,observedBlocks:options.observedBlocks!==false,residentStreams:options.residentStreams!==false,observedScalarPlans:options.observedScalarPlans!==false,observedPull:options.observedPull!==false,observedPullAdaptive:options.observedPullAdaptive!==false,observedPullAligned:options.observedPullAligned!==false,observedPullReadLaws:options.observedPullReadLaws!==false,observedPullMoments:options.observedPullMoments!==false,observedPullSpan:options.observedPullSpan!==false,observedPullEconomy:options.observedPullEconomy!==false,observedPullFeedback:options.observedPullFeedback!==false,observedSparseRepair:options.observedSparseRepair!==false,observedProofReuse:options.observedProofReuse!==false,positionalGuards:options.positionalGuards!==false,alignedStreams:options.alignedStreams!==false,observedFilters:options.observedFilters!==false,keyedFolds:options.keyedFolds!==false,keyedOuter:options.keyedOuter!==false,fieldObservations:options.fieldObservations!==false,dynamicFields:options.dynamicFields!==false,sharedFieldFacts:options.sharedFieldFacts!==false});
          result=sequences.run(program,requests,sequence);
          count*=result.epochs.length;
        }else result={values:evaluateNativeEntries(program,requests,scope.memo)};
        totalRequests+=count;
        const after=scope.report(count),counters=Object.fromEntries(revisionCounters.filter(k=>after[k]!==undefined).map(k=>[k,after[k]-(before[k]??0)]));
        return {...result,execution:{...after,...result.execution,...counters,
          schema:sequence===undefined?"gs-code/native-revision-demand-v1":"gs-code/native-sequence-demand-v1",
          wallNs:Number(process.hrtime.bigint()-started),
          scope:"Session-local exact code identities and immutable input revisions; retained values and summaries share one bounded resource table.",
          history:{requests:totalRequests,scopeRequests:after.scopeRequests,programChanges:after.programChanges,
            evaluated:after.evaluated,reused:after.reused,crossRequestReuses:after.crossRequestReuses,
            crossProgramReuses:after.crossProgramReuses,peakMemoBytes:after.peakMemoBytes}}};
      }finally{scope.endSequence();scope.endProgram();}
    },
    close(){if(!closed){closed=true;sequences?.close();sequences=undefined;scope?.close();scope=undefined;}}
  };
}

// --- merged from src/native-decision.mjs (R8) ---
// Shared reduced ordered decision DAG. Clients own typed terminals, guard
// ordering and the work budget; equal branches and cofactors are interned.
export const nativeDecisionSide=(n,g,yes)=>n.kind==="branch"&&n.guard.key===g.key?(yes?n.yes:n.no):n;
export function createNativeDecisionGraph({yes,no,allocate,tick,earlier=(a,b)=>a.key<b.key}){
  const branches=new Map(),combinations=new Map();
  const ordered=nodes=>nodes.reduce((g,n)=>n.kind==="branch"&&(!g||earlier(n.guard,g))?n.guard:g,undefined);
  function branch(guard,a,b){
    if(a===b)return a;
    const key=JSON.stringify([guard.key,a.id,b.id]);
    if(!branches.has(key))branches.set(key,allocate({kind:"branch",guard,yes:a,no:b}));
    return branches.get(key);
  }
  function ite(c,a,b){
    if(c.kind==="boolean")return c.value?a:b;
    if(a===b)return a;
    if(a===yes&&b===no)return c;
    const key=c.id+":"+a.id+":"+b.id;
    if(combinations.has(key))return combinations.get(key);
    tick();
    const g=ordered([c,a,b]);
    const out=branch(g,ite(nativeDecisionSide(c,g,true),nativeDecisionSide(a,g,true),nativeDecisionSide(b,g,true)),
      ite(nativeDecisionSide(c,g,false),nativeDecisionSide(a,g,false),nativeDecisionSide(b,g,false)));
    combinations.set(key,out);return out;
  }
  return {branch,ite,ordered};
}
