import { validateNativeProgram, nativeFunctionTotal, nativeArguments, nativeOrdinalPredicatePlan, evaluateNativeOrdinalPredicate, intersectNativeOrdinalIntervals, nativeOrdinalIntervalContains, evaluateNative, evaluateNativeEntry, evaluateNativeFunctionBody, evaluateNativeCountedRecurrence } from './native-language.mjs';
import { createNativeDemandScope } from './native-computation.mjs';
import { countedFoldRecurrence, evaluateExactMatrixRows, identityExactMatrix, multiplyExactMatrices } from './native-recurrence-state.mjs';
import { recurrencePolynomialTerms } from './native-recurrence-scaled.mjs';
import { specializeNativeMoments, specializeNativeOrdinalStream, addNativeMomentPoint as addMomentPoint, mapNativeExpressionGraph, nativeExpressionObjectHash, evaluateNativeGraph, shareNativeExpressionRoots } from './native-expression-graph.mjs';
import { tryNativeResidentAlgebraicGraph, nativeJointMomentCandidate, nativeScalarRegionTerm } from './native-dense-fusion.mjs';
import { synthesizeAffineFold, synthesizeObservedAffineFold, synthesizeObservedAdditiveBasis, synthesizeObservedMomentSpan, observedMomentRowCost, synthesizeAffineIndexPlan, translateNativeMoments, translateAffinePolynomial, affineFoldFactor, summarizeAffineFold, composeAffineTransfers, applyAffineTransfer, nativeCollectionPlans, nativeResidentStreamShape, nativeEqualityFoldPlan } from './native-collection-opt.mjs';
import { synthesizeVectorFold, summarizeVectorFold, applyVectorFold } from './native-vector-fold.mjs';
import { recordNativePhysicalCostFeedback, forecastNativePhysicalCostFeedback, nativePhysicalCostFeedbackBytes, chooseNativePhysicalCostFeedback } from './native-tensor-dispatch.mjs';
import { isNativeInvocation, encodeNativeValue, nativeRecordFields, nativeScalarProductType, nativeFieldName, nativeSequenceElementType, nativeGenericSequenceType, persistentNativeSequenceValue, nativeCollectionStorage, nativeCollectionLength, nativeCollectionAt, nativeChoiceCases, nativeCaseType, variant, decodeNativeValue } from './native-values.mjs';
import { nativeEqual, planNativeKeyedChange, validNativeKey, nativeStructuralFlatEqual } from './native-http.mjs';
import { nativeFoldAbsorption } from './native-semantics.mjs';
import { nativeRegionScalarExpression, nativeRecordReadPaths, nativeRecordVariablePaths } from './native-owned-sequence.mjs';
import { createNativeSequenceObservations, mergeNativeObservationCoverage, nativeObservationImpact, nativeObservationDifferences, packNativeObservation, packNativeObservationRows, unpackNativeObservationRows, mergeNativePackedObservation, nativePackedObservationInfo, nativePackedObservationEntries, nativePackedObservationIntersects, validNativePackedObservation, stripNativeObservationIncidence, repairNativePackedObservation, compileNativeObservedTerm, createNativeObservedReadLaws } from './native-read-observation.mjs';
import { nativeSequenceAt, nativeSequenceValues, nativeSequenceLeafReferences, nativeSequenceSplices, reduceNativeSequenceBlocks, reduceNativeAlignedSequenceBlocks, projectNativeSequenceBlocks, scanNativeSequenceBlocks, isNativePersistentSequence, aliasNativeSequence, aliasNativeStorage, isNativePersistentStorage, nativeTypedStorageSplices, nativeSequenceWeakWitness, restoreNativeSequenceWeakWitness, nativeSequenceSameRoot, nativeProjectionNodeValues, createNativeSequenceReader, knownNativeSequence, isNativeSequence, nativeSequenceCommonEdge, visitNativeSequenceDifferences } from './native-persistent-sequence.mjs';
import { nativeFunctions as geometry } from '../scripts/legacy-archive/generated/native-state-directory.mjs';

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
