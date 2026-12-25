# Pure-GS Staging Bundle #16 (`cores-bundle-16` candidate)

Assembled read-only on `de3` from verified staging directories `next-31`, `next-32`, and `next-33` for landing atop `cores-bundle-15/`.

- **Target repo destination:** `selfhost-pure-gs/cores-bundle-16/`
- **Compiler baseline:** `stack101-s3-unblock/gen4` (zero-libc static ELF64, `PT_INTERP=0`, `DYNAMIC=0`)
- **Total ELF64 size:** `31,664 B` (`3/3` binaries, `chmod 755`)
- **Total pure-GS source size:** `10,206 B` (`3/3` files, `chmod 644`)
- **Hygiene:** `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

## Included Cores

| # | Core | Staging Source | ELF64 (`bin/*.elf`) | ELF Bytes | ELF SHA-256 | Source (`src/*.gs`) | Source Bytes | Source SHA-256 |
|---|---|---|---|---:|---|---|---:|---|
| 1 | `gs_record_machine_core` | `/tmp/gs-staging-src-next-31/` | `bin/gs_record_machine_core.elf` | `15,584` | `ece2e53bb47ec5330d8bff829de42b26dcd0c975bc83b2b8f41bcd106a9830ce` | `src/gs_record_machine_core.gs` | `4,900` | `e8227b385b97c8483fae49e920da1e1ce504493f50a7e56e8413fdc6d26de9e5` |
| 2 | `gs_codegen_core` | `/tmp/gs-staging-src-next-32/` | `bin/gs_codegen_core.elf` | `11,408` | `5d4049e060433ae9dc0d981a3cd2340c7b8185eee471b1103a53c0d09050941a` | `src/gs_codegen_core.gs` | `3,311` | `4b8640f37232db850b7e142142b28edb17fe891e711c841ae8de5664511fa4bb` |
| 3 | `gs_arithmetic_opt_core` | `/tmp/gs-staging-src-next-33/` | `bin/gs_arithmetic_opt_core.elf` | `4,672` | `fc6fedcd13713edde201b8d762dcbe15d157a5942562b3a4edf0652aa424ac62` | `src/gs_arithmetic_opt_core.gs` | `1,995` | `4b52dee3235794e1f749bfbe95045083a097341097659ce9a68a6f4f061e4493` |

## Verification

- `sha256sum -c SHA256SUMS`: `6/6 OK`
- `ELF64_COUNT=3/3`, `ZERO_LIBC_COUNT=3/3`, `DYN_SEC=0`, `INTERP_COUNT=0`
- `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
- Smoke checks executed under `env -i PATH=""` on all 3 binaries.
