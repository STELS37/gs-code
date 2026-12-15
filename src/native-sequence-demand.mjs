// Incremental evaluation of a privately owned sequence through the ordinary
// native interpreter. Derive the delta law from existing affine certificates:
// with unit multiplier, the fold is seed + sum(offset(value,index,captures)).
// The scalar and vector cases are the same additive group. No sampled
// equality, assumed associativity of an arbitrary step, or input snapshots.
import {validateNativeProgram,nativeArguments,evaluateNative,evaluateNativeEntry} from "./native-language.mjs";
import {createNativeDemandScope} from "./native-computation.mjs";
import {synthesizeAffineFold} from "./native-fold-synthesis.mjs";
import {synthesizeVectorFold} from "./native-vector-fold.mjs";
import {evaluateExactMatrixRows} from "./native-exact-matrix.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";
import {validateNativeSequenceDelta} from "./native-sequence-delta.mjs";
import {encodeNativeValue} from "./native-values.mjs";

const fail=message=>{throw new Error("GS sequence demand: "+message);};
const has=(o,k)=>Object.hasOwn(o,k);
const scalarAdd=(a,b)=>a+b,scalarSub=(a,b)=>a-b;
const vectorAdd=(a,b)=>a.map((x,i)=>x+b[i]),vectorSub=(a,b)=>a.map((x,i)=>x-b[i]);

function additivePlan(fn,captures){
  if(captures.some(v=>typeof v!=="bigint"))return;
  const scalar=synthesizeAffineFold(fn);
  if(scalar?.fixedMultiplier){
    const names=fn.parameters.map(p=>p.name),env=new Map(names.map((name,i)=>[name,i<3?0n:captures[i-3]])),
      empty=new Map(),memo=new Map();
    // A multiplier specialized by exact captures may become one, even
    // when its unspecialized polynomial is not identically one.
    if(!scalar.unitMultiplier&&evaluateNative(scalar.multiplier,env,empty,memo)!==1n)return;
    const [indexSensitive]=mapNativeExpressionGraph([scalar.offset],(n,args)=>
      n.op==="var"&&n.name===names[2]||Boolean(args?.some(Boolean)));
    return {evidence:scalar.evidence,zero:()=>0n,add:scalarAdd,sub:scalarSub,zeroOffset:scalar.zeroOffset,
      indexSensitive,accept:seed=>typeof seed==="bigint",result:(total,seed)=>seed+total,
      offset(value,index){
        env.set(names[1],value);env.set(names[2],BigInt(index));
        try{return evaluateNative(scalar.offset,env,empty,memo);}
        finally{env.set(names[1],0n);env.set(names[2],0n);}
      }};
  }
  const vector=synthesizeVectorFold(fn);
  if(!vector?.unitMultiplier)return;
  const width=vector.width,rows=vector.rows.slice(0,width).map(row=>row.filter(([j])=>j===width)),
    indexSensitive=rows.some(row=>row.some(([,terms])=>terms.some(([,powers])=>powers.some((v,i)=>i%2===0&&v===1))));
  return {evidence:vector.evidence,zero:()=>Array(width).fill(0n),add:vectorAdd,sub:vectorSub,zeroOffset:vector.zeroOffset,
    indexSensitive,accept:seed=>Array.isArray(seed)&&seed.length===width,
    result:(total,seed)=>Object.freeze(vectorAdd(seed,total)),
    offset(value,index){
      return evaluateExactMatrixRows(rows,[value,BigInt(index),...captures]).map(row=>row[0]?.[1]??0n);
    }};
}

// The wire delta is already canonical. Interpret its offsets against the
// old input, deriving both old and new coordinates without scanning it.
function describeDelta(before,patch){
  const length=validateNativeSequenceDelta(before,patch),edits=[];
  let shift=0,last=0,shifted=0,removed=0,inserted=0;
  for(const [at,remove,wire] of patch.edits){
    if(shift)shifted+=at-last;
    const insert=wire.map(v=>BigInt(v));
    edits.push({at,remove,insert,next:at+shift});
    shift+=insert.length-remove;last=at+remove;removed+=remove;inserted+=insert.length;
  }
  if(shift)shifted+=before.length-last;
  return {length,edits,shifted,removed,inserted};
}
function applyResidentDelta(before,delta,metrics){
  if(!delta.shifted){
    // Point replacements and edits at the tail do not move an unchanged
    // element. No array clone, splice expansion or full input admission.
    for(const {next,insert} of delta.edits)for(let i=0;i<insert.length;i++)before[next+i]=insert[i];
    before.length=delta.length;
    return before;
  }
  const next=new Array(delta.length);
  let read=0,write=0;
  for(const {at,remove,insert} of delta.edits){
    while(read<at){next[write++]=before[read++];metrics.copiedUnchangedElements++;}
    for(const value of insert)next[write++]=value;
    read=at+remove;
  }
  while(read<before.length){next[write++]=before[read++];metrics.copiedUnchangedElements++;}
  if(write!==next.length)fail("delta length mismatch");
  return next;
}
const counters=()=>({foldDemands:0,summaryHits:0,summaryBuilds:0,updatedSummaries:0,
  initialOffsetEvaluations:0,deltaOffsetEvaluations:0,unchangedElementsShifted:0,
  invalidatedIndexSummaries:0,fallbackFolds:0,copiedUnchangedElements:0,outputSnapshotElements:0,
  removedElements:0,insertedElements:0,summaryRetentionMisses:0});

export function runNativeSequenceDemand(input,requests,{initial,deltas=[]},{resources,maxMemoBytes,sharing=true,incremental=true}={}){
  const program=validateNativeProgram(input),functions=new Map(program.functions.map(f=>[f.name,f]));
  if(!Array.isArray(requests)||!requests.length||!Array.isArray(deltas))fail("expected requests and ordered deltas");
  // Admit every fixed argument through the normal type boundary once.
  // A designated ints argument is supplied by this demand, not by callers.
  const prepared=requests.map(request=>{
    const fn=functions.get(request?.function),name=request?.sequenceParameter,args=request?.arguments;
    if(!fn||typeof name!=="string"||fn.parameters.find(p=>p.name===name)?.type!=="ints"||
      !args||typeof args!=="object"||Array.isArray(args)||has(args,name))fail("invalid sequence binding");
    return {fn,name,env:nativeArguments(fn,{...args,[name]:[]})};
  });
  const started=process.hrtime.bigint();
  let sequence=nativeArguments({parameters:[{name:"sequence",type:"ints"}]},{sequence:initial}).get("sequence").slice();
  const initialLength=sequence.length,scope=createNativeDemandScope(program,{resources,maxMemoBytes,sharing}),
    totals=counters(),epochs=[];
  let metrics=counters();
  function contribution(plan,value,index,delta){
    metrics[delta?"deltaOffsetEvaluations":"initialOffsetEvaluations"]++;
    return plan.offset(value,index);
  }
  function retain(key,record){
    // Count the retained numerical payload and estimated metadata; the
    // proved immutable plan is already owned by the compiler.
    const bytes=256+scope.valueBytes(record.captures)+scope.valueBytes(record.total);
    if(!scope.summary.put(key,record,bytes))metrics.summaryRetentionMisses++;
  }
  scope.memo.fold=(fn,values)=>{
    if(values[0]!==sequence)return;
    metrics.foldDemands++;
    const fallback=()=>{metrics.fallbackFolds++;return undefined;};
    if(!incremental||!scope.budget)return fallback();
    const [,seed,...captures]=values;
    if(captures.some(v=>typeof v!=="bigint"))return fallback();
    const key=JSON.stringify(["additive-fold",scope.implementation(fn.name),captures.map(encodeNativeValue)]);
    let record=scope.summary.get(key);
    if(record){
      if(!record.plan.accept(seed))return fallback();
      metrics.summaryHits++;
      return record.plan.result(record.total,seed);
    }
    const plan=additivePlan(fn,captures);
    if(!plan?.accept(seed))return fallback();
    let total=plan.zero();
    if(!plan.zeroOffset)for(let i=0;i<sequence.length;i++)total=plan.add(total,contribution(plan,sequence[i],i,false));
    record={plan,total,captures};
    metrics.summaryBuilds++;
    retain(key,record);
    return plan.result(total,seed);
  };
  function advance(patch){
    const delta=describeDelta(sequence,patch);
    metrics.unchangedElementsShifted=delta.shifted;metrics.removedElements=delta.removed;metrics.insertedElements=delta.inserted;
    // Nothing derived from the previous mutable binding survives an
    // epoch except these independently proved additive summaries.
    scope.beginEpoch(undefined);
    for(const key of scope.summary.keys()){
      const record=scope.summary.get(key);
      if(!record)continue;
      const {plan}=record;
      if(plan.indexSensitive&&delta.shifted){
        // The changed absolute index changes the offset of a surviving
        // element. Until a symbolic shift law is available, rebuild on
        // demand instead of treating that unchanged value as unchanged work.
        scope.summary.delete(key);metrics.invalidatedIndexSummaries++;continue;
      }
      let total=record.total;
      if(!plan.zeroOffset)for(const {at,next,remove,insert} of delta.edits){
        for(let i=0;i<Math.max(remove,insert.length);i++){
          const old=i<remove,newValue=i<insert.length;
          if(old&&newValue&&sequence[at+i]===insert[i]&&(!plan.indexSensitive||at===next))continue;
          if(old)total=plan.sub(total,contribution(plan,sequence[at+i],at+i,true));
          if(newValue)total=plan.add(total,contribution(plan,insert[i],next+i,true));
        }
      }
      metrics.updatedSummaries++;
      retain(key,{...record,total});
    }
    sequence=applyResidentDelta(sequence,delta,metrics);
  }
  try{
    for(let epoch=0;epoch<=deltas.length;epoch++){
      metrics=counters();
      const start=process.hrtime.bigint();
      if(epoch)advance(deltas[epoch-1]);
      scope.beginEpoch(sequence);
      let snapshot;
      const values=prepared.map(({fn,name,env})=>{
        env.set(name,sequence);
        const value=evaluateNativeEntry(fn,env,functions,scope.memo);
        // The native language has value semantics. If a program returns
        // its input (even through several calls), publish one immutable
        // snapshot for this epoch, never the next epoch's mutable buffer.
        if(value!==sequence)return value;
        if(!snapshot){snapshot=Object.freeze(sequence.slice());metrics.outputSnapshotElements+=sequence.length;}
        return snapshot;
      });
      for(const key of Object.keys(totals))totals[key]+=metrics[key];
      epochs.push({epoch,length:sequence.length,values,execution:{...metrics,wallNs:Number(process.hrtime.bigint()-start)}});
    }
    return {epochs,execution:{...scope.report(requests.length*epochs.length),
      schema:"gs-code/native-sequence-demand-v1",initialLength,epochs:epochs.length,
      ...totals,wallNs:Number(process.hrtime.bigint()-started),
      proof:"unit affine multiplier; exact additive offsets over validated source-coordinate edits",
      scope:"One accepted program and private ordered input history. Offset counts measure actual incremental work; unsupported folds use ordinary execution."}};
  }finally{
    for(const {name,env} of prepared)env.delete(name);
    scope.close();
  }
}
