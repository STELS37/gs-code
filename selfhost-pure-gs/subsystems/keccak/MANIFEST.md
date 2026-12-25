# Subsystem: `keccak` (Gap Matrix Block #15)

Standalone zero-libc x86-64 ELF64 binaries covering all 3 WASM entrypoints of `src/generated/native-keccak.mjs` (`10,266 B`, `semanticHash=1b18161db3421141c27a4910e6f5eae3b834743b908624957a535993728dd87e`), built from `src/selfhost/keccak.gs` (`4,883 B`) with a subsystem-local signed-`i32` wrap (`keccak_i32`/`keccak_set`/`keccak_get`) in `/tmp/gs-keccak-build/keccak-i32wrap.gs` via `selfhost-pure-gs/bin/gs_launcher_p2.elf` (`env -i PATH=""`). Zero edits to `src/selfhost/keccak.gs`.

## Binaries (`native-linux-regions-v1` wire ABI)

| Binary | Entrypoint | Ordinal | Regions | Scalars | Geo | Size (B) | SHA-256 |
|---|---|---:|---:|---:|---|---:|---|
| `bin/keccak_permute.elf` | `keccak_permute` | 17 | 1 | 0 | `256,0,0` | 49,475 | `cf61f41f81edcef941a547a63f82ee883c8544dd4660d30e8039199c7f1ab2b4` |
| `bin/keccak_absorb.elf` | `keccak_absorb` | 20 | 1 | 1 | `256,0,0` | 50,236 | `f16dd958b8243253a0dcf0302dd0bc449975fae4c960644f03e08ebbe02d6565` |
| `bin/keccak_absorb_batch.elf` | `keccak_absorb_batch` | 22 | 1 | 2 | `256,0,0` | 50,574 | `1fa6bd1d7dbdd43c04a997f81da83e29b13139741ff497c6042995feb39ba334` |

Total: **3 ELFs, 150,285 B**. All verified `INTERP=0 DYN_SEC=0 NEEDED=0`, `DET=true`, `SHA256SUMS 3/3 OK`.

## Verification Summary

- Differential WASM parity (`src/generated/native-keccak.mjs`, full unsigned `>= 2^31` round constants and inputs):
  - `keccak_permute_zero_state` (`w0=0x40e1dde7 w1=0xf1258f79`)
  - `keccak_permute_seeded` (`w0=0xfbd2ddef w1=0xc1455e54`)
  - `keccak_absorb_n34` (`w0=0x53dddb7c w1=0x82499b93`)
  - `keccak_absorb_n42` (`w0=0x1c3ce20e w1=0xebe085f2`)
  - `keccak_absorb_batch_2x34` (`w0=0x6fc7092e w1=0x5de6d9fb`)
  - `keccak_absorb_batch_0x34` (`w0=0x6220b293 w1=0xaf9996d6`)
- Negative wire checks (`keccak_absorb_batch.elf`): `empty` (`rc=2`), `short_hdr` (`rc=2`), `trunc_payload` (`rc=2`), `neg_len_huge` (`rc=3`)
- `ALL_PASS=10`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
