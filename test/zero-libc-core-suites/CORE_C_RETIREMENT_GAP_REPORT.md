# Core `.c` Retirement Syscall-Gap Report (P50)

**Verified on `de3:/srv/projects/gs-code/` (2026-12-26).**
Current `scripts/gs-selfhost-compile.sh` exposes only: `--cli`, `--sys-fs-dir`, `--sys-crypto`.
All 3 targets below are already **static zero-libc ELF64** binaries linked against `selfhost-pure-gs/runtime/gs_rt_*.s` (zero glibc), with intact `SHA256SUMS`, and are **blocked from `.c` deletion** until the missing compiler syscall primitives land.

| Target `.c` | Size | Existing ELF64 | Live Check | SHA256SUMS | Blocking Missing Syscalls in `gs-selfhost-compile.sh` |
| --- | ---: | --- | --- | --- | --- |
| `test/zero-libc-core-suites/gate/core_tests_suite_gate.c` | `19,095 B` (506 L) | `core_tests_suite_gate.elf` (`22,536 B`) | `--selftest` PASS (`suites=29`, `sha256_kat=ok`, `elf_neg=ok`) | `OK` | `fork`, `execve`, `wait4`, `dup2` (syscall 33) |
| `tools/gs-std-dedup/gs_std_dedup.c` (+ `gs_alpha_dedup.h` `15,081 B`) | `37,152 B` (1,055 L) | `gs_std_dedup.elf` (`38,912 B`) + `gs_std_dedup_policy.elf` (`4,055 B` pure-GS) | `ops_policy_oracle_gs.elf` mode=5 wired in `build.sh` | `OK` | `SYS_fsync`, `SYS_rename`, streaming `gs_sha256_ctx` |
| `tools/gs-symbol-store/symbol_store_core.c` | `37,464 B` (1,003 L) | `gs_symbol_store_core.elf` (`21,064 B`) | existing kernel ELFs (`build`, `entry`, `kernel`) | `OK` | `sys_fsync`, `sys_lstat`, `sys_rename`, `sys_unlink`, `sys_getpid` (syscall 39) |

## Unblock Requirements (Next Compiler Wave)
1. Add `--sys-proc` (`fork`, `execve`, `wait4`, `dup2`) to unblock `core_tests_suite_gate.c`.
2. Add `--sys-fs-mut` (`fsync`, `rename`, `unlink`, `lstat`, `getpid`) + streaming SHA-256 context to unblock `gs_std_dedup.c` and `symbol_store_core.c`.
3. Once landed, retire each `.c` only after `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""` parity, and re-sealed `SHA256SUMS`.
