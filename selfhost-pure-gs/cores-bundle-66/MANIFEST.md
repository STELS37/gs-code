# gs-code Staging Bundle #66

Assembled from verified standalone zero-libc pure-GS cores on `de3`:

| Stage | Source | Pure-GS `src/*.gs` | Static ELF64 `bin/*.elf` |
|-------|--------|--------------------|--------------------------|
| `next-196` | `native-raster-image.mjs` | `src/native_raster_image_core.gs` (3,405 B) | `bin/native_raster_image_core.elf` (9,776 B) |
| `next-197` | `native-machine-linux.mjs` | `src/gs_machine_linux_core.gs` (3,493 B) | `bin/gs_machine_linux_core.elf` (8,816 B) |
| `next-198` | `native-machine-quotient.mjs` | `src/gs_machine_quotient_core.gs` (6,022 B) | `bin/gs_machine_quotient_core.elf` (18,880 B) |

- Total `.elf` bytes: `37,472 B`
- Gates: `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` + `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf` (`env -i PATH=""`)
- Zero JS/MJS, zero `.mcpbackup`, zero libc (`INTERP=0`, `DYN_SEC=0`, `NEEDED=0`)
