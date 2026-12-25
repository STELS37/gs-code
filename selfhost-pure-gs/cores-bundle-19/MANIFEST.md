# Staging Bundle #19 (`cores-bundle-19/` candidate)

Ready to land atop `cores-bundle-18/` from `/tmp/gs-staging-src-bundle-19/` on `de3`.
Compiled on `stack101-s3-unblock/gen4` (`env -i PATH=""`), zero-libc static ELF64.

## Included Cores (3 ELF64: `24,720 B` total; 3 `.gs`: `11,285 B` total)

| Source Staging Dir | ELF64 (`bin/`) | Size | SHA-256 | `.gs` (`src/`) | Size | SHA-256 | Smoke (`env -i PATH=""`) |
| --- | --- | ---: | --- | --- | ---: | --- | --- |
| `next-40` | `bin/gs_application_core.elf` | `7,184 B` | `f123a32373a968e87ddedc14f6523f2cd68f23303f0fb77e6b0a6d814f8723af` | `src/gs_application_core.gs` | `3,849 B` | `a99c1ba545cc4c1e93d065c08afd95197d2df09c5508d8915b872989b8629e88` | `rc=0 len=8 val=403` |
| `next-41` | `bin/gs_verification_economy_core.elf` | `11,904 B` | `4899618f6f86061ebe2b48e83a3039abd69ee316ec8ae8e807cbe96dcb86017c` | `src/gs_verification_economy_core.gs` | `4,221 B` | `93a14ce8c5be76261d98989d4c8ff6b2b1261c4d511cc25c0efa469e54bc823a` | `rc=0 len=8 val=128` |
| `next-42` | `bin/gs_owned_graph_core.elf` | `5,632 B` | `3abcc9e46b65ae82ea1800ae4516d71778f9c1fc76fe586bb03e22136189ba6e` | `src/gs_owned_graph_core.gs` | `3,215 B` | `62e19532dc7b798fa7421ddce5b67654af5f42c3419b35be2e3008dcee07ad48` | `rc=0 len=8 val=0` |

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
