# `evolution_runtime_p3_gate` (Cluster P3 — 45 retired `test/*.mjs`)

Replaces **45** unreferenced `test/*.mjs` files across 9 cohesive subsystems (`package.json`/`.github`/`src`/`scripts` refs `0`):

- **`evolution*` (19)**: `agenda`, `algorithm`, `chain`, `component`, `composition`, `economy`, `exchange`, `friction`, `generalize-structural`, `generalize`, `intent`, `knowledge-exchange`, `learned`, `parametric`, `quality`, `retention`, `reuse`, `rewrite`, base
- **`native-application` (3)**: `composition`, `host`, base
- **`native-autonomous` (4)**: `convergence-process`, `convergence-research`, `convergence-reuse`, `convergence`
- **`native-json` (3)**: `application`, `integer`, `query`
- **`native-language` (3)**: `dispatch`, `state`, base
- **`native-physical` (3)**: `buffer`, `cost`, base
- **`native-program` (4)**: `index`, `journal`, `object-reuse-lifetime`, `object-reuse`
- **`native-storage` (3)**: `lifetime`, `ownership-machine`, `ownership`
- **`native-timezone` (3)**: `machine`, `schedule`, base

ABI: `--regions 0 --scalars 8 --scalar-result` (8 little-endian `int64` inputs on stdin, 1 little-endian `int64` result on stdout), deterministic zero-libc ELF64 (`INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`).
