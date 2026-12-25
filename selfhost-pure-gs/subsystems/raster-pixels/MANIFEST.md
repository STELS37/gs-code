# `raster-pixels` — Pure-GS Standalone Zero-Libc ELF64

Gap matrix block **#12 `native-raster-pixels.mjs` (`19,903 B`)**, compiled directly from unmodified `src/selfhost/raster-pixels.gs` (`8,266 B`, 37 functions, all 9 WASM entrypoints) with `selfhost-pure-gs/bin/gs_launcher_p2.elf` under `env -i PATH=""` (`--bool-mask 0 --region-result`). Zero edits to `src/selfhost/*.gs`.

## Binaries (`9` ELFs, `69,038 B` total, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)

| Binary | Ord / Regs / Scalars | Geometry | Size (B) | SHA-256 |
|---|---|---|---:|---|
| `bin/rp_fill.elf` | `5` / `1` / `3` | `512,0,0` | 2,053 | `cd4b2515e3b6f0355ba46b4ce4c55731e1cd1fef3692305828e8be2572a2e3ae` |
| `bin/rp_tables.elf` | `9` / `2` / `2` | `512,1024,0` | 3,874 | `09132da3d0abd124a6ae870dad71c252016d542d50782ed4a9e3eaf383f3600b` |
| `bin/rp_gradient.elf` | `11` / `3` / `3` | `512,512,256` | 4,503 | `9e8b3c8a4b5b9d5a23819371c410ab41c21149e51b8ecd8b1658ba3382d9b3a4` |
| `bin/rp_threshold.elf` | `16` / `3` / `3` | `512,1024,256` | 5,396 | `1e7e174f3e068aaf508e3208914c0e8aa1ac2443d10106ec85466da78ea3f3fa` |
| `bin/rp_resolve.elf` | `23` / `1` / `2` | `512,0,0` | 5,933 | `be297a5c6cbc1826ea95b500f74feaa1feafb85135442dc3c4babc501f994a92` |
| `bin/rp_program.elf` | `29` / `2` / `1` | `512,512,0` | 17,911 | `a5783848bc274842cb22d6a81e24bd0bbb45a4479f559f873fc6113b223bdf99` |
| `bin/rp_tile.elf` | `30` / `2` / `3` | `512,512,0` | 22,420 | `84c70811f53b683c3848666d1fcf45d59fcbf21e3b20cb7b1fd65811d57547d8` |
| `bin/rp_phase_row.elf` | `34` / `1` / `5` | `512,0,0` | 3,352 | `8f0babfe95291f0be7353eba233a9b2c908dd450c2dd3891f807e795f4c8a186` |
| `bin/rp_ramp.elf` | `36` / `1` / `2` | `512,0,0` | 3,596 | `daef2b4a6dcae81b746abd27d5e911c7bad5e7b2472487dda381df0d04c1966f` |

## Verification

- **Determinism**: Double-build `rp_tile.elf` byte-identical (`DET=true`).
- **Differential WASM parity (`semanticHash=9fb88635f3aadc89d6a5639443b0f525e0f36ce872576736302926a35c8455e5`)**: `ALL_PASS=14` covering all 9 entrypoints (`rp_fill`, `rp_ramp`, `rp_phase_row`, `rp_resolve`, `rp_tables`, `rp_gradient`, `rp_threshold` with `tbl` alpha `<=127` matching unmodified `ints_set` signed-`i32` bounds, `rp_program` fill+gradient, `rp_program` invalid op fail-closed, `rp_tile` fill+gradient+2×2 resolve).
- **Fail-closed wire guards (`rp_tile.elf`)**: `empty` → `rc=2`, `short_hdr` → `rc=2`, `trunc_payload` → `rc=2`, `neg_len_huge` → `rc=3`.
- **Hygiene**: `SHA256SUMS` `9/9 OK`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
