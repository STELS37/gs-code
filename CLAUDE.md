# CLAUDE.md
Read and strictly obey [AGENTS.md](AGENTS.md) before any edit or task selection.

## Mandatory Anti-Drift Gate
- Take the next task strictly from YOUR project's Atlas (`gs-atlas next` / `evolution/atlas-roadmap.tsv`). Do NOT add new peripheral `std/*_canon.gs` or `std/*_wire.gs` files while any declared `P0`, `BLOCKER`, or `CORE` roadmap task is `OPEN`, `IN_PROGRESS`, or `BLOCKED` (enforced by `.githooks/pre-commit` `ANTI_DRIFT_STD_GUARD`; override only with `GS_ALLOW_PERIPHERAL_STD=1`).
- Priority order: (1) project `P0`/`BLOCKER` correctness & state/lease integrity, (2) single-trunk release blockers (manifest integrity, collisions, `fn/iterate nargs <= 6`, pre-commit green), (3) declared `CORE` milestones (e.g., for GS Code: `GS-LEASE-MEM-FIX`, `GS-ATLAS-CRITIC-LOOP`, `GS-ATLAS-REAL-ACCEPT`, `GS-ATLAS-FEDERATION`, `GS-SWARM-CLUSTER-LOG`, `GS-SWARM-ZERO-FRICTION`), (4) live promotion & parity, (5) new peripheral `std/` extensions only after 1–4.
- Invariants: `nargs <= 6`, `iterate() nargs <= 6`, `doc_cov=100.0%`, zero-libc strict W^X (`DET=2/2`, `rwe=0`, `interp=0`, `needed=0`, `brk=0`).

## Foundational Operating Invariant
- Zero manual confirmations: proceed autonomously within scoped gates and emit fail-closed errors (`WHAT|WHY|FIX`).
- Zero wasted agent slots on fluffy reports, checklists, doc-refreshes, or empty audits.
- 100% focus on code, verified strict W^X zero-libc gates (`DET=2/2`, `rwe=0`, `interp=0`, `needed=0`, `iterate() nargs <= 6`), and closing live Atlas rows.
- Canonical retention: export verified release patches and `SHA256SUMS` to `0700 /var/lib/gsd/releases/` (never rely on ephemeral `/tmp`).
