# W23 Syscall & Streaming SHA-256 Unblock Contract — `scripts/zero-libc-generators/`

Audit date: 2026-12-25 (`origin/main` after `ee4e6ee5`).
Owner of `src/selfhost/*.gs`: sibling `c_6ff90519f70f2ff8` (this file is the exact contract to retire the remaining **19 `.c` files / 7,793 C LOC** in one compiler wave).

## 1. Current State Summary

- **Retired to date:** `241` of `260` original C files (`238` consolidated into `gs_verify_all_trees_master.elf` + `zlg_targets.tsv` `239/239 PASS`; `3` ported to standalone pure-GS ABI v2 ELF64: `gs_verify_control_plane_bins.gs`, `gs_verify_gen_stack.gs`, `gs_verify_hooks_and_scripts.gs`).
- **Remaining:** **19 `.c` files** (`7,793 C LOC`), **0** callers of `<bin>.elf --sha256` anywhere in `scripts/` or `.githooks/`.

## 2. Exact Linux x86_64 Syscalls Needed for `W23`

All syscall numbers, register mappings (`rax=nr, rdi=a1, rsi=a2, rdx=a3, r10=a4`), and fail-closed `seccomp-BPF` allowlist entries:

| GS builtin | Linux nr | Signature & Arg Widths | Effect gate / BPF list | Unblocks |
| --- | ---: | --- | --- | --- |
| `sys_dup2(oldfd, newfd)` | `33` | `(i64 fd, i64 fd) -> i64` | `effect(proc)` / `el_bpf_proc` | `gs_pure_compile.c`, `gs_verify_selfhost_smoke.c`, `gs_test_zero_node_runner.c` |
| `sys_poll(fds_ptr, nfds, timeout_ms)` | `7` | `(u64 ptr, u64 count, i64 ms) -> i64` | `effect(proc)` / `el_bpf_proc` | `gs_test_zero_node_runner.c` |
| `sys_chdir(path_ptr)` | `80` | `(u64 cstr_ptr) -> i64` | `effect(proc)` / `el_bpf_proc` | `gs_test_zero_node_runner.c` |
| `sys_clock_gettime(clk_id, tp_ptr)` | `228` | `(i64 clk, u64 ptr) -> i64` (`CLOCK_MONOTONIC=1`) | `effect(proc)` / `el_bpf_proc` | `gs_test_zero_node_runner.c` |
| `sys_lstat(path_ptr, statbuf_ptr)` | `6` | `(u64 cstr_ptr, u64 ptr) -> i64` | `effect(openat)` / `el_bpf_fs` | `gs_audit_zero_deps.c`, `gs_verify_zero_deps.c` |
| `sys_getdents64(dfd, buf_ptr, count)` | `217` | already in ABI v2 (`W18`) | `effect(openat, read)` | all 8 Group B files |

### `seccomp-BPF` Allowlist Notes
- **`el_bpf_proc`:** add `BPF_JUMP(JMP|JEQ|K, nr, 0, 1); BPF_STMT(RET|K, SECCOMP_RET_ALLOW)` for `33` (`dup2`), `7` (`poll`), `80` (`chdir`), `228` (`clock_gettime`). For `clock_gettime`, optionally restrict `arg0 == 1` (`CLOCK_MONOTONIC`) or `arg0 == 0` (`CLOCK_REALTIME`).
- **`el_bpf_fs`:** add `6` (`lstat`) (or reuse `262` `newfstatat` with `AT_SYMLINK_NOFOLLOW=0x100` enforced, matching the `O_NOFOLLOW|O_CLOEXEC` invariant already enforced on `sys_openat`).
- **`sys_openat` create mode:** `gs_pure_compile.c` uses `gs_sys_openat_safe_create(AT_FDCWD, out_path, 0755)` (`O_WRONLY|O_CREAT|O_TRUNC|O_NOFOLLOW|O_CLOEXEC = 0xA0241`); already allowed by `sys_openat(257)`.

## 3. Streaming FIPS 180-4 SHA-256 ABI Contract

Needed by the **7** files that call `gs_sha256` on their **main path** (arbitrary file sizes, zero heap allocation, reuse `src/selfhost/sha256.gs`):

```gs
// Context buffer in caller-provided mmap region: 128 bytes
//   [0..31]   : H0..H7 (8 x u32 little/big-endian internal state)
//   [32..39]  : total_bytes (u64 LE)
//   [40..47]  : block_len   (u64 LE, 0..63)
//   [48..111] : partial 64-byte block buffer

fn gs_sha256_init(ctx:int) -> int
fn gs_sha256_update(ctx:int, data_ptr:int, len:int) -> int
fn gs_sha256_final(ctx:int, out32_ptr:int) -> int
fn gs_hex_encode_32(src32_ptr:int, out64_ptr:int) -> int
```

### Mandatory Acceptance Checks
- Empty input `""` -> `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`
- `"abc"` -> `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`
- Multi-chunk streaming parity: updating a 1 MiB file in `4096 B` chunks must match single-shot `sha256sum` bit-for-bit.

## 4. Remaining 19 `.c` File Audit (Uncalled `--sha256` Dead Helper Discovery)

All `19` files contain a `--sha256 <file>` helper (`sha256_calls=2` means 1 `extern` + 1 uncalled CLI handler) that has **0 callers** in `scripts/` or `.githooks/`:

### Already Unblocked by Existing ABI v2 (8 files — dead `--sha256` CLI flag only, 3,462 C LOC)
- **Group A (`openat`/`fstat`/`read`/`write`/`close`, no `getdents64`):**
  - `gs_generate_docs.c` (486 LOC)
  - `gs_verify_pkg_agent_sync.c` (530 LOC)
  - `gs_verify_release_gate.c` (324 LOC)
  - `gs_verify_unicode_nfc.c` (306 LOC)
- **Group B (`+getdents64` already in `W18`):**
  - `gs_audit_all_bins.c` (324 LOC)
  - `gs_verify_apps_manifest.c` (550 LOC)
  - `gs_verify_examples_manifests.c` (605 LOC)
  - `gs_verify_git_hygiene.c` (337 LOC)

### Blocked on Streaming `gs_sha256` (6 files — 1,900 C LOC)
- `gs_verify_all_trees_master.c` (315 LOC, `sha256_calls=3`) — canonical runner for all 239 `zlg_targets.tsv` targets
- `gs_verify_fixed_point_dirs.c` (271 LOC, `sha256_calls=4`)
- `gs_verify_provenance.c` (286 LOC, `sha256_calls=3`)
- `gs_verify_selfhost_src_parity.c` (291 LOC, `sha256_calls=4`)
- `gs_verify_all_sha256sums.c` (383 LOC, `sha256_calls=3`, `+getdents64`)
- `gs_verify_runtime_integrity.c` (354 LOC, `sha256_calls=3`, `+getdents64`)

### Blocked on `sys_lstat` (nr=6) + Streaming `gs_sha256` (2 files — 886 C LOC)
- `gs_audit_zero_deps.c` (378 LOC, `+getdents64`, `+lstat`)
- `gs_verify_zero_deps.c` (508 LOC, `+getdents64`, `+lstat`)

### Blocked on `W23` `effect(proc)` Syscalls (3 files — 1,545 C LOC)
- `gs_pure_compile.c` (362 LOC, `dup2(33)` + streaming `gs_sha256`)
- `gs_verify_selfhost_smoke.c` (595 LOC, `dup2(33)`; CLI-only `sha256_calls=2`)
- `gs_test_zero_node_runner.c` (588 LOC, `dup2(33)`, `poll(7)`, `chdir(80)`, `clock_gettime(228)`, `0` `gs_sha256`)

## 5. Compiler Quirks Discovered (ABI v2 / `gs-selfhost-compile.sh`)

To save `c_6ff90519f70f2ff8` and future ports time:
1. No `//` comments in `.gs` inputs (`E_S1_PARSE`).
2. Unused `let wN = sys_write(...)` bindings are pruned by DCE unless referenced in the final `sys_exit(...)` expression.
3. `cli_argv_len(i)` is not parsed in S1 (`E_S1_PARSE`); use `cli_argc()` + `cli_argv_ptr(i)` (`openat(..., O_DIRECTORY)` returning `ENOTDIR=-20` distinguishes file vs directory args).
4. `let ... in ...` inside a ternary else branch triggers `E_S1_PARSE`; wrap in a helper function.
5. Direct self-recursion triggers `E_S2_RESOLVE`; use `iterate(step_fn, count, acc, ctx)` for loops.
