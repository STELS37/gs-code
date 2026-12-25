# `selfhost-pure-gs/` `.sh` & `.c` Retirement Audit

## `selfhost-pure-gs/gates/**/*.sh`
Progress: **`31 → 26 → 20 → 10 → 5` `.sh` files (`-26` retired, `-83.9%`, `zero_caller=0`)**.

### Remaining `5` `.sh` Files (Exact External Callers)

1. **Sibling-owned / fenced (`1`)**:
   - `abi-v2-live-e2e/run_abi_v2_live_e2e.sh` (owned by `c_6ff90519f70f2ff8`).
2. **Active executable callers in fenced `scripts/` (`4`)**:
   - `parity-3775/run_parity_3775.sh` (called ONLY by fenced `scripts/gs:102`; `selfhost-pure-gs/src/gs_cli.c:374` **decoupled** to call `parity_3775_runner.elf` directly!).
   - `effect-seccomp/build_and_test.sh` (called by fenced `scripts/gs-verify-all.sh:40`).
   - `agent-loop-e2e/build_and_test.sh` (called by fenced `scripts/gs-verify-all.sh:41`).
   - `frame-envelope/test_bpf_sandbox.sh` (called by fenced `scripts/zero-libc-generators/gs_test_zero_node_runner.c:261`).

## `selfhost-pure-gs/bin/*.sh`
- Retired `selfhost-pure-gs/bin/gs-verify-sha256.sh` (`1 -> 0` `.sh` in `bin/`, absorbed into `pillar5_pure_gate.elf` Suite 13 `mode=13`).

## `selfhost-pure-gs/src/*.c` ABI v2 Syscall Blocker Matrix (`6` files, `1,674` LOC)

Tracked formally in `pillar5_pure_gate.elf` Suite 14 (`mode=14`, `p5_src_c_syscalls`). All 6 are direct zero-libc Linux syscall wrappers awaiting `ABI v2` syscall lowering in pure-GS:

| ID | File | LOC | Syscalls | Exact Syscalls |
|---|---|---:|---:|---|
| 0 | `gs_cli.c` | 405 | 13 | `read, write, close, fstat, dup2, fork, execve, exit, wait4, openat, mkdirat, readlinkat, pipe2` |
| 1 | `gs_core_util.c` | 312 | 8 | `read, write, close, lseek, nanosleep, flock, openat, utimensat` |
| 2 | `gs_detect_scalars.c` | 267 | 6 | `read, write, close, fstat, exit, openat` |
| 3 | `gs_fs_ops.c` | 268 | 9 | `read, write, close, rename, getdents64, openat, mkdirat, unlinkat, fchmodat` |
| 4 | `gs_mktemp.c` | 143 | 6 | `write, close, getpid, openat, mkdirat, getrandom` |
| 5 | `gs_sha256.c` | 279 | 5 | `read, write, close, exit, openat` |

## `pillar5_pure_gate.elf`
- **14 suites / 91 embedded assertions**, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`.
- Suite 11 (`mode=11`): `effect-seccomp` least-privilege binding policy (`16/15/11/8` BPF insns + `-102/-501/-502`).
- Suite 12 (`mode=12`): `stateful-cap-service` capability policy (`op 1..6` + `5/6/7/8/10/11/12`).
- Suite 13 (`mode=13`): syscall + SHA-256 verification policy (`O_NOFOLLOW|O_CLOEXEC`, `env_empty`, `ELOOP=-40`, `file_len<=cap`, `sha_len==64 && match==1`).
- Suite 14 (`mode=14`): `selfhost-pure-gs/src/*.c` `ABI v2` syscall blocker registry (`6` files, `1,674` LOC).
