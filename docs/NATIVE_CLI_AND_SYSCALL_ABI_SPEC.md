# Native Zero-Libc CLI & Syscall ABI Spec (Pure-GS Host Lowering)

Status: **Normative v1** (`GS-PILLAR1-NATIVE-CLI-SYSCALL-ABI-SPEC-AND-GATE`)
Composes with: `docs/EFFECT_SYSCALLS_AND_SECCOMP_BPF_SPEC.md` (`9b271885`), `selfhost-pure-gs/gates/effect-seccomp/seccomp_bpf_emit.gs` (`dfa4cc33`).

## 1. Goal & Scope
Empirical audit of `selfhost-pure-gs/gates/` and `selfhost-pure-gs/src/` showed that `34/35` freestanding `.c` host binaries rely on exactly **7 minimal OS/CLI primitives** (`argc`/`argv`, byte slices, `write`, `openat(O_NOFOLLOW)`, `read`, `close`, `fstat`, `exit`). Defining this zero-heap, zero-libc ABI contract lets the Pillar 1 compiler backend (`src/selfhost/*.gs`) lower freestanding CLI binaries directly from `.gs` without any `.c` wrapper or `libc`.

## 2. Entry Frame: `gs_cli_args` (Zero-Heap `argc`/`argv` Descriptor)
At Linux x86_64 `_start` entry (`rsp` 16-byte aligned):
- `[rsp + 0]` = `argc` (`u64`)
- `[rsp + 8]` = `argv[0]` pointer ... `[rsp + 8*argc]` = `argv[argc - 1]` pointer
- `[rsp + 8*(argc+1)]` = `NULL`

The compiler prologue packs `argc`/`argv` into a bounded stack-backed Region ABI descriptor (`gs_cli_args`, no `malloc`/`brk`/`mmap`):
- `MAX_ARGC = 64` (`1 <= argc <= 64`)
- `MAX_ARGV_BYTES = 4096` (sum of argument byte lengths, excluding NUL)
- Descriptor layout (64-bit slots):
  - `off[0] = argc`
  - `off[1] = total_argv_bytes`
  - `off[2 + 2*i] = byte_offset_i` into static stack arena `char argv_arena[4096]`
  - `off[3 + 2*i] = byte_len_i` (exact length, no implicit NUL scan at runtime)
- Exceeding `MAX_ARGC` or `MAX_ARGV_BYTES` fails closed immediately with `-201` (exit status `126`).

## 3. Byte-Slice String Literals
Immutable string literals lower to `.rodata` byte spans `(ptr: u64, len: u64)` with zero runtime NUL-termination requirement and zero heap allocation:
- `MAX_SLICE_LEN = 65536` bytes for general I/O slices
- `MAX_PATH_LEN = 4096` bytes (`1 <= len <= 4096`) for filesystem path slices
- On `sys_openat_nofollow`, the prologue copies the slice into a bounded stack buffer `path_buf[4097]` and appends `0x00` before issuing the kernel syscall; slices with `len == 0` or `len > 4096` fail closed with `-203`.

## 4. Minimal Syscall Intrinsics (Linux x86_64 ABI)
All intrinsics issue the `syscall` instruction directly (`rax = nr`, args in `rdi, rsi, rdx, r10, r8, r9`, clobbering `rcx, r11, memory`). Negative kernel returns `-errno` are preserved verbatim or mapped to the fail-closed ABI codes below.

| Intrinsic | Op ID | x86_64 `nr` | Registers | Required `effect(...)` bit(s) | Bounds / Mandatory Guard |
| --- | ---: | ---: | --- | --- | --- |
| `gs_cli_args` (entry) | `0` | — | `rsp` -> stack arena | `pure` (`0`) | `1 <= argc <= 64`, `total_bytes <= 4096` |
| `sys_write_fd(fd, ptr, len)` | `1` | `1` | `rdi=fd, rsi=ptr, rdx=len` | `stdout` (`2`) for `fd=1,2`; `fs_write` (`8`) for `fd>=3` | `0 <= fd <= 63`, `0 <= len <= 65536` |
| `sys_openat_nofollow(dirfd, path, flags, mode)` | `2` | `257` | `rdi=dirfd, rsi=path, rdx=flags\|O_NOFOLLOW, r10=mode` | `fs_read` (`4`) or `fs_write` (`8`) (`mask & 12 != 0`) | `dirfd == -100` (`AT_FDCWD`) or `0..63`; `1 <= path_len <= 4096`; **mandatory `O_NOFOLLOW` (`0400000` / `0x20000` / `131072`)** |
| `sys_read_fd(fd, buf, cap)` | `3` | `0` | `rdi=fd, rsi=buf, rdx=cap` | `stdin` (`1`) for `fd=0`; `fs_read` (`4`) for `fd>=3` | `0 <= fd <= 63`, `0 <= cap <= 65536` |
| `sys_close_fd(fd)` | `4` | `3` | `rdi=fd` | `fs_read` (`4`) or `fs_write` (`8`) or `net_unix` (`64`) (`mask & 76 != 0`) | `0 <= fd <= 63` |
| `sys_fstat_size(fd, stat_buf)` | `5` | `5` | `rdi=fd, rsi=stat_buf` | `fs_read` (`4`) or `fs_write` (`8`) (`mask & 12 != 0`) | `0 <= fd <= 63` |
| `sys_exit(code)` | `6` | `60` / `231` | `rdi=code` | `pure` (`0`) (always allowed) | `0 <= code <= 255` |

Notes:
- `O_CLOEXEC` (`02000000`) is recommended alongside `O_NOFOLLOW` (`0400000`) for all `openat(257)` calls.
- `sys_write_fd` to `fd=1` (stdout) or `fd=2` (stderr) requires `effect(stdout)` (`bit 2`). Writing to `fd=0` is rejected (`-202`).
- `sys_read_fd` from `fd=1` or `fd=2` is rejected (`-202`).

## 5. Fail-Closed Error Codes
- `-103`: unknown `effect_mask` outside `0..255`
- `-201`: `argc` out of `1..64` or `total_argv_bytes > 4096`
- `-202`: `fd` out of `0..63` or illegal direction (`read(1|2)` / `write(0)`)
- `-203`: `slice_len` out of bounds (`< 0`, `> 65536`, or `openat` path outside `1..4096`)
- `-204`: `sys_openat_nofollow` invoked without `O_NOFOLLOW` (`131072` / `0x20000` / `0400000`)
- `-205`: `effect_mask` missing the required effect bit for the intrinsic/fd
- `-206`: invalid `dirfd` (not `AT_FDCWD=-100` or `0..63`), invalid `exit_code` outside `0..255`, or unknown `op`

## 6. Composition with Static `effect(...)` & `seccomp-BPF`
1. The compiler collects the transitive union of `effect(...)` bits across all emitted intrinsics (table above) and verifies it is a subset of the entrypoint's declared `effect(...)` mask.
2. `selfhost-pure-gs/gates/effect-seccomp/seccomp_bpf_emit.elf` emits the exact `(6 + N) × 8 B` classic `struct sock_filter` program for that mask with `SECCOMP_RET_KILL_PROCESS` (`0x80000000`) default return.
3. Optional runtime enforcement installs `prctl(PR_SET_NO_NEW_PRIVS, 1)` + `seccomp(SECCOMP_SET_MODE_FILTER, ...)` immediately after `_start` packs `gs_cli_args` and before entering user code.

## 7. Pure-GS Reference Validator
`selfhost-pure-gs/gates/effect-seccomp/native_cli_abi_plan.gs` (compiled to zero-libc `native_cli_abi_plan.elf` via Frame ABI v1 `--regions 1 --scalars 0 --geo 16,0,0,0,0,0,0,0 --region-result`) implements the exact validation matrix in Sections 2–5 with zero `.c` files.
