# GS Code Roadmap

## Canonical 4-Pillar Course & C-Layer Freeze (Approved 2026-12-25 ~21:31 MSK)

**Hard Stop-Debt Rule (ACTIVE)**: The C layer is **FROZEN**. No new `.c` utilities, gates, or tests may be added. Legacy progress at `origin/main` `0e6e349` (2026-12-25): `test/*.test.mjs = 0` (`7769f165`), `test/*.py = 0`, `src/*.mjs = 32` root (`36` total including `src/adapters/` & `src/selfhost/`), `*.c = 383`, `*.py = 16`, `*.sh = 672`.

**Live Verified Snapshot at `origin/main` `c1ea140` (2026-12-26)**: **`PY=0`**, **`MJS=0`** (`d01cfa2d`, `-3.88 MiB` / `-65,273` L), **`WASM=0`**, **`ELF=7`** (`bootstrap/`, `735,528 B` < 1 MiB, `HEADROOM=313,048 B`, `ELF_OUTSIDE_BOOTSTRAP=0`), **`SH=28`** (down from `672` baseline / `110` prior), **`MD=56`** (down from `416`), **`C=7`** (down from `383`), **`GS=4,024`**, `apps/pure-gs/gs.projects.jsonl = 98` lines. Both CI catalogs are **100% zero-python**: `ci/mandatory-checks.json` **`99/99`** (`zero_py=99`, `uses_py=0`, `deps=40`, `paths=401`) and `evolution/ci-mandatory-catalog.json` **`59/59`** (`zero_py=59`, `uses_py=0`, `deps=36`, `paths=209`); `GS_CI_CAT_ST 4/4 OK`, `GS_DOCTOR=PASS`, `GS_KILL_LIST=PASS (cores-bundle=0 elim_w=0)`. Closed 5-Contour milestones include Contour 1 OCC (`2def00b3`), Contour 3 `std/` collisions (`1982ab5e`), `std/kit_selftest.gs` `KIT_PASS p=55 f=0` (`b008040d`), `std/SHA256SUMS` sync (`e48d243e`), MP-4r (`9107147b`), and Phase 2.5bp TLS 1.3 (`1,308/1,308`).

### The 4 Pillars

1. **Self-Sufficient `.gs` Systems Language (S1–S5)**: Zero-cost `record` / `view` / bitfield layouts over the Region ABI, plus typed `effect(...)` syscall intrinsics with auto-generated minimal `seccomp-BPF` policies.
2. **Semantic Symbol Graph Agent Loop**: `gs query <symbol>` → `gs patch <symbol>` → incremental link (<50 ms), auto-rebuilt `evolution/std-semantic-index.tsv`, `gs dedup --autofix` (`SEM_MAX_DUPS -> 0`), and a unified zero-libc `gs` driver without `.sh` glue.
3. **Hard Stop-Debt Rule**: C-layer freeze across the repository; eliminate `src/*.mjs` (371 → 0) and `test/*.py` (80 → 0) cluster-by-cluster atomically with native replacements.
4. **Universal Contract & Honest Empirical LLM Arena**: Canonical `std/frame-envelope` + bindings generator, evaluated by an honest empirical LLM Arena (`benchmarks/agentic-arena` 50+ tasks vs TypeScript / Python / Rust).

### Exact Execution Order

| Step | Scope | Key Deliverables / Gates | Status |
|---|---|---|---|
| **Step 1** | Hygiene, Index & Arena Expansion | `docs/ROADMAP.md`, rebuilt `evolution/std-semantic-index.tsv` via existing `gs_std_dedup.elf --emit-index`, automated POSIX freshness check (`LC_ALL=C`) in `verify-all` / pre-commit / CI, `benchmarks/agentic-arena` expanded 30 → 52 tasks (`tasks-v2.tsv` + `validate-arena.sh`) | **Closed (2026-12-25)** |
| **Step 2** | `record` / `view` / bitfields | Zero-cost inline `record`/`view`/`bits(...)`/`int[N]` lowering (`scripts/gs-record-lower.sh` wired in `scripts/gs-build.sh`) + `selfhost-pure-gs/gates/record-views/` (`7,754 B`, `+0 B` ELF64 bit-exact parity vs manual `ints_get`/`ints_set`, `DET=true`, 7/7 runtime, 5/5 fail-closed, `efe5f46c`) | **Closed (2026-12-25)** |
| **Step 3** | `effect(...)` + auto `seccomp-BPF` | Static call-graph `effect(...)` checker & Linux x86_64 `seccomp-BPF` synthesizer (`scripts/gs-effect-bpf.sh` wired in `scripts/gs-build.sh`) + `selfhost-pure-gs/gates/effect-seccomp/` (`3,274 B` ELF, `80 B` / 10-insn BPF, `DET=true`, 3/3 runtime, 5/5 fail-closed, `a36a2911`) | **Closed (2026-12-25)** |
| **Step 4** | `gs query/patch` + `dedup --autofix` | Unified `scripts/gs` CLI (`query`, `patch`, `dedup`, `record-lower`, `effect-check`, `effect-bpf`), transactional `gs-patch.sh` with byte-exact `.gs-cache/` rollback on `--dedup-strict`/`--effect-check`/`--rebuild`, `evolution/std-semantic-index.tsv` freshness gate (`1,398` rows), `selfhost-pure-gs/gates/agent-loop-e2e/` (`3,018 B` ELF, `80 B` BPF, `DET=true`, 4/4 runtime, 3/3 fail-closed rollbacks), 12-step `scripts/gs-verify-all.sh` | **Closed (2026-12-25)** |
| **Step 5** | `std/frame-envelope` + LLM Arena | Pure-GS `std/frame-envelope` bindings E2E (`19/19 PASS`, `bf3ca632`) + pure-GS zero-libc `gse4_bindgen_emit.elf` (`a0c51406`) + expanded Agentic Arena (`68/68 PASS`, `155,868 B` ELF64, `37ab43fd`) + honest 4-way empirical 68/68 Arena (`run-multilang-empirical.sh`, `SCORECARD_MULTILANG_68.md`: Pure-GS `1150.4 us` p50 / `2235 B` / `NEEDED=0` vs C `gcc -Os -s` `920.5 us` / `14480 B` / `NEEDED=1` vs Python 3.13 `17658.4 us` (**15.3x faster**) vs Node.js v22 `51704.4 us` (**44.9x faster**), `68/68` exact parity, 0 new `.c`) + refreshed `evolution/std-semantic-index.tsv` (`1,688` rows) | **Closed (2026-12-25)** |

### Pillar 5: Zero-MD Semantic Layer (Approved 2026-12-25 ~22:22 MSK)

Canonical specification: [`docs/PILLAR5_ZERO_MD_SPEC.md`](PILLAR5_ZERO_MD_SPEC.md) (v1.1, full syntax, `+0 B` lowering, CLI contracts, `.md` migration plan, and `apps/pure-gs/myvpn/main.gs` pilot audit). Pilot gate on live `apps/pure-gs/myvpn/main.gs` (read-only) lives in `selfhost-pure-gs/gates/pillar5-zero-md/p5_law_witness_gate.elf` (`10,058 B`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `12/12 PASS` under `env -i PATH=""`, commit `8afb9f71`).

| Task | Scope | Key Deliverables / DoD | Status |
|---|---|---|---|
| **GS-P5-ENUM-EXHAUSTIVE-MATCH-S1** | `enum` + exhaustive `match` | S1 lowering to `+0 B` `int` + `ERR_NON_EXHAUSTIVE_MATCH` compile check | **Spec Ready / Planned** |
| **GS-P5-LAW-WITNESS-QUERY-PATCH** | First-class `law` + `witness` | Pilot gate `p5_law_witness_gate.elf` (`8afb9f71`, `5001`–`5301`); S1 auto-attach in `gs query` & rollback in `gs patch` | **Pilot Gate Closed / S1 Planned** |
| **GS-P5-TOPOLOGY-MAP-IMPACT** | `topology` + `gs map` + `gs impact` | Forbidden-edge verifier (`5201`–`5203`) + `myvpn_impact_graph.tsv`; CLI `gs map`/`gs impact` integration | **Pilot Gate Closed / CLI Planned** |
| **GS-P5-MACHINE-PROTOCOL-FSM** | `machine` / `protocol` FSM | Compile-time reachability and deadlock checks | **Spec Ready / Planned** |
| **GS-P5-DETERMINISTIC-REPLAY** | Deterministic `gs replay` | Trace store integrated into transactional `gs patch` (`env -i PATH=""`) | **Spec Ready / Planned** |

> Note on frozen C binaries: `tools/gs-std-dedup/gs_std_dedup.elf` parses `fn name(...) -> ret = body;` modules (currently covering all compatible modules out of  `std/*.gs` files; `use`/`const`-dialect contracts are tracked separately without modifying C). Similarly, `integration/final-zero-legacy/gs_agentic_arena.elf` embeds `ALL_IDS[30]`, so `benchmarks/agentic-arena/tasks.tsv` remains the 30-task baseline while `tasks-v2.tsv` and `validate-arena.sh` cover all 52 tasks until Step 5 replaces the runner natively.

---

# Development roadmap

The [project vision](VISION.md) defines the canonical strategic principles and acceptance milestones; this roadmap records technical priorities and evolving evidence. The [generated implementation reference](generated/index.md) is the live capability inventory.

## North star

Design GS Code for AI agents as the sole authors of programs. Optimize the full path from user intent to a correct, efficient running application. First-pass correctness, elapsed delivery time, token and tool-call cost, runtime latency and throughput, memory, storage, energy where measurable, and ease of interoperability are explicit dimensions of success. Compare equivalent tasks and acceptance criteria against the same baseline agent, model and budget. Use held-out cases and independent oracles; distinguish measured results from hypotheses.

### Agent authoring effectiveness — foundational research track

The target is to let existing general-purpose models complete correct software changes more reliably and with less total engineering effort than conventional development, without requiring GS-specific model training. Treat authoring difficulty as a language-design signal, not a deficiency of the agent. This track proceeds alongside native self-hosting and application migration; an efficient compiler alone does not establish an efficient engineering system.

- **Discover friction from real work.** Extend the existing `scripts/benchmark-native-agent-edit.mjs` experiment and Evolution Protocol evidence rather than inventing a parallel benchmark or memory subsystem. Record the original task, pinned revision, model/version and decoding settings, selected semantic context, attempted operations, diagnostics, counterexamples and outcome. Distinguish syntax/representation failures, intent errors, missing expressivity or synthesis coverage, insufficient context, verification failures and runtime/tooling failures. A failed task is useful evidence even when no implementation is accepted.
- **Minimize what the model must invent.** Infer types and preserve existing contracts where justified; derive available operations and relevant dependencies from the canonical GS program. Investigate compact result relations, equivalent source views, type-directed valid continuations, constructive synthesis, focused counterexamples and verified repair. Choose representations empirically for different models, without introducing competing semantics, a required middleware protocol or model-specific language forks. Grammar assistance can ensure syntactic validity, not semantic correctness. Preserve explicit ambiguity, assumptions and authorization boundaries instead of silently inventing intent.
- **Compare complete outcomes.** Compare direct GS source authoring, goal/result-directed GS with verification, and strong conventional agent workflows on the same held-out tasks, common observable requirements, independent oracles, comparable resource budgets and model configurations. Separate direct-language and assisted-system comparisons. Start with Python and TypeScript and expand where appropriate. Include new features, multi-component edits, state, effects, UI and real application tasks, not just arithmetic fixtures. Report first-pass and budget-limited success, regressions, all actual input/output/reasoning tokens where reported, retries, context acquisition, tool calls, inference and non-model execution/verification time, resource usage and total cost. Mark unavailable measurements; do not substitute source bytes or payload bytes for tokens. Report correctness and costs together, retaining failures; total effort per accepted task must include failed attempts, not only successful generations.
- **Make discoveries cumulative.** Use shared research identities to coordinate investigations, reproduce limitations, test candidate improvements on independent tasks and retain independently checked reusable results in the existing Evolution Protocol. Do not transfer proof across tasks without checking applicability or tune on the held-out evaluation set. Compare cold and knowledge-assisted runs separately. Prefer a reusable language/compiler/semantic improvement over a one-off prompt workaround.
- **Acceptance direction.** First establish competitive correctness and reliable task completion on a representative set of unchanged models; then demonstrate lower total cost at comparable correctness, with materially fewer tokens, retries and regressions. Quantitative targets are research hypotheses until baselines and independent measurements support them. Specialized training may be explored later but must not be required to obtain the core benefit.

The 2026-12-15 Fara 4B pilot documented in [README](../README.md#reproduce-agent-communication-savings) is negative evidence, not a general language ranking: TypeScript passed one posting-task comparison while direct GS did not change the source and GS goal mode returned invalid syntax. Later expression-only/grammar experiments also exposed semantic failures. Keep these cases as regression evidence and broaden the experiment to other models and genuinely independent tasks. The existing compact-goal communication savings measure payload bytes, not model-token savings.

### First-principles engineering

Treat conventional syntax, file organization, compilers, build systems, tests, documentation, dependency management, debugging, and agent collaboration as design hypotheses, not immutable requirements. Start with the actual information, guarantees and computation needed by an agent or application. Compare fundamentally different designs, reuse proven methods when they win, and develop new methods when the evidence favors them. Optimize the complete feedback loop and expose tradeoffs rather than optimizing an isolated metric at the expense of overall effectiveness.

### GS-owned implementation and application migration

The 2026-12-20 [GS-owned formula checker](ARCHITECTURE.md) moves complete bounded affine Boolean refutation out of hosted branch enumeration, emits standalone ELF/memory-only Wasm, and connects through the existing source-bound certificate API and CLI without changing their default. [Shared immutable sequence write laws](ARCHITECTURE.md) also close the existing restoration experiment through independently replayed Evolution evidence. Retained measurements show a fourfold benefit on the tested 256-branch corpus but slower small-request paths; this is a scoped proof-kernel milestone, not completion of self-compilation, arbitrary-precision checking or whole-application verification.

The target is a complete GS-authored toolchain and application platform, with a GS-owned compiler, execution runtime, semantic storage and development interfaces. Existing implementations are useful bootstrap and migration instruments. Prefer closing a missing end-to-end capability and replacing a transitional host dependency over repeatedly tuning an already functioning subsystem. A common semantic representation should drive compilation, proof, state transitions, diagnostics and agent context without unnecessary translation, repeated analysis or duplicated sources of truth.

The target dependency boundary and acceptance gates are defined in [the vision](VISION.md#acceptance-milestones). In particular, native self-reproduction means a documented seed rebuilds the GS compiler from GS source and that result independently rebuilds the next generation without a required host language, external compiler, solver, SDK or model service. Track remaining mandatory build, proof and runtime dependencies separately from optional compatibility and independent reference tools. For agent interaction, close the direct GS-owned editing, checking and context paths without requiring MCP or its SDK; preserve the hosted adapter as optional compatibility, not a native milestone.

Advance through runnable vertical slices: direct source compilation and native artifact linking; the GS-authored compiler build and independent rebuild; the runtime and system interfaces required by real applications; then progressively migrate complete application components and their data and effects. Use actual application behavior, including GreenChat and Office Managers, to discover missing language and runtime capabilities. Preserve working deployments during migration and demonstrate equivalence on representative application workflows. Optimization remains part of this work when it removes a material obstacle to migration or improves the whole application.

Earlier migration evidence against GreenChat revision
`6ad94ac541a777fe2c289a493e61cf112f45ee10`:

- `physicalMessageKind` has an isolated categorical-equality equivalence
  proof, 18 differential cases and five original product tests. Its
  standalone GS ELF is 5,893 bytes.
- The GS message contract also implements `assertKindMime`. Its 4,562-byte
  standalone ELF passed 230 differential MIME cases. An exhaustive scan of
  Unicode scalar lowercase mappings found no non-ASCII mapping capable of
  forming the ASCII MIME prefixes `image/`, `video/` or `audio/`.
- The direct source compiler handles nonempty JSON text literals, exact
  UTF-16 units, finite text equality and text composition. For equality
  between two unbounded dynamic regions, the source compiler explicitly
  rejects finite graph projection and the `--selfhost` selector falls back
  to the existing GS-owned record compiler. That compiler emits a
  counted, short-circuit runtime traversal. Text-only region programs keep
  their native text type; dynamic equality, concatenation and slices do not
  translate through a duplicate integer-sequence dialect.
- The GreenChat native region/source/compiler suites pass 84/84 tests.
  They cover long strings, differing lengths, null code units, surrogate
  units, concatenated views, sliced views, source identity and strict
  explicit backend selection.
- The full lifecycle experiment now calls the two standalone GS message
  contract ELFs inside the real committed send/edit/read/draft workflow.
  `verify-unread.mjs --machine --native-publication` completed 7,816
  lifecycle checks, with native publication enabled, 45,160 machine calls,
  zero domain fallbacks and 90/32 calls to the physical-kind/MIME ELFs.

Migration evidence on 2026-12-16 against GreenChat revision
`f3c827db69f33656f4bc4a417cc38756122e60b5`:

- All six message request helpers execute through four standalone GS ELF
  modules. The existing kind and MIME modules remain independently verified;
  the text-boundary (4,283 bytes) and positive-integer (3,803 bytes) modules
  reproduce the canonical record lowering.
- The text module owns ECMAScript whitespace classification, UTF-16 slice
  bounds, input-tag validation and draft length semantics. The integer module
  classifies exact binary64 input bits without host numeric validation.
- The contract experiment passed 1,913 differential cases, alongside checks
  of all 65,536 UTF-16 code units and 6,144 binary64 class samples.
- Source-first self-host verification now follows the actual emitted image;
  explicit source-backend selection still checks that backend alone.
- The GS physical span directory owns coordinate lookup as well as
  registration and retirement. Initialization precedes registration,
  mutation receipts are consistent, and committed row pages resolve through
  the canonical memory interface rather than a duplicate host index.
- The five affected storage, region and machine suites passed 120/120 tests.
  The full lifecycle experiment passed 7,816 checks, with native publication,
  45,160 machine calls and 319 native message-contract calls. It also
  completed the concurrent read/draft/media/album, expiry and ranked-search
  experiments. The earlier exact evaluator remains in use (223,043 calls
  across the lifecycle engines); these results do not establish complete
  native application execution.

Reproduce the focused contract and lifecycle experiments with
`node integration/greenchat/verify-message-contract.mjs /path/to/green_chat`
and
`node integration/greenchat/verify-unread.mjs /path/to/green_chat --machine --native-publication`.
These experiments use synthetic SQLite state and explicit host fixtures
for remaining boundaries. They do not modify or deploy the production
application. Next expand the native execution path to the surrounding
application effects, text normalization and rich entities, and remove
transitional host orchestration where the GS runtime can own it.

Investigate native semantic identities and incremental compilation, proof-carrying changes, compositional specifications, explicit state and effects, deterministic simulation, executable documentation derived from source, structured semantic editing, and minimal machine-readable context. Compare each against conventional workflows at equivalent assurance, including cold start, incremental changes, failure diagnosis and recovery. Formal verification and empirical tests complement each other where their evidence differs; the goal is to avoid redundant work, not to maximize the number of checks.

| Level | Deliverable | Acceptance evidence |
| --- | --- | --- |
| 1. Compiler-derived graph | TypeScript adapter, JSON graph, impact CLI, generated docs | Direct/transitive dependencies, source provenance, uncertainty, reproducible output and public CI |
| 2. Semantic change kernel | Stable identity, old/new graph diff, incremental invalidation, typed effect/state facts, context by source span | Rename/delete/overload and indirect-call fixtures; no silent loss of dependencies in supported cases |
| 3. Behavioral integrity | Executable contracts, property/differential tests, counterexamples, targeted verification with conservative fallback | Seeded logic defects and mutation suite; measured detection and false positives |
| 4. Full-system integrity | API/database contracts, cross-service traces, CSS/DOM and browser interaction/visual regressions, isolation | Multi-service fixture, transaction invariants, responsive UI and failure simulation |
| 5. Agent integration | Structured API/MCP, isolated change transactions, evidence receipts, parallel work | Controlled benchmark versus normal agent workflow, with reproducible result bundles |
| 6. Broader language support | Rust, Go, Java and other compiler adapters; shared semantic IR and GS Code language for agents | Equivalent semantic and impact fixtures across languages; GS Code compiler and interoperability tests |

## Visual synthesis: open compositional representation

Research direction: compile a partially specified visual program from the
application's semantic graph and the agent's creative intent, rather than
select a predefined screen design. The current presentation IR (sections,
grids, values, action forms, and vector scenes) is a useful executable
subset. Investigate a more general, typed visual graph with independent
identity for semantic objects, appearance, geometry, spatial relationships,
interaction, and reactive state bindings. Composition, transforms, text,
arbitrary geometry, layering, clipping, data-driven repetition, and
interaction regions are candidates for composable operators. Custom GS
functions can express new visual constructions. Existing layouts can be
lowered into this graph as special cases; preserve the verified operation,
state, projection, and incremental execution contracts.

Use progressive specification: an agent may supply a task goal, narrative
design direction, reference relationships, direct visual expressions, or
a combination. Unspecified visual properties remain synthesis variables.
Explore constraint solving, graph transformations and candidate search for
those variables, with explicit semantic and user-specified obligations and
a multi-objective comparison of task usability, visual preference, resource
cost and responsiveness. Aesthetic preference is contextual and empirical,
not a theorem or a fixed universal score. Model-based creative reasoning
can propose genuinely new compositions and evaluate rendered candidates;
the selected executable representation, rather than repeated inference,
drives normal interaction and frame updates. Reuse proven visual fragments
and learned search evidence by semantic identity where useful.

First compare a small open composition IR and relational layout experiment
against the existing hand-authored presentation on distinct tasks, including
a novel composition outside conventional cards and dashboards. Follow with
shared text measurement, hit testing, focus and event routing, typed
collections and data-dependent visual structure, live render/interaction
feedback, and incremental design edits. Measure actual authoring token and
tool costs, completion of user tasks, binding and operation correctness,
responsive geometry, independent visual judgments and runtime costs. Include
held-out design briefs and compare with the same agent generating a
conventional frontend. The proposed synthesis and creativity gains are
hypotheses until demonstrated by these experiments.

### Visual synthesis: architecture review and experimental evidence

The common semantic space is a typed graph of related identities, not a
single mutable global object. Distinguish semantic entity identity (which
object an operation acts on), visual occurrence identity (which depiction
or control retains focus and interaction), immutable content identity
(which computations can be reused), and the revisions of business state,
visual specification, device environment and published frame. A current
application contract hashes presentation together with operation metadata;
evaluate separating these compatibility identities while preserving
revision-bound operation validation. Layout changes, local view state and
animation samples have different lifetimes from durable domain data.

Investigate a small compositional visual calculus before settling surface
syntax. Combine typed pure visual functions, arbitrary geometry, transforms,
layers, relational placement, text, and event-to-operation bindings. A
collection projection retains occurrence keys by semantic entity rather
than list position. The existing scalar application model, fixed
presentation tree and grid policy are executable subsets, not the final
expressiveness boundary. Retain provenance from authored expressions and
creative goals to synthesized choices; local edits should preserve
unaffected authoring decisions and identities. Compare compiling a direct
visual expression and synthesizing an incomplete one into the same IR.

Separate the creative search phase from interactive execution. Candidate
generation may use models, algorithms, measurements and reusable
compositions. Once selected, a versioned visual program is executable
without requiring creative inference at every event or animation frame.
Treat preferred appearance and alternative compositions as optimization
variables; test explicit semantic obligations separately from subjective
visual preference. Compare compositional specialization and incremental
linear layout solving (including Cassowary as an established baseline)
before investing in a general solver. Distinguish cyclic simultaneous
spatial relations from cyclic dataflow; investigate explicit fixed-point
or time-stepped semantics where feedback is intended. Report
infeasible relations and preserve an explicit coherent alternative
rather than silently discarding a user's specified goal.

Evaluate frame coherence by constructing layout, hit-test geometry,
paint and accessibility projections from the same input snapshot.
Publish a coherent frame only after the relevant updates are prepared;
retain the previous coherent frame during asynchronous preparation.
Resolve user events against the originating occurrence and presented
geometry, then validate against current operation and state identities;
investigate safe handling of a removed or changed target, gesture capture,
out-of-order results, retries and idempotent effects. Distinguish draft
input, focus, hover, scroll and timeline state from committed domain
changes. Include text shaping, bidi, line breaking, font fallback,
intrinsic measurement, accessibility roles and keyboard/touch navigation
as semantic concerns. Compare reuse of validated target facilities with
self-hosted implementations; a pixel-only renderer is insufficient for
equivalent interactive behavior.

Exercise the first vertical slice with two radically different
compositions of the same application behavior, including a free-form
data-driven design outside the existing grid/card vocabulary. Use a
typed collection with stable item keys, selection, an actual mutation,
conditional details and resize. Test concurrent presentation/state
changes, insertion/reorder/removal during interaction, stale events,
layout conflict, long localized text, empty/large data sets, reduced
motion, and equivalent task execution on multiple targets. Use
independent expected-operation/state traces and full-versus-incremental
frame/interaction comparisons, not merely tests generated from the
same compiler. Measure end-to-end authoring cost, creative diversity,
task correctness and execution cost. Determine the scope of any kernel
replacement from these experiments; the design review is an architectural
hypothesis, not a claim of completed implementation or proof of
bug-free behavior.

The first executable visual-composition slice now compiles affine spatial
relations into reusable exact parametric plans, completes unspecified
degrees of freedom, checks original equality residuals, and measures
native content before vertical placement. The classic ledger and the
asymmetric Ledger Flow design share domain state and operations and
pass independent task traces in browser and native Tk. Weighted visual
synthesis now searches arbitrary authored preference bundles, preserves
required relations, derives exact horizontal applicability intervals,
shares reusable axis plans and checks intrinsic content before selecting
a retained completion. An isolated Chromium review now executes each
retained candidate against explicit environment and state cases,
independently observes semantic occurrences, text and input hit testing,
captures real screenshot identities and reports localized defects and
observed candidate recommendations. Counterexample-guided visual
revision now produces local algebraic repairs and accepts arbitrary
agent preference edits, compares the ordinary selected renderer
before and after each revision in matching cases, and returns a
recommended typed model with evidence. Portable local visual
knowledge now learns normalized relation deltas with compact
receipts and transfers them between independently authored models,
validating the current render and resuming ordinary search when
needed. Dynamic keyed presentation now retains arbitrary composed
item occurrences across insertion, removal and reorder, binds exact
integer identities to ordinary operations and shares the canonical
layout plan. Demand-based projection now virtualizes browser
scrolling and native/terminal ordinal windows. Compact exact sequence
transitions now share one codec across native journal recovery and
negotiated application state/view responses. Extend the collection
model to structured and nested data. Large native state and
projection values share immutable balanced sequence blocks and exact
subtree-aware comparisons. Paged journal snapshots permit selective
checkpoint reads, runtime adapters reuse established resident state,
and revision-bound presentation demand avoids full initial browser
membership transfer. Cold checkpoint expression evaluation and
trusted checkpoint startup use lazy persistent sequences, bounded
page caches and verified ordered membership boundaries. The opt-in
durable tree mode now commits canonical sequence blocks and root
identities with the existing typed transition evaluator and sparse
application demand. Recursive typed blocks, lossless seekable packing,
unreachable block reclamation and exact disjoint-range distinctness
proofs now extend that path. General unordered membership incrementally
reuses immutable leaf occurrences across revisions, with source-owned
GS directory and rank geometry. Continue cold index construction,
retention-aware history reclamation and selfhosted persistent
execution while retaining exact state semantics.
Continue broader creative and structural proposals, multi-round
evidence reuse, visual preference evaluation, more general
optimization and coherent event/frame identities.
See [free visual composition](ARCHITECTURE.md#free-visual-composition).

## First experiment

A small open financial-domain example, without production data. Include transitive ledger dependencies, idempotency and transaction invariants, authorization, concurrency and a UI. For each change request, independently assess intended behavior and preserved behavior. Track first-pass acceptance, regressions, escaped critical defects, time to verified result, impact recall/precision, test selection cost and token usage. The examples are isolated experiments rather than a full financial service.

## Machine semantics and optimization: foundational development track

Develop the machine-level semantics alongside the existing mathematical and application semantics, as a common foundation rather than a separate language. The agent should specify the intended result and observable effects; the compiler should retain enough information to select physical representations and execution plans. Preserve the exact meaning of the existing mathematical `int`; machine-width modular values, signed interpretations, checked conversions and exact values that are proven to fit a word have distinct semantics. A low-level program can express its required physical behavior directly.

1. **Bit and word semantics.** Model width-parameterized bit vectors, modular arithmetic, bitwise operations, shifts, extensions, truncations, signed/unsigned comparison and explicit overflow behavior. Establish an executable reference and independent equivalence checks. Connect range, congruence and known-bit facts from the shared semantic graph to representation selection and exact-integer refinement.
2. **Physical memory and effects.** Model address spaces, region identity, provenance, layout, alignment, endianness, lifetimes and ownership, aliasing, loads/stores, volatile and device-register effects, atomics, ordering and interrupt interaction. Use these facts for allocation, locality, register residency, safe reordering, coalescing and elimination of provably unnecessary memory traffic; preserve externally observable device and concurrent behavior.
3. **Proof-directed machine lowering.** Represent target instruction semantics, capabilities, ABI, resource constraints and cost estimates independently of the language's meaning. Explore algebraic elimination, equivalent instruction sequences, narrow and packed representations, common computation, instruction selection, scheduling and register allocation. Compare constructive rewrites, bounded superoptimization and equality-based search; validate candidate refinements against the original canonical semantics, including path conditions and effects. Reuse target-specific verified transformations where their assumptions still hold. Keep search and proof cost in the optimization objective.
4. **Executable hardware targets.** Establish a freestanding machine-code path independent of Node.js or a managed runtime. Start with small scalar kernels and a hosted x86-64 baseline for rapid differential experiments, then a 32-bit microcontroller target with deterministic emulation, linker layout, reset entry, memory-mapped peripherals and interrupt handling. Evaluate direct instruction emission against existing compiler backends using the same semantic graph. Extend to additional architectures, parallel/vector execution and device drivers as the shared semantics mature.
5. **End-to-end measurement.** Compare independent reference execution, emitted machine code and established optimizers at equivalent observable behavior. Measure instruction count, code size, register pressure, memory traffic, latency, throughput, peak RAM, compilation/proof effort and energy when measured on appropriate hardware. Use exhaustive small-width cases, boundary inputs, held-out kernels, differential tests and real target execution; distinguish static estimates, emulator measurements and hardware observations.

### First implementation milestone: semantic-to-machine synthesis

Research hypothesis: jointly selecting mathematical expressions, physical representations and instruction sequences using the canonical graph's facts can improve executable cost at equivalent semantics and assurance, while reducing repeated optimization effort. Ordinary bit-width analysis, algebraic optimization, superoptimization and translation validation already exist; the experiment tests their integration with GS Code's persistent semantic identities and reusable proofs, not their novelty in isolation.

- **M1 — Machine-value semantics.** Define width-parameterized bit vectors, modular operations, explicit signed/unsigned interpretations, conversion and shift semantics; implement reference evaluation and an independent SMT bit-vector model. Keep exact `int` semantics intact. Check exhaustive small widths and selected large-width boundaries against the independent model.
- **M2 — Proof-directed representation and graph extraction.** Extend the existing canonical expression graph and arithmetic plans with conservative range, congruence and known-bit facts, propagated across dependencies and admissible paths. Explore alternative mathematically equivalent subgraphs, word widths and instruction sequences, including full-width candidates. Prove the result and definedness match exact source semantics on the declared input domain; establish preconditions at the ABI boundary or retain equivalent checks. Handle unproved machine-fit obligations with an equivalent exact representation or an explicit unsupported-lowering diagnostic. Compare joint selection with fixed-width and greedy ablations.
- **M3 — First actual machine target.** Start with small acyclic integer/Boolean kernels on x86-64 (the available development host), a minimal documented calling convention and a supported integer instruction subset. Emit native assembly/object code using the existing assembler and linker initially, without a managed runtime in the generated kernels. Independently decode/check the actual emitted instruction subset against the source obligation; report assumptions and unknown cases. Run the executable code on the host and compare with the existing exact GS interpreter. Follow with a Cortex-M3 freestanding target in QEMU, then memory and device effects.
- **M4 — Reuse and evidence.** Key machine-refinement evidence by normalized source meaning, domain, machine model and relevant compiler/validator versions. Reuse only matching verified obligations and invalidate affected results after a semantic or target change. Record comparative observations through the existing evolution catalog rather than a parallel knowledge store.

Acceptance experiment: predeclare a diverse corpus (sensor scaling, fixed-point integer transforms, range-limited arithmetic, bit-field extraction, counters and checksums as the operations become available), plus held-out cases. Compare against the current GS arithmetic pipeline, GCC -O3/-Os and Clang where available, matching input domains, observable outputs, ABI and target settings. Use exhaustive finite small cases, signed/unsigned boundary and overflow cases, seeded differential tests, independent machine-code refinement checks and deliberately corrupted candidate checks. Measure executable bytes, instruction counts, runtime on actual hardware, stack use where applicable, and cold/warm compilation and verification cost; identify static estimates separately. Track all cases, failures and regressions. The milestone demonstrates executable semantic-to-machine lowering; a comparative performance advantage is established only by measurements, and a successful scalar experiment alone does not establish driver or firmware support.

The initial x86-64, ARMv7-M and RV32IM scalar refinement paths are implemented. A verified Cortex-M3 reset image now uses physical RAM and ordered volatile UART effects under a declared board protocol, independently decoded from linked bytes and exercised in QEMU. Physical word loads/stores and effect dependencies are now first-class GS declarations, with canonical memory versions, observable-event ordering, proof-directed forwarding/dead-store elimination and actual ARM/x86-64/RV32IM byte validation through one target-independent effect graph. Bounded runtime index provenance and affine address bounds are implemented for declared word arrays and overlapping views. The symbolic memory proof is independent of array capacity and validates actual computed addresses. Pure conditional integer control now uses a shared decision DAG, exact guard normalization, path-refined ranges, balanced threshold partitions and independent machine branch validation on all three targets. Certified additive polynomial counted iterations now use checked discrete antiderivatives, exact interpreted and compiled evaluation, and verified modular quotient lowering on all three machine targets. Coupled affine states now have canonical sparse transition operators, binary powering, nilpotence-directed finite binomial evaluation, and checked polynomial projections into scalar proof and machine code. Finite nonlinear polynomial observable closure now reuses that operator model and proof path; exact symbolic repeated powers establish periods and transient lengths without sampling trajectories. Pure conditional state transitions now use proved event distances, independently verified polynomial phase composition and exact autonomous orbit repetition; static clock schedules and proved single crossings reach all three machine targets. Certified control words now compose repeating branch sequences independently of evolving data, including finite block events with invariant guard drift. Polynomial count congruences and checked residual prefixes extend the symbolic and machine refinement paths. Arbitrary count residues now use canonical polynomial congruence partitions, complete input-dependent entry-region covers, CRT factoring, and independently decoded modular-permutation or bit-mask guards on all three machine targets. Dynamic phase partitions now compose multiple constant-drift observations and monotone state thresholds with capture-specialized nonuniform increments. Exact floor/residue crossing certificates and verified computed polynomial guards reach all three machine targets. Shared polynomial and odd-modulus observations now retain proved arithmetic across machine decisions, reduce implied comparisons, reuse verified leaf candidates during layout search and avoid private frames when register pressure permits. Cross-leaf polynomial residency, verified dominating publications, independently checked definite initialization and separate latency/size objectives now compose the control and arithmetic graphs. Native host machine timing now retains independently verified winners in the common local evolution journal, requires confirmation on two admitted input corpora and restores exact artifacts through the existing verifier and proof memo. Canonical polynomial/decision identities now reuse measured artifacts across algebraically equivalent source spellings, and corroborated local cost families guide reduced, independently verified machine experiments on distinct computations. Measured construction recipes now reconstruct shortlisted arithmetic and control schedules from new source operands without enumerating the ordinary machine candidate search; fresh proofs, footprint checks and measured confirmation remain in the common feedback path. Exact local arithmetic subgraph transport now composes previously verified optimized expression graphs across distinct whole-function cost families, with new ABI and range proofs, using the same timing journal. Path-local register recoloring, heterogeneous workload lifecycle selection and more general state-dependent rates remain research directions. Verified nonescaping local object lifetimes now enable reuse of a caller-owned arena with separate logical and placement identities, checked initialization and shared allocation with SIMD tensor schedules. Next extend this to pointer-valued data, runtime-sized and escaping allocation, byte/halfword overlap semantics, general control flow (loops, calls, and ordered conditional effects), interrupt handlers, memory ordering and atomics; then link general physical operations into the board reset-image path. The scalar core, physical-word graph and board wrapper are foundations, not general driver support. No new source-language fork, independent compiler graph or managed runtime is needed for the first experiment. Compare direct instruction selection with existing optimized backends before expanding the instruction set.

Relevant research baselines include [MLIR's multi-level representation](https://mlir.llvm.org/docs/Rationale/Rationale/), [Alive2 translation validation](https://github.com/AliveToolkit/alive2) and [egg equality saturation](https://github.com/egraphs-good/egg). Evaluate them as interchangeable techniques or independent references where they improve the full system, rather than adopting their abstractions as the definition of GS Code.

## AI execution on heterogeneous hardware

Extend the existing machine and mathematical tracks through the shared native tensor graph, rather than creating an independent AI language or compiler. The initial f32 CPU reference implementation supports shape inference, shared expressions, ordered reductions, RMSNorm, Softmax, causal Attention, demand, buffer reuse, and adaptive row streaming. It has differential tests and a reproducible attention benchmark.

1. Tensor schedules now execute through native CPU AVX2/AVX-512 and portable WASM SIMD kernels. Extend cache-aware layouts, measured placement and kernel synthesis while keeping numeric intent distinct from target representation; measure compile cost, latency, memory bandwidth and physical allocation. Exact row-equivalence specialization now removes repeated matrix products after bitwise verification, preserving ordered binary32 semantics and original dense/compact weight values. Exact dependency memoization now shares verified pure graph results across independent requests, including compiled WASM and the trained language-model embedding, projection, feed-forward and classifier stages, with a bounded shared resource budget. Adaptive retention now anchors expensive pure contractions to verified actual operand values, accounts reference-counted shared evidence, and ranks outputs by measured net saved time per byte and bounded reuse-frequency estimates. A mixed trained-model trace measures cold, repeat, novel and return costs under a common memory cap. Host-bound physical dispatch profiles now rank exact operation shapes, SIMD kernels and thread regimes by measured costs. Whole-request calibration rejects locally attractive configurations that regress the complete model and checks a separate prompt before emitting the selected profile. Online language-model execution now learns from ordinary requests, compares coherent generation routes, validates nominees on independent observations, and retains the baseline when validation fails. On original Qwen3 weights, the measured mode rejected a misleading AVX-512 nomination while preserving all 12,306,816 tested logits. Whole-request feedback now composes prefix/memo reuse with coherent routing and admits fixed routes using full-prefill and terminal-decode working-set receipts, with incremental fallback. Finite ordered contractions share exact adaptive memo records across physical routes; the trained Qwen3 trace recovered 5,895 cross-route hits in training and equal later-request projection elimination across all three compared policies. Budgeted generation now restores exact cached endpoints or admits only the remaining suffix, counts shared live/checkpoint KV page identities once, and considers new checkpoint retention after execution. A trained Qwen3 continuation evaluated 4 rather than 36 prefill tokens per request and matched all 303,872 compared endpoint logits. The shared resource economy now retains exact hybrid recurrent/QSA/PLE checkpoints in the common pool. Extend it to measured thread cohorts and heterogeneous-device energy and latency costs. Ordered physical residency planning now accounts for engine-readable memory domains, directed transfers, full-value replicas, live memory budgets and scratch, with independent replay of the selected placement. The executable shared CPU/WASM route uses one arena and original compact host weights; a complete Qwen3 experiment confirms exact logits and zero intermediate engine transfers while recording a latency regression. Bounded asynchronous GGUF staging now overlaps next-layer unconditional weight reads with the current Qwen4 computation, shares the existing immutable payload and resource accounting, and protects session revisions across waits. Original-weight 40-layer parity and mixed timing observations are recorded. Measured Qwen4 pipeline execution now jointly compares bounded lookahead, staging bytes and per-request thread caps with the existing nomination/validation feedback mechanism. It records an actual rejected latency nomination and full-model original-weight parity. Completed Qwen4 cost experiments now replay across independent processes through the shared native journal and local Evolution directory, binding cost evidence to the original file revision, execution environment, workload and resources. Related physical cost families now nominate routes across model identities and related workloads, with local paired validation and full exploration on rejection. A real Qwen4 workload transfer reduces 26 exploratory calls to eight against an independent cold control. A shared calibrated nonnegative launch/work/byte law now forecasts supported contraction and transfer extents; paired frontier expansion reuses completed cohorts and preserves exact measured dispatch cases. Original Qwen3 experiments retain both an observed CPU-time saving and a latency regression including separate cold controls and calibration costs. Extend the verified placement contract to actual discrete-device executors, joint batch/residency and transfer/kernel economics, economic admission of calibration and portable local coefficient estimation across physical devices, packed device-resident storage, larger row-separable regions and cross-shape reuse; measure energy and thermal cost independently.
2. FP16, BF16 and groupwise INT8/INT4 matrix weight bindings now have content identities, direct CPU execution, scale metadata and measured weight/output error budgets. Extend these to model parameter loading, activation quantization, specialized kernels and real-model quality calibration.
3. Resident paged KV attention and the multi-layer Transformer decoder now support immutable shared dense/compact parameters, RMSNorm, split-half and interleaved rotary embeddings, grouped-query attention, SwiGLU, atomic incremental decode and shared prefixes. Exact cross-request token-prefix lookup now reuses private copy-on-write checkpoints and last-token logits, with bounded payload accounting and trained Qwen3 bitwise continuation parity. Budgeted generation now shares retained KV pages with live contexts, admits exact endpoint restoration without projection work, and defers optional endpoint retention until inference completes. Exact complete hybrid checkpoints now restore recurrent, QSA and PLE state in the shared generation driver and MCP dispatcher; the original Qwen4 40-layer experiment matched 496,640 logits and eliminated repeated prefix evaluation. Compatible simultaneous Qwen4 requests now execute a shared causal forest rooted in exact state identity, with one layer-major projection schedule over unique rows and private branching states. The original 40-layer model reduced 23 logical rows to seven evaluated rows and matched 17,134,080 FP32 logits. Canonical language state nodes now unify independently computed equal histories across chunk boundaries using full visible-state bit comparisons; language cursors no longer clone per-layer handles. On the original Qwen4 model 130 cursors retained one 69,014,536-byte physical state with 40 layer handles. Exact transition receipts now eliminate previously completed batch computations across waves using proven source nodes, certified destination addresses and execution scope. The original Qwen4 five-token replay evaluated zero model rows, requested zero source-weight bytes and matched 4,221,440 compared logits across the experiment. Receipts retain only detached output/routing payload under the shared pool, with weak state endpoints. Continue with shared-work admission by physical extent, reuse of already completed partial transitions, unified live/checkpoint resource accounting, and measured checkpoint/weight placement. The token-level model supports tied embeddings, output logits, binary BPE tokenization and legacy llama2.c checkpoint import. Stories260K and Qwen3-0.6B greedy token parity were verified against local independent references. The GGUF adapter retains original F32/F16/BF16/Q8_0/Q4_K/IQ4_NL layouts and indexes the real 957-tensor Qwen4-35B-A3B checkpoint; a selected expert projection has been independently validated. Prepared schedules now bind immutable parameters once, verify lifetime placement and reuse working arenas across layers; the small Stories260K decode benchmark is within approximately 1.7–1.9 times of the independent C reference. Prepared WASM now emits executable graph programs using the verified layout and exact SIMD/host mathematical primitives. Explicit resident WASM shares a content-addressed immutable parameter region and scratch across all decoder stages and contexts, with relocatable code and zero repeated dense parameter copies in the tested model. Compatible CPU/WASM execution now shares one primary immutable payload, including CPU schedules prepared before migration. The placement preflight accounts for reuse, cold upload, additional reservation and explicit replicas, and a 16 MiB allocation experiment verified release of the original host buffer. The language-model step preflight now uses actual graph arena layouts and accounts for current parameter placement, cold migration, shared KV pages and possible staged tail copies; budgeted generation can split prefill and stop at its decode memory horizon. Standalone prepared arenas now share the common reclaimable resource pool with other disposable computations. Scoped model admission controls retained cache pressure while keeping active buffers pinned, authoritative weights and KV state intact, and generated WASM code reusable. A 40 MiB CPU arena experiment verified physical ArrayBuffer reclamation, and the trained Stories260K transition released 98.63% of retained disposable workspace bytes. The common pool now ranks observed decaying time savings per byte, with shared transient reservation semantics and LRU comparison. Mixed WASM projection demand measured 72 to 18 median rebuilds, while JS phase changes exposed misranking. Metadata-only counterfactual replay now selects between measured adaptive retention and LRU for eligible serialized atomic demand; deterministic tests verify both directions and exact fixed-policy replay. Extend feedback to mixed/scoped resource budgets and end-to-end measured cost, incompatible-region merging, full device budgets and heterogeneous hardware scheduling. Extend compiled regions across model effects and KV state, minimize device transfers and host boundaries, extend exact AVX2 column tiles and CPU parallel placement with measured scheduling and explicitly approximate quantized dot policies, compose the verified sparse expert router, compact GGUF matrix cache, grouped SwiGLU and shared expert (all 40 Qwen4 FFN layers checked) with the implemented fixed-size, revisioned DeltaNet state (all 30 real Qwen4 recurrent layers checked), all 81 verified hyperconnection mixers, hashed PLE demand and immutable causal history, and the atomic three-layer token-prefix session (original-weight scalar and split parity), the implemented ten QSA layers with block-index selection and the full transactional Qwen4 language session. The canonical GDN layout was corrected against llama.cpp b13001 and four generated tokens matched on one real prompt. Extend repeated-scan parameter residency, compact KV/device placement, Qwen tokenization and broader trained-model quality evaluation.
4. Extend placement and physical memory scheduling to ARM64, GPU and NPU on a local host. Use measured transfer, energy, thermal and memory costs when choosing a target; reuse the graph and machine-level semantics.
5. Extend the same compute model to training as the inference foundation matures.

The distributed supercomputer spanning independent networked devices is a separate project direction, not a current GS Code language milestone. Local parallel execution, heterogeneous accelerators, portable execution semantics and reusable resource accounting remain part of GS Code; the existing shared abstractions can support future integration.

## Native architecture development sequence

The native prototype already has a typed semantic representation, an expression compiler/interpreter, semantic edits and revisions, persistent storage and verification reuse, an independent linear proof kernel, and deterministic state transactions with derived effects. These are foundations rather than a complete application platform.

1. **Semantic execution and concurrency.** Derive selective state reads, writes and validation from the canonical model. Reuse unaffected invariants, discharge proven runtime obligations at compilation, derive conflict-free execution waves and independent conflict components through the shared ordered-resource scheduler, and then compare sequential, fused and parallel execution with equivalent transaction semantics and diagnostics. The physical batch path now specializes admitted addresses, validates actual decoded accesses, independently checks both schedules and executes native x86-64 RAM batches with a cost-aware serial/parallel choice. Exact affine data-dependent folds now synthesize independently composable ordered transfers, with symbolic coefficient and associativity checks, balanced local evaluation and an actual worker execution path. The vector-valued path now shares the counted-recurrence coordinate normalizer and exact sparse matrix runtime, verifies augmented affine transfers, supports variable coefficients in workers and powers input-independent transitions. Extend this to scans, streaming partitions and more general provable transformations; extend effect independence beyond disjoint fields when commutativity can be established.
2. **General-purpose data and computation.** Extend the type model to records, collections, strings, variants and structured errors; support composition, iteration and termination evidence. Evaluate compact bytecode, ahead-of-time targets and native execution against the current interpreter.
3. **Full application semantics.** Unify state, external effects, typed APIs, schema evolution and reactive interfaces. Generate transport and persistence bindings from the same semantic contracts; test failure and recovery across real boundaries. The initial single-model HTTP, durable state and generated browser interface share a compiled contract. Typed reactive projections now propagate exact changed values through a dependency graph and revision-bound browser deltas. The portable presentation graph now adds checked custom layouts, typed value and action bindings, conditional visibility, an indexed client replica, responsive browser execution, an interactive terminal target, and a native Tk desktop reference target with a versioned local renderer protocol, sparse slot dispatch, nonmutating previews and on-demand receipts. Verified GS geometry primitives now compile to JavaScript and Python, drive responsive spans and stable placement deltas across browser and native Tk, and skip unchanged track-band reflow. Reactive vector scenes now provide verified bounded geometry, typed coordinate and visibility bindings, and sparse stable SVG/Tk Canvas commands. Semantic motion now provides verified exact interpolation, time-indexed retargetable coordinate transitions, sparse frame scheduling, and reduced-motion support in both graphical targets. Affine paths now add exact typed matrices, viewport clipping, retained rational contours and sparse projection under local-coordinate animation. The software raster target now adds verified color and coverage primitives, a retained tiled RGBA framebuffer, headless PNG export and a browser pixel-blit mode. Semantic materials now unify typed gradient axes, opacity, shared palettes and CPU pixel composition across headless PNG, browser and native Tk display tiles. Adaptive raster resolution now separates physical framebuffer dimensions from retained logical geometry, with exact budget planning, density-aware browser rendering and native window size negotiation. Adaptive cubic and rational ellipse contours now retain exact subdivision semantics and select physical geometry detail by a device-pixel error bound, with reactive controls, affine matrices, materials and motion. Compound paths now retain closed line/cubic topology, even-odd and nonzero winding fills, independently reusable segments and contour-local tile invalidation for holes and disconnected geometry. Extend the same graph to richer visual composition, accessibility semantics, collection rendering, event and animation graphs, native desktop (including Windows), mobile, embedded and heterogeneous display/input targets, cross-client subscriptions, authorization, external effects and schema evolution. Compare visual quality, interaction correctness, resource use and development cost against strong established full-stack and device-specific baselines.
4. **Agent-native development.** Make semantic transactions, impact witnesses, intent-to-contract translation, context selection and parallel collaboration operate on a shared program graph. Native directory stores now retain preview deltas automatically, discover outstanding proposals and integrate them by identity with atomic acceptance receipts. Native multi-agent composition now publishes compatible changes in one atomic revision, checks original task domains, and attempts semantic conflict repair across distinct immutable historical goal domains and proved elimination of duplicate effects. Mixed-origin synthesis shares the existing typed repair space and symbolic sample solver; exact overlapping contradictions produce independently replayed historical witnesses, and disjoint goal domains can generate piecewise implementations. Explicit ongoing goals now have an atomic activation/retirement lifecycle in the same program journal, with transitive execution-identity reuse and verification during publication. Derived execution-identity groups now select affected active tasks without scanning all task descriptors, with compatible upgrades of historical fingerprints. Automatic repair, fixed-site synthesis and goal-bearing composition close their search objectives over newly unresolved lifecycle tasks, preserving original historical domains, sharing counterexamples and checking the final candidate atomically. Lossless automatic packing now compacts sealed program and agent-memory ranges without losing logical history or changing atomic publication. Canonical typed goal and operation fragments now share first-occurrence references across durable records, and the agent-memory catalog can recover a verified physical prefix through an economical derived index. The program object-location catalog uses verified sealed-prefix checkpoints and validates recovered references before publication. Distinct typed task goals and edit operations now share exact canonical expression subgraphs with one another and with committed program objects, with economical encoding selection and logical hash verification. Large program records now provide direct ordinal-page reads for shared historical expressions within the same verified journal. Reversible proposal retirement and restoration now share atomic publication receipts with goal changes and program edits. Incremental outstanding-work selection and exact task repair coalescence reuse existing journal and work-coordination mechanisms. Durable tasks retain their historical meaning across revisions, including reuse of compatible historical deltas. Materialized durable previews use the shared resource pool and reconstruct from their exact persistent identities after eviction. Explicit forgetting of unaccepted proposals now shares the program CAS and reclaims their uniquely retained fragments by rebuilding the retained agent-memory generation with the existing interner and retention journal. Migration, stale authors and interrupted reclamation preserve live records. Explicit task-definition retention now follows active-goal, acceptance and live-handoff dependencies, including concurrent late handoffs and migration. Large shared indexes use bounded exact-key caching and adaptive batched reads. Retention now streams the original paged journal representation, with bounded record-body buffering and verified descriptor reuse. Shared exact membership rejects absent 24-bit prefixes without reading the file. Extend this to lower residual metadata/index residency, faster successful random access, broader synthesis spaces, finer-grained program context queries, transferable proof reuse and coordination across projects. Compare completed tasks with conventional agents on held-out applications using the same model, acceptance criteria and resource budget.
5. **Interoperability and deployment.** Extend compiler-backed language adapters and replaceable execution, storage and transport backends. Measure startup, throughput, resource use, operational reliability and migration cost while completing the GS-owned toolchain and retiring transitional host implementations.

Development proceeds across these related tracks rather than waiting for each to be complete. Use reproducible end-to-end evidence to reprioritize work.

### Constructive agent authoring

Exact result contracts can now define executable functions without a duplicated body. The native preview path accepts compact revision-pinned GS deltas and preserves the same semantic handoffs and independent verification as typed edits. Selective source context uses the shared renderer with size-based DAG fallback, and the existing brief evidence projection avoids repeatedly transmitting successful proof details. Prioritize measuring complete agent changes on representative applications, including actual model tokens, correctness and accepted semantic outcomes, before adding complexity to optimization or authoring machinery.

### Constructive relation synthesis

The existing goal and repair path can now isolate a unit-coefficient integer result, combine guarded bounds into interval projections and construct joint edits before source-site search. The same constructive kernel now supports implicit declarations from interval constraints, Boolean combinations of isolated integer relations, and Boolean result predicates, using deterministic witnesses and the existing independent verifier. Controlled comparisons establish broader solved-task coverage and preservation of already feasible results, not a universal synthesizer. Extend this direction by measuring end-to-end completed application tasks and letting evidence determine the most useful next mathematical fragment.

## Next-phase execution plan: Closing the Agent-Native & Pure-GS Gap (2026-12-25)

Baseline audit (`main @ 00d4e4c2`, `S1–S5 = 240,006 B`, `FN_MAX = 1024`, 6 production pure-GS apps at `0.5–2 ms/op` and `<1 MB` RSS, `Unified Visual Semantics Core v5` at `490/490` Chromium CDP parity) established two structural bottlenecks that limit AI-agent productivity today:
1. **Two-world split:** agent-ergonomic tooling (`Agent Authoring Kernel v2`, WP contract repair, TypeScript migration, semantic graph, MCP modes) lives in hosted Node.js (`src/*.mjs`), while the production pure-GS compiler (`S1–S5`) is a bare scalar batch compiler.
2. **Low-level authoring friction & monolithic files:** lacking bitwise/div/mod operators, structs, and a structured ABI forces agents into manual bit-subtraction cascades (e.g. `apps/pure-gs/myvpn/main.gs`) and 210–258 KB monolithic `main.gs` edits, burning context tokens and creating multi-agent merge contention.

Execute the following phases in priority order; every phase is gated by reproducible verification and measurable agent-cost metrics:

### Phase P0 — Control-plane hygiene & red-gate closure (immediate)
- **Fix active `gs-doctor.sh` failures:** bring `GS_ZLG_SHA256SUMS_VERIFY`, `GS_SUBSYSTEMS_SHA256` (`2/24` failing), and `GS_MANIFEST_ABI_SYNC` (missing `manifest.json` / `gs_detect_scalars.elf`) back to `PASS`.
- **Workspace hygiene:** audit and clear stale untracked residue without disturbing active parallel-agent outputs, and keep a clean boundary between canonical pure-GS code (`selfhost-pure-gs/`, `apps/pure-gs/`) and transitional hosted/C artifacts.
- **Gate:** `sh scripts/gs-doctor.sh` exits `0` with `0` `FAIL` lines, `GS_SELF_TEST` passes `49/49`, `MCPBACKUP_COUNT=0`.

### Phase P1 — Native expressiveness & Zero-Copy Frame ABI in `S1–S5`
- **Eliminate "ternary assembly":** add native x86-64 lowering in `S1–S5` for bitwise operators (`&`, `|`, `^`, `<<`, `>>`), exact integer division/modulo (`/`, `%`), zero-arg functions, and full 64-bit integer literals without manual subtraction cascades.
- **Typed `struct` / bitfield projections & Frame/Slice ABI:** replace the `--scalars 15` `stdin` ceiling with a length-prefixed/schema-bound Zero-Copy Frame ABI so functions accept and return typed records and byte/int slices directly.
- **Target & gate:** 3–10× reduction in `.gs` source size and token count on production policy/routing kernels (starting with `apps/pure-gs/myvpn/main.gs`), `5/5` self-hosting fixpoint preserved, bit-exact parity across all 6 apps.

### Phase P2 — Native Zero-Libc Authoring Kernel & WP-Repair
- **Unify "brains" and "muscles":** port deterministic zero-retraining authoring normalization (`Agent Authoring Kernel v2`: cross-language idiom lowering, local + cross-function parameter type inference, pure block lowering) and topological weakest-precondition (WP) `requires` repair from Node.js (`src/native-diagnostics.mjs`, `src/native-pure-repair.mjs`) into a standalone zero-libc binary (`gs-native --check --autofix --repair --json`).
- **Compact agent feedback:** emit machine-readable canonical diffs, inferred signatures, and 1-line minimal counterexamples instead of raw parser traces.
- **Target & gate:** `>= 22/22` parity on `benchmark-agent-authoring-autofix`, `< 10 ms` median latency, `0` Node.js/libc runtime dependencies.

### Phase P3 — Symbol-Level Semantic Store & Incremental Modular Compilation
- **Zero-context symbol editing:** move agents off editing 200–258 KB monolithic `main.gs` files onto a content-addressed semantic graph CLI:
  - `gs-query <symbol>` returns only the target function plus direct dependency signatures/contracts (`requires`/`ensures`), targeting **80–95% input-token reduction**.
  - `gs-patch <symbol>` validates, repairs, and commits symbol-level deltas atomically, eliminating multi-agent file conflicts.
- **Incremental modular compilation:** address the `S2_resolver` (~59.5%) + `S4_emitter` (~26.2%) full-unit compile bottleneck by caching content-addressed IR/ELF object chunks by canonical AST hash and linking incrementally.
- **Target & gate:** `< 50 ms` single-symbol incremental rebuild on 250 KB apps with bit-exact parity against cold full builds.

### Phase P4 — Native Capability-Based I/O & Service Runtime
- **Promote pure-GS from pure calculators to full services:** add a minimal, statically checked capability-based effect runtime over Linux syscalls (`epoll`/`io_uring`, TCP/Unix sockets, `mmap` KV pages, native HTTP/1.1 + streaming JSON built on existing `src/selfhost/` protocol modules).
- **Capability safety:** prove at compile time which network/filesystem/clock syscalls a binary can invoke, enabling agents to ship entire microservices as single `50–150 KB` static zero-libc ELF64 binaries without Python/Node/shell wrappers.
- **Target & gate:** at least one production daemon migrated end-to-end (transport + logic + persistence) with zero external runtime dependencies and verified soak/fuzz parity.

### Phase P5 — Agentic Arena Benchmark & Self-Evolving Stdlib
- **End-to-end empirical benchmark:** build an automated 30–50 task held-out benchmark drawn from real workloads (`myvpn`, `greenchat`, `tender`, `office-managers-os`, `slteshka`, `ledger`) comparing identical LLM budgets on **GS Code vs TypeScript/Python/Rust** across **total tokens (including retries), first-pass success rate, wall-clock time to green build, escaped regressions, and runtime latency/RSS**.
- **Self-evolving stdlib:** connect `Evolution Protocol` semantic equivalence checks directly to the native authoring loop so newly written functions automatically reuse already-proved stdlib implementations by canonical computation hash instead of duplicating code.
- **Target & gate:** statistically verified net win in total tokens and escaped regressions on unchanged frontier models against TypeScript/Python baselines.

### Verified Execution Status Snapshot (2026-12-25)

### Live Milestone Sync #4 — Contour 5 Topology & Live Counters (`origin/main` `d8048b4a`, 2026-12-26)

| Metric | Live Value (`d8048b4a`) | Target / Note |
| :--- | :--- | :--- |
| Tracked files (`git ls-files`) | **5,625** | Contour 5 target: `< 1,200` |
| `ELF` / `WASM` | **7 / 0** | 7 minimal bootstrap ELFs |
| `PY` / `MJS` / `C` / `SH` / `MD` | **0 / 0 / 7 / 26 / 56** | Zero Python, zero MJS |
| `GS` source files (`> 60 KB`) | **4,029** (`125` monoliths `> 60 KB`) | Split largest monoliths first |
| `bootstrap/stages/native-*` (`S1–S5`) | **539,467 B** | 5-stage selfhost |
| Total 7 bootstrap ELFs | **741,144 B** / `1,048,576 B` | Headroom: **307,432 B** |

**Top-10 largest `.gs` monoliths (`> 60 KB`):**
1. `integration/pkg-cli-gs/gs_pkg_cli.gs` — `334,972 B`
2. `tools/gs-symbol-store/gs_symstore_dag.gs` — `264,538 B`
3. `selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25al_gate.gs` — `255,936 B`
4. `tools/gs-symbol-store/gs_symstore_cas.gs` — `221,099 B`
5. `integration/slteshka/slteshka_security_engine_v102.gs` — `216,915 B`
6. `selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25ak_gate.gs` *(pruned)* — `202,077 B`
7. `selfhost-pure-gs/gates/abi-v2-live-e2e/w46_rodata_dedup_scale.gs` — `201,268 B`
8. `selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25aj_gate.gs` *(pruned)* — `196,991 B`
9. `selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25ai_gate.gs` *(pruned)* — `191,821 B`
10. `integration/test-mjs-core-gate/gs_test_mjs_behaviors.gs` — `186,707 B`

**Top-5 largest directories (depth 2, by tracked file count):**
1. `benchmarks/agentic-arena` — **1,054** files (`588,312 B`)
2. `selfhost-pure-gs/src-clusters` — **793** files (`3,178,893 B`)
3. `selfhost-pure-gs/integrations` — **570** files (`8,055,349 B`)
4. `selfhost-pure-gs/gates` — **384** files (`2,101,675 B`)
5. `test/zero-libc-core-suites` — **303** files (`4,266,973 B`)

*Reference track notes (not independently re-run in this `--depth 1` shallow clone): `Phase 0.5e–0.5y = -2,070,864 B`, `SMTP 26/26`, `IMAP 25/25`, `TLS g68/g69`, `MP-4s 51376fd1`, `0be426be`.*

### Live Milestone Sync — `test/*.test.mjs = 0`, S1–S5 Unification & Pure-GS Subsystems (`origin/main` `ce633000`, 2026-12-25)

Live repository counts verified against `origin/main` `ca1efb32fde3866a3b36212e68cd1fffe8281d81` (zero `.sh`/`.py`/`.mjs`/`.c`/`.gs` added or modified in this sync):

| Metric | Live Count | Notes |
| --- | ---: | --- |
| `test/*.test.mjs` / `test/*.mjs` / `test/*.py` | **0 / 0 / 0** | Fully retired to zero host test files |
| `src/*.mjs` (root / total under `src/`) | **31 / 35** | Thin host adapters only |
| `src/selfhost/*.gs` | **97** | Pure-GS self-hosting compiler sources |
| `std/*.gs` / `std/` files | **233 / 242** | `std/manifest.tsv` `234` data rows (`235` lines incl. header); `std/SHA256SUMS` `OK(233/233)`; `gs_std_manifest_gate.elf` `RC=0`; `evolution/std-semantic-index.tsv` `1479` lines |
| `benchmarks/agentic-arena/tasks-v2.tsv` | **1000 tasks** | Header-excluded count |
| `*.c` / `*.py` / `*.sh` (repo-wide) | **189 / 16 / 678** | Live counts on `ca1efb32` |
| `.github/workflows/ci.yml` (`verify` / `docs` jobs) | **882 / 5 steps** | `verify`: `881` named + `actions/checkout`; `docs`: `4` named + `actions/checkout` |
| `selfhost-pure-gs/integrations/` | **58 dirs / 271 files** | Pure-GS zero-libc integration subsystems |
| `selfhost-pure-gs/gates/` | **49 dirs / 379 files** | `151` `.gs`, `103` `.elf` |
| `selfhost-pure-gs/gen/*.elf` (`S1–S5`) | **5 ELFs / 563,931 B** | `SELFHOST_FIXED_POINT=5/5_PASS` (`zero_libc=5/5`) on `ca1efb32` |

#### `selfhost-pure-gs/gen/*.elf` Exact Live Hashes (`563,931 B` total)

| Binary | Bytes | SHA-256 |
| --- | ---: | --- |
| `selfhost-pure-gs/gen/native-record-elf-linker-linux.elf` | 280,671 | `5b1165383b1832de09f8f4e85605341d726eacb2d096896937dca4c8e68aa83e` |
| `selfhost-pure-gs/gen/native-source-inventory-builder-linux.elf` | 92,735 | `b52d65d6b885ffbdcc9c2655a1799222779d7622475206d159c45fe71864083a` |
| `selfhost-pure-gs/gen/native-record-projector-linux.elf` | 81,839 | `3d236efd2f266706318a8168ee88e228ba92c04ee3aba68002edfc06ec2b37fa` |
| `selfhost-pure-gs/gen/native-record-emitter-linux.elf` | 73,423 | `e5a569eaf094469bfe841f9fcd4f470d1f5c523c8decd9347e81e21b2f47e1ad` |
| `selfhost-pure-gs/gen/native-source-inventory-resolver-linux.elf` | 33,519 | `6c15883c813706797fcd17344bdcb9b821661ba01cb7a5ccbe93571738760380` |

#### Verified Pure-GS Subsystems, Integrations & Gates (`SHA256SUMS OK`)

| Subsystem / Gate | ELF64 Binary | Bytes | SHA-256 (prefix16) | `SHA256SUMS` |
| --- | --- | ---: | --- | --- |
| `final-3-tests` | `selfhost-pure-gs/gates/final-3-tests/final_3_tests_gate.elf` | 12,906 | `abde0bd4ee5bd1f5` | `OK(3)` |
| `p5-law-witness` | `selfhost-pure-gs/gates/pillar5-zero-md/p5_law_witness_gate.elf` | 10,058 | `1c5bbbec60f08f94` | `OK(13)` + `ABI_MATRIX.tsv` |
| `ai-cloud-orders-runtime` | `selfhost-pure-gs/integrations/ai-cloud-orders-runtime/ai_cloud_orders_runtime_gate.elf` | 42,778 | `33e5a3c03b7407ed` | `OK(3)` |
| `ai-cloud-orders-shadow` | `selfhost-pure-gs/integrations/ai-cloud-orders-shadow/ai_cloud_orders_shadow_contract_gate.elf` | 20,650 | `31ff6adb86ffbb78` | `OK(3)` |
| `ai-cloud-pg-boss-v46` | `selfhost-pure-gs/integrations/ai-cloud-pg-boss-v46/pg_boss_v46_cloud_jobs_gate.elf` | 48,458 | `b033c090a5ffe26b` | `OK(2)` |
| `ai-cloud-pg-dispatcher` | `selfhost-pure-gs/integrations/ai-cloud-pg-dispatcher/pg_boss_pg_wire_dispatcher.elf` | 125,018 | `d4ca5f4067f5309e` | `OK(3)` |
| `ai-cloud-pg-dispatcher-net` | `selfhost-pure-gs/integrations/ai-cloud-pg-dispatcher-net/pg_dispatcher_net_adapter_gate.elf` | 93,050 | `7a0aec1c821195df` | `OK(3)` |
| `ai-cloud-shadow-handshake-v46` | `selfhost-pure-gs/integrations/ai-cloud-shadow-handshake-v46/shadow_handshake_v46_gate.elf` | 102,250 | `2dff9c125dbf4744` | `OK(3)` |
| `http-json-rest-pure-gs` | `selfhost-pure-gs/integrations/http-json-rest-pure-gs/http_json_rest_gate.elf` | 96,378 | `fe429f2ef86cfc5d` | `OK(3)` |
| `myvpn-google-egress-pure-gs` | `selfhost-pure-gs/integrations/myvpn-google-egress-pure-gs/myvpn_google_egress_pure_gate.elf` | 380,762 | `0412e54d68381174` | `OK(2)` |
| `pg-boss-pure-gs` | `selfhost-pure-gs/integrations/pg-boss-pure-gs/pg_boss_pure_gs_gate.elf` | 27,146 | `7c53ecfa735e5a34` | `OK(2)` |
| `pg-wire-pure-gs` | `selfhost-pure-gs/integrations/pg-wire-pure-gs/pg_wire_pure_gs_gate.elf` | 104,538 | `e0667f6e327aabf7` | `OK(4)` |
| `timer-loop-pure-gs` | `selfhost-pure-gs/integrations/timer-loop-pure-gs/timer_loop_pure_gs_gate.elf` | 23,194 | `0a94971e02fc67d5` | `OK(2)` |
| `tls13-pure-gs` | `selfhost-pure-gs/integrations/tls13-pure-gs/tls13_pure_gs_gate.elf` | 219,498 | `0d94fbbf30595587` | `OK(5)` |
| `totp-pure-gs` | `selfhost-pure-gs/integrations/totp-pure-gs/totp_pure_gs_gate.elf` | 55,402 | `07823bbb03b13a63` | `OK(2)` |
| `ws-revssh-pure-gs` | `selfhost-pure-gs/integrations/ws-revssh-pure-gs/ws_revssh_codec_gate.elf` | 405,834 | `db22a8828736b439` | `OK(2)` |
| `ws-bridge-sm` | `selfhost-pure-gs/integrations/ws-revssh-pure-gs/bridge-sm/ws_bridge_sm_gate.elf` | 22,970 | `17cf91384fa4dc5d` | `OK(2)` |
| `ws-bridge-unified` | `selfhost-pure-gs/integrations/ws-revssh-pure-gs/unified-runtime/ws_bridge_unified_gate.elf` | 710,554 | `5a60b897676f981b` | `OK(3)` |
| `migration-elf-scanner` | `selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner.elf` | 16,832 | `3cbc6ea90275f73f` | `OK(7)` |
| `raster-png-decode` | `selfhost-pure-gs/src-clusters/raster-png-decode/gs_raster_png_decode.elf` | 26,712 | `9a18ca746505338d` | `OK(7)` |
| `doc-generator` | `selfhost-pure-gs/src-clusters/doc-generator/gs_doc_generator.elf` | 22,520 | `62a8c6d1101b2a30` | `OK(7)` |

Key anchor commits: `7769f165` (`test/*.test.mjs = 0`), `234cfbeb` (`arena212=212/212`, `arena148=148/148`), `280a5a2d` (`std/pbkdf2` `12.9x` faster via precomputed HMAC ipad/opad midstates), `f393d937` (`P0_TERNARY_CHAIN` `8/9` eliminated), `60ed1fb3` (legacy syntax sweep across 21 `std/*.gs`), `b26e809` (restored 6 `std/*.gs` modules truncated by `d66c0f3`), `f9451045` (`ai-cloud-orders-runtime`), `f5e1df69` (`ai-cloud-pg-boss-v46`), `29596c11` (`ai-cloud-pg-dispatcher-net`), `e3dee310` (`ai-cloud-shadow-handshake-v46`), `df6b5650` (`p5_law_witness_gate` + `ABI_MATRIX.tsv`), `5ac6e6f` (`W23` `buf_set_byte` retention + `sys_dup2`/`poll`/`chdir`/`lstat` + seccomp BPF, `s1_s5_bytes=527,371 B`).

| Phase | Current Status (`origin/main`) | Verified Evidence | Remaining Open Targets |
| --- | --- | --- | --- |
| **P0 — Control-plane hygiene** | **Closed** (1 transient S4 `rodata` gate tracked) | `GS_MANIFEST_ABI_SYNC=PASS` (`s1_s5=246005B`, `drift=0`), `GS_UNIFIED_CLI=PASS`, `GS_STDLIB_IMPORTS_GATE=PASS` (`49/49`), `GS_ZERO_NODE_ALL=PASS` (`24/24`, `25.1s`, `zero_node=1`), `gs_unified_master_gate` (`43/43` suites, `19/19` manifests), `active_scripts_mjs=0`, `MCPBACKUP_COUNT=0` | Close `GS_SKIP_ABI_WAVE3_TEXT_RET` (`rodata` literal) in S4 perf track |
| **P1 — Expressiveness & Frame ABI** | **Done** (`Frame ABI v1` + `4-region envelope` + `std/*`) | 28/28 E2E opcodes (`&`, `|`, `^`, `<<`, `>>`, `/`, `%`, 64-bit literals, 0-arg fns); `std/frame-abi.gs` (`42/42`), 6/6 dual-mode app adapters (`84/84`), `std/frame-envelope.gs` (`29/29`), 6/6 `apps/pure-gs/*` `import std/*` adoption | Native `struct` / bitfield syntax sugar & zero-copy slice lowering directly in `S1–S5` |
| **P2 — Zero-libc Authoring Kernel** | **Done** (`v2-full-closure`) | `sh scripts/test-native-authoring.sh` (`PASS`, `selftest=12/12`, `wp_repair=1`, `compile_roundtrip=1`, `zero_libc=1`, `node=0`, `python=0`) | Expand cross-function WP counterexample diagnostics & autofix corpus |
| **P3 — Symbol Store & Incremental Compile** | **Done (foundation)** | `gs-symbol-store` (`query`/`deps`/`graph`/`invalidate`/`mutation`, `21,024 B`, `zero_libc=1`); `gs-incremental-cache` (`mod_reused=11/11`, `s1..s4=HIT`, `145 ms`) | Scale content-addressed multi-chunk incremental linking across 250 KB apps (`< 50 ms` warm symbol edit) |
| **P4 — Capability I/O & Service Runtime** | **Done (stateful E2E + BPF sandbox)** | `cap-io-runtime` (`23` cases), `cap-io-e2e`, `cap-bpf-standalone` (`neg_eperm=5/5`), `cap-bpf-apps` (`6/6`), `gate-frame-envelope-bpf` (`10/10`), **P4 stateful zero-libc capability service E2E gate** (`selfhost-pure-gs/gates/stateful-cap-service/`, `gs_stateful_service.elf` 20,218 B, 5-region persistent KV + 16-slot ring-queue across process restarts under seccomp-BPF, `18/18` raw vs BPF parity, 6 fail-closed negative checks), Phase 6–8 zero-libc runtime | End-to-end cutover of a multi-client networked daemon onto native capability runtime + `epoll` transport |
| **P5 — Agentic Arena & Self-Evolving Stdlib** | **Done (30/30 Arena + native `gs_std_dedup.elf`)** | `benchmarks/agentic-arena` at **30/30** real `std/*` tasks (`25.2×` vs Python, `score=33150`, `zero_libc=1`); native zero-libc **`tools/gs-std-dedup/gs_std_dedup.elf`** (19,048 B, `6.5×` faster than POSIX shell, `--json`, `--strict`, multi-file, `--emit-index` rebuilding all **118 `std/*.gs` / 848 functions** into `evolution/std-semantic-index.tsv` in `20 ms`) | Expand held-out arena to 50 tasks and run multi-LLM empirical token/retry benchmark vs TypeScript/Python/Rust |

### Canonical 4-Pillar Revolution Strategy (2026-12-25)

To eliminate the transitional split (hosted `.mjs`/`.py` + freestanding `.c` wrappers alongside pure `.gs`) and make GS Code universally optimal for AI agents:
1. **Self-sufficient `.gs` systems language (`S1–S5`):** add zero-cost `record`/`view`/`bitfield` projections over Region ABI (`+0 B` ELF overhead, eliminating manual `ints_get/ints_set` offset arithmetic) and statically checked `effect(...)` syscall intrinsics with automatic `seccomp-BPF` synthesis from the call graph, removing the need for freestanding C wrappers.
2. **Symbol-graph agent loop by default:** shift agents from monolithic file edits to `gs query <symbol>` → `gs patch <symbol>` → `gs dedup --autofix` → `< 50 ms` incremental chunk linking, with automatic `std-semantic-index.tsv` refresh on `std/` edits and `SEM_MAX_DUPS -> 0`.
3. **Stop-debt & pure-GS-on-disk retirement:** freeze new freestanding C wrappers except minimal compiler/runtime primitives, and retire `src/*.mjs` / `test/*.{mjs,py}` by whole verified clusters in the same commit that proves native zero-libc parity.
4. **Universal ABI & empirical LLM Arena:** generate thin external-language bindings from `std/frame-envelope` schemas, and expand `benchmarks/agentic-arena` to 50+ real-world tasks evaluated across unchanged frontier LLMs vs TypeScript/Python/Rust on total tokens (including retries), first-pass success, and runtime latency/RSS.

## Work ordering

Use the [vision milestones](VISION.md#acceptance-milestones) as acceptance gates across these parallel tracks. Near-term priority is executing **P0 → P1 → P2 → P3** to unify native self-hosting with zero-friction agent authoring, followed by **P4** (native capability I/O) and **P5** (empirical Agentic Arena & self-evolving stdlib); do not expand into a new operating environment before measured host limitations justify it.

1. **Control-plane green gates & `S1–S5` expressiveness (P0–P1).** Close the 3 failing `gs-doctor` checks, then add bitwise/div/mod, structs, and Zero-Copy Frame ABI to `S1–S5` so agents stop writing manual bit-subtraction cascades.
2. **Native agent ergonomics & incremental symbol compilation (P2–P3).** Port `Authoring Kernel v2` + WP-repair into zero-libc `gs-native`, replace monolithic file edits with `gs-query`/`gs-patch` symbol transactions, and add content-addressed incremental linking to eliminate the `S2+S4` compile bottleneck.
3. **Full-service capability runtime & empirical agent benchmarks (P4–P5).** Extend pure-GS with statically checked I/O capabilities so agents can ship complete services without host wrappers, and validate every language/compiler change against the real-world Agentic Arena token/correctness benchmark.

Develop these tracks together where they share infrastructure. Prioritize correctness and real agent outcomes over frequent version publication.
