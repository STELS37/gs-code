# gs-code Staging Bundle #70

Assembled from verified standalone zero-libc pure-GS cores on `de3`:

| Stage | Source | Pure-GS `src/*.gs` | Static ELF64 `bin/*.elf` |
|-------|--------|--------------------|--------------------------|
| `next-208` | `native-tensor-llm.mjs` | `src/gs_tensor_llm_core.gs` (2,374 B) | `bin/gs_tensor_llm_core.elf` (6,992 B) |
| `next-209` | `native-machine-riscv-verify.mjs` | `src/native_machine_riscv_verify_core.gs` (2,793 B) | `bin/native_machine_riscv_verify_core.elf` (8,784 B) |
| `next-210` | `native-raster-geometry.mjs` | `src/gs_raster_geometry_core.gs` (3,076 B) | `bin/gs_raster_geometry_core.elf` (8,896 B) |

- Total `.elf` bytes: `24,672 B`
- Gates: `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` + `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf` (`env -i PATH=""`)
- Zero JS/MJS, zero `.mcpbackup`, zero libc (`INTERP=0`, `DYN_SEC=0`, `NEEDED=0`)
