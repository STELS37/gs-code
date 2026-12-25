# Subsystem: `mlkem-polynomial` (FIPS 203 Ring Arithmetic)

Standalone zero-libc ELF64 binaries compiled from unmodified `src/selfhost/mlkem-polynomial.gs` (`10,639 B`, 48 functions, ring $Z_q[X]/(X^{256}+1)$, $q=3329$) via `gs_launcher_p2.elf`.

## Binaries (`41,627 B` total, 8 ELF64s)

| Binary | Entry (ord) | Size | Flags | SHA-256 |
|---|---|---:|---|---|
| `bin/mlkem_forward.elf` | `mlkem_forward` (`13`) | `6,034 B` | `--regions 1 --scalars 0 --geo 2048,0,0 --region-result` | `827eb4a8bb93463d971e90fbd146f47400b1ebd331436393fe8ea9472860377d` |
| `bin/mlkem_inverse.elf` | `mlkem_inverse` (`21`) | `6,580 B` | `--regions 1 --scalars 0 --geo 2048,0,0 --region-result` | `2b562598b12569fe019afdd71da786eac7af3901094a4e26d2b4dbee2658959a` |
| `bin/mlkem_multiply.elf` | `mlkem_multiply` (`26`) | `11,954 B` | `--regions 1 --scalars 0 --geo 2048,0,0 --region-result` | `85da2ab183a4c9ca7f2e22d36202b8e8cbe4b5c66d628dc777913b03b568bb0a` |
| `bin/mlkem_poly_add.elf` | `mlkem_poly_add` (`29`) | `2,643 B` | `--regions 1 --scalars 0 --geo 2048,0,0 --region-result` | `67304419f5c42edee25e090a8e6c433b6390e22e710c77ecb2155200e847a867` |
| `bin/mlkem_poly_sub.elf` | `mlkem_poly_sub` (`30`) | `2,684 B` | `--regions 1 --scalars 0 --geo 2048,0,0 --region-result` | `d3fcc3b73fa4307666afab4eea0ace2bccfdedd02966419e879a98cf8ab66f3b` |
| `bin/mlkem_compress_poly.elf` | `mlkem_compress_poly` (`36`) | `3,149 B` | `--regions 1 --scalars 1 --geo 2048,0,0 --region-result` | `b2fabd281754e2256ddf26cf0fbbd7ccc9cfa82f2c302637f084fc86b589468e` |
| `bin/mlkem_decompress_poly.elf` | `mlkem_decompress_poly` (`37`) | `2,440 B` | `--regions 1 --scalars 1 --geo 2048,0,0 --region-result` | `e71efea4b1879f8ba8680f857ed349b95f39ad6c8de6ac69cfabaab8ce6634ee` |
| `bin/mlkem_dot.elf` | `mlkem_dot` (`47`) | `6,143 B` | `--regions 1 --scalars 1 --geo 2048,0,0 --region-result` | `7b39c0063d7b1539b3fb7accf26155bfebf39ff9a7c07131174bb3c5ee20d704` |

## Verification & Hardening

- **Parity & Algebraic Identities**: **`27/27 PASS`** (`mlkem_poly_add`, `mlkem_poly_sub`, `INTT(NTT(a1)) == a1 mod 3329`, `mlkem_multiply` vs schoolbook in $Z_q[X]/(X^{256}+1)$, `mlkem_compress_poly`/`mlkem_decompress_poly` for `bits ∈ {1,4,10}`, `mlkem_dot` linearity for `count=2`, `p50=1.70ms`).
- **Determinism**: `DET=true` (`8/8` identical double-run SHA-256 outputs under `env -i PATH=""`).
- **Fail-closed negative guards**: `8/8 PASS` (empty and truncated headers return `rc=2`).
- **ELF64 Hardening**: `INTERP=0 DYN_SEC=0 NEEDED=0` on all 8 binaries.
