# `cli-mcp-bootstrap-preport`

Zero-libc pure-GS pre-port core covering pure routing, dispatch, validation, and capability admission logic extracted from:
- `src/selfhost/bootstrap-targets.mjs` (target router `mode=1`, buffer/word-table bounds `mode=4`)
- `src/mcp-stdio.mjs` (JSON-RPC method & frame router `mode=2`)
- `src/cli.mjs` (command dispatch validator `mode=3`, zero-libc capability gate `mode=5`)

ABI: `--regions 0 --scalars 8 --scalar-result`, deterministic zero-libc ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`). Negative signed scalar inputs fail closed with `rc=3`.
See `CUTOVER_PLAN.md` for the full 34-file `src/*.mjs` -> `ABI v2` cutover matrix.
