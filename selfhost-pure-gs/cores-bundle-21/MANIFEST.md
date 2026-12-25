# Staging Bundle #21 (`cores-bundle-21/` candidate)

Ready to land atop `cores-bundle-20/` from `/tmp/gs-staging-src-bundle-21/` on `de3`.
Compiled on `stack101-s3-unblock/gen4` (`env -i PATH=""`), zero-libc static ELF64.

## Included Cores (3 ELF64: `17,696 B` total; 3 `.gs`: `8,990 B` total)

| Source Staging Dir | ELF64 (`bin/`) | Size | SHA-256 | `.gs` (`src/`) | Size | SHA-256 | Smoke (`env -i PATH=""`) |
| --- | --- | ---: | --- | --- | ---: | --- | --- |
| `next-46` | `bin/gs_parser_driver_core.elf` | `7,568 B` | `fd18efec7cca731752ee4b64b75810a81a88786ad069dd60cf1a80da1e327415` | `src/gs_parser_driver_core.gs` | `2,921 B` | `a160cd2dd7e69875272d42d93f1d440bda9043d03c294c573eb1eb2f0d6d2934` | `rc=0 len=8 val=1` |
| `next-47` | `bin/gs_tensor_memo_core.elf` | `5,024 B` | `659b6463c99d0a75cc58433d7af125ccc8671ee0a637fd6666014c41d709f8a2` | `src/gs_tensor_memo_core.gs` | `3,152 B` | `e7c3219ca3141c00ad386dadeaaa65b1800bc83e7782d759b446e3a3fcb1f6f4` | `rc=0 len=8 val=1` |
| `next-48` | `bin/gs_linux_frontend_verify_core.elf` | `5,104 B` | `b17c36a853338e68f1033c0392134f3fb7b416feaf3c8327ac620ed8285ab058` | `src/gs_linux_frontend_verify_core.gs` | `2,917 B` | `05a0c4a79a4db8b515d63f9d591a103465a02068fbb720f698143d80e992a275` | `rc=0 len=8 val=0` |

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
