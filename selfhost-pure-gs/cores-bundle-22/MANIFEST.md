# Staging Bundle #22 (`cores-bundle-22/` candidate)

Ready to land atop `cores-bundle-21/` from `/tmp/gs-staging-src-bundle-22/` on `de3`.
Compiled on `stack101-s3-unblock/gen4` (`env -i PATH=""`), zero-libc static ELF64.

## Included Cores (3 ELF64: `23,504 B` total; 3 `.gs`: `9,029 B` total)

| Source Staging Dir | ELF64 (`bin/`) | Size | SHA-256 | `.gs` (`src/`) | Size | SHA-256 | Smoke (`env -i PATH=""`) |
| --- | --- | ---: | --- | --- | ---: | --- | --- |
| `next-49` | `bin/gs_tensor_recurrent_core.elf` | `7,600 B` | `9daa2d811f9e7ec5bea76dae8714fa55cee4a13592fb78044d7a10e95986fc1c` | `src/gs_tensor_recurrent_core.gs` | `2,318 B` | `1e3a4496e5ddc8d4f78fa39004fb60e41d07ec4f46e750802f193f580ebeb9f4` | `rc=0 len=8 val=0` |
| `next-50` | `bin/gs_state_repair_core.elf` | `8,768 B` | `ab1fc2410578dafc363dd93c26690aae7af20f6065a83286495218a782724049` | `src/gs_state_repair_core.gs` | `3,952 B` | `96507851de8575a60ac0f52c31624a3f10bd6f513795efb2bd5d04912adfb27d` | `rc=0 len=8 val=1` |
| `next-51` | `bin/gs_migration_core.elf` | `7,136 B` | `8527fbf092096944782d549df4e6dcf97315a9ec50306ed767ff496f2e92d541` | `src/gs_migration_core.gs` | `2,759 B` | `53710f5b5ce3f74face90821646e7e15a927720886e1111483c5d72dc2bc6019` | `rc=0 len=8 val=0` |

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
