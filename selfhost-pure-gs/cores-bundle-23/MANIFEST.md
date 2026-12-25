# Staging Bundle #23 (`cores-bundle-23/` candidate)

Ready to land atop `cores-bundle-22/` from `/tmp/gs-staging-src-bundle-23/` on `de3`.
Compiled on `stack101-s3-unblock/gen4` (`env -i PATH=""`), zero-libc static ELF64.

## Included Cores (3 ELF64: `21,808 B` total; 3 `.gs`: `9,835 B` total)

| Source Staging Dir | ELF64 (`bin/`) | Size | SHA-256 | `.gs` (`src/`) | Size | SHA-256 | Smoke (`env -i PATH=""`) |
| --- | --- | ---: | --- | --- | ---: | --- | --- |
| `next-52` | `bin/gs_memory_expressions_core.elf` | `5,792 B` | `4418917b5ad3d7837b064d5750653b247a25bd9f51e741871a1a06e81b0106c6` | `src/gs_memory_expressions_core.gs` | `3,433 B` | `26f785ff038f68873eade470fa6f55aad5d49072c2f804f4a9f674847f6c5508` | `rc=0 len=8 val=0` |
| `next-53` | `bin/gs_parser_graph_core.elf` | `10,064 B` | `925ac80bf212ecf229a27375b9886ee4a10b91a916c715890e44b46485523946` | `src/gs_parser_graph_core.gs` | `3,399 B` | `c9550a5a612940d7d957911cea0dce198090e8484a14d8617d940ef471afbbae` | `rc=0 len=8 val=-1` |
| `next-54` | `bin/gs_polynomial_core.elf` | `5,952 B` | `bb1110124934f5011c0334dbe1b0cf41a6eef67f8dbd75c8ea4dec27a2441f21` | `src/gs_polynomial_core.gs` | `3,003 B` | `9451946f04ef821f0280fd161365e87dc90bac9a426e1ba558850aa4feb293c5` | `rc=0 len=8 val=0` |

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
