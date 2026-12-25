# gs-code Staging Bundle #72

Assembled from verified standalone zero-libc pure-GS cores on `de3`:

| Stage | Source | Pure-GS `src/*.gs` | Static ELF64 `bin/*.elf` |
|-------|--------|--------------------|--------------------------|
| `next-214` | `native-tensor-decoder-mcp.mjs` | `src/gs_tensor_decoder_mcp_core.gs` (2,156 B) | `bin/gs_tensor_decoder_mcp_core.elf` (6,928 B) |
| `next-215` | `native-layout.mjs` | `src/native_layout_core.gs` (3,917 B) | `bin/native_layout_core.elf` (8,224 B) |
| `next-216` | `native-repair-command.mjs` | `src/gs_repair_command_core.gs` (2,837 B) | `bin/gs_repair_command_core.elf` (7,232 B) |

- Total `.elf` bytes: `22,384 B`
- Gates: `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` + `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf` (`env -i PATH=""`)
- Zero JS/MJS, zero `.mcpbackup`, zero libc (`INTERP=0`, `DYN_SEC=0`, `NEEDED=0`)
