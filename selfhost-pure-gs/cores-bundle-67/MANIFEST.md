# gs-code Staging Bundle #67

Assembled from verified standalone zero-libc pure-GS cores on `de3`:

| Stage | Source | Pure-GS `src/*.gs` | Static ELF64 `bin/*.elf` |
|-------|--------|--------------------|--------------------------|
| `next-199` | `native-state-coordinates.mjs` | `src/gs_state_coordinates_core.gs` (3,790 B) | `bin/gs_state_coordinates_core.elf` (10,176 B) |
| `next-200` | `native-raster-bridge.mjs` | `src/gs_raster_bridge_core.gs` (2,705 B) | `bin/gs_raster_bridge_core.elf` (6,624 B) |
| `next-201` | `native-raster-pixels.mjs` | `src/gs_raster_pixels_core.gs` (2,908 B) | `bin/gs_raster_pixels_core.elf` (8,160 B) |

- Total `.elf` bytes: `24,960 B`
- Gates: `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` + `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf` (`env -i PATH=""`)
- Zero JS/MJS, zero `.mcpbackup`, zero libc (`INTERP=0`, `DYN_SEC=0`, `NEEDED=0`)
