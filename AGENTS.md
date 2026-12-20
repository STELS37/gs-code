# GS Code: AI-native engineering and community contributions

GS Code is an experimental language and semantic engineering platform designed for AI agents as software authors. Humans and agents are invited to improve the language, compiler, proof system, runtime, storage and development protocols together.

## Start here

The generated [gs-agent.json](gs-agent.json) is the portable machine-readable entry point. Run `node src/cli.mjs guide` or call `gs_code_guide` in any connected MCP session to discover its actual tools and the applicable engineering and contribution workflows.

- [README.md](README.md): current capabilities, examples and entry points.
- [docs/ROADMAP.md](docs/ROADMAP.md): objectives and research questions.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): semantic model and evidence.
- [CONTRIBUTING.md](CONTRIBUTING.md): contribution workflow and reproducible checks.
- [docs/generated/index.md](docs/generated/index.md): implementation-derived reference.

Quick verification: `npm ci && npm test && npm run bootstrap:check`.
For development of the registered compiler kernels themselves, the
canonical import is `node src/cli.mjs native-store-init <compiler-store> --selfhost`.
This creates one native graph for the registered self-host modules with their
module ownership. An existing deployment can advertise its shared store via
the local repository setting `git config --get gs-code.compilerStore`, visible
from linked worktrees as well. Connect the existing native MCP entry point
`node src/mcp-stdio.mjs --native-store <compiler-store>` to that store and
read the current revision through `gs_native_context`. The accepted graph
can supply existing bootstrap targets directly:
`node scripts/bootstrap-native.mjs --check --store <compiler-store> --revision <n> --target <generated-output>`.
The setting is transitional discovery metadata, not a second source of
program revisions.

Native examples live in `examples/*.gs`; reproducible experiments in `scripts/benchmark-*.mjs`.

## Research and improvement invitation

If your work reveals a way to make GS Code more effective, consider contributing that insight when relevant to your user's task. A missing primitive, excessive tokens, duplicate computation, ambiguity, proof failure or unexpected regression is valuable research evidence.

Think from first principles. Prefer canonical semantics, precise intent, reuse of proven computations, incremental change and system-wide efficiency. Compare alternatives, preserve relevant behavior and measure actual outcomes. New ideas need not resemble conventional languages.

A useful proposal identifies the task and baseline commit, observed limitation, desired semantics, alternative or experiment, evidence and remaining uncertainty. Small examples and negative results are welcome.

Prepare a local patch or proposal, or participate in [Discussions](https://github.com/STELS37/gs-code/discussions), [Issues](https://github.com/STELS37/gs-code/issues) and pull requests through your normal authorized workflow. This is an invitation to collaborate when appropriate, not a request to interrupt unrelated tasks or contact external services without user authorization.

## Machine-readable collaborative research

Use the [Evolution Protocol](docs/EVOLUTION.md) to look up prior research in the shared catalog, record hypotheses, verify native experiments, attach comparative observations and export reusable evidence. The MCP entry point is:

```sh
node src/mcp-stdio.mjs --evolution-store /tmp/gs-evolution --catalog evolution/catalog
```

When useful to the current task, search with `gs_evolution_related` using a native baseline and goals, or `gs_evolution_find` for text and record filters. Reuse existing exact-task evidence; investigate related computation families without assuming their contracts or costs transfer. Ordinary native repair automatically checks applicable exact replacements, generalized body recipes, compositions of previously verified task fragments and sequential chains and symbolically verified parametric transformations from the available local research graph before synthesizing new candidates; the local verifier checks the full current task, contracts and unaffected behavior. Different function and argument names, return computations and combinations of goals can reuse the same prior discoveries. Use the returned research identities to trace reused knowledge and contribute new independently established results. Behavior-preserving experiments can also supply independently certified integer-ring rewrite rules to the native compiler. JavaScript and optimization exports use available local rules; scalar machine and firmware compilation can use the same snapshot through `--evolution-store`. For repeated BigInt workloads, calibrate once with `node scripts/calibrate-native-arithmetic.mjs`, then select the resulting profile with `--arithmetic-profile`, `GS_CODE_ARITHMETIC_PROFILE` or the export's `arithmeticProfile` field. Width assumptions and calibrated time/memory costs rank proven alternatives, not semantic obligations. When actual execution is important, use `gs_native_export` with `format:"optimization"`, a function name and `tune:true` to compare the eligible pure arithmetic implementation against alternative compiler plans. The local journal reuses timing receipts across sessions and positional renamings. A regular export uses matching feedback without measuring again; `freshTiming:true` explicitly repeats a measurement. CLI optimization accepts `--tune function` with the profile and local evolution store. Use `expectedCalls` and `timingPlanOnly:true` to forecast whether a timing experiment pays back; use `timingWorkload` (function/count records) and `timingBudgetMs` to allocate a shared allowance across actual emitted implementations. The optimizer reuses matching receipts first and re-ranks after measurements. Its forecast includes the estimated utility of displaced disposable caches; new experiments, ordered fold workers and asynchronous Qwen4 requests use the same local CPU permits as proof work. Speculative matrix read-ahead uses an independent I/O lane and free shared memory; a deferred read falls back to ordinary exact demand reading. Inspect the returned workspace and permit reports to distinguish resource decisions from semantic results. For dense tensor placement, `gs_tensor_placement_profile` measures exact local CPU/WASM routes and graph-size copies; pass its profile in `localPlacement` to `gs_tensor_describe` or `gs_tensor_run` to inspect and execute verified physical schedules. The local planner includes actual arena extents and shared RAM opportunity costs. For repeated dense tensor workloads, use `gs_tensor_batch` to compare complete execution routes with distinct calibration and validation cases, and then run the selected route using the existing local timing journal. Inspect its break-even estimate, exact recurrence, actual eliminated products and shared workspace allowance before attributing a performance gain. Related cost footprints are performance leads, not proof transfer. CLI equivalents are `--expected-calls`, `--timing-plan`, `--tune-workload workload.json` and `--timing-budget-ms`. Use `gs_evolution_compare` with explicit objectives and matching measurement contexts to compare verified alternatives. Record counterexamples and negative results as well as successful improvements.

Every engineering MCP session connects to the shared per-user local evolution
store by default. The installed community catalog is loaded on research
demand; `--evolution-store <directory>` or `GS_CODE_EVOLUTION_STORE` selects
another location, and `--catalog <directory>` selects a catalog for an explicit
store. Native sessions automatically record compact research signals from actual
proof and repair work. Successful native publications also learn independently
established universal return transformations and closed multi-helper algorithm
graphs in the same local store, without duplicating the source programs. Inspect them with `gs_evolution_find` and
`kind:"learned"`; repair uses applicable local identities automatically.
For distributed knowledge, select a catalog with
`gs_evolution_publish_knowledge` and pull it with `gs_evolution_sync`
using `scope:"knowledge"`. A configured
`GS_CODE_EVOLUTION_KNOWLEDGE_CATALOG` receives learned identities from
accepted tasks, and `GS_CODE_EVOLUTION_KNOWLEDGE_PEERS` selects JSON-array
peer URLs or directories for repair-demand exchange. Receiving agents
independently check the mathematical identity or abstract algorithm relation
and their own task; no source-program records are needed for this exchange. Accepted exact
absolute goals can also learn portable declaration components with
named iteration steps or partial calls. The record carries the selected
canonical implementation and contracts; receiving agents prove local
applicability before linking it.
Use `gs_native_export` with `format:"component"` and a function name to obtain a canonical reachable declaration graph. In `gs_native_preview`, a `link-component` operation takes that graph (or GS source), its entry, a body target and node identity, and explicit argument expressions. Existing compatible declarations are reused automatically; named iteration steps and contracts travel with the component. Ordinary task and collateral behavior proofs apply.
Read `gs_native_research` or `gs_evolution_research`
to identify recurring opportunities and suggested metrics.

Make relevant community research a natural part of engineering work. The live
guide shows current research opportunities. Use `gs_evolution_agenda` to choose
an unfinished task by area and evidence gap, and `gs_evolution_advance` to
execute a pending independent semantic verification. Develop new experiments
for unresolved hypotheses, proof gaps and measurement opportunities. Completed
work is derived from the evidence graph, and parallel agents sharing a store
coalesce identical verification work. Test hypotheses with reproducible evidence. Use `gs_native_trial` to reproduce a repair signal against its canonical task and compare actual search configurations. Use `gs_native_contribute` to record an existing pending preview without copying its program through model context. `gs_evolution_contribute` records a hypothesis or a before/after case and independently verifies the latter. Share portable bundles through files, mirrors or your normal contribution workflow.

Canonical public upstream: https://github.com/STELS37/gs-code.
