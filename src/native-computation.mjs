// Typed identities for total computations. Source revisions, implementation
// identities and proof obligations describe different things. Only immutable
// compiler-owned code reaches this index.
import {nativeDependencies,nativeFunctionTotal,validateNativeProgram,evaluateNativeEntries} from "./native-language.mjs";
import {isNativeInvocation,encodeNativeValue} from "./native-values.mjs";
import {isNativePersistentSequence} from "./native-persistent-sequence.mjs";
import {createNativeSequenceObservations} from "./native-read-observation.mjs";
import {countedFoldRecurrence} from "./native-recurrence-state.mjs";
import {evaluateNativeOwnedBatch} from "./native-owned-sequence.mjs";
import {nativeResources,nativeResourceClient} from "./native-resources.mjs";
import {isNativeArithmeticRegion,createNativeIntegerBasis} from "./native-polynomial.mjs";
import {nativeFunctions as costModel} from "./generated/native-optimization.mjs";
import {digest} from "./snapshot.mjs";
import {nativeComponentIndex} from "./native-components.mjs";
import {createNativeSequenceExecution} from "./native-sequence-demand.mjs";

const schema="gs-code/native-computation-v1";
const indexes=new WeakMap(),summaries=new WeakMap(),plans=new WeakMap();
class Exhausted extends Error {}

const forwards=fn=>fn.body.op==="call"&&fn.body.args.length===fn.parameters.length&&
  fn.body.args.every((a,i)=>a.op==="var"&&a.name===fn.parameters[i].name);

// Cheap necessary condition, never proof. Project integer polynomials into
// Z/(2^32) at one fixed point. Other operations deliberately lose information:
// commutative mixing also covers reversed comparisons and renamed callees.
// Collisions go to the full typed normal form, including the whole call DAG.
const projections=new WeakMap();
function projection(e){
  if(projections.has(e))return projections.get(e);
  const value=project(e);projections.set(e,value);return value;
}
function project(e){
  if(e.op==="var")return 3;
  if(e.op==="literal"){
    if(e.type!=="int")return e.type==="bool"?Number(e.value):e.value.length;
    return e.value.length<16?Number(e.value)|0:Number(BigInt.asIntN(32,BigInt(e.value)));
  }
  if(isNativeInvocation(e))return 7;
  switch(e.op){
    case "neg":return -projection(e.args[0])|0;
    case "add":return projection(e.args[0])+projection(e.args[1])|0;
    case "sub":return projection(e.args[0])-projection(e.args[1])|0;
    case "mul":return Math.imul(projection(e.args[0]),projection(e.args[1]));
    default:{
      let value=11;
      for(const arg of e.args)value=value+projection(arg)|0;
      return value;
    }
  }
}

// Keep every call/iteration edge in the key. Only regions made entirely of
// integer literals, variables and ring operations can expand or cancel.
// A transparent forwarding edge is the sole exception. Its implementation
// is always chosen at a non-forwarding definition.
function describe(fn,dependencies){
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
  function encode(e){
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
export function nativeComputationIndex(input){
  const program=validateNativeProgram(input);
  if(indexes.has(program))return indexes.get(program);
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
    let entry=summaries.get(fn);
    if(!entry||[...dependencies].some(([dep,key])=>entry.dependencies.get(dep)!==key)){
      let value;
      try{value=describe(fn,dependencies);}
      catch(error){if(!(error instanceof Exhausted))throw error;}
      entry={dependencies,value};summaries.set(fn,entry);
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
        fn.resultType+":"+fn.parameters.length+":"+projection(fn.body));
    }
    return buckets.get(name);
  }
  const index=Object.freeze({get,bucket});
  indexes.set(program,index);return index;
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
      observationChecks:0,invalidatedInvocations:0,wholeSequenceDependencies:0,collapsedObservations:0};
  let bytes=0,tupleBytes=0,nextTuple=0,summaryBytes=0,sources=new Map(),sourceIds=new Map(),
    arrayTuples=new WeakMap(),epoch=0,epochToken,trace;
  const observations=createNativeSequenceObservations({maxBytes:()=>Math.min(budget,64*1024),valueBytes,
    onCollapse:()=>revisionStats.collapsedObservations++,onCheck:()=>revisionStats.observationChecks++});
  // A trace owns only identities, revision tokens and numerical read
  // facts. Each source is independently valid, even in a call that
  // observes several roots or conditionally returns one of them.
  const sourceId=value=>sourceIds.get(value);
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
      summaries.delete(entry.key);summaryBytes-=entry.bytes;return;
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
  function findTuple(values){
    if(!budget)return {};
    const array=values.length===1&&Array.isArray(values[0])&&Object.isFrozen(values[0])?values[0]:undefined;
    // A weak reference to a large tuple could keep an evicted key alive
    // until the current JS job ends. Store only a small local ordinal;
    // the live table owns every retained argument tuple.
    const known=array&&liveTuples.get(arrayTuples.get(array));
    if(known){stats.tupleIdentityHits++;return {key:known.key,tuple:known,array};}
    // Designated roots are symbolic arguments with independent
    // identities. All other arguments use exact typed value equality.
    const key=JSON.stringify(values.map(v=>{
      const id=sourceId(v);return id===undefined?encodeNativeValue(v):{sequence:id};
    })),tuple=tuples.get(key);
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
      if(Array.isArray(v)||isNativePersistentSequence(v)){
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
      const ids=track&&budget>0&&sources.size?new Set(values.map(sourceId).filter(id=>id!==undefined)):undefined,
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
        if(trace&&known.rootResult===undefined)dependOnWhole(trace,sourceId(known.value));
        return known.rootResult===undefined?known.value:sources.get(known.rootResult).value;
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
      if(parent&&!ids?.has(resultId))dependOnWhole(parent,resultId);
      if(observed?.whole)revisionStats.wholeSequenceDependencies++;
      stats.measuredEvaluationNs+=ns;
      // In a zero-retention demand, do not encode or size a large
      // result merely to discover that it cannot enter the table.
      if(!budget){stats.bypassed++;return value;}
      // A forwarding root can be equivalent to its nested callee.
      // Re-read the live tuple because nested execution may have
      // inserted or evicted it while the root was running.
      let tuple=key===undefined?undefined:tuples.get(key);
      if(tuple?.results.has(representative))return value;
      const rootResult=bound&&ids.has(resultId)?resultId:undefined;
      const overhead=128+2*representative.length+(observed?.bytes??0),
        size=overhead+(rootResult===undefined?valueBytes(value,Math.max(0,budget-overhead)):8),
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
      const entry={name,representative,value:rootResult===undefined?value:undefined,rootResult,trace:observed,epoch,
        ...(retainRevisions?{codeEpoch,requestEpoch}:{}),ns,bytes:size,tuple};
      tuple.results.set(representative,entry);entries.add(entry);resultEntries.add(entry);bytes+=size;
      client.update(bytes);
      stats.peakMemoBytes=Math.max(stats.peakMemoBytes,bytes);
      return value;
    }
  };
  if(track)memo.observe=(op,values,fn)=>{
    if(!trace||!sources.size)return;
    let changed=false;
    for(const value of new Set(values)){
      const id=sourceId(value);
      if(id===undefined)continue;
      const reads=fact(trace,id);
      if(op==="fold"&&values[0]===value&&!values.slice(1).includes(value)&&countedFoldRecurrence(fn))
        observations.observe(reads,value,"ints_len",[value]);
      else observations.observe(reads,value,op,values);
      changed=true;
    }
    if(changed)sizeTrace(trace);
  };
  // Derived summaries and ordinary result entries compete in the same
  // bounded scope. A summary owns no input array or previous revision.
  const summary={
    get(key){
      const entry=summaries.get(key);
      if(!entry)return;
      entries.delete(entry);entries.add(entry);return entry.value;
    },
    put(key,value,payloadBytes){
      const prior=summaries.get(key);if(prior)remove(prior,false);
      const size=128+2*key.length+payloadBytes;
      if(size>budget){client.update(bytes);return false;}
      while(bytes+size>budget&&entries.size)remove(entries.values().next().value);
      const entry={summary:true,key,value,bytes:size};
      summaries.set(key,entry);entries.add(entry);bytes+=size;summaryBytes+=size;
      client.update(bytes);stats.peakMemoBytes=Math.max(stats.peakMemoBytes,bytes);
      return summaries.has(key);
    },
    delete(key){
      const prior=summaries.get(key);if(prior){remove(prior,false);client.update(bytes);}
    },
    keys:()=>[...summaries.keys()]
  };
  return {
    memo,summary,get budget(){return budget;},valueBytes,implementation:computationIdentity,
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
        retainedBytes:bytes,memoBudgetBytes:budget,wallNs:Number(process.hrtime.bigint()-start),
        scope:revisionReuse?"Session-local exact computation/declaration identities and typed values across accepted programs. Measured invocation times are inclusive; memory accounting is estimated, not physical RSS.":
          "Exact same-program demand; measured invocation times are inclusive and may overlap. Memory accounting is estimated, not physical RSS."};
    },
    close(){
      if(closed)return;
      closed=true;entries.clear();resultEntries.clear();tuples.clear();liveTuples.clear();summaries.clear();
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
      const result=evaluateNativeOwnedBatch(program,requests,scope.memo,{resources:options.resources??nativeResources,pointwiseDemand:options.pointwiseDemand!==false,denseFusion:options.denseFusion!==false,fanoutFusion:options.fanoutFusion!==false});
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
          sequences??=createNativeSequenceExecution(scope,{incremental:options.incremental!==false,initialRevision:options.initialSequenceRevision??0,retainHistory:true});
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
