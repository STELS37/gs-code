# gs-code Staging Bundle #79

Assembled from verified standalone zero-libc pure-GS cores on `de3`:

| Stage | Source | Pure-GS `src/*.gs` | Static ELF64 `bin/*.elf` |
|-------|--------|--------------------|--------------------------|
| `next-235` | `native-source-dictionary.mjs` | `src/gs_source_dict_core.gs` (2,452 B) | `bin/gs_source_dict_core.elf` (6,720 B) |
| `next-236` | `snapshot-access.mjs` | `src/gs_snapshot_access_core.gs` (2,350 B) | `bin/gs_snapshot_access_core.elf` (6,944 B) |
| `next-237` | `native-value-equality.mjs` | `src/gs_value_equality_core.gs` (1,491 B) | `bin/gs_value_equality_core.elf` (5,728 B) |

- Total `.elf` bytes: `19,392 B`
- Gates: `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` + `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf` (`env -i PATH=""`, zero-Python wrapper)
- Zero JS/MJS, zero `.mcpbackup`, zero libc (`INTERP=0`, `DYN_SEC=0`, `NEEDED=0`)
