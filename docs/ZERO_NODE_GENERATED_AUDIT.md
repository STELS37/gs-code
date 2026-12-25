# Zero-Node Wave D Audit: `src/generated/*.mjs` & Hot-Path Verification

> **SUPERSEDED (2026-12-25):** Historical snapshot. See [`ARCHITECTURE_LIVE.md`](ARCHITECTURE_LIVE.md) for current live `origin/main` metrics.

- Total `src/generated/*.mjs`: **67** (`used=67` active, **`21` decoupled & archived** to `scripts/legacy-archive/generated/` — Wave 1: 12 via `stdlib_targets_gate.c` repoint/rebuild (`37762254`), Wave 2: 5 zero-ref `*-linux.mjs` receipt files (`43d9cc30`), Wave 3: 4 test/gate `*-linux.mjs` receipt files; `stdlib_targets_gate.c` now has 0 `generated/*.mjs` refs)
- `src/legacy-bridge/*.mjs`: **0**
- Hot-path `node` calls (`scripts/gs`, `scripts/gs-doctor.sh`, `scripts/gs-arena-bench.sh`, `scripts/verify-visual-zero-libc.sh`): **0**
- Automated check: `sh scripts/gs-zero-node-doctor.sh`

## Previously Referenced by C Zero-Libc Gate (All 12+1 Decoupled; `0` Active `generated/*-linux.mjs` Receipt Refs Remain in `stdlib_targets_gate.c`)

- `src/generated/native-compression-linux.mjs`
- `src/generated/native-http-body-linux.mjs`
- `src/generated/native-http-feed-linux.mjs`
- `src/generated/native-http-request-linux.mjs`
- `src/generated/native-image-composite-linux.mjs`
- `src/generated/native-image-resize-linux.mjs`
- `src/generated/native-image-transform-linux.mjs`
- `src/generated/native-png-extract-linux.mjs`
- `src/generated/native-png-finish-linux.mjs`
- `src/generated/native-png-inspect-linux.mjs`
- `src/generated/native-png-plan-linux.mjs`
- `src/generated/native-wire-linux.mjs`

## Full Classification Table (`88` files)

| File | Bytes | Refs | `std/` match | Classification |
|---|---:|---:|---|---|
| `native-aes-gcm.mjs` | 14517 | 3 | `aes-gcm` | `archived_generated_w5` |
| `native-affine.mjs` | 1018 | 10 | `-` | `archived_generated_w7` |
| `native-binary-geometry.mjs` | 4363 | 3 | `-` | `archived_generated_w5` |
| `native-compression-linux.mjs` | 2974 | 0 | `compression` | `archived_generated` |
| `native-curve.mjs` | 1168 | 8 | `-` | `archived_generated_w7` |
| `native-elf-command.mjs` | 4667 | 2 | `-` | `archived_generated_w4` |
| `native-elf-publication.mjs` | 7159 | 1 | `-` | `archived_generated_w4` |
| `native-elf-record.mjs` | 15651 | 7 | `-` | `archived_generated_w6` |
| `native-elf-scalar-link-linux.mjs` | 3050 | 3 | `-` | `archived_generated_w4` |
| `native-elf.mjs` | 11507 | 13 | `elf` | `archived_generated_w6` |
| `native-emitter.mjs` | 4539 | 5 | `-` | `archived_generated_w5` |
| `native-frontend.mjs` | 31392 | 1 | `-` | `archived_generated_w4` |
| `native-graph.mjs` | 1838 | 6 | `-` | `archived_generated_w7` |
| `native-http-body-linux.mjs` | 2704 | 0 | `-` | `archived_generated` |
| `native-http-feed-linux.mjs` | 2698 | 0 | `-` | `archived_generated` |
| `native-http-request-linux.mjs` | 2771 | 0 | `-` | `archived_generated` |
| `native-image-composite-linux.mjs` | 3473 | 0 | `-` | `archived_generated` |
| `native-image-resize-linux.mjs` | 3273 | 0 | `-` | `archived_generated` |
| `native-image-transform-linux.mjs` | 2743 | 0 | `-` | `archived_generated` |
| `native-index-search-linux.mjs` | 3751 | 2 | `-` | `archived_generated_w4` |
| `native-index-search.mjs` | 4575 | 5 | `-` | `archived_generated_w6` |
| `native-keccak.mjs` | 10266 | 3 | `keccak` | `archived_generated_w5` |
| `native-layout.mjs` | 1272 | 8 | `-` | `archived_generated_w7` |
| `native-lexical.mjs` | 6985 | 3 | `-` | `archived_generated_w4` |
| `native-linear.mjs` | 758 | 16 | `-` | `archived_generated_w6` |
| `native-material.mjs` | 811 | 10 | `-` | `archived_generated_w7` |
| `native-mldsa-polynomial.mjs` | 15240 | 3 | `-` | `archived_generated_w5` |
| `native-mldsa-protocol.mjs` | 58505 | 2 | `-` | `archived_generated_w5` |
| `native-mlkem-polynomial.mjs` | 13262 | 3 | `-` | `archived_generated_w5` |
| `native-mlkem-protocol.mjs` | 41227 | 2 | `-` | `archived_generated_w5` |
| `native-module-index.mjs` | 44301 | 5 | `-` | `archived_generated_w6` |
| `native-motion.mjs` | 1095 | 9 | `-` | `archived_generated_w7` |
| `native-optimization.mjs` | 678 | 7 | `-` | `archived_generated_w6` |
| `native-ordered-page-s32.mjs` | 1151 | 2 | `-` | `archived_generated_w4` |
| `native-ordered-page.mjs` | 1149 | 4 | `ordered-page` | `archived_generated_w5` |
| `native-parser-graph.mjs` | 23899 | 11 | `-` | `archived_generated_w6` |
| `native-parser.mjs` | 1348 | 6 | `-` | `archived_generated_w6` |
| `native-path.mjs` | 1208 | 11 | `path` | `archived_generated_w7` |
| `native-png-decode.mjs` | 95647 | 2 | `png-decode` | `archived_generated_w7` |
| `native-png-extract-linux.mjs` | 2578 | 0 | `-` | `archived_generated` |
| `native-png-finish-linux.mjs` | 2819 | 0 | `-` | `archived_generated` |
| `native-png-inspect-linux.mjs` | 2578 | 0 | `-` | `archived_generated` |
| `native-png-linux.mjs` | 2875 | 1 | `png` | `archived_generated_w3` |
| `native-png-plan-linux.mjs` | 2573 | 0 | `-` | `archived_generated` |
| `native-png.mjs` | 32789 | 3 | `png` | `archived_generated_w7` |
| `native-primary-directory-resident.mjs` | 1725 | 3 | `-` | `archived_generated_w5` |
| `native-primary-directory.mjs` | 4303 | 5 | `-` | `archived_generated_w6` |
| `native-primary-order.mjs` | 3699 | 3 | `-` | `archived_generated_w5` |
| `native-primary-sort.mjs` | 2197 | 3 | `-` | `archived_generated_w5` |
| `native-raster-geometry-linux.mjs` | 3504 | 2 | `-` | `archived_generated_w3` |
| `native-raster-geometry.mjs` | 11263 | 5 | `-` | `archived_generated_w6` |
| `native-raster-image.mjs` | 20777 | 3 | `raster-image` | `archived_generated_w7` |
| `native-raster-pixels-linux.mjs` | 2651 | 2 | `-` | `archived_generated_w3` |
| `native-raster-pixels.mjs` | 19903 | 7 | `-` | `archived_generated_w6` |
| `native-raster.mjs` | 1040 | 10 | `-` | `archived_generated_w6` |
| `native-record-elf-linker-linux.mjs` | 2501 | 0 | `-` | `archived_generated_w2` |
| `native-record-emitter-linux.mjs` | 2507 | 0 | `-` | `archived_generated_w2` |
| `native-record-projector-linux.mjs` | 2531 | 0 | `-` | `archived_generated_w2` |
| `native-row-page.mjs` | 52601 | 4 | `row-page` | `archived_generated_w5` |
| `native-search-kernel.mjs` | 62871 | 3 | `-` | `archived_generated_w5` |
| `native-semantics.mjs` | 3255 | 22 | `-` | `archived_generated_w6` |
| `native-sha256.mjs` | 4932 | 4 | `sha256` | `archived_generated_w5` |
| `native-source-arithmetic.mjs` | 200396 | 1 | `-` | `archived_generated_w4` |
| `native-source-dictionary.mjs` | 4683 | 4 | `-` | `archived_generated_w5` |
| `native-source-inventory-builder-linux.mjs` | 2716 | 0 | `-` | `archived_generated_w2` |
| `native-source-inventory-resolver-linux.mjs` | 3551 | 0 | `-` | `archived_generated_w2` |
| `native-source-link.mjs` | 309342 | 1 | `-` | `archived_generated_w4` |
| `native-source-view.mjs` | 9199 | 10 | `-` | `archived_generated_w6` |
| `native-state-directory.mjs` | 2015 | 8 | `-` | `archived_generated_w6` |
| `native-storage-ownership.mjs` | 6435 | 4 | `storage-ownership` | `archived_generated_w5` |
| `native-storage-rotate.mjs` | 696 | 4 | `storage-rotate` | `archived_generated_w5` |
| `native-storage-tree.mjs` | 45163 | 4 | `storage-tree` | `archived_generated_w5` |
| `native-storage.mjs` | 8442 | 9 | `storage` | `archived_generated_w6` |
| `native-symbols.mjs` | 50427 | 1 | `-` | `archived_generated_w4` |
| `native-syntax.mjs` | 1589 | 10 | `-` | `archived_generated_w6` |
| `native-type-graph.mjs` | 9701 | 4 | `-` | `archived_generated_w5` |
| `native-types.mjs` | 1965 | 5 | `-` | `archived_generated_w5` |
| `native-unicode-nfc.mjs` | 169227 | 2 | `unicode-nfc` | `archived_generated_w4` |
| `native-unicode.mjs` | 48243 | 4 | `unicode` | `archived_generated_w5` |
| `native-utf8-source-linux.mjs` | 2876 | 2 | `-` | `archived_generated_w3` |
| `native-utf8.mjs` | 11293 | 1 | `utf8` | `archived_generated_w4` |
| `native-vector.mjs` | 831 | 12 | `-` | `archived_generated_w7` |
| `native-wire-linux.mjs` | 2945 | 0 | `wire` | `archived_generated` |
| `native-word-polynomial.mjs` | 6937 | 5 | `-` | `archived_generated_w6` |
| `native-x86-codegen.mjs` | 39769 | 2 | `-` | `archived_generated_w4` |
| `native-x86-control.mjs` | 53790 | 2 | `-` | `archived_generated_w4` |
| `native-x86-crypto.mjs` | 30679 | 3 | `-` | `archived_generated_w4` |
| `native-x86-vector.mjs` | 3423 | 3 | `-` | `archived_generated_w4` |

## Final Consolidation Note

All `21` non-runtime `*-linux.mjs` receipt files are archived under `scripts/legacy-archive/generated/` (Wave 1: 12 via `37762254`, Wave 2: 5 via `43d9cc30`, Wave 3: 4 via `238b7a48`). `integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.c` has `0` active `generated/*-linux.mjs` receipt references (`3` live `record-buffer` refs: `native-png.mjs`, `native-png-decode.mjs`, `native-raster-image.mjs`). The remaining `67` files in `src/generated/*.mjs` form the live bootstrap/runtime registry (`selfhostModules` and runtime imports).

### Wave 4 (`GS-ZERO-NODE-GENERATED-WAVE4-RETIRE`)

Archived `16` additional `src/generated/*.mjs` files (`67 -> 51`, `src_mjs` `444 -> 428`) to `scripts/legacy-archive/generated/` (including the final `2` `*-linux.mjs` receipts `native-elf-scalar-link-linux.mjs` and `native-index-search-linux.mjs`, `6` zero-static-import modules, and `8` single-caller leaf modules) with import/registry paths rewritten cleanly and `0` Node/Python runtime dependencies added.

### Wave 5 (`GS-ZERO-NODE-GENERATED-WAVE5-RETIRE`)

Archived `22` additional `src/generated/*.mjs` files (`51 -> 29`, `src_mjs` `428 -> 406`) to `scripts/legacy-archive/generated/` (all zero-gate low-fan-in crypto, storage, primary-directory, search, emitter, unicode, and type-graph leaf modules) with import/registry/test/evaluator-index paths rewritten cleanly and `0` Node/Python runtime dependencies added.

### Wave 6 (`GS-ZERO-NODE-GENERATED-WAVE6-RETIRE`)

Archived `18` additional zero-gate `src/generated/*.mjs` files (`29 -> 11`, `src_mjs` `406 -> 388`) to `scripts/legacy-archive/generated/` with all `src/`, `src/selfhost/`, `src/native-http.mjs`, feedback, `evolution-evaluator-index.json`, and `test/` paths rewritten cleanly (`0` Node/Python deps added). Only `11` gate-referenced files remain in `src/generated/`.

### Wave 7 — Final Retirement (`GS-ZERO-NODE-GENERATED-WAVE7-FINAL`)

Archived the final `11` `src/generated/*.mjs` files (`11 -> 0`, `src_mjs` `388 -> 377`) to `scripts/legacy-archive/generated/` after repointing the last `3` `record-buffer` entries in `integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.c` (`native-png.mjs`, `native-png-decode.mjs`, `native-raster-image.mjs`) and rebuilding `stdlib_targets_gate.elf` + `SHA256SUMS`. All `88` original `src/generated/*.mjs` files are now retired (`src_generated_mjs=0`).
