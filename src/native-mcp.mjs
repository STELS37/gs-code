// Standard MCP transport for the native semantic edit session.
import {readFileSync} from "node:fs";
import {createGuidedMcpServer} from "./guided-mcp.mjs";
import {registerEvolutionTools,openConfiguredEvolution} from "./evolution-mcp.mjs";
import {contributionProposal,trialSelectionFields} from "./evolution.mjs";
import {serveZeroDepCompatStdio as serveStdio} from "./zero-dep-mcp.mjs";
import {z} from "./zero-dep-schema.mjs";
import {arithmeticProfileFields} from "./native-arithmetic-cost.mjs";
import {createNativeEditSession} from "./native-edit-session.mjs";
import {diagnoseAnyNativeSource,summarizeAnyNativeSource,sliceNativeSource} from "./native-unified.mjs";
import {researchFields} from "./evolution-friction.mjs";

const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const revision=z.number().int().min(0),hash=z.string().regex(/^[a-f0-9]{64}$/);
const name=z.string().min(1),obj=z.looseObject({});
const sequenceValues=z.array(z.union([z.string().regex(/^-?[0-9]+$/),z.number().int().max(Number.MAX_SAFE_INTEGER).min(Number.MIN_SAFE_INTEGER)]));
const sequenceSource=z.union([sequenceValues,z.strictObject({type:name,values:z.array(z.unknown())})]);
const sequenceDelta=z.union([z.strictObject({length:revision,edits:z.array(z.tuple([revision,revision,z.array(z.unknown())])).min(1)}),z.strictObject({valueDelta:obj})]);
const target=z.strictObject({function:name,section:z.enum(["body","requires","ensures"]),clause:z.number().int().min(0).optional(),path:z.array(z.number().int().min(0))});
const operation=z.discriminatedUnion("kind",[
  z.strictObject({kind:z.literal("replace-expression"),target,expectedNode:hash,expression:obj}),
  z.strictObject({kind:z.literal("replace-operator"),target,expectedNode:hash,operator:name}),
  z.strictObject({kind:z.literal("declare-function"),target:z.strictObject({function:name,section:z.literal("declaration"),path:z.array(revision).length(0)}),
    declaration:z.strictObject({parameters:z.array(z.strictObject({name,type:name})),resultType:name,requiresCount:revision,graph:obj})}),
  z.strictObject({kind:z.literal("link-component"),target,expectedNode:hash,component:z.union([name,obj]),entry:name,arguments:z.array(obj)})
]);
const goal=z.union([z.string().min(1).describe("function = GS expression over parameters and optional before.result; function => expression also applies to transitive direct result forwarders with call-free arguments; function: predicate uses result and before.result in an independent relation, optionally function when inputPredicate: predicate"),
  z.strictObject({function:name,result:z.string().min(1).describe("One GS expression over the selected function's inputs and optional before.result"),when:z.string().min(1).optional().describe("Input-only condition under which this result is required"),forward:z.boolean().optional().describe("Also preserve the corresponding result change in direct transitive forwarders")}),
  z.strictObject({function:name,domain:z.enum(["baseline","inputs"]).optional(),
    when:obj.optional(),ensures:z.array(obj).min(1)}),
  z.strictObject({function:name,domain:z.enum(["baseline","inputs"]).optional(),graph:obj})]);
const bindingAliases=z.record(z.string(),z.strictObject({name:z.string(),label:z.string()})).optional();
const sourceView=z.strictObject({
  locale:z.string().optional(),preferredLocales:z.array(z.string()).optional(),systemLocale:z.string().optional(),
  vocabulary:z.record(z.string(),z.string()).optional(),aliases:z.record(z.string(),z.string()).optional(),
  authoredNames:z.record(z.string(),z.string()).optional(),includeSpans:z.boolean().optional(),
  profileMode:z.enum(["selection","full"]).optional(),
  occupied:z.array(z.string()).optional(),
  scopeAliases:z.record(z.string(),z.record(z.string(),z.string())).optional(),
  scopeOccupied:z.record(z.string(),z.array(z.string())).optional(),bindingAliases,modelAliases:bindingAliases,
  profiles:z.record(z.string(),z.strictObject({
    vocabulary:z.record(z.string(),z.string()).optional(),aliases:z.record(z.string(),z.string()).optional(),
    scopeAliases:z.record(z.string(),z.record(z.string(),z.string())).optional(),bindingAliases,modelAliases:bindingAliases
  })).optional()
}).optional();
const moduleGoal=z.union([
  z.strictObject({function:name,domain:z.literal("inputs"),when:obj.optional(),ensures:z.array(obj).min(1)}),
  z.strictObject({function:name,domain:z.literal("inputs"),graph:obj})
]);
const brief=z.boolean().optional().describe("Summarize proven task results. Keep full diagnostics on failure.");
const pagination={offset:z.number().int().min(0).optional(),limit:z.number().int().min(0).optional()};
const goalChanges=z.strictObject({activate:z.array(hash).optional(),retire:z.array(hash).optional(),forget:z.array(hash).optional()});
const handoffChanges=z.strictObject({retire:z.array(hash).optional(),restore:z.array(hash).optional(),forget:z.array(hash).optional()});
const lifecycleFields={goalChanges:goalChanges.optional(),handoffChanges:handoffChanges.optional()};
export function createNativeMcpServer(session,{research}={}){
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native",version,mode:"native",
    instructions:"Read gs_native_status (limit:0 for summary, query to locate a function), inspect an expression by function and path, preview a GS source delta against the exact revision (for example 'price = subtotal(x)+fee;'), or a structured replacement against an exact node hash. Source deltas retain existing signatures and contracts and can include new fn declarations, including forward references. For operator-only edits use replace-operator. Fetch additional affected or nonproven functions using gs_native_status with the preview id. Preview returns affected proofs, concrete counterexamples, independent compatibility evidence when a declared contract changes, and actual behavior impact compared to the previous revision. Optionally name intendedChanges to distinguish expected behavior changes from others. Define independent mathematical task goals with gs_native_task and reference the returned taskId in previews, or supply inline goals. For a target result write 'price = before.result + fee'. Write 'price => before.result + fee' to also derive exact goals for transitive direct result forwarders with call-free arguments. Unrelated computations are not selected. Structured predicates use arg.<parameter>, before.result and after.result. Use gs_native_repair with a goal to discover and verify an edit, or omit both goals and taskId to restore violated declared contracts while preserving their previously correct results. A relation such as 'balance: result+fee==before.result' or 'limit when high>=0: result>=0 && result<=high' can construct a result directly from integer equalities and bounds. Set brief:true on repair and accept for compact success reports. Inspect a pending preview with gs_native_status, then accept or discard it explicitly. In store mode acceptance atomically publishes a durable revision; use gs_native_merge to combine concurrent previews or refresh on revision conflicts. Export the accepted program as canonical typed IR or graph when needed. Use gs_native_context first for compact committed function context, selecting names or ordinals and dependencyDepth; transport:objects and knownObjects permit incremental transfer. This read-only query does not establish new proofs. Graph-native inspection and replacement may use the compact expression DAG object directly. Native directory stores share proof memory and automatically retain typed proposals as sparse handoffs. Use gs_native_submit for one explicitly authorized goal-or-edit-and-publish operation without manual acceptance; it publishes only its own handoff. Use gs_native_converge to discover and atomically compose the pending snapshot, or supply handoffIds for a narrower authority. Both retain unresolved work without bypassing proof. Ordinary preview and repair remain drafts. Use gs_native_memory with kind:handoff and state:pending to discover outstanding work. gs_native_integrate verifies and combines a handoff with the latest head without recreating its originating session. gs_native_compose verifies the conjunction of several original tasks, attempts joint repair when necessary, and publishes their integration in one revision; gs_native_resume reconstructs a local preview, and gs_native_checkpoint retrieves its durable identity. Sealed journal ranges are automatically packed without changing revision or handoff identities; gs_native_storage reports physical storage. Use gs_native_active_goals to discover ongoing mathematical obligations and gs_native_goal_update to explicitly activate or retire them; publication tools also accept goalChanges for atomic replacement of goals with code. Use gs_native_handoff_update to retire or restore outdated proposals, preserving their history, or explicitly forget unwanted proposal bodies and reclaim unreferenced fragments. Publishing tools accept handoffChanges in the same revision."+(session.research?" Local research capture is enabled. Read gs_native_research to inspect canonical improvement hypotheses derived from actual unresolved verification and repair work. Treat them as leads for experiments, not as established improvements.":"")
  });
  register("gs_native_status","Get a paginated head or preview summary. Filter by name, issues or affected functions. limit:0 returns only metadata. includeResources:true reports shared disposable memory accounting and durable preview residency.",{
    expectedRevision:revision.optional(),id:hash.optional(),query:z.string().optional(),issuesOnly:z.boolean().optional(),
    affectedOnly:z.boolean().optional(),includeResources:z.boolean().optional(),...pagination},session.status);
  if(session.research)register("gs_native_research","Inspect local engineering signals, deduplicated cases and suggested improvement experiments.",researchFields,session.research);
  register("gs_native_context","Read an exact committed revision's selected functions, signatures, contracts and canonical expression DAG without loading unrelated function bodies. Select names, zero-based indices, or a name query, expand outgoing dependencies to dependencyDepth (default 0), and pass knownObjects (object transport) to omit already held expression objects. Default DAG transport shares local nodes by ordinal. Request transport:source for compact GS declarations; it falls back to the shared DAG if canonical source expansion costs more. A sourceView projects observed typed labels in the selected fragments and returns a reversible selection profile by default; profileMode:full requests a wider profile. Dependencies default to contract views. includeMembership:true adds shared canonical Merkle paths for independent verification against a separately pinned root. With a witness, knownObjects also omits cached canonical index objects; the consumer must rehash actual cached objects. It proves content membership, not program behavior, revision freshness or complete search results. This is a read-only projection, not a fresh proof. Native directory stores can answer before initializing the full edit verifier.",{
    expectedRevision:revision.optional(),revision:revision.optional(),names:z.array(name).optional(),indices:z.array(revision).optional(),query:z.string().optional(),
    mode:z.enum(["signatures","contracts","implementation"]).optional(),dependencyDepth:revision.optional(),
    dependencyMode:z.enum(["signatures","contracts","implementation"]).optional(),transport:z.enum(["dag","objects","source"]).optional(),sourceView,knownObjects:z.array(hash).optional(),
    includeActiveGoals:z.boolean().optional(),includeMembership:z.boolean().optional(),...pagination},session.context);
  register("gs_native_source_translation","Build a typed identifier translation request for the exact revision, or apply a label dictionary to a read-only source view. With sharedKnowledge:true, return reusable local labels on planning and remember admitted labels on application. Canonical source remains unchanged.",{
    expectedRevision:revision,id:hash.optional(),sourceView,sharedKnowledge:z.boolean().optional(),
    response:z.strictObject({sourceHash:hash,labels:z.record(z.string(),z.string())}).optional()
  },async ({expectedRevision,id,sourceView:options={},response,sharedKnowledge})=>{
    const {nativeSourceTranslationWithKnowledge}=await import("./native-source-knowledge.mjs");
    const canonical=await session.export({expectedRevision,id,format:"source"});
    const result=nativeSourceTranslationWithKnowledge(canonical.source,{...options,schema:canonical.programSchema,sharedKnowledge},response);
    if(result.semanticHash!==canonical.semanticHash)throw new Error("Translation projection identity differs");
    return {revision:canonical.revision,...result};
  },true);
  register("gs_native_source_knowledge","Inspect shared local translation knowledge or explicitly activate/deactivate a label by descriptor key. This changes presentation knowledge, not source or program revisions.",{
    request:z.discriminatedUnion("op",[
      z.strictObject({op:z.literal("describe")}),
      z.strictObject({op:z.literal("inspect"),key:hash}),
      z.strictObject({op:z.literal("review"),key:hash,label:z.string(),active:z.boolean()})
    ])
  },async ({request})=>{
    const {nativeSourceKnowledgeRequest}=await import("./native-source-knowledge.mjs");
    return nativeSourceKnowledgeRequest(request);
  },true);
  register("gs_native_inspect","Read one typed expression and its exact node hash.",{expectedRevision:revision,target},session.inspect);
  register("gs_native_diagnose","Diagnose any GS sublanguage (pure, state/presentation, tensor, relations, physical, compose) with multi-file prelude support, multi-declaration error recovery, record dot-completion, type-directed valid continuations, deterministic dialect/hole auto-fix, optional contract proof/repair, compact semantic outline, or exact targeted context slicing.",{
    source:z.string().min(1),
    preludeSources:z.array(z.string().min(1)).optional(),
    cursor:z.number().int().min(0).optional(),
    autoFix:z.boolean().optional(),
    verify:z.boolean().optional(),
    repair:z.boolean().optional(),
    allErrors:z.boolean().optional(),
    autoResolve:z.boolean().optional(),
    outline:z.boolean().optional(),
    sliceTargets:z.array(z.string().min(1)).min(1).optional(),
    sliceDepth:z.number().int().min(0).max(8).optional(),
    includeCallers:z.boolean().optional(),
    targetFile:z.string().min(1).optional(),
    cache:z.boolean().optional(),
    solver:z.enum(["auto","native","z3"]).optional()
  },async(req)=>req.sliceTargets
    ?sliceNativeSource(req.source,req.sliceTargets,{depth:req.sliceDepth??1,includeCallers:req.includeCallers??true,preludeSources:req.preludeSources??[],autoResolve:req.autoResolve??false})
    :req.outline
      ?summarizeAnyNativeSource(req.source,{preludeSources:req.preludeSources??[],autoResolve:req.autoResolve??false})
      :diagnoseAnyNativeSource(req.source,req));
  register("gs_native_task","Define typed mathematical task goals against the current revision, or retrieve a durable task by taskId, including its original baseline after later revisions. Return paginated typed definitions and identities.",{expectedRevision:revision,goals:z.array(goal).min(1).optional(),taskId:hash.optional(),...pagination},session.defineTask,true);
  register("gs_native_preview","Verify a compact GS source delta (existing function = expression; or new fn declarations; an exact result equality in ensures can define a new function without repeating its body) or structured semantic replacements, operator changes, new declarations or canonical component links. link-component selects an entry from a GS source or typed program graph and invokes it with typed arguments, reusing existing matching declarations and adding the required closure. Optional sourceView selects a locale and reversible symbol dictionary for the source delta; returned sourceView can be reused. Goals and intendedChanges use canonical IDs. Return a page of affected functions without changing the head.",{expectedRevision:revision,operations:z.array(operation).min(1).optional(),source:z.string().min(1).optional(),sourceView,intendedChanges:z.array(name).optional(),taskId:hash.optional(),goals:z.array(goal).min(1).optional(),brief,...pagination},session.preview,true);
  if(session.verifyModules){
    register("gs_native_verify_modules","Prove an exact additive module cohort against a pinned native revision and root. Typed goals must independently describe input-domain relations of appended functions, with no before.result. Preview by default. To publish, pass publish:true and the exact semanticHash, goalsHash, ownership and releaseIntent identities from verification. One fenced native CAS records program, ownership, active-goal lifecycle and replayable goal evidence together.",{
      expectedRevision:revision,expectedRoot:hash,modules:z.array(z.strictObject({path:name,source:name,dependsOn:z.array(name)})).min(1).max(64),
      goals:z.array(moduleGoal).min(1).max(32),publish:z.boolean().optional(),expectedCandidate:hash.optional(),
      expectedGoalsHash:hash.optional(),expectedOwnership:hash.optional(),expectedReleaseIntent:hash.optional()
    },session.verifyModules,true);
    register("gs_native_module_proof","Independently replay the certificate attached to one exact committed module revision, using the historical typed graph and ownership.",{revision},session.moduleProofReceipt);
  }
  register("gs_native_synthesize","Find a replacement literal using task counterexamples and verify the entire candidate. Native directory sessions include newly unresolved active goals and their historical counterexamples in the same iteration budget. Returns an ordinary unaccepted preview on success; no source or contract changes are published.",{
    expectedRevision:revision,target,expectedNode:hash,taskId:hash.optional(),goals:z.array(goal).min(1).optional(),
    intendedChanges:z.array(name).optional(),maxIterations:z.number().int().min(1).max(64).optional(),...pagination},session.synthesize,true);
  register("gs_native_repair","When goals and taskId are both omitted, derive restoration goals from current contract counterexamples, preserve previously compliant results, and verify all affected contracts. Inferred behavior-change intent follows the call-dependency consumers of the failed functions; an explicit intendedChanges supplies the caller\'s scope. Unreachable or undecided obligations remain visible. Coalesce identical local project tasks and independently verify matching pending or already accepted proposals before new search; accepted receipts are candidate leads, never substitutes for current proof. A durable taskId preserves its original goal baseline across later revisions; compatible historical deltas are merged into the current graph. Reuse applicable local research body patches, instantiate name-independent transformations, compose fragments, factor a result goal into learned sequential transformations or instantiate symbolically verified parametric identities, then construct results from isolated integer equations and intervals before discovering new repair sites as needed. Every candidate is independently checked against the current task and unaffected behavior. Native directory sessions extend the repair objectives with newly unresolved active goals using their original historical domains. Infer constructive component width from the unresolved goals, preserve forwarding declarations through dependency-frontier plans, and refine unmet observations from counterexamples. Try symbolic literals, typed local expressions and goal-derived results; an explicit maxSites selects the established budgeted relational and joint-search strategy. Return a verified preview without publication.",{
    expectedRevision:revision,taskId:hash.optional(),goals:z.array(goal).min(1).optional(),
    intendedChanges:z.array(name).optional(),maxCandidates:z.number().int().min(1).optional(),
    maxSites:z.number().int().min(1).optional(),maxTopologySteps:z.number().int().min(1).optional(),
    maxIterations:z.number().int().min(1).max(64).optional(),reusePending:z.boolean().optional(),reuseResearch:z.boolean().optional(),
    maxReuseCandidates:z.number().int().nonnegative().optional(),brief,...pagination},session.repair,true);
  register("gs_native_accept","Accept a preview; advances revision and invalidates other previews. Store mode persists the revision atomically.",{expectedRevision:revision,id:hash,brief,...(session.activeGoals?lifecycleFields:{})},session.accept,true);
  register("gs_native_discard","Discard one session-local preview. A directory store retains the already-saved handoff for independent recovery.",{expectedRevision:revision,id:hash},session.discard,true);
  register("gs_native_export","Export accepted or pending canonical IR, lossless GS source, module source projections (format modules uses stored ownership applicable to the selected revision by default; registeredModule or moduleSources instead supplies the original source layout, with moduleBaseRevision selecting its pinned base), generated JavaScript, a canonical component closure (format component with a function name), a freestanding ELF64 Linux executable (format linux-executable with a function name; base64 bytes plus manifest, verified scalar kernels or reproduced dynamic text/collection kernels; regionOptions selects the physical encoding and scalar domains; isolate:true installs a verified kernel syscall effect filter before reading input; selfhost:true executes the GS-authored native x86-64 generator for supported scalar, decision and read-only integer/text region entries; regionOptions.backend:\"source\" selects the independently verified source region executable; observation selects a zero-based canonical fixed result coordinate and compiles only that demanded value through the native source compiler), or an already available mathematical certificate for a specified function. For a pending preview use relation-certificate with relation behavior and a function, or relation goal and a zero-based goalIndex. Format optimization pages through shared implementations, repeated calls, arithmetic, control flow and collection plans. JavaScript and optimization exports use independently certified local research identities when available; reuseResearch:false selects the ordinary compiler. Optional arithmeticProfile supplies a calibrated BigInt cost table and operand-width workload assumptions for cost selection, not for proof. Omit it to use the session profile; null selects static arithmetic costs. With a profile, tune:true and a function name measure whole pure arithmetic plans locally and reuse the resulting timing receipt; freshTiming:true repeats an existing measurement. Optional expectedCalls estimates amortized payback using the model and related local timings before deciding to measure; timingPlanOnly:true returns that forecast without benchmarking. Alternatively provide timingWorkload with function names and expected execution counts plus timingBudgetMs to allocate a shared tuning allowance across distinct emitted implementations. Ordinary exports consult local receipts without benchmarking. For format source, optional sourceView selects an automatic or explicit locale with project aliases; return a reusable view profile without changing program identity. Export preserves the current revision. Certificate export uses existing evidence or reconstructs a computation identity.",{expectedRevision:revision,id:hash.optional(),format:z.enum(["ir","graph","source","modules","js","certificate","relation-certificate","optimization","component","linux-executable"]).optional(),registeredModule:z.string().min(1).optional(),moduleSources:z.array(z.strictObject({path:z.string().min(1),source:z.string()})).min(1).optional(),moduleBaseRevision:revision.optional(),sourceView,function:name.optional(),relation:z.enum(["behavior","goal"]).optional(),goalIndex:z.number().int().min(0).optional(),reuseResearch:z.boolean().optional(),arithmeticProfile:arithmeticProfileFields.nullable().optional(),tune:z.boolean().optional(),
    freshTiming:z.boolean().optional(),timingSamples:z.number().int().min(32).max(1024).optional(),
    timingRepeats:z.number().int().min(5).max(31).optional(),expectedCalls:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    timingPlanOnly:z.boolean().optional(),timingWorkload:z.array(z.strictObject({function:name,
      expectedCalls:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)})).min(1).optional(),
    timingBudgetMs:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    isolate:z.boolean().optional(),selfhost:z.boolean().optional(),observation:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),regionOptions:z.strictObject({backend:z.literal("source").optional(),kind:z.enum(["u8","u16","s32","u32"]).optional(),
      entryDomains:z.record(z.string(),z.tuple([z.union([z.string().regex(/^-?\d+$/),z.number().int().min(Number.MIN_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER)]),
        z.union([z.string().regex(/^-?\d+$/),z.number().int().min(Number.MIN_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER)])])).optional(),
      registerAllocation:z.boolean().optional(),zeroOwned:z.boolean().optional(),
      recordExtent:z.number().int().nonnegative().max(0xffffffff).optional(),
      cryptoAcceleration:z.enum(["auto","scalar"]).optional(),
      memoryChecks:z.enum(["checked","admitted"]).optional(),vectorization:z.enum(["scalar","avx2","auto"]).optional(),
      loopFusion:z.boolean().optional(),
      minimumRecords:z.number().int().nonnegative().max(0xffffffff).optional(),
      resident:z.strictObject({capacityBytes:z.number().int().nonnegative().max(0xffffffff)}).optional(),
      outputSpan:z.strictObject({statusWord:z.number().int().nonnegative(),successValue:z.number().int().nonnegative(),
        startWord:z.number().int().nonnegative(),lengthWord:z.number().int().nonnegative()}).optional(),
      outputSlice:z.strictObject({statusWord:z.number().int().nonnegative(),successValue:z.number().int().nonnegative(),
        startWord:z.number().int().nonnegative(),lengthWord:z.number().int().nonnegative()}).optional()}).optional(),...pagination},session.export);
  register("gs_native_run","Evaluate a function or an ordered group of requests in the accepted program. A group shares exact results across semantically equivalent functions and common call paths, with optional maxMemoBytes. Supply sequence:{initial,deltas} and a sequenceParameter in each request for a single sequence, or a named initial record and sequenceBindings:{parameter:source} in each request for multiple independent sources. A binding key can also be a dotted typed record path such as state.inventory.values. Use a typed source descriptor {type,values} for any homogeneous GS sequence; plain arrays remain ints. Each named delta transaction is a record of changed sources; omitted sources remain unchanged. Evaluate ordered input revisions, using exact observed dependencies across function calls and certified additive, ordered affine or total Boolean state summaries and exact successful incoming-state transitions over original or derived immutable blocks, with ordinary fallback. Set reuseResults:true for retention across accepted code and input revisions. Start with sequence.initial, then send sequence.baseSequenceRevision from the previous result and only new deltas (each source accepts a splice or {valueDelta:recursivePatch}); this keeps immutable input roots and shared numerical summaries. Continuations with deltas return only their new revisions; without deltas they evaluate the current root. Failed runs do not advance the input revision. reuseResults:false releases that retained demand. A single request can instead use workers for proved ordered affine-fold execution.",{expectedRevision:revision,function:name.optional(),arguments:obj.optional(),reuseResults:z.boolean().optional(),
    requests:z.array(z.strictObject({function:name,arguments:obj,sequenceParameter:name.optional(),sequenceBindings:z.record(name,name).optional()})).min(1).optional(),
    sequence:z.strictObject({initial:z.union([sequenceValues,z.record(name,sequenceSource)]).optional(),baseSequenceRevision:revision.optional(),
      deltas:z.array(z.union([sequenceDelta,z.record(name,sequenceDelta)])).optional()}).optional(),
    maxMemoBytes:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    workers:z.union([z.literal("auto"),z.number().int().positive()]).optional()},session.run);
  if(session.converge){
    const publication={synthesize:z.boolean().optional(),maxAttempts:z.number().int().min(1).max(16).optional(),
      maxCandidates:z.number().int().min(1).optional(),maxSites:z.number().int().min(1).optional(),
      maxTopologySteps:z.number().int().min(1).optional(),maxIterations:z.number().int().min(1).max(64).optional(),...pagination};
    register("gs_native_converge","Automatically discover the current pending proposal snapshot, verify all original tasks and unaffected behavior, and publish it atomically through the existing composition kernel. An explicit handoffIds limits authority to those identities. Concurrent calls coalesce; journal CAS still protects publication. Incompatible or unproved proposals remain pending; no arbitrary winner, implicit retirement, restoration, or prefix publication. maxProposals bounds discovery, not which conflicting work wins. Preview does not publish. No Git or additional durable queue.",{
      handoffIds:z.array(hash).min(1).optional(),maxProposals:z.number().int().min(1).optional(),previewOnly:z.boolean().optional(),brief,...publication},session.converge,true);
    register("gs_native_submit","One explicitly authorized authoring-and-publication action. Supply source, semantic operations, or a mathematical goal for native repair; omitted goals restore violated contracts. Automatically save the handoff and compose only this proposal against the current head after checking original task, program contracts, unaffected behavior and active goals. Does not authorize unrelated pending drafts or deployment. The original expectedRevision is never silently rebased. Return durable handoffId for idempotent recovery. Ordinary preview and repair remain non-publishing.",{
      expectedRevision:revision,source:z.string().min(1).optional(),operations:z.array(operation).min(1).optional(),sourceView,
      goals:z.array(goal).min(1).optional(),taskId:hash.optional(),intendedChanges:z.array(name).optional(),
      maxCandidates:z.number().int().min(1).optional(),maxSites:z.number().int().min(1).optional(),
      maxTopologySteps:z.number().int().min(1).optional(),maxIterations:z.number().int().min(1).max(64).optional(),
      reusePending:z.boolean().optional(),reuseResearch:z.boolean().optional(),maxReuseCandidates:z.number().int().nonnegative().optional(),
      brief,...pagination,publication:z.strictObject(publication).optional()},session.submit,true);
  }
  if(session.memory){
    register("gs_native_memory","Find durable task definitions and handoffs by program revision or function; state filters outstanding, integrated or retired handoffs. Read one record by id, including atomic acceptance receipts; pagination limits returned context.",{
      id:hash.optional(),kind:z.enum(["task","handoff"]).optional(),revision:revision.optional(),functionName:name.optional(),goalsHash:hash.optional(),taskId:hash.optional(),state:z.enum(["pending","integrated","retired"]).optional(),...pagination},session.memory);
    register("gs_native_checkpoint","Return the durable identity of a pending semantic edit without accepting it. Native directory previews are checkpointed automatically.",{
      expectedRevision:revision,id:hash},session.checkpoint,true);
    register("gs_native_resume","Restore a durable handoff as a pending preview. Merge disjoint changes with the current session head and verify against the original task baseline.",{
      expectedRevision:revision,handoffId:hash,...pagination},session.resume,true);
    register("gs_native_storage","Measure unique physical journal inodes and bytes for program and agent memory. Sealed ranges are automatically packed; compact:true also repairs incomplete packing, completes reclamation of explicitly forgotten task and handoff records and compacts old full ranges without changing retained logical history.",{
      compact:z.boolean().optional()},session.storage,true);
    register("gs_native_active_goals","Read explicitly active mathematical tasks, their original domains and last verified revisions.",pagination,session.activeGoals);
    register("gs_native_goal_update","Activate or retire ongoing mathematical goals atomically. Explicit forget removes task definitions with no remaining active, accepted or handoff references; combine with retire and handoffChanges.forget to release dependencies in one revision. Preview reports retained dependencies without publication.",{
      expectedRevision:revision,goalChanges,handoffChanges:handoffChanges.optional(),previewOnly:z.boolean().optional()},session.updateGoals,true);
    register("gs_native_handoff_update","Retire or restore proposals without changing program code. The optional forget list permanently removes selected pending or retired proposal bodies; shared fragments, original tasks and accepted history remain. Optional goalChanges updates ongoing tasks in the same atomic revision; previewOnly makes no publication.",{
      expectedRevision:revision,handoffChanges,goalChanges:goalChanges.optional(),previewOnly:z.boolean().optional()},session.updateHandoffs,true);
    register("gs_native_integrate","Integrate one durable handoff into the latest head atomically, checking its original task and declared unaffected behavior. Repeated integration of an accepted identity is idempotent. Conflicts retain the handoff.",{
      handoffId:hash,previewOnly:z.boolean().optional(),...lifecycleFields},session.integrate,true);
    register("gs_native_compose","Compose durable proposals atomically. Verify each original mathematical task, preserve unaffected behavior and structurally retained edits, and optionally synthesize a joint implementation including unresolved active or prospectively activated goals. Preview does not publish.",{
      handoffIds:z.array(hash).min(1),previewOnly:z.boolean().optional(),synthesize:z.boolean().optional(),...lifecycleFields,
      intendedChanges:z.array(name).optional(),maxCandidates:z.number().int().min(1).optional(),
      maxSites:z.number().int().min(1).optional(),maxTopologySteps:z.number().int().min(1).optional(),
      maxIterations:z.number().int().min(1).max(64).optional(),...pagination},session.compose,true);
  }
  if(session.refresh){
    register("gs_native_merge","Three-way merge a preview with the latest durable program. Use previewOnly to inspect combined proof and task evidence without publication; otherwise publish a candidate whose program contracts are proven.",{expectedRevision:revision,id:hash,previewOnly:z.boolean().optional(),...(session.activeGoals?lifecycleFields:{})},session.merge,true);
    register("gs_native_refresh","Refresh the head from persistent storage and invalidate stale previews.",{},session.refresh,true);
    register("gs_native_history","Read an exact historical structured program without changing the current head.",{expectedRevision:revision,revision},session.history);
  }
  if(session.trial)register("gs_native_trial","Reproduce the current revision and typed task in isolated repair sessions. Compare actual work counters and preserve independently verified contributions without changing the head.",{expectedRevision:revision,taskId:hash.optional(),goals:z.array(goal).min(1).optional(),...trialSelectionFields},session.trial,true);
  if(session.contribute)register("gs_native_contribute","Record a pending native preview and its original typed task as local research evidence. Verify independently without accepting or changing the program.",{expectedRevision:revision,id:hash,proposal:contributionProposal},session.contribute,true);
  if(research)registerEvolutionTools(register,research);
  return finish();
}
export async function serveNative({path,format,proofCacheDir,evolutionStore,catalog,arithmeticProfilePath=process.env.GS_CODE_ARITHMETIC_PROFILE}){
  const arithmeticProfile=arithmeticProfilePath?JSON.parse(readFileSync(arithmeticProfilePath,"utf8")):undefined;
  const research=await openConfiguredEvolution({evolutionStore,catalog});
  let session;
  if(format==="store"){
    const {openNativeStore}=await import("./native-store.mjs");
    const store=openNativeStore(path);
    try{session=await createNativeEditSession({store,proofCacheDir,proofSpace:proofCacheDir===undefined,research,arithmeticProfile,deferVerification:true});}catch(error){store.close();throw error;}
  }else{
    const data=readFileSync(path,"utf8");
    let input;
    if(format==="ir")input={program:JSON.parse(data)};
    else if(format==="graph-source"){
      const {compileNative}=await import("./native-language.mjs");
      const {nativeGraphSchema}=await import("./native-program-codec.mjs");
      input={program:compileNative(data,{schema:nativeGraphSchema})};
    }else input={source:data};
    session=await createNativeEditSession({...input,proofCacheDir,proofSpace:proofCacheDir===undefined,research,arithmeticProfile});
  }
  const close=()=>{session.close().catch(e=>{console.error(e.message);process.exitCode=1;});};
  process.stdin.once("end",close);process.stdin.once("close",close);
  return serveStdio(()=>createNativeMcpServer(session,{research}));
}
