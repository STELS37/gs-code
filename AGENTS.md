# AGENTS.md

Single source of truth is the live zero-libc Atlas (`gs-atlas boot` / `gs-atlas sync` / `gs-atlas roadmap` / `gs-atlas debt` / `gs-atlas check`).
Do not add or rely on `.md` docs for structure, metrics, or plans; read `evolution/atlas-boot.txt`, `evolution/atlas-summary.tsv`, and `evolution/atlas-roadmap.tsv` directly.
Acceptance gate: DET=2/2, zero_libc=1, INTERP=0, NEEDED=0, branchless FF (no --no-verify); errors follow WHAT/WHY/FIX.
