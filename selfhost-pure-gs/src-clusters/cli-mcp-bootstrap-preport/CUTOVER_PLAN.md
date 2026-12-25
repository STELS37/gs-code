# `src/*.mjs` (`34`) -> Pure-GS `ABI v2` Cutover Plan

Snapshot date: `2026-12-25` (post-`7ec26ab9`, `test/*.mjs: 264 -> 3`, `scripts/legacy-archive/*.mjs: 72`, `src/*.mjs: 34 = 33 root + 1 adapter`).
Pre-port core: `selfhost-pure-gs/src-clusters/cli-mcp-bootstrap-preport/cli_mcp_bootstrap_preport.elf`.

| # | File | `ABI v2` Requirement | Pure-GS Replacement / Cluster |
| ---: | --- | --- | --- |
| 1 | `src/cli.mjs` | `.rodata`, `openat`, `read`, `fork/execve` | `cli-mcp-bootstrap-preport` + `native-zero-cli` |
| 2 | `src/mcp-stdio.mjs` | `read`, `write`, `.rodata`, `fork/execve` | `cli-mcp-bootstrap-preport` + `zero-dep-mcp-client` |
| 3 | `src/evolution.mjs` | `openat`, `read`, `write`, `.rodata` | `runtime-io-journal` + `lang-proof-records` |
| 4 | `src/graph.mjs` | `.rodata`, `openat`, `read` | `lang-proof-records` + `doc-generator` |
| 5 | `src/snapshot.mjs` | `openat`, `read`, `write` | `runtime-io-journal` |
| 6 | `src/zero-dep-schema.mjs` | `.rodata`, pure-scalar | `cli-mcp-bootstrap-preport` + `doc-generator` |
| 7 | `src/adapters/typescript.mjs` | `openat`, `read`, `.rodata` | `adapters-ts-unified` |
| 8 | `src/native-language.mjs` | `.rodata`, `openat`, `read` | Owner: `c_e1cfd53cb433cfe4` (do not touch) |
| 9 | `src/native-codegen.mjs` | `.rodata`, `write` | `compiler-codegen` |
| 10 | `src/native-python-codegen.mjs` | `.rodata`, `write` | `compiler-codegen` (`bootstrap-targets:214`) |
| 11 | `src/native-physical-buffer.mjs` | pure-scalar, `.rodata` | `cli-mcp-bootstrap-preport` (`bootstrap-targets:226`) |
| 12 | `src/native-record-buffer.mjs` | pure-scalar, `openat`, `read` | `compiler-codegen` + `runtime-io-journal` |
| 13 | `src/native-semantics.mjs` | `.rodata`, pure-scalar | `lang-proof-records` |
| 14 | `src/native-proof.mjs` | `.rodata`, pure-scalar | `lang-proof-records` |
| 15 | `src/native-parser.mjs` | `.rodata`, `read` | `compiler-codegen` |
| 16 | `src/native-parser-graph.mjs` | `.rodata`, `read` | `compiler-codegen` |
| 17 | `src/native-source-view.mjs` | `openat`, `read`, `.rodata` | `doc-generator` |
| 18 | `src/native-module-index.mjs` | `openat`, `read`, `.rodata` | `doc-generator` + `migration-elf-scanner` |
| 19 | `src/native-primary-directory.mjs` | `openat`, `getdents64`, `read` | `runtime-io-journal` |
| 20 | `src/native-ordered-page.mjs` | pure-scalar, `read` | `runtime-io-journal` |
| 21 | `src/native-index-search.mjs` | pure-scalar, `.rodata` | `migration-elf-scanner` |
| 22 | `src/native-linear.mjs` | pure-scalar | `tensor-visual` |
| 23 | `src/native-affine.mjs` | pure-scalar | `tensor-visual` |
| 24 | `src/native-curve.mjs` | pure-scalar | `tensor-visual` |
| 25 | `src/native-path.mjs` | pure-scalar | `tensor-visual` |
| 26 | `src/native-vector.mjs` | pure-scalar | `tensor-visual` |
| 27 | `src/native-layout.mjs` | pure-scalar | `tensor-visual` |
| 28 | `src/native-motion.mjs` | pure-scalar | `tensor-visual` |
| 29 | `src/native-material.mjs` | pure-scalar | `raster-png-decode` |
| 30 | `src/native-raster.mjs` | pure-scalar, `write` | `raster-png-decode` |
| 31 | `src/native-raster-geometry.mjs` | pure-scalar | `raster-png-decode` |
| 32 | `src/native-raster-pixels.mjs` | pure-scalar, `write` | `raster-png-decode` |
| 33 | `src/native-machine-linux.mjs` | `openat`, `read`, `write`, `execve` | `compiler-codegen` + `native-zero-cli` |
| 34 | `src/native-machine-linux-frontend.mjs` | `.rodata`, `read` | `compiler-codegen` |

## Cutover Sequence
1. Port `src/selfhost/bootstrap-targets.mjs` dispatch onto `cli-mcp-bootstrap-preport` + `ABI v2` `.rodata`/`openat`/`write` -> immediately unblocks leaves #10 (`native-python-codegen.mjs`) and #11 (`native-physical-buffer.mjs`).
2. Wire `src/cli.mjs` + `src/mcp-stdio.mjs` through `native-zero-cli` + `zero-dep-mcp-client` + `cli-mcp-bootstrap-preport` -> unblocks `scripts/legacy-archive/review-native-visual.mjs` + `revise-native-visual.mjs` and the bulk of `generated/*.mjs`.
3. Retire remaining pure-scalar geometry/raster/proof `.mjs` modules once #1–#2 stop importing them.
