// A deterministic, allocation-free (tensor payloads) resource envelope for
// one selected model step. The real tensor lifetime planner supplies arenas;
// this module composes them with immutable placement and staged KV pages.
const fail=m=>{throw Error("GS model budget: "+m);};
const bytes=n=>{if(!Number.isSafeInteger(n)||n<0)fail("byte extent overflow");return n;};
const sum=xs=>xs.reduce((n,x)=>bytes(n+bytes(x)),0);
const pageRound=n=>bytes(Math.ceil(n/65536)*65536);
export function nativeDecoderKVWorkingSet(config,layerCount,contextLength,tokens){
  const pageBytes=bytes(8*config.kvHeads*config.headWidth*config.pageTokens*layerCount);
  const before=Math.ceil(contextLength/config.pageTokens),after=Math.ceil((contextLength+tokens)/config.pageTokens);
  // Staging can fork one previously populated partial tail per layer.
  // This conservative bound works for live, forked and truncated contexts.
  const addedPages=after-before+(contextLength%config.pageTokens?1:0);
  return {bytesPerPageAcrossLayers:pageBytes,contextPages:before,resultPages:after,
    currentReservedBytes:bytes(before*pageBytes),resultReservedBytes:bytes(after*pageBytes),
    maxAdditionalBytes:bytes(addedPages*pageBytes),tailCopyBytes:contextLength%config.pageTokens?pageBytes:0};
}
// Shared physical parameter accounting for execution and zero-compute
// endpoint restoration. An existing replica is separate from primary storage.
function primaryWorkingBytes(primary,existingResidency){
  return sum([primary.hostDenseBytes,primary.packedBytes,primary.primaryRegionReservedBytes,
    existingResidency?.storageMode==="replicated"?existingResidency.reservedBytes:0]);
}
export function planNativeLanguageEndpointWorkingSet({primary,existingResidency,existingKVBytes,payloadBytes,
    memoryBudgetBytes,memoBytes=0,disposableResources}){
  const currentPrimaryBytes=primaryWorkingBytes(primary,existingResidency),
    fixedPeakBytes=sum([currentPrimaryBytes,existingKVBytes,payloadBytes]),
    pinnedBytes=bytes(disposableResources?.pinnedBytes??0),
    peakBytes=sum([fixedPeakBytes,memoBytes,pinnedBytes]),
    cacheBudgetBytes=Math.min(disposableResources?.maxBytes??memoryBudgetBytes,Math.max(0,memoryBudgetBytes-fixedPeakBytes));
  return {schema:"gs-code/native-language-endpoint-plan-v1",peakBytes,fits:peakBytes<=memoryBudgetBytes,
    memoryBudgetBytes,headroomBytes:memoryBudgetBytes-peakBytes,
    bytes:{currentPrimaryBytes,existingKVBytes,transientBytes:payloadBytes,memoReservationBytes:memoBytes},
    resources:{cacheBudgetBytes,fixedPeakBytes,pinnedBytes,retainedBytes:disposableResources?.estimatedBytes??0,
      reclaimTargetBytes:Math.max(0,(disposableResources?.estimatedBytes??0)-cacheBudgetBytes)}};
}
export function planNativeLanguageWorkingSet({config,layerCount,contextLength,tokens,existingKVBytes,primary,existingResidency,placement,
    embedding,head,layers,backend,execution,logits,memoryBudgetBytes,memoBytes=0,disposableResources}){
  const plans=[embedding,head,...layers.flatMap(l=>[l.projection,l.feedForward])];
  const unique=new Map(plans.map(p=>[p.layoutKey,p]));
  const separateArenaBytes=sum([...unique.values()].filter(p=>!p.residentWasm).map(p=>p.reservedArenaBytes));
  const residentScratchBytes=Math.max(0,...plans.filter(p=>p.residentWasm).map(p=>p.arenaBytes));
  const currentPrimaryBytes=primaryWorkingBytes(primary,existingResidency);
  let parameterAndRegionBytes=currentPrimaryBytes,coldPlacementPeakBytes=currentPrimaryBytes,regionGrowthBytes=0;
  if(placement){
    const regionRequired=pageRound(bytes(placement.parameterRegionBytes+residentScratchBytes));
    const regionReserved=Math.max(regionRequired,placement.regionReservedBytes);
    if(regionRequired>2**32)fail("WASM address space cannot contain planned workspace");
    regionGrowthBytes=regionReserved-placement.regionReservedBytes;
    if(placement.decision==="shared"){
      // Before migration completes, both the old host payload and newly
      // allocated linear memory are live. Steady state has only the latter.
      coldPlacementPeakBytes=bytes(currentPrimaryBytes+placement.regionReservedBytes);
      parameterAndRegionBytes=bytes(currentPrimaryBytes-primary.hostDenseBytes+regionReserved);
    }else if(placement.decision==="replicated"){
      coldPlacementPeakBytes=bytes(currentPrimaryBytes+placement.regionReservedBytes);
      parameterAndRegionBytes=bytes(currentPrimaryBytes+regionReserved);
    }else if(placement.decision==="reuse"||placement.decision==="existing"){
      parameterAndRegionBytes=bytes(currentPrimaryBytes+regionGrowthBytes);
    }else fail("unknown placement decision");
  }
  const kv=nativeDecoderKVWorkingSet(config,layerCount,contextLength,tokens);
  const existing=existingKVBytes??kv.currentReservedBytes;
  if(existing<kv.currentReservedBytes)fail("existing KV accounting omits selected context");
  const peakKVBytes=sum([existing,kv.maxAdditionalBytes]);
  const h=config.hiddenSize,d=config.headWidth,q=config.queryHeads*d;
  // Positional tables, token conversion, embedded rows kept by the caller,
  // previous hidden rows, Q/K/V exports, attention output, next hidden rows,
  // score row and final logits. This counts a conservative simultaneous
  // live payload, not allocations awaiting GC.
  const positionBytes=bytes(tokens*d*4),tokenBytes=bytes(tokens*8);
  const attentionOutputBytes=bytes(tokens*q*4),attentionScratchBytes=bytes((contextLength+tokens)*4);
  const layerBytes=Math.max(...layers.map(l=>sum([l.projection.outputBytes,l.feedForward.outputBytes,attentionOutputBytes,attentionScratchBytes])));
  const hiddenBytes=bytes(tokens*h*4);
  const transientBytes=sum([positionBytes,tokenBytes,embedding.outputBytes,hiddenBytes,Math.max(layerBytes,head.outputBytes),bytes(tokens*4)]);
  const executionPeakBytes=sum([parameterAndRegionBytes,separateArenaBytes,peakKVBytes,transientBytes,memoBytes]);
  const placementPeakBytes=sum([coldPlacementPeakBytes,existing,memoBytes]);
  const pinnedBytes=bytes(disposableResources?.pinnedBytes??0);
  const peakBytes=sum([Math.max(executionPeakBytes,placementPeakBytes),pinnedBytes]);
  const fixedPeakBytes=Math.max(executionPeakBytes-separateArenaBytes-memoBytes,placementPeakBytes-memoBytes);
  const cacheBudgetBytes=memoryBudgetBytes===undefined?disposableResources?.maxBytes:
    Math.min(disposableResources?.maxBytes??memoryBudgetBytes,Math.max(0,memoryBudgetBytes-fixedPeakBytes));
  const resourcePressure=disposableResources?{retainedBytes:disposableResources.estimatedBytes,pinnedBytes,
    configuredCacheBudgetBytes:disposableResources.configuredMaxBytes??disposableResources.maxBytes,
    cacheBudgetBytes,reclaimTargetBytes:Math.max(0,disposableResources.estimatedBytes-cacheBudgetBytes),
    fixedPeakBytes}:undefined;
  return {backend,execution,logits,tokens,contextLength,resultLength:contextLength+tokens,peakBytes,
    fits:memoryBudgetBytes===undefined||peakBytes<=memoryBudgetBytes,
    ...(memoryBudgetBytes===undefined?{}:{memoryBudgetBytes,headroomBytes:memoryBudgetBytes-peakBytes}),
    placement,...(resourcePressure?{resources:resourcePressure}:{}),bytes:{currentPrimaryBytes,parameterAndRegionBytes,coldPlacementPeakBytes,separateArenaBytes,residentScratchBytes,regionGrowthBytes,
      existingKVBytes:existing,additionalKVBytes:kv.maxAdditionalBytes,peakKVBytes,transientBytes,executionPeakBytes,placementPeakBytes,...(memoBytes?{memoReservationBytes:memoBytes}:{})},
    kv,layouts:[...unique.values()],parameterCopyBytesPerStep:sum(plans.map(p=>p.parameterCopyBytes))};
}
