# Architecture

## Problem

AI agents can make locally plausible changes that cause distant behavioral or visual regressions. A text index or a call graph is useful, but it does not by itself model state, effects, requirements or runtime interactions. Larger context windows alone do not solve this.

## Target architecture

1. **Language adapters:** derive syntax, symbols, types, control/data flow, imports and effect facts from real compiler APIs; preserve source provenance and unresolved boundaries.
2. **Semantic kernel:** versioned typed graph of declarations, data, effects, interfaces, resources, UI components, contracts and evidence. A snapshot has a source/config/toolchain fingerprint. Future stable semantic IDs and incremental invalidation must be tested across edits.
3. **Behavior model:** infer observed properties from code and execution, attach explicit executable contracts for desired properties, and never confuse the two.
4. **Change engine:** calculate transitive impact on both old and new snapshots, identify removed and added edges and widened effects, then verify candidate changes atomically against a known baseline.
5. **Verification:** combine type checks, property and differential tests, SMT where supported, protocol/state-machine checks, integration tests, deterministic simulation and browser visual/interaction checks. Distinguish proven, tested, failed and unknown. Preserve assumptions and concrete counterexamples.
6. **Agent interface:** expose focused code-derived context for any source span, impact analysis and verification evidence via a structured API; MCP is an adapter, not the source of truth.
7. **Engineering memory:** preserve reproducible regression cases as tests/contracts; use code evidence, not stale prose, for current behavior.

## Level 1 implementation

The TypeScript compiler API resolves declarations and imports. The graph schema is `gs-code/graph-v0`. Node IDs encode source file and declaration start in one snapshot; they are not stable across arbitrary edits. Edges point from dependent to dependency: contains, imports, references, calls. Boundary observations mark unresolved, external and possible dynamic dispatch; impact queries conservatively expand to the whole project when boundaries or compiler errors remain. This initial implementation is deliberately conservative and incomplete: it has no full alias/points-to analysis, interprocedural state model, cross-service dataflow, runtime tracing, or visual checks. No soundness or completeness claim is made. TypeScript resolution evidence is not a proof of runtime behavior.

Code and execution observations answer "what happens." Explicit contracts and human intent answer "what should happen." Generated summaries cannot establish intent or automatically turn existing bugs into requirements.

## Compatibility

Keep existing source languages and build systems. Add adapters for Rust, Python, Go and others after validating the graph model and TypeScript baseline. Use canonical compiler/analysis APIs rather than regex parsing. Integrate runtime traces, SQL schema and migrations, API contracts, CSS/layout and browser observations as separate fact providers.
