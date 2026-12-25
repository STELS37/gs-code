# `src/*.mjs` Complete Zero-Libc Replacement & Atomic Retirement Plan

- Scope: **370 remaining** `.mjs` files under `src/` (`355` root `src/*.mjs` + `1` `src/stdlib/authentication-modules.mjs` + `14` `src/adapters/*.mjs`, down from `374` after retiring 4/5 `src/stdlib/*.mjs`), excluding `src/selfhost/`.
- Machine-verifiable map: `selfhost-pure-gs/src-clusters/cutover-verifier/src_mjs_cutover_map.tsv`
- Standalone zero-libc verifier: `selfhost-pure-gs/src-clusters/cutover-verifier/gs_src_retire_check.elf` (`15,608 B`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `O_NOFOLLOW=0400000`, `env -i PATH=""`, direct `getdents64` orphan check).

## Landed Zero-Libc Replacement Matrix (6/6 Engines Built & Verified)

| Cluster | Files | Landed Zero-Libc Replacement ELF |
| --- | ---: | --- |
| `compiler_codegen_machine` | 56 | `selfhost-pure-gs/src-clusters/compiler-codegen/gs_compiler_codegen.elf` |
| `tensor_math_raster_visual` | 49 | `selfhost-pure-gs/src-clusters/tensor-visual/gs_tensor_visual_core.elf` |
| `state_journal_memory_fs` | 126 | `selfhost-pure-gs/src-clusters/runtime-io-journal/gs_runtime_io_journal.elf` |
| `language_proof_records_other` | 124 | `selfhost-pure-gs/src-clusters/lang-proof-records/gs_lang_proof_records.elf` |
| `stdlib_targets_5` | 5 | `integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.elf` |
| `adapters_pure_logic_14` | 14 | `integration/src-adapters-stdlib-zero-libc/adapters_pure_logic_gate.elf` |
| **Total** | **374** | **6/6 standalone zero-libc ELF64 engines on `origin/main`** |

## First-Wave Unblocked Audit (`27` Candidates)
Deep whole-repo `git grep` verification (excluding `.md`, `.tsv`, `docs/`, `evolution/reports/`, and comments) proved **`0/27` safe to delete right now** (`374/374` blocked, `0` unblocked):
- All 27 previously `blockers=none` rows still have active code/import/gate callers in `src/*.mjs` (`mcp-stdio.mjs`, `cli.mjs`, `evolution.mjs`, `snapshot-store.mjs`, `agent-mcp.mjs`, `graph.mjs`, `migration-elf-scanner.mjs`, `evolution-evaluator-identity.mjs`, `agent-index.mjs`), `src/adapters/*.mjs` (`typescript.mjs`, `typescript-cache.mjs`, `typescript-lexical.mjs`), `integration/http/verify.mjs` (`zero-dep-ts-cjs.mjs`), or `selfhost-pure-gs/legacy-convergence/b6/src/gs_capture_receipt.s`.
- All 27 rows in `src_mjs_cutover_map.tsv` have been updated with their true live caller tags (`UPDATED_NONE_ROWS=27 STILL_NONE=0 TOTAL=374`). Zero files were deleted to avoid breaking live imports.

## Decoupling Status: `src/selfhost/modules.mjs` & `src/selfhost/bootstrap-targets.mjs`
1. **`src/selfhost/modules.mjs` — `src/stdlib/*.mjs` imports DECOUPLED (`0/5` remaining):**
   - Extracted pure declarative JSON metadata for all 5 `src/stdlib/*.mjs` modules (`authentication-modules.mjs`, `wire-targets.mjs`, `compression-targets.mjs`, `png-decode-targets.mjs`, `raster-image-targets.mjs`) into `src/selfhost/stdlib-targets-manifest.json` (`953` lines, `20 KB`, deep-frozen on load).
   - Replaced all 5 `../stdlib/*.mjs` imports in `src/selfhost/modules.mjs` with `stdlib-targets-manifest.json` and re-exported `rasterImageBootstrapTargets`, `pngDecodeBootstrapTargets`, `compressionBootstrapTargets`, `wireBootstrapTargets`.
   - `export const selfhostModules=Object.freeze([` kept verbatim for `test/native-proof-cache.test.mjs`.
   - Remaining work: switch `selfhostModules` `output:` targets once `gs_driver_p3.elf` owns all builds and legacy `scripts/legacy-archive/generated/native-*.mjs` (`88` files, `0` with zero callers outside `modules.mjs`/`bootstrap-targets.mjs`) are retired.
2. **`src/selfhost/bootstrap-targets.mjs` — `src/stdlib/*.mjs` imports DECOUPLED (`0/4` remaining):**
   - Replaced all 4 `../stdlib/*.mjs` imports with re-exports from `./modules.mjs` (backed by `stdlib-targets-manifest.json`).
   - Verified `POST_DECOUPLE_PARITY=PASS` (`bootstrapTargetsCount=119`, `selfhostModulesCount=29`, `projectTargetsCount=37`, all 4 stdlib target arrays byte-identical to prior JS modules).
   - All 5 `src/stdlib/*.mjs` rows in `src_mjs_cutover_map.tsv` now have **zero non-test blockers** (only `test/*.test.mjs`).
   - Remaining work: route the 7 compiler `.mjs` imports (`native-machine-linux-frontend.mjs`, `native-codegen.mjs`, `native-python-codegen.mjs`, `native-physical-buffer.mjs`, `native-record-buffer.mjs`, `native-machine-linux.mjs`, `native-language.mjs`) and `scripts/legacy-archive/generated/native-storage.mjs` through `gs_compiler_codegen.elf`.

## Retired `src/stdlib/*.mjs` (`4/5` Deleted, `1` Fenced)
- All 7 `test/*.test.mjs` callers (`native-authentication-modules`, `native-http-codec`, `native-png-decode`, `native-png`, `native-raster-image`, `native-wire-bootstrap`, `native-wire`) decoupled onto `src/selfhost/modules.mjs` (backed by deep-frozen `src/selfhost/stdlib-targets-manifest.json`, 29 keys).
- **Deleted (0 callers):** `src/stdlib/compression-targets.mjs`, `src/stdlib/png-decode-targets.mjs`, `src/stdlib/raster-image-targets.mjs`, `src/stdlib/wire-targets.mjs`.
- **Remaining (1 fenced caller):** `src/stdlib/authentication-modules.mjs` is still imported by `scripts/legacy-archive/build-native-scram.mjs:11` (under fenced `scripts/`).

## Next Cleanest Cluster Audit: `src/adapters/*.mjs` (`14` files)
- Zero test-only blockers; the entire `src/adapters/` subtree funnels through **4 root hubs**:
  - `src/adapters/typescript-cache.mjs`, `typescript-diagnostics.mjs`, `typescript-flow.mjs`, `typescript-fragments.mjs`, `typescript-http.mjs`, `typescript-zero-provider.mjs` → **`src/adapters/typescript.mjs`** (plus `typescript-lexical.mjs` / `typescript-cache.mjs`).
  - `src/adapters/python-migration.mjs` & `typescript-migration.mjs` → **`src/migration.mjs`**, `src/migration-elf-scanner.mjs`, `src/migration-native-elf.mjs`.
  - `src/adapters/python.mjs` → **`src/graph.mjs`**.

## Atomic Cutover Sequence
1. **Unpin gate tables:** Update `integration/native-runtime-closure/src/gs_nr_table.h` (290 refs) and `integration/core-tests-final-closure/src/gs_closure_table.h` once owning integration siblings complete parity switchover.
2. **Decouple selfhost build graph:** Execute the minimal decoupling plan for `src/selfhost/modules.mjs` and `src/selfhost/bootstrap-targets.mjs` above (with `src/selfhost/` sibling).
3. **Retire legacy test & internal imports:** Migrate or archive `test/*.test.mjs` (`294` files) and internal `src/*.mjs` / `src/adapters/*.mjs` cross-imports onto their zero-libc suite gates.
4. **Verify & delete:** Run `env -i PATH="" ./selfhost-pure-gs/src-clusters/cutover-verifier/gs_src_retire_check.elf --verify . selfhost-pure-gs/src-clusters/cutover-verifier/src_mjs_cutover_map.tsv`, confirm `blocked=0`, then delete all 374 `.mjs` files atomically in one commit (GitHub is the backup).
