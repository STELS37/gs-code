# gs-code Staging Bundle #73

Assembled from verified standalone zero-libc pure-GS cores on `de3`:

| Stage | Source | Pure-GS `src/*.gs` | Static ELF64 `bin/*.elf` |
|-------|--------|--------------------|--------------------------|
| `next-217` | `native-merge.mjs` | `src/gs_native_merge_core.gs` (1,900 B) | `bin/gs_native_merge_core.elf` (5,088 B) |
| `next-218` | `native-physical-opt.mjs` | `src/native_physical_opt_core.gs` (2,177 B) | `bin/native_physical_opt_core.elf` (5,920 B) |
| `next-219` | `behavior.mjs` | `src/gs_behavior_core.gs` (3,126 B) | `bin/gs_behavior_core.elf` (7,472 B) |

- Total `.elf` bytes: `18,480 B`
- Gates: `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` + `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf` (`env -i PATH=""`)
- Zero JS/MJS, zero `.mcpbackup`, zero libc (`INTERP=0`, `DYN_SEC=0`, `NEEDED=0`)
