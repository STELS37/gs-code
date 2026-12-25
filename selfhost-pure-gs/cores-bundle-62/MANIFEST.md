# Pure-GS Staging Bundle 62 (`bundle-62`)

Target directory: `/tmp/gs-staging-src-bundle-62/` on `de3`
Compiler baseline: `stack101-s3-unblock/gen4` (`env -i PATH=""`, zero-libc static ELF64 x86-64)

## Contents

| Core | Source Staging | `.gs` Size (B) | `.gs` SHA-256 | `.elf` Size (B) | `.elf` SHA-256 |
| --- | --- | ---: | --- | ---: | --- |
| `gs_tensor_causal_conv_core` | `next-183` | 1949 | `ccbbc99e364c51966f7b0611efc2cb5b94250e802125c08ea260b766087196d0` | 5504 | `7553cf2d3d988b339ad17a8ace5d97bf32ec390705dabd89eabd0357e8c17a93` |
| `gs_theorem_canonical_core` | `next-184` | 1846 | `96578ef2770e52428f184157d50147ad090ecd5deb80d8ec2e97eacab40d6550` | 5296 | `1d5d24f1f8456149368239bc3f5e14257224a98db81c066fa69fece2dc94c563` |
| `native_tensor_moe_gguf_core` | `next-185` | 1884 | `396f4b543774124f452f2e55e21c0c748a8c4f54f72fc6c52d26f8a9104191e6` | 4768 | `26db89d79576cce1ed697ccc67980c2cb25e8c7acb8a72bf199a880ddeffed34` |

Totals: `.gs` = `5679 B`, `.elf` = `15568 B` (`3/3` zero-libc static ELF64, `INTERP=0`, `NEEDED=0`, `DYN_SEC=0`).

## Verification

- `env -i PATH="" /tmp/gs-staging-src-bundle-62/verify_all_3.sh`
- `sha256sum -c SHA256SUMS` (`8/8 OK`)
- Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
