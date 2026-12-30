# AGENTS.md
SSoT: live zero-libc Atlas (`gs-atlas boot|sync|roadmap|debt|check`). Do not add/rely on `.md` for structure/metrics/plans; read `evolution/atlas-{boot.txt,summary.tsv,roadmap.tsv}`.
Roadmap (v10, 10 cols, `ROADMAP_CONVERGENCE_GUARD`): `id,status(DONE|IN_PROGRESS|REVIEW|BLOCKED|OPEN),target_path,gate,title,metric_target,evidence_sha,verify_ref,depends_on,owner_lock`.
Gate: `DET=2/2`, `zero_libc=1`, `INTERP=0`, `NEEDED=0`, branchless FF (no `--no-verify`); errors `WHAT|WHY|FIX`.
Orphan gate: `gs-atlas --check-orphan <path.gs>` (`ORPHAN_SCRIPT_GUARD`).
Spec: `gs-spec --llm` (`--errors`/`--syscalls`) | passports: `apps/pure-gs/gs.projects.jsonl` | rollback: `git revert <sha>`

## Canonical North Star & Anti-Drift Contract
- **Atlas-First Task Selection**: Every connecting agent MUST take its next task strictly from YOUR project's Atlas (`gs-atlas next` / `evolution/atlas-roadmap.tsv`). Do NOT invent peripheral standalone `std/*_canon.gs`, `std/*_wire.gs`, or optional parser sprawl while any declared `P0`, `BLOCKER`, or `CORE` task is `OPEN`, `IN_PROGRESS`, or `BLOCKED`.
- **Mandatory Priority Order**:
  1. Project `P0` / `BLOCKER` correctness, security, and state/lease integrity.
  2. Single-trunk release blockers (manifest integrity, symbol collisions, `fn/iterate nargs <= 6`, pre-commit green).
  3. Declared `CORE` roadmap milestones (e.g., for GS Code itself: `GS-LEASE-MEM-FIX`, `GS-ATLAS-CRITIC-LOOP`, `GS-ATLAS-REAL-ACCEPT`, `GS-ATLAS-FEDERATION`, `GS-SWARM-CLUSTER-LOG`, `GS-SWARM-ZERO-FRICTION`).
  4. Live promotion & cross-host parity.
  5. New peripheral `std/` extensions (ONLY after priorities 1–4 have no active blockers).
- **Pre-Commit Enforcement**: `ANTI_DRIFT_STD_GUARD` in `.githooks/pre-commit` enforces this universally via `evolution/atlas-roadmap.tsv` (optional `.gs-moratorium-patterns`, `GS_PERIPHERAL_PATTERNS`, `GS_NORTH_STAR_IDS`, `GS_USE_RUNTIME_ROADMAP=1`, opt-out `GS_ALLOW_PERIPHERAL_STD=1`).
- **Strict Code & Binary Invariants**: All new or modified code MUST satisfy `nargs <= 6`, `iterate() nargs <= 6`, `doc_cov=100.0%` (`debt_tags=0`, `dangling=0`), and zero-libc strict W^X (`DET=2/2`, `rwe=0`, `interp=0`, `needed=0`, `brk=0`).

## Foundational Operating Invariant
- Zero manual confirmations: proceed autonomously within scoped gates and emit fail-closed errors (`WHAT|WHY|FIX`).
- Zero wasted agent slots on fluffy reports, checklists, doc-refreshes, or empty audits.
- 100% focus on code, verified strict W^X zero-libc gates (`DET=2/2`, `rwe=0`, `interp=0`, `needed=0`, `iterate() nargs <= 6`), and closing live Atlas rows.
- Canonical retention: export verified release patches and `SHA256SUMS` to `0700 /var/lib/gsd/releases/` (never rely on ephemeral `/tmp`).
