// Automation over the existing semantic journal, not another queue or VCS.
// Discovery and publication authority are explicit. Ordinary previews remain drafts.
const hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const searchFields=["synthesize","maxCandidates","maxSites","maxTopologySteps","maxIterations","offset","limit"];
const convergenceFields=["handoffIds","maxProposals","maxAttempts","previewOnly","brief",...searchFields];
const authoringFields=["expectedRevision","source","operations","sourceView","goals","taskId","intendedChanges",
  "maxCandidates","maxSites","maxTopologySteps","maxIterations","reusePending","reuseResearch","maxReuseCandidates","brief","offset","limit"];
function record(value,fields,label){
  if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).some(key=>!fields.includes(key)))
    throw new Error("Invalid native "+label+" request");
}
function integer(value,label,min=0,max=Number.MAX_SAFE_INTEGER){
  if(!Number.isSafeInteger(value)||value<min||value>max)throw new Error("Invalid native "+label);
}
function searchOptions(options){
  for(const key of ["synthesize","previewOnly","brief"])
    if(options[key]!==undefined&&typeof options[key]!=="boolean")throw new Error("Invalid native "+key);
  for(const key of ["maxCandidates","maxSites","maxTopologySteps","maxIterations"])
    if(options[key]!==undefined)integer(options[key],key,1,key==="maxIterations"?64:Number.MAX_SAFE_INTEGER);
  for(const key of ["offset","limit"])if(options[key]!==undefined)integer(options[key],key);
}

const select=(value,keys)=>Object.fromEntries(keys.filter(key=>value[key]!==undefined).map(key=>[key,value[key]]));
// Only established success is compacted. Counterexamples, changed contracts,
// uncertainty and search failures retain their complete diagnostic payload.
export function briefNativeConvergence(result){
  if(!["composed","composition-preview"].includes(result.status)||result.proofStatus!=="proven"||
    result.contractCompatibility||result.taskGoals?.some(task=>task.status!=="proven")||
    result.activeGoals&&result.activeGoals.status!=="proven"||
    !result.behaviorImpact||result.behaviorImpact.unresolved!==0||result.behaviorImpact.unexpectedChanges!==0)return result;
  return {...result,brief:true,
    ...(result.taskGoals?{taskGoals:result.taskGoals.map(task=>select(task,["handoffId","taskId","baselineRevision","baseline","candidate","goalsHash","status","total"]))}:{}),
    behaviorImpact:select(result.behaviorImpact,["status","changed","preserved","identical","unresolved","unexpectedChanges","added","scope"])};
}

// Called inside the edit session's serialization boundary. The existing work
// coordinator coalesces competing callers; the journal CAS remains the authority
// even if coordination is disabled, unavailable, or its wait budget is exceeded.
export async function convergeNativeHandoffs({memory,store,compose,work},request={}){
  const options=structuredClone(request);
  record(options,convergenceFields,"convergence");searchOptions(options);
  const {handoffIds,maxProposals=256,maxAttempts=3,previewOnly=false,brief=false,...search}=options;
  integer(maxProposals,"proposal budget",1);integer(maxAttempts,"convergence attempts",1,16);
  if(handoffIds!==undefined&&(!Array.isArray(handoffIds)||!handoffIds.length||handoffIds.some(id=>!hash(id))))
    throw new Error("Invalid native convergence handoff identities");
  const selected=handoffIds===undefined?undefined:[...new Set(handoffIds)].sort();
  // The retry set is fixed. A newly authored draft is never silently added to
  // a previously authorized snapshot merely because publication raced.
  const run=async()=>{
    const snapshot=memory.list({kind:"handoff",state:"pending",limit:selected?0:maxProposals});
    const ids=selected??snapshot.records.map(item=>item.id);
    const count=selected?.length??snapshot.total;
    const selection={mode:selected?"selected":"all-pending",headRevision:snapshot.headRevision,
      memoryRevision:snapshot.memoryRevision,selected:count,pending:snapshot.total};
    const base={schema:"gs-code/native-convergence-v1",selection};
    // Do not accept an arbitrary prefix: it could choose one side of a genuine
    // conflict just because the other side lay beyond the paging boundary.
    if(count>maxProposals)return {...base,status:"selection-limit",maxProposals,remaining:snapshot.total,attempts:0};
    if(!ids.length)return {...base,status:"idle",revision:snapshot.headRevision,remaining:snapshot.total,attempts:0};
    let result,attempts=0;
    do{result=await compose({...search,handoffIds:ids,previewOnly});attempts++;}
    while(result.status==="retry"&&attempts<maxAttempts);
    const remaining=memory.list({kind:"handoff",state:"pending",limit:0});
    const response={...base,...result,attempts,remaining:remaining.total,headRevision:remaining.headRevision};
    return brief?briefNativeConvergence(response):response;
  };
  return work?work.exclusive("publication","native-convergence-v1",run):run();
}

// One explicit authoring action prepares a durable proposal and asks the same
// checked composition path to publish it. It never approves unrelated drafts,
// retires another agent's goal, or reanchors a relative goal to a newer head.
export async function submitNativeChange(session,request){
  const captured=structuredClone(request);
  record(captured,[...authoringFields,"publication"],"submission");
  integer(captured.expectedRevision,"submission revision");searchOptions(captured);
  const {publication={},...authoring}=captured;
  record(publication,["maxAttempts",...searchFields],"submission publication");searchOptions(publication);
  if(publication.maxAttempts!==undefined)integer(publication.maxAttempts,"convergence attempts",1,16);
  const source=authoring.source!==undefined,operations=authoring.operations!==undefined;
  if(source&&operations)throw new Error("Choose source or semantic operations for native submission");
  if(!source&&!operations&&authoring.sourceView!==undefined)throw new Error("A source view requires a source submission");
  const prepared=await (source||operations?session.preview(authoring):session.repair(authoring));
  const base={schema:"gs-code/native-submission-v1"};
  // Repair returns its candidate under preview; source edits return it directly.
  const candidate=prepared.preview??prepared;
  if(!candidate.handoffId)return {...prepared,...base,published:false};
  // Keep compact diagnostics without repeating the candidate, task or program.
  const preparation=Object.fromEntries(["status","revision","taskId","candidatesTried","sourceParses","reusedPending"]
    .filter(key=>prepared[key]!==undefined).map(key=>[key,prepared[key]]));
  if(prepared.pendingReuse)preparation.reuse=select(prepared.pendingReuse,["available","acceptedAvailable","considered","selected","selectedState"]);
  try{
    const result=await session.converge({...publication,brief:captured.brief,handoffIds:[candidate.handoffId]});
    const published=result.status==="composed"||result.status==="already-integrated";
    const taskId=candidate.taskId??prepared.taskId??result.taskGoals?.find(item=>item.handoffId===candidate.handoffId)?.taskId;
    return {...result,...base,handoffId:candidate.handoffId,...(taskId?{taskId}:{}),published,preparation};
  }catch(error){
    // A transport/verification failure must not obscure the recovery identity.
    if(error&&typeof error==="object")error.handoffId??=candidate.handoffId;
    throw error;
  }
}
