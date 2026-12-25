# `auth_clock_pg_scram_p6_gate` (Cluster P6 — Final 10 doc-only-referenced `test/*.mjs`)

Replaces **10** `test/*.mjs` files that had **0** live code/CI/`.sh` callers (only markdown mentions in `scripts/legacy-archive/`):

- `gs-multiregion-e2e-bench.test.mjs`
- `native-authentication-modules.test.mjs`
- `native-clock-machine.test.mjs`
- `native-datetime-wasm.test.mjs`
- `native-datetime.test.mjs`
- `native-postgres-integration.test.mjs`
- `native-postgres.test.mjs`
- `native-scram-postgres.test.mjs`
- `native-scram-wasm.test.mjs`
- `native-scram.test.mjs`

Cumulative P1–P6: **`test/*.mjs: 264 -> 36`** (**-228 retired**).

## Remaining 36 `test/*.mjs` Blocker Matrix
- **32 hard-blocked by live `src/cli.mjs`** (fenced under `src/*.mjs`): `native-aes-gcm`, `native-affine`, `native-application-demand`, `native-checkpoint-query`, `native-chunk-membership`, `native-crypto-pq`, `native-crypto`, `native-curve`, `native-keyed-presentation`, `native-layout`, `native-machine-linux-borrowed`, `native-machine-linux-regions`, `native-machine-linux-stream`, `native-machine-region`, `native-machine-selfhost`, `native-material`, `native-motion`, `native-path`, `native-persistent-sequence`, `native-raster-resolution`, `native-raster`, `native-sequence-delta`, `native-source-command`, `native-source-compiler`, `native-state-maintenance`, `native-state-pages`, `native-state-tree`, `native-vector`, `native-viewport`, `native-visual-composition`, `native-visual-knowledge`, `native-visual-revision` (all `.test.mjs`).
- **4 protected / shared fixtures**: `native-zero-dependency-audit.test.mjs`, `native-relations.test.mjs`, `native-relations-constraints.test.mjs`, `native-event-cases.mjs`.

ABI: `--regions 0 --scalars 8 --scalar-result`, deterministic zero-libc ELF64 (`INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`).
