# `src/*.mjs` Complete Zero-Libc Replacement & Atomic Retirement Plan

- Scope: **All 374** `.mjs` files under `src/` (`355` root `src/*.mjs` + `5` `src/stdlib/*.mjs` + `14` `src/adapters/*.mjs`), excluding `src/selfhost/`.
- Machine-verifiable map: `selfhost-pure-gs/src-clusters/cutover-verifier/src_mjs_cutover_map.tsv`
- Standalone zero-libc verifier: `selfhost-pure-gs/src-clusters/cutover-verifier/gs_src_retire_check.elf` (`15,608 B`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `O_NOFOLLOW=0400000`, `env -i PATH=""`, direct `getdents64` orphan check).

## Landed Zero-Libc Replacement Matrix (6/6 Engines Built & Verified)

| Cluster | Files | Landed Zero-Libc Replacement ELF |
| --- | ---: | --- |
| `compiler_codegen_machine` | 56 | `selfhost-pure-gs/src-clusters/compiler-codegen/gs_compiler_codegen.elf` |
| `tensor_math_raster_visual` | 49 | `selfhost-pure-gs/src-clusters/tensor-visual/gs_tensor_visual_core.elf` |
| `state_journal_memory_fs` | 126 | `selfhost-pure-gs/src-clusters/state-journal-io/gs_runtime_io_journal.elf` |
| `language_proof_records_other` | 124 | `selfhost-pure-gs/src-clusters/lang-proof-records/gs_lang_proof_records.elf` |
| `stdlib_targets_5` | 5 | `integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.elf` |
| `adapters_pure_logic_14` | 14 | `integration/src-adapters-stdlib-zero-libc/adapters_pure_logic_gate.elf` |
| **Total** | **374** | **6/6 standalone zero-libc ELF64 engines on `origin/main`** |

## Remaining Blocking Reference Surfaces
Across the 374 mapped files (files can appear in multiple surfaces):
- `test/*.test.mjs`: **294** files
- `integration/native-runtime-closure/src/gs_nr_table.h`: **290** files
- `src/selfhost/bootstrap-targets.mjs`: **25** files
- `src/selfhost/modules.mjs`: **14** files
- `none` (0 hits in the 4 blocker surfaces above): **27** files (347 blocked)

## Atomic Cutover Sequence
1. **Unpin gate tables:** Update `integration/native-runtime-closure/src/gs_nr_table.h` (290 refs) and `integration/core-tests-final-closure/src/gs_closure_table.h` once owning integration siblings complete parity switchover.
2. **Retire selfhost build-graph refs:** Switch `src/selfhost/bootstrap-targets.mjs` (25 refs) and `src/selfhost/modules.mjs` (14 refs) to pure-GS/ELF targets (owned by `src/selfhost/` sibling).
3. **Retire legacy test imports:** Migrate or archive the 294 `test/*.test.mjs` references onto their zero-libc suite gates.
4. **Verify & delete:** Run `env -i PATH="" ./selfhost-pure-gs/src-clusters/cutover-verifier/gs_src_retire_check.elf --verify . selfhost-pure-gs/src-clusters/cutover-verifier/src_mjs_cutover_map.tsv`, confirm `blocked=0`, then delete all 374 `.mjs` files atomically in one commit (GitHub is the backup).
