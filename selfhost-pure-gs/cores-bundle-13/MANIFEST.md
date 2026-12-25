# gs-code Pure-GS Cores Bundle #13 (`cores-bundle-13`)

- **Target repository path**: `selfhost-pure-gs/cores-bundle-13/` (atop `cores-bundle-12/`)
- **Compiler stack**: `stack101-s3-unblock/gen4` (`env -i PATH=""`, zero libc, static ELF64, `dynamic_section=false`, `PT_INTERP=0`)
- **Total ELF64 size**: `22,192 B` (`9,680 + 8,592 + 3,920`)
- **Total `.gs` source size**: `6,921 B` (`2,726 + 2,553 + 1,642`)
- **Bundle hygiene**: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, `SHA256SUMS` `6/6 OK`

## Included Cores

| Core | Source Module | Binary (`bin/`) | Bytes | Binary SHA-256 | Source (`src/`) | Bytes | Source SHA-256 | Staging Origin |
|---|---|---|---:|---|---|---:|---|---|
| `native_fold_synthesis_core` | `src/native-fold-synthesis.mjs` (`31,812 B`) | `bin/native_fold_synthesis_core.elf` | `9,680` | `90f6c805e68808b4064382450c1f5e4915b6cd6ed3b34c58237f0a2cce8c64ca` | `src/native_fold_synthesis_core.gs` | `2,726` | `dcbeea17b3c6e28234143dabae90f6e4c99b72b1cb7cd50bafe680946cde86a0` | `/tmp/gs-staging-src-next-22/` |
| `native_polynomial_demand_core` | `src/native-polynomial-demand.mjs` (`30,731 B`) | `bin/native_polynomial_demand_core.elf` | `8,592` | `f329170215e7ccdfef6dde418273f874002317533bf28cd804fd969bdf3ef0e6` | `src/native_polynomial_demand_core.gs` | `2,553` | `b4d3e738fdf7d42d3bde49921fd59e2fc67476fa0ddd51769af6134bf0d55a1b` | `/tmp/gs-staging-src-next-23/` |
| `gs_recurrence_scaled_core` | `src/native-recurrence-scaled.mjs` (`30,524 B`) | `bin/gs_recurrence_scaled_core.elf` | `3,920` | `8a8e45d8c29fe371cf9355618eea9ec68078a206576a17b691b3c7fb3d12cb50` | `src/gs_recurrence_scaled_core.gs` | `1,642` | `0c68880bcb48ffe360a86d94a37987c7e327573b185b01ca0be25e0c94732241` | `/tmp/gs-staging-src-next-24/` |

## Readiness

All 3 binaries are copied read-only from their source staging directories without altering `/srv/projects/gs-code/`, live `/opt/`, `src/selfhost/sha256.gs`, or prior staging directories. Ready to land as `selfhost-pure-gs/cores-bundle-13/` atop `cores-bundle-12/`.
