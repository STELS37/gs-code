# `src/*.mjs` Complete Zero-Libc Replacement & Atomic Retirement Plan

- Scope: **All 374** `.mjs` files under `src/` (`355` root `src/*.mjs` + `5` `src/stdlib/*.mjs` + `14` `src/adapters/*.mjs`), excluding `src/selfhost/`.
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

## Minimal Decoupling Plan: `src/selfhost/bootstrap-targets.mjs` & `src/selfhost/modules.mjs`
1. **`src/selfhost/modules.mjs` (read-only analysis):**
   - Imports all **5** `src/stdlib/*.mjs` modules (`authentication-modules.mjs`, `wire-targets.mjs`, `compression-targets.mjs`, `png-decode-targets.mjs`, `raster-image-targets.mjs`) at lines 3–9.
   - Maps `selfhost/*.gs` sources to `../scripts/legacy-archive/generated/native-*.mjs` outputs (lines 11–31+).
   - **Minimal decouple:** Replace `output:` targets with pure-GS ELF64 outputs under `selfhost-pure-gs/` (or retire once pure-GS `gs_driver_p3.elf` owns all builds) and replace the 5 `src/stdlib/*.mjs` imports with a static manifest read.
2. **`src/selfhost/bootstrap-targets.mjs` (read-only analysis):**
   - Imports `./modules.mjs`, 4 `src/stdlib/*.mjs` target modules (lines 5–8), and 7 root `src/*.mjs` compiler modules (lines 9–17: `native-machine-linux-frontend.mjs`, `native-codegen.mjs`, `native-python-codegen.mjs`, `native-physical-buffer.mjs`, `native-record-buffer.mjs`, `native-machine-linux.mjs`, `native-language.mjs`).
   - Also imports `scripts/legacy-archive/generated/native-storage.mjs` (line 18) and emits `../scripts/legacy-archive/generated/native-*.mjs` outputs (lines 42–92+).
   - **Minimal decouple:** After `modules.mjs` switches to pure-GS/ELF targets, route `bootstrap-targets.mjs` through `gs_compiler_codegen.elf` and delete the legacy `record-buffer`/`linux-receipt` `.mjs` emitters together with `scripts/legacy-archive/generated/*.mjs`.

## Atomic Cutover Sequence
1. **Unpin gate tables:** Update `integration/native-runtime-closure/src/gs_nr_table.h` (290 refs) and `integration/core-tests-final-closure/src/gs_closure_table.h` once owning integration siblings complete parity switchover.
2. **Decouple selfhost build graph:** Execute the minimal decoupling plan for `src/selfhost/modules.mjs` and `src/selfhost/bootstrap-targets.mjs` above (with `src/selfhost/` sibling).
3. **Retire legacy test & internal imports:** Migrate or archive `test/*.test.mjs` (`294` files) and internal `src/*.mjs` / `src/adapters/*.mjs` cross-imports onto their zero-libc suite gates.
4. **Verify & delete:** Run `env -i PATH="" ./selfhost-pure-gs/src-clusters/cutover-verifier/gs_src_retire_check.elf --verify . selfhost-pure-gs/src-clusters/cutover-verifier/src_mjs_cutover_map.tsv`, confirm `blocked=0`, then delete all 374 `.mjs` files atomically in one commit (GitHub is the backup).
