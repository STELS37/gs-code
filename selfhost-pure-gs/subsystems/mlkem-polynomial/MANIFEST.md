# `mlkem-polynomial` — Pure-GS Standalone Zero-Libc ELF64

Gap matrix block **#10 `native-mlkem-polynomial.mjs` (`13,262 B`)**, compiled directly from unmodified `src/selfhost/mlkem-polynomial.gs` (`10,639 B`, 48 functions, FIPS 203 ML-KEM ring `Z_q[X]/(X^256+1)`, `q=3329`) with `selfhost-pure-gs/bin/gs_launcher_p2.elf` under `env -i PATH=""` (`--regions 1 --bool-mask 0 --geo 2048,0,0 --region-result`). Zero edits to `src/selfhost/*.gs`.

## Binaries (`9` ELFs, `45,936 B` total, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)

| Binary | Ordinal | Scalars | Size (B) | SHA-256 |
|---|---:|---:|---:|---|
| `bin/mlkem_forward.elf` | 13 | 0 | 6,034 | `827eb4a8bb93463d971e90fbd146f47400b1ebd331436393fe8ea9472860377d` |
| `bin/mlkem_inverse.elf` | 21 | 0 | 6,580 | `2b562598b12569fe019afdd71da786eac7af3901094a4e26d2b4dbee2658959a` |
| `bin/mlkem_multiply.elf` | 26 | 0 | 11,954 | `85da2ab183a4c9ca7f2e22d36202b8e8cbe4b5c66d628dc777913b03b568bb0a` |
| `bin/mlkem_poly_add.elf` | 29 | 0 | 2,643 | `67304419f5c42edee25e090a8e6c433b6390e22e710c77ecb2155200e847a867` |
| `bin/mlkem_poly_sub.elf` | 30 | 0 | 2,684 | `d3fcc3b73fa4307666afab4eea0ace2bccfdedd02966419e879a98cf8ab66f3b` |
| `bin/mlkem_compress_poly.elf` | 36 | 1 | 3,149 | `b2fabd281754e2256ddf26cf0fbbd7ccc9cfa82f2c302637f084fc86b589468e` |
| `bin/mlkem_decompress_poly.elf` | 37 | 1 | 2,440 | `e71efea4b1879f8ba8680f857ed349b95f39ad6c8de6ac69cfabaab8ce6634ee` |
| `bin/mlkem_noise.elf` | 41 | 1 | 4,309 | `e1692716df1e521ca0e4cbb4189af1c50c93f0838b7e7bb551ae541c035191b6` |
| `bin/mlkem_dot.elf` | 47 | 1 | 6,143 | `7b39c0063d7b1539b3fb7accf26155bfebf39ff9a7c07131174bb3c5ee20d704` |

## Wire ABI (`native-linux-regions-v1`)

- Input: `u64le(2048) || i64le(scalar0..S-1) || s[2048]` (`i32le`/`u32le` words).
- Layout: `A[0..255]`, `B[256..511]`, `zeta[512..639]` (powers of `17` mod `3329` in 7-bit-reversed order), `gamma[640..767]`; for `mlkem_dot(s, count)` (`count <= 2`), packed operand vectors at `768+256*col` and `768+256*(count+col)`.
- Output: `s[2048]` (`8,192 B`).

## Verification

- **Determinism**: Double-build `mlkem_multiply.elf` byte-identical (`DET=true`).
- **Differential WASM parity (`semanticHash=b78e98e45caab534f5741b5d26d5e216a8f29c4cfe5070cb8b371fb7f2508de8`)**: `ALL_PASS=18` (`poly_add`, `poly_sub`, `poly_sub(poly_add(a,b),b)==a`, `forward`, `inverse`, `INTT(NTT(a))==a mod 3329`, `multiply`, `compress_poly`/`decompress_poly` for `bits=4,10`, `noise` for `eta=2,3`, `dot` for `count=2`).
- **Fail-closed wire guards (`mlkem_multiply.elf`)**: `empty` → `rc=2`, `short_hdr` → `rc=2`, `trunc_payload` → `rc=2`, `neg_len_huge` → `rc=3`.
- **Hygiene**: `SHA256SUMS` `9/9 OK`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
