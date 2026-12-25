# Pure-GS Staging Bundle 61 (`bundle-61`)

Target directory: `/tmp/gs-staging-src-bundle-61/` on `de3`
Compiler baseline: `stack101-s3-unblock/gen4` (`env -i PATH=""`, zero-libc static ELF64 x86-64)

## Contents

| Core | Source Staging | `.gs` Size (B) | `.gs` SHA-256 | `.elf` Size (B) | `.elf` SHA-256 |
| --- | --- | ---: | --- | ---: | --- |
| `gs_quadratic_core` | `next-180` | 2432 | `1eb5f606cf4ab855882d634e22e166465ffb530b4724b3453ca55817665ebb42` | 6832 | `68fec6800c63f760bba94fbe363af06e046130fe461a8830958cf734d2cf11e1` |
| `gs_native_affine_core` | `next-181` | 3194 | `2823dc3bcf90538c84a38963bd2916d5c3e1ae05901353a9cfafe9b8bb6bc438` | 7760 | `274a51767690747398f18b7ab30d92eb2b799ea63160c2f78d6e4c93334659fc` |
| `native_app_terminal_core` | `next-182` | 1792 | `b0f183a1539f5a5911307ccf6a4c829b6457beba838d71e14c952585a136687b` | 4976 | `60357e85e5c5134116dc05c539a459f19dcd6b49a3fd2066b909e2d7ee3998dd` |

Totals: `.gs` = `7418 B`, `.elf` = `19568 B` (`3/3` zero-libc static ELF64, `INTERP=0`, `NEEDED=0`, `DYN_SEC=0`).

## Verification

- `env -i PATH="" /tmp/gs-staging-src-bundle-61/verify_all_3.sh`
- `sha256sum -c SHA256SUMS` (`8/8 OK`)
- Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
