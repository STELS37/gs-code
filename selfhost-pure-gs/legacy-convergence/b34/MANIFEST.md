# Legacy Convergence — Batch 34 (`L1012`)

Zero-libc static x86-64 ELF64 binaries built purely from `selfhost-pure-gs/runtime/{gs_rt_arena.s,gs_rt_fs.s,gs_rt_proc.s}` and `b34/src/*.s` with `as --noexecstack` and `ld -static -nostdlib --build-id=none -z noexecstack`.

## Modules

| Binary | Legacy Source | Size (B) | SHA256 (prefix) | Det | Zero-libc (`INTERP`/`DYN`/`NEEDED`) |
| --- | --- | ---: | --- | --- | --- |
| `bin/gs_native_machine_linux_container.elf` | `src/native-machine-linux-container.mjs` | 13,536 | `eae5223043cbec99` | `true` | `0 / 0 / 0` |
| `bin/gs_native_machine_linux_frontend.elf` | `src/native-machine-linux-frontend.mjs` | 14,336 | `2f61ec53f61fdd68` | `true` | `0 / 0 / 0` |
| `bin/gs_native_machine_linux_frontend_plan.elf` | `src/native-machine-linux-frontend-plan.mjs` | 15,048 | `205b9a85bf774dff` | `true` | `0 / 0 / 0` |

## Totals

- Batch 34: `3` ELF64, `42,920 B`, `DET=true`, `GS_LC_B34_PARITY=68/68 FAIL=0` (under `env -i PATH=""`).
- Cumulative (`b1`–`b34`): `102` ELF64, `1,132,360 B`, `1,572/1,572` parity.
