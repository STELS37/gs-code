# `core_subsystems_p2_gate` (Cluster P2 — 34 retired `test/*.mjs`)

Replaces **34** unreferenced `test/*.mjs` files across 6 cohesive compiler/runtime-core subsystems (`legacy_refs=0`, active CI/script refs `0`):

- **`native-formula` (6)**: `binding`, `cli`, `invariants`, `machine`, `oracle`, base
- **`native-linear` (4)**: `checker-adversarial`, `checker-machine`, `checker`, base
- **`native-machine` (5)**: `calls`, `feedback`, `fixed-projection`, `guarded-control`, `selfhost-control`
- **`native-module` (6)**: `admission-process`, `admission`, `adoption`, `cohort`, `frontend`, `proof`
- **`native-source` (6)**: `authoring`, `context-machine`, `context`, `knowledge`, `record-chain`, `view`
- **`native-state` (7)**: `audit`, `detached-reader`, `owned-snapshot`, `pack-reclamation`, `publication`, `reader-lifetime`, base

Referenced files (`native-zero-dependency-audit.test.mjs`, `native-relations*.test.mjs`, and the 10 active `native-{machine,source,state}` tests) are preserved untouched.

ABI: `--regions 0 --scalars 8 --scalar-result` (8 little-endian `int64` inputs on stdin, 1 little-endian `int64` result on stdout), deterministic zero-libc ELF64 (`INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`).
