# gs-code Staging Bundle #76

Assembled from verified standalone zero-libc pure-GS cores on `de3`:

| Stage | Source | Pure-GS `src/*.gs` | Static ELF64 `bin/*.elf` |
|-------|--------|--------------------|--------------------------|
| `next-226` | `native-motion.mjs` | `src/gs_native_motion_core.gs` (4,935 B) | `bin/gs_native_motion_core.elf` (11,440 B) |
| `next-227` | `http-shapes.mjs` | `src/gs_http_shapes_core.gs` (3,757 B) | `bin/gs_http_shapes_core.elf` (8,464 B) |
| `next-228` | `native-active-goal-index.mjs` | `src/native_active_goal_index_core.gs` (1,994 B) | `bin/native_active_goal_index_core.elf` (4,992 B) |

- Total `.elf` bytes: `24,896 B`
- Gates: `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` + `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf` (`env -i PATH=""`, zero-Python wrapper)
- Zero JS/MJS, zero `.mcpbackup`, zero libc (`INTERP=0`, `DYN_SEC=0`, `NEEDED=0`)
