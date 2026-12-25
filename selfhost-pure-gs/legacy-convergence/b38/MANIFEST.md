# Legacy Convergence — Batch 38 (`b38`)

- **Base**: `origin/main` (`6b23eb0c`)
- **Branch**: `feat/legacy-convergence-b38-20261225`
- **Target**: `x86_64-linux-gnu` zero-libc static ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)
- **Parity (`env -i PATH=""`)**: `GS_LC_B38_PARITY=52/52 FAIL=0`

## Modules

| Source | Binary | Size (B) | SHA256 | DET | INTERP / DYN / NEEDED |
| --- | --- | ---: | --- | --- | --- |
| `src/native-motion.mjs` | `bin/gs_native_motion.elf` | 12904 | `c8c40c82be0c36503f48d6c25ec6fa7250b4b8dda028f501645a0813c7230c4c` | `true` | `0 / 0 / 0` |
| `src/native-ordered-page.mjs` | `bin/gs_native_ordered_page.elf` | 12560 | `f1f40d31a68fcc172e346920567779814d1a403c9305de690edbe7f7c82918e9` | `true` | `0 / 0 / 0` |
| `src/native-owned-sequence.mjs` | `bin/gs_native_owned_sequence.elf` | 13312 | `7cd86d4632d50c8101094afcdc92446d2dc43c23e59bb34ee3c33ef1a473a560` | `true` | `0 / 0 / 0` |

## Totals

- **Batch 38**: `3` ELF64, `38,776 B`, `52/52` parity
- **Cumulative (`b1`–`b38`)**: `114` ELF64, `1,291,016 B`, `1,790/1,790` parity
