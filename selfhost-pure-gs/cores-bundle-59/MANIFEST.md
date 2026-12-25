# Pure-GS Staging Bundle 59 (`bundle-59`)

Target directory: `/tmp/gs-staging-src-bundle-59/` on `de3`
Compiler baseline: `stack101-s3-unblock/gen4` (`env -i PATH=""`, zero-libc static ELF64 x86-64)

## Contents

| Core | Source Staging | `.gs` Size (B) | `.gs` SHA-256 | `.elf` Size (B) | `.elf` SHA-256 |
| --- | --- | ---: | --- | ---: | --- |
| `gs_machine_riscv_core` | `next-174` | 1821 | `f2436b11c1f403a2b981ffc0e7aae4c05a792c963f623af154f70d59191ac6aa` | 6432 | `bfa05813ab532e3b32bc39a56e4613d23ed64c87afcf93939096bbce5e97e784` |
| `gs_traversal_core` | `next-175` | 3308 | `718791a651f62f406369d36b0ff95761037e17be9187e4e253c4c9eece3fae9f` | 7424 | `5d6df0c77b7982592cf63afcb5ec54c362121825f38eb9044630c525cd1b146d` |
| `gs_mcp_stdio_core` | `next-176` | 2264 | `1fdee3de873374b713208970c3c91f3de8d9ca90c2fcac86e961b2c97ed7e96a` | 6768 | `264b20cb5a23521f3d50385e73fc6f0c38e2d1184f3d94e9cf148eb36de8fed3` |

Totals: `.gs` = `7393 B`, `.elf` = `20624 B` (`3/3` zero-libc static ELF64, `INTERP=0`, `NEEDED=0`, `DYN_SEC=0`).

## Verification

- `env -i PATH="" /tmp/gs-staging-src-bundle-59/verify_all_3.sh`
- `sha256sum -c SHA256SUMS` (`8/8 OK`)
- Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
