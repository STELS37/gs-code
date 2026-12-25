# snapshot-fragment-zero-libc

Standalone zero-libc ELF64 (`gs_snapshot_fragment.elf`) consolidating and retiring three root `src/*.mjs` modules (330 LOC total):

- `src/fragment-impact.mjs` (150 LOC)
- `src/fragment-routing.mjs` (101 LOC)
- `src/snapshot-review.mjs` (79 LOC)
- `src/evolution-trial.mjs` (90 LOC, R3 under C-FREEZE)
- `src/evolution-rewrite.mjs` (41 LOC, R3 under C-FREEZE)
- `src/evolution-cli.mjs` (69 LOC, R3 under C-FREEZE)
- `src/assessment.mjs` (104 LOC, R3 under C-FREEZE)
- `src/impact.mjs` (25 LOC, R4 under C-FREEZE)
- `src/capture-receipt.mjs` (49 LOC, R4 under C-FREEZE)
- `src/coverage-catalog.mjs` (51 LOC, R4 under C-FREEZE)
- `src/verification-priority.mjs` (91 LOC, R4 under C-FREEZE)
- `src/workspace.mjs` (165 LOC, R4 under C-FREEZE)
- `src/snapshot-access.mjs` (53 LOC, R5 under C-FREEZE)
- `src/evolution-economy.mjs` (56 LOC, R5 under C-FREEZE)
- `src/agent-mcp.mjs` (82 LOC, R5 under C-FREEZE)
- `src/evolution-inventory.mjs` (129 LOC, R5 under C-FREEZE)
- `src/shared-capture.mjs` (130 LOC, R5 under C-FREEZE)
- `src/evolution-config.mjs` (133 LOC, R5 under C-FREEZE)
- `src/observations.mjs` (161 LOC, R5 under C-FREEZE)
- `src/source-location.mjs` (18 LOC, R6 under C-FREEZE)
- `src/behavior.mjs` (58 LOC, R6 under C-FREEZE)
- `src/shared-mcp.mjs` (79 LOC, R6 under C-FREEZE)
- `src/evolution-quality.mjs` (104 LOC, R6 under C-FREEZE)
- `src/evolution-component.mjs` (136 LOC, R6 under C-FREEZE)
- `src/evolution-friction.mjs` (156 LOC, R6 under C-FREEZE)
- `src/evolution-parametric.mjs` (173 LOC, R6 under C-FREEZE)
- `src/agent-index.mjs` (180 LOC, R6 under C-FREEZE)
- `src/evolution-generalize.mjs` (199 LOC, R6 under C-FREEZE)
- `src/evolution-composition.mjs` (211 LOC, R6 under C-FREEZE)

Sole callers migrated: `src/snapshot-store.mjs`, `src/evolution.mjs`, `src/cli.mjs`, `src/contracts.mjs`, `src/graph.mjs`, `src/engine.mjs`, `src/agent-session.mjs`, `src/agent-index.mjs`, `src/evolution-agenda.mjs`, `src/evolution-exchange.mjs`, `src/evolution-mcp.mjs`, `src/mcp-stdio.mjs`.

## Runtime Reuse & Security
- Reuses `selfhost-pure-gs/runtime/gs_core_runtime.h`, `gs_validate.h`, `gs_rt_fs.s`.
- Compiled with `-O2 -Wall -Wextra -Werror -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables -fno-ident`.
- Linked with `-static -nostdlib -z max-page-size=4096 --build-id=none -Ttext=0x400000`.
- Verified `INTERP=0 DYN_SEC=0 NEEDED=0 DET=true`, `O_NOFOLLOW=0400000`, `env -i PATH=""`.

## R7 Extension (C-FREEZE: 0 new `.c` files)
- Added `chain-seq-ok` (`src/evolution-chain.mjs`)
- Added `mcp-frame-ok` (`src/zero-dep-mcp.mjs`, `src/guided-mcp.mjs`, `src/evolution-mcp.mjs`)
- Added `http-shape-ok` (`src/http-shapes.mjs`)
- Covers R7 retirement of 12 root `src/*.mjs` files (`339 -> 327`, `root 325 -> 313`, `2,747 LOC`).

## R8 Extension (C-FREEZE: 0 new `.c` files)
- Added `proof-space-ok` (`src/native-proof-space.mjs`)
- Added `cohort-ok` (`src/native-cohort-kernel.mjs`)
- Added `decision-ok` (`src/native-decision.mjs`)
- Covers R8 retirement of 15 root `src/*.mjs` files (`327 -> 312`, `root 313 -> 298`, `558 LOC`).

## R9 Extension (C-FREEZE: 0 new `.c` files)
- Added `goal-index-ok` (`src/native-active-goal-index.mjs`)
- Added `layer-pipe-ok` (`src/native-layer-pipeline.mjs`)
- Added `diff-bound-ok` (`src/native-difference.mjs`)
- Covers R9 retirement of 16 root `src/*.mjs` files (`312 -> 296`, `root 298 -> 282`, `890 LOC`).

## R10 Extension (C-FREEZE: 0 new `.c` files)
- Added `merkle-depth-ok` (`src/snapshot-merkle.mjs`)
- Added `budget-cap-ok` (`src/native-language-budget.mjs`)
- Added `row-reuse-ok` (`src/native-tensor-row-reuse.mjs`)
- Covers R10 retirement of 19 root `src/*.mjs` files (`296 -> 277`, `root 282 -> 263`, `1,236 LOC`).
