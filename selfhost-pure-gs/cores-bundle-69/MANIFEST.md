# gs-code Staging Bundle #69

Assembled from verified standalone zero-libc pure-GS cores on `de3`:

| Stage | Source | Pure-GS `src/*.gs` | Static ELF64 `bin/*.elf` |
|-------|--------|--------------------|--------------------------|
| `next-205` | `native-tensor-row-reuse.mjs` | `src/gs_tensor_row_reuse_core.gs` (3,217 B) | `bin/gs_tensor_row_reuse_core.elf` (9,936 B) |
| `next-206` | `native-machine-linux-publication.mjs` | `src/native_machine_linux_publication_core.gs` (1,852 B) | `bin/native_machine_linux_publication_core.elf` (6,192 B) |
| `next-207` | `fragment-routing.mjs` | `src/gs_fragment_routing_core.gs` (3,374 B) | `bin/gs_fragment_routing_core.elf` (8,416 B) |

- Total `.elf` bytes: `24,544 B`
- Gates: `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` + `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf` (`env -i PATH=""`)
- Zero JS/MJS, zero `.mcpbackup`, zero libc (`INTERP=0`, `DYN_SEC=0`, `NEEDED=0`)
