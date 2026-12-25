# Staging Bundle #18 (`cores-bundle-18/` candidate)

Ready to land atop `cores-bundle-17/` from `/tmp/gs-staging-src-bundle-18/` on `de3`.
Compiled on `stack101-s3-unblock/gen4` (`env -i PATH=""`), zero-libc static ELF64.

## Included Cores (3 ELF64: `26,176 B` total; 3 `.gs`: `10,079 B` total)

| Source Staging Dir | ELF64 (`bin/`) | Size | SHA-256 | `.gs` (`src/`) | Size | SHA-256 | Smoke (`env -i PATH=""`) |
| --- | --- | ---: | --- | --- | ---: | --- | --- |
| `next-37` | `bin/gs_visual_composition_core.elf` | `9,440 B` | `81c4d8a9b0d49459974c1e33c8f5f79086ad585e596d0b982225afe3adeccd81` | `src/gs_visual_composition_core.gs` | `2,883 B` | `1b38b7518dad31eb0589d0d928ea469b4771a59d72ec340c1f463d43795e21e7` | `rc=0 len=8 val=0` |
| `next-38` | `bin/gs_recurrence_state_core.elf` | `9,424 B` | `9e581e18b602823baf116ce508e6222cbd405c39457aa60991c4517c88e1389f` | `src/gs_recurrence_state_core.gs` | `3,418 B` | `e769be45cb7f225a81bfcbcef8c54c8f11e73419c9e7e7a9003183b2e8022cae` | `rc=0 len=8 val=1` |
| `next-39` | `bin/gs_linear_core.elf` | `7,312 B` | `7fd022ca6f45d2f349dd20f4890f26a1c42a1bd5b48b62024e51f90f677db22f` | `src/gs_linear_core.gs` | `3,778 B` | `6fa99a2ebf45d1e81906646b0a356f34537113377114f1450ca7e40b06ca353d` | `rc=0 len=8 val=1` |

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
