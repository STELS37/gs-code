# Subsystem: `raster-geometry` (Gap Matrix Block #14)

Standalone zero-libc x86-64 ELF64 binary covering the single WASM entrypoint of `src/generated/native-raster-geometry.mjs` (`11,263 B`, `semanticHash=f1064cec7ac051a3098d594173a8c3f3ee3f02b2ebc0d2720f65f0ff2f81feff`), built from unmodified `src/selfhost/raster-geometry.gs` (`7,021 B`) via `selfhost-pure-gs/bin/gs_launcher_p2.elf` (`env -i PATH=""`).

## Binary (`native-linux-regions-v1` wire ABI)

| Binary | Entrypoint | Ordinal | Regions | Scalars | Geo | Size (B) | SHA-256 |
|---|---|---:|---:|---:|---|---:|---|
| `bin/rg_mask_band.elf` | `rg_mask_band` | 13 | 2 | 11 | `5121,4096,0` | 36,603 | `7f6816836c09ef7fbc86fd3aecd20e8027f3ada91f7caec698498d47da034ef7` |

Total: **1 ELF, 36,603 B**. Verified `INTERP=0 DYN_SEC=0 NEEDED=0`, `DET=true`, `SHA256SUMS 1/1 OK`.

## Verification Summary

- Differential WASM parity (`src/generated/native-raster-geometry.mjs`, `u16` biased signed-24 fixed-point coords):
  - `empty_n0` (`nz=0/16`)
  - `evenodd_square_tri` (`nz=22/48`)
  - `evenodd_clipped` (`nz=18/48`)
  - `nonzero_nested_squares` (`nz=24/48`)
  - `nonzero_clipped` (`nz=18/48`)
  - `multiseg_2x8` (`nz=40/64`)
- Negative wire checks (`rg_mask_band.elf`): `empty` (`rc=2`), `short_hdr` (`rc=2`), `trunc_payload` (`rc=2`), `neg_len_huge` (`rc=3`)
- `ALL_PASS=10`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
