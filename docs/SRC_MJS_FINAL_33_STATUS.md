# Final 33 `src/*.mjs` Audit & Retirement Status

- **Goal**: `GS-SRC-MJS-FINAL-33-AUDIT-AND-RETIREMENT-CLOSURE`
- **Base `origin/main` SHA**: `dad31e66647d112acbc909d1fcbe83af82edb951` (`dad31e66`)
- **Scope**: All 33 remaining non-`src/selfhost/` `src/**/*.mjs` files (32 root + `src/adapters/typescript.mjs`)
- **Remaining `test/*.test.mjs` files**: `3` (`test/native-relations-constraints.test.mjs`, `test/native-relations.test.mjs`, `test/native-zero-dependency-audit.test.mjs`)
- **Zero-`.sh` / Pure-GS Mandate**: Zero new `.sh`/`.py`/`.mjs`/`.c` files added; zero edits to `src/selfhost/`, `selfhost-pure-gs/gen/`, or `apps/pure-gs/myvpn/`.

## Classification Summary

| Category | Count | Meaning | Deletable Without Touching `src/selfhost/` or Host Glue? |
| --- | ---: | --- | --- |
| **(a) Pure-GS replaceable & deletable now** | `0` | Unblocked zero-caller pure-logic stragglers | N/A (none remain) |
| **(b) External optional backend** | `2` | Optional TypeScript compiler API / `z3-solver` backends | No (live callers + optional backend contract) |
| **(c-1) Host/CLI/orchestrator glue** | `7` | Require `EF_PROC` / `EF_NET_TCP` / `EF_FS_RW` native drivers (`node:child_process`, `node:http`, `node:net`, `node:fs`, `node:sqlite`, etc.) | No |
| **(c-2) Pure-logic / `node:crypto`-`node:util` pinned by `src/selfhost/` & orchestrators** | `24` | Mapped to verified zero-libc ELF64 clusters in `src_mjs_cutover_map.tsv`, but still directly imported by `src/selfhost/` (`bootstrap-targets.mjs`, `modules.mjs`, `describe.mjs`) and/or `cli.mjs` / `evolution.mjs` / `mcp-stdio.mjs` | No (requires `src/selfhost/` & host orchestrator cutover) |
| **Total** | **`33`** | **`blocked=33 unblocked=0`** | **`0` deletable now** |

## Verified Gate Outputs (`env -i PATH=""`)

- `GS_SRC_RETIRE_CHECK=PASS total=33 disk=33 root=32 stdlib=0 adapters=1 elfs=5/5 unmapped=0 missing_src=0 missing_elf=0 dups=0 blocked=33 unblocked=0 o_nofollow=0400000 env=empty`
- `GS_SRC_RETIRE_CHECK_SELFTEST=PASS checks=3/3`
- `GS_SRC_CLUSTERS_GATE=PASS clusters=11/11 sha256sums=11/11 elf_sec=11/11 selftest=11/11 O_NOFOLLOW=0400000 env=empty`

## (b) External Optional Backends (2)

| File | Lines | Bytes | External Imports | `src/selfhost/` Callers | `src/` Callers | `test/` Callers | Mapped ELF64 |
| --- | ---: | ---: | --- | --- | ---: | ---: | --- |
| `src/adapters/typescript.mjs` | 2557 | 123867 | `node:fs,node:module,node:path,node:perf_hooks,spec` | `none` | 2 | 0 | `gs_adapters_ts_unified.elf` |
| `src/native-proof.mjs` | 7065 | 377947 | `node:crypto,node:fs,node:os,node:path,z3-solver` | `describe.mjs` | 4 | 1 | `gs_lang_proof_records.elf` |

## (c-1) Host / CLI / Orchestrator Glue Awaiting Native `EF_PROC` / `EF_NET_TCP` / `EF_FS_RW` Driver (7)

| File | Lines | Bytes | External Imports | `src/selfhost/` Callers | `src/` Callers | `test/` Callers | Mapped ELF64 |
| --- | ---: | ---: | --- | --- | ---: | ---: | --- |
| `src/cli.mjs` | 40744 | 2399541 | `data:text/javascript,,node:child_process,node:crypto,node:events,node:fs,node:http,node:module,node:os,node:path,node:perf_hooks,node:readline,node:sqlite,node:url,node:util,node:vm,node:worker_threads,node:zlib` | `none` | 9 | 0 | `gs_runtime_io_journal.elf` |
| `src/evolution.mjs` | 35215 | 1862391 | `node:child_process,node:crypto,node:fs,node:http,node:module,node:net,node:os,node:path,node:perf_hooks,node:timers/promises,node:url,node:util/types,node:v8,spec` | `none` | 13 | 2 | `gs_runtime_io_journal.elf` |
| `src/graph.mjs` | 107 | 6639 | `node:child_process,node:fs,node:path,node:url` | `modules.mjs` | 10 | 0 | `gs_lang_proof_records.elf` |
| `src/mcp-stdio.mjs` | 24531 | 1480101 | `mod,node:async_hooks,node:child_process,node:crypto,node:fs,node:fs/promises,node:http,node:module,node:net,node:os,node:path,node:perf_hooks,node:readline,node:stream,node:stream/promises,node:url,node:util,node:v8` | `none` | 7 | 2 | `gs_runtime_io_journal.elf` |
| `src/native-index-search.mjs` | 137 | 7703 | `node:fs` | `bootstrap-targets.mjs` | 1 | 0 | `gs_runtime_io_journal.elf` |
| `src/native-machine-linux.mjs` | 1445 | 90308 | `node:child_process,node:crypto,node:fs` | `bootstrap-targets.mjs` | 6 | 1 | `gs_compiler_codegen.elf` |
| `src/snapshot.mjs` | 1309 | 68524 | `node:child_process,node:crypto,node:url,node:util,node:util/types` | `describe.mjs` | 11 | 0 | `gs_runtime_io_journal.elf` |

## (c-2) Pure-Logic / `node:crypto` / `node:util` Modules Pinned by `src/selfhost/` & Host Orchestrators (24)

All 24 modules are already mapped to verified zero-libc ELF64 replacements in `selfhost-pure-gs/src-clusters/cutover-verifier/src_mjs_cutover_map.tsv`, but remain pinned on disk solely by live imports in `src/selfhost/` (outside this task's write boundary) and/or the 3 Node.js host orchestrators and 3 remaining `test/*.test.mjs` files.

| File | Lines | Bytes | External Imports | `src/selfhost/` Callers | `src/` Callers | `test/` Callers | Mapped ELF64 |
| --- | ---: | ---: | --- | --- | ---: | ---: | --- |
| `src/native-affine.mjs` | 129 | 5371 | `none` | `bootstrap-targets.mjs` | 4 | 0 | `gs_lang_proof_records.elf` |
| `src/native-codegen.mjs` | 1047 | 55284 | `none` | `bootstrap-targets.mjs` | 6 | 0 | `gs_compiler_codegen.elf` |
| `src/native-curve.mjs` | 158 | 8028 | `none` | `bootstrap-targets.mjs` | 3 | 0 | `gs_tensor_visual_core.elf` |
| `src/native-language.mjs` | 3074 | 162906 | `node:crypto` | `bootstrap-targets.mjs,describe.mjs` | 11 | 1 | `gs_lang_proof_records.elf` |
| `src/native-layout.mjs` | 73 | 3756 | `none` | `bootstrap-targets.mjs` | 2 | 0 | `gs_tensor_visual_core.elf` |
| `src/native-linear.mjs` | 505 | 23133 | `none` | `modules.mjs` | 7 | 0 | `gs_lang_proof_records.elf` |
| `src/native-machine-linux-frontend.mjs` | 883 | 58084 | `node:crypto` | `bootstrap-targets.mjs` | 3 | 0 | `gs_compiler_codegen.elf` |
| `src/native-material.mjs` | 134 | 6360 | `none` | `bootstrap-targets.mjs` | 3 | 0 | `gs_lang_proof_records.elf` |
| `src/native-module-index.mjs` | 176 | 8508 | `none` | `modules.mjs` | 1 | 0 | `gs_runtime_io_journal.elf` |
| `src/native-motion.mjs` | 75 | 3081 | `none` | `bootstrap-targets.mjs` | 3 | 0 | `gs_runtime_io_journal.elf` |
| `src/native-ordered-page.mjs` | 29 | 1571 | `none` | `bootstrap-targets.mjs` | 1 | 0 | `gs_lang_proof_records.elf` |
| `src/native-parser-graph.mjs` | 561 | 27952 | `none` | `modules.mjs` | 7 | 0 | `gs_lang_proof_records.elf` |
| `src/native-parser.mjs` | 329 | 19124 | `none` | `modules.mjs` | 3 | 0 | `gs_lang_proof_records.elf` |
| `src/native-path.mjs` | 33 | 1378 | `none` | `bootstrap-targets.mjs` | 7 | 0 | `gs_runtime_io_journal.elf` |
| `src/native-primary-directory.mjs` | 867 | 42219 | `none` | `bootstrap-targets.mjs` | 1 | 0 | `gs_runtime_io_journal.elf` |
| `src/native-python-codegen.mjs` | 100 | 5663 | `none` | `bootstrap-targets.mjs` | 0 | 0 | `gs_compiler_codegen.elf` |
| `src/native-raster-geometry.mjs` | 98 | 4098 | `none` | `bootstrap-targets.mjs` | 2 | 0 | `gs_tensor_visual_core.elf` |
| `src/native-raster-pixels.mjs` | 109 | 4406 | `none` | `bootstrap-targets.mjs` | 3 | 0 | `gs_tensor_visual_core.elf` |
| `src/native-raster.mjs` | 1938 | 100989 | `none` | `bootstrap-targets.mjs` | 1 | 0 | `gs_tensor_visual_core.elf` |
| `src/native-record-buffer.mjs` | 3565 | 203558 | `node:crypto` | `bootstrap-targets.mjs` | 7 | 1 | `gs_lang_proof_records.elf` |
| `src/native-semantics.mjs` | 189 | 9862 | `none` | `modules.mjs` | 11 | 0 | `gs_lang_proof_records.elf` |
| `src/native-source-view.mjs` | 1001 | 56633 | `node:util` | `modules.mjs` | 3 | 0 | `gs_lang_proof_records.elf` |
| `src/native-vector.mjs` | 56 | 2928 | `none` | `bootstrap-targets.mjs` | 6 | 0 | `gs_tensor_visual_core.elf` |
| `src/zero-dep-schema.mjs` | 289 | 12661 | `none` | `describe.mjs` | 4 | 0 | `gs_lang_proof_records.elf` |

## Unblocking Path to Zero `src/*.mjs`

1. Complete native `EF_PROC` / `EF_NET_TCP` / `EF_FS_RW` driver cutover for `src/cli.mjs`, `src/evolution.mjs`, `src/mcp-stdio.mjs`, `src/graph.mjs`, `src/snapshot.mjs`, `src/native-machine-linux.mjs`, and `src/native-index-search.mjs`.
2. Retire the remaining 3 `test/*.test.mjs` files (`native-relations-constraints`, `native-relations`, `native-zero-dependency-audit`) onto pure-GS/ELF64 gates.
3. In a dedicated `src/selfhost/` bootstrap-retirement change, cut `src/selfhost/bootstrap-targets.mjs`, `src/selfhost/modules.mjs`, and `src/selfhost/describe.mjs` off the 24 pinned modules, enabling batch deletion of all 24 in one commit.
4. Keep or gate behind optional adapters the 2 external backends (`src/adapters/typescript.mjs`, `src/native-proof.mjs`).
