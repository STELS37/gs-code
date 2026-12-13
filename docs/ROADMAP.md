# Development roadmap

The [generated implementation reference](generated/index.md) is the live capability inventory; this document states long-term goals.

## North star

Reduce unintended regressions and increase first-pass correct delivery for AI-assisted changes. Token consumption is a secondary metric. Compare equivalent tasks and acceptance criteria against the same baseline agent, model and budget. Use held-out cases and independent oracles; report unknowns rather than claiming perfect verification.

| Level | Deliverable | Acceptance evidence |
| --- | --- | --- |
| 1. Compiler-derived graph | TypeScript adapter, JSON graph, impact CLI, generated docs | Direct/transitive dependencies, source provenance, uncertainty, reproducible output and public CI |
| 2. Semantic change kernel | Stable identity, old/new graph diff, incremental invalidation, typed effect/state facts, context by source span | Rename/delete/overload and indirect-call fixtures; no silent loss of dependencies in supported cases |
| 3. Behavioral integrity | Executable contracts, property/differential tests, counterexamples, targeted verification with conservative fallback | Seeded logic defects and mutation suite; measured detection and false positives |
| 4. Full-system integrity | API/database contracts, cross-service traces, CSS/DOM and browser interaction/visual regressions, isolation | Multi-service fixture, transaction invariants, responsive UI and failure simulation |
| 5. Agent integration | Structured API/MCP, isolated change transactions, evidence receipts, parallel work | Controlled benchmark versus normal agent workflow, with reproducible result bundles |
| 6. Broader language support | Rust and other adapters; optional semantic IR or new language only if justified | Equivalent semantic and impact fixtures across languages; explicit unsupported boundaries |

## First experiment

A small open financial-domain example, without production data. Include transitive ledger dependencies, idempotency and transaction invariants, authorization, concurrency and a UI. For each change request, independently assess intended behavior and preserved behavior. Track first-pass acceptance, regressions, escaped critical defects, time to verified result, impact recall/precision, test selection cost and token usage. The examples are isolated experiments rather than a full financial service.

## Work ordering

Build the evidence substrate first. Next prioritize accurate incremental impact and behavior checks over new syntax. Add visual and cross-service analysis before claiming application-wide integrity. Re-evaluate architecture based on measured results. No fixed timeline or performance guarantees are asserted.
