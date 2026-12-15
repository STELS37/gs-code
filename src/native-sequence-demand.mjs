// Incremental evaluation of immutable sequence revisions through the
// ordinary interpreter. Use the existing affine certificate to select
// either the additive delta law or ordered composition on shared storage
// blocks. The latter is associative, not necessarily commutative.
import {validateNativeProgram,nativeFunctionTotal,nativeArguments,evaluateNative,evaluateNativeEntry,evaluateNativeFunctionBody} from "./native-language.mjs";
import {createNativeDemandScope} from "./native-computation.mjs";
import {synthesizeAffineFold,affineFoldFactor,summarizeAffineFold,composeAffineTransfers,applyAffineTransfer} from "./native-fold-synthesis.mjs";
import {synthesizeVectorFold,summarizeVectorFold,applyVectorFold} from "./native-vector-fold.mjs";
import {evaluateExactMatrixRows,identityExactMatrix,multiplyExactMatrices} from "./native-exact-matrix.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";
import {validateNativeSequenceDelta} from "./native-sequence-delta.mjs";
import {encodeNativeValue} from "./native-values.mjs";
import {nativeSequenceAt,nativeSequenceValues,nativeSequenceSplice,reduceNativeSequenceBlocks} from "./native-persistent-sequence.mjs";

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

// Use the same certified transfer representation as the compiler and
// worker runtime. A leaf summarizes its original source interval; an
// internal node composes left THEN right. The input index is in the cache
// identity only if a coefficient actually depends on the absolute index.
function orderedPlan(program,functions,fn,captures,metrics){
  const scalar=synthesizeAffineFold(fn),vector=scalar?undefined:synthesizeVectorFold(fn),
    finite=!scalar&&!vector&&fn.resultType==="bool"&&fn.parameters[0]?.type==="bool"&&nativeFunctionTotal(program,fn.name);
  if(!scalar&&!vector&&!finite)return;
  const env=new Map(),
    step=(...args)=>{
      metrics.orderedStepEvaluations++;
      fn.parameters.forEach((p,i)=>env.set(p.name,args[i]));
      try{return evaluateNativeFunctionBody(fn,env,functions,new Map());}
      finally{env.clear();}
    };
  if(scalar){
    const [a,b]=mapNativeExpressionGraph([scalar.multiplier,scalar.offset],(n,args)=>
      n.op==="var"&&n.name===fn.parameters[2].name||Boolean(args?.some(Boolean)));
    const flags=Number(scalar.fixedMultiplier)+2*Number(scalar.zeroOffset),
      config=affineFoldFactor(step,captures,flags);
    return {indexSensitive:a||b,accept:seed=>typeof seed==="bigint",
      empty:()=>summarizeAffineFold(step,[],captures,config,flags),
      block:(values,index)=>summarizeAffineFold(step,values,captures,config,flags,index),
      combine:composeAffineTransfers,result:applyAffineTransfer,
      payload:summary=>Object.values(summary)};
  }
  if(finite){
    const [indexSensitive]=mapNativeExpressionGraph([fn.body],(n,args)=>
      n.op==="var"&&n.name===fn.parameters[2].name||Boolean(args?.some(Boolean)));
    // Exhaust the two possible accumulator states, not sampled inputs.
    // Transitive totality is established before evaluating alternatives.
    // Function composition is exact on this closed finite state space.
    return {finite:true,indexSensitive,accept:seed=>typeof seed==="boolean",
      empty:()=>[false,true],
      block(values,index){
        let left=false,right=true;
        for(let i=0;i<values.length;i++){
          const a=step(left,values[i],BigInt(index+i),...captures);
          right=left===right?a:step(right,values[i],BigInt(index+i),...captures);left=a;
        }
        return [left,right];
      },
      combine:(left,right)=>[right[Number(left[0])],right[Number(left[1])]],
      result:(transfer,seed)=>transfer[Number(seed)],payload:summary=>summary};
  }
  const indexSensitive=vector.rows.some(row=>row.some(([,terms])=>terms.some(([,powers])=>
    powers.some((v,i)=>i%2===0&&v===1))));
  return {indexSensitive,accept:seed=>Array.isArray(seed)&&seed.length===vector.width,
    empty:()=>identityExactMatrix(vector.width+1),
    block(values,index){
      const report={},matrix=summarizeVectorFold(step,values,captures,vector,index,0,report);
      metrics.orderedMatrixProducts+=report.matrixProducts??0;
      metrics.orderedMatrixProducts+=report.compositions??0;
      return matrix;
    },
    combine(left,right){metrics.orderedMatrixProducts++;return multiplyExactMatrices(right,left);},
    result:applyVectorFold,payload:summary=>summary};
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
  const storage={};
  let next=before;
  // The original coordinate system remains valid when edits are
  // applied from right to left. Every surviving AVL subtree is shared.
  for(let i=delta.edits.length-1;i>=0;i--){
    const {at,remove,insert}=delta.edits[i];
    next=nativeSequenceSplice(next,at,remove,insert,storage);
  }
  if(next.length!==delta.length)fail("delta length mismatch");
  metrics.copiedUnchangedElements+=storage.flatCopiedCells??0;
  metrics.allocatedLeafCells+=storage.allocatedLeafCells??0;
  return next;
}
const counters=()=>({foldDemands:0,summaryHits:0,summaryBuilds:0,updatedSummaries:0,
  initialOffsetEvaluations:0,deltaOffsetEvaluations:0,unchangedElementsShifted:0,
  invalidatedIndexSummaries:0,fallbackFolds:0,copiedUnchangedElements:0,outputSnapshotElements:0,
  removedElements:0,insertedElements:0,summaryRetentionMisses:0,allocatedLeafCells:0,
  orderedFoldDemands:0,orderedEvaluatedBlocks:0,orderedReusedBlocks:0,orderedEvaluatedElements:0,
  orderedReusedElements:0,orderedCompositions:0,orderedStepEvaluations:0,orderedMatrixProducts:0,
  orderedRetentionMisses:0,orderedBooleanDemands:0});

export function createNativeSequenceExecution(scope,{incremental=true,initialRevision=0}={}){
  let committed,serial=0,nextNode=0,closed=false;
  const nodeIds=new WeakMap();
  function run(input,requests,request){
    if(closed)fail("execution closed");
    const program=validateNativeProgram(input),functions=new Map(program.functions.map(f=>[f.name,f]));
    if(!request||typeof request!=="object"||Array.isArray(request)||
       Object.keys(request).some(k=>!["initial","baseSequenceRevision","deltas"].includes(k)))fail("invalid sequence request");
    const {initial,baseSequenceRevision,deltas=[]}=request,initialize=has(request,"initial");
    if(initialize===has(request,"baseSequenceRevision")||!Array.isArray(deltas)||!Array.isArray(requests)||!requests.length)
      fail("supply initial or baseSequenceRevision and ordered deltas");
    if(!initialize&&(!committed||!Number.isSafeInteger(baseSequenceRevision)||baseSequenceRevision!==committed.revision))
      fail("stale sequence revision; current="+(committed?.revision??"none"));
    // Admit every fixed argument through the normal type boundary once.
    // A designated ints argument is supplied by this demand, not by callers.
    const prepared=requests.map(request=>{
      const fn=functions.get(request?.function),name=request?.sequenceParameter,args=request?.arguments;
      if(!fn||typeof name!=="string"||fn.parameters.find(p=>p.name===name)?.type!=="ints"||
        !args||typeof args!=="object"||Array.isArray(args)||has(args,name))fail("invalid sequence binding");
      return {fn,name,env:nativeArguments(fn,{...args,[name]:[]})};
    });
    const started=process.hrtime.bigint();
    let sequence=initialize?nativeArguments({parameters:[{name:"sequence",type:"ints"}]},{sequence:initial},{persistentSequences:true}).get("sequence"):committed.value,
      token=initialize?++serial:committed.token,
      sequenceRevision=initialize?(committed?committed.revision+1:initialRevision):committed.revision,
      previous;
    if(!Number.isSafeInteger(sequenceRevision)||sequenceRevision<0||!Number.isSafeInteger(sequenceRevision+deltas.length))fail("sequence revision exhausted");
    const initialLength=sequence.length,totals=counters(),epochs=[];
    let metrics=counters();
    function contribution(plan,value,index,delta){
      metrics[delta?"deltaOffsetEvaluations":"initialOffsetEvaluations"]++;
      return plan.offset(value,index);
    }
    function retain(key,record){
      // Only the exact numerical summary survives execution. Do not
      // retain a former function, evaluator closure or sequence root.
      const bytes=128+scope.valueBytes(record.total);
      if(!scope.summary.put(key,record,bytes))metrics.summaryRetentionMisses++;
    }
    function ordered(fn,seed,captures,identity,fallback){
      const plan=orderedPlan(program,functions,fn,captures,metrics);
      if(!plan?.accept(seed))return fallback();
      metrics.orderedFoldDemands++;if(plan.finite)metrics.orderedBooleanDemands++;
      const prefix="ordered:"+identity+":",work={};
      function key(node,index,create=false){
        let id=nodeIds.get(node);
        if(id===undefined&&create){id=++nextNode;nodeIds.set(node,id);}
        if(id===undefined)return;
        return prefix+id+(plan.indexSensitive?":"+index:"");
      }
      const transfer=reduceNativeSequenceBlocks(sequence,{
        empty:plan.empty,block:plan.block,combine:plan.combine,
        read(node,index){
          const k=key(node,index);
          return k===undefined?undefined:scope.summary.get(k);
        },
        write(node,index,summary){
          if(!scope.summary.put(key(node,index,true),summary,scope.valueBytes(plan.payload(summary))))
            metrics.orderedRetentionMisses++;
        }
      },work);
      for(const [source,destination] of [
        ["evaluatedBlocks","orderedEvaluatedBlocks"],["reusedBlocks","orderedReusedBlocks"],
        ["evaluatedElements","orderedEvaluatedElements"],["reusedElements","orderedReusedElements"],
        ["compositions","orderedCompositions"]])metrics[destination]+=work[source]??0;
      return plan.result(transfer,seed);
    }
    scope.memo.fold=(fn,values)=>{
      if(values[0]!==sequence)return;
      metrics.foldDemands++;
      const fallback=()=>{metrics.fallbackFolds++;return undefined;};
      if(!incremental||!scope.budget)return fallback();
      const [,seed,...captures]=values;
      if(captures.some(v=>typeof v!=="bigint"))return fallback();
      const identity=JSON.stringify([scope.implementation(fn.name),captures.map(encodeNativeValue)]),
        key="additive:"+identity;
      const plan=additivePlan(fn,captures);
      if(!plan?.accept(seed))return ordered(fn,seed,captures,identity,fallback);
      const record=scope.summary.get(key);
      if(record?.token===token){
        metrics.summaryHits++;
        return plan.result(record.total,seed);
      }
      if(record&&previous&&record.token===previous.token){
        const {delta,value:oldSequence}=previous;
        if(plan.indexSensitive&&delta.shifted)metrics.invalidatedIndexSummaries++;
        else{
          // Do this only when a current consumer demands the computation.
          // Inactive code/branches need no updates or previous-root history.
          let total=record.total;
          if(!plan.zeroOffset)for(const {at,next,remove,insert} of delta.edits){
            for(let i=0;i<Math.max(remove,insert.length);i++){
              const old=i<remove,newValue=i<insert.length;
              if(old&&newValue&&nativeSequenceAt(oldSequence,at+i)===insert[i]&&(!plan.indexSensitive||at===next))continue;
              if(old)total=plan.sub(total,contribution(plan,nativeSequenceAt(oldSequence,at+i),at+i,true));
              if(newValue)total=plan.add(total,contribution(plan,insert[i],next+i,true));
            }
          }
          metrics.updatedSummaries++;
          retain(key,{total,token});
          return plan.result(total,seed);
        }
      }
      let total=plan.zero(),i=0;
      if(!plan.zeroOffset)for(const value of nativeSequenceValues(sequence))total=plan.add(total,contribution(plan,value,i++,false));
      metrics.summaryBuilds++;
      retain(key,{total,token});
      return plan.result(total,seed);
    };
    function advance(patch){
      const delta=describeDelta(sequence,patch);
      metrics.unchangedElementsShifted=delta.shifted;metrics.removedElements=delta.removed;metrics.insertedElements=delta.inserted;
      previous={value:sequence,token,delta};
      sequence=applyResidentDelta(sequence,delta,metrics);
      token=++serial;sequenceRevision++;
    }
    try{
      // A continuation with new edits requests those new revisions,
      // not a redundant calculation of the previous input under new code.
      const firstEpoch=initialize||!deltas.length?0:1;
      for(let epoch=firstEpoch;epoch<=deltas.length;epoch++){
        metrics=counters();
        const start=process.hrtime.bigint(),prior=scope.work();
        if(epoch)advance(deltas[epoch-1]);
        scope.beginEpoch(sequence,token);
        const values=prepared.map(({fn,name,env})=>{
          env.set(name,sequence);
          // The storage root is already immutable. Returning it does not
          // require an epoch snapshot, even when old values stay visible.
          return evaluateNativeEntry(fn,env,functions,scope.memo);
        });
        for(const key of Object.keys(totals))totals[key]+=metrics[key];
        const work=scope.work();
        for(const key of Object.keys(work))work[key]-=prior[key];
        epochs.push({epoch,sequenceRevision,length:sequence.length,values,execution:{...metrics,...work,wallNs:Number(process.hrtime.bigint()-start)}});
        previous=undefined;
      }
      // Commit the input revision only after all ordered evaluations
      // succeeded. Pure speculative results remain safe under their exact
      // code and input identities; the source token is never recycled.
      committed={value:sequence,token,revision:sequenceRevision};
      return {sequenceRevision,epochs,execution:{...scope.report(requests.length*epochs.length),
        schema:"gs-code/native-sequence-demand-v1",initialLength,epochs:epochs.length,
        ...totals,wallNs:Number(process.hrtime.bigint()-started),
        proof:"Exact additive offsets, certified ordered affine transfers, or exhaustive total Boolean state maps over immutable source-coordinate revisions",
        scope:"Immutable input history. Exact calls and observed point/length dependencies are revalidated on demand; full-source consumers are invalidated conservatively. Ordered element counts describe evaluated or skipped leaf spans, not arithmetic operations; unsupported folds use ordinary execution."}};
    }finally{
      for(const {name,env} of prepared)env.delete(name);
      delete scope.memo.fold;scope.endSequence();
    }
  }
  return {run,close(){closed=true;committed=undefined;}};
}
export function runNativeSequenceDemand(input,requests,request,options={}){
  if(!request||!has(request,"initial")||has(request,"baseSequenceRevision"))fail("standalone sequence demand requires initial input");
  const program=validateNativeProgram(input),scope=createNativeDemandScope(program,{...options,incrementalInvocations:options.incremental!==false});
  const execution=createNativeSequenceExecution(scope,options);
  try{return execution.run(program,requests,request);}
  finally{execution.close();scope.close();}
}
