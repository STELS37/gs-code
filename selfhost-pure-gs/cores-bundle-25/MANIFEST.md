# Staging Bundle #25 (`cores-bundle-25/` candidate)

Ready to land atop `cores-bundle-24/` from `/tmp/gs-staging-src-bundle-25/` on `de3`.
Compiled on `stack101-s3-unblock/gen4` (`env -i PATH=""`), zero-libc static ELF64.

## Included Cores (3 ELF64: `16,976 B` total; 3 `.gs`: `9,113 B` total)

| Source Staging Dir | ELF64 (`bin/`) | Size | SHA-256 | `.gs` (`src/`) | Size | SHA-256 | Smoke (`env -i PATH=""`) |
| --- | --- | ---: | --- | --- | ---: | --- | --- |
| `next-58` | `bin/gs_projection_core.elf` | `4,912 B` | `14982ff70f5af10911cbafe3ddcca602eebe5fab878e5bedd99e573724649b55` | `src/gs_projection_core.gs` | `2,683 B` | `afc93a548134b09c4475b37d97ad03396ec5758e6be8a7f1b23b68087ce613f2` | `rc=0 len=8 val=0` |
| `next-59` | `bin/gs_word_recurrence_core.elf` | `5,424 B` | `500ba91f556a409cbab8ac64338909e91b97a2c41f6ecce32afaae95ea4a6ec9` | `src/gs_word_recurrence_core.gs` | `3,193 B` | `433433f26d6945a3385430096a569c2bf372d656473fe808a063f59192440d89` | `rc=0 len=8 val=0` |
| `next-60` | `bin/gs_recurrence_event_core.elf` | `6,640 B` | `6ab5f615e4a9205d8437897446ff73fa34dd200e375bab0b30c5e3b285f05962` | `src/gs_recurrence_event_core.gs` | `3,237 B` | `dd8f24b51eea60c525386b96a31eb6ef167d9757c7730d20e03b8770604c778f` | `rc=0 len=8 val=0` |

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
