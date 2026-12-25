# ABI v2: Variable-Length Wide RPC (`u64`/`u128`), CLI/Env & Minimal Sys Intrinsics

Status: **Normative Blueprint v2** (`GS-PILLAR1-WIDE-RPC-AND-SYS-INTRINSICS-BLUEPRINT`)
Extends: `docs/NATIVE_CLI_AND_SYSCALL_ABI_SPEC.md` (Normative v1, bits `0..7` / Op IDs `0..6`)
Composes with: `docs/EFFECT_SYSCALLS_AND_SECCOMP_BPF_SPEC.md`, `selfhost-pure-gs/gates/effect-seccomp/seccomp_bpf_emit.elf`, S1–S5 zero-libc linker (`selfhost-pure-gs/runtime/gs_rt_{fs,arena,proc,crypto}.s`).

## 1. Problem Statement
Current pure-GS executables compiled via `scripts/gs-selfhost-compile.sh` use the fixed-geometry Frame ABI v1:
- Fixed 32-bit `ints` regions (`<qqq> + <8i> + <8i> -> <8i>`, `88 B` stdin → `32 B` stdout).
- No `argv`/`envp` descriptor lowering in `_start` when running standalone CLI binaries.
- No variable-length `u64`/`u128` multi-command RPC framing (`CMD_*`, FNV-1a/64-bit hashes).
- No compiler-emitted intrinsics for `openat(O_NOFOLLOW)`, `getdents64`, or `gs_sha256`.

Live repository snapshot (`TOTAL_C = 727`, excluding `.git/`):
- `integration/`: **293** (`office-managers-zero-libc` 59, `greenchat-mjs-zero-libc` 56, `native-subsystems-zero-libc` 23, `http-zero-libc` 17, `office-managers` 14, `src-adapters-stdlib-zero-libc` 11, `greenchat-zero-libc` 7, `native-extra-zero-libc` 4, etc.)
- `scripts/`: **263** (`scripts/zero-libc-generators/` 260, `scripts/zero-libc-benchmarks/` 3)
- `test/`: **117** (`test/zero-libc-core-suites/` 117: 1 gate, 24 `verify_parity.py`-pinned `phase88..111`, 29 `core_tests_suite_gate` SHA-256/size-pinned `phase1..29`, 63 unpinned `gs_core_runtime.h` LE-`u64`/`i128` RPC harnesses)
- `selfhost-pure-gs/`: **44** (`gates/` 20, `src-clusters/` 14, `src/` 6, `runtime/` 3, other 1)
- `tools/`: **3** (`gs_std_dedup.c`, `gs_symstore_cas.c`, `symbol_store_core.c`)
- Other (`examples/` 3, `std/` 2, `src/` 1, `benchmarks/` 1): **7**

## 2. S1–S5 Linker `FLAGS` Extension (Bits `8..11`)
Existing ABI v1 flags occupy bits `0..7` (region/scalar/result geometry). ABI v2 reserves bits `8..11` in the S1–S5 ELF emitter header and linker flag word:

| Bit | Mask | CLI Flag | Semantics | Backward Compat |
| ---: | --- | --- | --- | --- |
| `8` | `0x100` | `--cli` | Emit `_start` prologue packing `argc`/`argv` into `gs_cli_args` (`MAX_ARGC=64`, `MAX_ARGV_BYTES=4096`) + `envp` allowlist descriptor (`gs_env_desc`, `MAX_ENV=32`, `MAX_ENV_BYTES=2048`). | `0` preserves stdin Frame ABI v1 |
| `9` | `0x200` | `--wide-rpc` | Enable variable-length LE `u64`/`u128` command framing on `fd=0`/`fd=1` (Section 3) + 64-bit/128-bit arithmetic helper calls (`__int128` lo/hi pair). | `0` preserves fixed `<8i>` |
| `10` | `0x400` | `--sys-fs-dir` | Link `gs_rt_fs.o` directory/file intrinsics (`openat` with mandatory `O_NOFOLLOW`, `getdents64`, `fstat`, `rename`, `unlink`, `fsync`). | Requires `effect(fs_read\|fs_write)` |
| `11` | `0x800` | `--sys-crypto` | Link `gs_rt_crypto.o` (`gs_sha256`, `gs_hex_encode`) intrinsic stubs callable directly from `.gs`. | Pure (`effect=0`), zero syscalls |

Bit combinations compose freely (`--cli --sys-fs-dir --sys-crypto` = `0xD00`). Missing a required `effect(...)` bit fails closed at link time with `-205`.

## 3. Variable-Length `u64`/`u128` Wide RPC Wire Format (`FLAGS & 0x200`)
Matches the existing `gs_core_runtime.h` harness contract so `test/zero-libc-core-suites/` can be replaced without changing external callers.

### 3.1 Request Stream (`fd=0`, Little-Endian)
Each frame is a self-describing command record (zero heap; bounded stack/static BSS ring `MAX_RPC_FRAME = 65536 B`):
- Offset `0..7`: `cmd_u64` (`u64`, command opcode `1..0xFFFF`; `0` = end-of-stream / flush)
- Offset `8..15`: `payload_len` (`u64`, exact byte length of payload, `0 <= payload_len <= 65520`)
- Offset `16..16+payload_len-1`: `payload` (packed LE `u64` / `u128` args or raw bytes)

### 3.2 Legacy Fixed-32B Compat Mode
When `payload_len == 0` is omitted and the caller sends raw `32 B` tuples `(cmd, a0, a1, a2)` (`4 × u64 LE`, as in `phase33/native_parser_core_harness.c`), S5 emits a 1-instruction length check (`cmp rax, 32`) on the first read when `--wide-rpc-fixed32` is selected alongside bit `9`.

### 3.3 Response Stream (`fd=1`, Little-Endian)
- Offset `0..3`: `rc_u32` (`0=OK`, `1=DOMAIN_ERR`, `2=BAD_INPUT`, `3=PRECOND_UNSAT`, `4=INVARIANT`, `5=OVERFLOW`)
- Offset `4..7`: `n_words` (`u32`, count of 8-byte LE `u64` words following, `0 <= n_words <= 1024`)
- Offset `8..8+8*n_words-1`: `words[0..n_words-1]` (`u64` LE; `i128`/`u128` values encoded as consecutive `(lo_u64, hi_u64)` pairs)

### 3.4 Register Lowering (x86_64 SysV Freestanding)
Pure-GS wide functions lower without heap or libc:
- Scalar `u64` args/returns: standard `rdi, rsi, rdx, rcx, r8, r9` → `rax`.
- Wide `u128`/`i128` values: consecutive register pair `(lo, hi)` (e.g. `(rdi, rsi)` input → `(rax, rdx)` return).
- Slice `(ptr, len)`: consecutive register pair `(ptr_u64, len_u64)` pointing into `.rodata` or bounded static BSS (`g_in[65536]`, `g_out[65536]`).
- Scratch aliasing guard: compiler MUST emit scratch writes strictly outside `[0..argc-1]` (or use separate BSS `g_scratch`), preventing the `out[2]` vs `args[2]` aliasing observed in `batch9/native_diophantine_bezout_gate.gs`.

## 4. `argv`/`env` & Minimal Sys Intrinsics (Op IDs `7..10`)
Extends Op IDs `0..6` from `docs/NATIVE_CLI_AND_SYSCALL_ABI_SPEC.md`:

| Intrinsic | Op ID | Backend / x86_64 `nr` | Registers | Required `effect` bit | Mandatory Guard |
| --- | ---: | --- | --- | --- | --- |
| `gs_env_desc` (entry) | `7` | `_start` stack scan | `rsp` -> stack arena | `pure` (`0`) | Allowlist-only (`PATH`, `LANG`, `TZ`, `GS_*`), `MAX_ENV=32`, `MAX_ENV_BYTES=2048`, fail closed `-207` on overflow |
| `sys_getdents64(fd, buf, cap)` | `8` | `217` | `rdi=fd, rsi=buf, rdx=cap` | `fs_read` (`4`) | `0 <= fd <= 63` opened with `O_DIRECTORY\|O_NOFOLLOW`, `cap <= 65536` |
| `gs_sha256_slice(ptr, len, out32)` | `9` | `gs_rt_crypto.s` | `rdi=ptr, rsi=len, rdx=out32` | `pure` (`0`) | `0 <= len <= 16777216`, `out32` 32-byte writable slice |
| `gs_hex_encode_slice(src, len, dst)` | `10` | `gs_rt_crypto.s` | `rdi=src, rsi=len, rdx=dst` | `pure` (`0`) | `dst_cap >= 2*len`, lowercase `[0-9a-f]` |

Fail-closed error codes added to v1 Section 5:
- `-207`: `envp` overflow or disallowed secret env access under strict sandbox
- `-208`: RPC frame `payload_len > 65520` or truncated read
- `-209`: `getdents64` called on non-directory fd or missing `O_NOFOLLOW`

### 4.1 Security / `seccomp-BPF` Integration
- `gs_sha256_slice` and `gs_hex_encode_slice` execute 100% in user space (`effect=0`), adding **zero** syscalls to the BPF allowlist.
- `sys_getdents64` (`nr=217`) is added to the `fs_read` (`bit 4`) BPF allowlist only when `FLAGS & 0x400` (`--sys-fs-dir`) is set.
- All `openat(257)` calls retain mandatory `O_NOFOLLOW` (`0400000`) enforced both at compile-time and by `gs_zero_libc_sec_gate.elf`.

## 5. Ordered Unblocking Table (Toward Zero Non-GS Code on Disk)
Live baseline: **`TOTAL_C = 727`** (after `6a5645b6` closed `native-extra-zero-libc` `19 -> 4`, `-15`).

| Step | ABI v2 Feature (`FLAGS`) | Target Directories | `.c` Unlocked | Key Prerequisite |
| ---: | --- | --- | ---: | --- |
| **1** | `--cli` (`0x100`) + `fs_ro` (`openat/read/write/close/fstat`) | `integration/greenchat-mjs-zero-libc/` (`56`), `integration/` `ARGV_WRITE` suites (`~83`) | **~134** | S1/S5 prologue emits `gs_cli_args` + `sys_write_fd` |
| **2** | `--wide-rpc` (`0x200`) (`u64`/`u128` frames, `(lo, hi)` pairs) | `test/zero-libc-core-suites/` unpinned (`63`, `phase30..87` + `wave-76-80/`) | **63** | Bounded 64 KiB LE `u64`/`u128` frame codec in S5 |
| **3** | `--sys-crypto` (`0x800`) (`gs_sha256_slice`, `gs_hex_encode_slice`) | `integration/native-extra-zero-libc/batch2,11`, `selfhost-pure-gs/gates/` crypto-only (`~6`) | **~8** | Link existing `gs_rt_crypto.o` symbol table into S5 |
| **4** | `--sys-fs-dir` (`0x400`) (`getdents64`, atomic `rename`/`unlink`/`fsync`) + `--sys-crypto` | `scripts/zero-libc-generators/` (`260`), `tools/` (`3`), `selfhost-pure-gs/gates/` (`~14`) | **~277** | Link existing `gs_rt_fs.o` + `gs_rt_crypto.o` |
| **5** | Unpin & re-attest SHA-256 suite gates | `test/zero-libc-core-suites/` pinned (`29` `phase1..29` + `24` `phase88..111` + `1` gate) | **54** | Update `core_tests_suite_gate` + `verify_parity.py` hashes after Step 2 |
| **6** | Remaining runtime/net/bench/pinned | `integration/office-managers*` (`73`), `integration/` misc (`~102`), `selfhost-pure-gs/src*` & `runtime/` (`23`), `examples/std/src/benchmarks` (`7`), `scripts/zero-libc-benchmarks` (`3`) | **~191** | Sibling-owned migrations + socket/epoll intrinsics |

*Cumulative Steps 1–4 directly unblock **~482** of the remaining `727` `.c` files with zero new `.c` files and full reuse of the already-audited `gs_rt_{fs,arena,proc,crypto}.s` assembly runtime.*

## 6. Verification Acceptance Criteria (for Pillar 1 Implementation)
1. Determinism: compiling the same `.gs` with `--cli --wide-rpc --sys-fs-dir --sys-crypto` twice produces byte-identical ELF64 (`DET=true`).
2. Static zero-libc: `INTERP=0 DYN_SEC=0 NEEDED=0`, passes `env -i PATH=""`.
3. Security gate: `./integration/security-audit-gate/gs_zero_libc_sec_gate.elf .` → `PASS violations=0`.
4. Master gate: `./integration/unified-master-gate/gs_unified_master_gate.elf .` → `43/43 PASS`.
5. Parity: `phase33/native_parser_core_harness.gs` reproduces exact 138-state FNV-1a checksum against the existing C reference before deleting `phase33/native_parser_core_harness.c`.
