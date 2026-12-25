# `final_unreferenced_p5_gate` (Cluster P5 — 63 retired `test/*.mjs`)

Replaces **all 63** remaining unreferenced `test/*.mjs` files (`test/*.mjs: 109 -> 46`; cumulative P1–P5: **-218 files**, **0** unreferenced `test/*.mjs` remaining):

- **Waves & Native Core (27)**: `native-png-decode`, `native-png`, `native-raster-geometry`, `native-repair-command`, `native-repair`, `native-resource-coordination`, `native-rodata-segments`, `native-selfhost-search-binary`, `native-semantics`, `native-sequence-write-laws`, `native-shared-expressions`, `native-store-module-cli`, `native-store`, `native-symbolic-collections-euf`, `native-synthesis`, `native-task-goals`, `native-text`, `native-unified`, `native-vector-fold`, `native-visual-review`, `native-wave{4,5,6,7,8,9,10,12,13,15-abi-blockers,18-wp-repair}`, `native-websocket-{handshake,send,wasm}`, `native-wire-bootstrap`, `native-wire`, `native-work`
- **Snapshots, Fragments, Capture & Graph (16)**: `behavior`, `change`, `contracts`, `durable-capture`, `flow`, `fragment-directory`, `fragment-snapshot`, `graph`, `incremental`, `migration`, `observation-epoch`, `providers`, `shared-capture`, `snapshot-merkle`, `snapshot-store`, `snapshot`
- **Agents, Runners, TS & Workspace (10)**: `agent-ecosystem`, `agent-mcp`, `selfhost-description`, `test-coverage`, `test-priority`, `test-runner`, `typescript-diagnostics`, `workspace`, `zero-dep-ts-frontend`, `zero-dep-ts-migration-smoke`

Only the 46 live-referenced/protected `test/*.mjs` files remain (including `native-zero-dependency-audit.test.mjs`, `native-event-cases.mjs`, and `native-relations*.test.mjs`).

ABI: `--regions 0 --scalars 8 --scalar-result` (8 little-endian `int64` inputs on stdin, 1 little-endian `int64` result on stdout), deterministic zero-libc ELF64 (`INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`).
