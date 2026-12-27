# AGENTS.md

Single source of truth is the live zero-libc Atlas (`gs-atlas boot` / `gs-atlas sync` / `gs-atlas roadmap` / `gs-atlas debt` / `gs-atlas check`).
Do not add or rely on `.md` docs for structure, metrics, or plans; read `evolution/atlas-boot.txt`, `evolution/atlas-summary.tsv`, and `evolution/atlas-roadmap.tsv` directly.
Roadmap contract (v10, 10 cols, enforced by `ROADMAP_CONVERGENCE_GUARD`): `id`, `status` (`DONE|IN_PROGRESS|REVIEW|BLOCKED|OPEN`), `target_path`, `gate`, `title`, `metric_target`, `evidence_sha`, `verify_ref`, `depends_on`, `owner_lock`.
Acceptance gate: DET=2/2, zero_libc=1, INTERP=0, NEEDED=0, branchless FF (no --no-verify); errors follow WHAT/WHY/FIX.
Orphan-script gate: `gs-atlas --check-orphan <path.gs>` (`ORPHAN_SCRIPT_GUARD` in pre-commit, fail-closed A/R/C ratchet requiring project passport + context + atlas entry).
spec: gs-spec --llm (traps/ABI/stdlib) | passports: apps/pure-gs/gs.projects.jsonl | rollback: git revert <sha>
