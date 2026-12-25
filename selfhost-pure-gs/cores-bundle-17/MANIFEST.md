# Pure-GS Staging Bundle #17 (`cores-bundle-17` candidate)

Assembled read-only on `de3` from verified staging directories `next-34`, `next-35`, and `next-36` for landing atop `cores-bundle-16/`.

- **Target repo destination:** `selfhost-pure-gs/cores-bundle-17/`
- **Compiler baseline:** `stack101-s3-unblock/gen4` (zero-libc static ELF64, `PT_INTERP=0`, `DYNAMIC=0`)
- **Total ELF64 size:** `27,264 B` (`3/3` binaries, `chmod 755`)
- **Total pure-GS source size:** `9,432 B` (`3/3` files, `chmod 644`)
- **Hygiene:** `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

## Included Cores

| # | Core | Staging Source | ELF64 (`bin/*.elf`) | ELF Bytes | ELF SHA-256 | Source (`src/*.gs`) | Source Bytes | Source SHA-256 |
|---|---|---|---|---:|---|---|---:|---|
| 1 | `gs_tensor_qsa_core` | `/tmp/gs-staging-src-next-34/` | `bin/gs_tensor_qsa_core.elf` | `10,448` | `b4cbb7afa79b07adb6a6e44a40dfde790b79c9690fbd9db8a6f77302df151032` | `src/gs_tensor_qsa_core.gs` | `3,238` | `bafd372e1fa2cf5db523cdcdc32715c99e98ff831b47e094844dad3760269482` |
| 2 | `gs_machine_control_verify_core` | `/tmp/gs-staging-src-next-35/` | `bin/gs_machine_control_verify_core.elf` | `10,992` | `ef2eaa9a16ec941860c795f3ea36d240e2b43f12e49ac714f0c1fceb20a2e689` | `src/gs_machine_control_verify_core.gs` | `3,237` | `27d67b1e69c531eac2dd2e9536008528388e560fd8385613649be78991dc273f` |
| 3 | `gs_fixed_projection_core` | `/tmp/gs-staging-src-next-36/` | `bin/gs_fixed_projection_core.elf` | `5,824` | `5a00cd49acb817be1f7dc854c94a51e33bc6f31082cc89d1e9ac47905b21c134` | `src/gs_fixed_projection_core.gs` | `2,957` | `90f4c285cd217dfb13eb96685e25b82c5f0d866a8e25bf91977068d9ebb2fb93` |

## Verification

- `sha256sum -c SHA256SUMS`: `6/6 OK`
- `ELF64_COUNT=3/3`, `ZERO_LIBC_COUNT=3/3`, `DYN_SEC=0`, `INTERP_COUNT=0`
- `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
- Smoke checks executed under `env -i PATH=""` on all 3 binaries.
