# Pure-GS Staging Bundle 55 (`bundle-55`)

Target directory: `/tmp/gs-staging-src-bundle-55/` on `de3`
Compiler baseline: `stack101-s3-unblock/gen4` (`env -i PATH=""`, zero-libc static ELF64 x86-64)

## Contents

| Core | Source Staging | `.gs` Size (B) | `.gs` SHA-256 | `.elf` Size (B) | `.elf` SHA-256 |
| --- | --- | ---: | --- | ---: | --- |
| `evolution_quality_core` | `next-161` | 1824 | `a4d53942e4b0545867697d12744b5425181fa47e63979e605ea41af5ddda72e1` | 5040 | `ed6c8dc00377d36e4eedd924bd9112818ca49ecba326bc3ff96e851635a370e2` |
| `gs_material_core` | `next-162` | 2919 | `99fc72271f6856bb21dda6da69a557d4957974079053ceb753daf0f8e0e9778e` | 7136 | `c9b9bd969a57566a534695cfc65bffcac2b901a1ffa5ca960c1c6114b7a3ad51` |
| `native_theorem_pattern_core` | `next-163` | 2098 | `dca5ca72089e88e801707dc4d910e8cd8fee4562909e356b6f76a8076765e16e` | 5888 | `9a26bad5932dbfbcfc8a15ccded9f3897daeaa2149742dd26f2fa1f4b98120be` |

Totals: `.gs` = `6841 B`, `.elf` = `18064 B` (`3/3` zero-libc static ELF64, `INTERP=0`, `NEEDED=0`, `DYN_SEC=0`).

## Verification

- `env -i PATH="" /tmp/gs-staging-src-bundle-55/verify_all_3.sh`
- `sha256sum -c SHA256SUMS` (`8/8 OK`)
- Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
