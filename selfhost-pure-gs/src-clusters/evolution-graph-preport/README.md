# `evolution-graph-preport`

Zero-libc pure-GS pre-port core covering pure scoring, dedup, DAG traversal, blast-radius tiering, and diagnostic gating logic extracted from:
- `src/evolution.mjs` (candidate scoring/ratchet `mode=1`, hash dedup/admission `mode=2`)
- `src/graph.mjs` (DAG cycle & depth guard `mode=3`, impact blast-radius tiering `mode=4`)
- `src/adapters/typescript.mjs` (diagnostic & strict-mode gate `mode=5`)

ABI: `--regions 0 --scalars 8 --scalar-result`, deterministic zero-libc ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`). Negative signed scalar inputs fail closed with `rc=3`.
