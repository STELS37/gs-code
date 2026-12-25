# Legacy Convergence — Batch 43 (`b43`)

- **Base**: `origin/main` (`f2e348cb`)
- **Branch**: `feat/legacy-convergence-b43-20261225`
- **Target**: `x86_64-linux-gnu` zero-libc static ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)
- **Parity (`env -i PATH=""`)**: `GS_LC_B43_PARITY=44/44 FAIL=0`

## Modules

| Source | Binary | Size (B) | SHA256 | DET | INTERP / DYN / NEEDED |
| --- | --- | ---: | --- | --- | --- |
| `src/native-raster.mjs` | `bin/gs_native_raster.elf` | 12400 | `1dddd6cf1136dc9e7fb07f57e562fdcc66f4bfe88f11978773e9de1651793dc3` | `true` | `0 / 0 / 0` |
| `src/native-raster-pixels.mjs` | `bin/gs_native_raster_pixels.elf` | 12272 | `4d37ce5b4e81394f1eade965a8b736c43c80aef15a5bd151281230b6f583c4a2` | `true` | `0 / 0 / 0` |
| `src/native-record-buffer.mjs` | `bin/gs_native_record_buffer.elf` | 12416 | `47785c971e69e2784128d1bc232b404e5454c76f6ffa6c057df974d4cc90fad7` | `true` | `0 / 0 / 0` |

## Totals

- **Batch 43**: `3` ELF64, `37,088 B`, `44/44` parity
- **Cumulative (`b1`–`b43`)**: `129` ELF64, `1,483,640 B`, `2,019/2,019` parity
