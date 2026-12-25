# gs-code Staging Bundle #7 (Pure-GS Zero-Libc Cores)

- **Bundle dir**: `/tmp/gs-staging-src-bundle-7/`
- **Host**: `de3`
- **Compiler**: `stack101-s3-unblock/gen4` (static ELF64, x86-64, zero-libc, `INTERP=0`, `DYNAMIC=0`)
- **Total ELF64 size**: `21,428 B` (3 binaries)
- **Total GS source size**: `7,432 B` (3 sources)
- **JS/MJS count**: `0`
- **MCP backup count**: `0`

## Included Cores

| Core | Source Module | ELF64 (`bin/`) | Size (B) | SHA-256 (ELF64) | GS Source (`src/`) | Size (B) | SHA-256 (GS) | Parity | Cold Speedup |
| --- | --- | --- | ---: | --- | --- | ---: | --- | --- | --- |
| `native_program_index_core` | `src/native-program-index.mjs` (110,310 B) | `bin/native_program_index_core.elf` | 9,392 | `e799cfea00a06f355dacdc50a63e1ec0e05a610f1189350dfd725c65f15927e9` | `src/native_program_index_core.gs` | 3,507 | `6c7ebf3121c2605938cf7bafbfcbf3faa49e43646a360a4e68afad364719a6e2` | `79/79` | `46.66×` |
| `gs_record_vm_core` | `src/native-record-vector-machine.mjs` (54,964 B) | `bin/gs_record_vm_core.elf` | 7,092 | `ced7d98c2b37688dc2b93bf783dd30b04093e3c90df61a6651bdc49dd6cd857d` | `src/gs_record_vm_core.gs` | 1,912 | `b3ebfc8204862e71bbda5cb1ce8b69066c1a0f320222653f65ed27bb80ebae58` | `42/42_PASS` | `17.18×` |
| `native_storage_lifetime_core` | `src/native-storage-lifetime.mjs` (52,222 B) | `bin/native_storage_lifetime_core.elf` | 4,944 | `fa153c037324369a02f131f740af2ecaef025a59db3b41d1cfa7c0b410ddd7f7` | `src/native_storage_lifetime_core.gs` | 2,013 | `24abd9690447150251690b51a7ad788dd17f0b0570af8e30c5256e1b820bc002` | `58/58` | `43.03×` |

## ABIs

- `bin/native_program_index_core.elf`: stdin `8 × u64le` (`64 B`: `mode, s1..s7`) → stdout `i64le` (`8 B`). Modes `0..8`: object/recovered ordinal, `batchRadix`, `pageOf`/`offsetOf`, hash-table slot/advance/shouldGrow, tuple width/cell validation, location set transition, appendSharedGate, shared codec constants/bounds.
- `bin/gs_record_vm_core.elf`: stdin `u64le(16) + 16 × i32le` (`72 B`) → stdout `i64le` (`8 B`). Pure-GS record-VM bounds, count/work checks, and interval ops (`vm_range_add`, `vm_range_sub`, `vm_range_mul`, `vm_range_if`).
- `bin/native_storage_lifetime_core.elf`: stdin `8 × u64le` (`64 B`: `mode, s1..s7`) → stdout `i64le` (`8 B`). Modes `0..8`: `intersects`, `compareSign`, `storageFits`, `aligned`, `freeExtentPromoteDemote`, `storageBranchRequirement`, `summarySlot`, `validateArenaParams`, lifetime/AVL constants.

## Source Staging Directories (Preserved)

- `/tmp/gs-staging-src-prog-index/`
- `/tmp/gs-staging-src-next-6/`
- `/tmp/gs-staging-src-storage-life/`
