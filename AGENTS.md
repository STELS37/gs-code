# AGENTS.md
SSoT: live zero-libc Atlas (`gs-atlas boot|sync|roadmap|debt|check`). Single canonical project root on every node: `/opt/gs-code-live` (no shadow clones, no duplicate `atlas-*.tsv`, no `*.bak*`). Work strictly via `gs-atlas next <project>` / `gs-atlas claim`. Do not add/rely on `.md` for structure/metrics/plans; read `evolution/atlas-{boot.txt,summary.tsv,roadmap.tsv}`.
Roadmap (v10, 10 cols, `ROADMAP_CONVERGENCE_GUARD`): `id,status(DONE|IN_PROGRESS|REVIEW|BLOCKED|OPEN),target_path,gate,title,metric_target,evidence_sha,verify_ref,depends_on,owner_lock`.
Gate: `DET=2/2`, `zero_libc=1`, `INTERP=0`, `NEEDED=0`, branchless FF (no `--no-verify`); errors `WHAT|WHY|FIX`.
Orphan gate: `gs-atlas --check-orphan <path.gs>` (`ORPHAN_SCRIPT_GUARD`).
Spec: `gs-spec --llm` (`--errors`/`--syscalls`) | passports: `apps/pure-gs/gs.projects.jsonl` | rollback: `git revert <sha>`
