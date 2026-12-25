# Pure-GS Zero-Libc Adapter Kernels (`C-FREEZE`)

Pure `.gs` replacements for the core validation logic of `phase2/py_path_guard_gate.c` and `phase5/py_migration_type_gate.c`, compiled with `scripts/gs-build.sh` (`--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result`).

| Kernel | Bytes | DET | ELF64 Check | Live Parity vs `.c` ELF |
| --- | ---: | --- | --- | --- |
| `py_path_guard_kernel.elf` | 4,794 | `true` | `INTERP=0 DYN_SEC=0 NEEDED=0` | `16/16` vs `phase2/py_path_guard_gate.elf` |
| `py_migration_type_kernel.elf` | 6,122 | `true` | `INTERP=0 DYN_SEC=0 NEEDED=0` | `26/26` vs `phase5/py_migration_type_gate.elf` |

## Why the `.c` CLI Shims Are Still Present

`integration/src-adapters-stdlib-zero-libc/gate/src_adapters_suite_gate.elf --verify-all` and `phase{2,5}/verify_gate.sh` invoke each binary with CLI `argv` flags (`--selftest`, `--check-py-path <path>`, `--norm-type <type>`, `--check-op <op>`) and expect text stdout (`PATH_OK=1`, `BIN`, `CMP`, etc.). Current `scripts/gs-build.sh` kernels use the binary region stdin/stdout ABI (`<u64 len=64><64×i32>` → `<64×i32>`, returning `rc=2` on `--selftest`). Once `scripts/gs-build.sh` supports `argc/argv` + byte `write()` directly, the `.c` CLI shims can be deleted cleanly without changing the test harness.
