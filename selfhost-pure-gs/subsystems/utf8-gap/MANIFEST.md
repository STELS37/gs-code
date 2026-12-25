# `utf8-gap` — Pure-GS Standalone Zero-Libc ELF64

Gap matrix block **#11 `native-utf8.mjs` (`11,293 B`)**, compiled directly from unmodified `src/selfhost/utf8.gs` (`4,740 B`, 26 functions, all 3 WASM entrypoints) with `selfhost-pure-gs/bin/gs_launcher_p2.elf` under `env -i PATH=""` (`--regions 2 --bool-mask 0 --geo 2048,1024,0 --region-result`). Zero edits to `src/selfhost/*.gs`.

## Binaries (`3` ELFs, `32,340 B` total, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)

| Binary | Ordinal | Scalars | Size (B) | SHA-256 |
|---|---:|---:|---:|---|
| `bin/utf8_decode.elf` | 15 | 0 | 10,329 | `2a5e1a32568cfb4c58859e89c7282fbb4cd23b3e16335d1b04ca380ee26eac3d` |
| `bin/utf8_encode.elf` | 20 | 0 | 9,312 | `8da859893e3a9bd4c4f53edbf955b45a4dbb047121896321e8a6dcf17bd16da3` |
| `bin/utf8_source_frame.elf` | 25 | 2 | 12,699 | `278360d0987e20729c023d76182cff6646a3a2035c2acaae6ac38a56625d97f3` |

## Wire ABI (`native-linux-regions-v1`)

- Input: `u64le(2048) || u64le(1024) || i64le(scalar0..S-1) || s[2048] || input[1024]` (`i32le`/`u32le` words).
- Output: `s[2048]` (`8,192 B`).

## Verification

- **Determinism**: Double-build `utf8_source_frame.elf` byte-identical (`DET=true`).
- **Differential WASM parity (`semanticHash=4ee363876601b31ddef3dddc21a2ef068f5d045babbfd77de1bf10b1933fb206`)**: `ALL_PASS=12` (`utf8_decode` valid multibyte / truncated / overlong, `utf8_encode` valid surrogate pair / lone high surrogate, `utf8_source_frame` valid packed / bad `n`, round-trip `utf8_encode(utf8_decode(sampleBytes))`).
- **Fail-closed wire guards (`utf8_source_frame.elf`)**: `empty` → `rc=2`, `short_hdr` → `rc=2`, `trunc_payload` → `rc=2`, `neg_len_huge` → `rc=3`.
- **Hygiene**: `SHA256SUMS` `3/3 OK`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
