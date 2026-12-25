import { validateNativeProgram, nativeFunctionTotal, nativeArguments, nativeOrdinalPredicatePlan, evaluateNativeOrdinalPredicate, intersectNativeOrdinalIntervals, nativeOrdinalIntervalContains, evaluateNative, evaluateNativeEntry, evaluateNativeFunctionBody, evaluateNativeCountedRecurrence, isAdmittedNativeSequence, nativeDependencies } from "./native-language.mjs";
import { createNativeDemandScope } from "./native-computation.mjs";
import { recurrencePolynomialTerms, termExpression, sameTerms, reduceRecurrenceScale, additivePolynomialRecurrence, extractEventRecurrence, executeEventRecurrence } from "./native-recurrence-scaled.mjs";
import { specializeNativeMoments, specializeNativeOrdinalStream, addNativeMomentPoint as addMomentPoint, mapNativeExpressionGraph, nativeExpressionObjectHash, evaluateNativeGraph, shareNativeExpressionRoots, specializeNativeJointMoments, evaluateNativeMomentBatch, encodeNativeExpressionGraph, nativeExpressionGraphStats } from "./native-expression-graph.mjs";
import { synthesizeAffineFold, synthesizeObservedAffineFold, synthesizeObservedAdditiveBasis, synthesizeObservedMomentSpan, observedMomentRowCost, synthesizeAffineIndexPlan, translateNativeMoments, translateAffinePolynomial, affineFoldFactor, summarizeAffineFold, composeAffineTransfers, applyAffineTransfer, nativeCollectionPlans, nativeResidentStreamShape, nativeEqualityFoldPlan } from "./native-collection-opt.mjs";
import { isNativeInvocation, encodeNativeValue, nativeRecordFields, nativeScalarProductType, nativeFieldName, nativeSequenceElementType, nativeGenericSequenceType, persistentNativeSequenceValue, nativeCollectionStorage, nativeCollectionLength, nativeCollectionAt, nativeChoiceCases, nativeCaseType, variant, decodeNativeValue, nativeRecordValueObject, nativeEqual } from "./native-values.mjs";
import { planNativeKeyedChange, validNativeKey, nativeStructuralFlatEqual } from "./native-http.mjs";
import { nativeFoldAbsorption, nativeLazyOperators, nativeStrictOperators } from "./native-semantics.mjs";
import { nativeRegionScalarExpression, nativeRecordReadPaths, nativeRecordVariablePaths, nativeRegionScalarBinding, prepareNativeMultiGraph } from "./native-owned-sequence.mjs";
import { nativeSequenceAt, nativeSequenceValues, nativeSequenceLeafReferences, nativeSequenceSplices, reduceNativeSequenceBlocks, reduceNativeAlignedSequenceBlocks, projectNativeSequenceBlocks, scanNativeSequenceBlocks, isNativePersistentSequence, aliasNativeSequence, aliasNativeStorage, isNativePersistentStorage, nativeTypedStorageSplices, nativeSequenceWeakWitness, restoreNativeSequenceWeakWitness, nativeSequenceSameRoot, nativeProjectionNodeValues, createNativeSequenceReader, knownNativeSequence, isNativeSequence, nativeSequenceCommonEdge, visitNativeSequenceDifferences } from "./native-persistent-sequence.mjs";
import { nativeFunctions as geometry } from "../scripts/legacy-archive/generated/native-state-directory.mjs";
import { hashObject } from "./snapshot.mjs";
import { nativeFunctions as laws } from "../scripts/legacy-archive/generated/native-storage.mjs";
import { createHash } from "node:crypto";
import { createNativeIntegerBasis, isNativeArithmeticRegion } from "./native-polynomial.mjs";
import { availableParallelism, cpus } from "node:os";
import { readFileSync, statSync } from "node:fs";

// Incremental evaluation of immutable sequence revisions through the
// ordinary interpreter. Use the existing affine certificate to select
// either the additive delta law or ordered composition on shared storage
// blocks. The latter is associative, not necessarily commutative.

const fail=message=>{throw new Error("GS sequence demand: "+message);};
const has=(o,k)=>Object.hasOwn(o,k);
const record=o=>o!==null&&typeof o==="object"&&!Array.isArray(o);
const LEGACY_SOURCE="";
// A positional scalar executor contains only an immutable typed term,
// its ABI and the generated semantic operators. The caller supplies
// actual state and observation capabilities on every invocation.
const observedScalarExecutors=new WeakMap();
// Incidence masks describe positions in one leaf (at most 256 rows).
// The proof already established which rows can change; walking the
// remaining positions would not provide any additional evidence.
function visitObservedRepairRows(count,mask,visit){
  if(mask===(1n<<BigInt(count))-1n){
    for(let j=0;j<count;j++)visit(j);
    return count;
  }
  let visited=0,origin=0;
  while(mask){
    let word=Number(mask&0xffffffffn)>>>0;
    while(word){
      const bit=word&-word;
      visit(origin+31-Math.clz32(bit));
      word=(word^bit)>>>0;visited++;
    }
    mask>>=32n;origin+=32;
  }
  return visited;
}
const lengthsOf=sources=>Object.fromEntries([...sources].map(([name,state])=>[name,nativeCollectionLength(state.value)]));
// Bind source capabilities at typed record paths, not by cloning or
// decoding their contents. A dotted key is just a path through existing
// product fields; the ordinary native argument admission validates all
// fixed values and the complete shape once.
function prepareSequenceBindings(fn,args,bindings,sources){
  const parameters=new Map(fn.parameters.map(p=>[p.name,p.type])),trees=new Map();
  for(const [path,source] of Object.entries(bindings)){
    const names=path.split(".");
    if(!names.every(nativeFieldName)||typeof source!=="string"||!sources.has(source)||!parameters.has(names[0]))
      fail("invalid sequence binding");
    let type=parameters.get(names[0]),children=trees,node;
    for(let i=0;i<names.length;i++){
      const name=names[i];
      node=children.get(name);
      if(!node){node={children:new Map()};children.set(name,node);}
      if(node.source!==undefined)fail("overlapping sequence binding");
      if(i+1===names.length){
        if(!nativeSequenceElementType(type)||type!==sources.get(source).type||node.children.size)fail("invalid sequence binding");
        node.source=source;break;
      }
      type=nativeRecordFields(type)?.find(field=>field.name===names[i+1])?.type;
      if(!type)fail("invalid sequence binding");
      children=node.children;
    }
  }
  function placeholder(node,present,raw){
    if(node.source!==undefined){
      if(present)fail("sequence binding replaces an explicit argument");
      return [];
    }
    if(present&&!record(raw))fail("invalid sequence binding record");
    const fields=new Map(Object.entries(present?raw:{}));
    for(const [name,child] of node.children)fields.set(name,placeholder(child,fields.has(name),fields.get(name)));
    return Object.fromEntries(fields);
  }
  const admitted=new Map(Object.entries(args));
  for(const [name,tree] of trees)admitted.set(name,placeholder(tree,admitted.has(name),admitted.get(name)));
  const env=nativeArguments(fn,Object.fromEntries(admitted)),items=[...trees].map(([name,tree])=>({name,tree,base:env.get(name)}));
  return {fn,items,env};
}
function bindSequenceValue(base,tree,sources){
  if(tree.source!==undefined)return sources.get(tree.source).value;
  return Object.freeze(Object.fromEntries(Object.entries(base).map(([name,value])=>{
    const child=tree.children.get(name);
    return [name,child?bindSequenceValue(value,child,sources):value];
  })));
}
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
    const [dependencies]=mapNativeExpressionGraph([scalar.offset],(n,args)=>
      n.op==="var"?Number(n.name===names[1])+2*Number(n.name===names[2]):(args??[]).reduce((bits,v)=>bits|v,0));
    const sensitive=Boolean(dependencies&2),split=(sensitive||!(dependencies&1))&&!scalar.zeroOffset?
      synthesizeAffineIndexPlan(fn)?.separable:undefined,
      offset=split?.offset??scalar.offset,indexSensitive=sensitive&&!split;
    return {evidence:scalar.evidence,zero:()=>0n,add:scalarAdd,sub:scalarSub,
      kind:split?"separable-index":"ordinary-offset",zeroOffset:split?.zeroOffset??scalar.zeroOffset,
      indexSensitive,accept:seed=>typeof seed==="bigint",
      result(total,seed,length){
        if(!split)return seed+total;
        env.set(names[2],BigInt(length));
        try{return seed+total+evaluateNative(split.prefix.numerator,env,empty,memo)/split.prefix.denominator;}
        finally{env.set(names[2],0n);}
      },
      offset(value,index){
        env.set(names[1],value);env.set(names[2],BigInt(index));
        try{return evaluateNative(offset,env,empty,memo);}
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

// Relative-index affine transfer: for a block of length L, the
// accumulator transformation is M*a+P(origin). The right block starts
// at origin+L, so composing transfers uses exact Horner translation.
// The storage node's identity is now independent of its absolute index.
function relativePlan(fn,captures,metrics){
  const plan=synthesizeAffineIndexPlan(fn)?.relative;
  if(!plan)return;
  const names=fn.parameters.map(p=>p.name),env=new Map(names.map((name,i)=>[name,i<3?0n:captures[i-3]])),
    functions=new Map(),memo=new Map(),evaluate=term=>evaluateNative(term,env,functions,memo),
    factor=plan.fixedMultiplier?evaluate(plan.multiplier):undefined,
    shift=factor!==undefined&&factor>0n&&(factor&(factor-1n))===0n?BigInt(factor.toString(2).length-1):undefined,
    zero=()=>Array(plan.degree+1).fill(0n);
  const empty=()=>({length:0,multiplier:1n,coefficients:zero()});
  function combine(left,right){
    const translated=translateAffinePolynomial(right.coefficients,BigInt(left.length)),
      scale=shift!==undefined?x=>x<<(shift*BigInt(right.length)):x=>right.multiplier*x;
    return {length:left.length+right.length,multiplier:shift!==undefined?1n:right.multiplier*left.multiplier,
      coefficients:left.coefficients.map((x,i)=>scale(x)+translated[i])};
  }
  return {relative:true,indexSensitive:false,kind:"relative-polynomial",accept:seed=>typeof seed==="bigint",empty,combine,
    block(values){
      let multiplier=1n,coefficients=zero();
      for(let i=0;i<values.length;i++){
        env.set(names[1],values[i]);
        const a=factor??evaluate(plan.multiplier),
          b=translateAffinePolynomial(plan.coefficients.map(evaluate),BigInt(i));
        metrics.relativeCoefficientEvaluations++;
        if(shift===undefined)multiplier*=a;
        coefficients=coefficients.map((x,j)=>a*x+b[j]);
      }
      env.set(names[1],0n);
      return {length:values.length,multiplier,coefficients};
    },
    result(summary,seed){return (shift===undefined?summary.multiplier*seed:seed<<(shift*BigInt(summary.length)))+summary.coefficients[0];},
    payload:summary=>[summary.length,summary.multiplier,...summary.coefficients]};
}

// Use the same certified transfer representation as the compiler and
// worker runtime. A leaf summarizes its original source interval; an
// internal node composes left THEN right. The input index is in the cache
// identity only if a coefficient actually depends on the absolute index.
function orderedPlan(program,functions,fn,captures,metrics,preferRelative){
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
    if(preferRelative&&!a&&b){
      const relative=relativePlan(fn,captures,metrics);
      if(relative)return relative;
    }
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

const transitionIndexDependencies=new WeakMap();
function transitionUsesIndex(fn,position=2){
  const prior=transitionIndexDependencies.get(fn);
  if(prior?.has(position))return prior.get(position);
  // Named invocations have no implicit caller environment. If the
  // index is absent from every executed expression, no transitive call
  // can receive it. Preconditions count as executed expressions.
  const name=fn.parameters[position].name,
    sensitive=mapNativeExpressionGraph([fn.body,...fn.requires],(n,args)=>
      n.op==="var"&&n.name===name||Boolean(args?.some(Boolean))).some(Boolean);
  if(Object.isFrozen(fn)){
    const indices=prior??new Map();
    indices.set(position,sensitive);transitionIndexDependencies.set(fn,indices);
  }
  return sensitive;
}

// The wire delta is already canonical. Interpret its offsets against the
// old input, deriving both old and new coordinates without scanning it.
function describeDelta(before,patch){
  const type=nativeGenericSequenceType(before),baseLength=nativeCollectionLength(before),typedInserts=new Map();
  const length=type?validateNativeEditCoordinates(baseLength,patch,(at,remove,wire)=>{
    const admitted=nativeArguments({parameters:[{name:"sequence",type}]},{sequence:wire},{persistentSequences:true}).get("sequence"),
      insert=Array.from(nativeCollectionStorage(admitted));
    typedInserts.set(wire,insert);
    return remove===insert.length&&insert.every((item,i)=>nativeEqual(item,nativeCollectionAt(before,at+i)));
  }):validateNativeSequenceDelta(before,patch);
  return describeTypedEdits(baseLength,patch.edits.map(([at,remove,wire])=>({at,remove,insert:type?typedInserts.get(wire):wire.map(v=>BigInt(v))})),length);
}
function describeTypedEdits(baseLength,changes,length){
  const edits=[];
  let shift=0,last=0,shifted=0,removed=0,inserted=0;
  for(const {at,remove,insert} of changes){
    if(shift)shifted+=at-last;
    edits.push({at,remove,insert,next:at+shift});
    shift+=insert.length-remove;last=at+remove;removed+=remove;inserted+=insert.length;
  }
  if(shift)shifted+=baseLength-last;
  return {length,edits,shifted,removed,inserted};
}
function applyResidentDelta(before,delta,metrics){
  const storage={},type=nativeGenericSequenceType(before);
  const next=type?persistentNativeSequenceValue(type,nativeTypedStorageSplices(before.values,delta.edits,storage)):
    nativeSequenceSplices(before,delta.edits,storage);
  if(nativeCollectionLength(next)!==delta.length)fail("delta length mismatch");
  metrics.copiedUnchangedElements+=storage.flatCopiedCells??0;
  metrics.allocatedLeafCells+=storage.allocatedLeafCells??0;
  return next;
}
const counters=()=>({foldDemands:0,summaryHits:0,summaryBuilds:0,updatedSummaries:0,
  initialOffsetEvaluations:0,deltaOffsetEvaluations:0,unchangedElementsShifted:0,
  invalidatedIndexSummaries:0,fallbackFolds:0,copiedUnchangedElements:0,outputSnapshotElements:0,
  recursiveValueDeltas:0,patchedSequenceCells:0,removedElements:0,insertedElements:0,summaryRetentionMisses:0,allocatedLeafCells:0,
  orderedFoldDemands:0,orderedEvaluatedBlocks:0,orderedReusedBlocks:0,orderedEvaluatedElements:0,
  orderedReusedElements:0,orderedCompositions:0,orderedStepEvaluations:0,orderedMatrixProducts:0,
  orderedRetentionMisses:0,orderedBooleanDemands:0,separableIndexDemands:0,
  relativeFoldDemands:0,relativeCoefficientEvaluations:0,relativeEvaluatedElements:0,relativeReusedElements:0,
  relativeCompositions:0,momentDemands:0,momentHits:0,momentBuilds:0,
  momentUpdated:0,momentElementEvaluations:0,momentCoefficients:0,vectorMomentDemands:0,
  lineageRetained:0,lineageRetentionMisses:0,lineageReused:0,lineageTransitions:0,
  lineageMisses:0,lineageCombinedContributions:0,lengthOnlyFoldDemands:0,
  lengthOnlyStepEvaluations:0,lengthOnlyMatrixProducts:0,composedMomentDemands:0,changedSources:0,
  transitionFoldDemands:0,transitionEvaluatedBlocks:0,transitionReusedBlocks:0,transitionEvaluatedElements:0,
  transitionReusedElements:0,transitionCompositions:0,transitionStateMisses:0,transitionRetentionMisses:0,
  derivedFoldDemands:0,projectedSequenceDemands:0,projectionEvaluatedBlocks:0,projectionReusedBlocks:0,
  projectionEvaluatedElements:0,projectionReusedElements:0,projectionCompositions:0,projectionRetentionMisses:0,
  firstMatchDemands:0,firstMatchStepEvaluations:0,firstMatchReusedElements:0,firstMatchSkippedElements:0,
  firstMatchCompositions:0,firstMatchRetentionMisses:0,
  residentJointDemands:0,residentMomentSourceReads:0,residentMomentBlockHits:0,
  residentMomentBlockBuilds:0,residentMomentReusedElements:0,residentMomentEvaluatedRows:0,
  residentMomentCompositions:0,residentMomentRetentionMisses:0,residentMomentPlanHits:0,
  residentMomentPlanBuilds:0,
  observedFoldDemands:0,observedAffineDemands:0,observedTransitionDemands:0,
  observedStepEvaluations:0,observedReads:0,observedImpactChecks:0,observedPointChecks:0,
  observedInvalidatedBlocks:0,observedStateMisses:0,observedEvaluatedBlocks:0,
  observedReusedBlocks:0,observedEvaluatedRows:0,observedReusedRows:0,
  observedCompositions:0,observedRetentionMisses:0,
  observedRepairBlocks:0,observedPatchedRows:0,observedReusedWithinBlock:0,
  observedRepairVisitedRows:0,observedRepairAvoidedRows:0,
  observedIncidenceRetentionMisses:0,observedProjectionDemands:0,
  observedProjectionEvaluatedRows:0,observedProjectionReusedRows:0,observedProjectionUnchangedBlocks:0,
  observedFilterDemands:0,observedFilterEvaluatedRows:0,observedFilterReusedRows:0,observedFilterUnchangedBlocks:0,
  observedDerivedSources:0,observedDerivedDiffs:0,
  observedPackedPoints:0,observedPackedPayloadBytes:0,observedPackedRows:0,
  observedCoverageOnlyRetentions:0,observedScalarPlans:0,observedScalarPlanRows:0,
  observedScalarPlanBuilds:0,observedScalarPlanReuses:0,
  observedPhysicalReads:0,observedDirectDemands:0,observedDirectRows:0,
  observedPullDemands:0,observedPullProjectedRows:0,observedPullCacheHits:0,
  observedPullEvidenceReplays:0,observedPullMemoBytes:0,
  observedPullSharedHits:0,observedPullSharedViews:0,observedPullFolds:0,observedPullFoldHits:0,
  observedPullMemoSkips:0,observedPullProbationBytes:0,observedPullWorkspaceBytes:0,observedPullScalarBytes:0,
  observedPullProbationNodes:0,observedPullAlignedGroups:0,observedPullAlignedSinks:0,
  observedPullAlignedRows:0,observedPullAlignedDriverReads:0,observedPullRowHits:0,
  observedPullRowWorkspaceBytes:0,observedPullEvidenceShares:0,observedPullTransferShares:0,
  observedPullLawSharedLeaves:0,observedPullLawSharedRows:0,observedPullLawComparedRows:0,
  observedPullEvidenceValidationHits:0,
  observedProofValidationHits:0,observedProofValidationWorkspaceBytes:0,
  observedProofCoverageReuses:0,observedProofCoverageBuilds:0,
  observedPullBasisConsumers:0,observedPullBasisTerms:0,observedPullBasisCombinations:0,
  observedPullBasisRows:0,observedPullBasisGroups:0,observedPullBasisPrefixes:0,
  observedPullSpanGroups:0,observedPullSpanRank:0,observedPullSpanWidth:0,observedPullSpanRejections:0,observedPullFactoredConsumers:0,
  observedPullSpanProofBuilds:0,observedPullSpanProofReuses:0,
  observedPullEconomyCandidates:0,observedPullEconomyDirect:0,observedPullEconomyResident:0,
  observedPullEconomyQuotedRows:0,observedPullEconomyProbes:0,
  observedPullCostSamples:0,observedPullCostForecasts:0,observedPullCostSelections:0,
  observedPullCostCpuNs:0,observedPullCostProfileBytes:0,observedPullCostDeclines:0,
  observedPullRepairCostSamples:0,observedPullRepairCostForecasts:0,
  residentStreamDemands:0,residentStreamGroups:0,residentStreamProducerStages:0,
  residentStreamInputReads:0,residentStreamStageEvaluations:0,residentStreamSinkEvaluations:0,
  residentStreamEvaluatedBlocks:0,residentStreamEvaluatedRows:0,residentStreamReusedBlocks:0,
  residentStreamReusedRows:0,residentStreamSkippedRows:0,residentStreamCompositions:0,
  residentStreamRetentionMisses:0,residentOrdinalDemands:0,residentOrdinalEliminatedStages:0,
  residentOrdinalMomentUpdates:0,residentOrdinalTranslations:0,
  positionalGuardDemands:0,positionalGuardChecks:0,positionalGuardReusedRows:0,
  positionalGuardInvalidatedBlocks:0,positionalGuardCompositions:0,positionalGuardDerivedRows:0,
  residentAlignedDemands:0,residentAlignedGroups:0,residentAlignedPartitions:0,
  residentAlignedSourceReads:0,residentAlignedSecondaryReads:0,residentAlignedFixedReads:0,
  keyedFoldDemands:0,keyedFoldProbes:0,keyedFoldIndexBuilds:0,keyedFoldIndexUpdates:0,
  keyedFoldIndexHits:0,keyedFoldLoadedCells:0,keyedFoldLoadedBlocks:0,keyedFoldAffectedKeys:0,
  keyedFoldRetentionMisses:0,keyedOuterDemands:0,keyedOuterEvaluatedRows:0,keyedOuterReusedRows:0,keyedOuterLookups:0,keyedOuterChecks:0,observedFieldReads:0,observedFieldChecks:0,
  observedDynamicFieldRows:0,observedDynamicFieldOmissions:0,
  observedFieldFactHits:0,observedFieldFactEvaluations:0});

export function createNativeSequenceExecution(scope,{incremental=true,initialRevision=0,retainHistory=false,jointMoments=true,observedBlocks=true,residentStreams=true,observedScalarPlans=true,observedPull=true,observedPullAdaptive=true,observedPullAligned=true,observedPullReadLaws=true,observedPullMoments=true,observedPullSpan=true,observedPullEconomy=true,observedPullFeedback=true,observedSparseRepair=true,observedProofReuse=true,positionalGuards=true,alignedStreams=true,observedFilters=true,keyedFolds=true,keyedOuter=true,fieldObservations=true,dynamicFields=true,sharedFieldFacts=true}={}){
  let committed,serial=0,nextSource=0,nextNode=0,nextNamespace=0,closed=false,lineageBytes=0;
  const nodeIds=new WeakMap(),lineage=[],sharedReadRelations=new WeakSet(),repeatedProofRelations=new WeakSet();
  // Store only sparse changed values, never old input roots or programs.
  // This disposable lineage shares the existing cache, and is capped
  // separately so historical changes cannot displace all live summaries.
  function pruneHistory(limit){
    while(lineage.length&&(lineageBytes>limit||lineage.length>128)){
      const entry=lineage.shift();lineageBytes-=entry.bytes;
      scope.summary.delete(entry.key);
    }
  }
  function discardHistory(select){
    for(let i=lineage.length-1;i>=0;i--){
      const entry=lineage[i];if(!select(entry))continue;
      lineage.splice(i,1);lineageBytes-=entry.bytes;scope.summary.delete(entry.key);
    }
  }
  function rememberTransition(id,before,delta,from,to,metrics){
    if(!retainHistory||!incremental)return;
    const limit=Math.min(1024*1024,Math.floor(scope.budget/8)),
      max=Math.min(64*1024,limit);
    pruneHistory(limit);
    if(!max||128+64*delta.edits.length+40*(delta.removed+delta.inserted)>max){
      metrics.lineageRetentionMisses++;return;
    }
    let bytes=128;
    const edits=[];
    for(const {at,next,remove,insert} of delta.edits){
      const removed=[];
      bytes+=64;
      for(const value of nativeSequenceValues(before,at,at+remove)){
        bytes+=8+scope.valueBytes(value);
        if(bytes>max){metrics.lineageRetentionMisses++;return;}
        removed.push(value);
      }
      for(const value of insert){
        bytes+=8+scope.valueBytes(value);
        if(bytes>max){metrics.lineageRetentionMisses++;return;}
      }
      edits.push({at,next,remove,insert,removed});
    }
    const key="lineage:"+id+":"+to;
    // Keep at most a small fraction of the numerical retention budget.
    pruneHistory(Math.max(0,limit-bytes-128));
    if(scope.summary.put(key,{from,shifted:delta.shifted,edits,bytes},bytes)){
      lineage.push({key,to,bytes:bytes+128});lineageBytes+=bytes+128;
      pruneHistory(limit);metrics.lineageRetained++;
    }else metrics.lineageRetentionMisses++;
  }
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
    const started=process.hrtime.bigint(),startingSerial=serial;
    let succeeded=false,epochToken=initialize?++serial:committed.token,
      sequenceRevision=initialize?(committed?committed.revision+1:initialRevision):committed.revision,
      named=initialize?!Array.isArray(initial):committed.named,
      sources=initialize?new Map():new Map(committed.sources);
    if(!Number.isSafeInteger(sequenceRevision)||sequenceRevision<0||!Number.isSafeInteger(sequenceRevision+deltas.length))fail("sequence revision exhausted");
    if(initialize){
      if(named&&(!record(initial)||!Object.keys(initial).length||Object.keys(initial).includes(LEGACY_SOURCE)))fail("invalid named sources");
      const admitted=new Map(),entries=named?Object.entries(initial).sort(([a],[b])=>a<b?-1:a>b?1:0):[[LEGACY_SOURCE,initial]];
      for(const [name,raw] of entries){
        // Repeated encoded inputs can share physical storage, but must
        // have distinct symbolic identities before independent edits.
        const typed=named&&record(raw),type=typed?raw.type:"ints",wire=typed?raw.values:raw;
        if(typed&&(Object.keys(raw).length!==2||!has(raw,"type")||!has(raw,"values"))||
          typeof type!=="string"||!nativeSequenceElementType(type)||!Array.isArray(wire))fail("invalid typed sequence source");
        let byType=admitted.get(wire);
        if(!byType){byType=new Map();admitted.set(wire,byType);}
        const value=byType.get(type)??nativeArguments({parameters:[{name:"sequence",type}]},{sequence:wire},{persistentSequences:true}).get("sequence");
        byType.set(type,value);
        const alias=type==="ints"?aliasNativeSequence(value):persistentNativeSequenceValue(type,aliasNativeStorage(value.values));
        sources.set(name,{id:++nextSource,type,value:alias,token:epochToken});
      }
    }
    // Admit fixed operands once. Each bound leaf is a sequence
    // parameter or typed record field of the source's exact type.
    const prepared=requests.map(request=>{
      const fn=functions.get(request?.function),args=request?.arguments;
      if(!fn||!record(args))fail("invalid sequence binding");
      const bindings=named?request.sequenceBindings:typeof request.sequenceParameter==="string"?{[request.sequenceParameter]:LEGACY_SOURCE}:undefined;
      if((named&&request.sequenceParameter!==undefined)||(!named&&(request.sequenceBindings!==undefined||!nativeFieldName(request.sequenceParameter)))||
         !record(bindings)||!Object.keys(bindings).length)fail("invalid sequence binding");
      return prepareSequenceBindings(fn,args,bindings,sources);
    });
    const initialLengths=lengthsOf(sources),totals=counters(),epochs=[],previous=new Map();
    let metrics=counters(),sourceByValue=new Map(),observedImpacts=new Map(),observedDerived=new Map(),derivedStates=new Map(),keyedProbation=new Map();
    // One bounded revision-local ledger for already interned shared
    // evidence. It owns neither an input root nor a persistent proof.
    let validationLease,validationLedger,validationEntries=0,validationCapacity=0,validationAttempted=false,
      fieldFacts,fieldFactBytes=0,fieldFactLimit=0;
    function releaseValidation(){
      validationLease?.release();validationLease=undefined;validationLedger=undefined;
      validationEntries=0;validationCapacity=0;validationAttempted=false;
      fieldFacts=undefined;fieldFactBytes=fieldFactLimit=0;
    }
    function observationWorkspace(){
      if(validationAttempted)return;
      validationAttempted=true;
      const bytes=Math.min(32768,Math.floor(scope.budget/64));
      if(bytes<1024)return;
      const lease=scope.reserveWorkspace("native-observed-validation",bytes);
      if(lease.status!=="reserved")return;
      validationLease=lease;validationCapacity=Math.floor(lease.bytes/256);
      validationLedger=new WeakMap();
      metrics.observedProofValidationWorkspaceBytes+=lease.bytes;
    }
    // The already admitted revision workspace also shares exact scalar
    // field facts, independently of the incidence of any one sink.
    // Owners are weak current source objects; no obsolete root survives.
    function currentFieldFact(owner,id,index,evaluate){
      if(sharedFieldFacts){
        observationWorkspace();
        if(validationLease&&!fieldFacts){
          // Numeric-only proof consumers keep the entire original
          // workspace. Partition it only when field facts are demanded.
          fieldFactLimit=Math.floor(validationLease.bytes/2);
          validationCapacity=Math.floor((validationLease.bytes-fieldFactLimit)/256);
          if(validationEntries>validationCapacity){validationLedger=new WeakMap();validationEntries=0;}
          fieldFacts=new WeakMap();
        }
      }
      let domains=fieldFacts?.get(owner),points=domains?.get(id);
      if(points?.has(index)){metrics.observedFieldFactHits++;return points.get(index);}
      metrics.observedFieldFactEvaluations++;
      const value=evaluate();
      if(fieldFacts&&typeof value!=="symbol"){
        const bytes=128+(!domains?128:0)+(!points?128+2*id.length:0)+scope.valueBytes(value,fieldFactLimit);
        if(fieldFactBytes+bytes<=fieldFactLimit){
          if(!domains)fieldFacts.set(owner,domains=new Map());
          if(!points)domains.set(id,points=new Map());
          points.set(index,value);fieldFactBytes+=bytes;
        }
      }
      return value;
    }
    function validationFor(evidence,pull){
      if(!sharedReadRelations.has(evidence))return;
      // Within an aligned group the existing read-law ledger already
      // serves forwarded evidence. Allocate revision workspace only
      // for independently interned repeated relations.
      if(observedProofReuse&&repeatedProofRelations.has(evidence)){
        observationWorkspace();
        if(validationLedger)return validationLedger;
      }
      return pull?.alignedEvidence?.validation;
    }
    function rememberValidation(checks,evidence,value){
      if(!checks)return;
      if(checks===validationLedger&&!checks.has(evidence)){
        if(validationEntries>=validationCapacity){
          validationLedger=new WeakMap();checks=validationLedger;validationEntries=0;
        }
        validationEntries++;
      }
      checks.set(evidence,value);
    }
    function changesSince(source,from,readOnly=false){
      const {id,token}=source,prior=previous.get(id);
      if(from===token)return [];
      if(prior&&from===prior.token)return [{...prior.delta,oldSequence:prior.value}];
      if(!retainHistory||!Number.isSafeInteger(from)||from>=token)return;
      const path=[];
      let cursor=token,bytes=0;
      while(cursor!==from&&path.length<128){
        if(cursor===token&&prior){
          path.push({...prior.delta,oldSequence:prior.value});cursor=prior.token;continue;
        }
        const link=(readOnly?scope.summary.peek:scope.summary.get)("lineage:"+id+":"+cursor);
        if(!link||link.from>=cursor||link.from<from){if(!readOnly)metrics.lineageMisses++;return;}
        bytes+=link.bytes;
        if(bytes>Math.min(1024*1024,Math.floor(scope.budget/8))){if(!readOnly)metrics.lineageMisses++;return;}
        path.push(link);cursor=link.from;
      }
      if(cursor!==from){if(!readOnly)metrics.lineageMisses++;return;}
      if(!readOnly){metrics.lineageReused++;metrics.lineageTransitions+=path.length;}
      return path.reverse();
    }
    // All coordinates in a transition refer to its exact old/new bases.
    // A history record is equivalent to the live transition, not a claim
    // about similarity of two arrays.
    function changedCells(path,visit){
      for(const delta of path)for(const {at,next,remove,insert,removed} of delta.edits)
        for(let i=0;i<Math.max(remove,insert.length);i++){
          const old=i<remove,newValue=i<insert.length;
          visit(old?removed?removed[i]:nativeSequenceAt(delta.oldSequence,at+i):undefined,at+i,
            newValue?insert[i]:undefined,next+i);
        }
    }
    function contribution(plan,value,index,delta){
      metrics[delta?"deltaOffsetEvaluations":"initialOffsetEvaluations"]++;
      return plan.offset(value,index);
    }
    function retain(key,record){
      // Only the exact numerical summary survives execution. Do not
      // retain a former function, evaluator closure or sequence root.
      const bytes=128+scope.valueBytes(record.total,Math.max(0,scope.budget-128));
      if(!scope.summary.put(key,record,bytes))metrics.summaryRetentionMisses++;
    }
    function ordered(source,fn,seed,captures,identity,fallback,supplied){
      const sequence=source.value,plan=supplied??orderedPlan(program,functions,fn,captures,metrics,isNativePersistentSequence(sequence));
      if(!plan?.accept(seed))return fallback();
      metrics.orderedFoldDemands++;if(plan.finite)metrics.orderedBooleanDemands++;
      if(plan.relative)metrics.relativeFoldDemands++;
      const prefix=(plan.relative?"relative:":"ordered:")+identity+":",work={};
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
          if(!scope.summary.put(key(node,index,true),summary,scope.valueBytes(plan.payload(summary),scope.budget)))
            metrics.orderedRetentionMisses++;
        }
      },work);
      for(const [source,destination] of [
        ["evaluatedBlocks","orderedEvaluatedBlocks"],["reusedBlocks","orderedReusedBlocks"],
        ["evaluatedElements","orderedEvaluatedElements"],["reusedElements","orderedReusedElements"],
        ["compositions","orderedCompositions"]])metrics[destination]+=work[source]??0;
      if(plan.relative){
        metrics.relativeEvaluatedElements+=work.evaluatedElements??0;
        metrics.relativeReusedElements+=work.reusedElements??0;
        metrics.relativeCompositions+=work.compositions??0;
      }
      return plan.result(transfer,seed);
    }
    // The ordinary scalar read algebra is also a dependency certificate
    // for each successful block transfer. Internal summaries retain
    // compact coverage, leaves retain exact values. No previous source
    // roots, reverse-index side database or speculative results survive.
    const observedPlans=new Map(),scalarPlans=new Map(),observedMomentIdentity=Symbol("observed-moment");
    const singleSnapshot=observedScalarPlans&&!retainHistory&&deltas.length===0&&requests.length===1;
    function scalarPlan(fn,term){
      if(!observedScalarPlans)return;
      let cache=scalarPlans.get(fn);
      if(!cache){cache={terms:new Map(),abi:JSON.stringify(fn.parameters.map(p=>[p.name,p.type]))};scalarPlans.set(fn,cache);}
      if(!cache.terms.has(term)){
        const canonical=shareNativeExpressionRoots([term])[0],prior=observedScalarExecutors.get(canonical);
        let run;
        if(prior?.abi===cache.abi){
          run=prior.run;metrics.observedScalarPlanReuses++;
        }else{
          run=compileNativeObservedTerm(canonical,fn.parameters)??null;
          observedScalarExecutors.set(canonical,{abi:cache.abi,run});metrics.observedScalarPlanBuilds++;
        }
        cache.terms.set(term,run);
      }
      return cache.terms.get(term);
    }
    function scalarAccess(captures){
      const readers=new Map();
      for(const value of captures)if(Array.isArray(value)||isNativePersistentSequence(value))
        readers.set(value,createNativeSequenceReader(value));
      return {get(values,index){const read=readers.get(values);return read?read(index):nativeSequenceAt(values,index);}};
    }
    // All nonescaping scalar consumers of an epoch share one exact
    // projection DAG and a disposable, resource-owned coordinate memo.
    // Nothing here becomes a language value or a historical input root.
    const pullCandidates=new WeakMap(),mapperPlans=new Map();
    function pullCandidate(fn){
      if(pullCandidates.has(fn))return pullCandidates.get(fn);
      const pending=[fn.body],seen=new Set();let found=false;
      while(pending.length&&seen.size<1024){
        const e=pending.pop();if(seen.has(e))continue;seen.add(e);
        if(e.op==="map_ints"){found=true;break;}
        if(e.op==="call"){const callee=functions.get(e.callee);if(callee)pending.push(callee.body);}
        pending.push(...(e.args??[]));
      }
      pullCandidates.set(fn,found);return found;
    }
    function createPullEpoch(){
      const pull={nodes:new WeakMap(),intern:new Map(),sinks:new Map(),readers:new Map(),escaped:new WeakSet(),
        retainEvidence:retainHistory||deltas.length>0,allowance:0,bytes:0,pendingBytes:0,
        extent:0,estimated:0,consumer:0,rowSerial:0},ids=new WeakMap(),leases=[];
      let serial=0;
      pull.identity=v=>{
        if(v!==null&&typeof v==="object"){
          let id=ids.get(v);if(id===undefined){id=++serial;ids.set(v,id);}
          return ["value",id];
        }
        return [typeof v,typeof v==="bigint"?String(v):v];
      };
      pull.begin=()=>{
        if(pull.capacity===undefined)pull.capacity=Math.min(512*1024,Math.floor(scope.budget/8),
          512*Math.min(pull.extent,pull.estimated));
      };
      pull.ensure=additional=>{
        const need=pull.bytes+pull.pendingBytes+additional;
        if(need<=pull.allowance)return true;
        pull.begin();
        if(need>pull.capacity)return false;
        // The forecast is a ceiling, never an upfront allocation.
        // Reserve only the next useful extent in the same resource pool.
        const missing=need-pull.allowance;
        let wanted=Math.min(pull.capacity-pull.allowance,
          Math.max(missing,Math.min(65536,Math.max(4096,pull.allowance))));
        while(wanted>=missing){
          const candidate=scope.reserveWorkspace("native-observed-pull",wanted);
          if(candidate.status==="reserved"){
            leases.push(candidate);pull.allowance+=candidate.bytes;
            metrics.observedPullWorkspaceBytes+=candidate.bytes;return true;
          }
          if(wanted===missing)break;
          wanted=Math.max(missing,Math.floor(wanted/2));
        }
        // Exact evaluation remains possible without another probe on
        // every following row of an unavailable workspace.
        pull.capacity=pull.allowance;return false;
      };
      pull.openRow=()=>{
        pull.begin();
        let wanted=Math.min(8192,Math.floor(pull.capacity/8),pull.capacity-pull.allowance);
        while(wanted>=256){
          const lease=scope.reserveWorkspace("native-observed-row",wanted);
          if(lease.status==="reserved"){
            pull.capacity-=wanted;
            pull.row={capacity:wanted,bytes:0,cells:new Map()};
            metrics.observedPullRowWorkspaceBytes+=wanted;
            metrics.observedPullWorkspaceBytes+=wanted;
            return ()=>{
              pull.row=undefined;lease.release();pull.capacity+=wanted;
            };
          }
          wanted=Math.floor(wanted/2);
        }
        return ()=>{};
      };
      pull.close=()=>{for(let i=leases.length-1;i>=0;i--)leases[i].release();};
      return pull;
    }
    function pullOperand(e,bindings,pull,limit,depth=0){
      if(!e||++limit.work>1024||depth>32)return;
      if(e.op==="var")return bindings.get(e.name);
      if(e.op==="literal"&&["int","bool"].includes(e.type))
        return e.type==="int"?BigInt(e.value):e.value;
      if(e.op==="neg"&&e.args[0]?.op==="literal"&&e.args[0].type==="int")
        return -BigInt(e.args[0].value);
      if(e.type!=="ints"||!["call","map_ints"].includes(e.op))return;
      const callee=functions.get(e.callee);
      if(!callee||callee.requires.length||!nativeFunctionTotal(program,callee.name))return;
      const args=e.args.map(a=>pullOperand(a,bindings,pull,limit,depth+1));
      if(args.some(v=>v===undefined))return;
      if(e.op==="call")
        return pullOperand(callee.body,new Map(callee.parameters.map((p,i)=>[p.name,args[i]])),pull,limit,depth+1);
      if(callee.resultType!=="int"||callee.parameters[0]?.type!=="int"||
        callee.parameters[1]?.type!=="int"||callee.parameters.slice(2).some(p=>!["int","bool","ints"].includes(p.type))||
        !nativeScalarRegionTerm(program,callee))return;
      if(!mapperPlans.has(callee)){
        const body=nativeRegionScalarExpression(callee.body,program,functions,true),run=body&&scalarPlan(callee,body);
        mapperPlans.set(callee,run?{run,identity:scope.implementation(callee.name)}:null);
      }
      const compiled=mapperPlans.get(callee);if(!compiled)return;
      // Exact admitted argument identity, not a digest or a value
      // similarity test. Equivalent total declarations may share the
      // existing canonical implementation identity.
      const key=JSON.stringify([compiled.identity,args.map(pull.identity)]);
      const known=pull.intern.get(key);
      if(known){metrics.observedPullSharedViews++;return known;}
      const view=Object.freeze({length:args[0].length});
      pull.nodes.set(view,{fn:callee,...compiled,input:args[0],captures:args.slice(1),hits:0,misses:0});
      pull.intern.set(key,view);pull.extent+=view.length;
      return view;
    }
    function pullScalarAccess(pull,point,length){
      const consumer=++pull.consumer;
      let active;
      const originalPoint=point,originalLength=length;
      function emit(kind,values,index,value,physical=false){
        if(kind===0){
          if(physical)metrics.observedPhysicalReads++;
          point?.(values,index,value);
        }else length?.(values,index);
        if(!active)return;
        // Row forwarding has a bounded disposable owner independent
        // of the epoch memo. Small integers use a conservative upper
        // byte estimate here; large integers keep the normal accounting.
        const size=64+(kind===0?scope.valueBytes(value,pull.capacity):0);
        for(let t=active;t;t=t.parent)if(t.events){
          const scratch=t.scratch;
          if(scratch?size>scratch.capacity-scratch.bytes:!pull.ensure(size)){
            if(scratch)scratch.bytes-=t.bytes;else pull.pendingBytes-=t.bytes;
            t.bytes=0;t.events=null;
          }else{
            t.bytes+=size;
            if(scratch)scratch.bytes+=size;else pull.pendingBytes+=size;
            t.events.push([kind,values,index,value]);
          }
        }
      }
      function admitCell(node,index){
        if(pull.capacity-pull.bytes-pull.pendingBytes<256)return false;
        if(!observedPullAdaptive)return pull.ensure(256);
        // A bounded first-use sample retains useful short-period
        // coordinates. Cold streams admit subsequent cells only after
        // an exact repeat. A contiguous observed interval needs no
        // coordinate table; non-contiguous sightings use bounded tags.
        if(!node.probation){
          const sample=Math.min(1024,Math.max(32,Math.floor(pull.capacity/512)));
          if(node.misses<=sample||node.hits*8>=node.misses)return pull.ensure(256);
          node.probation=true;node.first=node.last=index;
          metrics.observedPullProbationNodes++;return false;
        }
        if(index===node.last+1){node.last=index;return false;}
        if(index===node.first-1){node.first=index;return false;}
        if(index>=node.first&&index<=node.last)return pull.ensure(256);
        if(!node.seen&&!node.tagsDeclined){
          let slots=4096;
          const spare=pull.capacity-pull.bytes-pull.pendingBytes;
          while(slots>64&&slots*4+128>Math.min(spare,pull.capacity/16))slots>>=1;
          const bytes=slots*4+128;
          if(bytes<=spare&&bytes<=pull.capacity/16&&pull.ensure(bytes)){
            node.seen=new Uint32Array(slots);pull.bytes+=bytes;
            metrics.observedPullProbationBytes+=bytes;
          }else node.tagsDeclined=true;
        }
        if(!node.seen)return false;
        const slot=(Math.imul(index,0x9e3779b1)>>>0)&(node.seen.length-1),tag=index+1,
          repeated=node.seen[slot]===tag;
        node.seen[slot]=tag;
        return repeated&&pull.ensure(256);
      }
      function get(values,index){
        const node=pull.nodes.get(values);
        if(!node){
          let read=pull.readers.get(values);
          if(!read){read=createNativeSequenceReader(values);pull.readers.set(values,read);}
          const value=read(index);emit(0,values,index,value,true);return value;
        }
        if(!Number.isSafeInteger(index)||index<0||index>=4294967295)return;
        pull.begin();
        const scratch=pull.row,cell=scratch?.cells.get(node),cached=node.cells?.get(index),
          forwarded=cell?.index===index?cell:undefined,known=cached??forwarded;
        if(known){
          // Same-row reuse is not evidence that a value deserves
          // retention until the next row or consumer.
          if(cached&&(!scratch||cached.row!==scratch.serial))node.hits++;
          else metrics.observedPullRowHits++;
          metrics.observedPullCacheHits++;
          if(known.consumer!==consumer)metrics.observedPullSharedHits++;
          if(point||length||active)for(const [kind,source,at,value] of known.events??[]){
            metrics.observedPullEvidenceReplays++;
            emit(kind,source,at,value);
          }
          return known.value;
        }
        node.misses++;
        const parent=active,admit=admitCell(node,index),
          forward=!!scratch&&scratch.capacity-scratch.bytes>=256,
          trace=(admit||forward)&&pull.retainEvidence?
            {parent,events:[],bytes:0,scratch:forward?scratch:undefined}:undefined;
        if(!admit)metrics.observedPullMemoSkips++;
        if(trace)active=trace;
        let value;
        try{
          const input=get(node.input,index);
          if(input!==undefined){
            metrics.observedPullProjectedRows++;
            value=node.run([input,BigInt(index),...node.captures],access);
          }
        }finally{
          active=parent;
          if(trace){
            if(trace.scratch)trace.scratch.bytes-=trace.bytes;
            else pull.pendingBytes-=trace.bytes;
          }
        }
        if((admit||forward)&&(!trace||trace.events)){
          const size=128+scope.valueBytes(value,pull.capacity)+(trace?.bytes??0),
            entry={index,value,events:trace?.events,consumer,size,row:scratch?.serial};
          if(admit&&pull.ensure(size)){
            (node.cells??=new Map()).set(index,entry);
            pull.bytes+=size;metrics.observedPullMemoBytes+=size;
          }else if(forward){
            // At most one coordinate per canonical node is live for
            // the current row. Different coordinates may recompute.
            const prior=scratch.cells.get(node);
            if(prior){scratch.bytes-=prior.size;scratch.cells.delete(node);}
            if(size<=scratch.capacity-scratch.bytes){
              scratch.cells.set(node,entry);scratch.bytes+=size;
            }
          }
        }
        return value;
      }
      const access={get,mute(value){point=value?undefined:originalPoint;length=value?undefined:originalLength;},length(values){
        let node;while((node=pull.nodes.get(values)))values=node.input;
        emit(1,values,values.length);
      }};
      return access;
    }
    function prepareObservedPull(fn,env,pull){
      if(!["int","bool"].includes(fn.resultType)||fn.requires.length||
        !pullCandidate(fn)||!nativeFunctionTotal(program,fn.name))return;
      const root=fn.body.op==="fold"?fn.body:nativeRegionScalarExpression(fn.body,program,functions,true);
      if(!root)return;
      const limit={work:0},used=new Set(),requiredSinks=new Set();
      const required=observedPullAligned?mapNativeExpressionGraph([root],(e,args)=>{
        if(e.op==="fold")return new Set([e]);
        if(!args?.length)return new Set();
        const out=new Set(args[0]);
        if(e.op==="if"){
          for(const node of args[1])if(args[2].has(node))out.add(node);
        }else if(e.op!=="and"&&e.op!=="or"){
          for(const arg of args.slice(1))for(const node of arg)out.add(node);
        }
        return out;
      })[0]:new Set();
      let estimated=0,invalid=false;
      function use(v){
        const node=pull.nodes.get(v);
        if(!node||used.has(v))return;
        used.add(v);if(pull.escaped.has(v))invalid=true;
        use(node.input);for(const a of node.captures)use(a);
      }
      function operand(e){
        const v=pullOperand(e,env,pull,limit);if(v!==undefined)use(v);
        return v;
      }
      function fold(e){
        const step=functions.get(e.callee),plan=step&&observedPlan(step);
        if(!plan||!scalarPlan(step,plan.body)||
          plan.affine&&(!scalarPlan(step,plan.affine.offset)||
            !plan.affine.unitMultiplier&&!scalarPlan(step,plan.affine.multiplier)))return;
        const args=e.args.map(operand);
        if(args.some(v=>v===undefined))return;
        const [input,seed,...captures]=args;
        if(!isNativePersistentSequence(input)||typeof seed!=="bigint"||
          !captures.some(v=>pull.nodes.has(v)))return;
        estimated+=input.length;
        const key=JSON.stringify([scope.implementation(step.name),args.map(pull.identity)]);
        let sink=pull.sinks.get(key);
        if(!sink){sink={owners:0,compound:false,done:false,input,step,seed,captures,plan};pull.sinks.set(key,sink);}
        sink.owners++;sink.compound||=root.op!=="fold";
        if(required.has(e))requiredSinks.add(sink);
        return ()=>{
          if(sink.done){metrics.observedPullFoldHits++;return sink.value;}
          if(sink.group&&!sink.group.started)executeAlignedPull(sink.group,pull);
          let value;
          if(sink.pending!==undefined){value=sink.pending;delete sink.pending;}
          else{
            value=input.length?observedFold(input,step,seed,captures,pull):seed;
            metrics.observedPullFolds++;
          }
          // Exact equal sinks can reuse a scalar result, but a single
          // consumer or a very wide integer need not own another cache
          // entry. Warm block-only reads never reserve new workspace.
          if((sink.owners>1||sink.compound)&&pull.allowance>0){
            const bytes=128+scope.valueBytes(value,pull.capacity-pull.bytes);
            if(pull.ensure(bytes)){
              sink.done=true;sink.value=value;pull.bytes+=bytes;
              metrics.observedPullScalarBytes+=bytes;
            }
          }
          return value;
        };
      }
      const run=root.op==="fold"?fold(root):compileNativeObservedTerm(root,fn.parameters,e=>{
        if(e.op==="fold")return fold(e);
        if(e.type==="ints"&&e.op!=="var"){
          const v=operand(e);if(v!==undefined&&pull.nodes.has(v)){estimated++;return ()=>v;}
        }
      });
      if(!run||!used.size||invalid)return;
      for(const sink of requiredSinks)sink.required=true;
      pull.estimated+=Math.max(1,estimated)*used.size;
      return ()=>{
        const result=run(fn.parameters.map(p=>env.get(p.name)),pullScalarAccess(pull));
        metrics.observedPullDemands++;return result;
      };
    }
    function preparePullEpoch(rows,results){
      if(!incremental||!observedBlocks||!observedScalarPlans||!observedPull)return;
      const candidates=rows.flatMap(({fn,env},index)=>
        !results.has(index)&&["int","bool"].includes(fn.resultType)&&!fn.requires.length&&pullCandidate(fn)?
          [{fn,env,index}]:[]);
      if(!candidates.length)return;
      const pull=createPullEpoch(),plans=new Map();
      // If an exact projection also escapes as a returned collection,
      // the existing eager/memoized route already has a real owner.
      // Do not build a second competing virtual representation for it.
      for(const {fn,env} of rows)if(fn.resultType==="ints"&&!fn.requires.length&&
        pullCandidate(fn)&&nativeFunctionTotal(program,fn.name)){
        const v=pullOperand(fn.body,env,pull,{work:0});
        if(v!==undefined&&pull.nodes.has(v))pull.escaped.add(v);
      }
      for(const {fn,env,index} of candidates){
        const plan=prepareObservedPull(fn,env,pull);
        if(plan)plans.set(index,plan);
      }
      if(plans.size&&observedPullAligned&&scope.budget)groupAlignedPull(pull);
      return plans.size?{pull,plans}:undefined;
    }
    function groupAlignedPull(pull){
      const parents=new Map(),owners=new Map();
      function find(sink){
        let root=sink;
        while(parents.get(root)!==root)root=parents.get(root);
        while(sink!==root){const next=parents.get(sink);parents.set(sink,root);sink=next;}
        return root;
      }
      // Connected components of shared projection views, partitioned
      // by the admitted driver ordinal domain. No value comparison
      // or speculative scan of source cells is needed.
      for(const sink of pull.sinks.values()){
        if(!sink.required||!sink.plan.affine||!sink.input.length)continue;
        parents.set(sink,sink);
        let byView=owners.get(sink.input.length);
        if(!byView){byView=new Map();owners.set(sink.input.length,byView);}
        const seen=new Set(),pending=sink.captures.slice();
        while(pending.length){
          const value=pending.pop(),node=pull.nodes.get(value);
          if(!node||seen.has(value))continue;
          seen.add(value);pending.push(node.input,...node.captures);
          const prior=byView.get(value);
          if(prior){const a=find(sink),b=find(prior);if(a!==b)parents.set(a,b);}
          else byView.set(value,sink);
        }
      }
      const groups=new Map();
      for(const sink of parents.keys()){
        const root=find(sink);
        let group=groups.get(root);
        if(!group){group={length:sink.input.length,sinks:[],started:false};groups.set(root,group);}
        group.sinks.push(sink);
      }
      for(const group of groups.values())if(group.sinks.length>1)
        for(const sink of group.sinks)sink.group=group;
    }
    function observedPlan(fn){
      if(observedPlans.has(fn))return observedPlans.get(fn);
      let plan;
      if(fn.resultType==="int"&&fn.parameters.slice(0,3).every(p=>p.type==="int")&&
        fn.parameters.slice(3).some(p=>p.type==="ints")&&
        fn.parameters.slice(3).every(p=>["int","bool","ints"].includes(p.type))&&
        nativeFunctionTotal(program,fn.name)&&nativeScalarRegionTerm(program,fn)){
        const body=nativeRegionScalarExpression(fn.body,program,functions,true);
        if(body){
          const affine=synthesizeObservedAffineFold({...fn,body});
          // A non-unit, unbounded multiplier can build enormous
          // hypothetical products even when the actual state is zero.
          // Keep such transitions exact and dependent on incoming state.
          const bounded=affine&&(affine.unitMultiplier||
            affine.multiplier.op==="literal"&&["0","1","-1"].includes(String(affine.multiplier.value)));
          plan={body,affine:bounded?affine:undefined,indexed:transitionUsesIndex(fn)};
        }
      }
      observedPlans.set(fn,plan??null);return plan;
    }
    function observedSource(value){
      const known=sourceByValue.get(value)??observedDerived.get(value);
      if(known)return known;
      const type=nativeGenericSequenceType(value)??"ints",storage=nativeCollectionStorage(value);
      if(!Object.isFrozen(value)||!Array.isArray(storage)&&!isNativePersistentStorage(storage))return;
      let id=nodeIds.get(value);
      if(id===undefined){id=++nextNode;nodeIds.set(value,id);}
      // An opaque immutable value may be reused only by exact identity.
      return {id:"value:"+id,token:0,type,value,fixed:true};
    }
    function observedScalarBinding(type,value){
      const limit=Math.min(64*1024,Math.floor(scope.budget/8));
      return nativeScalarProductType(type)&&scope.valueBytes(value,limit)<=limit?
        [type,encodeNativeValue(value)]:null;
    }
    // Keep the previous physical root alive only while computing its
    // replacement. A compact impact lineage then serves dormant
    // consumers without retaining either historical value or wrapper.
    function projectedIdentity(op,fn,input,captures,type="ints"){
      if(!observedBlocks||!scope.budget)return;
      const source=observedSource(input);if(!source)return;
      const binding=captures.map((v,i)=>{
        const type=fn.parameters[i+2].type;
        if(nativeSequenceElementType(type)!==undefined){const c=observedSource(v);return c?["source",c.id]:null;}
        return observedScalarBinding(type,v);
      });
      if(binding.some(v=>v===null))return;
      const key="observed-derived:"+JSON.stringify([op,type,scope.implementation(fn.name),source.id,binding]);
      if(2*key.length+256>Math.min(64*1024,scope.budget/8))return;
      const prior=scope.summary.get(key),id=prior?.id??"derived:"+ ++nextSource,
        current=derivedStates.get(id),before=current?nativeCollectionStorage(current.value):
          restoreNativeSequenceWeakWitness(prior?.witness,type!=="ints");
      return {key,id,prior,current,before,type};
    }
    const derivedImpactKey=(id,token)=>"observed-derived-impact:"+id+":"+token;
    function projectedValue(value,identity){
      const storage=nativeCollectionStorage(value);
      if(!identity||!isNativePersistentStorage(storage))return value;
      const {key,id,prior,current,before,type}=identity;
      let token=current?.token??epochToken;
      if(!current&&prior&&before&&nativeSequenceSameRoot(before,storage))token=prior.token;
      else if(!current&&prior&&before&&prior.token<token){
        const ranges=nativeObservationDifferences(before,storage,4096,type==="ints"?undefined:nativeEqual);metrics.observedDerivedDiffs++;
        if(ranges){
          // If two independently constructed roots denote the same
          // sequence, there is no new observable value revision.
          if(!ranges.length)token=prior.token;
          else{
            const coverage=mergeNativeObservationCoverage({whole:false,ranges:[]},{whole:false,ranges},128);
            scope.summary.put(derivedImpactKey(id,token),{from:prior.token,ranges:coverage.ranges},64+32*coverage.ranges.length);
          }
        }
      }
      const state={id,token,type,value,derived:true};
      observedDerived.set(value,state);derivedStates.set(id,state);metrics.observedDerivedSources++;
      scope.summary.put(key,{id,token,witness:nativeSequenceWeakWitness(storage)},128);
      return value;
    }
    function derivedImpactsSince(source,token){
      let cursor=source.token,coverage={whole:false,ranges:[]};
      for(let n=0;cursor!==token&&n<128;n++){
        const link=scope.summary.get(derivedImpactKey(source.id,cursor));
        if(!link||link.from>=cursor||link.from<token)return null;
        coverage=mergeNativeObservationCoverage(coverage,{whole:false,ranges:link.ranges},128);
        cursor=link.from;
      }
      return cursor===token?coverage.ranges:null;
    }
    function observedBlockBinding(fn,captures,first,mode,pull,keyed,body){
      const implementation=fn[observedMomentIdentity],captured=new Map(),byId=new Map(),graph=[],views=new Map();
      function bind(v,type){
        if(nativeSequenceElementType(type)===undefined)return observedScalarBinding(type,v);
        const projection=pull?.nodes.get(v);
        if(projection){
          if(views.has(v))return ["projection",views.get(v)];
          const args=[bind(projection.input,"ints"),
            ...projection.captures.map((value,i)=>bind(value,projection.fn.parameters[i+2].type))];
          if(args.some(a=>a===null))return null;
          const id=graph.length;graph.push([projection.identity,args]);views.set(v,id);
          return ["projection",id];
        }
        const source=observedSource(v);
        if(!source)return null;
        const admitted=type==="ints"?source:{...source,readPoint:(value,index)=>typedObservation(nativeCollectionAt(value,index))};
        captured.set(v,admitted);byId.set(source.id,admitted);
        return ["source",source.id];
      }
      const binding=captures.map((v,i)=>bind(v,fn.parameters[i+first].type));
      if(keyed)for(const source of keyed.sources.values())byId.set(source.id,source);
      if((!byId.size&&!implementation)||binding.some(v=>v===null))return;
      const limit=Math.min(64*1024,Math.floor(scope.budget/8));
      if(limit<512)return;
      const oversized=Symbol("oversized typed observation");
      function typedObservation(value){
        if(value===undefined)return undefined;
        if(scope.valueBytes(value,limit)>limit)return oversized;
        return JSON.stringify(encodeNativeValue(value));
      }
      // Field paths are virtual observations over the original source,
      // not materialized columns. The same ordinal geometry and delta
      // lineage applies; only the exact point value differs.
      const fieldReads=new Map(),fieldIds=[],selectors=[];
      let sourceFor=id=>byId.get(id);
      if(fieldObservations&&body){
        const params=new Map(fn.parameters.slice(first).map((p,i)=>[p.name,captures[i]])),
          views=new Map(),guards=new Set(),definitions=new Map();
        if(dynamicFields)mapNativeExpressionGraph([body],e=>{
          if(["if","and","or"].includes(e.op))guards.add(e.args[0]);
        });
        if(guards.size<=32)selectors.push(...guards);
        function fieldView(source,paths){
          const id="field:"+JSON.stringify([source.id,paths]);
          let view=views.get(id);
          if(!view){
            if(2*id.length+256>limit)return;
            const project=value=>{
              if(value===undefined)return undefined;
              if(paths.length===1){
                const leaf=paths[0].reduce((v,k)=>v[k],value);
                if(typeof leaf==="bigint")return leaf;
                return typedObservation(leaf);
              }
              const selected=paths.map(path=>path.reduce((v,k)=>v[k],value));
              if(scope.valueBytes(selected,limit)>limit)return oversized;
              return JSON.stringify(selected.map(encodeNativeValue));
            };
            view={...source,project,readPoint(value,index){
              metrics.observedFieldChecks++;
              return currentFieldFact(value,id,index,()=>project(nativeCollectionAt(value,index)));
            }};
            views.set(id,view);byId.set(id,view);
          }
          return {id,view,paths};
        }
        for(const [node,paths] of nativeRecordReadPaths(body,keyed?.argumentDemands)){
          if(node.args[0].op!=="var")continue;
          const source=captured.get(params.get(node.args[0].name));
          if(!source||source.type==="ints")continue;
          // A dynamic alternative is one exact product, not one fact
          // wrapper per field. The static union admits every possible
          // subset; old dynamic products are reconstructed on demand.
          const group=fieldView(source,paths);if(!group)continue;
          const dynamic=selectors.length>0&&paths.length>1;
          if(!fieldIds.includes(group.id))fieldIds.push(group.id);
          fieldReads.set(node,{...group,source,dynamic,select:selected=>fieldView(source,selected)});
          if(dynamic){
            let sets=definitions.get(source.id);
            if(!sets)definitions.set(source.id,sets=[]);
            sets.push({source,paths:new Set(paths.map(p=>JSON.stringify(p)))});
          }
        }
        sourceFor=id=>{
          const known=byId.get(id);if(known)return known;
          if(typeof id!=="string"||!id.startsWith("field:"))return;
          let parts;try{parts=JSON.parse(id.slice(6));}catch{return;}
          if(!Array.isArray(parts)||parts.length!==2)return;
          const [sourceId,paths]=parts,sets=definitions.get(sourceId);
          if(!sets||!Array.isArray(paths)||!paths.length)return;
          const definition=sets.find(d=>paths.every(p=>d.paths.has(JSON.stringify(p))));
          return definition?fieldView(definition.source,paths)?.view:undefined;
        };
      }
      // A complete semantic namespace is retained once in the existing
      // bounded summary table, rather than embedded in every block key.
      // An evicted namespace is assigned a fresh never-recycled ID.
      const dynamic=selectors.length&&[...fieldReads.values()].some(f=>f.dynamic);
      const namespace="observed-namespace:"+JSON.stringify([implementation??scope.implementation(fn.name),binding,mode,
        ...(graph.length?[graph]:[]),...(keyed?[[...keyed.sources.keys()]]:[]),
        ...(fieldIds.length?[fieldIds]:[]),...(dynamic?["dynamic-field-products"]:[])]);
      if(2*namespace.length+256>limit)return;
      return {captured,byId,sourceFor,namespace,limit,typedObservation,oversized,fieldReads,
        selectors:dynamic?selectors:[]};
    }
    function observedBlockContext(fn,captures,first,mode,indexed,pull,keyed,body){
      const binding=observedBlockBinding(fn,captures,first,mode,pull,keyed,body);
      if(!binding)return;
      const {captured,byId,sourceFor,namespace,limit,typedObservation,oversized,fieldReads,selectors}=binding,work={};
      let namespaceId=scope.summary.get(namespace);
      if(namespaceId===undefined){
        namespaceId=++nextNamespace;
        if(!scope.summary.put(namespace,namespaceId,32))return;
      }
      const prefix="ob:"+namespaceId+":",
        intern=candidate=>{
          const owned=scope.summary.internEvidence(candidate);
          if(observedProofReuse&&owned!==candidate&&owned.kind!=="rows"){
            sharedReadRelations.add(owned);repeatedProofRelations.add(owned);
          }
          return owned;
        },
        projection=mode==="projection"||mode==="filter";
      const observations=createNativeSequenceObservations({
        // The ordinary Map exists only while building a sealed leaf.
        // Its larger transient representation must not determine the
        // precision of the much smaller retained numerical evidence.
        maxBytes:Math.max(128,Math.min(64*1024,Math.floor(scope.budget/(2*byId.size)))),
        valueBytes:scope.valueBytes,onCheck:()=>metrics.observedPointChecks++
      });
      let observed,rowBit=0n,incidence=false,activeRepair;
      const repairs=new Map(),repairEvidence=new Map(),priorProjections=new Map();
      function previous(node){const prior=priorProjections.get(node);priorProjections.delete(node);return prior;}
      // Identical interned leaf relations often repeat across many
      // blocks. A small execution-local memo shares a repeated repair
      // only after exact equality of the new observations and masks.
      function equalMap(a,b){
        if(a===b)return true;
        if(!a||!b||a.size!==b.size)return false;
        for(const [k,v] of a)if(!b.has(k)||b.get(k)!==v)return false;
        return true;
      }
      function repairPayload(prior,mask,fact,n){
        const reads=fact?.reads,uses=fact?.uses,lengthUses=fact?.lengthUses??0n,
          known=repairEvidence.get(prior);
        if(known&&known.mask===mask&&known.n===n&&known.lengthUses===lengthUses&&
          known.reads?.whole===reads?.whole&&known.reads?.length===reads?.length&&
          equalMap(known.reads?.points,reads?.points)&&equalMap(known.uses,uses)){
          if(observedProofReuse&&known.result){
            sharedReadRelations.add(known.result);repeatedProofRelations.add(known.result);
          }
          return known.result;
        }
        const result=repairNativePackedObservation(prior,mask,reads,uses,lengthUses,n);
        if(prior){
          if(repairEvidence.size>=64)repairEvidence.delete(repairEvidence.keys().next().value);
          repairEvidence.set(prior,{mask,n,reads,uses,lengthUses,result});
        }
        return result;
      }
      function factFor(id){
        let fact=observed.get(id);
        if(!fact){fact={reads:observations.create(),uses:new Map(),lengthUses:0n};observed.set(id,fact);}
        return fact;
      }
      function incidenceFor(fact,coordinate){
        metrics.observedReads++;
        if(incidence){
          if(typeof coordinate==="number"||fact.reads.keyed&&coordinate!=="whole")fact.uses.set(coordinate,(fact.uses.get(coordinate)??0n)|rowBit);
          else if(coordinate==="length")fact.lengthUses|=rowBit;
        }
      }
      function point(values,index,value){
        const source=captured.get(values);
        if(source){const fact=factFor(source.id);incidenceFor(fact,observations.observePoint(fact.reads,index,value));}
      }
      function length(values,length){
        const source=captured.get(values);if(!source)return;
        const fact=factFor(source.id);
        incidenceFor(fact,observations.observeLength(fact.reads,length));
      }
      const access=!pull&&scalarAccess(captures),observer=pull?pullScalarAccess(pull,point,length):{
        get(values,index){
          const value=access.get(values,index);metrics.observedPhysicalReads++;
          point(values,index,value);return value;
        },
        length
      };
      // Scalar-only calls cannot transport a collection reference. Avoid
      // global invocation retention inside the already memoized block.
      const deferredFields=[],branchPlans=new Map();
      function observeField(field,op,values,actual){
        const {id,view}=field,fact=factFor(id),index=Number(values[1]);
        metrics.observedFieldReads++;
        if(!Number.isSafeInteger(index)||index<0||index>=4294967295)return;
        if(!fact.reads.whole&&!fact.reads.points.has(index)){
          const encoded=currentFieldFact(view.value,id,index,()=>view.project(actual?actual.value:nativeCollectionAt(view.value,index)));
          if(encoded===oversized)observations.whole(fact.reads,true);
          else observations.observePoint(fact.reads,index,encoded);
        }
        incidenceFor(fact,fact.reads.whole?"whole":index);
      }
      // Reuse a bounded execution-local specialization for actual lazy
      // branch choices. Missing guard values (including skipped graph
      // nodes) are unknown, never guessed. No retained plan holds rows.
      const completed=selectors.length?(_root,values)=>{
        if(!deferredFields.length)return;
        let signature=0;
        for(const e of selectors){const choice=values.get(e);signature=signature*3+(choice===true?1:choice===false?2:0);}
        let plan=branchPlans.get(signature);
        if(!plan&&branchPlans.size<32){
          const demands=nativeRecordReadPaths(body,keyed?.argumentDemands,e=>values.get(e));
          plan=new Map();
          for(const [node,field] of fieldReads)if(field.dynamic){
            const needed=demands.get(node);
            // A static parent path covers all dynamic subpaths. If the
            // chosen cut cannot be represented, retain the static union.
            if(needed&&needed.every(path=>field.paths.some(p=>p.every((k,i)=>path[i]===k)))){
              const selected=field.paths.filter(p=>needed.some(path=>p.every((k,i)=>path[i]===k)));
              if(selected.length&&selected.length<field.paths.length){
                const group=field.select(selected);if(group)plan.set(node,group);
              }
            }
          }
          branchPlans.set(signature,plan);
        }
        metrics.observedDynamicFieldRows++;
        for(const {node,op,args,field,actual} of deferredFields){
          const selected=plan?.get(node)??field;
          metrics.observedDynamicFieldOmissions+=field.paths.length-selected.paths.length;
          observeField(selected,op,args,actual);
        }
        deferredFields.length=0;
      }:undefined;
      const memo={invoke:(_name,_values,evaluate)=>evaluate(),
        ...(keyed?{fold(step,values){
          return keyed.lookup(step,values,(source,key,value)=>{
            const fact=factFor(source.id);
            incidenceFor(fact,observations.observeKey(fact.reads,key,value));
          });
        }}:{}),
        ...(fieldReads.size?{observeRead(node,values,result){
          const index=Number(values[1]);
          // The ordinary primitive has already read the cell. Presence
          // is decided independently of its fallback value.
          const present=Number.isSafeInteger(index)&&index>=0&&index<nativeCollectionLength(values[0]);
          memo.observe(node.op,values,undefined,node,{value:present?result:undefined});
        }}:{}),
        observe(op,values,step,node,actual){
          if(keyed&&(op==="fold"||op==="seq_fold")&&keyed.has(step,values[0]))return;
          const field=fieldReads.get(node);
          if(field){
            if(field.dynamic)deferredFields.push({node,op,args:values,field,actual});
            else observeField(field,op,values,actual);
            return;
          }
          const visited=new Set();
          for(const value of values){
            const source=captured.get(value);
            if(!source||visited.has(source.id))continue;
            visited.add(source.id);
            const fact=factFor(source.id);
            incidenceFor(fact,observations.observe(fact.reads,source.value,op,values,source.type==="ints"?undefined:v=>{
              const encoded=typedObservation(v);
              if(encoded===oversized){observations.whole(fact.reads,true);return undefined;}
              return encoded;
            }));
          }
        }};
      function begin(node,trackRows,index,span){
        observed=new Map();incidence=trackRows;
        const k=key(node,index,false,span);
        activeRepair=repairs.get(k);repairs.delete(k);previous(node);
        if(activeRepair)metrics.observedRepairBlocks++;
        return activeRepair;
      }
      function row(j,repair,forward=false){
        rowBit=incidence&&(!forward||repair)?1n<<BigInt(j):0n;
        if(repair&&!(repair.mask&rowBit)){metrics.observedReusedWithinBlock++;return false;}
        metrics.observedStepEvaluations++;
        if(repair)metrics.observedPatchedRows++;
        return true;
      }
      function finish(rows,shared){
        let facts;
        if(shared){
          // Token wrappers remain independently owned by each sink.
          // Only the immutable exact relation is shared.
          incidence=!!shared.rows;
          facts=new Map();
          for(const [id,fact] of shared.facts){
            sharedReadRelations.add(fact.evidence);
            facts.set(id,{token:fact.token,evidence:fact.evidence});
          }
        }else{
          incidence=incidence&&![...observed.values()].some(f=>f.reads.whole);
          facts=new Map();
          const old=activeRepair?.prior.facts,ids=new Set([...(old?.keys()??[]),...observed.keys()]);
          for(const id of ids){
            const fact=observed.get(id),prior=old?.get(id)?.evidence;
            // In a multi-consumer leaf, the first exact fact relation may
            // not yet have a retained owner when the second is sealed.
            // Compare the actual immutable coordinate/value and incidence
            // maps before packing, so equal facts share one in-flight
            // certificate, not just a later hash candidate.
            const shared=pull?.alignedEvidence?.leaf,
              known=shared?.get(id),reads=fact?.reads,uses=fact?.uses,
              lengthUses=fact?.lengthUses??0n,n=rows?.length??0,mask=activeRepair?.mask;
            let evidence;
            if(known&&known.prior===prior&&known.mask===mask&&known.n===n&&known.incidence===incidence&&
              known.lengthUses===lengthUses&&known.reads?.whole===reads?.whole&&known.reads?.length===reads?.length&&
              equalMap(known.reads?.points,reads?.points)&&equalMap(known.uses,uses)){
              evidence=known.evidence;metrics.observedPullEvidenceShares++;
            }else{
              const packed=activeRepair?repairPayload(prior,mask,fact,n):
                packNativeObservation(fact.reads,incidence?uses:undefined,lengthUses,n);
              if(!packed)continue;
              evidence=intern(incidence?packed:stripNativeObservationIncidence(packed));
              shared?.set(id,{prior,mask,n,incidence,reads,uses,lengthUses,evidence});
            }
            metrics.observedPackedPoints+=fact?.reads.points.size??0;
            metrics.observedPackedPayloadBytes+=evidence.bytes;
            facts.set(id,{token:sourceFor(id).token,evidence});
          }
        }
        observed=undefined;activeRepair=undefined;
        if(!incidence)return {facts};
        // For a map, the resource-owned output root IS its row vector.
        // Only additive folds need an additional packed contribution vector.
        const retained=projection?true:intern(packNativeObservationRows(rows));
        if(retained!==true)metrics.observedPackedPayloadBytes+=retained.bytes;
        metrics.observedPackedRows+=rows.length;
        return {facts,rows:retained};
      }
      function combineFacts(left,right,node,index,span,previous){
        const prior=observedProofReuse?(previous??(node?scope.summary.peek(key(node,index,false,span)):undefined)):undefined,
          facts=new Map(),ids=new Set([...left.facts.keys(),...right.facts.keys()]);
        for(const id of ids){
          const a=left.facts.get(id)?.evidence,b=right.facts.get(id)?.evidence,
            shared=pull?.alignedEvidence?.merged,known=shared?.get(id);
          let evidence;
          if(known&&known.a===a&&known.b===b){
            evidence=known.evidence;metrics.observedPullEvidenceShares++;
            if(sharedReadRelations.has(a)||sharedReadRelations.has(b))sharedReadRelations.add(evidence);
          }else{
            const hint=prior?.facts.get(id)?.evidence,
              merged=mergeNativePackedObservation(a,b,128,hint);
            if(hint===merged){metrics.observedProofCoverageReuses++;evidence=merged;}
            else {
              if(merged!==a&&merged!==b)metrics.observedProofCoverageBuilds++;
              evidence=intern(merged);
            }
            shared?.set(id,{a,b,evidence});
          }
          facts.set(id,{token:sourceFor(id).token,evidence});
        }
        return facts;
      }
      function impact(source,token){
        const key=source.id+":"+token+":"+source.token;
        if(!observedImpacts.has(key)){
          let changed=null;
          if(source.keyed)changed=source.impact(token);
          else if(source.derived)changed=derivedImpactsSince(source,token);
          else if(!source.fixed){
            const path=changesSince(source,token);
            if(path)changed=nativeObservationImpact(path);
          }
          observedImpacts.set(key,changed);
        }
        return observedImpacts.get(key);
      }
      function key(node,index,create=false,span){
        let id=nodeIds.get(node);
        if(id===undefined&&create){id=++nextNode;nodeIds.set(node,id);}
        return id===undefined?undefined:prefix+id+(indexed?":"+index:"")+(span??"");
      }
      function read(node,index,incoming,span){
        const k=key(node,index,false,span),prior=k===undefined?undefined:scope.summary.get(k);
        if(!prior)return;
        if(mode==="transition"&&prior.input!==incoming){metrics.observedStateMisses++;return;}
        if(projection&&prior.children)priorProjections.set(node,prior);
        let mask=0n;
        for(const [id,fact] of prior.facts){
          const source=sourceFor(id);
          if(!source){metrics.observedInvalidatedBlocks++;return;}
          if(fact.token===source.token)continue;
          const evidence=fact.evidence,detailed=!!prior.rows,
            checks=validationFor(evidence,pull),known=checks?.get(evidence);
          let valid,changedRows=0n;
          if(known&&known.source===source.value&&known.id===id&&known.current===source.token&&
            known.token===fact.token&&known.detailed===detailed){
            ({valid,changedRows}=known);metrics.observedPullEvidenceValidationHits++;
            if(checks===validationLedger)metrics.observedProofValidationHits++;
          }else{
            valid=false;
            const c=nativePackedObservationInfo(evidence),repair=detailed&&c.incidence,
              lengthChanged=c.length!==undefined&&c.length!==nativeCollectionLength(source.value);
            if(!c.whole||source.keyed){
              const changed=c.hasPoints||c.whole?impact(source,fact.token):[];
              if(c.hasPoints)metrics.observedImpactChecks++;
              const affected=changed===null||nativePackedObservationIntersects(evidence,changed);
              if(c.whole)valid=changed!==null&&changed.length===0;
              else if(repair){
                if(lengthChanged)changedRows|=c.lengthUses;
                if(affected)for(const [point,value,rows] of nativePackedObservationEntries(evidence,changed)){
                  metrics.observedPointChecks++;
                  if((source.readPoint?source.readPoint(source.value,point):nativeSequenceAt(source.value,point))!==value)changedRows|=rows;
                }
                valid=true;
              }else if(!lengthChanged&&!affected)valid=true;
              else if(c.exact)valid=validNativePackedObservation(evidence,source.value,()=>metrics.observedPointChecks++,changed,source.readPoint);
            }
            rememberValidation(checks,evidence,{source:source.value,id,current:source.token,token:fact.token,detailed,valid,changedRows});
          }
          mask|=changedRows;
          if(!valid){metrics.observedInvalidatedBlocks++;return;}
        }
        if(mask){
          metrics.observedInvalidatedBlocks++;
          repairs.set(k,{prior,mask});return;
        }
        // Advance the witness only after every dependency was checked.
        // The token is never recycled, even on a failed transaction.
        for(const [id,fact] of prior.facts)fact.token=sourceFor(id).token;
        previous(node);return prior;
      }
      function write(node,index,result,incoming,span){
        const bytes=96+64*result.facts.size+scope.valueBytes(result.output,limit)+
          (result.children?64:0)+(mode==="filter"&&result.membership!==undefined?scope.valueBytes(result.membership,limit):0)+
          (mode==="transition"?scope.valueBytes(incoming,limit):0),overhead=2*prefix.length+192;
        let stored=result;
        const payloads=r=>[...new Set([...r.facts.values()].map(f=>f.evidence)
          .concat(r.rows&&r.rows!==true?[r.rows]:[]))];
        const cost=r=>bytes+overhead+payloads(r).reduce((n,p)=>n+p.bytes+128,0);
        if(cost(stored)>limit&&stored.rows){
          metrics.observedIncidenceRetentionMisses++;
          const {rows,...base}=stored;
          stored={...base,facts:new Map([...stored.facts].map(([id,{token,evidence}])=>
            [id,{token,evidence:intern(stripNativeObservationIncidence(evidence))}]))};
        }
        if(cost(stored)>limit){
          // Exact values are optional cache evidence, not correctness
          // state. Under pressure a smaller conservative coverage still
          // skips provably unaffected blocks and recomputes the others.
          stored={...stored,facts:new Map([...stored.facts].map(([id,{token,evidence}])=>
            [id,{token,evidence:intern(mergeNativePackedObservation(undefined,evidence,16))}]))};
          metrics.observedCoverageOnlyRetentions++;
        }
        if(cost(stored)>limit){metrics.observedRetentionMisses++;return;}
        const ownership={...(projection?{root:stored.root,upperBytes:stored.bytes}:{}),evidence:payloads(stored)};
        if(!scope.summary.put(key(node,index,true,span),{...stored,...(mode==="transition"?{input:incoming}:{})},bytes,ownership))
          metrics.observedRetentionMisses++;
      }
      return {memo,observer,begin,row,finish,combineFacts,read,write,work,previous,completed};
    }
    function observedFoldContext(fn,captures,plan,pull){
      return !singleSnapshot&&(!pull||pull.retainEvidence)&&scope.budget?
        observedBlockContext(fn,captures,3,plan.affine?"affine":"transition",plan.indexed,pull):undefined;
    }
    function observedFoldKernel(fn,seed,captures,plan,context,pull){
      const slots=[seed,0n,0n,...captures],
        observer=context?.observer??pullScalarAccess(pull),
        env=new Map(fn.parameters.slice(3).map((p,i)=>[p.name,captures[i]])),
        a=fn.parameters[0].name,v=fn.parameters[1].name,i=fn.parameters[2].name,
        multiplier=plan.affine&&!plan.affine.unitMultiplier?scalarPlan(fn,plan.affine.multiplier):undefined,
        offset=plan.affine?scalarPlan(fn,plan.affine.offset):undefined,
        transition=!plan.affine?scalarPlan(fn,plan.body):undefined,
        compiled=plan.affine?!!offset&&(plan.affine.unitMultiplier||!!multiplier):!!transition,
        term=e=>plan.graph?evaluateNativeGraph([e],env,functions,context.memo,context.completed)[0]:
          evaluateNative(e,env,functions,context.memo),facts=new Map();
      if(!context&&!compiled)return;
      if(context){
        if(compiled)metrics.observedScalarPlans++;
        metrics.observedFoldDemands++;
        metrics[plan.affine?"observedAffineDemands":"observedTransitionDemands"]++;
      }else metrics.observedDirectDemands++;
      function open(count,index,incoming,node,span){
        const detailed=!!context&&!!plan.affine?.unitMultiplier&&count<=256,
          repair=context?.begin(node,detailed,index,span),
          rows=detailed?(repair?unpackNativeObservationRows(repair.prior.rows):[]):undefined;
        let transfer=repair?{...repair.prior.output}:{multiplier:1n,offset:0n},state=incoming,forward=false;
        return {
          detailed,repair,canShare:!!context&&compiled,
          share(){forward=true;observer.mute(true);},
          step(value,j,indexValue){
            if(context&&!context.row(j,repair,forward))return;
            if(forward)metrics.observedPullLawSharedRows++;
            if(compiled){
              slots[1]=value;slots[2]=indexValue;
              if(context)metrics.observedScalarPlanRows++;
              else metrics.observedDirectRows++;
            }else{env.set(v,value);env.set(i,indexValue);}
            if(plan.affine){
              const A=plan.affine.unitMultiplier?1n:compiled?multiplier(slots,observer):term(plan.affine.multiplier),
                B=compiled?offset(slots,observer):term(plan.affine.offset);
              if(repair){transfer.offset+=B-rows[j];rows[j]=B;}
              else{
                if(plan.affine.unitMultiplier)transfer.offset+=B;
                else transfer={multiplier:A*transfer.multiplier,offset:A*transfer.offset+B};
                if(rows)rows.push(B);
              }
            }else{
              if(compiled){slots[0]=state;state=transition(slots,observer);}
              else{env.set(a,state);state=term(plan.body);}
            }
            return true;
          },
          finish(shared){
            try{return {output:plan.affine?transfer:state,...(context?context.finish(rows,shared):{facts})};}
            finally{if(forward)observer.mute(false);}
          },
          close(){if(forward)observer.mute(false);}
        };
      }
      function block(values,index,incoming,node){
        const count=values.length,work=open(count,index,incoming,node);
        if(work.repair&&observedSparseRepair){
          const visited=visitObservedRepairRows(count,work.repair.mask,j=>work.step(values[j],j,BigInt(index+j)));
          metrics.observedRepairVisitedRows+=visited;metrics.observedRepairAvoidedRows+=count-visited;
          metrics.observedReusedWithinBlock+=count-visited;
        }else{
          if(work.repair)metrics.observedRepairVisitedRows+=count;
          for(let j=0;j<count;j++)work.step(values[j],j,BigInt(index+j));
        }
        return work.finish();
      }
      function combine(left,right,node,index,span){
        return {output:plan.affine?composeAffineTransfers(left.output,right.output):right.output,
          facts:context?context.combineFacts(left,right,node,index,plan.affine?span:undefined):facts};
      }
      return {open,block,combine,read:context?.read,write:context?.write,context,
        empty:()=>({output:{multiplier:1n,offset:0n},facts}),
        finish:result=>plan.affine?applyAffineTransfer(result.output,seed):result.output};
    }
    function reportObservedWork(work){
      for(const [from,to] of [["evaluatedBlocks","observedEvaluatedBlocks"],["reusedBlocks","observedReusedBlocks"],
        ["evaluatedElements","observedEvaluatedRows"],["reusedElements","observedReusedRows"],
        ["compositions","observedCompositions"]])metrics[to]+=work[from]??0;
    }
    function observedFold(input,fn,seed,captures,pull){
      const storage=nativeCollectionStorage(input);
      if(!incremental||!observedBlocks||!isNativePersistentStorage(storage)||!storage.length||typeof seed!=="bigint")return;
      const typed=fn.parameters[1]?.type!=="int"||fn.parameters.slice(3).some(p=>!["int","bool","ints"].includes(p.type));
      let plan=typed?undefined:observedPlan(fn),keyed,typedRegion=false;
      if(!plan&&!pull&&fn.resultType==="int"&&fn.parameters[0]?.type==="int"&&fn.parameters[2]?.type==="int"&&
        nativeScalarProductType(fn.parameters[1]?.type)&&nativeFunctionTotal(program,fn.name)){
        const body=nativeRegionScalarExpression(fn.body,program,functions,true,typed),acc=fn.parameters[0].name,
          variable=e=>e.op==="var"&&e.name===acc,
          offset=body?.op==="add"?(variable(body.args[0])?body.args[1]:variable(body.args[1])?body.args[0]:undefined):undefined;
        if(offset&&!mapNativeExpressionGraph([offset],(e,args)=>variable(e)||!!args?.some(Boolean))[0]){
          const region=typed&&typedObservationRegion(fn,body,3),
            hasCalls=region&&mapNativeExpressionGraph([body],(e,args)=>isNativeInvocation(e)||!!args?.some(Boolean))[0];
          if(!typed||region&&hasCalls)keyed=prepareKeyedOuter(fn,input,captures,3,body);
          typedRegion=region&&!hasCalls;
          if(keyed||typedRegion)plan={body,graph:true,indexed:transitionUsesIndex(fn),affine:{unitMultiplier:true,offset}};
        }
      }
      if(!plan)return;
      try{
      const context=keyed||typedRegion?observedBlockContext(fn,captures,3,"affine",plan.indexed,undefined,keyed,plan.body):
        observedFoldContext(fn,captures,plan,pull);
      if(!context){
        const direct=scalarPlan(fn,plan.body);
        if(!direct)return;
        metrics.observedDirectDemands++;
        const slots=[seed,0n,0n,...captures],access=pull?pullScalarAccess(pull):scalarAccess(captures);
        let index=0;
        for(const value of nativeSequenceValues(input)){
          slots[1]=value;slots[2]=BigInt(index++);slots[0]=direct(slots,access);
        }
        metrics.observedDirectRows+=index;
        return slots[0];
      }
      const kernel=observedFoldKernel(fn,seed,captures,plan,context,pull),work=context.work,
        result=plan.affine?reduceNativeSequenceBlocks(storage,kernel,work):
        scanNativeSequenceBlocks(storage,seed,{...kernel,rightInput:(_state,left)=>left.output},work);
      reportObservedWork(work);
      if(keyed){
        metrics.keyedOuterDemands++;metrics.keyedOuterEvaluatedRows+=work.evaluatedElements??0;
        metrics.keyedOuterReusedRows+=work.reusedElements??0;
      }
      return kernel.finish(result);
      }finally{keyed?.close();}
    }
    // The aligned reducer owns block geometry and per-demand cache
    // pruning. All affine sinks use the same scalar/block law as an
    // independent fold; only their traversal and current-row reads
    // are shared. Partial spans retain an exact local coordinate key.
    // A quote uses only existing immutable block identities, sealed
    // coverage and change coordinates. It neither touches data cells
    // nor promotes summaries. Unknown coverage is priced as work, not
    // as a proven hit. The actual evaluator still validates every read.
    function observedFoldQuote(d,pull,impacts){
      const result={ready:0,missing:d.input.length,probes:0,repairOnly:false,dirtyLeaves:0};
      if(!pull.retainEvidence||!scope.budget||!d.input.length)return result;
      const binding=observedBlockBinding(d.step,d.captures,3,"affine",pull);
      if(!binding)return result;
      const id=scope.summary.peek(binding.namespace);
      if(id===undefined)return result;
      const root=nativeSequenceWeakWitness(d.input)?.deref();
      if(!root)return result;
      let repairOnly=true;
      function potential(prior,count,leaf){
        const cold=()=>{if(leaf)repairOnly=false;return count;};
        if(!prior)return cold();
        let mask=0n;
        for(const [id,fact] of prior.facts){
          const source=binding.byId.get(id);
          if(!source)return cold();
          if(fact.token===source.token)continue;
          if(source.fixed||source.derived||source.keyed)return cold();
          const key=JSON.stringify([source.id,fact.token,source.token]);
          if(!impacts.has(key)){
            const path=changesSince(source,fact.token,true);
            impacts.set(key,path?nativeObservationImpact(path):null);
          }
          const changed=impacts.get(key),c=nativePackedObservationInfo(fact.evidence);
          if(changed===null)return cold();
          const lengthChanged=c.length!==undefined&&c.length!==source.value.length,
            affected=c.whole?changed.length>0:c.hasPoints&&nativePackedObservationIntersects(fact.evidence,changed);
          if(!lengthChanged&&!affected)continue;
          if(!leaf||!prior.rows||!c.incidence||c.whole)return cold();
          if(lengthChanged)mask|=c.lengthUses;
          if(affected)for(const [point,value,rows] of nativePackedObservationEntries(fact.evidence,changed))mask|=rows;
        }
        // Incidence is an upper bound on potentially changed rows,
        // not a claim that any captured value actually changed.
        let n=0;
        while(mask){mask&=mask-1n;n++;}
        return Math.min(n,count);
      }
      function peek(node,index){
        result.probes++;
        const nodeId=nodeIds.get(node);
        return nodeId===undefined?undefined:scope.summary.peek("ob:"+id+":"+nodeId+(d.plan.indexed?":"+index:""));
      }
      // The shallow frontier records exact unaffected subtrees. For
      // unresolved resident branches, sample at most two leaf incidence
      // records per frontier branch. This is only a cost estimate: all
      // actual results still go through the normal validation/repair.
      const frontier=[[root,0]],unresolved=[];
      let estimated=0;
      function inspect(node,index,descend){
        const prior=peek(node,index),missing=potential(prior,node.length,node.height===1);
        if(!missing){result.ready+=node.length;return;}
        if(node.height===1){
          result.ready+=node.length-missing;estimated+=missing;result.dirtyLeaves++;
        }else if(descend){
          return [[node.left,index],[node.right,index+node.left.length]];
        }else unresolved.push({node,index,prior});
      }
      for(let cursor=0;cursor<frontier.length;cursor++){
        const children=inspect(...frontier[cursor],frontier.length<7);
        if(children)frontier.push(...children);
      }
      // A narrow dirty frontier commonly denotes a localized edit.
      // Follow that frontier within the same bounded quote instead of
      // assigning a whole subtree the cost of two sampled leaves.
      // Broad dirty coverage retains the established sampled route.
      if(unresolved.length>0&&unresolved.length<=2&&unresolved.every(x=>x.prior)){
        const narrow=unresolved.splice(0);
        for(let i=0;i<narrow.length;i++){
          const {node,index}=narrow[i];
          if(result.probes+2>31){
            unresolved.push(...narrow.slice(i));break;
          }
          const before=unresolved.length;
          inspect(node.left,index,false);inspect(node.right,index+node.left.length,false);
          narrow.push(...unresolved.splice(before));
        }
      }
      result.repairOnly=repairOnly&&unresolved.length===0;
      for(const {node,index,prior} of unresolved){
        // Absent parent summaries can still have reusable children,
        // but a bounded quote must not assume such unseen ownership.
        if(!prior){estimated+=node.length;continue;}
        let rows=0,dirty=0,last;
        for(const fraction of [1/3,2/3]){
          let leaf=node,at=Math.floor(node.length*fraction),start=index;
          while(leaf.height!==1){
            if(at<leaf.left.length)leaf=leaf.left;
            else{at-=leaf.left.length;start+=leaf.left.length;leaf=leaf.right;}
          }
          if(leaf===last)continue;
          last=leaf;rows+=leaf.length;
          dirty+=potential(peek(leaf,start),leaf.length,true);
        }
        // A dirty ancestor has at least one unresolved contribution.
        // Never turn a favorable sample into a full-hit certificate.
        estimated+=rows?Math.max(1,Math.ceil(node.length*dirty/rows)):node.length;
      }
      result.missing=Math.min(d.input.length,estimated);
      return result;
    }
    function executeAlignedPull(group,pull){
      group.started=true;
      const columns=[],columnIds=new Map(),work={},originals=new Map(),
        readLaw=observedPullReadLaws?createNativeObservedReadLaws():undefined;
      for(const sink of group.sinks){
        const {input,step,captures}=sink,
          identity=JSON.stringify([scope.implementation(step.name),[input,...captures].map(pull.identity)]);
        const known=originals.get(identity);
        if(known){known.sinks.push(sink);metrics.observedPullTransferShares++;continue;}
        originals.set(identity,{...sink,sinks:[sink]});
      }
      const selected=new Set(),basis=[],recipes=[];
      const quotes=new Map(),quoteImpacts=new Map(),feedbackKey="observed-economy:physical-v1";
      let measurement;
      // One bounded profile is owned by the ordinary demand scope.
      // Keep the source/projection topology, not input values or tokens.
      // Revision changes can therefore teach the cost of the same work.
      function feedbackRegime(){
        if(!observedPullFeedback||!retainHistory||!pull.retainEvidence||!scope.budget)return;
        const sources=new Set(),views=new Set(),drivers=new Set(),seen=new Set(),pending=[];
        for(const d of originals.values()){
          const driver=observedSource(d.input);
          if(!driver)return;
          drivers.add(String(driver.id));pending.push(d.input,...d.captures);
        }
        while(pending.length){
          const v=pending.pop();
          if(!v||typeof v!=="object"||seen.has(v))continue;
          seen.add(v);
          if(seen.size>128)return;
          const view=pull.nodes.get(v);
          if(view){
            views.add(String(view.identity));pending.push(view.input,...view.captures);
          }else{
            const source=observedSource(v);
            if(!source)return;
            sources.add(JSON.stringify([source.id,Math.ceil(Math.log2(Math.max(1,v.length)))]));
          }
        }
        const regime=JSON.stringify([[...drivers].sort(),[...sources].sort(),[...views].sort()]);
        return regime.length<=2048?regime:undefined;
      }
      function memoryCharge(bytes){
        return pull.retainEvidence&&scope.budget?bytes/32*(1+Math.min(32,bytes/scope.budget*8)):0;
      }
      function forecast(choice,state){
        const cost=choice.price;
        if(!cost.footprint)return;
        const estimate=forecastNativePhysicalCostFeedback(state?.profiles[choice.kind+(cost.repair?":repair":"")],cost.footprint);
        if(!estimate)return;
        // The same lifecycle memory surcharge is expressed relative
        // to measured CPU cost. Measured retained growth replaces the
        // structural estimate only for a comparable, exact footprint.
        const factor=1+(cost.work-cost.rowWork-memoryCharge(cost.bytes)+
          memoryCharge(estimate.retainedBytes??cost.bytes))/cost.rowWork;
        if(!Number.isFinite(factor)||factor<=0)return;
        metrics.observedPullCostForecasts++;
        if(cost.repair)metrics.observedPullRepairCostForecasts++;
        return {ns:estimate.ns*factor,lowerNs:estimate.lowerNs*factor,upperNs:estimate.upperNs*factor};
      }
      function choose(choices,baseline,wholeFamily){
        if(!wholeFamily||!choices.some(c=>c.price.footprint))return baseline;
        const regime=feedbackRegime();
        if(regime===undefined)return baseline;
        const stored=scope.summary.peek(feedbackKey),
          state=stored?.regime===regime?stored:undefined;
        for(const choice of choices)choice.forecast=forecast(choice,state);
        const chosen=chooseNativePhysicalCostFeedback(baseline,choices);
        if(chosen!==baseline)metrics.observedPullCostSelections++;
        if(chosen.price.footprint)measurement={regime,state,kind:chosen.kind+(chosen.price.repair?":repair":""),price:chosen.price};
        return chosen;
      }
      function quote(d){
        if(!quotes.has(d)){
          const q=observedPullEconomy?observedFoldQuote(d,pull,quoteImpacts):{ready:0,probes:0};
          quotes.set(d,q);metrics.observedPullEconomyProbes+=q.probes;
        }
        return quotes.get(d);
      }
      function price(terms,parts){
        let work=0,ready=0,rows=0,bytes=0,rowWork=0,missingRows=0,dirtyLeaves=0,cold=true,repairOnly=true;
        for(const d of terms){
          const q=quote(d),missing=q.missing??d.input.length-q.ready;
          ready+=q.ready;rows+=d.input.length;
          cold&&=missing===d.input.length&&q.ready===0;
          repairOnly&&=missing===0||q.repairOnly;
          missingRows+=missing;dirtyLeaves+=q.dirtyLeaves??0;
          const weighted=missing*observedMomentRowCost(d.plan.affine.offset);
          rowWork+=weighted;work+=12+4*q.probes+weighted;
          // Retention is a marginal estimate, not an allocation.
          // Charge the same unit to all candidate representations;
          // under pressure additional contribution vectors are dearer.
          if(pull.retainEvidence)bytes+=24*missing+256*Math.ceil(missing/128);
        }
        for(const r of parts)work+=8+4*r.terms.length+(r.denominator>1n?4:0);
        work+=memoryCharge(bytes);
        metrics.observedPullEconomyCandidates++;
        // The localized-repair footprint is separate from cold work.
        // Its candidate incidence is an upper bound; admit a sample
        // only if actual visited contributions and repair blocks agree.
        const repair=!cold&&repairOnly&&missingRows>0&&dirtyLeaves>0,
          eligible=observedPullFeedback&&retainHistory&&terms.length&&
            (cold&&rowWork>=65536||repair&&group.length>=4096)&&
            [rowWork,bytes,rows,missingRows,dirtyLeaves].every(Number.isSafeInteger),
          shape=eligible?[group.length,terms.length,new Set(terms.map(d=>d.input)).size,
            Math.max(1,Math.ceil(rowWork/missingRows))]:undefined;
        if(shape&&repair)shape.push(missingRows,dirtyLeaves);
        const footprint=shape?{shape,work:rowWork,bytes}:undefined;
        return {work,ready,rows,rowWork,bytes,footprint,repair,missingRows,dirtyLeaves};
      }
      if(observedPullMoments){
        const moments=new Map(),candidates=[],parents=new Map(),owners=new Map();
        function find(d){
          let root=d;
          while(parents.get(root)!==root)root=parents.get(root);
          while(d!==root){const next=parents.get(d);parents.set(d,root);d=next;}
          return root;
        }
        // A coefficient-free moment is identified by its exact value
        // expression and admitted sources. Driver-independent moments
        // have only the shared ordinal domain; one existing immutable
        // driver supplies its block geometry, never another array.
        for(const d of originals.values()){
          if(!d.plan.affine.unitMultiplier)continue;
          // A completely established original result is already the
          // cheapest representation of this particular request.
          if(observedPullEconomy&&quote(d).ready===d.input.length){
            metrics.observedPullEconomyDirect++;metrics.observedPullEconomyResident++;
            metrics.observedPullEconomyQuotedRows+=d.input.length;continue;
          }
          const partition=synthesizeObservedAdditiveBasis(d.step,d.plan.affine.offset,d.captures);
          if(!partition)continue;
          const terms=[];
          let prefix=partition.constant*BigInt(d.input.length),prefixes=0,valid=true;
          for(const term of partition.components){
            const step={name:term.identity,[observedMomentIdentity]:term.identity,
              parameters:term.parameters,resultType:"int",requires:[],body:term.offset};
            if(term.prefix){
              const run=scalarPlan(step,term.prefix.numerator);
              if(run){
                prefix+=term.coefficient*(run([0n,0n,BigInt(d.input.length)])/term.prefix.denominator);
                prefixes++;continue;
              }
            }
            const captures=term.captureIndices.map(i=>d.captures[i]),
              driver=term.driverDependent?pull.identity(d.input):["ordinal-domain",d.input.length],
              key=JSON.stringify([term.identity,driver,captures.map(pull.identity)]);
            let moment=moments.get(key);
            if(!moment){
              const plan={body:term.offset,indexed:term.indexed,affine:{unitMultiplier:true,offset:term.offset}};
              if(!scalarPlan(step,term.offset)){valid=false;break;}
              moment={key,input:d.input,step,plan,seed:0n,captures,sinks:[],basis:true};
              moments.set(key,moment);
            }
            terms.push({moment,coefficient:term.coefficient});
          }
          if(!valid)continue;
          const recipe={d,prefix,prefixes,terms,factored:partition.factored};
          candidates.push(recipe);parents.set(recipe,recipe);
          for(const {moment} of terms){
            const owner=owners.get(moment);
            if(owner){
              const a=find(recipe),b=find(owner);
              if(a!==b)parents.set(a,b);
            }else owners.set(moment,recipe);
          }
        }
        const families=new Map();
        for(const recipe of candidates){
          const root=find(recipe);
          let family=families.get(root);
          if(!family){family={recipes:[],moments:new Set()};families.set(root,family);}
          family.recipes.push(recipe);
          for(const {moment} of recipe.terms)family.moments.add(moment);
        }
        for(const family of families.values()){
          const original=family.recipes.map(r=>r.d);
          let terms=[...family.moments],parts=family.recipes,spanWidth=0;
          const direct=observedPullEconomy?price(original,[]):undefined,
            simple=observedPullEconomy?price(terms,parts):undefined,
            choices=observedPullEconomy?[{kind:"original",terms:original,parts:[],price:direct},
              {kind:parts.some(r=>r.factored)?"factored":"monomial",terms,parts,price:simple}]:[];
          let chosenPrice=simple;
          // If the ordinary monomials are already established, do not
          // synthesize another span merely to make the basis smaller.
          if(observedPullSpan&&terms.length>1&&parts.length>1&&
            !(observedPullEconomy&&simple.ready===simple.rows&&simple.work<direct.work)){
            const ordered=terms.slice().sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0),first=ordered[0],
              sameABI=ordered.every(m=>m.input===first.input&&m.captures.length===first.captures.length&&
                m.captures.every((v,i)=>v===first.captures[i]));
            if(sameABI){
              const vectors=parts.map(r=>{
                const row=new Map(r.terms.map(t=>[t.moment,t.coefficient]));
                return ordered.map(m=>row.get(m)??0n);
              });
              const span=synthesizeObservedMomentSpan(ordered.map(m=>m.plan.affine.offset),vectors,metrics);
              const originalCost=span&&!observedPullEconomy?parts.reduce((n,r)=>n+observedMomentRowCost(r.d.plan.affine.offset),0):0,
                simpleCost=span&&!observedPullEconomy&&terms.length<parts.length?terms.reduce((n,m)=>n+observedMomentRowCost(m.plan.affine.offset),0):Infinity;
              if(span&&(observedPullEconomy||span.cost<Math.min(originalCost,simpleCost))){
                const reduced=span.basis.map((offset,j)=>{
                  const identity="observed-moment-v1:"+nativeExpressionObjectHash(offset),
                    step={name:identity,[observedMomentIdentity]:identity,parameters:first.step.parameters,
                      resultType:"int",requires:[],body:offset},
                    plan={body:offset,indexed:span.supports[j].some(i=>ordered[i].plan.indexed),affine:{unitMultiplier:true,offset}};
                  if(!scalarPlan(step,offset))return;
                  return {input:first.input,step,plan,seed:0n,captures:first.captures,sinks:[],basis:true};
                });
                if(reduced.every(Boolean)){
                  const reducedParts=parts.map((r,i)=>({...r,denominator:span.recipes[i].denominator,
                    terms:span.recipes[i].weights.flatMap((coefficient,j)=>coefficient?
                      [{moment:reduced[j],coefficient}]:[])})),
                    rank=observedPullEconomy?price(reduced,reducedParts):undefined;
                  if(observedPullEconomy)choices.push({kind:"span",terms:reduced,parts:reducedParts,price:rank,spanWidth:ordered.length});
                  else {terms=reduced;parts=reducedParts;spanWidth=ordered.length;}
                }
              }
            }
          }
          let useOriginal=false;
          if(observedPullEconomy){
            // Preserve the structural choice on ties, then consider
            // only already measured alternatives with comparable cost.
            const baseline=choices.reduce((best,c)=>c.price.work<best.price.work?c:best);
            const winner=choose(choices,baseline,family.recipes.length===originals.size);
            useOriginal=winner.kind==="original";
            if(!useOriginal){
              terms=winner.terms;parts=winner.parts;spanWidth=winner.spanWidth??0;
            }
            chosenPrice=winner.price;
          }
          const chosen=chosenPrice;
          if(observedPullEconomy?useOriginal:terms.length>=parts.length){
            metrics.observedPullEconomyDirect+=observedPullEconomy?parts.length:0;
            if(observedPullSpan&&family.moments.size>=parts.length)metrics.observedPullSpanRejections++;
            if(observedPullEconomy&&direct.ready){
              metrics.observedPullEconomyResident++;metrics.observedPullEconomyQuotedRows+=direct.ready;
            }
            continue;
          }
          if(spanWidth){
            metrics.observedPullSpanGroups++;metrics.observedPullSpanRank+=terms.length;
            metrics.observedPullSpanWidth+=spanWidth;
          }
          if(chosen?.ready){
            metrics.observedPullEconomyResident++;metrics.observedPullEconomyQuotedRows+=chosen.ready;
          }
          for(const recipe of parts){
            selected.add(recipe.d);metrics.observedPullBasisPrefixes+=recipe.prefixes;
            if(recipe.factored)metrics.observedPullFactoredConsumers++;
          }
          basis.push(...terms);recipes.push(...parts);
          metrics.observedPullBasisGroups++;
          metrics.observedPullBasisConsumers+=parts.length;
          metrics.observedPullBasisTerms+=terms.length;
        }
      }
      const transfers=new Map(),selectedTerms=[...originals.values()].filter(d=>!selected.has(d)).concat(basis);
      const before=measurement&&{
        cpu:process.cpuUsage(),usage:scope.summary.usage(),
        rows:metrics.observedScalarPlanRows+metrics.observedDirectRows,
        repairs:metrics.observedPatchedRows,repairBlocks:metrics.observedRepairBlocks,misses:metrics.observedRetentionMisses
      };
      for(const d of selectedTerms){
        const {input,step,seed,captures,plan}=d;
        let column=columnIds.get(input);
        if(column===undefined){column=columns.length;columnIds.set(input,column);columns.push(input);}
        const kernel=observedFoldKernel(step,seed,captures,plan,observedFoldContext(step,captures,plan,pull),pull);
        const law=kernel.context&&readLaw?.(plan.affine.unitMultiplier?[plan.affine.offset]:
          [plan.affine.multiplier,plan.affine.offset],step.parameters,
          [["seed",pull.identity(seed)],["driver"],["ordinal"],...captures.map(pull.identity)]);
        const relation=law===undefined||!kernel.context?undefined:JSON.stringify([law.key,captures.map(pull.identity)]);
        // Even a single factored moment can use the same projection
        // several times in one row. Retain only the existing bounded
        // row scratch, never turn intra-row reuse into epoch admission.
        const repeatedReads=d.basis&&mapNativeExpressionGraph([plan.affine.offset],(e,args)=>
          Math.min(2,(e.op==="ints_get"?1:0)+(args??[]).reduce((n,v)=>n+v,0)))[0]>1;
        transfers.set(d,{sinks:d.sinks,kernel,columns:[column],relation,readVaries:law?.varies,basis:d.basis,repeatedReads});
      }
      const demands=[...transfers.values()],lawCounts=new Map();
      for(const d of demands)if(d.relation!==undefined)lawCounts.set(d.relation,(lawCounts.get(d.relation)??0)+1);
      const shareLaws=[...lawCounts.values()].some(n=>n>1);
      // A single leaf owns the mutable comparison witnesses. Parent
      // compositions keep only the most recent exact payload pair per
      // source, never a second persistent dependency cache.
      const sharedEvidence={leaf:new Map(),merged:new Map(),
        validation:observedPullReadLaws&&demands.length>1?new WeakMap():undefined};
      pull.alignedEvidence=sharedEvidence;
      const span=(view,count)=>view.offset===0&&count===view.node.length?undefined:":"+view.offset+"/"+count;
      let closeRow,opened=false,scratch;
      function rowScope(){
        if(!opened){opened=true;closeRow=pull.openRow();scratch=pull.row;}
        return scratch;
      }
      function sameRepair(a,b){
        if(a===b)return true;
        if(!a||!b||a.mask!==b.mask||a.prior.facts.size!==b.prior.facts.size)return false;
        for(const [id,fact] of a.prior.facts)
          if(b.prior.facts.get(id)?.evidence!==fact.evidence)return false;
        return true;
      }
      function sameDriver(a,b,count,repair){
        if(a.values===b.values&&a.offset===b.offset&&a.stride===b.stride)return true;
        if(repair){
          let bits=repair.mask;
          while(bits){
            const bit=bits&-bits,j=bit.toString(2).length-1;
            bits^=bit;metrics.observedPullLawComparedRows++;
            if(a.values[a.offset+j*a.stride]!==b.values[b.offset+j*b.stride])return false;
          }
          return true;
        }
        let j=0;
        for(;j<count;j++)if(a.values[a.offset+j*a.stride]!==b.values[b.offset+j*b.stride])break;
        metrics.observedPullLawComparedRows+=Math.min(j+1,count);
        return j===count;
      }
      function shareReadLaws(live,count){
        const leaders=new Map();
        for(const entry of live){
          const {d,column,block}=entry;
          if((lawCounts.get(d.relation)??0)<2||!block.canShare)continue;
          let group=leaders.get(d.relation);
          if(!group){group=[];leaders.set(d.relation,group);}
          const leader=group.find(other=>block.detailed===other.block.detailed&&
            sameRepair(block.repair,other.block.repair)&&
            (!d.readVaries&&!other.d.readVaries||sameDriver(column,other.column,count,block.repair)));
          if(leader){entry.leader=leader;block.share();metrics.observedPullLawSharedLeaves++;}
          else group.push(entry);
        }
      }
      try{
        const results=demands.length?reduceNativeAlignedSequenceBlocks(columns,0,group.length,demands,{
          empty:d=>d.kernel.empty(),
          read(d,[view],count,index){
            // The aligned storage traversal delivers this exact view
            // again at its leaf, after all necessary splits.
            return d.kernel.read?.(view.node,index,undefined,span(view,count));
          },
          write(d,[view],count,result,index){
            d.kernel.write?.(view.node,index,result,undefined,span(view,count));
          },
          combine:(d,left,right,cut,[view],index,count)=>d.kernel.combine(left,right,view.node,index,span(view,count)),
          block(missing,columns,count,index){
            const shared=missing.length>1||missing.some(d=>d.repeatedReads)?rowScope():undefined;
            pull.row=shared;
            const live=missing.map(d=>{
              const column=columns.get(d.columns[0]);
              return {d,column,block:d.kernel.open(count,index,undefined,column.node,span(column,count))};
            });
            sharedEvidence.leaf.clear();
            try{
              if(shareLaws&&live.length>1)shareReadLaws(live,count);
              // All repaired consumers can share the union of their
              // proven affected positions. A cold consumer still needs
              // every row; no observation is dropped in that case.
              if(live.every(({block})=>!!block.repair)){
                let union=0n;
                for(const {block} of live)union|=block.repair.mask;
                if(!observedSparseRepair)union=(1n<<BigInt(count))-1n;
                const visited=visitObservedRepairRows(count,union,j=>{
                  if(shared){shared.cells.clear();shared.bytes=0;shared.serial=++pull.rowSerial;}
                  const at=BigInt(index+j);
                  for(const {d,column,block} of live){
                    const ran=block.step(column.values[column.offset+j*column.stride],j,at);
                    if(d.basis&&ran)metrics.observedPullBasisRows++;
                  }
                });
                metrics.observedRepairVisitedRows+=visited;metrics.observedRepairAvoidedRows+=count-visited;
                metrics.observedReusedWithinBlock+=(count-visited)*live.length;
              }else{
                if(live.some(({block})=>!!block.repair))metrics.observedRepairVisitedRows+=count;
                for(let j=0;j<count;j++){
                  if(shared){shared.cells.clear();shared.bytes=0;shared.serial=++pull.rowSerial;}
                  const at=BigInt(index+j);
                  for(const {d,column,block} of live){
                    const ran=block.step(column.values[column.offset+j*column.stride],j,at);
                    if(d.basis&&ran)metrics.observedPullBasisRows++;
                  }
                }
              }
              const results=new Map();
              for(const {d,block,leader} of live)results.set(d,block.finish(leader?results.get(leader.d):undefined));
              return results;
            }finally{
              for(const {block} of live)block.close();
              if(shared){shared.cells.clear();shared.bytes=0;}
              sharedEvidence.leaf.clear();pull.row=undefined;
            }
          }
        },work):new Map();
        metrics.observedPullAlignedGroups++;metrics.observedPullAlignedSinks+=group.sinks.length;
        metrics.observedPullAlignedRows+=work.evaluatedElements??0;
        metrics.observedPullAlignedDriverReads+=work.sourceReads??0;
        reportObservedWork(work);
        for(const d of demands){
          const transfer=results.get(d).output;
          for(const sink of d.sinks)sink.pending=applyAffineTransfer(transfer,sink.seed);
          metrics.observedPullFolds++;
        }
        // The linear combination belongs to the requesting scalar,
        // not to a separate retained result or a per-row evaluation.
        for(const {d,prefix,terms,denominator=1n} of recipes){
          let total=0n;
          for(const {moment,coefficient} of terms){
            total+=coefficient*results.get(transfers.get(moment)).output.offset;
            metrics.observedPullBasisCombinations++;
          }
          if(denominator!==1n){
            if(total%denominator)throw new Error("Invalid exact moment combination");
            total/=denominator;
          }
          for(const sink of d.sinks)sink.pending=sink.seed+prefix+total;
        }
        const measuredRepair=measurement?.price.repair;
        if(before&&demands.every(d=>d.kernel.context)&&metrics.observedRetentionMisses===before.misses&&
          (measuredRepair?
            metrics.observedPatchedRows-before.repairs===measurement.price.missingRows&&
            metrics.observedRepairBlocks-before.repairBlocks===measurement.price.dirtyLeaves:
            !work.reusedBlocks&&metrics.observedPatchedRows===before.repairs)&&
          metrics.observedScalarPlanRows+metrics.observedDirectRows-before.rows===measurement.price.missingRows){
          const cpu=process.cpuUsage(before.cpu),ns=(cpu.user+cpu.system)*1000,usage=scope.summary.usage(),
            retainedBytes=usage.evictions===before.usage.evictions&&usage.bytes>=before.usage.bytes?
              usage.bytes-before.usage.bytes:undefined;
          if(ns>=100000){
            const profiles={...measurement.state?.profiles},
              prior=profiles[measurement.kind];
            profiles[measurement.kind]=recordNativePhysicalCostFeedback(prior,measurement.price.footprint,ns,retainedBytes);
            const bytes=256+2*measurement.regime.length+Object.values(profiles).reduce((n,p)=>n+nativePhysicalCostFeedbackBytes(p),0);
            if(bytes<=scope.budget/64&&scope.summary.offer(feedbackKey,Object.freeze({
              regime:measurement.regime,profiles:Object.freeze(profiles)
            }),bytes)){
              metrics.observedPullCostSamples++;metrics.observedPullCostCpuNs+=ns;
              if(measuredRepair)metrics.observedPullRepairCostSamples++;
              metrics.observedPullCostProfileBytes+=bytes;
            }else metrics.observedPullCostDeclines++;
          }
        }
      }finally{pull.alignedEvidence=undefined;closeRow?.();}
    }
    // Admit structured scalar graphs using the same observation
    // boundaries. A sequence may occur only as an admitted source
    // operand, never escape into a scalar result or an opaque call.
    function typedObservationRegion(fn,body,first){
      const captures=new Map(fn.parameters.slice(first).map(p=>[p.name,p.type])),
        pending=[body],seen=new Set();
      while(pending.length){
        const e=pending.pop();if(seen.has(e))continue;seen.add(e);
        if(nativeSequenceElementType(e.type)!==undefined){
          if(e.op!=="var"||captures.get(e.name)!==e.type)return false;
          continue;
        }
        if(!nativeScalarProductType(e.type))return false;
        if(isNativeInvocation(e)&&e.op!=="fold"&&e.op!=="seq_fold")return false;
        for(const [i,arg] of (e.args??[]).entries()){
          if(nativeSequenceElementType(arg.type)!==undefined&&
            (i!==0||!["fold","seq_fold","ints_get","seq_get","ints_len","seq_len"].includes(e.op)))return false;
          pending.push(arg);
        }
      }
      return true;
    }
    function observedProjection(input,fn,captures,filter=false,type="ints",op=filter?"filter":"map_ints"){
      const typed=type!=="ints"||fn.parameters[0]?.type!=="int"||
        fn.parameters.slice(2).some(p=>!["int","bool","ints"].includes(p.type));
      if(!nativeScalarProductType(fn.parameters[0]?.type)||fn.parameters[1]?.type!=="int"||
        (filter?fn.resultType!=="bool":!nativeScalarProductType(fn.resultType))||
        !fn.parameters.slice(2).some(p=>nativeSequenceElementType(p.type)!==undefined))return;
      const body=nativeRegionScalarExpression(fn.body,program,functions,true,typed);
      if(!body)return;
      const scalar=!typed&&nativeScalarRegionTerm(program,{...fn,body}),
        region=typed&&typedObservationRegion(fn,body,2),
        hasCalls=region&&mapNativeExpressionGraph([body],(e,args)=>isNativeInvocation(e)||!!args?.some(Boolean))[0],
        keyed=!scalar&&(!typed||region&&hasCalls)?prepareKeyedOuter(fn,input,captures,2,body):undefined;
      if(!scalar&&!keyed&&!(region&&!hasCalls))return;
      try{
      const compiled=keyed||typed?undefined:scalarPlan(fn,body),slots=[0n,0n,...captures],
        context=!singleSnapshot&&scope.budget?observedBlockContext(fn,captures,2,filter?"filter":"projection",transitionUsesIndex(fn,1),undefined,keyed,typed?body:undefined):undefined;
      if(!context){
        if(!compiled)return;
        metrics.observedDirectDemands++;
        const result=[];let index=0;const access=scalarAccess(captures);
        for(const value of nativeSequenceValues(input)){
          slots[0]=value;slots[1]=BigInt(index++);
          const next=compiled(slots,access);
          if(filter){if(next)result.push(value);}else result.push(next);
        }
        metrics.observedDirectRows+=index;
        return persistentNativeSequenceValue("ints",result);
      }
      const {memo,observer,begin,row,finish,combineFacts,read,write,work,previous}=context,
        env=new Map(fn.parameters.slice(2).map((p,i)=>[p.name,captures[i]])),
        v=fn.parameters[0].name,i=fn.parameters[1].name;
      if(compiled)metrics.observedScalarPlans++;
      metrics.observedProjectionDemands++;
      if(filter)metrics.observedFilterDemands++;
      const identity=projectedIdentity(op,fn,input,captures,type);
      const result=projectNativeSequenceBlocks(nativeCollectionStorage(input),{
        typed:type!=="ints",
        projectRecord(items,index,node){
          const repair=begin(node,items.length<=256,index),output=repair&&!filter?nativeProjectionNodeValues(repair.prior.root):[];
          let unchanged=!!repair,membership=repair&&filter?repair.prior.membership:0n;
          for(let j=0;j<items.length;j++){
            if(!row(j,repair))continue;
            let value;
            if(compiled){
              slots[0]=items[j];slots[1]=BigInt(index+j);metrics.observedScalarPlanRows++;
              value=compiled(slots,observer);
            }else{
              env.set(v,items[j]);env.set(i,BigInt(index+j));
              value=typed||keyed?evaluateNativeGraph([body],env,functions,memo,context.completed)[0]:evaluateNative(body,env,functions,memo);
            }
            if(filter){
              const bit=1n<<BigInt(j);
              if(value)membership|=bit;else membership&=~bit;
            }else if(repair){
              if(output[j]!==value&&!nativeEqual(output[j],value)){unchanged=false;output[j]=value;}
            }
            else output.push(value);
          }
          if(filter){
            unchanged=!!repair&&membership===repair.prior.membership;
            if(!unchanged)for(let j=0;j<items.length;j++)if(membership&(1n<<BigInt(j)))output.push(items[j]);
          }
          if(unchanged){metrics.observedProjectionUnchangedBlocks++;if(filter)metrics.observedFilterUnchangedBlocks++;}
          // Incidence refers to input rows, not the compacted output.
          // A surviving exact output already owns its measured geometry.
          const evidence=finish(filter?items:output);
          return {items:output,...evidence,...(filter&&evidence.rows?{membership}:{}),
            ...(unchanged?{reuseRoot:repair.prior.root,reuseBytes:repair.prior.bytes}:{})};
        },
        combineRecord(left,right,node,index,prior){return {facts:combineFacts(left,right,node,index,undefined,prior)};},
        measure:items=>scope.valueBytes(items,scope.budget),read,write,previous
      },work);
      metrics.observedProjectionEvaluatedRows+=work.evaluatedElements??0;
      metrics.observedProjectionReusedRows+=work.reusedElements??0;
      if(filter){metrics.observedFilterEvaluatedRows+=work.evaluatedElements??0;metrics.observedFilterReusedRows+=work.reusedElements??0;}
      if(keyed){
        metrics.keyedOuterDemands++;metrics.keyedOuterEvaluatedRows+=work.evaluatedElements??0;
        metrics.keyedOuterReusedRows+=work.reusedElements??0;
      }
      return projectedValue(type==="ints"?result:persistentNativeSequenceValue(type,result),identity);
      }finally{keyed?.close();}
    }
    function exactTransition(source,fn,seed,captures,invoke){
      const sequence=nativeCollectionStorage(source.value);
      if(!isNativePersistentStorage(sequence)||!sequence.length||typeof invoke!=="function")return;
      // Keep a single exact incoming/outgoing pair per physical block
      // and specialized declaration. No history of accumulator values,
      // no second cache, and no speculative alternate seeds.
      const limit=Math.min(64*1024,Math.floor(scope.budget/8));
      if(limit<512||scope.valueBytes(seed,limit)>limit||
        scope.valueBytes(captures,limit)>limit)return;
      // Captures can be records, sequences, Booleans or text. Their
      // fixed declared types distinguish e.g. integer and text keys.
      const identity=JSON.stringify([scope.implementation(fn.name),captures.map(encodeNativeValue)]),
        prefix="transition:"+identity+":",indexed=transitionUsesIndex(fn),work={};
      if(2*prefix.length+256>limit)return;
      metrics.transitionFoldDemands++;
      function key(node,index,create=false){
        let id=nodeIds.get(node);
        if(id===undefined&&create){id=++nextNode;nodeIds.set(node,id);}
        return id===undefined?undefined:prefix+id+(indexed?":"+index:"");
      }
      const result=scanNativeSequenceBlocks(sequence,seed,{
        block(values,index,state){
          for(let i=0;i<values.length;i++)state=invoke(state,values[i],BigInt(index+i),...captures);
          return state;
        },
        read(node,index,state){
          const k=key(node,index),prior=k===undefined?undefined:scope.summary.get(k);
          if(!prior)return;
          if(!nativeEqual(prior.input,state)){metrics.transitionStateMisses++;return;}
          return prior.output;
        },
        write(node,index,output,input){
          const allowance=limit-2*prefix.length-192,
            a=scope.valueBytes(input,allowance),
            b=a>allowance?Infinity:input===output?0:scope.valueBytes(output,allowance-a);
          if(a+b>allowance){metrics.transitionRetentionMisses++;return;}
          if(!scope.summary.put(key(node,index,true),{input,output},64+a+b))metrics.transitionRetentionMisses++;
        }
      },work);
      // Only successful transitions reach write; a failing precondition
      // executes in the original order and is never cached as a value.
      for(const [from,to] of [["evaluatedBlocks","transitionEvaluatedBlocks"],["reusedBlocks","transitionReusedBlocks"],
          ["evaluatedElements","transitionEvaluatedElements"],["reusedElements","transitionReusedElements"],
          ["compositions","transitionCompositions"]])metrics[to]+=work[from]??0;
      return result;
    }
    // One immutable numerical family per element exponent. A degree-d
    // record also answers every lower-degree query; different consumers
    // never retain separate copies just because coefficients differ.
    function momentSum(source,plan){
      const {id,token,value:sequence}=source;
      metrics.momentDemands++;
      if(plan.vector)metrics.vectorMomentDemands++;
      if(plan.separable)metrics.separableIndexDemands++;
      metrics.momentCoefficients+=plan.coefficientCount;
      const families=[],cold=[],updates=new Map(),paths=new Map();
      for(const [p,degree] of plan.families){
        const key="moment:"+id+":"+p,record=scope.summary.get(key),item={p,key,degree};
        families.push(item);
        if(record?.token===token&&record.total.length>degree){
          item.total=record.total;metrics.momentHits++;metrics.summaryHits++;continue;
        }
        let path;
        if(record&&record.total.length>degree){
          if(!paths.has(record.token))paths.set(record.token,changesSince(source,record.token));
          path=paths.get(record.token);
        }
        const shifted=path?.some(delta=>delta.shifted);
        if(path&&(!degree||!shifted)){
          // A dormant demand can use every surviving sparse transition.
          // No historical input root is required.
          // Preserve the already known higher orders for point changes;
          // a low-degree reader must not destroy a high-degree result.
          item.total=shifted?record.total.slice(0,degree+1):record.total.slice();
          item.degree=item.total.length-1;
          if(!updates.has(record.token))updates.set(record.token,{path,items:[]});
          updates.get(record.token).items.push(item);continue;
        }
        if(degree&&isNativePersistentSequence(sequence)){
          const work={},prefix="moment-block:"+p+":";
          const transfer=reduceNativeSequenceBlocks(sequence,{
            empty:()=>({length:0,total:Array(degree+1).fill(0n)}),
            block(values){
              const total=Array(degree+1).fill(0n);
              for(let i=0;i<values.length;i++){
                addMomentPoint(total,values[i],p,i,1n);
                metrics.momentElementEvaluations++;
              }
              return {length:values.length,total};
            },
            combine(left,right){
              const shifted=translateNativeMoments(right.total.slice(0,degree+1),BigInt(left.length));
              return {length:left.length+right.length,total:shifted.map((v,i)=>v+left.total[i])};
            },
            read(node){
              const id=nodeIds.get(node),prior=id===undefined?undefined:scope.summary.get(prefix+id);
              return prior?.total.length>degree?prior:undefined;
            },
            write(node,index,summary){
              let id=nodeIds.get(node);
              if(id===undefined){id=++nextNode;nodeIds.set(node,id);}
              if(!scope.summary.put(prefix+id,summary,64+scope.valueBytes(summary.total)))metrics.orderedRetentionMisses++;
            }
          },work);
          item.total=transfer.total;
          metrics.orderedFoldDemands++;metrics.relativeFoldDemands++;
          for(const [from,to] of [["evaluatedBlocks","orderedEvaluatedBlocks"],["reusedBlocks","orderedReusedBlocks"],
              ["evaluatedElements","orderedEvaluatedElements"],["reusedElements","orderedReusedElements"],["compositions","orderedCompositions"],
              ["evaluatedElements","relativeEvaluatedElements"],["reusedElements","relativeReusedElements"],["compositions","relativeCompositions"]])
            metrics[to]+=work[from]??0;
          metrics.relativeCoefficientEvaluations+=work.evaluatedElements??0;
          if(path){metrics.updatedSummaries++;metrics.momentUpdated++;}
          else{metrics.summaryBuilds++;metrics.momentBuilds++;}
          retain(key,{token,total:item.total});continue;
        }
        if(degree&&shifted)metrics.invalidatedIndexSummaries++;
        item.total=Array(degree+1).fill(0n);cold.push(item);
      }
      // All missing unweighted powers are fused into one input traversal.
      // There is no separate array scan for every output formula.
      if(cold.length){
        let index=0;
        for(const value of nativeSequenceValues(sequence)){
          metrics.initialOffsetEvaluations++;
          for(const item of cold){
            addMomentPoint(item.total,value,item.p,index,1n);
            metrics.momentElementEvaluations++;
          }
          index++;
        }
        for(const item of cold){
          metrics.summaryBuilds++;metrics.momentBuilds++;
          retain(item.key,{token,total:item.total});
        }
      }
      for(const {path,items} of updates.values()){
        function apply(item,value,index,count){
          if(!count)return;
          addMomentPoint(item.total,value,item.p,index,count);
          metrics.deltaOffsetEvaluations++;metrics.momentElementEvaluations++;
        }
        const scalar=items.filter(item=>!item.degree),indexed=items.filter(item=>item.degree);
        // For a dormant unweighted moment, changes of the same value
        // cancel algebraically across revisions, including a move.
        if(path.length>1&&scalar.length){
          const net=new Map();let cells=0;
          changedCells(path,(before,at,after,next)=>{
            if(before===after)return;
            if(before!==undefined){net.set(before,(net.get(before)??0n)-1n);cells++;}
            if(after!==undefined){net.set(after,(net.get(after)??0n)+1n);cells++;}
          });
          const remaining=[...net].filter(([,count])=>count!==0n);
          metrics.lineageCombinedContributions+=cells-remaining.length;
          for(const [value,count] of remaining)for(const item of scalar)apply(item,value,0,count);
        }
        const direct=path.length>1?indexed:items;
        if(direct.length)changedCells(path,(before,at,after,next)=>{
          for(const item of direct){
            if(before===after&&(!item.degree||at===next))continue;
            if(before!==undefined)apply(item,before,at,-1n);
            if(after!==undefined)apply(item,after,next,1n);
          }
        });
        for(const item of items){
          metrics.updatedSummaries++;metrics.momentUpdated++;
          retain(item.key,{token,total:item.total});
        }
      }
      return plan.result(new Map(families.map(item=>[item.p,item.total])),sequence.length);
    }
    scope.memo.moment=(value,plan)=>{
      const source=sourceByValue.get(value);
      if(!source||!incremental||!scope.budget)return;
      metrics.composedMomentDemands++;
      return momentSum(source,plan);
    };
    // Specialize only admitted scalar captures. The same certified
    // ordinal predicate serves materialized projections and scalar
    // stream transfers. Its independent terms use the ordinary evaluator.
    const ordinalGuards=new WeakMap();
    function ordinalGuard(fn,captures){
      if(!positionalGuards)return;
      if(captures.some(v=>!["bigint","boolean","string"].includes(typeof v)))return;
      let entries=ordinalGuards.get(fn);
      if(!entries){entries=new Map();ordinalGuards.set(fn,entries);}
      const identity=JSON.stringify(captures.map(encodeNativeValue));
      if(entries.has(identity))return entries.get(identity);
      const constants=new Map(fn.parameters.slice(2).flatMap((p,i)=>typeof captures[i]==="bigint"?
        [[p.name,{op:"literal",type:"int",value:String(captures[i])}]]:[]));
      const [body]=mapNativeExpressionGraph([fn.body],(e,args)=>e.op==="var"&&constants.has(e.name)?
        constants.get(e.name):args===undefined?e:{...e,args});
      const plan=nativeOrdinalPredicatePlan(body,fn.parameters[1].name);
      let guard;
      if(plan){
        const env=new Map(fn.parameters.slice(2).map((p,i)=>[p.name,captures[i]]));
        guard=(value,index)=>{
          metrics.positionalGuardChecks++;
          env.set(fn.parameters[0].name,value);
          try{return evaluateNativeOrdinalPredicate(plan,index,e=>evaluateNative(e,env,functions,new Map()));}
          finally{env.delete(fn.parameters[0].name);}
        };
        guard.indexOnly=!mapNativeExpressionGraph([body],(e,args)=>
          e.op==="var"&&e.name===fn.parameters[0].name||!!args?.some(Boolean))[0];
      }
      entries.set(identity,guard);return guard;
    }
    scope.memo.project=(op,type,fn,values,invoke)=>{
      if(!incremental||!nativeFunctionTotal(program,fn.name))return;
      const [input,...captures]=values,storage=nativeCollectionStorage(input);
      if(!isNativePersistentStorage(storage)||!storage.length)return;
      if(observedBlocks&&(op==="map"||op==="map_ints"||op==="filter"&&observedFilters)){
        const result=observedProjection(input,fn,captures,op==="filter",type,op);if(result!==undefined)return result;
      }
      if(!scope.budget)return;
      // Small exact scalar specializations are independent of source
      // capabilities. Structured captures retain their ordinary semantics;
      // their future observational summaries belong to the same scope.
      if(captures.some(v=>!["bigint","boolean","string"].includes(typeof v)))return;
      const limit=Math.min(64*1024,Math.floor(scope.budget/8));
      if(scope.valueBytes(captures,limit)>limit)return;
      const identity=JSON.stringify([op,type,scope.implementation(fn.name),captures.map(encodeNativeValue)]),
        prefix="projection:"+identity+":",indexed=transitionUsesIndex(fn,1),
        guard=op==="filter"&&indexed?ordinalGuard(fn,captures):undefined,work={};
      if(2*prefix.length+256>limit)return;
      metrics.projectedSequenceDemands++;
      if(guard)metrics.positionalGuardDemands++;
      const projection=projectedIdentity(op,fn,input,captures,type);
      const key=(node,index,create=false)=>{
        let id=nodeIds.get(node);
        if(id===undefined&&create){id=++nextNode;nodeIds.set(node,id);}
        return id===undefined?undefined:prefix+id+(guard?":ordinal-interval":indexed?":"+index:"");
      };
      const result=projectNativeSequenceBlocks(storage,{
        typed:type!=="ints",
        project(items,index){
          const result=[];
          for(let i=0;i<items.length;i++){
            const item=items[i],value=invoke(item,BigInt(index+i),...captures);
            if(op==="filter"){if(value)result.push(item);}
            else result.push(value);
          }
          return result;
        },
        ...(guard?{
          projectRecord(items,index){
            const output=[];let interval={},evidence;
            for(let i=0;i<items.length;i++){
              const at=BigInt(index+i);
              if(!guard.indexOnly||!evidence||!nativeOrdinalIntervalContains(evidence,at))
                evidence=guard(guard.indexOnly?undefined:items[i],at);
              interval=intersectNativeOrdinalIntervals(interval,evidence,BigInt(i));
              if(evidence.value)output.push(items[i]);
            }
            return {items:output,inputLength:items.length,interval};
          },
          combineRecord(left,right){
            metrics.positionalGuardCompositions++;
            return {inputLength:left.inputLength+right.inputLength,
              interval:intersectNativeOrdinalIntervals(left.interval,right.interval,BigInt(left.inputLength))};
          }
        }:{}),
        measure:items=>scope.valueBytes(items,scope.budget),
        read(node,index){
          const k=key(node,index),prior=k===undefined?undefined:scope.summary.get(k);
          if(guard&&prior){
            if(!nativeOrdinalIntervalContains(prior.interval,BigInt(index))){
              metrics.positionalGuardInvalidatedBlocks++;return;
            }
            metrics.positionalGuardReusedRows+=prior.inputLength;
          }
          return prior;
        },
        write(node,index,record){
          const bytes=64+(guard?scope.valueBytes(record.interval,scope.budget)+16:0);
          if(!scope.summary.put(key(node,index,true),record,bytes,{root:record.root,upperBytes:record.bytes}))
            metrics.projectionRetentionMisses++;
        }
      },work);
      for(const [from,to] of [["evaluatedBlocks","projectionEvaluatedBlocks"],["reusedBlocks","projectionReusedBlocks"],
        ["evaluatedElements","projectionEvaluatedElements"],["reusedElements","projectionReusedElements"],
        ["compositions","projectionCompositions"]])metrics[to]+=work[from]??0;
      const value=persistentNativeSequenceValue(type,result);
      return projectedValue(value,projection);
    };
    function firstMatch(fn,input,seed,captures,invoke){
      if(!incremental||!scope.budget||typeof seed!=="bigint"||
        !nativeFunctionTotal(program,fn.name))return;
      const law=nativeFoldAbsorption(fn),storage=nativeCollectionStorage(input);
      if(!law?.firstMatch||!isNativePersistentStorage(storage))return;
      if(captures.some(v=>!["bigint","boolean","string"].includes(typeof v)))return;
      const limit=Math.min(64*1024,Math.floor(scope.budget/8));
      if(scope.valueBytes(captures,limit)>limit)return;
      const identity=JSON.stringify([scope.implementation(fn.name),captures.map(encodeNativeValue)]),
        prefix="first-match:"+identity+":",work={};
      if(2*prefix.length+256>limit)return;
      metrics.firstMatchDemands++;
      // All nonnegative accumulators are absorbing; all negative seeds
      // have identical selection predicates. The absent result is the
      // actual caller's seed, not necessarily the conventional -1.
      if(seed>=0n){metrics.firstMatchSkippedElements+=storage.length;return seed;}
      const key=(node,index,create=false)=>{
        let id=nodeIds.get(node);
        if(id===undefined&&create){id=++nextNode;nodeIds.set(node,id);}
        return id===undefined?undefined:prefix+id+(law.indexSensitive?":"+index:"");
      };
      const summary=reduceNativeSequenceBlocks(storage,{
        empty:()=>({length:0,first:-1}),
        block(items,index){
          for(let i=0;i<items.length;i++){
            metrics.firstMatchStepEvaluations++;
            if(invoke(-1n,items[i],BigInt(index+i),...captures)>=0n){
              metrics.firstMatchSkippedElements+=items.length-i-1;
              return {length:items.length,first:i};
            }
          }
          return {length:items.length,first:-1};
        },
        shortCircuit:(left,length)=>left.first>=0?{length,first:left.first}:undefined,
        combine:(left,right)=>({length:left.length+right.length,first:right.first<0?-1:left.length+right.first}),
        read(node,index){
          const k=key(node,index);
          return k===undefined?undefined:scope.summary.get(k);
        },
        write(node,index,summary){
          if(!scope.summary.put(key(node,index,true),summary,64))metrics.firstMatchRetentionMisses++;
        }
      },work);
      metrics.firstMatchReusedElements+=work.reusedElements??0;
      metrics.firstMatchSkippedElements+=work.skippedElements??0;
      metrics.firstMatchCompositions+=work.compositions??0;
      return summary.first<0?seed:BigInt(summary.first);
    }
    // Repeated equality observations share the same indexed projection,
    // regardless of requested key, seed or reduction. The directory
    // uses only numeric immutable leaf identities, never retained old
    // source roots. It lives in the ordinary bounded summary table.
    function keyedIdentity(fn,input){
      if(!incremental||!keyedFolds||!scope.budget||!nativeFunctionTotal(program,fn.name))return;
      const plan=nativeEqualityFoldPlan(fn);if(!plan)return;
      const storage=nativeCollectionStorage(input);
      if(!isNativePersistentStorage(storage)&&!(Array.isArray(storage)&&Object.isFrozen(storage)))return;
      const allowance=Math.floor(scope.budget/2);
      if(allowance<1024)return;
      const idOf=v=>{
        let id=nodeIds.get(v);
        if(id===undefined){id=++nextNode;nodeIds.set(v,id);}
        return id;
      };
      const source=sourceByValue.get(input)??observedDerived.get(input),
        root=idOf(storage),identity=source?["source",source.id]:["value",root],
        key="keyed-fold:"+JSON.stringify([identity,plan.identity]);
      if(2*key.length+512>allowance||keyedProbation.get(key)?.rejected)return;
      return {plan,storage,allowance,idOf,root,key};
    }
    function keyedQuery(fn,plan,captures,memo=scope.memo){
      const env=new Map(fn.parameters.slice(3).map((p,i)=>[p.name,captures[i]]));
      return plan.keyOf(evaluateNative(plan.query,env,functions,memo));
    }
    function keyedFold(fn,input,seed,captures,probe){
      const state=keyedIdentity(fn,input);if(!state)return;
      const {plan,storage,allowance,key}=state;
      if(!storage.length||plan.kind==="first"&&seed>=0n||
        plan.kind==="any"&&seed===true||plan.kind==="all"&&seed===false)return;
      const query=keyedQuery(fn,plan,captures);
      if(2*query.length+128>allowance)return;
      metrics.keyedFoldProbes++;
      let retained=scope.summary.get(key);
      if(!retained){
        // A single early search need not read the entire source. A
        // bounded probation promotes only repeated distinct probes.
        // Failed admissions keep the ordinary exact execution path.
        let entry=keyedProbation.get(key);
        if(!entry){
          if(keyedProbation.size>=128)return;
          keyedProbation.set(key,entry={keys:new Set(),bytes:0,work:0});
        }
        if(entry.rejected)return;
        if(!entry.keys.has(query)&&entry.keys.size<4){
          entry.bytes+=2*query.length+64;
          if(entry.bytes>Math.min(8192,allowance/16)){entry.rejected=true;entry.keys.clear();return;}
          entry.keys.add(query);
        }
        if(entry.keys.size<4||entry.work<storage.length){probe.entry=entry;probe.length=storage.length;return;}
      }
      retained=ensureKeyedIndex(state,retained);
      if(!retained)return;
      metrics.keyedFoldDemands++;
      return finishKeyed(plan,seed,observeKeyed(state,retained,query));
    }
    function ensureKeyedIndex(state,retained){
      const {plan,storage,allowance,idOf,root,key}=state;
      if(!retained||retained.root!==root){
        const lease=scope.reserveWorkspace("native-keyed-fold-index",allowance);
        if(lease.status!=="reserved"){
          metrics.keyedFoldRetentionMisses++;keyedProbation.set(key,{rejected:true});return;
        }
        let index=retained?.index??createNativeChunkMembership({raw:true,keyValid:k=>typeof k==="string"});
        try{
          // Remove the old accounting before mutating its disposable
          // directory. An aborted transaction has a different root ID
          // and can never mistake a speculative index for its own.
          if(retained)scope.summary.delete(key);
          const refs=nativeSequenceLeafReferences(storage).map(ref=>({...ref,hash:idOf(ref.hash)})),
            work=index.replace(refs,function* (ref){for(const row of ref.read())yield plan.project(row);},
              {maxBytes:allowance-2*key.length-256,trackChanges:keyedOuter&&!!retained});
          if(work.admitted===false){
            metrics.keyedFoldRetentionMisses++;
            keyedProbation.set(key,{rejected:true});return;
          }
          metrics[retained?"keyedFoldIndexUpdates":"keyedFoldIndexBuilds"]++;
          metrics.keyedFoldLoadedCells+=work.loadedCells;metrics.keyedFoldLoadedBlocks+=work.loadedBlocks;
          metrics.keyedFoldAffectedKeys+=work.affectedKeys;
          const changes=work.changes,
            change=retained&&changes?{from:retained.root,to:root,lengthChanged:retained.length!==storage.length,...changes}:undefined,
            history=change?[...(retained.history??[]),change]:[];
          // Keep sparse, exact impact history in the same disposable
          // directory. A lost interval is not evidence of equality.
          const historyLimit=Math.min(64*1024,Math.floor(allowance/8));
          if(change)change.bytes=scope.valueBytes(change,historyLimit)+32;
          let historyBytes=history.reduce((n,c)=>n+c.bytes,0);
          if(!Number.isFinite(historyBytes)){history.length=0;historyBytes=0;}
          while(history.length&&(history.length>64||historyBytes>historyLimit)){
            historyBytes-=history.shift().bytes;
          }
          retained={root,index,length:storage.length,history,historyBytes};
        }finally{lease.release();}
        if(retained.index.retainedBytes()+retained.historyBytes+128>allowance){retained.history=[];retained.historyBytes=0;}
        if(!scope.summary.put(key,retained,retained.index.retainedBytes()+128+retained.historyBytes)){
          metrics.keyedFoldRetentionMisses++;
          keyedProbation.set(key,{rejected:true});return;
        }
        keyedProbation.delete(key);
      }else metrics.keyedFoldIndexHits++;
      return retained;
    }
    function observeKeyed(state,retained,query){
      const {plan,storage}=state,observation=retained.index.observe(query),
        count=plan.complement?storage.length-observation.count:observation.count;
      if(plan.kind==="first")return BigInt(observation.first);
      if(plan.kind==="count")return BigInt(count);
      if(plan.kind==="any")return count>0?1n:0n;
      return count===storage.length?1n:0n;
    }
    function finishKeyed(plan,seed,value){
      if(plan.kind==="first")return seed>=0n||value<0n?seed:value;
      if(plan.kind==="count")return seed+value;
      if(plan.kind==="any")return seed||value!==0n;
      return seed&&value!==0n;
    }
    // A keyed observation is a scalar read from a captured collection
    // under a proved equality-fold law. Its coordinates are canonical
    // keys rather than physical ordinals. Both use the same incidence,
    // block repair, ownership and downstream projection mechanism.
    function prepareKeyedOuter(fn,input,captures,first,body){
      if(!keyedOuter||!keyedFolds||!incremental||!observedBlocks||singleSnapshot||
        !scope.budget||nativeCollectionLength(input)<32||!nativeFunctionTotal(program,fn.name))return;
      const length=nativeCollectionLength(input),binding=new Map(fn.parameters.slice(first).map((p,i)=>[p.name,captures[i]])),
        candidates=[],seen=new Set(),pending=[body];
      while(pending.length){
        const e=pending.pop();if(seen.has(e))continue;seen.add(e);
        if(isNativeInvocation(e)){
          if(e.op!=="fold"&&e.op!=="seq_fold")return;
          const step=functions.get(e.callee),source=e.args[0];
          if(source.op!=="var"||!binding.has(source.name))return;
          const state=keyedIdentity(step,binding.get(source.name));
          if(!state||!state.storage.length)return;
          // The query itself must not hide another collection read.
          if(mapNativeExpressionGraph([state.plan.query],(n,args)=>
            isNativeInvocation(n)||!nativeScalarProductType(n.type)||["ints_get","seq_get","ints_len","seq_len"].includes(n.op)||!!args?.some(Boolean))[0])return;
          candidates.push({step,state,value:binding.get(source.name)});
        }
        pending.push(...(e.args??[]));
      }
      if(!candidates.length)return;
      // For first-match and absorbing observations the batch length
      // alone does not prove that a directory is useful. Sample at most
      // eight admitted rows through the existing adaptive probation.
      // Counting a total equality predicate has no such early exit.
      const countKeys=new Set(candidates.filter(c=>c.state.plan.kind==="count").map(c=>c.state.key)),
        missing=()=>candidates.some(c=>!countKeys.has(c.state.key)&&!scope.summary.get(c.state.key));
      if(missing()){
        const env=new Map(binding);
        if(first===3)env.set(fn.parameters[0].name,0n);
        for(let i=0;i<Math.min(8,length)&&missing();i++){
          env.set(fn.parameters[first-2].name,nativeCollectionAt(input,i));
          env.set(fn.parameters[first-1].name,BigInt(i));
          evaluateNativeGraph([body],env,functions,scope.memo);
        }
        if(missing())return;
      }
      const sources=new Map(),steps=new Map(),leases=[],indexes=new Map();
      function close(){for(const lease of leases)lease.release();leases.length=0;}
      let admitted=false;
      try{
        for(const {step,state,value} of candidates){
          let retained=indexes.get(state.key);
          if(!retained){
            const prior=scope.summary.get(state.key);
            // Batch counting has an exact linear lower bound; for
            // cheap first matches preserve the established probation
            // until the batch is sufficiently large.
            if(!prior&&length<128&&state.plan.kind!=="count")return;
            retained=ensureKeyedIndex(state,prior);if(!retained)return;
            const lease=scope.reserveWorkspace("native-keyed-observation",retained.index.retainedBytes()+retained.historyBytes);
            if(lease.status!=="reserved")return;
            leases.push(lease);indexes.set(state.key,retained);
          }
          const {kind,complement}=state.plan,id=JSON.stringify([state.key,kind,complement]);
          let source=sources.get(id);
          if(!source){
            const readPoint=(_value,query)=>{
              metrics.keyedOuterChecks++;return observeKeyed(state,retained,query);
            };
            source={id,token:retained.root,value:state.storage,keyed:true,readPoint,
              impact(token){
                if(token===retained.root)return [];
                const keys=new Set();let cursor=retained.root;
                for(let i=retained.history.length-1;i>=0;i--){
                  const change=retained.history[i];
                  if(change.to!==cursor)return null;
                  if(kind==="first"?change.shifted:
                    change.lengthChanged&&(kind==="all"&&!complement||kind!=="all"&&complement))return null;
                  for(const key of kind==="first"?change.first:change.count)keys.add(key);
                  cursor=change.from;
                  if(cursor===token)return [...keys];
                }
                return null;
              },state,retained};
            sources.set(id,source);
          }
          let byValue=steps.get(step);
          if(!byValue){byValue=new Map();steps.set(step,byValue);}
          byValue.set(value,{source,state});
        }
        admitted=true;
        return {sources,close,has:(step,value)=>steps.get(step)?.has(value)??false,
          argumentDemands(node){
            const step=functions.get(node.callee),values=steps.get(step);
            if(!values||node.args[0]?.op!=="var")return;
            const admitted=values.get(binding.get(node.args[0].name));
            if(!admitted)return;
            const paths=nativeRecordVariablePaths(admitted.state.plan.query);
            return [[[]],[[]],...step.parameters.slice(3).map(p=>paths.get(p.name)??[[]])];
          },
          lookup(step,[input,seed,...cs],observe){
            const admitted=steps.get(step)?.get(input);
            if(!admitted)throw Error("Missing admitted GS key observation");
            const {source,state}=admitted,{plan}=state;
            if(plan.kind==="first"&&seed>=0n||plan.kind==="any"&&seed===true||plan.kind==="all"&&seed===false)return seed;
            const query=keyedQuery(step,plan,cs,new Map()),value=observeKeyed(state,source.retained,query);
            metrics.keyedOuterLookups++;metrics.keyedFoldDemands++;observe(source,query,value);
            return finishKeyed(plan,seed,value);
          }};
      }finally{if(!admitted)close();}
    }
    function ordinaryFold(fn,values,invoke){
      const [input,seed,...captures]=values,source=sourceByValue.get(input),
        match=firstMatch(fn,input,seed,captures,invoke);
      if(match!==undefined){if(source)metrics.foldDemands++;else metrics.derivedFoldDemands++;return match;}
      const observed=observedFold(input,fn,seed,captures);
      if(observed!==undefined){if(source)metrics.foldDemands++;else metrics.derivedFoldDemands++;return observed;}
      // Noninteger elements have no implicit numerical laws. The same
      // exact block transitions apply to arbitrary admitted GS values.
      if(nativeGenericSequenceType(input)){
        if(source)metrics.foldDemands++;
        const result=incremental&&scope.budget?exactTransition(source??{value:input},fn,seed,captures,invoke):undefined;
        if(result===undefined){if(source)metrics.fallbackFolds++;}
        else if(!source)metrics.derivedFoldDemands++;
        return result;
      }
      // Derived persistent roots (concatenation, replacement, or a
      // returned collection) have the same immutable block identities.
      // They need neither a named source ID nor an invented delta.
      if(!source){
        if(!incremental||!scope.budget||!isNativePersistentSequence(input)||countedFoldRecurrence(fn))return;
        const derived={value:input};
        let result;
        if(captures.every(v=>typeof v==="bigint")){
          const identity=JSON.stringify([scope.implementation(fn.name),captures.map(encodeNativeValue)]);
          result=ordered(derived,fn,seed,captures,identity,()=>undefined);
        }
        if(result===undefined)result=exactTransition(derived,fn,seed,captures,invoke);
        if(result!==undefined)metrics.derivedFoldDemands++;
        return result;
      }
      const {id,token,value:sequence}=source;
      metrics.foldDemands++;
      const fallback=()=>{metrics.fallbackFolds++;return undefined;};
      if(!incremental||!scope.budget)return fallback();
      const counted=countedFoldRecurrence(fn),
        transition=()=>counted?fallback():exactTransition(source,fn,seed,captures,invoke)??fallback();
      if(captures.some(v=>typeof v!=="bigint"))return transition();
      if(counted?.schema==="gs-code/affine-state-recurrence-v1"){
        metrics.lengthOnlyFoldDemands++;
        const env=new Map(),work={};
        const result=evaluateNativeCountedRecurrence(BigInt(sequence.length),seed,captures,counted,(a,i,...cs)=>{
          metrics.lengthOnlyStepEvaluations++;
          const args=[a,0n,i,...cs];
          fn.parameters.forEach((p,j)=>env.set(p.name,args[j]));
          try{return evaluateNativeFunctionBody(fn,env,functions,new Map());}
          finally{env.clear();}
        },work);
        metrics.lengthOnlyMatrixProducts+=(work.matrixSquares??0)+(work.matrixVectorProducts??0);
        return result;
      }
      const shared=specializeNativeMoments(fn,captures,seed,evaluateNative);
      if(shared)return momentSum(source,shared);
      const identity=JSON.stringify([scope.implementation(fn.name),captures.map(encodeNativeValue)]);
      const plan=additivePlan(fn,captures);
      if(!plan?.accept(seed))return ordered(source,fn,seed,captures,identity,transition);
      if(plan.kind==="separable-index")metrics.separableIndexDemands++;
      const key="additive:"+id+":"+(plan.kind??"vector")+":"+identity,
        getRelative=()=>plan.indexSensitive&&typeof seed==="bigint"&&isNativePersistentSequence(sequence)?relativePlan(fn,captures,metrics):undefined;
      const record=scope.summary.get(key);
      if(record?.token===token){
        metrics.summaryHits++;
        return plan.result(record.total,seed,sequence.length);
      }
      const path=record?changesSince(source,record.token):undefined;
      if(path){
        if(plan.indexSensitive&&path.some(delta=>delta.shifted)){
          const relative=getRelative();
          if(relative){
            const total=ordered(source,fn,0n,captures,identity,fallback,relative);
            metrics.updatedSummaries++;retain(key,{total,token});
            return plan.result(total,seed,sequence.length);
          }
          metrics.invalidatedIndexSummaries++;
        }else{
          // Do this only when a current consumer demands the computation.
          // Inactive code/branches need no updates or previous-root history.
          let total=record.total;
          if(!plan.zeroOffset)changedCells(path,(before,at,after,next)=>{
            if(before===after&&(!plan.indexSensitive||at===next))return;
            if(before!==undefined)total=plan.sub(total,contribution(plan,before,at,true));
            if(after!==undefined)total=plan.add(total,contribution(plan,after,next,true));
          });
          metrics.updatedSummaries++;
          retain(key,{total,token});
          return plan.result(total,seed,sequence.length);
        }
      }
      let total=plan.zero(),i=0;
      const relative=getRelative();
      if(relative)total=ordered(source,fn,0n,captures,identity,fallback,relative);
      else if(!plan.zeroOffset)for(const value of nativeSequenceValues(sequence))total=plan.add(total,contribution(plan,value,i++,false));
      metrics.summaryBuilds++;
      retain(key,{total,token});
      return plan.result(total,seed,sequence.length);
    }
    const foldWork=()=>metrics.firstMatchStepEvaluations+metrics.orderedStepEvaluations+
      metrics.transitionEvaluatedElements+metrics.observedStepEvaluations+
      metrics.initialOffsetEvaluations+metrics.deltaOffsetEvaluations+metrics.momentElementEvaluations;
    scope.memo.fold=(fn,values,invoke)=>{
      const [input,seed,...captures]=values,source=sourceByValue.get(input),probe={},
        keyed=keyedFold(fn,input,seed,captures,probe);
      if(keyed!==undefined){if(source)metrics.foldDemands++;else metrics.derivedFoldDemands++;return keyed;}
      if(!probe.entry)return ordinaryFold(fn,values,invoke);
      const before=foldWork(),result=ordinaryFold(fn,values,invoke);
      // The probation is a cost estimate only. Ordinary fallbacks are
      // conservatively charged one traversal; no estimate is evidence.
      probe.entry.work+=result===undefined?probe.length:Math.max(0,foldWork()-before);
      return result;
    };
    // The compiler already describes total producer graphs. Execute only
    // the demanded scalar observations on resident storage, with one
    // exact transfer per output and a shared traversal of missing rows.
    function executeResidentStreams(rows,results){
      const groups=new Map(),pending=[],plans=nativeCollectionPlans(program);
      const scalar=t=>["int","bool","text"].includes(t);
      const sourcePath=e=>{
        while(e.op==="field")e=e.args[0];
        return e.op==="var";
      };
      const callable=(fn,captures,fold)=>{
        const env=new Map();
        return (...args)=>{
          const values=[...args,...captures];
          fn.parameters.forEach((p,i)=>env.set(p.name,values[i]));
          try{return evaluateNativeFunctionBody(fn,env,functions,new Map());}
          finally{env.clear();}
        };
      };
      // Specialize affine reads of admitted capture roots to scalar
      // column slots. The existing aligned storage reducer supplies
      // exact node/offset/stride witnesses for those slots. No capture
      // array is serialized into the identity of a retained transfer.
      const alignedAbsent=Object.freeze([0n]),alignmentSpecializations=new WeakMap(),alignmentResult=Symbol();
      function alignedStage(fn,captures){
        let node=alignmentSpecializations.get(fn);
        if(!node){node=new Map();alignmentSpecializations.set(fn,node);}
        for(const capture of captures){
          if(!node.has(capture))node.set(capture,new Map());
          node=node.get(capture);
        }
        if(!node.has(alignmentResult))node.set(alignmentResult,constructAlignedStage(fn,captures));
        return node.get(alignmentResult);
      }
      function constructAlignedStage(fn,captures){
        if(!alignedStreams)return;
        const captured=new Map(fn.parameters.slice(2).map((p,i)=>[p.name,{p,value:captures[i]}])),
          arrays=new Map([...captured].filter(([,c])=>nativeSequenceElementType(c.p.type)!==undefined)),
          bindings=new Map([...captured].filter(([name])=>!arrays.has(name)).map(([name,c])=>[name,c.value])),
          clock=fn.parameters[1].name,reads=[],lengths=[],fixed=[],
          allowance=Math.min(64*1024,Math.floor(scope.budget/8));
        if(!arrays.size||scope.valueBytes([...bindings.values()],allowance)>allowance)return;
        if([...arrays.values()].some(c=>{
          const storage=nativeCollectionStorage(c.value);
          return !isNativePersistentStorage(storage)&&!(Array.isArray(storage)&&Object.isFrozen(storage));
        }))return;
        const literals=new Map([...bindings].filter(([,v])=>typeof v==="bigint").map(([name,v])=>
          [name,{op:"literal",type:"int",value:String(v)}]));
        const expanded=nativeRegionScalarExpression(fn.body,program,functions,true)??fn.body;
        let valid=true;
        const body=mapNativeExpressionGraph([expanded],(e,args)=>{
          if(e.op==="var"&&literals.has(e.name))return literals.get(e.name);
          if((e.op==="ints_len"||e.op==="seq_len")&&e.args[0].op==="var"&&arrays.has(e.args[0].name)){
            const length=nativeCollectionLength(arrays.get(e.args[0].name).value);
            lengths.push(length);
            return {op:"literal",type:"int",value:String(length)};
          }
          if((e.op==="ints_get"||e.op==="seq_get")&&e.args[0].op==="var"&&arrays.has(e.args[0].name)){
            const capture=arrays.get(e.args[0].name),index=args[1],fallback=args[2];
            if(mapNativeExpressionGraph([index],(n,cs)=>
              n.op==="var"&&n.name!==clock||!!cs?.some(Boolean))[0]){
              valid=false;return e;
            }
            const terms=recurrencePolynomialTerms(index,[{name:clock}]);
            if(!terms){valid=false;return e;}
            let slope=0n,offset=0n;
            for(const t of terms){
              if(!t.powers.length)offset=t.coefficient;
              else if(t.powers.length===2&&t.powers[0]===0&&t.powers[1]===1)slope=t.coefficient;
              else valid=false;
            }
            // A fallback is an eagerly admitted, total scalar value
            // independent of the row. Other fallback laws stay exact
            // on the ordinary interpreter path.
            if(mapNativeExpressionGraph([fallback],(n,cs)=>
              n.op==="var"&&!bindings.has(n.name)||!!cs?.some(Boolean))[0]){
              valid=false;return e;
            }
            if(!valid)return e;
            const value=evaluateNative(fallback,bindings,functions,new Map());
            if(scope.valueBytes(value,allowance)>allowance){valid=false;return e;}
            if(slope===0n){
              const present=offset>=0n&&offset<BigInt(nativeCollectionLength(capture.value)),
                actual=present?nativeCollectionAt(capture.value,Number(offset)):value,
                name="$aligned_fixed_"+fixed.length;
              if(present){
                metrics.residentAlignedFixedReads++;metrics.residentAlignedSourceReads++;
                metrics.residentAlignedSecondaryReads++;
              }
              if(scope.valueBytes(actual,allowance)>allowance){valid=false;return e;}
              // A fixed coordinate is a scalar observation, not a
              // dependency on the entire block containing that cell.
              fixed.push([e.type,encodeNativeValue(actual)]);bindings.set(name,actual);
              return e.type==="int"?{op:"literal",type:"int",value:String(actual)}:{op:"var",type:e.type,name};
            }
            const name="$aligned_"+reads.length;
            reads.push({storage:nativeCollectionStorage(capture.value),slope,offset,fallback:value,name,type:e.type});
            return {op:"var",type:e.type,name};
          }
          return args===undefined?e:{...e,args};
        })[0];
        if(!valid||!reads.length&&!fixed.length||mapNativeExpressionGraph([body],(e,args)=>
          e.op==="var"&&(arrays.has(e.name)||e.name===clock)||!!args?.some(Boolean))[0])return;
        const env=new Map(bindings);
        return {reads,key:JSON.stringify([
          [...captured].map(([name,c])=>arrays.has(name)?["column",c.p.type]:["scalar",encodeNativeValue(c.value)]),
          reads.map(r=>[String(r.slope),String(r.offset),r.type,encodeNativeValue(r.fallback)]),lengths,fixed
        ]),step(value,read){
          env.set(fn.parameters[0].name,value);
          for(let i=0;i<reads.length;i++)env.set(reads[i].name,read(i,reads[i].fallback));
          try{return evaluateNative(body,env,functions,new Map());}
          finally{
            env.delete(fn.parameters[0].name);
            for(const r of reads)env.delete(r.name);
          }
        }};
      }
      const directOffset=fn=>{
        if(fn.body.op!=="add"||transitionUsesIndex(fn))return false;
        const acc=fn.parameters[0].name,
          variable=e=>e.op==="var"&&e.name===acc;
        const term=variable(fn.body.args[0])?fn.body.args[1]:
          variable(fn.body.args[1])?fn.body.args[0]:undefined;
        if(!term)return false;
        return !mapNativeExpressionGraph([term],(e,args)=>
          variable(e)||Boolean(args?.some(Boolean)))[0];
      };
      function law(sink,values){
        if(sink.kind==="length")return {kind:"length",finish:s=>BigInt(s.count)};
        const fn=functions.get(sink.step),seed=values[sink.seed],
          captures=sink.captures.map(i=>values[i]),
          step=callable(fn,captures,true),
          absorb=nativeFoldAbsorption(fn),
          identity=[scope.implementation(fn.name),captures.map(encodeNativeValue)];
        if(typeof seed==="boolean"&&["true","false"].includes(absorb?.kind)&&!transitionUsesIndex(fn)){
          const fixed=absorb.kind==="true";
          return {kind:"boolean",identity,fixed,step,constant:seed===fixed?seed:undefined,
            finish:s=>seed===fixed?seed:s.value};
        }
        if(typeof seed!=="bigint")return;
        if(absorb?.firstMatch&&!absorb.indexSensitive)
          return {kind:"first",identity,step,constant:seed>=0n?seed:undefined,
            finish:s=>s.first<0?seed:BigInt(s.first)};
        const additive=additivePlan(fn,captures);
        if(additive?.accept(seed)&&!additive.indexSensitive)
          return {kind:"add",identity,offset:v=>additive.offset(v,0),finish:s=>additive.result(s.value,seed,s.count)};
        if(fn.resultType==="int"&&fn.parameters[0].type==="int"&&directOffset(fn))
          return {kind:"add",identity,offset:v=>step(0n,v,0n),finish:s=>seed+s.value};
      }
      function prepare(row,index){
        const {fn,env}=row;
        if(results.has(index)||!nativeFunctionTotal(program,fn.name))return;
        const plan=plans.get(fn).get(fn.body),shape=nativeResidentStreamShape(plan);
        if(!shape)return;
        const sourceOperands=new Set(shape.demands.map(d=>d.source));
        if(plan.operands.some((e,i)=>sourceOperands.has(i)?!sourcePath(e):
          !scalar(e.type)&&!(alignedStreams&&nativeSequenceElementType(e.type)!==undefined&&sourcePath(e))))return;
        const values=[];
        for(let i=0;i<plan.operands.length;i++)if(sourceOperands.has(i)){
          values[i]=evaluateNative(plan.operands[i],env,functions,scope.memo);
          if(!isNativePersistentStorage(nativeCollectionStorage(values[i])))return;
        }
        for(let i=0;i<plan.operands.length;i++)if(!sourceOperands.has(i))
          values[i]=evaluateNative(plan.operands[i],env,functions,scope.memo);
        const specs=[];
        for(const d of shape.demands){
          const stages=[];
          let filteredBefore=false;
          for(const stage of d.stages){
            const fn=functions.get(stage.step),captures=stage.captures.map(i=>values[i]),
              hasArrays=fn.parameters.slice(2).some(p=>nativeSequenceElementType(p.type)!==undefined);
            if(hasArrays){
              // A capture coordinate belongs to the original source
              // ordinal only before the first cardinality change.
              if(filteredBefore)return;
              const aligned=alignedStage(fn,captures);if(!aligned)return;
              stages.push({kind:stage.kind,fn,captures,indexed:false,aligned,
                key:JSON.stringify([stage.kind,scope.implementation(fn.name),"aligned",aligned.key])});
            }else{
              stages.push({kind:stage.kind,fn,captures,indexed:transitionUsesIndex(fn,1),
                key:JSON.stringify([stage.kind,scope.implementation(fn.name),captures.map(encodeNativeValue)]),
                step:callable(fn,captures,false)});
            }
            if(stage.kind==="filter")filteredBefore=true;
          }
          if(d.sink.kind==="fold"&&d.sink.captures.some(i=>!scalar(plan.operands[i].type)))return;
          // The first filter consumes the original ordinal as long as
          // every preceding producer preserves length and is invariant
          // under index translation. Later indexed filters have their
          // own ordinal domain and keep the ordinary projection route.
          let filtered=false;
          for(const stage of stages){
            if(stage.indexed&&stage.kind==="filter"&&!filtered){
              stage.guard=ordinalGuard(stage.fn,stage.captures);
              if(stage.guard)stage.indexed=false;
            }
            if(stage.kind==="filter")filtered=true;
          }
          const indexed=stages.findIndex(s=>s.indexed);
          let spec=indexed<0?law(d.sink,values):undefined,ordinal;
          if(!spec&&d.sink.kind==="fold"){
            // A filter following an ordinal-dependent map can change
            // its membership under translation. Do not infer that
            // such a stream has an origin-independent moment basis.
            const start=indexed<0?stages.length:indexed,suffix=stages.slice(start);
            // Unfiltered polynomial observations already have a shared
            // raw-source moment basis. Preserve that cheaper route.
            // Here the relative ordinal belongs to a filtered stream.
            if(!stages.slice(0,start).some(s=>s.kind==="filter")||suffix.some(s=>s.kind!=="map"))return;
            ordinal=specializeNativeOrdinalStream(suffix,functions.get(d.sink.step),
              d.sink.captures.map(i=>values[i]),values[d.sink.seed],(e,env)=>evaluateNative(e,env));
            if(!ordinal)return;
            stages.length=start;
          }
          if(!spec&&!ordinal)return;
          const family=ordinal?[...ordinal.families].sort(([a],[b])=>a-b):undefined,
            parts=ordinal?(family.length?family.map(([power,degree])=>({kind:"moment",identity:[power],power,degree})):
              [{kind:"length"}]):[spec];
          const guarded=stages.some(s=>s.guard);
          const components=parts.map(part=>({...part,guarded,key:JSON.stringify([stages.map(s=>s.key),part.kind,part.identity??null,...(guarded?["ordinal-interval"]:[])])}));
          if(components.some(part=>2*part.key.length+512>Math.min(64*1024,Math.floor(scope.budget/8))))return;
          specs.push({source:values[d.source],stages,components,ordinal,
            eliminated:ordinal?d.stages.length-stages.length:0,
            finish:ordinal?summaries=>ordinal.result(new Map(family.map(([p],i)=>[p,summaries[i].moments])),summaries[0].count):
              summaries=>spec.finish(summaries[0])});
        }
        return {shape,values,specs,index};
      }
      for(let i=0;i<rows.length;i++){
        const request=prepare(rows[i],i);if(!request)continue;
        const refs=[];
        for(const {source,stages,components,ordinal,eliminated,finish} of request.specs){
          if(ordinal){metrics.residentOrdinalDemands++;metrics.residentOrdinalEliminatedStages+=eliminated;}
          if(components[0].guarded)metrics.positionalGuardDemands++;
          if(components[0].constant!==undefined){refs.push({constant:components[0].constant});continue;}
          let group=groups.get(source);
          if(!group){
            const root={children:new Map(),parent:null,consumers:[]};
            const storage=nativeCollectionStorage(source);
            group={root,storage,demands:new Map(),stages:0,columns:[{storage,slope:1n,offset:0n}],columnIndex:new Map()};
            group.columnIndex.set(storage,new Map([["1:0",0]]));
            groups.set(source,group);
          }
          let parent=group.root;
          const columns=[0];
          for(const stage of stages){
            const bindings=stage.aligned?.reads.map(read=>{
              let mappings=group.columnIndex.get(read.storage);
              if(!mappings){mappings=new Map();group.columnIndex.set(read.storage,mappings);}
              const key=read.slope+":"+read.offset;
              let index=mappings.get(key);
              if(index===undefined){index=group.columns.length;mappings.set(key,index);group.columns.push(read);}
              columns.push(index);return index;
            });
            const stageKey=bindings?JSON.stringify([stage.key,bindings]):stage.key;
            let child=parent.children.get(stageKey);
            if(!child){
              child={...stage,bindings,parent,children:new Map(),consumers:[],guardedDemands:[]};
              parent.children.set(stageKey,child);group.stages++;
            }
            parent=child;
          }
          if(stages.some(s=>s.aligned)){group.hasAligned=true;metrics.residentAlignedDemands++;}
          const demands=components.map(spec=>{
            const key=columns.length>1?JSON.stringify([spec.key,columns]):spec.key;
            let demand=group.demands.get(key);
            if(!demand){
              demand={...spec,parent,columns};
              group.demands.set(key,demand);parent.consumers.push(demand);
              if(demand.guarded){
                let filters=0;
                for(let stage=parent;stage;stage=stage.parent){
                  if(stage.kind==="filter")filters++;
                  if(stage.guard){
                    stage.guardedDemands.push(demand);
                    if(stage.guard.indexOnly)demand.ordinalGate=stage.guard;
                  }
                }
                demand.countOnly=demand.kind==="length"&&filters===1;
              }
            }else if(spec.kind==="moment")demand.degree=Math.max(demand.degree,spec.degree);
            return demand;
          });
          refs.push({group,demands,finish});
        }
        metrics.residentStreamDemands+=request.specs.length;
        pending.push({...request,refs});
      }
      const empty=d=>({...(
        d.kind==="first"?{count:0,first:-1}:d.kind==="boolean"?{value:!d.fixed}:
        d.kind==="add"?{count:0,value:0n}:d.kind==="moment"?{count:0,moments:Array(d.degree+1).fill(0n)}:{count:0}),
        ...(d.guarded?{interval:{}}:{})});
      const done=(d,s)=>d.kind==="first"?s.first>=0:d.kind==="boolean"?s.value===d.fixed:false;
      function combineValue(d,left,right){
        if(done(d,left))return left;
        if(d.kind==="first")return right.first<0?{count:left.count+right.count,first:-1}:
          {count:0,first:left.count+right.first};
        if(d.kind==="boolean")return right;
        if(d.kind==="add")return {count:left.count+right.count,value:left.value+right.value};
        if(d.kind==="moment"){
          const translated=translateNativeMoments(right.moments,BigInt(left.count));
          if(d.degree&&left.count)metrics.residentOrdinalTranslations++;
          return {count:left.count+right.count,moments:left.moments.map((v,i)=>v+translated[i])};
        }
        return {count:left.count+right.count};
      }
      function combine(d,left,right,cut){
        const result=combineValue(d,left,right);
        if(!d.guarded||done(d,left))return result;
        metrics.positionalGuardCompositions++;
        return {...result,interval:intersectNativeOrdinalIntervals(left.interval,right.interval,BigInt(cut))};
      }
      for(const group of groups.values()){
        metrics.residentStreamGroups++;metrics.residentStreamProducerStages+=group.stages;
        const work={},key=(d,views,count)=>{
          const witness=views.map(view=>{
            if(view.node===alignedAbsent)return "absent";
            let id=nodeIds.get(view.node);
            if(id===undefined){id=++nextNode;nodeIds.set(view.node,id);}
            return id+":"+view.offset+":"+view.stride;
          });
          return "resident-stream:"+d.key+":"+witness.join(";")+":"+count;
        };
        // Each affine coordinate is monotone. Partition only at exact
        // in-range boundaries, then let the canonical aligned reducer
        // discover the shared physical block intersections.
        const length=group.storage.length,cuts=new Set([0,length]);
        function boundary(predicate){
          let lo=0,hi=length;
          while(lo<hi){
            const mid=lo+Math.floor((hi-lo)/2);
            if(predicate(mid))hi=mid;else lo=mid+1;
          }
          return lo;
        }
        for(const column of group.columns.slice(1)){
          const {slope,offset,storage}=column,at=i=>slope*BigInt(i)+offset,n=BigInt(storage.length);
          if(slope>0n){cuts.add(boundary(i=>at(i)>=0n));cuts.add(boundary(i=>at(i)>=n));}
          else if(slope<0n){cuts.add(boundary(i=>at(i)<n));cuts.add(boundary(i=>at(i)<0n));}
        }
        const bounds=[...cuts].sort((a,b)=>a-b);
        if(group.hasAligned)metrics.residentAlignedGroups++;
        let activeColumns;
        const gateFacts=new Map();
        function gateEvidence(guard,index){
          const prior=gateFacts.get(guard);
          if(prior&&nativeOrdinalIntervalContains(prior,index))return prior;
          const fact=guard(undefined,index);gateFacts.set(guard,fact);return fact;
        }
        const algebra={
          empty,combine,
          derive(d,count,origin){
            if(!d.ordinalGate)return;
            // Index-only conditions partition the requested ordinal
            // interval into exact constant-truth regions. Jump directly
            // to each next boundary, not to the next cell. For counts,
            // neither the retained storage layout nor its values matter.
            const start=BigInt(origin),end=start+BigInt(count);
            let at=start,accepted=0,interval={},work=0;
            while(at<end){
              if(++work>64)return;
              const evidence=gateEvidence(d.ordinalGate,at);
              if(evidence.value&&!d.countOnly)return;
              const last=evidence.upper===undefined||evidence.upper>=end?end-1n:evidence.upper;
              interval=intersectNativeOrdinalIntervals(interval,evidence,at-start);
              interval=intersectNativeOrdinalIntervals(interval,evidence,last-start);
              if(evidence.value)accepted+=Number(last-at+1n);
              at=last+1n;
            }
            metrics.positionalGuardDerivedRows+=count;
            return {...empty(d),...(d.countOnly?{count:accepted}:{}),interval};
          },
          shortCircuit:(d,s)=>done(d,s)?s:undefined,
          read(d,views,count,origin){
            const prior=scope.summary.get(key(d,views,count));
            if(prior===undefined||d.kind==="moment"&&prior.moments.length<d.degree+1)return;
            if(d.guarded){
              if(!nativeOrdinalIntervalContains(prior.interval,BigInt(origin))){
                metrics.positionalGuardInvalidatedBlocks++;return;
              }
              metrics.positionalGuardReusedRows+=count;
            }
            if(d.kind!=="moment")return prior;
            // Higher degrees contain every lower coordinate. Reuse
            // them without mutating the retained summary or allowing
            // differently sized children to enter a composition.
            return prior.moments.length===d.degree+1?prior:{...prior,moments:prior.moments.slice(0,d.degree+1)};
          },
          write(d,views,count,value){
            if(!scope.summary.put(key(d,views,count),value,scope.valueBytes(value,scope.budget)))
              metrics.residentStreamRetentionMisses++;
          },
          block(missing,columns,count,origin){
            const states=new Map(missing.map(d=>[d,empty(d)])),live=new Map();
            let rowIndex=0;
            const rowValues=new Map();
            function readColumn(index,fallback){
              if(!activeColumns[index])return fallback;
              if(rowValues.has(index))return rowValues.get(index);
              const c=columns.get(index),value=c.values[c.offset+rowIndex*c.stride];
              rowValues.set(index,value);
              if(group.hasAligned){
                metrics.residentAlignedSourceReads++;
                if(index!==0)metrics.residentAlignedSecondaryReads++;
              }
              return value;
            }
            function adjust(node,delta){
              for(;node;node=node.parent)live.set(node,(live.get(node)??0)+delta);
            }
            for(const d of missing)adjust(d.parent,1);
            function dispatch(node,value){
              for(const d of node.consumers){
                const state=states.get(d);
                if(!state||done(d,state))continue;
                if(d.kind==="first"){
                  metrics.residentStreamSinkEvaluations++;
                  if(d.step(-1n,value,0n)>=0n)state.first=state.count;
                  else state.count++;
                }else if(d.kind==="boolean"){
                  metrics.residentStreamSinkEvaluations++;
                  state.value=d.step(!d.fixed,value,0n);
                }else{
                  const index=state.count++;
                  if(d.kind==="moment"){
                    addMomentPoint(state.moments,value,d.power,index,1n);
                    metrics.residentOrdinalMomentUpdates++;
                  }else if(d.kind==="add"){
                    metrics.residentStreamSinkEvaluations++;
                    state.value+=d.offset(value);
                  }
                }
                if(done(d,state))adjust(node,-1);
              }
              for(const child of node.children.values()){
                if(!(live.get(child)>0))continue;
                metrics.residentStreamStageEvaluations++;
                let next;
                if(child.guard){
                  const at=BigInt(origin+rowIndex),evidence=child.guard.indexOnly?
                    gateEvidence(child.guard,at):child.guard(value,at);
                  for(const demand of child.guardedDemands){
                    const state=states.get(demand);
                    if(state&&!done(demand,state))
                      state.interval=intersectNativeOrdinalIntervals(state.interval,evidence,BigInt(rowIndex));
                  }
                  next=evidence.value;
                }else if(child.aligned)next=child.aligned.step(value,(i,fallback)=>readColumn(child.bindings[i],fallback));
                else next=child.step(value,0n);
                if(child.kind==="map")dispatch(child,next);
                else if(next)dispatch(child,value);
              }
            }
            const column=columns.get(0);
            for(let i=0;i<count;i++){
              if(!(live.get(group.root)>0)){
                metrics.residentStreamSkippedRows+=count-i;break;
              }
              metrics.residentStreamInputReads++;
              rowIndex=i;
              if(group.hasAligned){
                rowValues.clear();dispatch(group.root,readColumn(0));
              }else dispatch(group.root,column.values[column.offset+i*column.stride]);
            }
            return states;
          }
        };
        const demands=[...group.demands.values()];
        group.results=new Map(demands.map(d=>[d,empty(d)]));
        for(let i=0;i+1<bounds.length;i++){
          const start=bounds[i],end=bounds[i+1],count=end-start,
            pending=demands.filter(d=>!done(d,group.results.get(d)));
          if(!pending.length)break;
          if(group.hasAligned)metrics.residentAlignedPartitions++;
          const sources=[],origins=[],strides=[];
          activeColumns=group.columns.map(({storage,slope,offset})=>{
            const at=slope*BigInt(start)+offset,valid=at>=0n&&at<BigInt(storage.length);
            sources.push(valid?storage:alignedAbsent);origins.push(valid?Number(at):0);
            strides.push(valid&&count>1?Number(slope):0);return valid;
          });
          const part=reduceNativeAlignedSequenceBlocks(sources,start,end,pending,algebra,work,origins,strides);
          for(const d of pending)group.results.set(d,start?combine(d,group.results.get(d),part.get(d),start):part.get(d));
        }
        for(const [from,to] of [["evaluatedBlocks","residentStreamEvaluatedBlocks"],["evaluatedElements","residentStreamEvaluatedRows"],
          ["reusedBlocks","residentStreamReusedBlocks"],["reusedElements","residentStreamReusedRows"],
          ["skippedElements","residentStreamSkippedRows"],["compositions","residentStreamCompositions"]])
          metrics[to]+=work[from]??0;
      }
      for(const request of pending){
        const values=request.shape.outputs.map(output=>{
          if(output.operand!==undefined)return request.values[output.operand];
          const ref=request.refs[output.demand];
          return ref.constant!==undefined?ref.constant:ref.finish(ref.demands.map(d=>ref.group.results.get(d)));
        });
        results.set(request.index,request.shape.product?
          request.shape.record?Object.freeze(Object.fromEntries(Array.from({length:values.length/2},(_,i)=>[values[2*i],values[2*i+1]]))):
            Object.freeze(values):values[0]);
      }
    }
    function advance(patch){
      if(named&&!record(patch))fail("expected named source delta transaction");
      const changes=named?Object.entries(patch):[[LEGACY_SOURCE,patch]],updates=[];
      // Validate every patch against its own current root before
      // publishing any of this transaction's replacements.
      for(const [name,edit] of changes){
        const state=sources.get(name);
        if(!state)fail("unknown sequence source "+name);
        if(record(edit)&&has(edit,"valueDelta")){
          if(Object.keys(edit).length!==1)fail("invalid recursive sequence delta envelope");
          const storage={};let edits;
          const next=applyNativeValueDelta(state.value,edit.valueDelta,state.type,{typed:true,metrics:storage,onRootEdits:value=>{edits=value;}});
          const delta=edits?describeTypedEdits(nativeCollectionLength(state.value),edits,nativeCollectionLength(next)):undefined;
          updates.push({name,state,delta,next,storage});
        }else updates.push({name,state,delta:describeDelta(state.value,edit)});
      }
      epochToken=++serial;sequenceRevision++;
      for(const {name,state,delta,next:recursive,storage} of updates){
        const {id,value,token}=state;
        if(delta&&!delta.edits.length)continue;
        metrics.changedSources++;
        metrics.unchangedElementsShifted+=delta?.shifted??0;
        metrics.removedElements+=delta?.removed??nativeCollectionLength(value);
        metrics.insertedElements+=delta?.inserted??nativeCollectionLength(recursive);
        // A whole replacement has no exact incremental lineage. Never
        // manufacture an edit proof; block and read-observation reuse
        // remain available independently of numerical delta summaries.
        if(delta)previous.set(id,{value,token,delta});
        if(storage){
          metrics.recursiveValueDeltas++;
          metrics.patchedSequenceCells+=storage.patchedSequenceCells??0;
          metrics.copiedUnchangedElements+=storage.flatCopiedCells??0;
          metrics.allocatedLeafCells+=storage.allocatedLeafCells??0;
        }
        const next=storage?recursive:applyResidentDelta(value,delta,metrics);
        sources.set(name,{id,type:state.type,value:next,token:epochToken});
        if(delta&&state.type==="ints")rememberTransition(id,value,delta,token,epochToken,metrics);
      }
    }
    try{
      // A continuation with new edits requests those new revisions,
      // not a redundant calculation of the previous input under new code.
      const firstEpoch=initialize||!deltas.length?0:1;
      for(let epoch=firstEpoch;epoch<=deltas.length;epoch++){
        releaseValidation();
        metrics=counters();observedImpacts=new Map();observedDerived=new Map();derivedStates=new Map();keyedProbation=new Map();
        const start=process.hrtime.bigint(),prior=scope.work();
        if(epoch)advance(deltas[epoch-1]);
        sourceByValue=new Map([...sources.values()].map(state=>[state.value,state]));
        scope.beginSources(new Map([...sources.values()].map(state=>[state.id,state])),epochToken);
        for(const {items,env} of prepared)
          for(const {name,tree,base} of items)env.set(name,bindSequenceValue(base,tree,sources));
        const projected=new Map();
        // Multi-source scalar demands can share exact algebraic summaries
        // of the resident roots. Other requests retain their ordinary
        // invocation/observation path. The existing scope owns the bytes.
        if(incremental&&jointMoments&&scope.budget){
          const candidates=prepared.flatMap((row,index)=>{
            const {fn,env}=row;
            return ["int","bool"].includes(fn.resultType)&&fn.parameters.every(p=>["ints","int","bool"].includes(p.type))&&
              nativeJointMomentCandidate(program,fn)&&
              fn.parameters.some(p=>p.type==="ints"&&isNativePersistentSequence(env.get(p.name)))?[{...row,index}]:[];
          });
          if(candidates.length){
            const result=tryNativeResidentAlgebraicGraph(program,candidates,{blockSummary:{
              get:key=>scope.summary.get(key),
              put:(key,value,bytes)=>scope.summary.put(key,value,bytes),
              id:node=>{
                let id=nodeIds.get(node);
                if(id===undefined){id=++nextNode;nodeIds.set(node,id);}
                return id;
              }
            }});
            if(result){
              for(let i=0;i<candidates.length;i++){
                if(result.values||result.partial?.has(i))
                  projected.set(candidates[i].index,result.values?result.values[i]:result.partial.get(i));
              }
              metrics.residentJointDemands+=projected.size;
              for(const [from,to] of [["sourceReads","residentMomentSourceReads"],
                ["blockHits","residentMomentBlockHits"],["blockBuilds","residentMomentBlockBuilds"],
                ["blockReusedElements","residentMomentReusedElements"],["blockEvaluatedRows","residentMomentEvaluatedRows"],
                ["blockCompositions","residentMomentCompositions"],["blockRetentionMisses","residentMomentRetentionMisses"],
                ["planHits","residentMomentPlanHits"],["planBuilds","residentMomentPlanBuilds"]])
                metrics[to]+=result.metrics[from]??0;
            }
          }
        }
        if(incremental&&residentStreams&&scope.budget)executeResidentStreams(prepared,projected);
        const pulling=preparePullEpoch(prepared,projected);
        let values;
        try{
          values=prepared.map(({fn,env},index)=>{
            // The storage root is already immutable. Returning it does
            // not require a snapshot, even when old values stay visible.
            if(projected.has(index))return projected.get(index);
            const plan=pulling?.plans.get(index);
            return plan?plan():evaluateNativeEntry(fn,env,functions,scope.memo);
          });
        }finally{pulling?.pull.close();}
        for(const key of Object.keys(totals))totals[key]+=metrics[key];
        const work=scope.work();
        for(const key of Object.keys(work))work[key]-=prior[key];
        epochs.push({epoch,sequenceRevision,...(named?{lengths:lengthsOf(sources)}:{length:sources.get(LEGACY_SOURCE).value.length}),
          values,execution:{...metrics,...work,wallNs:Number(process.hrtime.bigint()-start)}});
        previous.clear();
      }
      // Commit the input revision only after all ordered evaluations
      // succeeded. Pure speculative results remain safe under their exact
      // code and input identities; the source token is never recycled.
      committed={sources,named,token:epochToken,revision:sequenceRevision};succeeded=true;
      if(initialize)discardHistory(entry=>entry.to<=startingSerial);
      return {sequenceRevision,epochs,execution:{...scope.report(requests.length*epochs.length),
        schema:"gs-code/native-sequence-demand-v1",...(named?{initialLengths}:{initialLength:initialLengths[LEGACY_SOURCE]}),
        sourceCount:sources.size,epochs:epochs.length,
        ...totals,wallNs:Number(process.hrtime.bigint()-started),
        proof:"Exact shared polynomial moments, additive offsets and discrete prefixes, relative-index polynomial or certified ordered affine transfers, exhaustive total Boolean state maps, and exact successful incoming-state transitions over immutable source-coordinate revisions",
        scope:"Immutable input history. Exact calls and observed point/length dependencies are revalidated on demand; full-source consumers are invalidated conservatively. Ordered element counts describe evaluated or skipped leaf spans, not arithmetic operations; unsupported transfer laws use exact sequential transitions or ordinary execution."}};
    }finally{
      if(!succeeded)discardHistory(entry=>entry.to>startingSerial);
      for(const {items,env} of prepared)for(const {name} of items)env.delete(name);
      releaseValidation();
      sourceByValue.clear();observedDerived.clear();derivedStates.clear();observedImpacts.clear();previous.clear();
      delete scope.memo.fold;delete scope.memo.moment;delete scope.memo.project;scope.endSequence();
    }
  }
  return {run,close(){closed=true;committed=undefined;lineage.length=0;lineageBytes=0;}};
}
export function runNativeSequenceDemand(input,requests,request,options={}){
  if(!request||!has(request,"initial")||has(request,"baseSequenceRevision"))fail("standalone sequence demand requires initial input");
  const program=validateNativeProgram(input),scope=createNativeDemandScope(program,{...options,incrementalInvocations:options.incremental!==false});
  const execution=createNativeSequenceExecution(scope,options);
  try{return execution.run(program,requests,request);}
  finally{execution.close();scope.close();}
}

// --- Merged from src/native-sequence-demand.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Exact first-occurrence index of immutable integer blocks. Block identity
// is content identity; occurrence identity is local to this index because
// a sequence can contain the same block more than once.
const _r13g1_fail=m=>{throw new Error("GS chunk membership: "+m);};
class IndexAdmission extends Error {}
export function createNativeChunkMembership({raw=false,keyValid=validNativeKey}={}){
  let chunks=[],ends=[],rawEnds=[],ranks=new Map(),size=0,nextId=0n,bytes=0;
  const entries=new Map();
  const stats={revisions:0,loadedBlocks:0,loadedCells:0,affectedKeys:0,rebuiltChunks:0,retainedChunks:0};
  function replace(refs,read,{maxBytes=Infinity,trackChanges=false}={}){
    // Plan and authenticate all new block bodies before altering any
    // existing membership. An unsuccessful read leaves the old index intact.
    const queues=new Map(),bodies=new Map(),cursors=new Map();
    for(const chunk of chunks){
      if(!queues.has(chunk.hash))queues.set(chunk.hash,[]);
      queues.get(chunk.hash).push(chunk);bodies.set(chunk.hash,{items:chunk.items,length:chunk.length,raw:chunk.raw,bytes:chunk.bytes});
    }
    let loadedBlocks=0,loadedCells=0,upperBytes=256,next;
    const admit=chunk=>{
      if(raw&&(upperBytes+=chunk.bytes+192+128*chunk.items.length)>maxBytes)throw new IndexAdmission();
      return chunk;
    };
    try{next=refs.map(ref=>{
      const queue=queues.get(ref.hash),at=cursors.get(ref.hash)??0;
      cursors.set(ref.hash,at+1);
      if(queue?.[at]){
        const chunk=queue[at];
        if(chunk.length!==ref.length)_r13g1_fail("inconsistent block reference");
        return admit(chunk);
      }
      let body=bodies.get(ref.hash);
      if(body&&body.length!==ref.length)_r13g1_fail("inconsistent block body");
      if(!body){
        const values=read(ref);
        if(raw){
          // Consume the typed key projection directly. No array of
          // duplicated keys is required, even for a flat source.
          if(!values?.[Symbol.iterator])_r13g1_fail("invalid key block");
          const positions=new Map();let count=0,bodyBytes=256;
          for(const key of values){
            if(count>=ref.length||!keyValid(key))_r13g1_fail("invalid key block");
            const entry=positions.get(key);
            if(entry)entry.count++;
            else{
              bodyBytes+=192+2*key.length;
              if(upperBytes+bodyBytes+192+128*(positions.size+1)>maxBytes)throw new IndexAdmission();
              positions.set(key,{first:count,count:1});
            }
            count++;
          }
          if(count!==ref.length)_r13g1_fail("invalid key block");
          body={items:Object.freeze([...positions.keys()]),length:ref.length,raw:positions,bytes:bodyBytes};
        }else{
          if(!Array.isArray(values)||values.length!==ref.length||values.some(v=>!keyValid(v)))_r13g1_fail("invalid integer block");
          body={items:Object.freeze([...new Set(values)]),length:ref.length,bytes:0};
        }
        bodies.set(ref.hash,body);loadedBlocks++;loadedCells+=ref.length;
      }
      return admit({id:String(nextId++),hash:ref.hash,length:ref.length,items:body.items,raw:body.raw,bytes:body.bytes,firsts:new Set(),keys:[],local:new Map()});
    });}catch(e){if(e instanceof IndexAdmission)return {admitted:false};throw e;}
    const byId=new Map([...chunks,...next].map(c=>[c.id,c]));
    const plan=planNativeKeyedChange(chunks.map(c=>c.id),next.map(c=>c.id));
    const moved=plan.placements.filter(p=>p.kind==="move").map(p=>p.key);
    const removed=[...plan.removed,...moved].map(id=>byId.get(id)),
      added=[...plan.added,...moved].map(id=>byId.get(id));
    const affected=new Set(),dirty=new Set(added),order=new Map(next.map((c,i)=>[c,i]));
    function add(chunk,key){
      affected.add(key);
      let entry=entries.get(key);
      if(!entry){entries.set(key,{first:undefined,at:chunk,...(raw?{count:chunk.raw.get(key).count}:{})});return;}
      if(raw)entry.count+=chunk.raw.get(key).count;
      if(entry.at===undefined)entry.at=chunk;
      else if(entry.at instanceof Set)entry.at.add(chunk);
      else if(entry.at!==chunk)entry.at=new Set([entry.at,chunk]);
    }
    function remove(chunk,key){
      affected.add(key);
      const entry=entries.get(key);
      if(!entry)_r13g1_fail("missing indexed occurrence");
      if(raw)entry.count-=chunk.raw.get(key).count;
      if(entry.at instanceof Set){
        if(!entry.at.delete(chunk))_r13g1_fail("missing indexed block");
        if(entry.at.size===1)entry.at=entry.at.values().next().value;
        else if(!entry.at.size)entry.at=undefined;
      }else{
        if(entry.at!==chunk)_r13g1_fail("inconsistent indexed occurrence");
        entry.at=undefined;
      }
    }
    // Capture only the coordinates that may change. A shifted retained
    // block can alter the absolute first ordinal of additional keys,
    // without changing their multiplicities.
    let previous,shifted=false;
    if(raw&&trackChanges){
      previous=new Map();
      for(const c of [...removed,...added])for(const k of c.items)
        if(!previous.has(k))previous.set(k,observe(k));
      let start=0;
      for(const c of next){
        const rank=ranks.get(c);
        if(rank!==undefined&&start!==(rank?rawEnds[rank-1]:0))shifted=true;
        start+=c.length;
      }
    }
    for(const chunk of removed)for(const key of chunk.items)remove(chunk,key);
    for(const chunk of added)for(const key of chunk.items)add(chunk,key);
    // Retained chunks preserve relative order. Only keys in inserted,
    // deleted or moved chunks can acquire a different first occurrence.
    for(const key of affected){
      const entry=entries.get(key),previous=entry.first;
      let first=entry.at;
      if(first instanceof Set){
        let best,rank=Infinity;
        for(const candidate of first){
          const at=order.get(candidate);
          if(at===undefined)_r13g1_fail("unplaced indexed occurrence");
          if(at<rank){rank=at;best=candidate;}
        }
        first=best;
      }
      if(previous!==first){
        if(previous){previous.firsts.delete(key);if(order.has(previous))dirty.add(previous);}
        if(first){first.firsts.add(key);dirty.add(first);}
        entry.first=first;
      }
      if(!first)entries.delete(key);
    }
    for(const chunk of dirty){
      chunk.keys=chunk.items.filter(key=>chunk.firsts.has(key));
      chunk.local=new Map(chunk.keys.map((key,i)=>[key,i]));
    }
    chunks=next;ranks=order;size=0;
    ends=chunks.map(chunk=>size+=chunk.keys.length);
    if(raw){
      let length=0;rawEnds=chunks.map(chunk=>length+=chunk.length);
      // Conservative logical accounting includes each occurrence body,
      // posting entry, prefix directory and distinct projection metadata.
      bytes=256+chunks.reduce((n,c)=>n+c.bytes+192,0)+entries.size*128;
    }
    stats.revisions++;stats.loadedBlocks+=loadedBlocks;stats.loadedCells+=loadedCells;
    stats.affectedKeys+=affected.size;stats.rebuiltChunks+=dirty.size;stats.retainedChunks+=chunks.length-added.length;
    const changes=previous?{first:[],count:[],shifted}:undefined;
    if(previous)for(const [key,before] of previous){
      const after=observe(key);
      if(before.first!==after.first)changes.first.push(key);
      if(before.count!==after.count)changes.count.push(key);
    }
    return {loadedBlocks,loadedCells,affectedKeys:affected.size,rebuiltChunks:dirty.size,retainedChunks:chunks.length-added.length,
      ...(changes?{changes}:{})};
  }
  function select(rank){
    let lo=0,hi=ends.length;
    while(lo<hi){
      const mid=Math.floor((lo+hi)/2),skip=ends[mid]<=rank;
      const a=BigInt(lo),b=BigInt(mid),c=BigInt(hi);
      lo=Number(geometry.state_rank_lo(a,b,c,skip));hi=Number(geometry.state_rank_hi(a,b,c,skip));
    }
    return lo;
  }
  function slice(start,end){
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||end>size)_r13g1_fail("invalid membership range");
    const values=[];
    if(start===end)return values;
    let i=select(start),base=i?ends[i-1]:0;
    while(i<chunks.length&&base<end){
      const keys=chunks[i].keys,to=Math.min(keys.length,end-base);
      for(let j=Math.max(0,start-base);j<to;j++)values.push(keys[j]);
      base=ends[i++];
    }
    return values;
  }
  function locate(key){
    const chunk=entries.get(key)?.first;
    if(!chunk)return undefined;
    const i=ranks.get(chunk),local=chunk.local.get(key);
    if(i===undefined||local===undefined)_r13g1_fail("invalid first occurrence");
    return (i?ends[i-1]:0)+local;
  }
  function observe(key){
    const entry=entries.get(key);
    if(!entry)return {first:-1,count:0};
    const chunk=entry.first,i=ranks.get(chunk),local=chunk.raw.get(key);
    if(i===undefined||!local)_r13g1_fail("invalid raw occurrence");
    return {first:(i?rawEnds[i-1]:0)+local.first,count:entry.count};
  }
  return Object.freeze({replace,keys:Object.freeze({get length(){return size;},slice}),
    positions:Object.freeze({get:locate}),...(raw?{observe,retainedBytes:()=>bytes}:{}),
    metrics:()=>({...stats,keys:size,chunks:chunks.length})});
}

// The disk and resident paths use the same exact first-occurrence index.
// Orderedness is an associative certificate over the existing immutable
// storage nodes; a sparse edit need only inspect new physical leaves.
export function createNativeResidentMembership(){
  const facts=new WeakMap(),indexes=new WeakSet();
  function order(value){
    const storage=knownNativeSequence(value)??value;
    if(!Object.isFrozen(storage))return;
    const fact=reduceNativeSequenceBlocks(storage,{
      empty:()=>({order:"ascending"}),
      block(values){
        const first=BigInt(values[0]),last=BigInt(values[values.length-1]);
        let asc=true,desc=true,prev=first;
        for(let i=1;i<values.length&&(asc||desc);i++){
          const v=BigInt(values[i]);asc&&=prev<v;desc&&=prev>v;prev=v;
        }
        return {first,last,order:asc?"ascending":desc?"descending":"unordered",length:values.length};
      },
      combine(a,b){
        const asc=(a.length===1||a.order==="ascending")&&(b.length===1||b.order==="ascending")&&a.last<b.first,
          desc=(a.length===1||a.order==="descending")&&(b.length===1||b.order==="descending")&&a.last>b.first;
        return {first:a.first,last:b.last,order:asc?"ascending":desc?"descending":"unordered",length:a.length+b.length};
      },
      read:node=>facts.get(node),write:(node,_at,result)=>facts.set(node,result)
    });
    return fact.order;
  }
  function indexed(value,previous){
    const storage=knownNativeSequence(value)??value;
    if(!Object.isFrozen(storage))return;
    const index=indexes.has(previous)?previous:createNativeChunkMembership();
    index.replace(nativeSequenceLeafReferences(storage),ref=>Array.from(ref.read(),String));
    indexes.add(index);return index;
  }
  return Object.freeze({order,indexed});
}

// --- Merged from src/native-sequence-demand.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Exact edit encoding for recursively typed native sequence values.
// Offsets refer to the original sequence, not the progressively edited one.
// A compact representation is chosen by actual JSON value length; recovery
// is independent of the planning heuristic and of the original operation.
const _r13g2_fail=m=>{throw new Error("GS sequence delta: "+m);};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const decimal=x=>typeof x==="string"&&/^(0|-?[1-9][0-9]*)$/.test(x);
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const encoded=x=>typeof x==="bigint"?x.toString():x;
// Shared canonical wire admission, usable by the browser, durable
// stores and the sequence codec. Decimal-looking text stays text.
export function validNativeWireValue(type,value){
  if(type==="int")return decimal(value);
  if(type==="bool")return typeof value==="boolean";
  if(type==="text")return typeof value==="string";
  const element=nativeSequenceElementType(type);
  if(element)return Array.isArray(value)&&Array.from(value).every(v=>validNativeWireValue(element,v));
  const fields=nativeRecordFields(type);
  if(fields)return exact(value,fields.map(f=>f.name))&&fields.every(f=>validNativeWireValue(f.type,value[f.name]));
  if(nativeChoiceCases(type)){
    if(!exact(value,["tag","value"]))return false;
    const selected=nativeCaseType(type,value.tag);
    return selected!==undefined&&validNativeWireValue(selected,value.value);
  }
  return false;
}
function codec(type,typed=false){
  if(type==="ints")return {encode:encoded,equal:(a,b)=>a===b,min:3};
  if(!nativeSequenceElementType(type))_r13g2_fail("expected sequence type");
  return {encode:typed?encodeNativeValue:v=>v,equal:typed?nativeEqual:nativeStructuralFlatEqual,min:2};
}
function arrayBytes(values,start,end,c,limit=Infinity){
  let bytes=2+Math.max(0,end-start-1);
  for(const value of nativeSequenceValues(values,start,end)){
    const wire=c.encode(value);
    bytes+=c.min===3?wire.length+2:JSON.stringify(wire).length;
    if(bytes>=limit)return bytes;
  }
  return bytes;
}
// Descriptor [original start, remove count, new start, new end].
const rangeBytes=(after,r,c,limit)=>4+String(r[0]).length+String(r[1]).length+arrayBytes(after,r[2],r[3],c,limit);
const patchBytes=(before,ranges,after,c)=>22+String(before.length).length+
  Math.max(0,ranges.length-1)+ranges.reduce((n,r)=>n+rangeBytes(after,r,c),0);
function differenceRanges(before,after,lo,hi,equal){
  const result=[];
  visitNativeSequenceDifferences(before,after,lo,hi,equal,i=>{
    const last=result.at(-1);
    if(last&&last[3]===i){last[1]++;last[3]++;}
    else result.push([i,1,i,i+1]);
  });
  return result;
}
// Original coordinates and exact structural equality, independent of
// the physical sequence geometry. For sparse equal-length mutations,
// shared immutable intervals are skipped before costing a wire payload.
export function planNativeSequenceDelta(before,after,{journal=false,type=nativeGenericSequenceType(before)??nativeGenericSequenceType(after)??"ints"}={}){
  const ta=nativeGenericSequenceType(before),tb=nativeGenericSequenceType(after);
  if(ta!==tb||ta&&ta!==type)_r13g2_fail("sequence type mismatch");
  if(!ta&&(!isNativeSequence(before)||!isNativeSequence(after)))_r13g2_fail("expected sequences");
  if(before===after)return null;
  const c=codec(type,Boolean(ta));
  if(ta){before=nativeCollectionStorage(before);after=nativeCollectionStorage(after);}
  else if(type==="ints"){
    const x=knownNativeSequence(before),y=knownNativeSequence(after);
    if(x&&y){before=x;after=y;}
  }
  let a=before.length,b=after.length;
  const lo=nativeSequenceCommonEdge(before,after,false,Math.min(a,b),c.equal);
  if(lo===a&&lo===b)return null;
  const suffix=nativeSequenceCommonEdge(before,after,true,Math.min(a,b)-lo,c.equal);
  a-=suffix;b-=suffix;
  const one=[lo,a-lo,lo,b];
  let ranges=[one];
  if(a===b&&a>lo){
    const sparse=differenceRanges(before,after,lo,a,c.equal);
    if(sparse.length>1){
      const sparseBytes=Math.max(0,sparse.length-1)+sparse.reduce((n,r)=>n+rangeBytes(after,r,c),0);
      // If the contiguous envelope is provably larger, never encode
      // or even visit its unchanged cells to estimate a size.
      const lower=4+String(lo).length+String(a-lo).length+2+Math.max(0,b-lo-1)+(b-lo)*c.min;
      if(sparseBytes<lower||sparseBytes<rangeBytes(after,one,c,sparseBytes+1))ranges=sparse;
    }
  }
  const cost=patchBytes(before,ranges,after,c)+(journal?0:40);
  const lower=n=>n?(c.min+1)*n+1:2;
  const minimum=lower(after.length)+(journal?lower(before.length)+7:0);
  if(cost>=minimum){
    const full=arrayBytes(after,0,after.length,c,cost)+(journal?arrayBytes(before,0,before.length,c,cost)+7:0);
    if(cost>=full)return null;
  }
  return {length:before.length,edits:ranges.map(([at,remove,start,end])=>
    [at,remove,Array.from(nativeSequenceValues(after,start,end),c.encode)])};
}
export function validateNativeSequenceDelta(before,patch){
  if(!isNativeSequence(before))_r13g2_fail("base length or patch shape mismatch");
  return validateNativeEditCoordinates(before.length,patch,(at,remove,insert)=>{
    for(const value of insert)if(!decimal(value))_r13g2_fail("invalid inserted integer");
    return remove===insert.length&&insert.every((x,i)=>x===encoded(nativeSequenceAt(before,at+i)));
  });
}
// A single coordinate and shape law for every sequence type. The caller
// admits inserted typed values and checks semantic equality at that type.
export function validateNativeEditCoordinates(baseLength,patch,empty){
  if(!exact(patch,["length","edits"])||patch.length!==baseLength||
    !Array.isArray(patch.edits)||!patch.edits.length)_r13g2_fail("base length or patch shape mismatch");
  let end=0,produced=0,first=true;
  for(const edit of patch.edits){
    if(!Array.isArray(edit)||edit.length!==3)_r13g2_fail("invalid edit");
    const [at,remove,insert]=edit;
    if(!integer(at)||!integer(remove)||at>baseLength||remove>baseLength-at||
      !first&&at<=end||!Array.isArray(insert)||!remove&&!insert.length)_r13g2_fail("unordered or out-of-range edit");
    if(empty(at,remove,insert))_r13g2_fail("empty semantic edit");
    produced+=at-end+insert.length;end=at+remove;first=false;
    if(!integer(produced)||produced>4294967295)_r13g2_fail("result length is not representable");
  }
  const length=produced+baseLength-end;
  if(!integer(length)||length>4294967295)_r13g2_fail("result length is not representable");
  return length;
}
export function applyNativeSequenceDelta(before,patch,type="ints"){
  // The wire ABI is flat at the outer sequence, not at nested elements.
  // Insertions are admitted recursively before publishing any part.
  if(!Array.isArray(before))_r13g2_fail("expected flat wire sequence");
  const element=nativeSequenceElementType(type);
  if(!element)_r13g2_fail("expected sequence type");
  const length=type==="ints"?validateNativeSequenceDelta(before,patch):validateNativeEditCoordinates(before.length,patch,(at,remove,insert)=>{
    if(!Array.from(insert).every(v=>validNativeWireValue(element,v)))_r13g2_fail("invalid inserted typed value");
    return remove===insert.length&&insert.every((v,i)=>nativeStructuralFlatEqual(v,before[at+i]));
  }),next=new Array(length);
  let read=0,write=0;
  for(const [at,remove,insert] of patch.edits){
    while(read<at)next[write++]=before[read++];
    for(const value of insert)next[write++]=value;
    read=at+remove;
  }
  while(read<before.length)next[write++]=before[read++];
  if(write!==length)_r13g2_fail("result length mismatch");
  return next;
}

// One recursive patch algebra over the existing GS type grammar. A patch
// has one constructor; child edits use the original value's coordinates.
// The sequence splice ABI remains unchanged and is a leaf of this algebra.
export const nativeRecursiveDeltaType=type=>Boolean(nativeRecordFields(type)||nativeChoiceCases(type)||
  nativeSequenceElementType(type)&&type!=="ints");
const jsonSize=value=>JSON.stringify(value).length;
const wireValue=(value,typed)=>typed?encodeNativeValue(value):value;
function minimumWireSize(type){
  if(type==="text"||nativeSequenceElementType(type))return 2;
  if(type==="int")return 3;
  if(type==="bool")return 4;
  const fields=nativeRecordFields(type);
  if(fields)return 2+Math.max(0,fields.length-1)+fields.reduce((n,f)=>n+jsonSize(f.name)+1+minimumWireSize(f.type),0);
  const cases=nativeChoiceCases(type);
  if(cases)return Math.min(...cases.map(c=>17+jsonSize(c.name)+minimumWireSize(c.type)));
  return 0;
}
// Capped measurement avoids serializing large unchanged children merely
// to decide that a few bytes of patch are cheaper than their full value.
function measureWire(type,value,typed,limit){
  const element=nativeSequenceElementType(type);
  if(element){
    const storage=nativeCollectionStorage(value),n=storage.length;
    let size=2+Math.max(0,n-1);
    if(size+n*minimumWireSize(element)>=limit)return size+n*minimumWireSize(element);
    for(const item of nativeSequenceValues(storage)){
      size+=measureWire(element,item,typed,limit-size);
      if(size>=limit)break;
    }
    return size;
  }
  const fields=nativeRecordFields(type);
  if(fields){
    let size=2+Math.max(0,fields.length-1)+fields.reduce((n,f)=>n+jsonSize(f.name)+1,0);
    for(const f of fields){
      size+=measureWire(f.type,value[f.name],typed,limit-size);
      if(size>=limit)break;
    }
    return size;
  }
  if(nativeChoiceCases(type)){
    const size=17+jsonSize(value.tag);
    return size+measureWire(nativeCaseType(type,value.tag),value.value,typed,limit-size);
  }
  return jsonSize(wireValue(value,typed));
}
export function planNativeValueDelta(before,after,{type,typed=false,journal=false}={}){
  const equal=typed?nativeEqual:nativeStructuralFlatEqual;
  function choose(type,b,patch){
    // A replacement is always available. Do not construct it if its
    // measured size already exceeds the candidate's encoded size.
    if(patch){
      const cost=jsonSize(patch);
      if(measureWire(type,b,typed,cost)>=cost)return patch;
    }
    return {value:wireValue(b,typed)};
  }
  function plan(type,a,b){
    if(a===b)return;
    const element=nativeSequenceElementType(type);
    if(element){
      let left=nativeCollectionStorage(a),right=nativeCollectionStorage(b);
      if(type==="ints"&&!typed){
        const x=knownNativeSequence(left),y=knownNativeSequence(right);
        if(x&&y){left=x;right=y;}
      }
      const lo=nativeSequenceCommonEdge(left,right,false,Math.min(left.length,right.length),equal);
      if(lo===left.length&&lo===right.length)return;
      if(left.length===right.length&&nativeRecursiveDeltaType(element)){
        const suffix=nativeSequenceCommonEdge(left,right,true,left.length-lo,equal),edits=[];
        visitNativeSequenceDifferences(left,right,lo,left.length-suffix,equal,(i,x,y)=>{
          const change=plan(element,x,y);
          if(change)edits.push([i,change]);
        });
        if(!edits.length)return;
        return choose(type,b,{items:{length:left.length,edits}});
      }
      const splice=planNativeSequenceDelta(a,b,{type,journal:true});
      return choose(type,b,splice?{splice}:undefined);
    }
    const fields=nativeRecordFields(type);
    if(fields){
      const changes=[];
      for(const f of fields){
        const patch=plan(f.type,a[f.name],b[f.name]);
        if(patch)changes.push([f.name,patch]);
      }
      if(!changes.length)return;
      return choose(type,b,{fields:Object.fromEntries(changes)});
    }
    if(nativeChoiceCases(type)&&a.tag===b.tag){
      const change=plan(nativeCaseType(type,b.tag),a.value,b.value);
      if(!change)return;
      return choose(type,b,{case:{tag:b.tag,patch:change}});
    }
    return equal(a,b)?undefined:{value:wireValue(b,typed)};
  }
  if(!nativeRecursiveDeltaType(type)&&type!=="ints")return null;
  const result=plan(type,before,after);
  if(!result||Object.hasOwn(result,"value"))return null;
  const cost=jsonSize(result)+(journal?0:36);
  if(measureWire(type,after,typed,cost)+(journal?measureWire(type,before,typed,cost):0)<=cost)return null;
  return result;
}
// Wire values are recursively immutable at publication. Unchanged
// descendants already belong to the admitted base and retain identity.
export function immutableNativeWire(value){
  if(Array.isArray(value))return Object.freeze(value.map(immutableNativeWire));
  if(value&&typeof value==="object")return Object.freeze(Object.fromEntries(Object.entries(value).map(([k,v])=>[k,immutableNativeWire(v)])));
  return value;
}
// The same canonical wire admission and recursive patch grammar serve
// browser replicas and the interpreter. Typed mode edits immutable GS
// storage directly; the legacy flat result remains available.
export function admitNativeWireValue(type,value,invalid=()=>_r13g2_fail("invalid typed wire value")){
  if(!validNativeWireValue(type,value))return invalid();
  return decodeAdmittedWire(type,value);
}
const decodeAdmittedWire=(type,value)=>decodeNativeValue(type,value,{persistentSequences:true});
export function applyNativeValueDelta(before,patch,type,{typed=false,metrics,onRootEdits}={}){
  const invalid=message=>_r13g2_fail("invalid value delta: "+message),equal=typed?nativeEqual:nativeStructuralFlatEqual;
  const admit=(t,v)=>typed?decodeAdmittedWire(t,v):immutableNativeWire(v);
  function splice(a,t,edits,root){
    if(metrics)metrics.patchedSequenceCells=(metrics.patchedSequenceCells??0)+edits.reduce((n,e)=>n+e.remove+e.insert.length,0);
    let result;
    if(typed){
      const storage=nativeCollectionStorage(a),next=t==="ints"?nativeSequenceSplices(storage,edits,metrics):nativeTypedStorageSplices(storage,edits,metrics);
      result=t==="ints"?next:persistentNativeSequenceValue(t,next);
    }else{
      result=new Array(a.length+edits.reduce((n,e)=>n+e.insert.length-e.remove,0));
      let read=0,write=0;
      for(const {at,remove,insert} of edits){
        for(;read<at;read++)result[write++]=a[read];
        for(const value of insert)result[write++]=value;
        read=at+remove;
      }
      for(;read<a.length;read++)result[write++]=a[read];
      Object.freeze(result);
    }
    if(root&&onRootEdits)onRootEdits(edits);
    return result;
  }
  function apply(a,p,t,root=false){
    if(exact(p,["value"])){
      if(!validNativeWireValue(t,p.value))invalid("replacement");
      const value=admit(t,p.value);
      if(equal(a,value))invalid("replacement");
      return value;
    }
    const element=nativeSequenceElementType(t),fields=nativeRecordFields(t);
    if(element&&exact(p,["splice"])){
      const storage=nativeCollectionStorage(a),edits=[];
      validateNativeEditCoordinates(storage.length,p.splice,(at,remove,insert)=>{
        if(!Array.from(insert).every(v=>validNativeWireValue(element,v)))_r13g2_fail(t==="ints"?"invalid inserted integer":"invalid inserted typed value");
        const values=Array.from(insert,v=>admit(element,v));
        if(remove===values.length&&values.every((v,i)=>equal(v,nativeSequenceAt(storage,at+i))))return true;
        edits.push({at,remove,insert:values});return false;
      });
      return splice(a,t,edits,root);
    }
    if(element&&exact(p,["items"])){
      const storage=nativeCollectionStorage(a),items=p.items;
      if(!exact(items,["length","edits"])||items.length!==storage.length||!Array.isArray(items.edits)||!items.edits.length)
        invalid("item base");
      let previous=-1;
      const edits=[];
      for(const edit of items.edits){
        if(!Array.isArray(edit)||edit.length!==2||!integer(edit[0])||edit[0]<=previous||edit[0]>=storage.length)invalid("item coordinate");
        previous=edit[0];
        edits.push({at:previous,remove:1,insert:[apply(nativeSequenceAt(storage,previous),edit[1],element)]});
      }
      return splice(a,t,edits,root);
    }
    if(fields&&exact(p,["fields"])){
      const edits=p.fields;
      if(!edits||typeof edits!=="object"||Array.isArray(edits)||!Object.keys(edits).length)invalid("record fields");
      const types=new Map(fields.map(f=>[f.name,f.type])),changed=new Map();
      for(const [name,change] of Object.entries(edits)){
        if(!types.has(name))invalid("record field");
        changed.set(name,apply(a[name],change,types.get(name)));
      }
      return Object.freeze(Object.fromEntries(fields.map(f=>[f.name,changed.has(f.name)?changed.get(f.name):a[f.name]])));
    }
    if(nativeChoiceCases(t)&&exact(p,["case"])){
      const choice=p.case,selected=nativeCaseType(t,choice?.tag);
      if(!exact(choice,["tag","patch"])||selected===undefined||a.tag!==choice.tag)invalid("choice tag");
      const value=apply(a.value,choice.patch,selected);
      return typed?variant(t,a.tag,value):Object.freeze({tag:a.tag,value});
    }
    invalid("constructor or type");
  }
  return apply(before,patch,type,true);
}

// --- Merged from src/native-dense-fusion.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Lower independently indexed GS stages to one scalar pipeline and
// one owned record traversal. The pointwise analysis is shared with
// sparse demand: no second definition of independence is introduced.

const variable=(name,type="int")=>({op:"var",type,name});
const int=n=>({op:"literal",type:"int",value:String(n)});
const op=(name,type,...args)=>({op:name,type,args});
const call=(fn,type,...args)=>({op:"call",type,callee:fn.name,args});
const parameter=(name,type="int")=>({name,type});
const vars=parameters=>parameters.map(p=>variable(p.name,p.type));
const programs=new WeakMap();

// Synthetic declarations are canonical typed GS, not target-specific
// snippets. Their names are derived from structural identities. A
// collision with a source declaration or distinct body is resolved
// before validation, never used as an equivalence witness.
function declarations(program){
  let cache=programs.get(program);
  if(!cache){cache={pool:new Map(),templates:new Map(),executables:new Map()};programs.set(program,cache);}
  const {pool,templates,executables}=cache,
    source=new Map(program.functions.map(f=>[f.name,f])),added=new Map();
  let recording;
  function include(entry){
    const existing=added.get(entry.fn.name);
    if(existing&&existing.key!==entry.key)throw Error("GS dense fusion: declaration identity conflict");
    added.set(entry.fn.name,entry);
    recording?.set(entry.fn.name,entry);
  }
  function define(prefix,parameters,resultType,body){
    const shape={parameters,resultType,requires:[],ensures:[],body},
      identity={parameters,resultType,body:encodeNativeExpressionGraph([body])},
      key=JSON.stringify([prefix,identity]),id=hashObject(identity);
    let name="gs_dense_"+prefix+"_"+id;
    while(source.has(name)||added.has(name)&&added.get(name).key!==key)name+="_";
    let entry=pool.get(key);
    if(!entry||entry.fn.name!==name){
      entry={key,fn:{name,...shape}};
      // Bound reconstructible compiler metadata. Code identities do
      // not depend on allocation order or on this cache's retention.
      if(pool.size>=128)pool.delete(pool.keys().next().value);
      pool.set(key,entry);
    }
    include(entry);return entry.fn;
  }
  function template(key,build){
    const known=templates.get(key);
    if(known){for(const entry of known.declarations)include(entry);return known.value;}
    recording=new Map();
    try{
      const value=build();
      if(templates.size>=64)templates.delete(templates.keys().next().value);
      templates.set(key,{value,declarations:[...recording.values()]});return value;
    }finally{recording=undefined;}
  }
  return {define,template,finish(){
    const entries=[...added.values()].sort((a,b)=>a.fn.name.localeCompare(b.fn.name)),
      key=JSON.stringify(entries.map(e=>e.key));
    let executable=executables.get(key)?.deref();
    if(!executable)executable=validateNativeProgram({schema:program.schema,
      functions:[...program.functions,...entries.map(e=>e.fn)]});
    if(executables.size>=8)executables.delete(executables.keys().next().value);
    executables.set(key,new WeakRef(executable));return executable;
  }};
}

function describe(program,node,functions){
  const law=nativePointwiseStage(program,node.fn);
  if(!law)return;
  let a=0,b=0;
  const env=new Map(node.fn.parameters.map(p=>[p.name,p.type==="ints"?node.deps[a++]:node.args[b++]]));
  const length=BigInt(node.length),count=law.map?length:nativeRegionScalarBinding(law.count,env,functions);
  if(typeof count!=="bigint")return;
  const captures=law.captures.map(e=>e.type==="ints"?env.get(e.name):nativeRegionScalarBinding(e,env,functions));
  if(captures.some((v,i)=>law.captures[i].type==="ints"?!v||typeof v!=="object":
    law.captures[i].type==="bool"?typeof v!=="boolean":typeof v!=="bigint"))return;
  const active=laws.storage_pointwise_extent(count,length);
  return {node,law,count,active,complete:active===length,captures,
    deps:[node.deps[0],...captures.filter((_,i)=>law.captures[i].type==="ints")]};
}

// For a valid index the current cell has not yet been written by its
// own stage. Replace mutable reads at that index with the incoming
// scalar. The invariant length is supplied explicitly. All other
// array reads address immutable captures, including shifted indices.
function cellFunction(d,define,scalarCaptures=new Set(),captureGeometry){
  const {step,map}=d.law,guarded=!d.complete,previous=variable("v"),index=variable("i"),length=variable("length"),
    captureParameters=step.parameters.slice(2).map((p,i)=>parameter("c"+i,scalarCaptures.has(i)?"int":p.type)),
    parameters=[parameter("v"),parameter("i"),parameter("length"),
      ...(guarded?[parameter("active")]:[]),...captureParameters],
    state=step.parameters[0].name,bindings=new Map([[state,previous],[step.parameters[1].name,index],
      ...step.parameters.slice(2).map((p,i)=>[p.name,variable("c"+i,captureParameters[i].type)])]),
    localCells=new Set([...scalarCaptures].map(i=>step.parameters[i+2].name));
  if(!map)localCells.add(state);
  let body=mapNativeExpressionGraph([step.body],(e,args)=>{
    if(e.op==="var")return bindings.get(e.name);
    if(e.op==="ints_get"&&localCells.has(e.args[0].name))
      return captureGeometry?.get(e.args[0].name)?.present===false?args[2]:bindings.get(e.args[0].name);
    if(e.op==="ints_len"&&localCells.has(e.args[0].name)){
      const geometry=captureGeometry?.get(e.args[0].name);
      return geometry?int(geometry.length):length;
    }
    if(!map&&e.op==="ints_set")return args[2];
    if(!map&&e.type==="ints"&&e.op==="if")return op("if","int",...args);
    return args?{...e,args}:e;
  })[0];
  // The previous scalar is an eager function argument: an inactive
  // stage or conditional must not duplicate its upstream computation.
  if(guarded)body=op("if","int",op("lt","bool",index,variable("active")),body,previous);
  return define("cell",parameters,"int",body);
}

// Reuse the canonical integer-ring optimizer across the scalar pipeline.
// Immutable reads become exact symbolic atoms; equal reads share an atom.
// No floating arithmetic, sampled equality, or new rewrite engine.
const ring=new Set(["add","sub","mul","neg"]);
function composeArithmetic(applications,initial,index,length){
  if(applications.length<2)return;
  let value=initial;
  for(const {fn,args} of applications){
    const pending=[fn.body],seen=new Set();
    while(pending.length){
      const e=pending.pop();if(seen.has(e))continue;seen.add(e);
      if(seen.size>128||!["var","literal","ints_get","ints_len",...ring].includes(e.op))return;
      pending.push(...(e.args??[]));
    }
    const bindings=new Map(fn.parameters.map((p,i)=>[p.name,[value,index,length,...args][i]]));
    value=mapNativeExpressionGraph([fn.body],(e,children)=>
      e.op==="var"?bindings.get(e.name):children?{...e,args:children}:e)[0];
    const stats=nativeExpressionGraphStats(encodeNativeExpressionGraph([value]));
    if(stats.nodes>512||stats.depth>192)return;
  }
  value=shareNativeExpressionRoots([value])[0];
  const atoms=new Map(),bindings=new Map();
  const root=mapNativeExpressionGraph([value],(e,args)=>{
    if(e.type!=="int")return undefined;
    if(e.op==="literal")return e;
    if(ring.has(e.op))return op(e.op,"int",...args);
    if(!atoms.has(e)){
      const name="a"+atoms.size;
      atoms.set(e,variable(name));bindings.set(name,e);
    }
    return atoms.get(e);
  })[0];
  const names=[...bindings.keys()],terms=recurrencePolynomialTerms(root,names.map(name=>parameter(name)));
  if(!terms)return {value,optimized:false};
  const candidate=termExpression(terms,names);
  // The same exact polynomial normal form used by GS recurrence
  // certificates combines repeated atoms. Keep only a smaller ring
  // expression; expensive expanded polynomials retain their factored DAG.
  const cost=e=>encodeNativeExpressionGraph([e]).nodes.reduce((n,v)=>n+(ring.has(v.op)?1:0),0);
  if(cost(candidate)>=cost(root))return {value,optimized:false};
  const composed=mapNativeExpressionGraph([candidate],(e,args)=>
    e.op==="var"?bindings.get(e.name):args?{...e,args}:e)[0];
  return {value:composed,optimized:true};
}

function kernel(chain,base,mapped,registry){
  const parameters=[],actual=[],deps=[mapped.get(base)],applicationArgs=[],arrayParameters=new Map();
  let active=0n,sourceIterations=0n;
  function capture(type,value){
    if(type==="ints"&&arrayParameters.has(value))return arrayParameters.get(value);
    const p=parameter("p"+parameters.length,type),v=variable(p.name,p.type);
    parameters.push(p);
    if(type==="ints"){deps.push(mapped.get(value));arrayParameters.set(value,v);}
    else actual.push(value);
    return v;
  }
  for(const d of chain){
    active=laws.storage_pointwise_union(active,d.active,BigInt(d.node.length));
    sourceIterations+=d.count>0n?d.count:0n;
    const args=[];
    if(!d.complete)args.push(capture("int",d.active));
    for(let i=0;i<d.captures.length;i++)args.push(capture(d.law.captures[i].type,d.captures[i]));
    applicationArgs.push(args);
  }
  if(deps.some(n=>!n))throw Error("GS dense fusion: missing external version");
  // Direct-write is a full-coverage kernel, not a second copy loop.
  // Partial prefixes use the existing bulk-copy route.
  const fresh=active===BigInt(chain[0].node.length),
    shape=JSON.stringify([fresh,chain.map(d=>[d.law.step.name,d.law.map,d.complete]),
      applicationArgs.map(args=>args.map(a=>a.name))]);
  const {fn,freshFn,algebraic}=registry.template(shape,()=>{
    const define=registry.define,owner=parameter("s","ints"),clock=parameter("i"),
      length=parameter("length"),limit=parameter("limit"),
      ownerVar=variable("s","ints"),index=variable("i"),len=variable("length"),
      inputs=vars(parameters),freshInput=parameter("base","ints"),
      applications=chain.map((d,i)=>({fn:cellFunction(d,define),args:applicationArgs[i]}));
    let algebraic=false;
    function build(separate){
      const extra=separate?[freshInput]:[],old=variable(separate?"base":"s","ints"),
        initial=op("ints_get","int",old,index,int(0)),composed=composeArithmetic(applications,initial,index,len);
      let value=initial;
      if(composed){value=composed.value;algebraic||=composed.optimized;}
      else for(const {fn,args} of applications)value=call(fn,"int",value,index,len,...args);
      const step=define("step",[owner,clock,length,...extra,...parameters],"ints",
        op("ints_set","ints",ownerVar,index,value));
      const size=op("ints_len","int",ownerVar),count=separate?size:variable("limit");
      return define("pass",[owner,...extra,limit,...parameters],"ints",
        {op:"iterate",type:"ints",callee:step.name,args:[count,ownerVar,size,...vars(extra),...inputs]});
    }
    return {fn:build(false),freshFn:fresh?build(true):undefined,algebraic};
  });
  return {fn,freshFn,deps,args:[active,...actual],dense:{
    stages:chain.length,active,sourceIterations,algebraic,hasMap:chain.some(d=>d.law.map)}};
}

export function prepareNativeDenseGraph(graph){
  const program=graph.executable,functions=new Map(program.functions.map(f=>[f.name,f])),
    descriptions=new Map(),reachable=new Set(),uses=new Map(),
    pending=graph.demands.flatMap(d=>d.node?[d.node]:d.deps);
  const use=n=>uses.set(n,(uses.get(n)??0)+1);
  for(const n of pending)use(n);
  while(pending.length){
    const n=pending.pop();
    if(reachable.has(n))continue;
    reachable.add(n);
    if(!n.fn)continue;
    const d=describe(program,n,functions);
    if(d)descriptions.set(n,d);
    for(const dep of d?.deps??n.deps){use(dep);pending.push(dep);}
  }
  if(!descriptions.size)return;
  const absorbed=new Set();
  for(const [n,d] of descriptions){
    const parent=d.deps[0];
    if(uses.get(parent)===1&&descriptions.has(parent))absorbed.add(parent);
  }
  // Preserve every named/demanded or multiply read intermediate.
  // Only exclusive primary edges collapse; an immutable capture of
  // that version counts as another edge even if its argument aliases.
  const opportunity=absorbed.size>0||[...descriptions.values()].some(d=>
    d.law.map||d.count>d.active||d.complete&&uses.get(d.deps[0])>1);
  if(!opportunity)return;
  const registry=declarations(program),nodes=[],mapped=new Map();
  let fusedStages=0,pointwiseKernels=0,algebraicKernels=0,sourceIterations=0n;
  for(const n of graph.nodes){
    if(!reachable.has(n)||absorbed.has(n))continue;
    let next;
    const d=descriptions.get(n);
    if(d){
      const chain=[d];let parent=d.deps[0];
      while(absorbed.has(parent)){
        const prior=descriptions.get(parent);chain.push(prior);parent=prior.deps[0];
      }
      chain.reverse();
      // Large candidates can retain their original staged execution.
      if(chain.length>64)return;
      const lowered=kernel(chain,parent,mapped,registry);
      fusedStages+=chain.length-1;pointwiseKernels++;if(lowered.dense.algebraic)algebraicKernels++;
      sourceIterations+=lowered.dense.sourceIterations;
      next={...n,...lowered,work:{iterations:lowered.dense.active,copies:0n}};
    }else next={...n,...(n.deps?{deps:n.deps.map(dep=>mapped.get(dep))}:{})};
    next.id=nodes.length;nodes.push(next);mapped.set(n,next);
  }
  const demands=graph.demands.map(d=>d.node?{...d,node:mapped.get(d.node)}:{...d,deps:d.deps.map(n=>mapped.get(n))}),
    executable=registry.finish(),validated=new Map(executable.functions.map(f=>[f.name,f]));
  for(const n of nodes)if(n.fn){
    n.fn=validated.get(n.fn.name);
    if(n.freshFn)n.freshFn=validated.get(n.freshFn.name);
  }
  for(const d of demands)if(d.fn)d.fn=validated.get(d.fn.name);
  return {...graph,nodes,demands,executable,denseFusion:{fusedStages,pointwiseKernels,algebraicKernels,sourceIterations}};
}


// A captured derived version can become a scalar only if all its
// element reads select the current index. Its length remains invariant.
// The caller establishes equal logical lengths before applying this law.
function localCapture(step,position,first=2,clockPosition=1){
  const name=step.parameters[position+first].name,clock=step.parameters[clockPosition].name,
    seen=new Set(),pending=[step.body];
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
    if(e.op==="ints_get"&&e.args[0].name===name&&
      (e.args[1].op!=="var"||e.args[1].name!==clock))return false;
    pending.push(...(e.args??[]));
  }
  return true;
}

// Scalar consumers describe observations of the same immutable version
// graph. A fold is an ordered state transition, not an assumed associative
// reduction. Extract only admitted seeds/indices and scalar captures.
const scalarType=t=>t==="int"||t==="bool";
const literal=v=>typeof v==="boolean"?{op:"literal",type:"bool",value:v}:int(v);
const scalarKey=v=>typeof v+":"+String(v);
class UnsupportedStream extends Error {}
const declineStream=()=>{throw new UnsupportedStream();};
function streamExpression(root,program,functions,allScalar=false){
  const result=nativeRegionScalarExpression(root,program,functions,allScalar);
  if(!result)declineStream();
  return result;
}

function streamConsumers(graph,outputs){
  const program=graph.executable,functions=new Map(program.functions.map(f=>[f.name,f])),
    lanes=new Map(outputs.map((n,i)=>[n,i])),slots=[],intern=new Map(),consumers=[];
  function observe(key,description){
    let slot=intern.get(key);
    if(!slot){slot={...description,slot:slots.length};slots.push(slot);intern.set(key,slot);}
    return slot;
  }
  try{
    for(const d of graph.demands){
      if(d.node){consumers.push({lane:lanes.get(d.node)});continue;}
      let a=0,b=0;
      const env=new Map(d.fn.parameters.map(p=>[p.name,p.type==="ints"?d.deps[a++]:d.args[b++]])),
        names=new Set(env.keys()),observations=[];
      const binding=e=>{
        const v=nativeRegionScalarBinding(e,env,functions);
        if(typeof v!=="bigint"&&typeof v!=="boolean")declineStream();
        return v;
      };
      const collection=e=>{
        const n=e?.op==="var"?env.get(e.name):undefined;
        if(!n||typeof n!=="object"||!Number.isSafeInteger(n.length))declineStream();
        return n;
      };
      const reference=o=>{
        let name="gs_stream_"+observations.length;
        while(names.has(name))name+="_";
        names.add(name);observations.push({name,...o});
        return variable(name,o.type);
      };
      // Do not hoist a potentially expensive optional reduction out of
      // a lazy scalar branch. The ordinary evaluator keeps that demand.
      const root=streamExpression(d.fn.body,program,functions),
        mandatory=mapNativeExpressionGraph([root],(e,args)=>{
        const result=new Set(e.op==="fold"?[e]:[]);
        if(!args?.length)return result;
        for(const x of args[0])result.add(x);
        if(e.op==="if"){for(const x of args[1])if(args[2].has(x))result.add(x);}
        else if(e.op!=="and"&&e.op!=="or")for(const arg of args.slice(1))for(const x of arg)result.add(x);
        return result;
      })[0];
      const residual=mapNativeExpressionGraph([root],(e,args)=>{
        if(e.type==="ints")return undefined;
        if(!scalarType(e.type))declineStream();
        if(e.op==="ints_len")return int(collection(e.args[0]).length);
        if(e.op==="ints_get"){
          const node=collection(e.args[0]),index=binding(e.args[1]);
          if(typeof index!=="bigint")declineStream();
          if(index<0n||index>=BigInt(node.length))return literal(binding(e.args[2]));
          // Strict fallback is total and cheaply admitted even when unused.
          binding(e.args[2]);
          if(node.input)return literal(nativeSequenceAt(node.input.input,Number(index)));
          if(lanes.has(node))return reference({lane:lanes.get(node),index:Number(index),type:"int"});
          const slot=observe(JSON.stringify(["sample",node.id,String(index)]),{kind:"sample",node,index,seed:0n,type:"int"});
          return reference({slot:slot.slot,type:"int"});
        }
        if(e.op==="fold"){
          if(!mandatory.has(e))declineStream();
          const node=collection(e.args[0]),step=functions.get(e.callee),seed=binding(e.args[1]),
            captures=e.args.slice(2).map(a=>a.type==="ints"?collection(a):binding(a));
          if(!step||!nativeFunctionTotal(program,step.name)||step.requires.length||
            step.parameters[0]?.type!==e.type||step.resultType!==e.type||
            step.parameters[1]?.type!=="int"||step.parameters[2]?.type!=="int"||
            step.parameters.slice(3).some(p=>p.type!=="ints"&&!scalarType(p.type)))declineStream();
          if(!node.length)return literal(seed);
          const slot=observe(JSON.stringify(["fold",node.id,step.name,scalarKey(seed),
            captures.map((v,i)=>step.parameters[i+3].type==="ints"?["node",v.id]:scalarKey(v))]),
            {kind:"fold",node,step,seed,captures,type:e.type});
          return reference({slot:slot.slot,type:e.type});
        }
        if(args?.some(a=>!a)||e.op==="var"&&typeof env.get(e.name)==="object")declineStream();
        return args?{...e,args}:e;
      })[0];
      consumers.push({residual,env,observations});
    }
    if(slots.length>64)return;
    return {slots,consumers,functions,roots:[...outputs,...slots.flatMap(s=>[s.node,
      ...(s.captures??[]).filter((v,i)=>s.step.parameters[i+3].type==="ints")])],
      reductionIterations:slots.reduce((n,s)=>n+(s.kind==="fold"?BigInt(s.node.length):0n),0n)};
  }catch(error){if(!(error instanceof UnsupportedStream))throw error;}
}

// Derive a scalar recurrence over a complete pointwise version graph.
// A raw source is a distinct indeterminate, not an assumed constant.
// Prefix boundaries partition the traversal into exact intervals where
// every counted update either applies once or is the identity.
const algebraicPlans=new WeakMap();
function algebraicSlot(graph,slot,allowMoments,sourceProgram,metrics,resident=false){
  const admitted=value=>isAdmittedNativeSequence(value)||resident&&Object.isFrozen(value)&&(Array.isArray(value)||isNativePersistentSequence(value));
  const program=graph.executable,functions=new Map(program.functions.map(f=>[f.name,f])),
    length=slot.node.length,acc=variable("gs_acc"),clock=variable("gs_index");
  if(slot.kind==="fold"&&slot.type!=="int")return;
  const integerCaptures=slot.kind==="fold"&&slot.step.parameters.slice(3).every(p=>p.type==="int");
  if(integerCaptures){
    const recurrence=countedFoldRecurrence(slot.step);
    if(recurrence)return {intervals:[{start:0,end:length,recurrence,step:slot.step,
      captures:slot.captures,ignoreValue:true}],stages:0,raw:[]};
  }
  const roots=[slot.node,...(slot.captures??[]).filter((v,i)=>slot.step.parameters[i+3].type==="ints")],
    seen=new Set(),descriptions=new Map(),pending=roots.slice();
  while(pending.length){
    const n=pending.pop();
    if(seen.has(n))continue;seen.add(n);
    if(seen.size>64)return;
    if(n.input)continue;
    const d=describe(program,n,functions);
    if(!d)return;
    descriptions.set(n,d);pending.push(...d.deps);
  }
  if(slot.kind==="fold"&&!nativeScalarRegionTerm(program,slot.step))return;
  const nodes=graph.nodes.filter(n=>seen.has(n)),inputs=nodes.filter(n=>n.input),
    intervals=[],coordinates=[],rawVariables=[],raw=[],rawIds=new Map(),
    inputIds=new Map(inputs.map((n,i)=>[n,i]));
  const params=[parameter(acc.name),parameter(clock.name)];
  // Plans contain only symbolic expressions and exact scalar bindings.
  // Raw source identities are represented by local coordinates; attach
  // today's admitted arrays after lookup, never retain them in a plan.
  const ids=new Map(nodes.map((n,i)=>[n,i])),
    captureKey=(v,type)=>type==="ints"?["region",ids.get(v)]:scalarKey(v),
    key=JSON.stringify([allowMoments,length,slot.kind,ids.get(slot.node),slot.step?.name,
      slot.index===undefined?null:String(slot.index),
      (slot.captures??[]).map((v,i)=>captureKey(v,slot.step.parameters[i+3].type)),
      nodes.map(n=>{
        if(n.input)return ["input",n.length];
        const d=descriptions.get(n);
        return [d.law.step.name,d.law.map,n.length,String(d.active),ids.get(d.deps[0]),
          d.captures.map((v,i)=>captureKey(v,d.law.captures[i].type))];
      })]);
  let cache=algebraicPlans.get(sourceProgram);
  if(!cache){cache=new Map();algebraicPlans.set(sourceProgram,cache);}
  const cached=cache.get(key);
  if(cached){
    const raw=cached.coordinates.map(([i])=>inputs[i]);
    if(cached.intervals.some(p=>p.moment&&p.sources.some(i=>!admitted(raw[i].input.input))))return;
    cache.delete(key);cache.set(key,cached);metrics.planHits++;
    return {...cached,raw};
  }
  // Symbolic demand is indexed by (version, affine coordinate), not just
  // the version. Discover the next exact domain or active-prefix
  // boundary while expanding immutable reads through the producer DAG.
  // No arbitrary gather or evolving-state read is assumed affine.
  let work=0;
  const tick=()=>{if(++work>8192)declineStream();};
  const identity=[1n,0n],position=([slope,intercept],row)=>slope*row+intercept,
    coordinateKey=(node,index)=>node.id+":"+index[0]+":"+index[1];
  function rawCell(node,index){
    const key=coordinateKey(node,index);
    if(!rawIds.has(key)){
      if(coordinates.length>=64)declineStream();
      rawIds.set(key,coordinates.length);coordinates.push([inputIds.get(node),...index]);
      const v=variable("gs_raw_"+rawVariables.length);
      rawVariables.push(v);raw.push(node);params.push(parameter(v.name));
    }
    return rawVariables[rawIds.get(key)];
  }
  const first=slot.kind==="sample"?Number(slot.index):0,
    last=slot.kind==="sample"?first+1:length;
  for(let start=first;start<last;){
    if(intervals.length>=32)return;
    let end=last;
    const cells=new Map(),origin=BigInt(start);
    // Every affine index is monotone (or constant). Partition at the
    // first row where a half-open domain predicate changes truth value.
    // Derive the boundary in exact integers, including reverse strides.
    function boundary(index,threshold){
      const [slope]=index,at=position(index,origin);
      let delta;
      if(slope>0n&&at<threshold)delta=(threshold-at+slope-1n)/slope;
      else if(slope<0n&&at>=threshold)delta=(at-threshold)/(-slope)+1n;
      if(delta!==undefined&&origin+delta<BigInt(end))end=Number(origin+delta);
    }
    function coordinate(index){
      const [slope]=index,c=position(index,origin);
      if(!slope)return int(c);
      const term=slope===1n?clock:op("mul","int",clock,int(slope));
      return c?op("add","int",term,int(c)):term;
    }
    function affineIndex(expression){
      const expanded=streamExpression(expression,program,functions,true);
      const seen=new Set(),todo=[expanded];
      while(todo.length){
        const e=todo.pop();if(seen.has(e))continue;seen.add(e);tick();
        if(e.op==="var"&&e.name!==clock.name)declineStream();
        todo.push(...(e.args??[]));
      }
      const terms=recurrencePolynomialTerms(expanded,[parameter(clock.name)]);
      if(!terms)declineStream();
      let constant=0n,coefficient=0n;
      for(const t of terms){
        if(!t.powers.length)constant=t.coefficient;
        else if(t.powers.length===2&&t.powers[0]===0&&t.powers[1]===1)coefficient=t.coefficient;
        else declineStream();
      }
      return [coefficient,constant-coefficient*origin];
    }
    function read(node,index,fallback){
      const at=position(index,origin),length=BigInt(node.length);
      boundary(index,0n);boundary(index,length);
      return at<0n||at>=length?fallback:cell(node,index);
    }
    function transform(step,bindings,arrays,state){
      return mapNativeExpressionGraph([step.body],(e,children)=>{
        tick();
        if(e.op==="var"){
          if(!bindings.has(e.name))declineStream();
          return bindings.get(e.name);
        }
        if(e.op==="ints_get"||e.op==="ints_len"){
          const node=arrays.get(e.args[0].name);
          if(!node)declineStream();
          return e.op==="ints_len"?int(node.length):read(node,affineIndex(children[1]),children[2]);
        }
        if(state&&e.op==="ints_set")return children[2];
        if(state&&e.op==="if"&&e.type==="ints")return op("if","int",...children);
        return children?{...e,args:children}:e;
      })[0];
    }
    function cell(node,index){
      tick();
      const key=coordinateKey(node,index);
      if(cells.has(key))return cells.get(key);
      let body;
      if(node.input)body=rawCell(node,index);
      else{
        const d=descriptions.get(node);if(!d)declineStream();
        const base=d.deps[0],at=position(index,origin);
        boundary(index,d.active);
        if(at>=d.active)body=cell(base,index);
        else{
          const step=d.law.step,prior=cell(base,index),
            bindings=new Map([[step.parameters[0].name,prior],[step.parameters[1].name,coordinate(index)]]),
            arrays=new Map();
          if(!d.law.map)arrays.set(step.parameters[0].name,base);
          for(let i=0;i<d.captures.length;i++){
            const p=step.parameters[i+2],v=d.captures[i];
            if(p.type==="ints"){arrays.set(p.name,v);bindings.set(p.name,int(0));}
            else bindings.set(p.name,literal(v));
          }
          body=transform(step,bindings,arrays,!d.law.map);
        }
      }
      cells.set(key,body);return body;
    }
    let body=read(slot.node,identity,int(0));
    if(slot.kind==="fold"){
      const step=slot.step,bindings=new Map([[step.parameters[0].name,acc],[step.parameters[1].name,body],
        [step.parameters[2].name,coordinate(identity)]]),arrays=new Map();
      for(let i=0;i<slot.captures.length;i++){
        const p=step.parameters[i+3],v=slot.captures[i];
        if(p.type==="ints"){arrays.set(p.name,v);bindings.set(p.name,int(0));}
        else bindings.set(p.name,literal(v));
      }
      body=transform(step,bindings,arrays,false);
    }
    body=streamExpression(body,program,functions,true);
    const compact=nativeExpressionGraphStats(encodeNativeExpressionGraph([body]));
    if(compact.nodes>1024||compact.depth>192)return;
    // The canonical polynomial basis is also used by the recurrence
    // checker. Cancellation must be an exact identity for arbitrary
    // source cells, rather than an observation about today's input.
    const terms=recurrencePolynomialTerms(body,params);
    if(terms)body=termExpression(terms,params.map(p=>p.name));
    const used=new Set(),visited=new Set(),todo=[body];
    while(todo.length){
      const e=todo.pop();if(visited.has(e))continue;visited.add(e);
      if(e.op==="var")used.add(e.name);
      todo.push(...(e.args??[]));
    }
    const dependencies=rawVariables.flatMap((v,i)=>used.has(v.name)?[i]:[]);
    if(slot.kind==="sample"){
      intervals.push({start,end,body,dependencies});start=end;continue;
    }
    const step={parameters:[parameter(acc.name),parameter(clock.name)],resultType:"int",requires:[],ensures:[],body};
    if(!dependencies.length){
      const recurrence=countedRecurrence(step);
      if(!recurrence)return;
      intervals.push({start,end,step,recurrence,captures:[]});
    }else if(allowMoments&&terms){
      if(dependencies.some(i=>!admitted(raw[i].input.input)))return;
      const momentStep={...step,parameters:[...step.parameters,...dependencies.map(i=>parameter(rawVariables[i].name))]},
        moment=specializeNativeJointMoments(momentStep,(e,env)=>evaluateNative(e,env));
      if(!moment)return;
      intervals.push({start,end,moment,sources:dependencies});
    }else return;
    start=end;
  }
  const plan={intervals,rawVariables,coordinates,stages:descriptions.size};
  while(cache.size>=64)cache.delete(cache.keys().next().value);
  cache.set(key,plan);metrics.planBuilds++;
  return {...plan,raw};
}

function executeAlgebraicSlot(slot,plan,moments,metrics){
  let state=slot.seed;
  for(const part of plan.intervals){
    const count=BigInt(part.end-part.start);
    if(part.moment){
      state+=part.moment.result(moments.get(part),part.end-part.start);
      metrics.momentIntervals++;
    }else if(part.recurrence){
      const r=part.recurrence,f=part.step;
      state=evaluateNativeCountedRecurrence(count,state,part.captures,r,(a,i,...captures)=>{
        const args=part.ignoreValue?[a,0n,i,...captures]:[a,i,...captures];
        return evaluateNative(f.body,new Map(f.parameters.map((p,j)=>[p.name,args[j]])));
      },metrics);
      metrics.closedIntervals++;
    }else{
      const env=new Map([["gs_index",0n]]);
      for(const i of part.dependencies){
        const [,slope,intercept]=plan.coordinates[i];
        env.set(plan.rawVariables[i].name,nativeSequenceAt(plan.raw[i].input.input,Number(slope*BigInt(part.start)+intercept)));metrics.sourceReads++;
      }
      state=evaluateNative(part.body,env);
    }
  }
  return state;
}

// Share the stream's observation descriptors with exact symbolic
// execution. Closed consumers can disappear before machine planning;
// data-dependent moment summaries are worthwhile for scalar-only demand,
// not for rows which must already be materialized by another consumer.
const foldDemand=new WeakMap();
function hasFoldDemand(fn){
  if(foldDemand.has(fn))return foldDemand.get(fn);
  let result=false;
  const seen=new Set(),pending=[fn.body];
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
    if(e.op==="fold"){result=true;break;}
    pending.push(...(e.args??[]));
  }
  foldDemand.set(fn,result);return result;
}
export function prepareNativeAlgebraicGraph(graph,{resources,sourceProgram=graph.executable,blockSummary}={}){
  if(!graph.demands.some(d=>d.fn&&hasFoldDemand(d.fn)))return;
  const outputs=[...new Set(graph.demands.filter(d=>d.node).map(d=>d.node))];
  const stream=streamConsumers(graph,outputs);
  if(!stream?.slots.some(s=>s.kind==="fold"))return;
  const metrics={closedReductions:0,momentReductions:0,samples:0,closedIntervals:0,momentIntervals:0,
    momentHits:0,momentBuilds:0,momentShares:0,momentRows:0,momentPasses:0,momentSweeps:0,jointMomentBuilds:0,planHits:0,planBuilds:0,sourceReads:0,eliminatedReductionIterations:"0"};
  let eliminated=0n;
  const solved=new Map(),remaining=[],renumber=new Map(),plans=new Map(),
    requests=[],parts=[];
  // Admit all symbolic candidates before reading any numeric moments.
  // Missing monomials across overlapping intervals share a boundary
  // sweep, including different coordinates and local index origins.
  for(const slot of stream.slots){
    let plan;
    const trial={...metrics};
    try{plan=algebraicSlot(graph,slot,!outputs.length,sourceProgram,trial,!!blockSummary);}
    catch(error){if(!(error instanceof UnsupportedStream)&&!(error instanceof RangeError))throw error;}
    if(!plan)continue;
    Object.assign(metrics,trial);plans.set(slot,plan);
    for(const part of plan.intervals)if(part.moment){
      parts.push({slot,part});
      requests.push({sources:part.sources.map(i=>plan.raw[i].input.input),
        start:part.start,end:part.end,
        origins:part.sources.map(i=>{const [,slope,intercept]=plan.coordinates[i];return Number(slope*BigInt(part.start)+intercept);}),
        strides:part.sources.map(i=>part.end-part.start===1?0:Number(plan.coordinates[i][1])),
        families:part.moment.families});
    }
  }
  const moments=new Map();
  try{
    const values=evaluateNativeMomentBatch(requests,{resources,metrics,blockSummary});
    for(let i=0;i<parts.length;i++){
      const {slot,part}=parts[i];
      if(!moments.has(slot))moments.set(slot,new Map());
      moments.get(slot).set(part,values[i]);
    }
  }catch(error){
    if(!(error instanceof RangeError))throw error;
    return;
  }
  for(const slot of stream.slots){
    let plan=plans.get(slot),value;
    const trial={...metrics};
    try{if(plan)value=executeAlgebraicSlot(slot,plan,moments.get(slot),trial);}
    catch(error){
      if(!(error instanceof UnsupportedStream)&&!(error instanceof RangeError))throw error;
      plan=undefined;
    }
    if(plan){
      Object.assign(metrics,trial);
      solved.set(slot.slot,value);
      if(slot.kind==="sample")metrics.samples++;
      else{
        if(plan.intervals.some(p=>p.moment))metrics.momentReductions++;
        else metrics.closedReductions++;
        eliminated+=BigInt(slot.node.length);
      }
    }else{
      renumber.set(slot.slot,remaining.length);remaining.push({...slot,slot:remaining.length});
    }
  }
  if(!metrics.closedReductions&&!metrics.momentReductions)return;
  metrics.eliminatedReductionIterations=String(eliminated);
  const consumers=stream.consumers.map(c=>c.lane!==undefined?c:{...c,observations:c.observations.map(o=>
    o.slot===undefined?o:solved.has(o.slot)?{...o,exact:solved.get(o.slot)}:{...o,slot:renumber.get(o.slot)})}),
    next={...stream,consumers,slots:remaining,algebraic:metrics,
      roots:[...outputs,...remaining.flatMap(s=>[s.node,...(s.captures??[]).filter((v,i)=>s.step.parameters[i+3].type==="ints")])],
      reductionIterations:remaining.reduce((n,s)=>n+(s.kind==="fold"?BigInt(s.node.length):0n),0n)};
  return {stream:next,outputs,metrics,
    ...(!outputs.length&&!remaining.length?{values:finishNativeFanoutConsumers(next,[],[])}:{})};
}

// Identify actual joint collection work, not merely a function with
// two collection parameters. Independent unary reductions retain the
// existing resident evaluator and its sparse single-source deltas.
const residentCandidates=new WeakMap();
export function nativeJointMomentCandidate(program,fn){
  if(!fn||!["int","bool"].includes(fn.resultType)||!fn.parameters.some(p=>p.type==="ints")||
    !nativeFunctionTotal(program,fn.name))return false;
  let cache=residentCandidates.get(program);
  if(!cache){cache=new Map();residentCandidates.set(program,cache);}
  if(cache.has(fn.name))return cache.get(fn.name);
  const functions=new Map(program.functions.map(f=>[f.name,f])),
    pending=[fn],visited=new Set();
  let fold=false,mixed=false;
  while(pending.length){
    const f=pending.pop();if(!f||visited.has(f))continue;visited.add(f);
    const nodes=[f.body],seen=new Set();
    while(nodes.length){
      const e=nodes.pop();if(seen.has(e))continue;seen.add(e);
      if(e.op==="fold")fold=true;
      if(["fold","iterate","map_ints"].includes(e.op)&&
        e.args.slice(e.op==="map_ints"?1:2).some(a=>a.type==="ints"))mixed=true;
      if(e.callee)pending.push(functions.get(e.callee));
      if(e.args)nodes.push(...e.args);
    }
  }
  const result=fold&&mixed;cache.set(fn.name,result);return result;
}

// Resident bindings already own immutable typed values. Admit an
// algebraic graph without the physical-stage profitability threshold;
// direct reductions need no synthetic producer or array snapshot.
// A multi-source demand is the new route; ordinary unary and opaque
// state transitions keep their existing incremental evaluator.
export function tryNativeResidentAlgebraicGraph(program,rows,{blockSummary}={}){
  if(!blockSummary||!rows.length||!rows.some(({fn})=>nativeJointMomentCandidate(program,fn)))return;
  const snapshots=new WeakMap(),snapshot=input=>{
    if(!Object.isFrozen(input)||!(Array.isArray(input)||isNativePersistentSequence(input)))return;
    let source=snapshots.get(input);
    if(!source){source={input};snapshots.set(input,source);}
    return source;
  };
  const graph=prepareNativeMultiGraph(program,rows,{snapshot,allowPointwise:true,algebraicOnly:true,
    admitScalar:(v,t)=>t==="int"?typeof v==="bigint":t==="bool"&&typeof v==="boolean"});
  if(!graph)return;
  const result=prepareNativeAlgebraicGraph(graph,{sourceProgram:program,blockSummary});
  if(!result)return;
  if(result.values)return {values:result.values,metrics:result.metrics};
  // Retain exact answers for solved consumers without making other
  // requests give up their original evaluator or its observation trace.
  const values=new Map();
  for(let i=0;i<result.stream.consumers.length;i++){
    const c=result.stream.consumers[i];
    if(c.lane!==undefined||c.observations.some(o=>!Object.hasOwn(o,"exact")))continue;
    values.set(i,finishNativeFanoutConsumers({...result.stream,consumers:[c]},[],[])[0]);
  }
  if(values.size)return {partial:values,metrics:result.metrics};
}

export function finishNativeFanoutConsumers(fanout,arrays,slots){
  const memo=new Map();
  return fanout.consumers.map(c=>{
    if(c.lane!==undefined)return arrays[c.lane];
    const env=new Map(c.env);
    for(const o of c.observations){
      const v=Object.hasOwn(o,"exact")?o.exact:o.lane===undefined?slots[o.slot]:arrays[o.lane][o.index];
      env.set(o.name,o.type==="bool"?typeof v==="boolean"?v:v!==0n:v);
    }
    return evaluateNative(c.residual,env,fanout.functions,memo);
  });
}

// Fuse the complete demanded pointwise subgraph, rather than one
// predecessor chain. The scalar DAG for one row is shared across every
// output field. A tile owns a compact planar vector of final results;
// raw source regions remain read-only and keep their own lengths.
export function prepareNativeFanoutGraph(graph,algebraic){
  const outputs=algebraic?.outputs??[...new Set(graph.demands.filter(d=>d.node).map(d=>d.node))],
    stream=algebraic?.stream??streamConsumers(graph,outputs);
  if(!stream)return;
  const length=outputs[0]?.length??stream.roots.find(n=>!n.input)?.length??stream.roots[0]?.length,
    {slots,roots,reductionIterations}=stream;
  if(outputs.length>32||!length||outputs.some(n=>n.length!==length)||
    slots.some(s=>s.node.length>length)||(!outputs.length&&!reductionIterations)||
    outputs.length<2&&!slots.length&&graph.demands.every(d=>d.node)||
    length*Math.max(1,outputs.length+slots.length)<4096)return;
  const program=graph.executable,functions=stream.functions,
    descriptions=new Map(),reachable=new Set(),uses=new Map(),pending=roots.slice();
  const use=n=>uses.set(n,(uses.get(n)??0)+1);
  for(const n of roots)use(n);
  let sourceIterations=0n;
  while(pending.length){
    const n=pending.pop();if(reachable.has(n))continue;
    reachable.add(n);
    if(n.input)continue;
    if(!n.fn||n.length!==length||descriptions.size>=64)return;
    const d=describe(program,n,functions);
    if(!d)return;
    const scalarCaptures=new Set();
    for(let i=0;i<d.captures.length;i++){
      if(d.law.captures[i].type!=="ints")continue;
      const dep=d.captures[i];
      if(dep.input)continue;
      if(dep.length!==length||!localCapture(d.law.step,i))return;
      scalarCaptures.add(i);
    }
    descriptions.set(n,{...d,scalarCaptures});
    sourceIterations+=d.count>0n?d.count:0n;
    for(const dep of d.deps){use(dep);pending.push(dep);}
  }
  if(!descriptions.size||sourceIterations+reductionIterations<BigInt(length)||
    !stream.algebraic&&!reductionIterations&&![...uses.values()].some(n=>n>1))return;
  const nodes=graph.nodes.filter(n=>reachable.has(n)),inputs=nodes.filter(n=>n.input),
    stages=nodes.filter(n=>!n.input),ids=new Map(nodes.map((n,i)=>[n,i])),
    inputParams=inputs.map((_,i)=>parameter("r"+i,"ints")),
    raw=new Map(inputs.map((n,i)=>[n,variable(inputParams[i].name,"ints")])),
    parameters=[],actual=[],bindings=new Map(),scalarBindings=new Map();
  function capture(type,value){
    const key=typeof value+":"+String(value);
    if(scalarBindings.has(key))return scalarBindings.get(key);
    const p=parameter("p"+parameters.length,type),v=variable(p.name,type);
    parameters.push(p);actual.push(value);scalarBindings.set(key,v);
    return v;
  }
  for(const n of stages){
    const d=descriptions.get(n),args=[];
    if(!d.complete)args.push({value:capture("int",d.active)});
    for(let i=0;i<d.captures.length;i++){
      const v=d.captures[i],type=d.law.captures[i].type;
      args.push(type!=="ints"?{value:capture(type,v)}:d.scalarCaptures.has(i)?{node:v}:{value:raw.get(v)});
    }
    bindings.set(n,args);
  }
  // Ordered folds may capture raw regions, or consume same-index values
  // of derived versions. The latter uses the same structural locality
  // witness as a normal pointwise transition.
  const foldLocal=new Map();
  for(const s of slots)if(s.kind==="fold"){
    const local=new Set();
    for(let i=0;i<s.captures.length;i++){
      if(s.step.parameters[i+3].type!=="ints"||s.captures[i].input)continue;
      if(s.captures[i].length!==length||!nativeScalarRegionTerm(program,s.step)||
        !localCapture(s.step,i,3,2))return;
      local.add(i);
    }
    foldLocal.set(s,local);
  }
  const slotBindings=slots.map(s=>s.kind==="sample"?{index:capture("int",s.index)}:{
    args:s.captures.map((v,i)=>{
      const type=s.step.parameters[i+3].type;
      return type!=="ints"?{value:capture(type,v)}:foldLocal.get(s).has(i)?{node:v}:{value:raw.get(v)};
    }),
    extent:s.node.length===length?undefined:capture("int",BigInt(s.node.length))});
  const shape=JSON.stringify(["fanout",inputs.map(n=>ids.get(n)),stages.map(n=>{
    const d=descriptions.get(n);
    return [ids.get(n),d.law.step.name,d.law.map,d.complete,ids.get(d.deps[0]),[...d.scalarCaptures],
      bindings.get(n).map(a=>a.node?["node",ids.get(a.node)]:["var",a.value.name,a.value.type])];
  }),outputs.map(n=>ids.get(n)),slots.map((s,i)=>{
    const b=slotBindings[i];
    return [s.kind,s.type,ids.get(s.node),s.step?.name,b.index?.name,
      b.args?.map(a=>a.node?["node",ids.get(a.node)]:["var",a.value.name,a.value.type]),b.extent?.name];
  })]);
  const registry=declarations(program),absorbed=new Set();
  for(const [n,d] of descriptions){
    const parent=d.deps[0];
    if(uses.get(parent)===1&&descriptions.has(parent))absorbed.add(parent);
  }
  const {fn,algebraicChains}=registry.template(shape,()=>{
    const define=registry.define,owner=parameter("out","ints"),clock=parameter("j"),
      offset=parameter("offset"),count=parameter("count"),pitch=parameter("pitch"),size=parameter("length"),
      ov=variable("out","ints"),j=variable("j"),ix=op("add","int",variable("offset"),j),
      len=variable("length"),pv=variable("pitch"),values=new Map();
    function value(n){
      if(!values.has(n))values.set(n,op("ints_get","int",raw.get(n),ix,int(0)));
      return values.get(n);
    }
    let algebraicChains=0;
    for(const n of stages){
      if(absorbed.has(n))continue;
      const chain=[n];let base=descriptions.get(n).deps[0];
      while(absorbed.has(base)){
        chain.push(base);base=descriptions.get(base).deps[0];
      }
      chain.reverse();
      const applications=chain.map(node=>{
        const d=descriptions.get(node);
        return {fn:cellFunction(d,define,d.scalarCaptures),
          args:bindings.get(node).map(a=>a.node?value(a.node):a.value)};
      });
      const initial=value(base),composed=composeArithmetic(applications,initial,ix,len);
      let result=initial;
      if(composed){result=composed.value;if(composed.optimized)algebraicChains++;}
      else for(const {fn,args} of applications)result=call(fn,"int",result,ix,len,...args);
      values.set(n,result);
    }
    // All values in this update chain are read from the immutable
    // inputs. The record backend's common-expression scope binds each
    // shared scalar before stores, independent of output order.
    let body=ov;
    for(let lane=0;lane<outputs.length;lane++){
      const position=lane?op("add","int",j,op("mul","int",pv,int(lane))):j;
      body=op("ints_set","ints",body,position,value(outputs[lane]));
    }
    for(let i=0;i<slots.length;i++){
      const s=slots[i],b=slotBindings[i],position=op("add","int",op("mul","int",pv,int(outputs.length)),int(i)),
        previous=op("ints_get","int",ov,position,int(0)),cell=value(s.node);
      let next;
      if(s.kind==="sample")next=op("if","int",op("eq","bool",ix,b.index),cell,previous);
      else{
        const state=s.type==="bool"?op("ne","bool",previous,int(0)):previous,
          local=foldLocal.get(s),captures=b.args.map(a=>a.node?value(a.node):a.value);
        let step=s.step,extra=[];
        if(local.size){
          const names=new Set([...local].map(i=>step.parameters[i+3].name)),
            lengthName=step.parameters.some(p=>p.name==="gs_length")?"gs_length_":"gs_length";
          let name=lengthName;
          while(step.parameters.some(p=>p.name===name))name+="_";
          const body=mapNativeExpressionGraph([step.body],(e,args)=>{
            if(e.op==="var"&&names.has(e.name))return variable(e.name);
            if(e.op==="ints_get"&&names.has(e.args[0].name))return variable(e.args[0].name);
            if(e.op==="ints_len"&&names.has(e.args[0].name))return variable(name);
            return args?{...e,args}:e;
          })[0];
          step=define("fold_cell",[...step.parameters.map((p,i)=>local.has(i-3)?parameter(p.name):p),parameter(name)],
            s.type,body);
          extra=[len];
        }
        const result=call(step,s.type,state,cell,ix,...captures,...extra);
        next=s.type==="bool"?op("if","int",result,int(1),int(0)):result;
        if(b.extent)next=op("if","int",op("lt","bool",ix,b.extent),next,previous);
      }
      body=op("ints_set","ints",body,position,next);
    }
    const stepParams=[owner,clock,...inputParams,offset,pitch,size,...parameters],
      step=define("fanout_step",stepParams,"ints",body);
    return {fn:define("fanout",[owner,...inputParams,offset,count,pitch,size,...parameters],"ints",
      {op:"iterate",type:"ints",callee:step.name,args:[variable("count"),ov,...vars(inputParams),
        variable("offset"),pv,len,...vars(parameters)]}),algebraicChains};
  });
  const executable=registry.finish(),validated=executable.functions.find(f=>f.name===fn.name);
  return {executable,fn:validated,inputs,outputs,length,args:actual,
    consumers:stream.consumers,functions,slots,reductionIterations,algebraic:stream.algebraic,
    demandLanes:stream.consumers.map(c=>c.lane),
    sourceIterations:sourceIterations+reductionIterations,stages:stages.length,
    sharedVersions:stages.filter(n=>uses.get(n)>1).length,
    algebraicChains,logicalLengths:nodes.map(n=>n.length),sharedStages:graph.sharedStages,avoidedIterations:graph.avoidedIterations,
    scalarCaptureEdges:[...descriptions.values()].reduce((n,d)=>n+d.scalarCaptures.size,0)+
      [...foldLocal.values()].reduce((n,s)=>n+s.size,0)};
}

// --- Merged from src/native-dense-fusion.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Demand projection of independent indexed updates. The proof is
// structural: iteration i writes only cell i, and reads from the mutable
// state only that cell or its invariant length. Immutable captures may
// read any index. Hence a demanded cell needs at most one step per stage.

const caches=new WeakMap();
const scalarTypes=new Set(["int","bool"]);
const scalarOps=new Set(["var","literal","if","and","or","not","add","sub","mul","neg","eq","ne","lt","lte","gt","gte"]);
class Unsupported extends Error {}
const decline=()=>{throw new Unsupported();};
const _r12g1_variable=(e,name)=>e?.op==="var"&&e.name===name;

function context(program){
  let c=caches.get(program);
  if(!c){c={functions:new Map(program.functions.map(f=>[f.name,f])),stages:new Map(),steps:new Map(),candidates:new Map()};caches.set(program,c);}
  return c;
}
function scalarTerm(root,arrays,state,clock,functions){
  const scopes=[{root,arrays,state,clock}],checked=new Set();
  // Check each DAG node once per lexical scope. Scalar-only callees
  // cannot hide a mutable collection read.
  while(scopes.length){
    const scope=scopes.pop(),pending=[scope.root],seen=new Set();
    while(pending.length){
      const e=pending.pop();if(seen.has(e))continue;seen.add(e);
      if(!scalarTypes.has(e.type))return false;
      if(e.op==="ints_get"||e.op==="ints_len"){
        const a=e.args[0];
        if(a.op!=="var"||!scope.arrays.has(a.name))return false;
        if(e.op==="ints_get"&&a.name===scope.state&&!_r12g1_variable(e.args[1],scope.clock))return false;
        pending.push(...e.args.slice(1));continue;
      }
      if(e.op==="call"){
        const fn=functions.get(e.callee);
        if(!fn||fn.requires.length||fn.parameters.some(p=>!scalarTypes.has(p.type)))return false;
        if(!checked.has(fn)){checked.add(fn);scopes.push({root:fn.body,arrays:new Set()});}
      }else if(!scalarOps.has(e.op))return false;
      pending.push(...(e.args??[]));
    }
  }
  return true;
}
// The same scalar-region analysis is used when an ordered reduction
// turns a captured pointwise version into a current-cell operand.
export function nativeScalarRegionTerm(program,fn){
  return !!fn&&scalarTerm(fn.body,new Set(fn.parameters.filter(p=>p.type==="ints").map(p=>p.name)),
    undefined,undefined,context(program).functions);
}
function pointwiseStep(program,step,map){
  if(!step)return false;
  const c=context(program),key=step.name+":"+map;
  if(c.steps.has(key))return c.steps.get(key);
  let valid=false;
  if(!step.requires.length&&nativeFunctionTotal(program,step.name)&&
    step.parameters[0]?.type===(map?"int":"ints")&&step.parameters[1]?.type==="int"&&
    step.resultType===(map?"int":"ints")){
    const state=map?undefined:step.parameters[0].name,clock=step.parameters[1].name,
      arrays=new Set(step.parameters.filter(p=>p.type==="ints").map(p=>p.name));
    const scalar=v=>scalarTerm(v,arrays,state,clock,c.functions);
    function validUpdate(root){
      const pending=[root],seen=new Set();
      while(pending.length){
        const v=pending.pop();if(seen.has(v))continue;seen.add(v);
        if(_r12g1_variable(v,state))continue;
        if(v.op==="if"&&scalar(v.args[0])){pending.push(v.args[1],v.args[2]);continue;}
        if(v.op==="ints_set"&&_r12g1_variable(v.args[0],state)&&_r12g1_variable(v.args[1],clock)&&scalar(v.args[2]))continue;
        return false;
      }
      return true;
    }
    valid=map?scalar(step.body):validUpdate(step.body);
  }
  c.steps.set(key,valid);return valid;
}
export function nativePointwiseStage(program,fn){
  const c=context(program);
  if(c.stages.has(fn.name))return c.stages.get(fn.name);
  let plan;
  const e=fn.body,owner=fn.parameters.find(p=>p.type==="ints");
  if(owner&&fn.resultType==="ints"&&nativeFunctionTotal(program,fn.name)&&["iterate","map_ints"].includes(e.op)){
    const map=e.op==="map_ints",seed=e.args[map?0:1],step=c.functions.get(e.callee);
    if(_r12g1_variable(seed,owner.name)&&pointwiseStep(program,step,map)){
      const captures=e.args.slice(map?1:2),outerArrays=new Set(fn.parameters.filter(p=>p.type==="ints").map(p=>p.name));
      // The count and eager captures may only depend on scalar bindings
      // and invariant lengths, never on the evolving version.
      const geometry=v=>{
        if(v.type==="ints")return v.op==="var"&&outerArrays.has(v.name);
        if(v.op==="ints_len")return geometry(v.args[0]);
        return scalarTypes.has(v.type)&&scalarOps.has(v.op)&&(v.args??[]).every(geometry);
      };
      if(captures.every(geometry)&&(map||geometry(e.args[0])))
        plan={map,step,count:map?undefined:e.args[0],captures};
    }
  }
  c.stages.set(fn.name,plan??null);return plan;
}
export function nativePointwiseCandidate(program,fn){
  if(!fn||!["int","bool","ints"].includes(fn.resultType)||!fn.parameters.some(p=>p.type==="ints"))return false;
  const c=context(program);
  if(c.candidates.has(fn.name))return c.candidates.get(fn.name);
  let found=false,seen=new Set(),pending=[fn.name];
  if(nativeFunctionTotal(program,fn.name))while(pending.length){
    const name=pending.pop();if(seen.has(name))continue;seen.add(name);
    const f=c.functions.get(name),nodes=[f.body],visited=new Set();
    while(nodes.length){
      const e=nodes.pop();if(visited.has(e))continue;visited.add(e);
      if(e.type==="ints"&&["iterate","map_ints"].includes(e.op)&&
        pointwiseStep(program,c.functions.get(e.callee),e.op==="map_ints")){found=true;break;}
      nodes.push(...(e.args??[]));
    }
    if(found)break;
    pending.push(...nativeDependencies(f));
  }
  c.candidates.set(fn.name,found);return found;
}

// Exact scalar evaluation uses the canonical GS operators. Collection
// reads are demands on immutable graph nodes, not host arrays or guesses
// about an unmaterialized value. Failed cost admission publishes nothing.
export function executeNativePointwiseGraph(program,graph,{reserve=()=>true}={}){
  const prepared=new Map(),cache=new Map(),outputs=new Map(),original=context(program).functions;
  const functions=new Map(graph.executable.functions.map(f=>[f.name,f]));
  let steps=0,cells=0,cellHits=0,sourceReads=0,updates=0n,planned=0n,scheduled=0n;
  const tick=()=>{if(++steps>32768)decline();};
  const bind=(fn,deps,args)=>{
    let a=0,b=0;return new Map(fn.parameters.map(p=>[p.name,p.type==="ints"?deps[a++]:args[b++]]));
  };
  function scalar(e,env){
    tick();
    if(!scalarTypes.has(e.type))decline();
    if(e.op==="ints_len"||e.op==="ints_get"){
      const v=e.args[0],node=v.op==="var"?env.get(v.name):undefined;
      if(!node||typeof node!=="object"||!Number.isSafeInteger(node.length))decline();
      if(e.op==="ints_len")return BigInt(node.length);
      const i=scalar(e.args[1],env),fallback=scalar(e.args[2],env);
      return i>=0n&&i<BigInt(node.length)?cell(node,i):fallback;
    }
    if(e.op==="call"){
      const fn=functions.get(e.callee);
      if(!fn||fn.requires.length||!scalarTypes.has(fn.resultType))decline();
      const values=e.args.map(a=>{
        if(a.type!=="ints")return scalar(a,env);
        if(a.op!=="var")decline();
        const v=env.get(a.name);if(!v||typeof v!=="object")decline();return v;
      });
      return scalar(fn.body,new Map(fn.parameters.map((p,i)=>[p.name,values[i]])));
    }
    if(!scalarOps.has(e.op))decline();
    return evaluateNative(e,env,functions,new Map(),a=>scalar(a,env));
  }
  function stage(node){
    let p=prepared.get(node);
    if(p)return p;
    const law=nativePointwiseStage(original.has(node.fn.name)?program:graph.executable,node.fn);
    if(!law)decline();
    const env=bind(node.fn,node.deps,node.args),length=BigInt(node.length);
    const count=law.map?length:scalar(law.count,env);
    const captures=law.captures.map(e=>e.type==="ints"?env.get(e.name):scalar(e,env));
    // The number of writes is bounded by the intersection of the
    // counted iteration and the fixed-length region.
    const active=laws.storage_pointwise_extent(count,length);
    planned+=active;scheduled+=count>0n?count:0n;
    p={...law,count,active,captures};prepared.set(node,p);return p;
  }
  function cell(node,i){
    tick();
    if(node.input){sourceReads++;return node.input.input[Number(i)];}
    let values=cache.get(node);
    if(!values){values=new Map();cache.set(node,values);}
    if(values.has(i)){cellHits++;return values.get(i);}
    if(++cells>4096||cells%32===1&&!reserve(32*96))decline();
    const p=stage(node),base=node.deps[0];
    let value;
    if(i>=p.active)value=cell(base,i);
    else{
      const first=p.map?cell(base,i):base;
      const args=[first,i,...p.captures],env=new Map(p.step.parameters.map((p,j)=>[p.name,args[j]]));
      function update(e){
        tick();
        if(e.op==="var")return cell(base,i);
        if(e.op==="if")return update(e.args[scalar(e.args[0],env)?1:2]);
        return scalar(e.args[2],env);
      }
      updates++;value=p.map?scalar(p.step.body,env):update(p.step.body);
    }
    values.set(i,value);return value;
  }
  try{
    // Establish independence for every reachable producer even when
    // the scalar result only asks for length or an out-of-range cell.
    const seen=new Set(),pending=graph.demands.flatMap(d=>d.node?[d.node]:d.deps);
    while(pending.length){
      const n=pending.pop();if(seen.has(n))continue;seen.add(n);
      if(n.fn){stage(n);pending.push(...n.deps);}
    }
    if(scheduled<64n)return;
    const requested=new Set(graph.demands.filter(d=>d.node).map(d=>d.node));
    const outputCells=[...requested].reduce((sum,node)=>sum+node.length,0);
    // Dense outputs ordinarily use the faster linear machine path.
    // Exact cell materialization pays off when most counted iterations
    // provably cannot affect any output (including empty collections).
    if(outputCells>4096||BigInt(outputCells)*4n>scheduled)return;
    const values=graph.demands.map(d=>{
      if(!d.node)return scalar(d.fn.body,bind(d.fn,d.deps,d.args));
      if(!outputs.has(d.node)){
        const result=[];
        for(let i=0;i<d.node.length;i++)result.push(cell(d.node,BigInt(i)));
        outputs.set(d.node,Object.freeze(result));
      }
      return outputs.get(d.node);
    });
    // Do not trade an efficient dense loop for thousands of individual
    // graph traversals. This is a cost cut, not a semantic restriction.
    if(updates*4n>scheduled)return;
    return {values,execution:{stages:prepared.size,uniqueCells:cells,cellHits,sourceReads,
      evaluatedUpdates:String(updates),eliminatedUpdates:String(planned-updates),plannedUpdates:String(planned),
      eliminatedIterations:String(scheduled-updates),scheduledIterations:String(scheduled),scalarSteps:steps,
      materializedElements:outputCells,collectionOutputs:graph.demands.filter(d=>d.node).length}};
  }catch(error){if(!(error instanceof Unsupported)&&!(error instanceof RangeError))throw error;}
}

// --- Merged from src/native-read-observation.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Exact observations of one immutable integer sequence. The interpreter
// owns when these operators are actually reached; this algebra owns only
// the facts needed to reuse their results. No old sequence is retained.

// Walk only structural value edges. An integer array is an opaque leaf;
// a recognized capability can terminate the descent at any depth.
// The iterator stack bounds temporary traversal memory by nesting depth.
export function visitNativeValueObjects(value,visit){
  if(!value||typeof value!=="object")return;
  const seen=new WeakSet(),stack=[];
  function enter(v){
    if(!v||typeof v!=="object"||seen.has(v))return;
    seen.add(v);
    if(visit(v)===false||isNativeSequence(v))return;
    const type=nativeGenericSequenceType(v),element=type?nativeSequenceElementType(type):undefined;
    // A homogeneous scalar collection cannot contain a structural
    // source capability. Its type proves that without visiting cells.
    if(element==="int"||element==="bool"||element==="text")return;
    const values=type?v.values:nativeRecordValueObject(v)?Object.values(v):undefined;
    if(values?.length)stack.push(values[Symbol.iterator]());
  }
  enter(value);
  while(stack.length){
    const next=stack.at(-1).next();
    if(next.done)stack.pop();else enter(next.value);
  }
}


export function createNativeSequenceObservations({maxBytes=64*1024,valueBytes,onCollapse,onCheck}={}){
  const bytes=valueBytes??(value=>typeof value==="bigint"?32+Math.ceil(value.toString(16).length/2):8);
  function create(){return {whole:false,length:undefined,points:new Map(),bytes:96};}
  function whole(trace,collapsed=false){
    if(trace.whole)return;
    trace.whole=true;trace.length=undefined;trace.points.clear();trace.bytes=96;
    if(collapsed)onCollapse?.();
  }
  function point(trace,index,value){
    if(trace.whole||trace.points.has(index))return;
    const size=48+(typeof index==="string"?2*index.length:0)+bytes(value,typeof maxBytes==="function"?maxBytes():maxBytes);
    if(trace.bytes+size>(typeof maxBytes==="function"?maxBytes():maxBytes)){whole(trace,true);return;}
    trace.points.set(index,value);trace.bytes+=size;
  }
  function merge(target,source){
    if(!target||!source||target.whole)return;
    if(source.whole){whole(target);return;}
    if(source.length!==undefined)target.length=source.length;
    for(const [index,value] of source.points){
      point(target,index,value);
      if(target.whole)break;
    }
  }
  function valid(trace,sequence){
    if(trace.whole||!isNativeSequence(sequence)&&!nativeGenericSequenceType(sequence))return false;
    if(trace.length!==undefined){
      onCheck?.();
      if(nativeCollectionLength(sequence)!==trace.length)return false;
    }
    for(const [index,value] of trace.points){
      onCheck?.();
      if(!nativeEqual(nativeCollectionAt(sequence,index),value))return false;
    }
    return true;
  }
  // The scalar evaluator can pass the exact result of the physical
  // lookup, including absence. Recording it does not read the cell again.
  function observePoint(trace,index,value){
    if(trace.whole)return "whole";
    if(Number.isSafeInteger(index)&&index>=0&&index<4294967295){
      point(trace,index,value);return trace.whole?"whole":index;
    }
  }
  function observeKey(trace,key,value){
    trace.keyed=true;point(trace,key,value);return trace.whole?"whole":key;
  }
  function observeLength(trace,length){
    if(trace.whole)return "whole";
    trace.length=length;return "length";
  }
  function observe(trace,sequence,op,values,pointValue=v=>v){
    if(trace.whole)return "whole";
    if((op==="ints_len"||op==="seq_len")&&values[0]===sequence)return observeLength(trace,nativeCollectionLength(sequence));
    if((op==="ints_get"||op==="seq_get")&&values[0]===sequence){
      const index=Number(values[1]);
      // Outside the representable domain, fallback is independent of
      // every possible revision. Inside it, absence is an exact fact.
      if(Number.isSafeInteger(index)&&index>=0&&index<4294967295){
        if(!trace.points.has(index))point(trace,index,pointValue(nativeCollectionAt(sequence,index)));
        return trace.whole?"whole":index;
      }
      return;
    }
    if(values.includes(sequence)){whole(trace);return "whole";}
  }
  return Object.freeze({create,whole,merge,valid,observe,observePoint,observeKey,observeLength});
}

// Lower the already expanded, total typed scalar graph once to
// positional continuations. This is a transitional host execution plan,
// not a second arithmetic language: strict/lazy operators are the
// generated GS semantic kernel. Collection reads preserve eager index
// and fallback evaluation and report the exact physical value once.
// The occurrence budget bounds expanded execution of shared subtrees;
// complex graphs remain on the ordinary evaluator.
export function compileNativeObservedTerm(root,parameters,resolveLeaf){
  const slots=new Map(parameters.map((p,i)=>[p.name,i])),plans=new Map();
  let work=0;
  function lower(e,depth=0){
    if(depth>128||++work>2048)return;
    if(plans.has(e))return plans.get(e);
    let run=resolveLeaf?.(e),cost=1;
    if(run){
      const plan={run,cost};plans.set(e,plan);return plan;
    }
    if(e.op==="literal"&&["int","bool"].includes(e.type)){
      const v=e.type==="int"?BigInt(e.value):e.value;run=()=>v;
    }else if(e.op==="var"&&slots.has(e.name)){
      const i=slots.get(e.name);run=state=>state[i];
    }else{
      const children=(e.args??[]).map(a=>lower(a,depth+1));
      if(children.some(p=>!p))return;
      cost+=children.reduce((n,p)=>n+p.cost,0);
      if(cost>4096)return;
      const [a,b,c]=children.map(p=>p.run);
      if(e.op==="ints_get"&&children.length===3){
        run=(s,observe)=>{
          const values=a(s,observe),index=Number(b(s,observe)),fallback=c(s,observe);
          if(observe?.get)return observe.get(values,index)??fallback;
          const value=nativeSequenceAt(values,index);
          observe?.point?.(values,index,value);
          return value??fallback;
        };
      }else if(e.op==="ints_len"&&children.length===1){
        run=(s,observe)=>{
          const values=a(s,observe),length=values.length;
          observe?.length?.(values,length);return BigInt(length);
        };
      }else if(nativeLazyOperators[e.op]&&children.length>=2){
        const selection=nativeLazyOperators[e.op];
        run=(s,observe)=>{
          const guard=a(s,observe),next=selection[guard?1:0];
          return next===0?guard:children[next].run(s,observe);
        };
      }else{
        const rule=nativeStrictOperators[e.op];
        if(!rule||!e.args.every(x=>["int","bool"].includes(x.type)))return;
        const fn=typeof rule==="function"?rule:rule[e.args[0].type];
        if(!fn||fn.length!==children.length)return;
        if(children.length===1)run=(s,observe)=>fn(a(s,observe));
        else if(children.length===2)run=(s,observe)=>fn(a(s,observe),b(s,observe));
        else return;
      }
    }
    const plan={run,cost};plans.set(e,plan);return plan;
  }
  return lower(root)?.run;
}

// The exact read law of a total positional scalar expression is the
// set of base reads it performs, including the guard of each lazy
// alternative. Arithmetic whose value never determines a read drops
// out. Intern complete tuples, not fingerprints, and retain the
// structural value of every index/guard/fallback that can affect a
// subsequent read. The compiled scalar operator table is the authority
// for strictness and branch selection.
export function createNativeObservedReadLaws(){
  const interned=new Map();
  function intern(tuple){
    const key=JSON.stringify(tuple);
    let id=interned.get(key);
    if(id===undefined){id=interned.size+1;interned.set(key,id);}
    return id;
  }
  const union=sets=>[...new Set(sets.flat())].sort((a,b)=>a-b);
  const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  return (roots,parameters,bindings,varyingSlot=1)=>{
    const slots=new Map(parameters.map((p,i)=>[p.name,i])),plans=new Map();
    let work=0;
    function lower(e,depth=0){
      if(depth>128||++work>4096)return;
      if(plans.has(e))return plans.get(e);
      let value,reads=[],varying=false,readVaries=false;
      if(e.op==="var"&&slots.has(e.name)){
        const at=slots.get(e.name);
        value=intern(["binding",e.type,bindings[at]]);varying=at===varyingSlot;
      }else if(e.op==="literal"&&["int","bool"].includes(e.type)){
        value=intern(["literal",e.type,e.type==="int"?String(BigInt(e.value)):e.value]);
      }else{
        const children=(e.args??[]).map(a=>lower(a,depth+1));
        if(children.some(p=>!p))return;
        const values=children.map(p=>p.value),effects=children.map(p=>p.reads),
          lazy=nativeLazyOperators[e.op],strict=nativeStrictOperators[e.op];
        varying=children.some(p=>p.varying);
        readVaries=children.some(p=>p.readVaries);
        if(e.op==="ints_get"&&children.length===3){
          reads=union([...effects,[intern(["point",values[0],values[1]])]]);
          readVaries||=children[0].varying||children[1].varying;
        }else if(e.op==="ints_len"&&children.length===1){
          reads=union([...effects,[intern(["length",values[0]])]]);
          readVaries||=children[0].varying;
        }else if(lazy&&children.length>=2){
          const branch=lazy.map(i=>i===0?[]:effects[i]);
          if(branch.some(v=>!v))return;
          const identical=same(branch[0],branch[1]);
          reads=identical?union([effects[0],branch[0]]):
            union([effects[0],[intern(["choice",values[0],...branch])]]);
          // The choice is irrelevant to observation when both
          // alternatives have the same exact read law.
          if(!identical)readVaries||=children[0].varying;
        }else if(strict&&e.args.every(x=>["int","bool"].includes(x.type))){
          const rule=typeof strict==="function"?strict:strict[e.args[0]?.type];
          if(!rule||rule.length!==children.length||children.length<1||children.length>2)return;
          reads=union(effects);
        }else return;
        value=intern(["value",e.op,e.type,values]);
      }
      const plan={value,reads,varying,readVaries};plans.set(e,plan);return plan;
    }
    const result=roots.map(e=>lower(e));
    if(result.some(p=>!p))return;
    return {key:intern(["read-law",union(result.map(p=>p.reads))]),
      varies:result.some(p=>p.readVaries)};
  };
}

// Compact hierarchical coverage of observed ordinal points. The
// exact leaves retain the ordinary read facts; internal nodes may
// coalesce intervals to bound memory. Coverage is a conservative
// invalidation witness only: a hit never establishes value equality.
function compactCoverage(ranges,limit){
  const sorted=ranges.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),merged=[];
  for(const [start,end] of sorted){
    if(start>=end)continue;
    const last=merged.at(-1);
    if(last&&start<=last[1])last[1]=Math.max(last[1],end);
    else merged.push([start,end]);
  }
  if(merged.length<=limit)return merged;
  const size=Math.ceil(merged.length/limit),result=[];
  for(let i=0;i<merged.length;i+=size)
    result.push([merged[i][0],merged[Math.min(i+size,merged.length)-1][1]]);
  return result;
}
export function nativeObservationCoverage(trace,limit=128){
  return {whole:trace.whole,length:trace.length,
    ranges:trace.whole?[]:compactCoverage([...trace.points.keys()].map(i=>[i,i+1]),limit)};
}
export function mergeNativeObservationCoverage(a,b,limit=128){
  if(!a)return b;
  if(!b)return a;
  const whole=a.whole||b.whole;
  return {whole,length:a.length??b.length,
    ranges:whole?[]:compactCoverage([...a.ranges,...b.ranges],limit)};
}
// Edits use old/new ordinal coordinates. A splice can change every
// following coordinate, including previously absent points. Keeping
// that suffix in the impact is conservative even across several edits
// or when later edits happen to restore the original values.
export function nativeObservationImpact(path){
  const ranges=[];
  for(const delta of path)for(const {at,next,remove,insert} of delta.edits){
    const start=Math.min(at,next??at);
    if(remove!==insert.length)ranges.push([start,4294967295]);
    else if(remove)ranges.push([start,Math.max(at+remove,(next??at)+insert.length)]);
  }
  return compactCoverage(ranges,Infinity);
}
// A derived immutable value may still have a live earlier root. Its
// shared storage proves unchanged intervals without an invented delta.
// If the exact difference is too large, use ordinary leaf observations.
export function nativeObservationDifferences(before,after,limit=4096,equal=(a,b)=>a===b){
  const end=Math.min(before.length,after.length),ranges=[];
  const complete=visitNativeSequenceDifferences(before,after,0,end,equal,index=>{
    ranges.push([index,index+1]);return ranges.length<limit;
  });
  if(!complete)return null;
  if(before.length!==after.length)ranges.push([end,4294967295]);
  return compactCoverage(ranges,Infinity);
}
export function nativeObservationPointAffected(index,impact){
  let lo=0,hi=impact.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(impact[mid][1]<=index)lo=mid+1;else hi=mid;}
  return lo<impact.length&&impact[lo][0]<=index;
}
export function nativeObservationIntersects(coverage,impact){
  if(coverage.whole)return true;
  const a=coverage.ranges,b=impact;
  // Sparse changes usually have many fewer intervals than a root's
  // read coverage. Binary search the ordered, disjoint coverage.
  for(const [start,end] of b){
    let lo=0,hi=a.length;
    while(lo<hi){const mid=(lo+hi)>>>1;if(a[mid][1]<=start)lo=mid+1;else hi=mid;}
    if(lo<a.length&&a[lo][0]<end)return true;
  }
  return false;
}

// Sealed numerical evidence: mutable typed buffers never escape this
// module. Hashes select equality candidates; exact structural/byte
// equality is required before sharing a payload. Only the demand
// scope owns retained payloads and their resource accounting.
const packedPayloads=new WeakMap();
function sealPayload(kind,data){
  const hash=createHash("sha256"),tokens=[];let bytes=128;
  const emit=token=>tokens.push(token);
  function flush(){if(tokens.length){hash.update(tokens.join(""));tokens.length=0;}}
  function visit(v){
    if(ArrayBuffer.isView(v)){
      const raw=Buffer.from(v.buffer,v.byteOffset,v.byteLength);
      emit("T"+v.constructor.name+":"+v.length+":");flush();hash.update(raw);
      bytes+=96+raw.length;return;
    }
    if(v!==null&&typeof v==="object"){
      if(Array.isArray(v)){
        emit("A"+v.length+":");bytes+=32+8*v.length;
        for(const item of v)visit(item);
      }else{
        const keys=Object.keys(v);
        emit("O"+keys.length+":");bytes+=32+16*keys.length;
        for(const k of keys){emit(JSON.stringify(k));visit(v[k]);}
      }
      return;
    }
    const token=typeof v==="bigint"?v.toString(16):String(v);
    emit(typeof v+":"+token.length+":"+token);
    bytes+=typeof v==="bigint"?32+Math.ceil(token.length/2):typeof v==="string"?32+2*token.length:8;
  }
  emit(kind+":");visit(data);flush();
  const result=Object.freeze({kind,bytes,digest:hash.digest("hex")});
  packedPayloads.set(result,data);return result;
}
export function equalNativeObservationPayload(a,b){
  if(a===b)return true;
  if(a.kind!==b.kind||a.digest!==b.digest)return false;
  function equal(x,y){
    if(x===y)return true;
    if(x===null||y===null||typeof x!=="object"||typeof y!=="object")return false;
    if(ArrayBuffer.isView(x)||ArrayBuffer.isView(y))
      return x.constructor===y.constructor&&x.byteLength===y.byteLength&&
        Buffer.from(x.buffer,x.byteOffset,x.byteLength).equals(Buffer.from(y.buffer,y.byteOffset,y.byteLength));
    if(Array.isArray(x)!==Array.isArray(y))return false;
    const keys=Object.keys(x),other=Object.keys(y);
    return keys.length===other.length&&keys.every((k,i)=>k===other[i]&&equal(x[k],y[k]));
  }
  return equal(packedPayloads.get(a),packedPayloads.get(b));
}
// Ordinal streams use an implicit arithmetic progression when possible,
// otherwise the narrowest exact unsigned differences from their minimum.
function ordinalColumn(values){
  const n=values.length,first=values[0]??0,step=n>1?values[1]-first:0;
  if(values.every((v,i)=>v===first+step*i))return {n,first,step};
  let base=first,max=first;
  for(const v of values){base=Math.min(base,v);max=Math.max(max,v);}
  const width=max-base,C=width<=255?Uint8Array:width<=65535?Uint16Array:Uint32Array;
  return {n,base,data:C.from(values,v=>v-base)};
}
const ordinalAt=(column,i)=>column.data?column.base+column.data[i]:column.first+column.step*i;
function ordinalLowerBound(column,value){
  if(!column.data&&column.step>0)return Math.max(0,Math.min(column.n,Math.ceil((value-column.first)/column.step)));
  let lo=0,hi=column.n;
  while(lo<hi){const mid=(lo+hi)>>>1;if(ordinalAt(column,mid)<value)lo=mid+1;else hi=mid;}
  return lo;
}
const widths=[
  [Uint8Array,0n,255n],[Int8Array,-128n,127n],
  [Uint16Array,0n,65535n],[Int16Array,-32768n,32767n],
  [Uint32Array,0n,4294967295n],[Int32Array,-2147483648n,2147483647n],
  [BigUint64Array,0n,(1n<<64n)-1n],[BigInt64Array,-(1n<<63n),(1n<<63n)-1n]
];
function integerColumn(values){
  const n=values.length,first=values[0];
  if(values.every(v=>v===first))return {n,constant:first};
  let lo,hi,absent=false;
  for(const v of values){
    if(v===undefined){absent=true;continue;}
    // Typed observations carry exact canonical encodings, never host identities.
    if(typeof v==="string")return {n,wide:Object.freeze(values.slice())};
    if(lo===undefined||v<lo)lo=v;
    if(hi===undefined||v>hi)hi=v;
  }
  const direct=widths.find(([,a,b])=>lo>=a&&hi<=b),
    delta=widths.find(([,a,b])=>a===0n&&hi-lo<=b);
  // A common base also compresses very wide integers whose differences
  // fit a machine word. No conversion to Number precedes range proof.
  const relative=delta&&(!direct||delta[0].BYTES_PER_ELEMENT<direct[0].BYTES_PER_ELEMENT),
    chosen=relative?delta:direct;
  if(!chosen)return {n,wide:Object.freeze(values.slice())};
  const C=chosen[0],base=relative?lo:0n,wide=C.BYTES_PER_ELEMENT===8,
    missing=absent?new Uint32Array(Math.ceil(n/32)):undefined,data=new C(n);
  for(let i=0;i<n;i++){
    const v=values[i];
    if(v===undefined){missing[i>>>5]|=1<<(i&31);continue;}
    data[i]=wide?v-base:Number(v-base);
  }
  return {n,base,data,...(missing?{missing}:{})};
}
function integerAt(column,i){
  if(Object.hasOwn(column,"constant"))return column.constant;
  if(column.wide)return column.wide[i];
  if(column.missing&&(column.missing[i>>>5]&(1<<(i&31))))return undefined;
  return column.base+BigInt(column.data[i]);
}
export const packNativeObservationRows=rows=>sealPayload("rows",integerColumn(rows));
export function unpackNativeObservationRows(payload){
  const c=packedPayloads.get(payload);
  return Array.from({length:c.n},(_,i)=>integerAt(c,i));
}
// Sparse row incidence has a compact singleton form and a compressed
// adjacency-list form. Dense masks use fixed-width machine words when
// that is smaller. All alternatives represent the identical relation.
function incidenceColumn(masks,rows){
  const count=masks.length,positions=[],offsets=[0];
  let singleton=true;
  for(let bits of masks){
    const start=positions.length;
    while(bits){const bit=bits&-bits;positions.push(bit.toString(2).length-1);bits^=bit;}
    offsets.push(positions.length);singleton&&=positions.length===start+1;
  }
  if(singleton)return {single:ordinalColumn(positions)};
  const words=Math.ceil(rows/32),C=rows<=256?Uint8Array:Uint16Array,
    O=positions.length<=65535?Uint16Array:Uint32Array;
  if(positions.length*C.BYTES_PER_ELEMENT+offsets.length*O.BYTES_PER_ELEMENT<=count*words*4)
    return {offsets:O.from(offsets),positions:C.from(positions)};
  const data=new Uint32Array(count*words);
  for(let i=0;i<count;i++){
    let mask=masks[i];
    for(let w=0;w<words;w++){data[i*words+w]=Number(mask&4294967295n);mask>>=32n;}
  }
  return {words,data};
}
function incidenceAt(column,i){
  if(!column)return 0n;
  if(column.single)return 1n<<BigInt(ordinalAt(column.single,i));
  let result=0n;
  if(column.offsets){
    for(let j=column.offsets[i];j<column.offsets[i+1];j++)result|=1n<<BigInt(column.positions[j]);
  }else{
    for(let w=column.words-1;w>=0;w--)result=(result<<32n)|BigInt(column.data[i*column.words+w]);
  }
  return result;
}
function packKeys(reads,uses,rows){
  if(reads.whole)return sealPayload("key-coverage",{whole:true,keys:[]});
  const keys=[...reads.points.keys()].sort(),data={whole:false,keys,
    values:integerColumn(keys.map(k=>reads.points.get(k)))};
  if(uses)data.incidence=incidenceColumn(keys.map(k=>uses.get(k)??0n),rows);
  return sealPayload("key-points",data);
}
const keyedPayload=p=>p?.kind==="key-points"||p?.kind==="key-coverage";
// A bounded conservative key coverage has no false negatives: each
// exact string sets two deterministic coordinates, and parent union
// is bitwise OR. Collisions only request ordinary exact leaf checks.
const KEY_WORDS=128,KEY_BITS=KEY_WORDS*32;
function keyCoordinates(key){
  let a=2166136261,b=0x9e3779b9;
  for(let i=0;i<key.length;i++){
    const c=key.charCodeAt(i);
    a=Math.imul(a^c,16777619);
    b=Math.imul(b+c,0x85ebca6b);b^=b>>>13;
  }
  return [(a>>>0)%KEY_BITS,(b>>>0)%KEY_BITS];
}
function keyCoverageAdd(mask,key){
  for(const bit of keyCoordinates(key))mask[bit>>>5]|=1<<(bit&31);
}
function keyCoverageMayContain(mask,key){
  return keyCoordinates(key).every(bit=>!!(mask[bit>>>5]&(1<<(bit&31))));
}
function keyLowerBound(keys,value){
  let lo=0,hi=keys.length;
  while(lo<hi){const mid=lo+Math.floor((hi-lo)/2);if(keys[mid]<value)lo=mid+1;else hi=mid;}
  return lo;
}
export function packNativeObservation(reads,uses,lengthUses,rows){
  if(reads.keyed)return packKeys(reads,uses,rows);
  if(reads.whole)return sealPayload("coverage",{whole:true,length:undefined,ranges:ordinalColumn([])});
  const points=[...reads.points.keys()].sort((a,b)=>a-b),
    data={whole:false,length:reads.length,coordinates:ordinalColumn(points),
      values:integerColumn(points.map(i=>reads.points.get(i)))};
  if(uses){data.incidence=incidenceColumn(points.map(i=>uses.get(i)??0n),rows);data.lengthUses=lengthUses;}
  return sealPayload("points",data);
}
export function nativePackedObservationInfo(payload){
  const d=packedPayloads.get(payload);
  return {whole:d.whole,length:d.length,exact:payload.kind==="points"||payload.kind==="key-points",incidence:!!d.incidence,
    lengthUses:d.lengthUses??0n,hasPoints:!!(d.coordinates?.n||d.ranges?.n||d.keys?.length||d.mask)};
}
function packedRanges(payload){
  const d=packedPayloads.get(payload);
  if(d.whole)return [];
  if(d.ranges){
    const result=[];
    for(let i=0;i<d.ranges.n;i+=2)result.push([ordinalAt(d.ranges,i),ordinalAt(d.ranges,i+1)]);
    return result;
  }
  const c=d.coordinates;
  // Implicit consecutive ordinals already describe one exact range.
  // Do not enumerate their points merely to establish its coverage.
  if(!c.data&&(c.n<=1||c.step===1))return c.n?[[c.first,c.first+c.n]]:[];
  const result=[];
  for(let i=0;i<d.coordinates.n;i++){
    const point=ordinalAt(d.coordinates,i),last=result.at(-1);
    if(last&&last[1]===point)last[1]++;
    else result.push([point,point+1]);
  }
  return result;
}
// Both packed operands already supply sorted, disjoint intervals.
// Preserve exactly the same compaction as compactCoverage, without
// re-sorting their union or enumerating an implicit progression.
function unionPackedRanges(a,b,limit){
  const merged=[];let i=0,j=0;
  while(i<a.length||j<b.length){
    const next=j===b.length||i<a.length&&a[i][0]<=b[j][0]?a[i++]:b[j++];
    const last=merged.at(-1);
    if(last&&next[0]<=last[1])last[1]=Math.max(last[1],next[1]);
    else merged.push(next.slice());
  }
  if(merged.length<=limit)return merged;
  const size=Math.ceil(merged.length/limit),result=[];
  for(let i=0;i<merged.length;i+=size)
    result.push([merged[i][0],merged[Math.min(i+size,merged.length)-1][1]]);
  return result;
}
export function mergeNativePackedObservation(a,b,limit=128,prior){
  if(!a&&!b)throw new Error("Expected observation evidence");
  if(keyedPayload(a)||keyedPayload(b)){
    const x=a&&packedPayloads.get(a),y=b&&packedPayloads.get(b);
    const whole=!!(x?.whole||y?.whole);let keys=[],mask;
    if(!whole){
      keys=[...new Set([...(x?.keys??[]),...(y?.keys??[])])].sort();
      if(x?.mask||y?.mask||keys.length>limit||keys.reduce((n,k)=>n+2*k.length+32,0)>8192){
        mask=new Uint32Array(KEY_WORDS);
        for(const d of [x,y])if(d?.mask)for(let i=0;i<KEY_WORDS;i++)mask[i]|=d.mask[i];
        for(const key of keys)keyCoverageAdd(mask,key);
        keys=[];
      }
    }
    for(const p of [prior,a,b])if(p?.kind==="key-coverage"){
      const d=packedPayloads.get(p);
      if(d.whole===whole&&d.keys.length===keys.length&&keys.every((k,i)=>k===d.keys[i])&&
        (mask?d.mask&&mask.every((word,i)=>word===d.mask[i]):!d.mask))return p;
    }
    return sealPayload("key-coverage",{whole,keys,...(mask?{mask}:{})});
  }
  if(a===b&&a.kind==="coverage")return a;
  const x=a&&packedPayloads.get(a),y=b&&packedPayloads.get(b),
    whole=!!(x?.whole||y?.whole),length=whole?undefined:x?.length??y?.length,
    ranges=whole?[]:unionPackedRanges(a?packedRanges(a):[],b?packedRanges(b):[],limit);
  // A union that leaves an existing coverage unchanged needs no new
  // digest, buffer or allocation. This is common along repaired paths.
  for(const p of [prior,a,b])if(p?.kind==="coverage"){
    const d=packedPayloads.get(p),c=d.ranges;
    if(d.whole===whole&&d.length===length&&c.n===2*ranges.length&&
      ranges.every(([start,end],i)=>start===ordinalAt(c,i*2)&&end===ordinalAt(c,i*2+1)))return p;
  }
  return sealPayload("coverage",{whole,length,ranges:ordinalColumn(ranges.flat())});
}
// Replace only the observations of rows actually re-executed. The
// unchanged coordinate/incidence columns can survive a value repair.
// If a branch selects different coordinates, construct a new canonical
// relation; no previous source object or speculative read is required.
export function repairNativePackedObservation(prior,mask,reads,uses,lengthUses,rows){
  const d=prior&&packedPayloads.get(prior);
  if(!d)return reads?packNativeObservation(reads,uses,lengthUses,rows):undefined;
  if(reads?.whole)return packNativeObservation(reads);
  if(keyedPayload(prior)){
    if(!d.incidence)throw new Error("Expected exact key incidence");
    const points=new Map(),masks=new Map();
    for(let i=0;i<d.keys.length;i++){
      const k=d.keys[i],bits=(incidenceAt(d.incidence,i)&~mask)|(uses?.get(k)??0n);
      if(bits){points.set(k,reads?.points.has(k)?reads.points.get(k):integerAt(d.values,i));masks.set(k,bits);}
    }
    for(const [k,value] of reads?.points??[]){points.set(k,value);masks.set(k,(masks.get(k)??0n)|uses.get(k));}
    return points.size?packKeys({keyed:true,points,whole:false},masks,rows):undefined;
  }
  if(!d.incidence)throw new Error("Expected exact row incidence");
  const nextLengthUses=(d.lengthUses&~mask)|lengthUses,
    length=nextLengthUses?(lengthUses?reads.length:d.length):undefined,
    points=[],values=[],masks=[];
  let sameShape=nextLengthUses===d.lengthUses,unchanged=length===d.length,added=0;
  const newPoints=reads?.points;
  for(let i=0;i<d.coordinates.n;i++){
    const point=ordinalAt(d.coordinates,i),oldMask=incidenceAt(d.incidence,i),
      nextMask=(oldMask&~mask)|(uses?.get(point)??0n);
    if(!nextMask){sameShape=false;unchanged=false;continue;}
    const old=integerAt(d.values,i),value=newPoints?.has(point)?newPoints.get(point):old;
    if(newPoints?.has(point))added++;
    points.push(point);values.push(value);masks.push(nextMask);
    sameShape&&=nextMask===oldMask;unchanged&&=value===old;
  }
  if(newPoints&&added<newPoints.size){
    for(const [point,value] of newPoints){
      const i=ordinalLowerBound(d.coordinates,point);
      if(i<d.coordinates.n&&ordinalAt(d.coordinates,i)===point)continue;
      points.push(point);values.push(value);masks.push(uses.get(point));sameShape=false;unchanged=false;
    }
  }
  if(!points.length&&!nextLengthUses)return undefined;
  if(sameShape){
    if(unchanged)return prior;
    return sealPayload("points",{...d,length,values:integerColumn(values)});
  }
  const order=points.map((point,i)=>[point,i]).sort((a,b)=>a[0]-b[0]);
  return sealPayload("points",{whole:false,length,coordinates:ordinalColumn(order.map(([point])=>point)),
    values:integerColumn(order.map(([,i])=>values[i])),
    incidence:incidenceColumn(order.map(([,i])=>masks[i]),rows),lengthUses:nextLengthUses});
}
export function stripNativeObservationIncidence(payload){
  const d=packedPayloads.get(payload);
  if(!d.incidence)return payload;
  const {incidence,lengthUses,...base}=d;
  return sealPayload(payload.kind,base);
}
export function nativePackedObservationIntersects(payload,impact){
  const d=packedPayloads.get(payload);
  if(d.whole)return true;
  if(keyedPayload(payload)){
    if(d.mask){for(const key of impact)if(keyCoverageMayContain(d.mask,key))return true;return false;}
    for(const key of impact){const i=keyLowerBound(d.keys,key);if(d.keys[i]===key)return true;}
    return false;
  }
  if(d.coordinates){
    for(const [start,end] of impact){
      const i=ordinalLowerBound(d.coordinates,start);
      if(i<d.coordinates.n&&ordinalAt(d.coordinates,i)<end)return true;
    }
    return false;
  }
  const c=d.ranges;
  for(const [start,end] of impact){
    let lo=0,hi=c.n/2;
    while(lo<hi){const mid=(lo+hi)>>>1;if(ordinalAt(c,mid*2+1)<=start)lo=mid+1;else hi=mid;}
    if(lo<c.n/2&&ordinalAt(c,lo*2)<end)return true;
  }
  return false;
}
export function* nativePackedObservationEntries(payload,impact=null){
  const d=packedPayloads.get(payload),c=d.coordinates;
  if(payload.kind==="key-points"){
    if(impact===null){
      for(let i=0;i<d.keys.length;i++)yield [d.keys[i],integerAt(d.values,i),incidenceAt(d.incidence,i)];
    }else for(const key of impact){
      const i=keyLowerBound(d.keys,key);
      if(d.keys[i]===key)yield [key,integerAt(d.values,i),incidenceAt(d.incidence,i)];
    }
    return;
  }
  if(!c)return;
  function* interval(start,end){
    for(let i=start;i<end;i++)yield [ordinalAt(c,i),integerAt(d.values,i),incidenceAt(d.incidence,i)];
  }
  if(impact===null){yield* interval(0,c.n);return;}
  for(const [start,end] of impact)yield* interval(ordinalLowerBound(c,start),ordinalLowerBound(c,end));
}
export function validNativePackedObservation(payload,sequence,onCheck,impact=null,readPoint=nativeSequenceAt){
  const d=packedPayloads.get(payload);
  if(d.whole||!d.coordinates&&payload.kind!=="key-points")return false;
  if(d.length!==undefined){
    onCheck?.();if(nativeCollectionLength(sequence)!==d.length)return false;
  }
  for(const [point,value] of nativePackedObservationEntries(payload,impact)){
    onCheck?.();if(readPoint(sequence,point)!==value)return false;
  }
  return true;
}

// Structural paths use the same integer-sequence read algebra. A
// projection already owns its committed input, so a whole subvalue can
// be checked against that input without retaining a second copy.
const absent=Symbol("absent structural path");
function atPath(value,path){
  for(const part of path){
    if(typeof part==="number"){
      if(!nativeGenericSequenceType(value)||part<0||part>=value.values.length)return absent;
      value=nativeCollectionAt(value,part);
    }else{
      if(!nativeRecordValueObject(value)||!Object.hasOwn(value,part))return absent;
      value=value[part];
    }
  }
  return value;
}
export function createNativeValueObservations({maxBytes=64*1024}={}){
  const integers=createNativeSequenceObservations({maxBytes});
  const create=()=>({whole:false,paths:new Map(),bytes:96});
  const limit=()=>typeof maxBytes==="function"?maxBytes():maxBytes;
  function collapse(trace){trace.whole=true;trace.paths.clear();trace.bytes=96;}
  function entry(trace,path){
    if(trace.whole)return;
    const key=JSON.stringify(path),prior=trace.paths.get(key);
    if(prior)return prior;
    const bytes=80+2*key.length;
    if(trace.bytes+bytes>limit()){collapse(trace);return;}
    const fact={path:path.slice(),whole:false,presence:false,length:false};
    trace.paths.set(key,fact);trace.bytes+=bytes;return fact;
  }
  function whole(trace,path){
    if(!path.length){collapse(trace);return;}
    const fact=entry(trace,path);
    if(!fact)return;
    fact.whole=true;
    if(fact.reads){trace.bytes-=fact.reads.bytes;delete fact.reads;}
  }
  function presence(trace,path){const fact=entry(trace,path);if(fact)fact.presence=true;}
  function length(trace,path){const fact=entry(trace,path);if(fact)fact.length=true;}
  function integer(trace,path,value,op,args){
    const fact=entry(trace,path);
    if(!fact||fact.whole)return;
    if(!fact.reads){fact.reads=integers.create();trace.bytes+=fact.reads.bytes;}
    const before=fact.reads.bytes;
    integers.observe(fact.reads,value,op,args);
    trace.bytes+=fact.reads.bytes-before;
    if(trace.bytes>limit())collapse(trace);
    else if(fact.reads.whole)whole(trace,path);
  }
  function valid(trace,before,after){
    if(trace.whole)return nativeEqual(before,after);
    for(const fact of trace.paths.values()){
      const a=atPath(before,fact.path),b=atPath(after,fact.path);
      if(fact.presence&&(a===absent)!==(b===absent))return false;
      if(fact.whole){if(a===absent||b===absent){if(a!==b)return false;}else if(!nativeEqual(a,b))return false;continue;}
      if(fact.length&&(!nativeGenericSequenceType(a)||!nativeGenericSequenceType(b)||a.values.length!==b.values.length))return false;
      if(fact.reads&&(a===absent||b===absent||!integers.valid(fact.reads,b)))return false;
    }
    return true;
  }
  return Object.freeze({create,whole,presence,length,integer,valid});
}

// --- Merged from src/native-recurrence-state.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Canonical affine state transitions for scalar and fixed-shape vector
// iterations. The polynomial kernel proves the transition on independent
// state coordinates, the exact index and captured integer inputs.
const cache=new WeakMap();
class StateBudget extends Error {}
const _r14_2_literal=n=>({op:"literal",type:"int",value:String(n)});
const _r14_2_variable=name=>({op:"var",type:"int",name});
const operation=(op,...args)=>({op,type:"int",args});
// A strictly acyclic off-diagonal graph for M-I establishes nilpotence
// independently of capture values. Its longest path is an upper bound
// on the last nonzero power, not a numerical eigenvalue approximation.
function nilpotentDepth(rows){
  const marks=new Uint8Array(rows.length),depth=new Int32Array(rows.length);
  const unit=terms=>terms.length===1&&terms[0][0]==="1"&&!terms[0][1].length;
  function visit(i){
    if(marks[i]===1)return -1;
    if(marks[i]===2)return depth[i];
    marks[i]=1;let d=0,diagonal=false;
    for(const [j,terms] of rows[i]){
      if(i===j){if(!unit(terms))return -1;diagonal=true;continue;}
      const child=visit(j);if(child<0)return -1;d=Math.max(d,child+1);
    }
    if(!diagonal)return -1;
    marks[i]=2;return depth[i]=d;
  }
  let result=0;
  for(let i=0;i<rows.length;i++){const d=visit(i);if(d<0)return;result=Math.max(result,d);}
  return result;
}
export function affineStateRecurrence(fn){
  if(!fn)return;
  if(cache.has(fn))return cache.get(fn);
  let result;
  try{
    result=extract(fn);
  }catch(error){if(!(error instanceof StateBudget))throw error;}
  if(Object.isFrozen(fn))cache.set(fn,result);
  return result;
}
export const countedRecurrence=fn=>additivePolynomialRecurrence(fn)??affineStateRecurrence(fn);

// A fold that does not depend on the element is a counted recurrence,
// including non-unit affine operators and checked event transitions.
// Drop the unused coordinate before using the existing recurrence proof.
// Algebraically cancelled scalar dependencies use the same exact basis.
const foldCounts=new WeakMap();
export function countedFoldRecurrence(fn){
  if(!fn)return;
  if(foldCounts.has(fn))return foldCounts.get(fn);
  let result;
  if(fn.requires.length===0&&fn.parameters.length>=3&&
     fn.parameters[1].type==="int"&&fn.parameters[2].type==="int"){
    const valueName=fn.parameters[1].name,seen=new Set(),pending=[fn.body];
    let readsValue=false,invokes=false;
    while(pending.length){
      const node=pending.pop();if(seen.has(node))continue;seen.add(node);
      if(node.op==="var"&&node.name===valueName)readsValue=true;
      if(node.callee!==undefined)invokes=true;
      pending.push(...(node.args??[]));
    }
    let body=fn.body;
    if(!invokes&&readsValue&&fn.resultType==="int"&&fn.parameters.every(p=>p.type==="int")){
      const terms=recurrencePolynomialTerms(body,fn.parameters);
      if(terms&&!terms.some(t=>t.powers.some((slot,i)=>i%2===0&&slot===1))){
        body=termExpression(terms,fn.parameters.map(p=>p.name));readsValue=false;
      }
    }
    if(!invokes&&!readsValue){
      const projected={parameters:[fn.parameters[0],...fn.parameters.slice(2)],requires:[],
        resultType:fn.resultType,body};
      result=countedRecurrence(projected);
    }
  }
  if(Object.isFrozen(fn))foldCounts.set(fn,result);
  return result;
}
function extract(fn){
  let work=0;
  const tick=(n=1)=>{if((work+=n)>100000)throw new StateBudget();};
  const context=normalizeStateCoordinates(fn,tick);
  if(!context)return;
  const {roots,names}=context;
  if(roots.every(isNativeArithmeticRegion))return stateOperator(roots,context);
  return extractEventRecurrence(roots,context,(rs,clockStride=1n,optional=false)=>{
    // A non-closing leaf must not discard proved operators of its
    // sibling branches. Each leaf gets bounded independent proof work.
    let local=0;
    const charge=(n=1)=>{if(!optional)tick(n);if((local+=n)>20000)throw new StateBudget();};
    const b=createNativeIntegerBasis(names,charge);
    try{return stateOperator(rs,{...context,tick:charge,basis:b,terms:r=>b.terms(b.normalForm(r)),clockStride});}
    catch(error){if(!(error instanceof StateBudget))throw error;}
  });
}

function stateOperator(roots,{vector,width,captures,names,basis,tick,terms,indexName,clockStride=1n}){
  function affineRows(){
    const rows=[];
    let degree=0;
    for(const root of roots){
      const source=terms(root),groups=new Map();
      for(const {coefficient,powers} of source){
        let stateSlot=-1,indexDegree=0;const captured=[];
        for(let j=0;j<powers.length;j+=2){
          const k=powers[j],exp=powers[j+1];
          if(k<width){if(stateSlot>=0||exp!==1)return;stateSlot=k;}
          else if(k===width)indexDegree=exp;
          else captured.push(k-width-1,exp);
        }
        if(stateSlot>=0&&indexDegree)return;
        degree=Math.max(degree,indexDegree);if(degree>32)return;
        const col=stateSlot>=0?stateSlot:width+indexDegree;
        if(!groups.has(col))groups.set(col,[]);
        groups.get(col).push([String(coefficient),captured]);tick();
      }
      const row=[...groups].sort((a,b)=>a[0]-b[0]);
      // Recover canonical monomials from the stored sparse representation.
      // The row certificate is exact equality of these independent
      // coordinates, including all captured polynomial coefficients.
      const recovered=[];
      for(const [col,coefficients] of row)for(const [c,p] of coefficients){
        const powers=col<width?[col,1]:col>width?[width,col-width]:[];
        for(let j=0;j<p.length;j+=2)powers.push(width+1+p[j],p[j+1]);
        recovered.push({coefficient:BigInt(c),powers});
      }
      if(!sameTerms(source,recovered))throw new Error("Invalid affine state transition certificate");
      rows.push(row);
    }
    // Include the clock coordinates [1,i,...,i^degree]. The binomial
    // expansion advances all of them simultaneously by the block stride.
    const i=_r14_2_variable(indexName);
    let next=_r14_2_literal(1);
    for(let k=0;k<=degree;k++){
      const expected=terms(next),row=[];let coefficient=1n;
      for(let j=0;j<=k;j++){
        row.push([width+j,[[String(coefficient*clockStride**BigInt(k-j)),[]]]]);coefficient=coefficient*BigInt(k-j)/BigInt(j+1);tick();
      }
      const recovered=row.map(([col,ts])=>({coefficient:BigInt(ts[0][0]),powers:col===width?[]:[width,col-width]}));
      if(!sameTerms(expected,recovered))throw new Error("Invalid affine clock certificate");
      rows.push(row);next=operation("mul",next,operation("add",i,_r14_2_literal(clockStride)));
    }
    return {rows,degree};
  }
  const transition=affineRows()??liftedStateRows(roots,names,width,basis,tick,clockStride);
  if(!transition)return;
  const {rows,degree,observables}=transition;
  const depth=nilpotentDepth(rows),period=depth===undefined?statePowerPeriod(rows,captures):undefined;
  if(observables){for(const p of observables)Object.freeze(p);Object.freeze(observables);}

  for(const row of rows){for(const entry of row){
    for(const t of entry[1]){Object.freeze(t[1]);Object.freeze(t);}Object.freeze(entry[1]);Object.freeze(entry);
  }Object.freeze(row);}Object.freeze(rows);
  const body={schema:"gs-code/affine-state-recurrence-v1",vector,width,degree,captures,rows,
    ...(observables?{observables}:{}),
    ...(depth!==undefined?{nilpotentDepth:depth}:{}),...period};
  return Object.freeze({...body,key:hashObject(body)});
}

// Close the requested coordinates under polynomial pullback.
// Monomials of captures are coefficients, not dynamic coordinates.
function liftedStateRows(roots,names,width,basis,tick,clockStride=1n){
  const observables=[],ids=new Map(),rows=[],powersCache=new Map();
  let degree=0;
  const add=powers=>{
    const key=powers.join(",");
    if(ids.has(key))return ids.get(key);
    if(observables.length>=128||powers.reduce((n,v,i)=>i%2?n+v:n,0)>32)
      throw new StateBudget();
    const id=observables.length;
    ids.set(key,id);observables.push(powers);
    return id;
  };
  for(let i=0;i<width;i++)add([i,1]);
  const next=[...roots,operation("add",_r14_2_variable(names[width]),_r14_2_literal(clockStride))];
  function power(i,n){
    const key=i+":"+n;
    if(!powersCache.has(key)){
      tick();
      const h=n===1?next[i]:power(i,Math.floor(n/2)),square=n===1?h:operation("mul",h,h);
      powersCache.set(key,n===1?square:n%2?operation("mul",square,next[i]):square);
    }
    return powersCache.get(key);
  }
  const terms=root=>basis.terms(basis.normalForm(root));
  for(let i=0;i<observables.length;i++){
    const p=observables[i],xs=[];
    for(let j=0;j<p.length;j+=2){
      if(p[j]===width)degree=Math.max(degree,p[j+1]);
      xs.push(power(p[j],p[j+1]));
    }
    const pullback=xs.length?xs.reduce((a,b)=>operation("mul",a,b)):_r14_2_literal(1);
    const source=terms(pullback),groups=new Map();
    for(const {coefficient,powers} of source){
      let j=0;while(j<powers.length&&powers[j]<=width)j+=2;
      const dynamic=powers.slice(0,j),captured=powers.slice(j).map((v,k)=>k%2?v:v-width-1),
        key=dynamic.join(",");
      if(!groups.has(key))groups.set(key,{dynamic,coefficients:[]});
      groups.get(key).coefficients.push([String(coefficient),captured]);tick();
    }
    const row=[...groups].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,g])=>[add(g.dynamic),g.coefficients]).sort((a,b)=>a[0]-b[0]);
    const recovered=[];
    for(const [col,coefficients] of row)for(const [c,p] of coefficients){
      recovered.push({coefficient:BigInt(c),powers:[...observables[col],...p.map((v,k)=>k%2?v:v+width+1)]});
    }
    if(!sameTerms(source,recovered))throw new Error("Invalid polynomial observable closure");
    rows.push(row);
  }
  return {rows,observables,degree};
}

// Prove repetition of the entire operator, not a sampled trajectory.
// Signed permutation cycles give arbitrary exact periods directly.
// Otherwise compare canonical sparse powers over the capture polynomial
// ring. A repeated power M^t=M^(t+p) proves the same reduction for every
// later exponent and every assignment of the captured integers.
function statePowerPeriod(rows,captureCount){
  const permutation=rows.every(r=>r.length===1&&r[0][1].length===1&&
    !r[0][1][0][1].length&&["1","-1"].includes(r[0][1][0][0]))&&
    new Set(rows.map(r=>r[0][0])).size===rows.length;
  if(permutation){
    const seen=new Set();let period=1n;
    const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a;};
    for(let i=0;i<rows.length;i++){
      if(seen.has(i))continue;
      let j=i,n=0n,sign=1n;
      do{seen.add(j);sign*=BigInt(rows[j][0][1][0][0]);j=rows[j][0][0];n++;}while(j!==i);
      if(sign===-1n)n*=2n;
      period=period/gcd(period,n)*n;
    }
    return {period:String(period),transient:0};
  }
  if(rows.length>64)return;
  try{
    let work=0;
    const tick=(n=1)=>{if((work+=n)>20000)throw new StateBudget();};
    const names=Array.from({length:captureCount},(_,i)=>"$capture"+i),
      basis=createNativeIntegerBasis(names,tick);
    function cell(root){
      const terms=basis.terms(basis.normalForm(root));
      if(!terms.length)return;
      return {root:termExpression(terms,names),key:terms.map(t=>[String(t.coefficient),t.powers])
        .sort((a,b)=>a[1].join(",")<b[1].join(",")?-1:a[1].join(",")>b[1].join(",")?1:0)};
    }
    const matrix=rows.map(row=>row.map(([j,ts])=>[j,cell(termExpression(
      ts.map(([c,powers])=>({coefficient:BigInt(c),powers})),names))])),
      identity=rows.map((_,i)=>[[i,cell(_r14_2_literal(1))]]);
    const key=m=>JSON.stringify(m.map(row=>row.map(([j,c])=>[j,c.key])));
    const seen=new Map([[key(identity),0]]);
    let current=matrix;
    for(let n=1;n<=16;n++){
      const k=key(current);
      if(seen.has(k)){
        const transient=seen.get(k);
        return {period:String(n-transient),transient};
      }
      seen.set(k,n);
      if(n===16)break;
      current=current.map(row=>{
        const out=new Map();
        for(const [j,a] of row)for(const [k,b] of matrix[j]){
          tick();
          const product=operation("mul",a.root,b.root);
          out.set(k,out.has(k)?operation("add",out.get(k),product):product);
        }
        return [...out].sort((a,b)=>a[0]-b[0]).map(([j,r])=>[j,cell(r)]).filter(([,c])=>c);
      });
    }
  }catch(error){if(!(error instanceof StateBudget))throw error;}
}

// Self-contained runtime shared by the interpreter and generated modules.
// Rows are sparse. Coefficients are evaluated once per invocation, then
// the exact integer operator is applied by binary powering or by a finite
// binomial sum when its nilpotence certificate is available.
export function executeStateRecurrence(count,seed,captures,plan,step,metrics,start=0n){
  if(count<=0n)return seed;
  if(plan.events)return executeEventRecurrence(count,seed,captures,plan,step,metrics,start,executeStateRecurrence);

  while(plan.vector&&seed.length!==plan.width){
    seed=step(seed,start,...captures);count--;start++;
    if(metrics)metrics.initialSteps=(metrics.initialSteps??0)+1;
    if(count===0n)return seed;
  }
  if(plan.period!==undefined){
    const transient=BigInt(plan.transient);
    if(count>=transient)count=transient+(count-transient)%BigInt(plan.period);
    if(metrics){metrics.period=plan.period;metrics.transient=plan.transient;metrics.method="period-reduction";metrics.remainingSteps=String(count);}
    if(count===0n)return plan.vector?(Object.isFrozen(seed)?seed:Object.freeze(seed.slice())):seed;
  }
  let rows=evaluateExactMatrixRows(plan.rows,captures),initial=plan.vector?seed:[seed];
  const coordinates=[...initial,start];
  let state=plan.observables?plan.observables.map(p=>{
    let value=1n;
    for(let j=0;j<p.length;j+=2)value*=coordinates[p[j]]**BigInt(p[j+1]);
    return value;
  }):[...initial,1n,...Array.from({length:plan.degree},(_,i)=>start**BigInt(i+1))];
  function apply(matrix,values){
    if(metrics)metrics.matrixVectorProducts=(metrics.matrixVectorProducts??0)+1;
    return applyExactMatrix(matrix,values);
  }
  function square(matrix){
    if(metrics)metrics.matrixSquares=(metrics.matrixSquares??0)+1;
    return multiplyExactMatrices(matrix,matrix);
  }
  if(plan.nilpotentDepth!==undefined){
    if(metrics)metrics.method="finite-binomial";
    const difference=rows.map((row,i)=>row.filter(([j])=>j!==i));
    let delta=state,choose=1n;
    for(let k=1;k<=plan.nilpotentDepth&&BigInt(k)<=count;k++){
      delta=apply(difference,delta);
      if(delta.every(v=>v===0n))break;
      choose=choose*(count-BigInt(k)+1n)/BigInt(k);
      state=state.map((v,i)=>v+choose*delta[i]);
    }
  }else{
    if(metrics&&!plan.period)metrics.method="binary-power";
    while(count){
      if(count&1n)state=apply(rows,state);
      count>>=1n;
      if(count)rows=square(rows);
    }
  }
  return plan.vector?Object.freeze(state.slice(0,plan.width)):state[0];
}

const closedForms=new WeakMap();
// A nilpotent difference also has a finite symbolic polynomial form.
// Check the entire augmented state, including its clock coordinates:
// N(0)=D*v0 and N(n+1)=M*N(n). This verifies the generated expressions
// independently of the binomial construction before scalar projection.
export function polynomialStateRecurrence(plan,start=0n){
  if(!plan||plan.nilpotentDepth===undefined)return;
  let forms=closedForms.get(plan);
  if(!forms){forms=new Map();if(Object.isFrozen(plan))closedForms.set(plan,forms);}
  const symbolicStart=start===null&&plan.degree>0,clock=symbolicStart?"symbolic":plan.degree?String(start):"0";
  if(forms.has(clock))return forms.get(clock);
  let result;
  try{
    let work=0;
    const tick=(n=1)=>{if((work+=n)>200000)throw new StateBudget();};
    const countName="$count",seedNames=Array.from({length:plan.width},(_,i)=>"$seed"+i),
      captureNames=Array.from({length:plan.captures},(_,i)=>"$capture"+i),
      startName="$start",names=[countName,...seedNames,...captureNames,...(symbolicStart?[startName]:[])],count=_r14_2_variable(countName);
    const matrix=plan.rows.map(row=>row.map(([j,ts])=>[j,termExpression(ts.map(([c,powers])=>({coefficient:BigInt(c),powers})),captureNames)])),
      difference=matrix.map((row,i)=>row.filter(([j])=>j!==i));
    const zero=_r14_2_literal(0),one=_r14_2_literal(1),z=e=>e.op==="literal"&&e.value==="0",u=e=>e.op==="literal"&&e.value==="1",
      add=(a,b)=>z(a)?b:z(b)?a:operation("add",a,b),
      mul=(a,b)=>z(a)||z(b)?zero:u(a)?b:u(b)?a:operation("mul",a,b);
    function apply(rows,state){
      return rows.map(row=>{
        tick(row.length+1);
        return row.reduce((r,[j,c])=>add(r,mul(c,state[j])),zero);
      });
    }
    function substitute(roots,value){
      return mapNativeExpressionGraph(roots,(e,args)=>e.op==="var"&&e.name===countName?value:args===undefined?e:{...e,args});
    }
    const initial=plan.observables?plan.observables.map(p=>{
      if(symbolicStart)return termExpression([{coefficient:1n,powers:p}],[...seedNames,startName]);
      const powers=p.slice(),i=powers.findIndex((v,j)=>j%2===0&&v===plan.width);
      const coefficient=i<0?1n:(start??0n)**BigInt(powers[i+1]);
      if(i>=0)powers.splice(i,2);
      return coefficient===0n?zero:termExpression([{coefficient,powers}],seedNames);
    }):[...seedNames.map(_r14_2_variable),one,...Array.from({length:plan.degree},(_,i)=>
      symbolicStart?termExpression([{coefficient:1n,powers:[0,i+1]}],[startName]):_r14_2_literal((start??0n)**BigInt(i+1)))];
    let denominator=1n;
    for(let k=2;k<=plan.nilpotentDepth;k++)denominator*=BigInt(k);
    let numerators=initial.map(e=>mul(_r14_2_literal(denominator),e)),delta=initial,falling=one,factorial=1n;
    for(let k=1;k<=plan.nilpotentDepth;k++){
      delta=apply(difference,delta);
      factorial*=BigInt(k);
      falling=mul(falling,k===1?count:operation("sub",count,_r14_2_literal(k-1)));
      const choose=mul(_r14_2_literal(denominator/factorial),falling);
      numerators=numerators.map((e,i)=>add(e,mul(choose,delta[i])));
      tick(numerators.length);
    }
    const basis=createNativeIntegerBasis(names,tick),terms=e=>basis.terms(basis.normalForm(e)),
      atZero=substitute(numerators,zero),atNext=substitute(numerators,operation("add",count,one)),
      expected=apply(matrix,numerators);
    for(let i=0;i<numerators.length;i++){
      if(!sameTerms(terms(atZero[i]),terms(mul(_r14_2_literal(denominator),initial[i])))||
        !sameTerms(terms(atNext[i]),terms(expected[i])))throw new Error("Invalid polynomial state recurrence certificate");
    }
    const parameters=names.map(name=>({name,type:"int"})),
      components=numerators.slice(0,plan.width).map(root=>{
        const reduced=reduceRecurrenceScale(root,denominator,parameters);
        return Object.freeze({numerator:shareNativeExpressionRoots([reduced.root])[0],denominator:reduced.scale});
      });
    result=Object.freeze({schema:"gs-code/polynomial-state-recurrence-v1",
      degree:plan.nilpotentDepth,countName,seedNames:Object.freeze(seedNames),captureNames:Object.freeze(captureNames),
      components:Object.freeze(components),...(symbolicStart?{startName}:{})});
  }catch(error){if(!(error instanceof StateBudget))throw error;}
  forms.set(clock,result);
  return result;
}

// --- merged from src/native-state-coordinates.mjs (R10) ---
// Normalize typed scalar/vector transitions onto independent exact coordinates.
// The caller supplies its proof budget and dynamic input coordinates.
const _scLit=n=>({op:"literal",type:"int",value:String(n)});
const _scVar=name=>({op:"var",type:"int",name});
const _scOp=(op,...args)=>({op,type:"int",args});
const _scExact=e=>e?.op==="literal"&&e.type==="int"?BigInt(e.value):
  e?.op==="neg"&&e.args[0].op==="literal"?-BigInt(e.args[0].value):undefined;
const _scRing=new Set(["add","sub","mul","neg"]);
export function normalizeStateCoordinates(fn,tick,{inputNames=["$index"]}={}){
  if(!fn)return;
  const [state,...tail]=fn.parameters,inputs=tail.slice(0,inputNames.length),captures=tail.slice(inputNames.length),vector=fn.resultType==="ints";
  if(fn.requires.length||!state||inputs.length!==inputNames.length||inputs.some(p=>p.type!=="int")||
    state.type!==(vector?"ints":"int")||(!vector&&fn.resultType!=="int")||captures.some(p=>p.type!=="int"))return;
  // The result must establish the same number of coordinates on every
  // positive step. A different-length seed is handled by one exact step.
  const shapes=new WeakMap();
  function shape(e){
    if(shapes.has(e))return shapes.get(e);
    let result;
    if(e.op==="ints")result=e.args.length;
    else if(e.op==="var"&&e.name===state.name)result=-1;
    else if(e.op==="if"){
      const a=shape(e.args[1]),b=shape(e.args[2]);
      if(a===b)result=a;else if(a===-1)result=b;else if(b===-1)result=a;
    }else if(e.op==="ints_concat"){
      const a=shape(e.args[0]),b=shape(e.args[1]);
      if(a!==undefined&&b!==undefined&&a>=0&&b>=0)result=Math.min(129,a+b);
    }
    shapes.set(e,result);return result;
  }
  const width=vector?shape(fn.body):1;
  if(width===undefined||width<0||width>128)return;
  const stateNames=Array.from({length:width},(_,i)=>"$state"+i),indexName="$index",
    captureNames=captures.map((_,i)=>"$capture"+i),names=[...stateNames,...inputNames,...captureNames],
    stateVars=stateNames.map(_scVar),stateRef={kind:"vector",items:stateVars},bindings=new Map([
      [state.name,vector?stateRef:stateVars[0]],...inputs.map((p,i)=>[p.name,_scVar(inputNames[i])]),
      ...captures.map((p,i)=>[p.name,_scVar(captureNames[i])])]);
  const basis=createNativeIntegerBasis(names,tick),terms=e=>basis.terms(basis.normalForm(e));
  const normalized=mapNativeExpressionGraph([fn.body],(e,args)=>{
    tick();
    if(e.op==="var")return bindings.get(e.name);
    if(e.op==="literal")return e.type==="int"||e.type==="bool"?e:undefined;
    if(!args||args.some(a=>!a))return;
    if(_scRing.has(e.op)&&args.every(a=>a.type==="int"))return _scOp(e.op,...args);
    if(e.op==="if"&&args[0].type==="bool"){
      const [c,y,n]=args;
      if(y.kind==="vector"&&n.kind==="vector"&&y.items.length===n.items.length)
        return {kind:"vector",items:y.items.map((v,i)=>({op:"if",type:"int",args:[c,v,n.items[i]]}))};
      if(y.type===n.type&&["int","bool"].includes(y.type))return {op:"if",type:y.type,args};
    }
    if(["lt","lte","gt","gte","eq","ne"].includes(e.op)&&args.every(a=>a.type==="int"))
      return {op:e.op,type:"bool",args};
    if(["eq","ne","and","or","not"].includes(e.op)&&args.every(a=>a.type==="bool"))
      return {op:e.op,type:"bool",args};

    if(e.op==="ints"&&args.every(a=>a.type==="int")){
      tick(args.length);if(args.length>128)return;return {kind:"vector",items:args};
    }
    if(e.op==="ints_concat"&&args.every(a=>a.kind==="vector")){
      const size=args[0].items.length+args[1].items.length;tick(size);if(size>128)return;
      return {kind:"vector",items:args[0].items.concat(args[1].items)};
    }
    if(e.op==="ints_len"&&args[0].kind==="vector")return _scLit(args[0].items.length);
    if(e.op==="ints_get"&&args[0].kind==="vector"&&args[1].type==="int"&&args[2].type==="int"){
      const i=_scExact(args[1]);if(i===undefined)return;
      return i>=0n&&i<BigInt(args[0].items.length)?args[0].items[Number(i)]:args[2];
    }
  })[0];
  if(!normalized||vector&&normalized.kind!=="vector"||!vector&&normalized.type!=="int")return;
  const roots=shareNativeExpressionRoots(vector?normalized.items:[normalized]);
  if(vector&&roots.length!==width)return;
  return {roots,vector,width,captures:captures.length,names,basis,tick,terms,indexName};
}

// --- Merged from src/native-recurrence-state.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Sparse exact integer operators, shared by counted recurrences and
// ordered data-dependent transfers. Rows store only nonzero coefficients.
export function evaluateExactMatrixRows(rows,inputs){
  const monomials=new Map();
  function coefficient(terms){
    let total=0n;
    for(const [c,p] of terms){
      const key=p.join(",");let product=monomials.get(key);
      if(product===undefined){
        product=1n;
        for(let j=0;j<p.length;j+=2)product*=inputs[p[j]]**BigInt(p[j+1]);
        monomials.set(key,product);
      }
      total+=BigInt(c)*product;
    }
    return total;
  }
  return rows.map(row=>row.map(([j,t])=>[j,coefficient(t)]).filter(([,c])=>c!==0n));
}
export function applyExactMatrix(rows,values){
  return rows.map(row=>row.reduce((sum,[j,c])=>sum+(c===1n?values[j]:c===-1n?-values[j]:c*values[j]),0n));
}
export function multiplyExactMatrices(left,right){
  return left.map(row=>{
    const out=new Map();
    for(const [j,a] of row)for(const [k,b] of right[j]){
      const next=(out.get(k)??0n)+(a===1n?b:b===1n?a:a===-1n?-b:b===-1n?-a:a*b);
      if(next)out.set(k,next);else out.delete(k);
    }
    return [...out].sort((a,b)=>a[0]-b[0]);
  });
}
export function identityExactMatrix(width){
  return Array.from({length:width},(_,i)=>[[i,1n]]);
}
export function powerExactMatrix(matrix,count,metrics){
  let result=identityExactMatrix(matrix.length);
  while(count>0n){
    if(count&1n){result=multiplyExactMatrices(matrix,result);if(metrics)metrics.matrixProducts=(metrics.matrixProducts??0)+1;}
    count>>=1n;
    if(count){matrix=multiplyExactMatrices(matrix,matrix);if(metrics)metrics.matrixProducts=(metrics.matrixProducts??0)+1;}
  }
  return result;
}
// Canonical primitive integer rows spanning the same rational row
// space. Fraction-free Gauss-Jordan elimination, with exact reconstruction
// of every original row. The rational weights are evaluated only on the
// reduced scalar results; all data-row arithmetic remains integer.
export function exactIntegerRowBasis(source){
  const width=source[0]?.length??0;
  if(!width||width>64||source.length>64||source.some(r=>r.length!==width))return;
  const abs=a=>a<0n?-a:a;
  let work=0;
  const limit=1n<<4096n;
  const tick=(a=0n)=>{
    if(++work>200000||abs(a)>=limit)throw budget;
  },budget=Symbol("row basis work");
  function gcd(a,b){
    a=abs(a);b=abs(b);
    while(b){tick();[a,b]=[b,a%b];}
    return a;
  }
  function primitive(row){
    let g=0n;
    for(const c of row){tick(c);g=gcd(g,c);}
    if(!g)return row;
    if(row.find(c=>c!==0n)<0n)g=-g;
    return g===1n?row:row.map(c=>c/g);
  }
  try{
    const rows=source.map(r=>primitive(r.slice())),pivots=[];
    let rank=0;
    for(let column=0;column<width&&rank<rows.length;column++){
      const next=rows.findIndex((r,i)=>i>=rank&&r[column]!==0n);
      if(next<0)continue;
      [rows[rank],rows[next]]=[rows[next],rows[rank]];
      const pivot=rows[rank],a=pivot[column];
      for(let i=0;i<rows.length;i++){
        if(i===rank||!rows[i][column])continue;
        const row=rows[i],b=row[column],g=gcd(a,b);
        rows[i]=primitive(row.map((c,j)=>{
          const v=c*(a/g)-pivot[j]*(b/g);tick(v);return v;
        }));
      }
      pivots.push(column);rank++;
    }
    const basis=rows.slice(0,rank);
    const recipes=source.map(row=>{
      let denominator=1n;
      for(let i=0;i<rank;i++){
        const p=basis[i][pivots[i]],d=p/gcd(p,row[pivots[i]]);
        denominator=denominator/gcd(denominator,d)*d;tick(denominator);
      }
      const weights=basis.map((r,i)=>{
        const c=row[pivots[i]]*denominator/r[pivots[i]];tick(c);return c;
      });
      // Reconstruct the exact source, not a numerical sample or a
      // fingerprint. Also establish that each coefficient is integral
      // after multiplication by the common positive denominator.
      for(let j=0;j<width;j++){
        let total=0n;
        for(let i=0;i<rank;i++){total+=weights[i]*basis[i][j];tick(total);}
        if(total!==row[j]*denominator)throw new Error("Invalid exact row basis");
      }
      return {weights,denominator};
    });
    return {basis,pivots,recipes};
  }catch(error){if(error!==budget)throw error;}
}
export const exactMatrixRuntime=Object.freeze({evaluateExactMatrixRows,applyExactMatrix,multiplyExactMatrices,identityExactMatrix,powerExactMatrix});

// --- Merged from src/native-tensor-dispatch.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Measured physical kernel choices. A cost receipt is never a proof or
// authority to install a backend: only existing, semantically admitted
// kernels can be selected by this table.

export const tensorDispatchSchema="gs-code/native-tensor-dispatch-v1";
const cpuModes=Object.freeze(["cpu-scalar","cpu-avx2","cpu-avx512"]);
const formats=new Set(["fp16","bf16","int8","int4","ggml-f32","ggml-f16","ggml-q8_0","ggml-q4_k","ggml-iq4_nl","ggml-bf16"]);
const _r14_3_fail=m=>{throw Error("GS tensor dispatch profile: "+m);};
const size=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>size(n)&&n>0;
const time=n=>Number.isFinite(n)&&n>=0;
const objectives=["latency","cpu-time"];
let cachedHost;
export function tensorDispatchHost(caps){
  const dynamic={platform:process.platform,arch:process.arch,node:process.versions.node,v8:process.versions.v8,
    cpu:cachedHost??=(cpus()[0]?.model??"unknown"),parallelism:availableParallelism(),buildId:caps.buildId??null,
    supported:caps.supported.filter(x=>cpuModes.includes(x)),
    omp:["OMP_DYNAMIC","OMP_THREAD_LIMIT","OMP_PROC_BIND","OMP_PLACES","OMP_WAIT_POLICY","GOMP_SPINCOUNT","GOMP_CPU_AFFINITY"].map(k=>[k,process.env[k]??null])};
  return {identity:hashObject(dynamic),...dynamic};
}
export function tensorDispatchKey(op,m,k,n,format,group=0,payloadBytes=0){
  return op==="packed"?JSON.stringify([op,m,k,n,format,group,payloadBytes]):JSON.stringify([op,m,k,n]);
}
function validateKey(key){
  if(typeof key!=="string"||key.length>512)_r14_3_fail("invalid operation identity");
  let a;try{a=JSON.parse(key);}catch{_r14_3_fail("invalid operation identity");}
  if(!Array.isArray(a)||!["packed","matmul","accumulate","scores","delta"].includes(a[0])||
     a.length!==(a[0]==="packed"?7:4)||!a.slice(1,4).every(positive)||
     a[0]==="packed"&&(!formats.has(a[4])||!size(a[5])||!positive(a[6]))||
     JSON.stringify(a)!==key)_r14_3_fail("invalid operation extent");
  return a;
}
const profiles=new WeakSet(),indexes=new WeakMap();
function freeze(x){if(x&&typeof x==="object"){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;}
export function normalizeTensorDispatchProfile(input){
  if(profiles.has(input))return input;
  if(!input||input.schema!==tensorDispatchSchema||!input.host||typeof input.host.identity!=="string"||
     !Array.isArray(input.host.supported)||!positive(input.host.parallelism)||!Array.isArray(input.cases)||input.cases.length>4096)
    _r14_3_fail("invalid schema");
  const {identity,...host}=input.host;
  if(hashObject(host)!==identity||host.supported.some(m=>!cpuModes.includes(m))||new Set(host.supported).size!==host.supported.length)
    _r14_3_fail("invalid host identity");
  const index=new Map(),cases=[];
  for(const entry of input.cases){
    const shape=validateKey(entry?.key);
    if(index.has(entry.key)||!Array.isArray(entry.choices)||!entry.choices.length||entry.choices.length>64)_r14_3_fail("invalid measured choices");
    const seen=new Set(),choices=[];
    for(const c of entry.choices){
      if(!c||!host.supported.includes(c.backend)||!positive(c.threads)||c.threads>host.parallelism||
         (shape[0]!=="packed"||!shape[4].startsWith("ggml-"))&&c.threads!==1||
         !time(c.wallNs)||c.wallNs===0||!time(c.cpuNs)||!positive(c.samples)||c.samples<3)_r14_3_fail("invalid measured cost");
      const k=c.backend+":"+c.threads;if(seen.has(k))_r14_3_fail("duplicate measured choice");seen.add(k);
      choices.push({backend:c.backend,threads:c.threads,wallNs:c.wallNs,cpuNs:c.cpuNs,samples:c.samples});
    }
    choices.sort((a,b)=>a.backend.localeCompare(b.backend)||a.threads-b.threads);
    const record={key:entry.key,choices};cases.push(record);index.set(record.key,record);
  }
  cases.sort((a,b)=>a.key.localeCompare(b.key));
  const profile={schema:tensorDispatchSchema,host:structuredClone(input.host),cases};
  const profileId=hashObject(profile);
  if(input.identity!==undefined&&input.identity!==profileId)_r14_3_fail("profile identity mismatch");
  const value=freeze({...profile,identity:profileId});
  profiles.add(value);indexes.set(value,index);return value;
}
export function createTensorDispatchProfile(caps,cases){
  return normalizeTensorDispatchProfile({schema:tensorDispatchSchema,host:tensorDispatchHost(caps),cases});
}
// Exact shape lookup and a constrained objective. Missing or foreign
// measurements simply retain the existing backend heuristic.
export function createTensorDispatchPolicy(input,caps,{objective="latency",minGainBps=500}={}){
  if(!objectives.includes(objective)||!size(minGainBps)||minGainBps>=10000)_r14_3_fail("invalid objective");
  const profile=normalizeTensorDispatchProfile(input),host=tensorDispatchHost(caps),
    compatible=profile.host.identity===host.identity,index=indexes.get(profile),metric=objective==="latency"?"wallNs":"cpuNs";
  const describe=()=>({identity:profile.identity,objective,compatible,reason:compatible?"matched-host":"different-host",cases:profile.cases.length,minGainBps});
  function choose(key,fallback,maxThreads){
    if(!compatible)return;
    const entry=index.get(key);if(!entry)return;
    const choices=entry.choices.filter(c=>caps.supported.includes(c.backend)&&c.threads<=maxThreads);
    if(!choices.length)return;
    let best=choices[0];
    for(const c of choices)if(c[metric]<best[metric]||c[metric]===best[metric]&&(c.wallNs<best.wallNs||c.wallNs===best.wallNs&&c.threads<best.threads))best=c;
    const base=choices.find(c=>c.backend===fallback.backend&&c.threads===fallback.threads);
    // Measured near-ties do not justify changing the established route.
    if(base&&best[metric]>=base[metric]*(1-minGainBps/10000))best=base;
    return {backend:best.backend,threads:best.threads,wallNs:best.wallNs,cpuNs:best.cpuNs};
  }
  // Lazy derivation from the same canonical measurements. Predicted
  // shapes do not enter choose(): they nominate a local experiment,
  // and only its measured receipt may become an exact dispatch case.
  let groups;
  const fitted=new Map(),routeKey=c=>JSON.stringify([c.backend,c.threads]);
  function collect(){
    if(groups)return groups;
    groups=new Map();
    for(const entry of profile.cases){
      const footprint=nativeTensorCostFootprint(JSON.parse(entry.key));
      if(!footprint)continue;
      let group=groups.get(footprint.regime);
      if(!group)groups.set(footprint.regime,group=new Map());
      for(const c of entry.choices){
        const id=routeKey(c);let row=group.get(id);
        if(!row)group.set(id,row={backend:c.backend,threads:c.threads,observations:[]});
        row.observations.push({...footprint,ns:c[metric]});
      }
    }
    return groups;
  }
  function forecast(key,fallback,maxThreads=host.parallelism){
    if(!fallback||!cpuModes.includes(fallback.backend)||!positive(fallback.threads)||!positive(maxThreads))
      _r14_3_fail("invalid forecast route");
    const shape=validateKey(key),footprint=nativeTensorCostFootprint(shape),
      common={schema:"gs-code/native-tensor-cost-forecast-v1",profile:profile.identity,objective,key};
    if(!compatible)return {...common,status:"different-host",estimates:[]};
    const allowed=c=>caps.supported.includes(c.backend)&&c.threads<=maxThreads&&
      (shape[0]!=="packed"||!shape[4].startsWith("ggml-")?c.threads===1:c.threads<=Math.max(1,Math.floor(shape[3]/32)));
    const entry=index.get(key);
    if(entry){
      const estimates=entry.choices.filter(allowed).map(c=>({backend:c.backend,threads:c.threads,
        ns:c[metric],lowerNs:c[metric],upperNs:c[metric],measured:true}));
      const limit=shape[0]==="packed"&&shape[4].startsWith("ggml-")?Math.min(maxThreads,Math.max(1,Math.floor(shape[3]/32))):1;
      return {...common,status:"measured",estimates,selected:choose(key,fallback,limit)??null};
    }
    if(!footprint)return {...common,status:"unsupported-operation",estimates:[]};
    const group=collect().get(footprint.regime),estimates=[];
    for(const [id,row] of group??[]){
      if(!allowed(row))continue;
      const cacheKey=JSON.stringify([footprint.regime,id]);
      if(!fitted.has(cacheKey)){
        // A zero CPU-time sample is below timer resolution, not free
        // computation. Ambiguous same-shape storage receipts cannot fit
        // a single physical law; retain exact lookup for those cases.
        const unique=new Set(row.observations.map(x=>JSON.stringify(x.shape)));
        fitted.set(cacheKey,row.observations.some(x=>x.ns<=0)||unique.size!==row.observations.length?null:
          fitNativePhysicalCost(row.observations)??null);
      }
      const model=fitted.get(cacheKey),estimate=model?.estimate(footprint);
      if(estimate)estimates.push({backend:row.backend,threads:row.threads,...estimate,
        model:model.describe()});
    }
    estimates.sort((a,b)=>a.ns-b.ns||routeKey(a).localeCompare(routeKey(b)));
    const baseline=estimates.find(c=>routeKey(c)===routeKey(fallback)),best=estimates[0],
      nominee=baseline&&best&&routeKey(best)!==routeKey(baseline)&&best.ns<baseline.ns*(1-minGainBps/10000)?best:undefined;
    return {...common,status:estimates.length?"estimated":"insufficient-support",footprint,estimates,
      ...(baseline?{baseline:{backend:baseline.backend,threads:baseline.threads,ns:baseline.ns}}:{}),
      nomination:nominee?{backend:nominee.backend,threads:nominee.threads,
        predictedGainBps:Math.round(10000*(1-nominee.ns/baseline.ns)),
        uncertainty:nominee.upperNs<baseline.lowerNs?"separated":"overlapping"}:null,
      scope:"Empirical local interpolation; nominate for independent exact numerical and cost validation"};
  }
  return Object.freeze({choose,forecast,describe});
}
let loaded;
export function configuredTensorDispatchPolicy(caps){
  const path=process.env.GS_CODE_TENSOR_DISPATCH_PROFILE,objective=process.env.GS_CODE_TENSOR_OBJECTIVE??"latency";
  if(!path)return;
  const host=tensorDispatchHost(caps),key=JSON.stringify([path,objective,host.identity]);
  if(loaded?.key===key)return loaded.policy;
  // This is an explicitly selected local measurement artifact. Read once
  // per process/path/objective/host, not in the hot kernel path.
  if(statSync(path).size>8*1024*1024)_r14_3_fail("profile exceeds 8 MiB");
  const policy=createTensorDispatchPolicy(JSON.parse(readFileSync(path,"utf8")),caps,{objective});
  loaded={key,policy};return policy;
}

// Whole-workload receipts guard against independent-kernel misranking.
// Paired runs rotate their execution order outside this deterministic
// selector. A median improvement and a strict majority of paired gains
// are both required; no timing evidence is a numerical proof.
function rankExecutionCostTrials(baseline,trials,{objective="latency",minGainBps=500}={},requireParity=false){
  if(!objectives.includes(objective)||!size(minGainBps)||minGainBps>=10000)_r14_3_fail("invalid trial objective");
  const metric=objective==="latency"?"wallNs":"cpuNs";
  const valid=s=>s&&time(s.wallNs)&&s.wallNs>0&&time(s.cpuNs)&&(!requireParity||s.mismatches===0)&&
    (s.work===undefined||positive(s.work));
  if(!Array.isArray(baseline)||baseline.length<3||!baseline.every(valid)||!Array.isArray(trials))_r14_3_fail("invalid baseline receipts");
  const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
  const base=median(baseline.map(s=>s[metric])),seen=new Set(),reports=[];
  for(const trial of trials){
    if(typeof trial?.name!=="string"||seen.has(trial.name)||!Array.isArray(trial.samples)||trial.samples.length!==baseline.length||
       !trial.samples.every(valid))_r14_3_fail("invalid candidate receipts");
    seen.add(trial.name);
    const cost=median(trial.samples.map(s=>s[metric])),wins=trial.samples.filter((s,i)=>s[metric]<baseline[i][metric]).length;
    const comparable=trial.samples.every((s,i)=>s.work===baseline[i].work);
    reports.push({name:trial.name,cost,baseline:base,wins,samples:baseline.length,
      ...(!comparable?{comparable:false}:{}),
      accepted:comparable&&cost<base*(1-minGainBps/10000)&&wins>baseline.length/2});
  }
  reports.sort((a,b)=>a.cost-b.cost||a.name.localeCompare(b.name));
  return {objective,minGainBps,selected:reports.find(r=>r.accepted)?.name??null,reports};
}

export function rankTensorDispatchTrials(baseline,trials,options){
  return rankExecutionCostTrials(baseline,trials,options,true);
}

export function tensorCostTrialName(route){
  if(!route||!cpuModes.includes(route.backend)||!positive(route.threads))_r14_3_fail("invalid physical trial route");
  return route.backend+":"+route.threads;
}
// Predictions can postpone obviously expensive candidates, but never
// remove unknown routes or the ordinary incumbent. The returned frontier
// is a research plan, not a dispatch profile or a proof of optimality.
export function planTensorForecastTrials(forecast,routes,fallback,{minGainBps=500}={}){
  if(!Array.isArray(routes)||!routes.length||!size(minGainBps)||minGainBps>=10000||
    !objectives.includes(forecast?.objective)||!Array.isArray(forecast.estimates))_r14_3_fail("invalid forecast trial plan");
  const names=routes.map(tensorCostTrialName),baseline=tensorCostTrialName(fallback);
  if(new Set(names).size!==names.length||!names.includes(baseline))_r14_3_fail("invalid forecast candidates");
  const estimates=new Map(),margin=1-minGainBps/10000;
  if(forecast.status==="estimated")for(const e of forecast.estimates){
    const name=tensorCostTrialName(e);
    if(!names.includes(name))continue;
    if(estimates.has(name)||![e.ns,e.lowerNs,e.upperNs].every(n=>time(n)&&n>0)||
      e.lowerNs>e.ns||e.upperNs<e.ns)_r14_3_fail("invalid forecast interval");
    estimates.set(name,{name,ns:e.ns,lowerNs:e.lowerNs,upperNs:e.upperNs});
  }
  const bestUpper=Math.min(Infinity,...[...estimates.values()].map(e=>e.upperNs)),
    kept=new Set(names.filter(n=>n===baseline||!estimates.has(n)||estimates.get(n).lowerNs*margin<=bestUpper));
  // Even a predicted incumbent advantage is tested against a challenger.
  if(kept.size===1&&names.length>1){
    const next=names.filter(n=>n!==baseline).sort((a,b)=>
      (estimates.get(a)?.lowerNs??0)-(estimates.get(b)?.lowerNs??0)||a.localeCompare(b))[0];
    kept.add(next);
  }
  const ordered=routes.map((r,i)=>({backend:r.backend,threads:r.threads,name:names[i]}));
  return freeze({schema:"gs-code/native-tensor-forecast-trials-v1",objective:forecast.objective,minGainBps,baseline,
    routes:ordered.filter(r=>kept.has(r.name)),deferred:ordered.filter(r=>!kept.has(r.name)),
    estimates:[...estimates.values()]});
}
// Reuse the established rotated-pair ranker. A violated optimistic bound
// or a slow/noisy local incumbent reopens the complete search. These
// bounds are empirical, so an admitted frontier is still a cost choice,
// not a transferable claim that every skipped route is slower.
export function assessTensorForecastTrials(plan,trials){
  const {objective,minGainBps,baseline,routes,deferred,estimates}=plan;
  if(!Array.isArray(trials)||!Array.isArray(routes)||!Array.isArray(deferred))_r14_3_fail("invalid forecast trial receipts");
  const byName=new Map(trials.map(t=>[t.name,t]));
  if(byName.size!==trials.length||trials.length!==routes.length||routes.some(r=>!byName.has(r.name)))
    return {status:"expand",reason:"incomplete-local-routes"};
  const base=byName.get(baseline),ranking=rankTensorDispatchTrials(base.samples,trials.filter(t=>t.name!==baseline),{objective,minGainBps}),
    selected=ranking.selected??baseline,metric=objective==="latency"?"wallNs":"cpuNs";
  if(!deferred.length)return {status:"complete",selected,ranking};
  const indexed=new Map(estimates.map(e=>[e.name,e]));
  for(const t of trials){
    const e=indexed.get(t.name);
    if(e){
      const median=t.samples.map(s=>s[metric]).sort((a,b)=>a-b)[Math.floor(t.samples.length/2)];
      if(median<e.lowerNs)return {status:"expand",reason:"optimistic-bound-violated",selected,ranking};
    }
  }
  const localUpper=Math.max(...byName.get(selected).samples.map(s=>s[metric])),
    deferredLower=Math.min(...deferred.map(r=>indexed.get(r.name).lowerNs)),
    qualified=localUpper<deferredLower*(1-minGainBps/10000);
  return {status:qualified?"qualified":"expand",...(!qualified?{reason:"local-cost-overlaps-deferred-routes"}:{}),
    selected,ranking,localUpperNs:localUpper,deferredLowerNs:deferredLower};
}

// Incremental search compares alternatives only with the baseline
// measured in the same rotated cohort. Relative ratios can nominate a
// winner across cohorts with different absolute costs; a final local
// pair must still confirm the nomination. No earlier trial is replayed.
export function rankTensorDispatchCohorts(cohorts,{baseline,objective="latency",minGainBps=500}={}){
  if(typeof baseline!=="string"||!Array.isArray(cohorts)||!cohorts.length)_r14_3_fail("invalid forecast cohorts");
  const seen=new Set(),reports=[],candidates=[];
  for(const trials of cohorts){
    if(!Array.isArray(trials)||trials.filter(t=>t.name===baseline).length!==1)_r14_3_fail("missing cohort baseline");
    const alternatives=trials.filter(t=>t.name!==baseline);
    for(const t of alternatives){
      if(seen.has(t.name))_r14_3_fail("duplicate cohort alternative");
      seen.add(t.name);
    }
    const ranking=rankTensorDispatchTrials(trials.find(t=>t.name===baseline).samples,alternatives,{objective,minGainBps});
    reports.push(ranking);
    for(const r of ranking.reports)if(r.accepted&&r.baseline>0)candidates.push({...r,ratio:r.cost/r.baseline});
  }
  candidates.sort((a,b)=>a.ratio-b.ratio||a.name.localeCompare(b.name));
  return {selected:candidates[0]?.name??baseline,candidates,cohorts:reports};
}

// Online whole-step feedback. This is an economic selector over existing
// exact execution routes, not a new kernel, proof, or speculative rerun.
// Cases retain only a bounded number of timing receipts. Each observation
// comes from one successful real request.
// Durable evidence stores measured samples, not a caller-supplied choice.
// Replay uses exactly the ranking function used by live execution.
export function tensorExecutionCaseId(context){
  return hashObject(["gs-code/execution-cost-case-v1",context]);
}
const costId=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
function validAffinity(c){
  return c.family===undefined&&c.subject===undefined||costId(c.family)&&costId(c.subject);
}
// A family is a physical-cost premise, never a numerical equivalence.
export function tensorExecutionFamilyId(c){
  if(!validAffinity(c))_r14_3_fail("invalid execution cost family");
  return c.family===undefined?undefined:hashObject(["gs-code/execution-cost-family-v1",c.family,c.choices,c.objective,c.samples,c.validationSamples,c.minGainBps]);
}
function candidateReceipt(r){
  return {route:r.name,costNs:r.cost,wins:r.wins,samples:r.samples,accepted:r.accepted,...(r.comparable===false?{comparable:false}:{})};
}
function validatePair(c,v,route){
  if(!v||v.route!==route||!Array.isArray(v.samples)||v.samples.length!==2||
    v.samples.some(a=>!Array.isArray(a)||a.length!==c.validationSamples))_r14_3_fail("incomplete durable execution validation");
  return rankExecutionCostTrials(v.samples[0],[{name:v.route,samples:v.samples[1]}],{objective:c.objective,minGainBps:c.minGainBps});
}
export function replayTensorExecutionEvidence(body){
  const c=body?.context;
  if(!c||typeof c.key!=="string"||!Array.isArray(c.choices)||c.choices.length<2||
    c.choices.some(x=>typeof x!=="string")||new Set(c.choices).size!==c.choices.length||
    !objectives.includes(c.objective)||!positive(c.samples)||c.samples<3||
    !positive(c.validationSamples)||c.validationSamples<3||!size(c.minGainBps)||c.minGainBps>=10000||!validAffinity(c))
    _r14_3_fail("invalid durable execution evidence");
  const baseline=c.choices[0],options={objective:c.objective,minGainBps:c.minGainBps};
  let guidance;
  if(body.guidance!==undefined){
    const g=body.guidance;
    if(!c.family||!g||g.route===baseline||!c.choices.includes(g.route)||!Array.isArray(g.sources)||
      !g.sources.length||g.sources.length>8||!g.sources.every(costId)||new Set(g.sources).size!==g.sources.length)
      _r14_3_fail("invalid related execution evidence");
    const checked=validatePair(c,g,g.route),v=checked.reports[0];
    guidance={route:g.route,sources:[...g.sources],outcome:checked.selected?"accepted":"rejected",validation:v};
    if(body.measurements===null){
      if(!checked.selected||body.validation!==null)_r14_3_fail("unvalidated related execution route");
      return {baseline,baselineNs:v.baseline,candidates:[candidateReceipt(v)],nominated:g.route,
        stage:"validated",selected:g.route,validation:v,guidance};
    }
    if(checked.selected)_r14_3_fail("unexpected full exploration after accepted guidance");
  }
  if(!Array.isArray(body.measurements)||body.measurements.length!==c.choices.length||
    body.measurements.some(a=>!Array.isArray(a)||a.length!==c.samples))_r14_3_fail("invalid durable execution evidence");
  const ranked=rankExecutionCostTrials(body.measurements[0],c.choices.slice(1).map((name,i)=>({name,samples:body.measurements[i+1]})),options),
    common={baseline,baselineNs:ranked.reports[0].baseline,candidates:ranked.reports.map(candidateReceipt),...(guidance?{guidance}:{})};
  if(!ranked.selected){
    if(body.validation!==null)_r14_3_fail("unexpected durable validation");
    return {...common,stage:"baseline",selected:baseline};
  }
  const checked=validatePair(c,body.validation,ranked.selected);
  return {...common,nominated:ranked.selected,stage:checked.selected?"validated":"rejected",
    selected:checked.selected??baseline,validation:checked.reports[0]};
}

export function createTensorExecutionFeedback({maxCases=32,samples=3,validationSamples=3,recheckEvery=32,minGainBps=500,knowledge}={}){
  if(!positive(maxCases)||!positive(samples)||samples<3||!positive(validationSamples)||validationSamples<3||!positive(recheckEvery)||!size(minGainBps)||minGainBps>=10000)
    _r14_3_fail("invalid online feedback configuration");
  const cases=new Map(),pending=new WeakMap();
  let requests=0,explorations=0,decisions=0,evictions=0,knowledgeHits=0,knowledgeWrites=0,knowledgeErrors=0,knowledgeConflicts=0,
    guided=0,guidedAccepted=0,guidedRejected=0;
  function durableContext(key,choices,objective,affinity={}){
    if(!validAffinity(affinity))_r14_3_fail("invalid execution cost family");
    return {key,choices:[...choices],objective,samples,validationSamples,minGainBps,
      ...(affinity.family?{family:affinity.family,subject:affinity.subject}:{})};
  }
  function guide(entry){
    if(!knowledge?.related||!entry.context.family||entry.choices.length<2||entry.knowledgeId)return;
    try{
      const hint=knowledge.related(entry.context);
      if(!hint)return;
      if(hint.route===entry.baseline||!entry.choices.includes(hint.route)||!Array.isArray(hint.sources)||
        !hint.sources.length||hint.sources.length>8||!hint.sources.every(costId)||new Set(hint.sources).size!==hint.sources.length)
        _r14_3_fail("invalid related execution nomination");
      entry.guide={route:hint.route,sources:[...hint.sources],warm:0,position:0,samples:[[],[]]};
      guided++;
    }catch{knowledgeErrors++;}
  }
  function reuse(entry,context){
    if(!knowledge||entry.choices.length<2)return;
    try{
      const saved=knowledge.lookup(context);
      if(!saved||saved.id===entry.knowledgeId&&Boolean(saved.expired)===Boolean(entry.knowledgeExpired))return;
      // Replay is performed by the store; never permit a foreign route
      // to enter an execution case. In-flight tickets become stale.
      if(!entry.choices.includes(saved.decision.selected))_r14_3_fail("foreign durable route");
      entry.knowledgeId=saved.id;entry.knowledgeRevision=saved.revision;entry.knowledgeExpired=Boolean(saved.expired);
      entry.selected=saved.expired?entry.baseline:saved.decision.selected;
      entry.decision=saved.expired?null:freeze(structuredClone(saved.decision));
      entry.warm=saved.expired?0:entry.choices.length;
      entry.position=saved.expired?0:entry.choices.length*samples;
      entry.guide=null;entry.rejectedGuide=null;entry.guidedComplete=!saved.expired&&saved.decision.guidance?.outcome==="accepted";
      if(entry.guidedComplete)entry.position=0;
      entry.nomination=null;entry.validation=null;entry.validationPosition=0;entry.settled=0;entry.serial++;
      entry.samples=Object.fromEntries(entry.choices.map(c=>[c,[]]));
      if(!saved.expired)knowledgeHits++;
    }catch{knowledgeErrors++;}
  }
  function retain(entry,validation,acceptedGuide){
    if(!knowledge)return;
    try{
      const evidence={context:entry.context,measurements:acceptedGuide?null:entry.choices.map(c=>entry.samples[c]),validation,
        ...((acceptedGuide??entry.rejectedGuide)?{guidance:acceptedGuide??entry.rejectedGuide}:{})};
      // The same replayed decision is exposed live and after restart.
      if(evidence.guidance)entry.decision=freeze(replayTensorExecutionEvidence(evidence));
      const saved=knowledge.record(evidence,entry.knowledgeId);
      if(saved.status==="stored"||saved.status==="reused"){
        entry.knowledgeId=saved.id;entry.knowledgeRevision=saved.revision;entry.knowledgeExpired=false;
        if(saved.status==="stored")knowledgeWrites++;
      }else if(saved.status==="conflict")knowledgeConflicts++;
    }catch{knowledgeErrors++;}
  }
  function acquire(key,choices,objective,affinity){
    if(typeof key!=="string"||!Array.isArray(choices)||!choices.length||choices.some(c=>typeof c!=="string")||
      new Set(choices).size!==choices.length||!objectives.includes(objective))_r14_3_fail("invalid online execution choices");
    const context=durableContext(key,choices,objective,affinity),identity=JSON.stringify(context);
    let entry=cases.get(identity);
    const fresh=!entry;
    if(fresh){
      entry={key,context,choices:[...choices],objective,baseline:choices[0],selected:choices[0],
        warm:0,position:0,settled:0,epoch:0,serial:0,requests:0,explorations:0,
        samples:Object.fromEntries(choices.map(c=>[c,[]])),nomination:null,validationPosition:0,validation:null,decision:null};
      if(cases.size>=maxCases){cases.delete(cases.keys().next().value);evictions++;}
    }
    // Refresh a local case on demand: another process may have completed
    // its experiment since this model was opened.
    reuse(entry,context);
    if(fresh&&!entry.knowledgeId)guide(entry);
    cases.delete(identity);cases.set(identity,entry);
    const count=choices.length;
    let phase="steady",route=entry.selected;
    if(count>1){
      if(entry.guide){
        const g=entry.guide,pair=[entry.baseline,g.route];
        if(g.warm<2){phase="guided-warmup";route=pair[g.warm];}
        else{phase="guided-validate";route=pair[(Math.floor(g.position/2)+g.position%2)%2];}
      }else if(entry.warm<count){phase="warmup";route=choices[entry.warm];}
      else if(!entry.guidedComplete&&entry.position<count*samples){
        phase="measure";
        const round=Math.floor(entry.position/count),offset=entry.position%count;
        route=choices[(round+offset)%count];
      }else if(entry.nomination&&entry.validationPosition<2*validationSamples){
        phase="validate";
        const pair=[entry.baseline,entry.nomination],round=Math.floor(entry.validationPosition/2),offset=entry.validationPosition%2;
        route=pair[(round+offset)%2];
      }
    }
    const ticket=Object.freeze({route,phase,epoch:entry.epoch,objective,
      ...(entry.guide?{guidance:freeze({route:entry.guide.route,sources:[...entry.guide.sources]})}:{})});
    pending.set(ticket,{identity,entry,serial:entry.serial});return ticket;
  }
  function decide(entry){
    // Share the cost ranking with offline dispatch calibration, but do
    // not invent per-request parity receipts for a live observation.
    const ranked=rankExecutionCostTrials(entry.samples[entry.baseline],
      entry.choices.filter(name=>name!==entry.baseline).map(name=>({name,samples:entry.samples[name]})),
      {objective:entry.objective,minGainBps});
    entry.nomination=ranked.selected;
    const candidates=ranked.reports.map(r=>({route:r.name,costNs:r.cost,wins:r.wins,samples:r.samples,accepted:r.accepted,...(r.comparable===false?{comparable:false}:{})}));
    if(entry.nomination){
      entry.validation=Object.fromEntries([entry.baseline,entry.nomination].map(c=>[c,[]]));
      entry.validationPosition=0;
      entry.decision=freeze({stage:"nominated",baseline:entry.baseline,baselineNs:ranked.reports[0].baseline,
        nominated:entry.nomination,selected:entry.selected,candidates});
    }else{
      entry.selected=entry.baseline;
      entry.decision=freeze({stage:"baseline",baseline:entry.baseline,baselineNs:ranked.reports[0].baseline,
        selected:entry.selected,candidates});
      decisions++;retain(entry,null);
    }
  }
  function validate(entry){
    const nominated=entry.nomination,ranked=rankExecutionCostTrials(entry.validation[entry.baseline],
      [{name:nominated,samples:entry.validation[nominated]}],{objective:entry.objective,minGainBps});
    entry.selected=ranked.selected??entry.baseline;
    entry.decision=freeze({...entry.decision,stage:ranked.selected?"validated":"rejected",
      selected:entry.selected,validation:ranked.reports[0]});
    retain(entry,{route:nominated,samples:[entry.validation[entry.baseline],entry.validation[nominated]]});
    entry.nomination=null;entry.validation=null;decisions++;
  }
  function observe(ticket,receipt){
    const p=pending.get(ticket);pending.delete(ticket);
    if(!p)_r14_3_fail("unknown online execution observation");
    if(!receipt||!time(receipt.wallNs)||!time(receipt.cpuNs)||receipt.wallNs<=0||receipt.work!==undefined&&!positive(receipt.work))_r14_3_fail("invalid online execution receipt");
    // A completed computation must not become an apparent failed
    // transaction because a nested demand changed or evicted its case.
    if(cases.get(p.identity)!==p.entry||p.serial!==p.entry.serial)
      return {...ticket,selected:p.entry.selected,...receipt,discarded:"stale-case"};
    const e=p.entry;e.serial++;e.requests++;requests++;
    let decision;
    if(ticket.phase!=="steady"){explorations++;e.explorations++;}
    if(ticket.phase==="guided-warmup")e.guide.warm++;
    else if(ticket.phase==="guided-validate"){
      const g=e.guide;
      g.samples[ticket.route===e.baseline?0:1].push({wallNs:receipt.wallNs,cpuNs:receipt.cpuNs,work:receipt.work});g.position++;
      if(g.position===2*validationSamples){
        const guidance={route:g.route,sources:g.sources,samples:g.samples},
          checked=validatePair(e.context,guidance,g.route);
        e.guide=null;
        if(checked.selected){
          e.selected=g.route;e.warm=e.choices.length;e.guidedComplete=true;e.settled=0;
          e.decision=freeze(replayTensorExecutionEvidence({context:e.context,measurements:null,validation:null,guidance}));
          guidedAccepted++;decisions++;retain(e,null,guidance);decision=e.decision;
        }else{
          // The new workload did not confirm the related observation.
          // Retain this negative evidence with the ordinary experiment.
          e.rejectedGuide=guidance;guidedRejected++;
          e.warm=0;e.position=0;
          decision=freeze({stage:"guidance-rejected",selected:e.baseline,
            guidance:{route:g.route,sources:g.sources,outcome:"rejected",validation:checked.reports[0]}});
        }
      }
    }else if(ticket.phase==="warmup")e.warm++;
    else if(ticket.phase==="measure"){
      e.samples[ticket.route].push({wallNs:receipt.wallNs,cpuNs:receipt.cpuNs,work:receipt.work});e.position++;
      if(e.position===e.choices.length*samples){decide(e);e.settled=0;decision=e.decision;}
    }else if(ticket.phase==="validate"){
      e.validation[ticket.route].push({wallNs:receipt.wallNs,cpuNs:receipt.cpuNs,work:receipt.work});e.validationPosition++;
      if(e.validationPosition===2*validationSamples){validate(e);e.settled=0;decision=e.decision;}
    }else if(e.choices.length>1&&++e.settled===recheckEvery){
      e.position=0;e.epoch++;e.settled=0;e.nomination=null;e.validation=null;e.validationPosition=0;
      e.guidedComplete=false;e.rejectedGuide=null;
      e.samples=Object.fromEntries(e.choices.map(c=>[c,[]]));
    }
    return {route:ticket.route,phase:ticket.phase,epoch:ticket.epoch,objective:e.objective,
      selected:e.selected,wallNs:receipt.wallNs,cpuNs:receipt.cpuNs,...(ticket.guidance?{guidance:ticket.guidance}:{}),
      ...(decision?{decision}:{}),...(e.knowledgeId?{knowledge:{id:e.knowledgeId,revision:e.knowledgeRevision}}:{})};
  }
  function describe(){
    return {schema:"gs-code/native-execution-feedback-v1",maxCases,samples,validationSamples,recheckEvery,minGainBps,requests,explorations,decisions,evictions,
      ...(knowledge?{knowledge:{hits:knowledgeHits,writes:knowledgeWrites,errors:knowledgeErrors,conflicts:knowledgeConflicts,guided,guidedAccepted,guidedRejected}}:{}),
      cases:[...cases.values()].map(e=>({key:e.key,choices:[...e.choices],objective:e.objective,selected:e.selected,
        epoch:e.epoch,requests:e.requests,explorations:e.explorations,measuredSamples:e.position,validationSamples:e.validationPosition,
        decision:e.decision?structuredClone(e.decision):null,...(e.context.family?{family:e.context.family,subject:e.context.subject}:{}),...(e.knowledgeId?{knowledge:{id:e.knowledgeId,revision:e.knowledgeRevision}}:{})}))};
  }
  return Object.freeze({acquire,observe,describe});
}

// --- Merged from src/native-tensor-dispatch.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Placement of immutable values in physical memory domains. A kernel
// can access several domains (e.g. host and mapped linear memory).
// Distinct domains require an explicit whole-value transfer. This module
// plans existing ordered operations; it never grants device capabilities.
const _r14_3__r13g1_fail=m=>{throw Error("GS device placement: "+m);};
const _r13g1_size=n=>Number.isSafeInteger(n)&&n>=0;
const cost=n=>Number.isFinite(n)&&n>=0;
const name=s=>typeof s==="string"&&s.length>0;
function transferCost(link,bytes){
  if(link.extents.has(bytes))return link.extents.get(bytes);
  if(!link.estimated.has(bytes))link.estimated.set(bytes,
    link.costModel?.estimate({shape:[bytes],work:0,bytes})?.upperNs??(link.latencyNs+link.nsPerByte*bytes));
  return link.estimated.get(bytes);
}
const key=(...xs)=>JSON.stringify(xs);
const add=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))_r14_3__r13g1_fail("byte extent overflow");return n;};
function normalize(input){
  if(!input||!name(input.numericPolicy)||!Array.isArray(input.domains)||!Array.isArray(input.engines)||
     !Array.isArray(input.links)||!Array.isArray(input.inputs)||!Array.isArray(input.operations)||!Array.isArray(input.outputs))_r14_3__r13g1_fail("invalid problem");
  const domains=new Map(),engines=new Map(),links=new Map(),values=new Map(),last=new Map();
  for(const d of input.domains){
    if(!name(d.id)||domains.has(d.id)||!_r13g1_size(d.capacityBytes)||!_r13g1_size(d.pinnedBytes??0)||(d.pinnedBytes??0)>d.capacityBytes)_r14_3__r13g1_fail("invalid domain");
    domains.set(d.id,{id:d.id,capacityBytes:d.capacityBytes,pinnedBytes:d.pinnedBytes??0});
  }
  for(const e of input.engines){
    if(!name(e.id)||engines.has(e.id)||typeof e.available!=="boolean"||!name(e.numericPolicy)||
       !domains.has(e.outputDomain)||!Array.isArray(e.readDomains)||!e.readDomains.length||
       new Set(e.readDomains).size!==e.readDomains.length||e.readDomains.some(d=>!domains.has(d)))_r14_3__r13g1_fail("invalid engine");
    engines.set(e.id,{...e,readDomains:[...e.readDomains]});
  }
  for(const l of input.links){
    if(!domains.has(l.from)||!domains.has(l.to)||l.from===l.to||!cost(l.latencyNs)||!cost(l.nsPerByte)||links.has(key(l.from,l.to)))_r14_3__r13g1_fail("invalid transfer link");
    const extents=new Map();
    if(l.extents!==undefined){
      if(!Array.isArray(l.extents))_r14_3__r13g1_fail("invalid measured transfer extents");
      for(const e of l.extents){
        if(!_r13g1_size(e.bytes)||!e.bytes||!cost(e.ns)||extents.has(e.bytes))_r14_3__r13g1_fail("invalid measured transfer extent");
        extents.set(e.bytes,e.ns);
      }
    }
    const costModel=extents.size>=6&&[...extents.values()].every(ns=>ns>0)?
      fitNativePhysicalCost([...extents].map(([bytes,ns])=>({shape:[bytes],work:0,bytes,ns}))):undefined;
    links.set(key(l.from,l.to),{...l,extents,costModel,estimated:new Map()});
  }
  const define=(id,bytes)=>{if(!name(id)||values.has(id)||!_r13g1_size(bytes)||bytes===0)_r14_3__r13g1_fail("invalid value");values.set(id,bytes);};
  for(const v of input.inputs){define(v.id,v.bytes);if(!domains.has(v.domain))_r14_3__r13g1_fail("invalid input domain");last.set(v.id,-1);}
  for(let i=0;i<input.operations.length;i++){
    const op=input.operations[i];
    if(!Array.isArray(op.args)||op.args.some(a=>!values.has(a))||!Array.isArray(op.choices)||!op.choices.length)_r14_3__r13g1_fail("invalid operation dependencies");
    const ids=new Set();
    for(const c of op.choices){
      if(!engines.has(c.engine)||ids.has(c.engine)||!cost(c.computeNs)||!_r13g1_size(c.scratchBytes??0))_r14_3__r13g1_fail("invalid kernel cost");
      ids.add(c.engine);
    }
    for(const a of op.args)last.set(a,i);
    define(op.id,op.bytes);last.set(op.id,i);
  }
  for(const o of input.outputs){
    if(!values.has(o.id)||!domains.has(o.domain))_r14_3__r13g1_fail("invalid export");last.set(o.id,input.operations.length);
  }
  return {input,domains,engines,links,values,last};
}
function empty(p){
  const memory=new Map([...p.domains].map(([d,v])=>[d,v.pinnedBytes]));
  return {resident:new Map(),memory,peak:new Map(memory),ns:0,copyBytes:0,copyNs:0,computeNs:0,tail:null};
}
function clone(s){
  return {...s,resident:new Map([...s.resident].map(([v,ds])=>[v,new Set(ds)])),memory:new Map(s.memory),peak:new Map(s.peak)};
}
function reserve(p,s,d,bytes){
  const n=add(s.memory.get(d),bytes);
  if(n>p.domains.get(d).capacityBytes)return false;
  s.memory.set(d,n);s.peak.set(d,Math.max(s.peak.get(d),n));return true;
}
function release(s,d,bytes){s.memory.set(d,s.memory.get(d)-bytes);}
function put(p,s,id,d){
  if(s.resident.get(id)?.has(d))return false;
  if(!reserve(p,s,d,p.values.get(id)))return false;
  if(!s.resident.has(id))s.resident.set(id,new Set());
  s.resident.get(id).add(d);
  s.trace?.push({kind:"allocate",id,domain:d,bytes:p.values.get(id)});
  return true;
}
function drop(p,s,id,d){
  const ds=s.resident.get(id);if(!ds?.delete(d))_r14_3__r13g1_fail("release of absent value");
  release(s,d,p.values.get(id));if(!ds.size)s.resident.delete(id);
  s.trace?.push({kind:"release",id,domain:d});
}
function copy(p,s,id,from,to){
  const l=p.links.get(key(from,to)),bytes=p.values.get(id);
  if(!l||!s.resident.get(id)?.has(from)||!put(p,s,id,to))return false;
  const ns=transferCost(l,bytes);
  if(!cost(ns))_r14_3__r13g1_fail("transfer cost overflow");
  s.copyBytes=add(s.copyBytes,bytes);s.copyNs+=ns;s.ns+=ns;if(!cost(s.ns))_r14_3__r13g1_fail("total cost overflow");
  s.trace?.push({kind:"copy",id,from,to,bytes});
  return true;
}
function initial(p,trace){
  const s=empty(p);s.trace=trace;
  for(const v of p.input.inputs){
    if(!put(p,s,v.id,v.domain))_r14_3__r13g1_fail("initial memory capacity");
    trace?.push({kind:"input",id:v.id,domain:v.domain});
  }
  for(const [id,ds] of s.resident)if(p.last.get(id)<0)for(const d of [...ds])drop(p,s,id,d);
  return s;
}
function pruneDead(p,s,i){
  for(const [id,ds] of s.resident)if(p.last.get(id)<=i)for(const d of [...ds])drop(p,s,id,d);
}
function access(p,s,id,domains){
  const current=s.resident.get(id);if(!current)return;
  if(domains.some(d=>current.has(d)))return {id,domain:domains.find(d=>current.has(d))};
  const candidates=[];
  for(const from of current)for(const to of domains){
    const l=p.links.get(key(from,to)),bytes=p.values.get(id);
    if(l&&s.memory.get(to)+bytes<=p.domains.get(to).capacityBytes)candidates.push({from,to,ns:transferCost(l,bytes)});
  }
  candidates.sort((a,b)=>a.ns-b.ns||a.to.localeCompare(b.to)||a.from.localeCompare(b.from));
  const c=candidates[0];if(!c||!copy(p,s,id,c.from,c.to))return;
  return {id,domain:c.to,from:c.from};
}
function step(p,base,i,choice,retain){
  const op=p.input.operations[i],engine=p.engines.get(choice.engine);
  if(!engine.available||engine.numericPolicy!==p.input.numericPolicy)return;
  const s=clone(base),reads=[],copies=[];
  for(const id of op.args){
    const r=access(p,s,id,engine.readDomains);if(!r)return;
    reads.push({id,domain:r.domain});if(r.from!==undefined)copies.push({id,from:r.from,to:r.domain});
  }
  const d=engine.outputDomain,scratch=choice.scratchBytes??0;
  if(!reserve(p,s,d,scratch)||!put(p,s,op.id,d))return;
  release(s,d,scratch);s.computeNs+=choice.computeNs;s.ns+=choice.computeNs;if(!cost(s.ns))_r14_3__r13g1_fail("total cost overflow");
  pruneDead(p,s,i);
  const releases=[];
  if(!retain)for(const c of copies)if(s.resident.get(c.id)?.size>1){
    drop(p,s,c.id,c.to);releases.push({id:c.id,domain:c.to});
  }
  s.tail={action:{id:op.id,engine:engine.id,reads,copies,releases},previous:s.tail};return s;
}
function stateKey(s,physical=false){
  const resident=[...s.resident].sort(([a],[b])=>a.localeCompare(b)).map(([v,ds])=>[v,[...ds].sort()]);
  // A physical consumer can distinguish otherwise equivalent live
  // frontiers by their accumulated arena demand. Keep those alternatives
  // within the same bounded search, instead of losing a smaller layout
  // simply because a faster route reached the same final values.
  return physical?key(resident,[...s.peak]):key(resident);
}
function finish(p,base){
  const s=clone(base),exports=[];
  for(const o of p.input.outputs){
    const r=access(p,s,o.id,[o.domain]);if(!r)return;
    exports.push({id:o.id,domain:o.domain,...(r.from===undefined?{}:{from:r.from})});
  }
  const actions=[];for(let t=s.tail;t;t=t.previous)actions.push(t.action);actions.reverse();
  return {actions,exports,estimatedNs:s.ns,computeNs:s.computeNs,transferNs:s.copyNs,transferBytes:s.copyBytes,peakBytes:Object.fromEntries(s.peak)};
}
// Fixed topological order, direct links, retained or transient new replicas.
// Equivalent resident frontiers are coalesced. A bounded beam keeps planning
// independent of tensor payload size; a failed search is not infeasibility.
export function planNativeDevicePlacement(input,{maxStates=128,evaluate}={}){
  if(!Number.isSafeInteger(maxStates)||maxStates<1||maxStates>4096)_r14_3__r13g1_fail("invalid search budget");
  if(evaluate!==undefined&&typeof evaluate!=="function")_r14_3__r13g1_fail("invalid physical evaluation");
  const p=normalize(input);let states=[initial(p)],pruned=0,expanded=0;
  for(let i=0;i<input.operations.length;i++){
    const next=new Map();
    for(const s of states)for(const c of input.operations[i].choices)for(const retain of [true,false]){
      expanded++;const n=step(p,s,i,c,retain);if(!n)continue;
      const k=stateKey(n,evaluate!==undefined),old=next.get(k);
      if(!old||n.ns<old.ns||n.ns===old.ns&&n.copyBytes<old.copyBytes)next.set(k,n);
    }
    states=[...next.values()].sort((a,b)=>a.ns-b.ns||a.copyBytes-b.copyBytes);
    if(states.length>maxStates){pruned+=states.length-maxStates;states.length=maxStates;}
    if(!states.length)break;
  }
  const candidates=states.map(s=>finish(p,s)).filter(Boolean).sort((a,b)=>a.estimatedNs-b.estimatedNs||a.transferBytes-b.transferBytes);
  let selected,objective=Infinity,penaltyNs=0,evaluated=0,rejected=0;
  for(const candidate of candidates){
    // A nonnegative physical penalty cannot make a later, more costly
    // candidate beat an already established objective.
    if(candidate.estimatedNs>objective)break;
    const penalty=evaluate===undefined?0:evaluate(candidate,input);
    evaluated++;
    if(penalty===undefined){rejected++;continue;}
    if(!cost(penalty)||!cost(candidate.estimatedNs+penalty))_r14_3__r13g1_fail("invalid physical penalty");
    const rank=candidate.estimatedNs+penalty;
    if(!selected||rank<objective||rank===objective&&candidate.transferBytes<selected.transferBytes){
      selected=candidate;objective=rank;penaltyNs=penalty;
    }
  }
  const selection=evaluate===undefined?{}:{physicalSelection:{evaluated,rejected,objectiveNs:selected?objective:null,penaltyNs:selected?penaltyNs:null}};
  if(!selected)return {status:"no-plan-found",expanded,pruned,maxStates,...selection};
  return {status:"planned",...selected,expanded,pruned,maxStates,...selection,evidence:verifyNativeDevicePlacement(input,selected)};
}
// Independent replay of the chosen routes, full-copy extents, live
// replicas, permitted reads and capacity. Costs do not certify a kernel's
// implementation: engine availability and numeric policy are premises.
export function verifyNativeDevicePlacement(input,plan){return replayPlacement(input,plan);}
// A verified event stream is the bridge from symbolic residency to
// physical address allocation. No second last-use algorithm in the runner.
export function traceNativeDevicePlacement(input,plan){
  const events=[],evidence=replayPlacement(input,plan,events);
  return {evidence,events};
}
function replayPlacement(input,plan,trace){
  const p=normalize(input),s=initial(p,trace);
  if(!Array.isArray(plan?.actions)||plan.actions.length!==input.operations.length||!Array.isArray(plan.exports)||plan.exports.length!==input.outputs.length)_r14_3__r13g1_fail("invalid schedule coverage");
  for(let i=0;i<input.operations.length;i++){
    const op=input.operations[i],a=plan.actions[i],choice=op.choices.find(c=>c.engine===a?.engine),e=p.engines.get(a?.engine);
    if(!choice||!e.available||e.numericPolicy!==input.numericPolicy||a.id!==op.id||!Array.isArray(a.reads)||a.reads.length!==op.args.length||!Array.isArray(a.copies)||!Array.isArray(a.releases))_r14_3__r13g1_fail("invalid kernel route");
    for(const c of a.copies){
      if(!op.args.includes(c.id)||!e.readDomains.includes(c.to)||!copy(p,s,c.id,c.from,c.to))_r14_3__r13g1_fail("invalid copy or memory capacity");
    }
    for(let j=0;j<op.args.length;j++){
      const r=a.reads[j];if(r.id!==op.args[j]||!e.readDomains.includes(r.domain)||!s.resident.get(r.id)?.has(r.domain))_r14_3__r13g1_fail("unavailable operand");
    }
    const scratch=choice.scratchBytes??0;
    if(!reserve(p,s,e.outputDomain,scratch))_r14_3__r13g1_fail("kernel memory capacity");
    if(scratch)trace?.push({kind:"scratch-begin",id:op.id,domain:e.outputDomain,bytes:scratch});
    if(!put(p,s,op.id,e.outputDomain))_r14_3__r13g1_fail("kernel memory capacity");
    trace?.push({kind:"kernel",id:op.id,domain:e.outputDomain,engine:e.id,reads:a.reads.map(r=>({...r}))});
    release(s,e.outputDomain,scratch);
    if(scratch)trace?.push({kind:"scratch-end",id:op.id,domain:e.outputDomain});
    s.ns+=choice.computeNs;s.computeNs+=choice.computeNs;if(!cost(s.ns))_r14_3__r13g1_fail("total cost overflow");
    pruneDead(p,s,i);
    for(const r of a.releases){
      if((s.resident.get(r.id)?.size??0)<2)_r14_3__r13g1_fail("release of last live copy");
      drop(p,s,r.id,r.domain);
    }
  }
  for(let i=0;i<input.outputs.length;i++){
    const o=input.outputs[i],a=plan.exports[i];
    if(a?.id!==o.id||a.domain!==o.domain)_r14_3__r13g1_fail("invalid export");
    if(a.from!==undefined&&!copy(p,s,o.id,a.from,o.domain))_r14_3__r13g1_fail("invalid export transfer");
    if(!s.resident.get(o.id)?.has(o.domain))_r14_3__r13g1_fail("unavailable export");
    trace?.push({kind:"export",id:o.id,domain:o.domain,index:i});
  }
  const peakBytes=Object.fromEntries(s.peak);
  for(const [k,v] of Object.entries({estimatedNs:s.ns,computeNs:s.computeNs,transferNs:s.copyNs,transferBytes:s.copyBytes}))
    if(plan[k]!==v)_r14_3__r13g1_fail("cost receipt mismatch "+k);
  if(hashObject(plan.peakBytes)!==hashObject(peakBytes))_r14_3__r13g1_fail("peak receipt mismatch");
  return {status:"verified",proof:"ordered-immutable-residency-v1",operations:input.operations.length,
    transferBytes:s.copyBytes,peakBytes,placementHash:hashObject({input,actions:plan.actions,exports:plan.exports})};
}

// --- Merged from src/native-tensor-dispatch.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Calibrated physical costs are estimates, not semantic proofs or device
// capabilities. The same nonnegative law represents launch, computation
// and data movement without assuming a particular processor or ISA.
const _r12g1_fail=m=>{throw Error("GS physical cost: "+m);};
const finite=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
const extent=n=>Number.isSafeInteger(n)&&n>=0;
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function solve(a,b){
  const n=b.length,m=a.map((row,i)=>[...row,b[i]]),
    scale=Math.max(...a.flat().map(Math.abs));
  if(!scale||!Number.isFinite(scale))return;
  for(let i=0;i<n;i++){
    let pivot=i;
    for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[pivot][i]))pivot=j;
    if(Math.abs(m[pivot][i])<=scale*1e-12)return;
    [m[i],m[pivot]]=[m[pivot],m[i]];
    const div=m[i][i];for(let j=i;j<=n;j++)m[i][j]/=div;
    for(let j=0;j<n;j++)if(j!==i){
      const x=m[j][i];for(let k=i;k<=n;k++)m[j][k]-=x*m[i][k];
    }
  }
  return m.map(row=>row[n]);
}
// Enumerate the seven nonempty active sets of a three-variable NNLS
// problem. Relative-error weighting keeps the largest tensors from
// drowning out launch costs. Normalization and pivot checks handle
// constant axes and collinear arithmetic/byte features.
function fit(rows){
  const scales=[1,Math.max(1,median(rows.map(r=>r.work))),Math.max(1,median(rows.map(r=>r.bytes)))],
    unit=median(rows.map(r=>r.ns)),xs=rows.map(r=>[1,r.work/scales[1],r.bytes/scales[2]]),
    ys=rows.map(r=>r.ns/unit);
  let best;
  for(let mask=1;mask<8;mask++){
    const ids=[0,1,2].filter(i=>mask&(1<<i)),n=ids.length,
      a=Array.from({length:n},()=>Array(n).fill(0)),b=Array(n).fill(0);
    for(let r=0;r<rows.length;r++){
      const x=ids.map(i=>xs[r][i]/ys[r]);
      for(let i=0;i<n;i++){b[i]+=x[i];for(let j=0;j<n;j++)a[i][j]+=x[i]*x[j];}
    }
    const v=solve(a,b);
    if(!v||v.some(x=>!finite(x)))continue;
    const coeff=[0,0,0];ids.forEach((i,j)=>coeff[i]=v[j]);
    const error=xs.reduce((s,x,i)=>s+(dot(x,coeff)/ys[i]-1)**2,0)/rows.length;
    if(!Number.isFinite(error))continue;
    if(!best||error<best.error-1e-12)best={error,coeff,scales,unit};
  }
  if(!best)return;
  const weights=best.coeff.map((x,i)=>x*best.unit/best.scales[i]);
  if(weights.some(x=>!finite(x)))return;
  return weights;
}
const predict=(weights,row)=>dot(weights,[1,row.work,row.bytes]);
function comparable(row){
  return row&&extent(row.work)&&extent(row.bytes)&&Array.isArray(row.shape)&&row.shape.length>0&&
    row.shape.every(n=>Number.isSafeInteger(n)&&n>0);
}
// Inputs are distinct calibrated physical shapes with positive measured
// costs. Leave-one-shape-out errors are empirical uncertainty, not a
// distribution-free or worst-case timing guarantee. No model is emitted
// for insufficient, unstable, or unsupported observations.
export function fitNativePhysicalCost(observations,{minShapes=6,maxShapes=48,maxErrorFactor=3}={}){
  if(!Array.isArray(observations)||!Number.isSafeInteger(minShapes)||minShapes<4||
    !Number.isSafeInteger(maxShapes)||maxShapes<minShapes||maxShapes>128||
    !finite(maxErrorFactor)||maxErrorFactor<1)_r12g1_fail("invalid fit configuration");
  if(!observations.length)return;
  const dims=observations[0]?.shape?.length,seen=new Set(),rows=[];
  for(const r of observations){
    if(!comparable(r)||r.shape.length!==dims||!finite(r.ns)||r.ns<=0)_r12g1_fail("invalid observation");
    const key=JSON.stringify(r.shape);
    if(seen.has(key))_r12g1_fail("duplicate observation shape");
    seen.add(key);rows.push({shape:[...r.shape],work:r.work,bytes:r.bytes,ns:r.ns});
  }
  if(rows.length<minShapes)return;
  rows.sort((a,b)=>a.work-b.work||a.bytes-b.bytes||JSON.stringify(a.shape).localeCompare(JSON.stringify(b.shape)));
  const selected=rows.length<=maxShapes?rows:Array.from({length:maxShapes},(_,i)=>rows[Math.floor(i*(rows.length-1)/(maxShapes-1))]),
    weights=fit(selected);
  if(!weights)return;
  const residuals=[];
  for(const row of selected){
    const local=fit(selected.filter(r=>r!==row));
    if(!local)return;
    const ns=predict(local,row);
    if(!Number.isFinite(ns)||ns<=0)return;
    residuals.push(Math.max(ns/row.ns,row.ns/ns));
  }
  const training=new Set(selected);
  for(const row of rows)if(!training.has(row)){
    const ns=predict(weights,row);
    if(!Number.isFinite(ns)||ns<=0)return;
    residuals.push(Math.max(ns/row.ns,row.ns/ns));
  }
  // Also include residuals of the final fit. LOO may use a different
  // active set; a full-data fit is not necessarily uniformly better.
  for(const row of selected){
    const ns=predict(weights,row);
    if(!Number.isFinite(ns)||ns<=0)return;
    residuals.push(Math.max(ns/row.ns,row.ns/ns));
  }
  const errorFactor=residuals.reduce((n,r)=>Math.max(n,r),1.05);
  if(errorFactor>maxErrorFactor)return;
  const axes=Array.from({length:dims},(_,i)=>[
    Math.min(...selected.map(r=>r.shape[i])),Math.max(...selected.map(r=>r.shape[i]))]),
    physical=[[Math.min(...selected.map(r=>r.work)),Math.max(...selected.map(r=>r.work))],
      [Math.min(...selected.map(r=>r.bytes)),Math.max(...selected.map(r=>r.bytes))]],
    intensity=selected.every(r=>r.bytes>0)?[Math.min(...selected.map(r=>r.work/r.bytes)),Math.max(...selected.map(r=>r.work/r.bytes))]:undefined;
  const description={schema:"gs-code/native-physical-cost-v1",
    coefficients:{launchNs:weights[0],nsPerWork:weights[1],nsPerByte:weights[2]},
    observations:rows.length,fittedShapes:selected.length,errorFactor,axes,physical,...(intensity?{intensity}:{}),
    medianErrorFactor:median(residuals)};
  function estimate(row){
    if(!comparable(row)||row.shape.length!==dims)_r12g1_fail("invalid forecast footprint");
    if(row.shape.some((x,i)=>x<axes[i][0]||x>axes[i][1])||
      [row.work,row.bytes].some((x,i)=>x<physical[i][0]||x>physical[i][1])||
      intensity&&(!row.bytes||row.work/row.bytes<intensity[0]*(1-1e-12)||row.work/row.bytes>intensity[1]*(1+1e-12)))return;
    // An axis-aligned extent alone can cover large unobserved corners.
    // Require a nearby measured geometry as well (factor two per axis).
    if(!selected.some(r=>r.shape.every((x,i)=>Math.max(x/row.shape[i],row.shape[i]/x)<=2)))return;
    const ns=predict(weights,row);
    if(!Number.isFinite(ns)||ns<=0||!Number.isFinite(ns*errorFactor))return;
    return {ns,lowerNs:ns/errorFactor,upperNs:ns*errorFactor,errorFactor};
  }
  return Object.freeze({describe:()=>structuredClone(description),estimate});
}

// Passive evidence from real completed executions. Keep only recent
// measurements of bounded geometry, never programs, values or payloads.
// The fitted law is the same physical cost model used by device placement.
// A rejected or unsupported forecast has no effect on semantic execution.
const passiveCostModels=new WeakMap(),passiveShapes=12,passiveRepeats=3;
const passiveKey=r=>JSON.stringify([r.shape,r.work,r.bytes]);
export function recordNativePhysicalCostFeedback(prior,footprint,ns,retainedBytes){
  if(!comparable(footprint)||footprint.shape.length>8||!finite(ns)||ns<=0||
    retainedBytes!==undefined&&!extent(retainedBytes))return prior;
  const key=passiveKey(footprint),rows=(prior?.rows??[]).filter(r=>r.key!==key),
    previous=prior?.rows.find(r=>r.key===key),
    measurements=Object.freeze([...(previous?.measurements??[]),Object.freeze({ns,retainedBytes})].slice(-passiveRepeats)),
    row=Object.freeze({key,shape:Object.freeze(footprint.shape.slice()),work:footprint.work,bytes:footprint.bytes,measurements});
  rows.push(row);
  const retired=rows.length>passiveShapes;
  if(retired)rows.shift();
  const observations=(prior?.observations??0)+1,
    profile=Object.freeze({rows:Object.freeze(rows),observations});
  let model=prior&&passiveCostModels.get(prior);
  const prediction=model?.estimate(footprint),
    stable=r=>Math.max(...r.measurements.map(m=>m.ns))<=3*Math.min(...r.measurements.map(m=>m.ns)),
    stableWindow=rows.every(stable);
  if(retired||!stableWindow||prediction&&(ns<prediction.lowerNs*.8||ns>prediction.upperNs*1.25))model=undefined;
  // Refitting is bounded and amortized. Do not repeatedly fit an
  // unstable regime between scheduled observations.
  if(stableWindow&&rows.length>=6&&(prior?.rows.length<6||observations%4===0)){
    const unique=new Set(rows.map(r=>JSON.stringify(r.shape)));
    model=unique.size===rows.length?fitNativePhysicalCost(rows.map(r=>({
      shape:r.shape,work:r.work,bytes:r.bytes,ns:median(r.measurements.map(m=>m.ns))
    })),{maxShapes:passiveShapes}):undefined;
  }
  if(model)passiveCostModels.set(profile,model);
  return profile;
}
export function forecastNativePhysicalCostFeedback(profile,footprint){
  if(!profile||!comparable(footprint))return;
  const row=profile.rows.find(r=>r.key===passiveKey(footprint));
  if(row?.measurements.length===passiveRepeats){
    const times=row.measurements.map(m=>m.ns),lo=Math.min(...times),hi=Math.max(...times);
    if(hi>lo*3)return;
    const memory=row.measurements.map(m=>m.retainedBytes);
    return {ns:median(times),lowerNs:lo*.85,upperNs:hi*1.15,measured:true,
      ...(memory.every(extent)?{retainedBytes:median(memory)}:{})};
  }
  const estimated=passiveCostModels.get(profile)?.estimate(footprint);
  return estimated?{...estimated,measured:false}:undefined;
}
// This is a conservative accounting estimate for the small numeric
// profile and its optional fitted model, including duplicate fit rows.
export function nativePhysicalCostFeedbackBytes(profile){
  if(!profile)return 0;
  return 512+profile.rows.reduce((n,r)=>n+384+2*r.key.length+32*r.shape.length+64*r.measurements.length,0)+
    (passiveCostModels.has(profile)?4096+profile.rows.length*256:0);
}
// Cost feedback can overturn a structural choice only with separated
// empirical intervals on both alternatives. Missing measurements are
// not treated as zero cost. No alternative is run to obtain evidence.
export function chooseNativePhysicalCostFeedback(baseline,alternatives){
  if(!baseline.forecast)return baseline;
  let best=baseline;
  for(const candidate of alternatives){
    if(candidate===baseline||!candidate.forecast)continue;
    if(candidate.forecast.upperNs<baseline.forecast.lowerNs*.9&&
      candidate.forecast.upperNs<best.forecast.upperNs)best=candidate;
  }
  return best;
}

// Logical operand extent, not a claim of physical cache traffic. Fit
// coefficients absorb local vector width, memory hierarchy and thread
// overhead. Keep kernel/format and alignment regimes separate.
export function nativeTensorCostFootprint(shape){
  if(!Array.isArray(shape)||!["packed","matmul","accumulate"].includes(shape[0]))return;
  const [op,m,k,n,format,group,payload]=shape;
  const work=m*k*n,bytes=4*(m*k+m*n)+(op==="packed"?payload:4*k*n)+(op==="accumulate"?4*m*n:0);
  if(![m,k,n].every(x=>extent(x)&&x>0)||!extent(work)||!extent(bytes)||!work||!bytes)return;
  const regime=JSON.stringify([op,format??null,group??0,m===1?"decode":m<=16?"short":"wide",
    k%32===0,k%256===0,n%8===0,n%32===0]);
  return {regime,shape:[m,k,n],work,bytes};
}

// --- Merged from src/native-vector-fold.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Data-dependent affine transfers on exact vector states.  The same
// coordinate normalizer and sparse matrix representation serve counted
// recurrences; the last coordinate is the constant 1, not mutable state.

const schema="gs-code/affine-vector-fold-v1",_r14_4_cache=new WeakMap();
class VectorFoldBudget extends Error {}
function coordinates(fn){
  if(fn?.resultType!=="ints"||fn.parameters[0]?.type!=="ints")return;
  let work=0;
  const tick=(n=1)=>{if((work+=n)>100000)throw new VectorFoldBudget();};
  const c=normalizeStateCoordinates(fn,tick,{inputNames:["$value","$index"]});
  return c&&c.roots.every(isNativeArithmeticRegion)?c:undefined;
}
function classification(rows,width){
  const state=rows.slice(0,width);
  const constant=t=>t.every(([,p])=>!p.some((v,i)=>i%2===0&&v<2));
  const fixedMultiplier=state.every(row=>row.every(([j,t])=>j===width||constant(t)));
  return {fixedMultiplier,
    constantTransfer:fixedMultiplier&&state.every(row=>row.every(([,t])=>constant(t))),
    zeroMultiplier:state.every(row=>row.every(([j])=>j===width)),
    unitMultiplier:state.every((row,i)=>{
      const linear=row.filter(([j])=>j!==width);
      return linear.length===1&&linear[0][0]===i&&linear[0][1].length===1&&linear[0][1][0][0]==="1"&&!linear[0][1][0][1].length;
    }),
    zeroOffset:state.every(row=>row.every(([j])=>j!==width))};
}
const _r14_4_freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const y of Object.values(x))_r14_4_freeze(y);Object.freeze(x);}return x;};
const keyFor=(fn,body)=>hashObject([fn.semanticHash,body]);
// Reassemble every coordinate polynomial independently from the proposed
// rows. Affine coefficients contain only (value,index,captures); the
// augmented bottom row is exactly [0,...,0,1]. Matrix multiplication
// over the integer ring is associative by distributivity and finite-sum
// reindexing, and evaluation respects composition on [state,1].
export function verifyVectorFoldPlan(fn,plan){
  const c=coordinates(fn);
  if(!c||!plan||plan.schema!==schema||plan.width!==c.width||plan.captures!==c.captures||
     !Array.isArray(plan.rows)||plan.rows.length!==c.width+1)throw new Error("Invalid vector fold plan");
  const w=c.width;
  if(JSON.stringify(plan.rows[w])!==JSON.stringify([[w,[["1",[]]]]]))
    throw new Error("Invalid constant coordinate");
  let coefficientTerms=0;
  for(let i=0;i<w;i++){
    const row=plan.rows[i],recovered=[];
    if(!Array.isArray(row))throw new Error("Invalid sparse row");
    let last=-1;
    for(const entry of row){
      if(!Array.isArray(entry)||entry.length!==2)throw new Error("Invalid sparse entry");
      const [j,ts]=entry;
      if(!Number.isInteger(j)||j<=last||j>w||!Array.isArray(ts)||!ts.length)
        throw new Error("Invalid sparse column");
      last=j;const seen=new Set();
      for(const term of ts){
        if(!Array.isArray(term)||term.length!==2)throw new Error("Invalid coefficient term");
        const [value,p]=term;
        if(typeof value!=="string"||!(/^-?[1-9][0-9]*$/).test(value)||!Array.isArray(p)||p.length%2)
          throw new Error("Invalid coefficient polynomial");
        let previous=-1;
        for(let k=0;k<p.length;k+=2){
          if(!Number.isInteger(p[k])||p[k]<=previous||p[k]>=2+c.captures||
             !Number.isSafeInteger(p[k+1])||p[k+1]<=0)throw new Error("Invalid coefficient coordinate");
          previous=p[k];
        }
        const key=p.join(",");
        if(seen.has(key))throw new Error("Duplicate coefficient term");
        seen.add(key);c.tick();coefficientTerms++;
        recovered.push({coefficient:BigInt(value),powers:[...(j<w?[j,1]:[]),...p.map((v,k)=>k%2?v:v+w)]});
      }
    }
    if(!sameTerms(c.terms(c.roots[i]),recovered))throw new Error("Vector fold refinement differs from source");
  }
  const flags=classification(plan.rows,w);
  for(const [k,v] of Object.entries(flags))if(plan[k]!==v)throw new Error("Invalid vector fold classification");
  const body={schema,width:w,captures:c.captures,rows:plan.rows,...flags};
  if(plan.key!==keyFor(fn,body))throw new Error("Invalid vector fold identity");
  return _r14_4_freeze({status:"verified",proof:"exact-coordinate-polynomials-and-augmented-matrix-composition-v1",
    stepHash:fn.semanticHash,planHash:plan.key,width:w,coefficientTerms,...flags});
}
export function synthesizeVectorFold(fn){
  if(!fn)return;
  if(_r14_4_cache.has(fn))return _r14_4_cache.get(fn);
  let result;
  try{
    const c=coordinates(fn);
    if(c){
      const {width:w}=c,rows=[];
      for(const root of c.roots){
        const groups=new Map();
        for(const {coefficient,powers} of c.terms(root)){
          let col=w;const p=[];
          for(let j=0;j<powers.length;j+=2){
            const k=powers[j],e=powers[j+1];
            if(k<w){if(col!==w||e!==1){if(Object.isFrozen(fn))_r14_4_cache.set(fn,undefined);return;}col=k;}
            else p.push(k-w,e);
          }
          if(!groups.has(col))groups.set(col,[]);
          groups.get(col).push([String(coefficient),p]);
        }
        rows.push([...groups].sort((a,b)=>a[0]-b[0]));
      }
      rows.push([[w,[["1",[]]]]]);
      const body={schema,width:w,captures:c.captures,rows,...classification(rows,w)};
      const plan={...body,key:keyFor(fn,body)};
      result=_r14_4_freeze({...plan,evidence:verifyVectorFoldPlan(fn,plan)});
    }
  }catch(e){if(!(e instanceof VectorFoldBudget))throw e;}
  if(Object.isFrozen(fn))_r14_4_cache.set(fn,result);
  return result;
}

// All runtime functions are self-contained for generated portable modules.
// Block boundaries are logical, not changes to the original fold indices.
export function summarizeVectorFold(step,values,captures,plan,indexBase=0,start=0,metrics){
  const w=plan.width,n=values.length,text=typeof values==="string",
    at=i=>text?BigInt(values.charCodeAt(i)):values[i],levels=[],powers=new Map();
  const fixed=plan.fixedMultiplier?evaluateExactMatrixRows(plan.rows,[0n,0n,...captures]):undefined;
  if(plan.constantTransfer)return powerExactMatrix(fixed,BigInt(n-start),metrics);
  const linear=fixed?.map((row,i)=>i===w?row:row.filter(([j])=>j!==w));
  function block(from,to){
    if(linear){
      let offset=Array(w).fill(0n);
      if(!plan.zeroOffset)for(let i=from;i<to;i++)offset=step(offset,at(i),BigInt(indexBase+i),...captures);
      const len=to-from;
      if(!powers.has(len))powers.set(len,powerExactMatrix(linear,BigInt(len),metrics));
      return powers.get(len).map((row,i)=>i<w&&offset[i]!==0n?[...row,[w,offset[i]]]:row);
    }
    let matrix=identityExactMatrix(w+1);
    for(let i=from;i<to;i++){
      matrix=multiplyExactMatrices(evaluateExactMatrixRows(plan.rows,[at(i),BigInt(indexBase+i),...captures]),matrix);
      if(metrics)metrics.matrixProducts=(metrics.matrixProducts??0)+1;
    }
    return matrix;
  }
  function merge(left,right){
    if(metrics)metrics.compositions=(metrics.compositions??0)+1;
    return multiplyExactMatrices(right,left);
  }
  for(let i=start;i<n;i+=128){
    let value=block(i,Math.min(i+128,n)),level=0;
    if(metrics)metrics.blocks=(metrics.blocks??0)+1;
    while(levels[level]!==undefined){value=merge(levels[level],value);levels[level++]=undefined;}
    levels[level]=value;
    if(metrics)metrics.maxLiveSummaries=Math.max(metrics.maxLiveSummaries??0,levels.filter(v=>v!==undefined).length);
  }
  let result;
  for(let i=levels.length-1;i>=0;i--)if(levels[i]!==undefined)result=result===undefined?levels[i]:merge(result,levels[i]);
  return result??identityExactMatrix(w+1);
}
export function applyVectorFold(matrix,seed){
  return Object.freeze(applyExactMatrix(matrix,[...seed,1n]).slice(0,seed.length));
}
export function executeVectorFold(step,values,seed,captures,plan,metrics){
  const n=values.length;if(!n)return seed;
  const text=typeof values==="string",at=i=>text?BigInt(values.charCodeAt(i)):values[i];
  let start=0;
  // Until the seed reaches the proved width, retain the original
  // get/fallback semantics. The affine certificate assumes that width.
  while(start<n&&seed.length!==plan.width){
    seed=step(seed,at(start),BigInt(start),...captures);start++;
    if(metrics)metrics.initialSteps=(metrics.initialSteps??0)+1;
  }
  if(start===n)return seed;
  if(plan.zeroMultiplier)return step(seed,at(n-1),BigInt(n-1),...captures);
  if(plan.constantTransfer||(plan.fixedMultiplier&&!plan.unitMultiplier&&n-start>=256&&plan.width<=16)){
    return applyVectorFold(summarizeVectorFold(step,values,captures,plan,0,start,metrics),seed);
  }
  let result=seed;
  for(let i=start;i<n;i++)result=step(result,at(i),BigInt(i),...captures);
  return result;
}
export const vectorFoldRuntime=Object.freeze({summarizeVectorFold,applyVectorFold,executeVectorFold});
