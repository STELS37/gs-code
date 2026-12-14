# Development roadmap

The [generated implementation reference](generated/index.md) is the live capability inventory; this document states long-term goals.

## North star

Maximize the effectiveness of software engineering for AI agents and humans, from intent to a correct, efficient running application. First-pass correctness, elapsed delivery time, token and tool-call cost, runtime latency and throughput, memory, storage, energy where measurable, and ease of interoperability are explicit dimensions of success. Compare equivalent tasks and acceptance criteria against the same baseline agent, model and budget. Use held-out cases and independent oracles; distinguish measured results from hypotheses.

### First-principles engineering

Treat conventional syntax, file organization, compilers, build systems, tests, documentation, dependency management, debugging, and agent collaboration as design hypotheses, not immutable requirements. Start with the actual information, guarantees and computation needed by an agent or application. Compare fundamentally different designs, reuse proven methods when they win, and develop new methods when the evidence favors them. Optimize the complete feedback loop and expose tradeoffs rather than optimizing an isolated metric at the expense of overall effectiveness.

### Architecture over implementation ownership

The objective is a more effective whole-system architecture, not rewriting every existing tool. Own the canonical semantic model and the dependency, verification, execution and change protocols that determine system-wide behavior. Treat algorithms, solvers, storage engines, compiler targets and transports as interchangeable implementations where practical. Reuse independently validated components when they provide the best overall outcome; replace or specialize them when measurements or architectural coupling justify it. A common semantic representation should drive compilation, proof, state transitions, diagnostics and agent context without unnecessary translation, repeated analysis or duplicated sources of truth. Evaluate the entire path from intent to a working application at equivalent assurance, rather than rewarding dependency count or isolated microbenchmarks.

Investigate native semantic identities and incremental compilation, proof-carrying changes, compositional specifications, explicit state and effects, deterministic simulation, executable documentation derived from source, structured semantic editing, and minimal machine-readable context. Compare each against conventional workflows at equivalent assurance, including cold start, incremental changes, failure diagnosis and recovery. Formal verification and empirical tests complement each other where their evidence differs; the goal is to avoid redundant work, not to maximize the number of checks.

| Level | Deliverable | Acceptance evidence |
| --- | --- | --- |
| 1. Compiler-derived graph | TypeScript adapter, JSON graph, impact CLI, generated docs | Direct/transitive dependencies, source provenance, uncertainty, reproducible output and public CI |
| 2. Semantic change kernel | Stable identity, old/new graph diff, incremental invalidation, typed effect/state facts, context by source span | Rename/delete/overload and indirect-call fixtures; no silent loss of dependencies in supported cases |
| 3. Behavioral integrity | Executable contracts, property/differential tests, counterexamples, targeted verification with conservative fallback | Seeded logic defects and mutation suite; measured detection and false positives |
| 4. Full-system integrity | API/database contracts, cross-service traces, CSS/DOM and browser interaction/visual regressions, isolation | Multi-service fixture, transaction invariants, responsive UI and failure simulation |
| 5. Agent integration | Structured API/MCP, isolated change transactions, evidence receipts, parallel work | Controlled benchmark versus normal agent workflow, with reproducible result bundles |
| 6. Broader language support | Rust, Go, Java and other compiler adapters; shared semantic IR and GS Code language for agents | Equivalent semantic and impact fixtures across languages; GS Code compiler and interoperability tests |

## First experiment

A small open financial-domain example, without production data. Include transitive ledger dependencies, idempotency and transaction invariants, authorization, concurrency and a UI. For each change request, independently assess intended behavior and preserved behavior. Track first-pass acceptance, regressions, escaped critical defects, time to verified result, impact recall/precision, test selection cost and token usage. The examples are isolated experiments rather than a full financial service.

## Native architecture development sequence

The native prototype already has a typed semantic representation, an expression compiler/interpreter, semantic edits and revisions, persistent storage and verification reuse, an independent linear proof kernel, and deterministic state transactions with derived effects. These are foundations rather than a complete application platform.

1. **Semantic execution and concurrency.** Derive selective state reads, writes and validation from the canonical model. Reuse unaffected invariants, discharge proven runtime obligations at compilation, derive conflict-free execution waves, and then compare sequential, fused and parallel execution with equivalent transaction semantics and diagnostics. Extend independence analysis beyond disjoint fields when commutativity can be established.
2. **General-purpose data and computation.** Extend the type model to records, collections, strings, variants and structured errors; support composition, iteration and termination evidence. Evaluate compact bytecode, ahead-of-time targets and native execution against the current interpreter.
3. **Full application semantics.** Unify state, external effects, typed APIs, schema evolution and reactive interfaces. Generate transport and persistence bindings from the same semantic contracts; test failure and recovery across real boundaries. The initial single-model HTTP, durable state and generated browser interface share a compiled contract. Typed reactive projections now propagate exact changed values through a dependency graph and revision-bound browser deltas. Extend that boundary to richer data, declarative layout, cross-client subscriptions, authorization, external effects and schema evolution.
4. **Agent-native development.** Make semantic transactions, impact witnesses, intent-to-contract translation, context selection and parallel collaboration operate on a shared program graph. Compare completed tasks with conventional agents on held-out applications using the same model, acceptance criteria and resource budget.
5. **Interoperability and deployment.** Extend compiler-backed language adapters and replaceable execution, storage and transport backends. Measure startup, throughput, resource use, operational reliability and migration cost; evolve toward self-hosting where it improves the architecture.

Development proceeds across these related tracks rather than waiting for each to be complete. Use reproducible end-to-end evidence to reprioritize work.

## Work ordering

1. Agent effectiveness first: persistent indexed context, incremental parsing and semantic invalidation, focused impact witnesses, change transactions, automatic verification and reproducible comparisons of completed tasks, correctness, time, tokens and tool calls on held-out repositories.
2. Universal compatibility: one versioned semantic representation, adapter SDK and conformance suite; compiler-backed adapters for additional languages, then cross-language protocols, databases, and browser/UI evidence on the same graph.
3. GS Code language for agents: a formal specification and compiler over the semantic representation, explicit state and effects, typed interfaces and executable contracts, deterministic diagnostics, and interoperability with existing languages. Test end-to-end programs and measure agent outcomes against conventional languages.

Develop these tracks together where they share infrastructure. Prioritize correctness and real agent outcomes over frequent version publication.
