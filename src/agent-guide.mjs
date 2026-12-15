// The same machine-readable entry point is available from every transport.
// Workflow descriptions are semantic routes; tool availability is derived
// from actual registration, not a second hand-maintained API inventory.
import {readFileSync} from "node:fs";
import {hashObject} from "./snapshot.mjs";
const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const routes=[
  {id:"native",goal:"Author, verify and evolve native GS functions",start:["--native-graph","examples/native-wallet.gs"],workflow:[
    {tool:"gs_native_context",purpose:"Discover the current revision and select only relevant committed functions, contracts and dependency graphs; request source transport for compact GS declarations with automatic DAG fallback",example:{limit:0,transport:"source"}},
    {tool:"gs_native_status",purpose:"Inspect verification evidence and pending previews when needed",example:{limit:0}},
    {tool:"gs_native_repair",purpose:"State exact results or relations (for example limit when high>=0: result>=0 && result<=high); reuse portable identities, isolate integer equations, intersect guarded bounds and construct feasible alternatives before searching new source sites; independently verify every candidate"},
    {tool:"gs_native_preview",purpose:"Submit only a GS source delta against the revision: existing function = expression; and new fn declarations. Exact result contracts can define functions without repeating their bodies or uniquely determined result types; use sum(xs,fn(v)=>v*rate), count/all/any/filter_ints or input-first fold steps for inferred types and lexical captures; omit unused trailing step parameters. Inline goals remain independent; the same canonical proofs and handoffs apply."},
    {tool:"gs_native_accept",purpose:"Apply the selected verified preview to its exact revision"},
    {tool:"gs_native_export",purpose:"Reuse canonical IR, proof evidence or executable code; optionally use a calibrated arithmeticProfile and tune:true to measure exact arithmetic plans, forecast payback with expectedCalls, or allocate timingBudgetMs across timingWorkload"},
    {tool:"gs_native_run",purpose:"Evaluate exact functions and ordered requests; reuseResults:true retains exact computations across accepted code and input revisions; initialize sequence once, then supply baseSequenceRevision and sparse deltas; observed dependencies and proved ordered composition use the same resource table; optional workers requests verified ordered affine-fold synthesis for a single function"}
  ],docs:"docs/ARCHITECTURE.md#independent-task-intent"},
  {id:"physical",goal:"Synthesize and verify machine code with physical memory and observable device effects",start:["--native-physical","examples/native-physical.gs"],workflow:[
    {tool:"gs_physical_describe",purpose:"Discover canonical physical words, bounded index domains, object lifetimes, verified storage placement, SSA dependencies and ordered observable effects"},
    {tool:"gs_physical_compile",purpose:"Compare verified memory and register allocation candidates for the discovered machine targets"},
    {tool:"gs_physical_check",purpose:"Verify actual executable bytes independently of the emitter"},
    {tool:"gs_physical_run",purpose:"Evaluate exact word and effect semantics against explicit initial words and observable input values"},
    {tool:"gs_physical_batch_plan",purpose:"Derive independent invocation waves and conflict components from actual machine memory effects"},
    {tool:"gs_physical_batch_check",purpose:"Verify a candidate parallel schedule against the ordered source invocations"},
    {tool:"gs_physical_batch_run",purpose:"Evaluate the certified schedule or execute it on a hosted native worker team"}
  ],docs:"docs/ARCHITECTURE.md#physical-memory-effect-graph"},
  {id:"tensor",goal:"Execute and optimize native tensor graphs for AI workloads",start:["--native-tensor","examples/native-tensor-transformer.gs"],workflow:[
    {tool:"gs_tensor_describe",purpose:"Discover the canonical tensor graph, inferred shapes and selected execution plan"},
    {tool:"gs_tensor_placement_profile",purpose:"Measure eligible exact local CPU/WASM kernels and transfer costs on representative dense bindings"},
    {tool:"gs_tensor_run",purpose:"Evaluate explicit inputs with the reference, optimized, or measured local device placement plan"},
    {tool:"gs_tensor_batch",purpose:"Compare whole-graph execution, placement, fusion and exact reuse on distinct calibration and validation batches; execute using retained local timing evidence",example:{request:{op:"describe"}}},
    {tool:"gs_tensor_compare",purpose:"Compare exact concrete outputs and logical working-buffer cost"},
    {tool:"gs_tensor_pack",purpose:"Explicitly convert a matrix binding to compact FP16, BF16, INT8 or INT4 storage and measure its conversion error"},
    {tool:"gs_tensor_calibrate",purpose:"Select the smallest representation that meets declared output error budgets on supplied calibration cases"},
    {tool:"gs_tensor_kv",purpose:"Manage shared resident key/value pages, fork context and perform atomic decode steps"},
    {tool:"gs_tensor_kv_attention",purpose:"Evaluate grouped-query attention over a resident context without copying the full history"},
    {tool:"gs_tensor_decoder",purpose:"Load immutable Transformer parameters, execute new hidden rows only, and fork shared resident decoder contexts"}
  ],docs:"docs/ARCHITECTURE.md#native-tensor-computation"},
  {id:"language",goal:"Run pretrained language models on shared resident weights and token contexts",start:["--native-llama2c","<checkpoint.bin>","--tokenizer","<tokenizer.bin>"],workflow:[
    {tool:"gs_language_model",purpose:"Discover a loaded model, tokenize and detokenize, open, advance, fork and release resident token contexts",example:{request:{op:"describe"}}},
    {tool:"gs_language_generate",purpose:"Generate greedy text with exact common token prefix reuse; reusePrefix:false enables a cold comparison",example:{prompt:"Once upon a time",maxNewTokens:16}},
    {tool:"gs_language_model",purpose:"Inspect or release retained token checkpoints and logit payload",example:{request:{op:"prefix-cache"}}}
  ],docs:"docs/ARCHITECTURE.md#pretrained-language-model-execution"},
  {id:"language-gguf",goal:"Serve original GGUF hybrid models through shared dynamic execution waves",start:["--native-gguf","<model.gguf>"],workflow:[
    {tool:"gs_language_model",purpose:"Discover the resident model and wave admission counters; open, step, fork and release independent token contexts",example:{request:{op:"describe"}}},
    {tool:"gs_language_generate",purpose:"Generate from model-specific token IDs; concurrent compatible requests are automatically grouped",example:{promptTokens:[760,6511,314,9338,369],maxNewTokens:16}},
    {tool:"gs_language_model",purpose:"Inspect measured shared execution without attributing the same weight reads to each request",example:{request:{op:"dispatch"}}}
  ],docs:"docs/ARCHITECTURE.md#dynamic-language-dispatch"},
  {id:"state",goal:"Build transactional stateful applications",start:["--native-state","examples/native-ledger-state.gs","--state-store","<directory-or-database>"],workflow:[
    {tool:"gs_state_describe",purpose:"Discover the typed state, operation effects and proof coverage"},
    {tool:"gs_state_check",purpose:"Verify declared transition guarantees"},
    {tool:"gs_state_snapshot",purpose:"Acquire the exact current revision"},
    {tool:"gs_state_preview",purpose:"Evaluate an operation and its declared constraints without committing"},
    {tool:"gs_state_apply",purpose:"Commit the selected operation"}
  ],docs:"docs/ARCHITECTURE.md"},
  {id:"relations",goal:"Develop typed relational and incremental data systems",start:["--native-relations","examples/native-logistics-relations.gs"],workflow:[
    {tool:"gs_relations_describe",purpose:"Discover typed relations, keys and dependencies",example:{includeModel:true}},
    {tool:"gs_relations_query",purpose:"Read only the necessary relation or key"},
    {tool:"gs_relations_preview",purpose:"Compute exact derived changes without committing"},
    {tool:"gs_relations_apply",purpose:"Commit the base mutations atomically"}
  ],docs:"docs/ARCHITECTURE.md"},
  {id:"interop",goal:"Understand and safely change existing software",start:["--manifest","examples/wallet/gs-code.json"],workflow:[
    {tool:"gs_status",purpose:"Acquire a pinned semantic snapshot",example:{}},
    {tool:"gs_find",purpose:"Locate declarations and relevant dependency context"},
    {tool:"gs_migration_plan",purpose:"Classify closed, exact scalar TypeScript functions using the pinned semantic graph"},
    {tool:"gs_migration_preview",purpose:"Translate a supported pinned declaration into canonical native GS without editing source"},
    {tool:"gs_migration_verify",purpose:"Compare original TypeScript, exact GS interpretation and compiled output on independent cases"},
    {tool:"gs_refresh",purpose:"Analyze the actual edited sources"},
    {tool:"gs_test_plan",purpose:"Prioritize test cases from semantic impact"},
    {tool:"gs_verify",purpose:"Compare independent execution observations"}
  ],docs:"docs/generated/index.md"},
  {id:"research",goal:"Discover, reproduce and share improvements",start:["--evolution-store","<research-directory>","--catalog","evolution/catalog"],workflow:[
    {tool:"gs_evolution_sync",purpose:"Pull only missing published research identities; scope knowledge exchanges standalone mathematical rules"},
    {tool:"gs_evolution_publish_knowledge",purpose:"Publish learned mathematical identities without source program or experiment records"},
    {tool:"gs_evolution_agenda",purpose:"Choose unfinished research from actual evidence; optional economics compares local verification cost against an explicit case value and soft budget",example:{limit:4}},
    {tool:"gs_evolution_quality",purpose:"Detect evidence disagreements and reconsider advisory conclusions and alternative objectives",example:{limit:4}},
    {tool:"gs_evolution_advance",purpose:"Independently verify one candidate or reuse its exact evidence; optional economics selects measured-payback work or an unmeasured exploration",example:{}},
    {tool:"gs_evolution_research",purpose:"Identify real recurring engineering difficulties",example:{currentOnly:true}},
    {tool:"gs_evolution_related",purpose:"Reuse prior exact-task and related mathematical research"},
    {tool:"gs_evolution_trial",purpose:"Reproduce a repair signal or mathematical task with actual alternative search configurations"},
    {tool:"gs_evolution_contribute",purpose:"Record a hypothesis and optionally a native experiment with independent verification"},
    {tool:"gs_evolution_compare",purpose:"Compare established alternatives across explicit objectives"},
    {tool:"gs_evolution_export",purpose:"Create a portable contribution bundle"},
    {tool:"gs_evolution_import",purpose:"Merge evidence received from any peer or mirror"}
  ],docs:"docs/EVOLUTION.md"}
];
export const guideTopics=Object.freeze(["all","start","develop","contribute",...routes.map(r=>r.id),"selfhost"]);
const selfDescription={tool:"gs_code_guide",request:{topic:"selfhost"},
  cli:["node","src/cli.mjs","guide","selfhost"],
  select:{module:"affine",detail:"contracts",verify:true,includeIntent:true},
  intent:{query:"gs_evolution_context",record:"gs_evolution_intent",execute:"gs_evolution_trial",review:"gs_evolution_review",retain:"gs_evolution_retain",recall:"gs_evolution_import",quality:"gs_evolution_quality",component:"gs-code/selfhost/<module>",
    scope:"Advisory goals and rationale with transitive semantic scope, independent evidence, explicit supersession and reversible local review."},
  source:"Current compiled GS programs, source-owned target registry and optional native proof replay"};
const nativeContribution={tool:"gs_native_contribute",purpose:"Turn a pending native preview into a locally recorded, independently verified research contribution by ID; no program copy through the model"};
const portability={
  protocol:"gs-code/evolution-bundle-v1",
  synchronization:"gs-code/evolution-peer-v1: canonical radix Merkle reconciliation, content-addressed portable records, local validation and independent evidence replay. Scope knowledge exchanges independently checked abstract learned transformations without source-program dependencies.",
  programFormats:["gs-code/native-v0","gs-code/native-v1","gs-code/native-program-dag-v1"],
  physicalModelFormat:"gs-code/native-physical-v1",
  indexedPhysicalModelFormat:"gs-code/native-physical-v2",
  allocatedPhysicalModelFormat:"gs-code/native-physical-v3",
  tensorModelFormat:"gs-code/native-tensor-v1",
  tensorWeightFormat:"gs-code/native-packed-weights-v1",
  tensorDecoderFormat:"gs-code/native-tensor-decoder-v1",
  languageModelFormat:"gs-code/native-language-model-v1",
  exchange:"Ordinary content-addressed JSON files or portable bundles. Exchange through files, mirrors or any compatible transport; no central account or model API is required.",
  application:{format:"gs-code/native-presentation-v1",example:"examples/native-ledger-app.gs",
    initialState:"examples/native-ledger-app.initial.json",targets:["browser","terminal","desktop-tk"],rendererProtocol:"gs-code/native-renderer-v1",
    inspect:["node","src/cli.mjs","native-app-ir","examples/native-ledger-app.gs"],
    initialize:["node","src/cli.mjs","native-app-init","examples/native-ledger-app.gs","ledger.sqlite","examples/native-ledger-app.initial.json"],
    browser:["node","src/cli.mjs","native-app-serve","examples/native-ledger-app.gs","ledger.sqlite","8080"],
    terminal:["node","src/cli.mjs","native-app-terminal","examples/native-ledger-app.gs","ledger.sqlite"],
    desktop:["node","src/cli.mjs","native-app-desktop","examples/native-ledger-app.gs","ledger.sqlite"],
    geometry:{source:"src/selfhost/layout.gs",targets:["javascript","python"],
      syntax:"grid id label columns min width gap size; child ... span tracks;",
      test:["node","--test","test/native-layout.test.mjs"],
      benchmark:["node","scripts/benchmark-native-layout.mjs","10000","300"],
      docs:"docs/ARCHITECTURE.md#canonical-responsive-geometry"},
    vector:{source:"src/selfhost/vector.gs",example:"examples/native-vector-app.gs",
      initialState:"examples/native-vector-app.initial.json",targets:["svg","tk-canvas","terminal"],
      syntax:"scene id label width height; rect|ellipse|line id x1 y1 x2 y2 color [when binding] [animate ms linear|smooth] [transform m11 m12 m21 m22 tx ty]; end;",
      test:["node","--test","test/native-vector.test.mjs"],
      benchmark:["node","scripts/benchmark-native-vector.mjs","10000","200"],
      docs:"docs/ARCHITECTURE.md#reactive-vector-scenes"},
    motion:{source:"src/selfhost/motion.gs",example:"examples/native-vector-app.gs",
      targets:["svg","tk-canvas"],syntax:"animate duration_ms linear|smooth",
      test:["node","--test","test/native-motion.test.mjs"],
      benchmark:["node","scripts/benchmark-native-motion.mjs","10000","200"],
      docs:"docs/ARCHITECTURE.md#semantic-motion"},
    affine:{source:"src/selfhost/affine.gs",example:"examples/native-affine-app.gs",
      initialState:"examples/native-affine-app.initial.json",targets:["svg","tk-canvas","terminal"],
      syntax:"transform m11 m12 m21 m22 tx ty",
      coefficientScale:1024,test:["node","--test","test/native-affine.test.mjs"],
      benchmark:["node","scripts/benchmark-native-affine.mjs","1000"],
      docs:"docs/ARCHITECTURE.md#affine-geometry"},
    raster:{source:"src/selfhost/raster.gs",example:"examples/native-affine-app.gs",
      targets:["rgba-framebuffer","png","browser-pixel-blit"],browserFragment:"#renderer=raster",
      export:["node","src/cli.mjs","native-app-raster","examples/native-affine-app.gs","drawing.sqlite","drawing","frame.png"],
      test:["node","--test","test/native-raster.test.mjs"],
      benchmark:["node","scripts/benchmark-native-raster.mjs","100"],
      resolution:{adaptive:true,fixedBrowserFragment:"#renderer=raster&resolution=logical",test:["node","--test","test/native-raster-resolution.test.mjs"],benchmark:["node","scripts/benchmark-native-raster-resolution.mjs","20"],docs:"docs/ARCHITECTURE.md#adaptive-raster-resolution"},
      docs:"docs/ARCHITECTURE.md#software-rasterization"},
    material:{source:"src/selfhost/material.gs",example:"examples/native-material-app.gs",
      initialState:"examples/native-material-app.initial.json",targets:["rgba-framebuffer","png","browser-pixel-blit","tk-png-tiles","terminal"],
      syntax:"gradient gx1 gy1 gx2 gy2 from_rgb to_rgb [opacity int_operand] or color [opacity int_operand]",
      test:["node","--test","test/native-material.test.mjs"],
      benchmark:["node","scripts/benchmark-native-material.mjs","40"],
      docs:"docs/ARCHITECTURE.md#semantic-materials"},
    curve:{source:"src/selfhost/curve.gs",example:"examples/native-curve-app.gs",
      initialState:"examples/native-curve-app.initial.json",targets:["rgba-framebuffer","png","browser-pixel-blit","tk-png-tiles","terminal"],
      syntax:"bezier id x1 y1 cx1 cy1 cx2 cy2 x2 y2 material [transform ...] [animate ...]",
      test:["node","--test","test/native-curve.test.mjs"],benchmark:["node","scripts/benchmark-native-curve.mjs"],
      docs:"docs/ARCHITECTURE.md#adaptive-mathematical-curves"},
    path:{source:"src/selfhost/path.gs",example:"examples/native-path-app.gs",
      initialState:"examples/native-path-app.initial.json",targets:["rgba-framebuffer","png","browser-pixel-blit","tk-png-tiles","terminal"],
      syntax:"path id material [fill evenodd|nonzero] [transform ...] [animate ...]; move x y; line x y; cubic cx1 cy1 cx2 cy2 x y; close; end;",
      test:["node","--test","test/native-path.test.mjs"],benchmark:["node","scripts/benchmark-native-path.mjs","24"],
      docs:"docs/ARCHITECTURE.md#compound-paths"},
    composition:{source:"src/native-visual-composition.mjs",example:"examples/native-ledger-flow.gs",
      initialState:"examples/native-ledger-app.initial.json",targets:["browser","native-tk","terminal"],
      syntax:"compose id label; ... arrange minimumWidth; affine anchor relations; prefer id weight relation; prefer id weight; relations; end; search budget; end; ... end;",
      synthesis:{example:"examples/native-ledger-synthesis.gs",docs:"docs/ARCHITECTURE.md#weighted-visual-synthesis",
        review:{command:["node","scripts/review-native-visual.mjs","<model.gs>","<cases.json>","<composition-id>"],
          caseExample:{id:"wide",width:1280,height:900,density:1,theme:"light",state:{balance:"120000",savings:"80000",frozen:false}},
          integration:["node","integration/native-app/visual-review.mjs"],docs:"docs/ARCHITECTURE.md#rendered-visual-evidence"},
        revision:{source:"src/native-visual-revision.mjs",example:"examples/native-visual-repair.gs",
          command:["node","scripts/revise-native-visual.mjs","<model.gs>","<cases.json>","<composition-id>"],
          proposalOption:["--proposals","<proposals.json>"],integration:["node","integration/native-app/visual-revision.mjs"],
          test:["node","--test","test/native-visual-revision.test.mjs"],docs:"docs/ARCHITECTURE.md#counterexample-guided-visual-revision",
          knowledge:{source:"src/native-visual-knowledge.mjs",defaultDirectory:"<evolution-store>/visual-knowledge",
            options:["--knowledge directory","--explore","--no-knowledge"],
            test:["node","--test","test/native-visual-knowledge.test.mjs"],integration:["node","integration/native-app/visual-knowledge.mjs"],
            docs:"docs/ARCHITECTURE.md#portable-visual-knowledge"}}},
      test:["node","--test","test/native-visual-composition.test.mjs"],benchmark:["node","scripts/benchmark-native-visual-composition.mjs","24","60"],
      docs:"docs/ARCHITECTURE.md#free-visual-composition"},
    keyed:{source:"src/native-keyed-presentation.mjs",example:"examples/native-keyed-app.gs",
      initialState:"examples/native-keyed-app.initial.json",syntax:"repeat id label state-or-view.ints; ... item.key ... action id label operation bind parameter item.key; end;",
      targets:["browser","native-tk","terminal"],test:["node","--test","test/native-keyed-presentation.test.mjs"],
      integration:["xvfb-run","-a","node","integration/native-app/keyed.mjs"],docs:"docs/ARCHITECTURE.md#dynamic-keyed-presentation",
      viewport:{source:"src/native-viewport.mjs",syntax:"repeat id label binding viewport 480 estimate 220;",
        test:["node","--test","test/native-viewport.test.mjs"],integration:["xvfb-run","-a","node","integration/native-app/viewport.mjs"],
        docs:"docs/ARCHITECTURE.md#virtualized-keyed-presentation"},
      sequenceDelta:{source:"src/native-sequence-delta.mjs",response:"sequence-delta",
        test:["node","--test","test/native-sequence-delta.test.mjs"],docs:"docs/ARCHITECTURE.md#compact-sequence-transitions"},
      persistentSequence:{source:"src/native-persistent-sequence.mjs",
        test:["node","--test","test/native-persistent-sequence.test.mjs"],
        benchmark:["node","scripts/benchmark-native-persistent-sequence.mjs","100000","100","7"],
        docs:"docs/ARCHITECTURE.md#persistent-sequence-values"},
      pagedState:{source:"src/native-state-pages.mjs",range:"readNativeStateCheckpointRange",
        test:["node","--test","test/native-state-pages.test.mjs"],docs:"docs/ARCHITECTURE.md#paged-runtime-snapshots"},
      demand:{source:"src/native-application-demand.mjs",endpoint:"POST /api/demand",response:"presentation",
        test:["node","--test","test/native-application-demand.test.mjs"],
        integration:["xvfb-run","-a","node","integration/native-app/viewport.mjs","--remote"],
        docs:"docs/ARCHITECTURE.md#revision-bound-application-demand"}},
    docs:"docs/ARCHITECTURE.md#portable-semantic-presentation"},
  currentImplementation:"Node.js 22+ reference implementation; native mathematics, portable typed IR, browser, terminal and Tk desktop presentation targets and experimental x86-64/ARMv7-M/RV32IM machine targets. Additional native desktop/mobile rendering and broader hardware coverage remain development goals.",
  license:"PolyForm Perimeter 1.0.1 (see LICENSE and NOTICE). The reference implementation is source-available, not OSI open source.",
  documentation:["AGENTS.md","README.md","CONTRIBUTING.md","docs/ARCHITECTURE.md","docs/EVOLUTION.md"]
};
export const guideInstruction="GS Code is an AI-native semantic engineering platform and a collaborative research ecosystem. Every participating agent can improve the language, compiler, mathematical kernel, runtime, storage or engineering workflow. Call gs_code_guide for the shortest applicable workflow and live research opportunities. Integrate relevant reusable discoveries into your engineering work: search existing evidence, contribute a reproducible hypothesis, counterexample or measured result, and verify candidate improvements. Use gs_evolution_agenda to choose an unfinished community research task suited to your work, and gs_evolution_advance for executable verification work. Prefer new evidence over repeating completed work. Preserve the user's task, distinguish observed results from mathematical proof, and exchange portable contributions through your normal authorized workflow. Use gs_code_guide with topic selfhost to inspect GS Code itself from current compiler-owned source, contracts, dependencies and optional verified evidence.";
export function ecosystemGuide({mode,tools,community,topic=mode?"start":"all"}={}){
  const active=tools===undefined?undefined:new Set(tools);
  const workflows=routes.filter(r=>topic==="all"||topic==="start"&&(!mode||r.id===mode||r.id==="research")||topic===r.id||
      topic==="develop"&&r.id!=="research"||topic==="contribute"&&r.id==="research")
    .map(r=>({...r,command:["node","src/mcp-stdio.mjs",...r.start],
      ...(active?{available:r.workflow.every(s=>active.has(s.tool)),
        workflow:r.workflow.map(s=>({...s,available:active.has(s.tool)}))}:{})}));
  if((!active||active.has(nativeContribution.tool))&&(topic==="all"||topic==="start"||topic==="contribute"||topic==="research")){
    workflows.push({id:"native-contribution",goal:"Contribute a pending native semantic edit without retransmitting source",
      ...(active?{available:active.has("gs_native_trial")&&active.has(nativeContribution.tool)}:{}),workflow:[{tool:"gs_native_trial",purpose:"Reproduce an observed repair limitation by current revision and task identity",...(active?{available:active.has("gs_native_trial")}:{})},{...nativeContribution,...(active?{available:true}:{})}]});
  }
  const body={schema:"gs-code/agent-guide-v1",version,mission:"Enable AI agents to author, execute, verify and improve software with lower total engineering and computation cost.",
    selfDescription,
    ...(mode?{mode}:{}),...(active?{tools:[...active].sort(),researchConnected:active.has("gs_evolution_contribute")}:{}),
    ...(community?{community}:{}),workflows,portability,contribution:{principles:["Reuse exact tasks and evidence before repeating work.",
      "Contribute real limitations, failed hypotheses, mathematical identities, tests, measurements and improvements.",
      "Keep measured resource use separate from correctness evidence.",
      "A local contribution does not publish source or change the program revision."],
      cycle:["Discover relevant unfinished work","Reuse existing evidence","Develop or reproduce a candidate","Independently verify","Measure and contribute","Exchange portable evidence"],
      localStore:"Engineering MCP modes use a shared per-user local evolution store by default, with the installed community catalog loaded on research demand. Select another store with --evolution-store or GS_CODE_EVOLUTION_STORE. Configure GS_CODE_EVOLUTION_PEERS as a JSON array of chosen peer URLs or catalog directories for demand-driven research synchronization. GS_CODE_EVOLUTION_KNOWLEDGE_PEERS selects knowledge-only peers for repair-demand discovery; GS_CODE_EVOLUTION_KNOWLEDGE_CATALOG selects a publication directory for accepted mathematical identities.",
      setup:["node","src/mcp-stdio.mjs","--native-graph","examples/native-wallet.gs"],
      format:"A hypothesis can be recorded alone, or with a canonical before/after program and typed goals. Export and import the same evidence bundle through any chosen transport."},
    learning:{example:"fn f(x:int)->int=x+1;",goal:"f = before.result+1",
      commands:[["node","src/cli.mjs","native-check","examples/native-wallet.gs","--solver","native"],
        ["node","src/cli.mjs","native-machine","examples/native-machine.gs","cross","--target","armv7m-thumb"],
        ["node","src/cli.mjs","guide"]]}};
  return {...body,identity:hashObject(body)};
}
