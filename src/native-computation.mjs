// Typed identities for total computations. Source revisions, implementation
// identities and proof obligations describe different things. Only immutable
// compiler-owned code reaches this index.
import {nativeDependencies,nativeFunctionTotal,validateNativeProgram,evaluateNativeEntries} from "./native-language.mjs";
import {isNativeInvocation,encodeNativeValue} from "./native-values.mjs";
import {isNativePersistentSequence,nativeSequenceAt} from "./native-persistent-sequence.mjs";
import {tryNativeOwnedBatch} from "./native-owned-sequence.mjs";
import {nativeResources,nativeResourceClient} from "./native-resources.mjs";
import {isNativeArithmeticRegion,createNativeIntegerBasis} from "./native-polynomial.mjs";
import {nativeFunctions as costModel} from "./generated/native-optimization.mjs";
import {digest} from "./snapshot.mjs";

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
export function createNativeDemandScope(input,{resources=nativeResources,maxMemoBytes,sharing=true,incrementalInvocations=false}={}){
  const program=validateNativeProgram(input);
  if(maxMemoBytes!==undefined&&(!Number.isSafeInteger(maxMemoBytes)||maxMemoBytes<0))
    throw new Error("Invalid native execution memo budget");
  const budget=Math.min(maxMemoBytes??Number.MAX_SAFE_INTEGER,resources===false?Number.MAX_SAFE_INTEGER:resources.budget());
  const start=process.hrtime.bigint();
  const plan=sharing&&budget>0?nativeImplementationPlan(program):undefined;
  const entries=new Set(),resultEntries=new Set(),tuples=new Map(),liveTuples=new Map(),summaries=new Map(),
    stats={evaluated:0,reused:0,semanticReuses:0,
      evictions:0,bypassed:0,peakMemoBytes:0,priorEvaluationNs:0,measuredEvaluationNs:0,tupleIdentityHits:0};
  const track=incrementalInvocations&&budget>0,
    revisionStats={crossEpochReuses:0,exactEpochReuses:0,observationalReuses:0,
      observationChecks:0,invalidatedInvocations:0,wholeSequenceDependencies:0,collapsedObservations:0};
  let bytes=0,tupleBytes=0,nextTuple=0,summaryBytes=0,sequence,arrayTuples=new WeakMap(),epoch=0,trace;
  // A point footprint is an optimization, not a condition of execution.
  // Bound transient metadata even for a function reading every element:
  // a whole-root dependency is always a sound, constant-size fallback.
  const traceBudget=Math.min(budget,64*1024);
  function newTrace(){return {whole:false,length:undefined,points:new Map(),bytes:96};}
  function dependOnWhole(t,collapsed=false){
    if(t.whole)return;
    t.whole=true;t.length=undefined;t.points.clear();t.bytes=96;
    if(collapsed)revisionStats.collapsedObservations++;
  }
  function rememberPoint(t,index,value){
    if(t.whole||t.points.has(index))return;
    const size=48+valueBytes(value);
    if(t.bytes+size>traceBudget){dependOnWhole(t,true);return;}
    t.points.set(index,value);t.bytes+=size;
  }
  function mergeTrace(target,source){
    if(!target||!source||target.whole)return;
    if(source.whole){dependOnWhole(target);return;}
    if(source.length!==undefined)target.length=source.length;
    for(const [index,value] of source.points){
      rememberPoint(target,index,value);
      if(target.whole)break;
    }
  }
  function validTrace(t){
    if(t.whole)return false;
    if(t.length!==undefined){
      revisionStats.observationChecks++;
      if(sequence.length!==t.length)return false;
    }
    for(const [index,value] of t.points){
      revisionStats.observationChecks++;
      if(nativeSequenceAt(sequence,index)!==value)return false;
    }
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
    // The designated immutable root is the only symbolic argument.
    // Its result entries require observation validation across epochs;
    // all other tuples continue to use exact value equality.
    const key=JSON.stringify(values.map(v=>sequence!==undefined&&v===sequence?{sequence:true}:encodeNativeValue(v))),tuple=tuples.get(key);
    if(array&&tuple)arrayTuples.set(array,tuple.id);
    return {key,tuple,array};
  }
  const client=nativeResourceClient(resources,"native-demand-results",reclaim);
  // Logical accounting includes the full equality key and an estimate
  // of retained host values. It is not a measurement of process RSS.
  function valueBytes(value){
    if(typeof value==="bigint")return 32+Math.ceil(value.toString(16).length/2);
    if(typeof value==="string")return 32+2*value.length;
    if(Array.isArray(value))return value.reduce((sum,item)=>sum+8+valueBytes(item),32);
    if(isNativePersistentSequence(value)){
      let bytes=32;for(const item of value)bytes+=8+valueBytes(item);return bytes;
    }
    return 8;
  }
  const memo={
    invoke(name,values,evaluate){
      const representative=plan?.implementation(name)??name;
      const bound=track&&sequence!==undefined&&values.includes(sequence),
        {key,tuple:initial,array}=findTuple(values);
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
        stats.reused++;if(known.name!==name)stats.semanticReuses++;
        stats.priorEvaluationNs+=known.ns;
        mergeTrace(trace,known.trace);
        return known.rootResult?sequence:known.value;
      }
      stats.evaluated++;
      const started=process.hrtime.bigint(),parent=trace,observed=bound?newTrace():undefined;
      if(observed)trace=observed;
      let value;
      try{value=evaluate();}
      finally{trace=parent;}
      const ns=Number(process.hrtime.bigint()-started);
      mergeTrace(parent,observed);
      if(observed?.whole)revisionStats.wholeSequenceDependencies++;
      stats.measuredEvaluationNs+=ns;
      // A forwarding root can be equivalent to its nested callee.
      // Re-read the live tuple because nested execution may have
      // inserted or evicted it while the root was running.
      let tuple=key===undefined?undefined:tuples.get(key);
      if(tuple?.results.has(representative))return value;
      const rootResult=bound&&value===sequence;
      const size=128+2*representative.length+(rootResult||sequence!==undefined&&value===sequence?8:valueBytes(value))+(observed?.bytes??0),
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
      const entry={name,representative,value:rootResult?undefined:value,rootResult,trace:observed,epoch,ns,bytes:size,tuple};
      tuple.results.set(representative,entry);entries.add(entry);resultEntries.add(entry);bytes+=size;
      client.update(bytes);
      stats.peakMemoBytes=Math.max(stats.peakMemoBytes,bytes);
      return value;
    }
  };
  if(track)memo.observe=(op,values)=>{
    const t=trace;
    if(!t||t.whole||sequence===undefined)return;
    if(op==="ints_len"&&values[0]===sequence){
      t.length=sequence.length;return;
    }
    if(op==="ints_get"&&values[0]===sequence){
      const index=Number(values[1]);
      // Outside the representable collection domain, fallback is
      // independent of every possible revision of this input.
      if(Number.isSafeInteger(index)&&index>=0&&index<4294967295)
        rememberPoint(t,index,nativeSequenceAt(sequence,index));
      return;
    }
    if(values.includes(sequence))dependOnWhole(t);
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
    memo,summary,budget,valueBytes,implementation:name=>plan?.implementation(name)??name,
    beginEpoch(value){
      if(!track)for(const entry of resultEntries)remove(entry,false);
      // In an incremental demand, neither unchanged exact invocations
      // nor observed sequence results need a full-table invalidation.
      // Validation is lazy, in the order actual consumers demand them.
      if(value!==undefined)epoch++;
      arrayTuples=new WeakMap();sequence=value;client.update(bytes);
    },
    work(){
      return {invocationsEvaluated:stats.evaluated,invocationsReused:stats.reused,...revisionStats};
    },
    report(requests){
      return {schema:"gs-code/native-demand-scope-v1",semanticHash:program.semanticHash,
        requests,...stats,...(track?revisionStats:{}),retainedEntries:entries.size-summaries.size,retainedArgumentTuples:tuples.size,argumentTupleBytes:tupleBytes,
        ...(summaries.size?{retainedSummaries:summaries.size,summaryBytes}:{}),
        retainedBytes:bytes,wallNs:Number(process.hrtime.bigint()-start),
        scope:"Exact same-program demand; measured invocation times are inclusive and may overlap. Memory accounting is estimated, not physical RSS."};
    },
    close(){entries.clear();resultEntries.clear();tuples.clear();liveTuples.clear();summaries.clear();sequence=undefined;client.close();}
  };
}
export function runNativeBatch(input,requests,options={}){
  if(!Array.isArray(requests)||!requests.length)throw new Error("Expected native execution requests");
  const program=validateNativeProgram(input),scope=createNativeDemandScope(program,options);
  try{
    const region=options.physicalRegions!==false&&options.sharing!==false&&scope.budget>0?
      tryNativeOwnedBatch(program,requests,{resources:options.resources??nativeResources}):undefined;
    if(region)return {values:region.value,execution:{...scope.report(requests.length),ownedRegion:region.execution}};
    const values=evaluateNativeEntries(program,requests,scope.memo);
    return {values,execution:scope.report(requests.length)};
  }finally{scope.close();}
}
