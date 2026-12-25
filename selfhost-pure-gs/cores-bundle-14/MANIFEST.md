# GS Code Pure-GS Staging Bundle #14 (`cores-bundle-14`)

Target landing path: `/srv/projects/gs-code/selfhost-pure-gs/cores-bundle-14/` (atop `cores-bundle-13/`).
Compiler: `stack101-s3-unblock/gen4` (`env -i PATH=""`, zero-libc static ELF64).

## Contents

| Binary | Size (B) | SHA256 | Source | Size (B) | SHA256 | Source Staging Dir |
|---|---:|---|---|---:|---|---|
| `bin/native_application_composition_core.elf` | 9,936 | `708c800834b559e4280e7b44fac8ce6d2c043e9a596c753e81f1215a4f2f7fde` | `src/native_application_composition_core.gs` | 2,801 | `b2229faefd8a53495d4f54290f80526304d991ae14242a8c58fb6b05883d8c66` | `/tmp/gs-staging-src-next-25/` |
| `bin/gs_machine_control_core.elf` | 5,696 | `0c21d786dc0fdddbf818b97467966fb0ddb10b2a1ac12aa079709a7ac43b76f4` | `src/gs_machine_control_core.gs` | 2,308 | `7f4dbe1b224067bfd68cd278da4e01301a61321421e00e1a952446bd36adc9ca` | `/tmp/gs-staging-src-next-26/` |
| `bin/native_machine_linux_regions_verify_core.elf` | 16,880 | `81ddb3265e8a450e1506b312be17218ff73f85c8264686804b8b2d242f16318a` | `src/native_machine_linux_regions_verify_core.gs` | 6,713 | `230d77bfaea935fd8be29c0711fcd62856bfaba8490768e870f672ed3c0943ae` | `/tmp/gs-staging-src-next-27/` |

## Totals & Invariants

- Total ELF64 bytes: `32,512 B` (3 binaries, `chmod 755`)
- Total `.gs` bytes: `11,822 B` (3 sources)
- `ELF64_COUNT=3/3`
- `ZERO_LIBC_COUNT=3/3`
- `DYN_SEC=0`
- `INTERP_COUNT=0`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`
