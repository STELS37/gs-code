# Staging Bundle #20 (`cores-bundle-20/` candidate)

Ready to land atop `cores-bundle-19/` from `/tmp/gs-staging-src-bundle-20/` on `de3`.
Compiled on `stack101-s3-unblock/gen4` (`env -i PATH=""`), zero-libc static ELF64.

## Included Cores (3 ELF64: `21,360 B` total; 3 `.gs`: `9,675 B` total)

| Source Staging Dir | ELF64 (`bin/`) | Size | SHA-256 | `.gs` (`src/`) | Size | SHA-256 | Smoke (`env -i PATH=""`) |
| --- | --- | ---: | --- | --- | ---: | --- | --- |
| `next-43` | `bin/gs_tensor_gguf_core.elf` | `7,680 B` | `7f58d66d060e88643a08570668800d76c32f1afd25c2901de463bd6544469246` | `src/gs_tensor_gguf_core.gs` | `3,390 B` | `34129ead588725bb75703fc489c8fe24a00685a43f343ab82a576cea93f92a80` | `rc=0 len=8 val=1` |
| `next-44` | `bin/gs_resources_core.elf` | `8,944 B` | `dd5b126545586febfab0085899ca2b0a82b9a3a084b7b56398a8717c3c44e6a2` | `src/gs_resources_core.gs` | `3,471 B` | `768013c79e9518085ec76f13d31bd87ade58fced2c083daf6c79a76cd3e1863e` | `rc=0 len=8 val=67108864` |
| `next-45` | `bin/gs_physical_core.elf` | `4,736 B` | `c521a1f4e9740167806a0bf1c21a7052bbde652c81cbef6d793d2eef351356e6` | `src/gs_physical_core.gs` | `2,814 B` | `488ded3e1290bcf2af5e5dc8dad776ba89b0cc593e0403dce9d52c8c60424429` | `rc=0 len=8 val=1` |

## Verification Summary

- `sha256sum -c SHA256SUMS`: `6/6 OK`
- `ELF64_COUNT=3/3`
- `ZERO_LIBC_COUNT=3/3`
- `DYN_SEC=0`
- `INTERP_COUNT=0`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`
- `ALL_3_SMOKE=PASS` (`chmod 755` on `bin/*.elf`, zeroed 16×`i64` stdin under `env -i PATH=""`)
- Fences preserved: `/srv/projects/gs-code/`, live `/opt/`, `src/selfhost/sha256.gs`, and prior staging dirs untouched.
