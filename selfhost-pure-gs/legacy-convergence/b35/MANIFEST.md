# Legacy Convergence — Batch 35 (`L1012`)

Zero-libc static x86-64 ELF64 binaries built purely from `selfhost-pure-gs/runtime/{gs_rt_arena.s,gs_rt_fs.s,gs_rt_proc.s}` and `b35/src/*.s` with `as --noexecstack` and `ld -static -nostdlib --build-id=none -z noexecstack`.

## Modules

| Binary | Legacy Source | Size (B) | SHA256 (prefix) | Det | Zero-libc (`INTERP`/`DYN`/`NEEDED`) |
| --- | --- | ---: | --- | --- | --- |
| `bin/gs_native_machine_linux_frontend_verify.elf` | `src/native-machine-linux-frontend-verify.mjs` | 12,984 | `62275c0ab4df6f27` | `true` | `0 / 0 / 0` |
| `bin/gs_native_machine_linux_http.elf` | `src/native-machine-linux-http.mjs` | 13,928 | `b160d784b63aaf48` | `true` | `0 / 0 / 0` |
| `bin/gs_native_machine_linux.elf` | `src/native-machine-linux.mjs` | 13,928 | `a14ba6c715d022ee` | `true` | `0 / 0 / 0` |

## Totals

- Batch 35: `3` ELF64, `40,840 B`, `DET=true`, `GS_LC_B35_PARITY=77/77 FAIL=0` (under `env -i PATH=""`).
- Cumulative (`b1`–`b35`): `105` ELF64, `1,173,200 B`, `1,649/1,649` parity.
