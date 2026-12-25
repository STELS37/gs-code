# Syscall Blockers — `scripts/zero-libc-generators/` & `tools/gs-symbol-store/`

Audit date: 2026-12-25 (verified against `origin/main` at `f221a06e3b58`, after `38567b49`, `4f712df7`, `7ec15ad`).
C-FREEZE active: zero new `.c`, `.sh`, `.py`, or `.mjs` files created; zero unsafe deletions; `gs_driver_p3.c` and `record-elf-linker.gs` untouched.

## Exact Classification Summary (`260` `zlg` + `2` `symstore` = `262` files)

All 262 `.c` files are freestanding zero-libc static ELF64 (`#include` count: `0`, linked against `selfhost-pure-gs/runtime/gs_rt_*.o` via `extern gs_sys_*` and inline `syscall` wrappers).

| Bucket | Criteria | `zlg` (260) | `symstore` (2) | Total (262) |
| --- | --- | ---: | ---: | ---: |
| **(a) Already unblocked by `38567b49`** | Only `openat`, `read`, `write`, `close`, `socket`, `connect`, `mmap`, `clock_gettime`, `exit_group` (no `argc`/`argv`) | **0** | **0** | **0** |
| **(b) Unblocked once `c_b766e40f`/`c_b27cf25e` land** | Adds `fstat`, `mkdir`, `chmod`, `umask`, frameless CLI (`argc`/`argv`), `EF_PROC` (`pipe2`, `vfork`, `execve`, `wait4`) | **248** (95.4%) | **0** | **248** (94.7%) |
| **(c) Still missing specific syscalls** | Requires at least one syscall outside (a)+(b) | **12** (4.6%) | **2** (100%) | **14** (5.3%) |

Note: `zlg` Bucket **(b)** splits into **247** `argc`/`argv` verifier/audit binaries (all calling `openat`, `read`, `write`, `close`, `fstat`, `exit_group`) plus **1** no-`argc` generator (`gs_generate_docs.c`).
Note: Prior `SYSCALL_BLOCKERS.md` (`edf04ce`) listed `openat`/`read`/`write_all`/`close` as missing; those are now lowered by `38567b49`.

## Exact Syscall Frequencies (Static Scan of `extern gs_sys_*` + `static sys_*` + `SYS_*`)

### `scripts/zero-libc-generators/*.c` (260 files; 256 with `argc`/`argv`)

- **Wave A (already lowered in `38567b49`)**: `openat` (260), `read` (260), `write` (260), `close` (260), `exit_group` (260), `clock_gettime` (1), `exit` (1)
- **Wave B (in-flight `c_b766e40f`/`c_b27cf25e` + `4f712df7`)**: `fstat` (259), `pipe2` (3), `execve` (3), `wait4` (3), `argc`/`argv` (256)
- **Wave C (still missing)**: `getdents64` (8), `fork` (3), `dup2` (3), `lstat` (2), `poll` (1), `chdir` (1), `readlink` (1)

### `tools/gs-symbol-store/*.c` (2 files)

- `gs_symstore_cas.c` (`79,033 B`, no `argc`):
  - Wave A: `openat`, `read`, `write`, `close`, `clock_gettime`, `exit`, `exit_group`
  - Wave B: `fstat`, `mkdir`, `wait4`
  - Missing (7): `fork`, `fsync`, `getdents64`, `getpid`, `nanosleep`, `rename`, `unlink`
- `symbol_store_core.c` (`37,464 B`, no `argc`):
  - Wave A: `openat`, `write`, `exit`
  - Wave B: none
  - Missing (6): `fsync`, `getdents64`, `getpid`, `lstat`, `rename`, `unlink`

## All 14 Remaining Bucket (c) Files

| File | Dir | Missing Syscalls (outside Wave A + B) |
| --- | --- | --- |
| `gs_audit_all_bins.c` | `zlg` | `getdents64` |
| `gs_verify_all_sha256sums.c` | `zlg` | `getdents64` |
| `gs_verify_apps_manifest.c` | `zlg` | `getdents64` |
| `gs_verify_examples_manifests.c` | `zlg` | `getdents64` |
| `gs_verify_git_hygiene.c` | `zlg` | `getdents64` |
| `gs_verify_runtime_integrity.c` | `zlg` | `getdents64` |
| `gs_audit_zero_deps.c` | `zlg` | `getdents64`, `lstat` |
| `gs_verify_zero_deps.c` | `zlg` | `getdents64`, `lstat` |
| `gs_pure_compile.c` | `zlg` | `dup2`, `fork` |
| `gs_verify_selfhost_smoke.c` | `zlg` | `dup2`, `fork` |
| `gs_verify_selfhost_src_parity.c` | `zlg` | `readlink` |
| `gs_test_zero_node_runner.c` | `zlg` | `chdir`, `dup2`, `fork`, `poll` |
| `gs_symstore_cas.c` | `symstore` | `fork`, `fsync`, `getdents64`, `getpid`, `nanosleep`, `rename`, `unlink` |
| `symbol_store_core.c` | `symstore` | `fsync`, `getdents64`, `getpid`, `lstat`, `rename`, `unlink` |

## Top Next Unblocking Wave

1. **Wait/merge `c_b766e40f` + `c_b27cf25e`** (`fstat`, `mkdir`, `chmod`, `umask`, frameless `argc`/`argv` CLI, `EF_PROC`): immediately unblocks **248 / 260** `zlg` files (**94.7%** of all 262 blockers).
2. **Next S1-S5 FS-metadata wave (`getdents64` + `lstat` + `readlink`)**: unblocks **9 / 12** remaining `zlg` files (bringing `zlg` to **257 / 260**).
3. **Process redirection wave (`dup2` + `fork` or migrate `fork` -> `vfork` + fd remap)**: unblocks **2** more `zlg` files (`gs_pure_compile.c`, `gs_verify_selfhost_smoke.c`), leaving only `gs_test_zero_node_runner.c` (needs `chdir` + `poll`).
4. **CAS durability wave (`fsync` + `rename` + `unlink` + `getpid` + `nanosleep`)**: unblocks both `symstore` files (`gs_symstore_cas.c`, `symbol_store_core.c`).

## Extracted Pure-GS Cores (`scripts/zero-libc-generators/pure-gs/`, `16` SHA256SUMS entries OK)

Existing 6 kernels (from `edf04ce`, `62/62` parity, `DET=6/6`):
- `zlg_hex64_validate_kernel.gs` -> `.elf`: strict lowercase 64-hex SHA-256 validator.
- `zlg_relpath_safe_kernel.gs` -> `.elf`: relative path traversal validator.
- `zlg_elf64_hdr_kernel.gs` -> `.elf`: ELF64 x86-64 static header & phdr validator.
- `zlg_manifest_line_kernel.gs` -> `.elf`: strict `SHA256SUMS` line format validator.
- `zlg_sha256_eq_kernel.gs` -> `.elf`: deterministic 8x`u32` digest comparator.
- `zlg_gate_verdict_kernel.gs` -> `.elf`: suite verdict & exit-code policy engine.

Added in this audit closure (compiled via `gs_driver_p3.elf --det-compile`, `det=1`, `zero_libc=1`, `--check-elf64=PASS`):
- `zlg_syscall_gate_kernel.gs` -> `.elf` (`4823 B`, sha256 `7b4753812cbcfe2c4a16b0c5749e807d44e4bee9365615d50532551a58c656d0`): Wave A/B/C syscall-blocker & effect-lattice classifier contract.
- `symstore_policy_kernel.gs` -> `.elf` (`6599 B`, sha256 `1e70c78a44d49d3785f76f16e99e0dba696ca7b212c4cd8330aebe07a5deeec3`): Symbol-store CAS put/GC safety policy contract (size, refcount, monotonic snapshot gen, durability flags).
