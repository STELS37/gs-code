# Pure-GS Zero-Libc x86-64 Linux Runtime Library (`selfhost-pure-gs/runtime/`)

Reusable static zero-libc building blocks for standalone pure-GS ELF64 replacements (no Python, no Node, no glibc, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `env -i PATH=""`).

## ABI Contract
- Standard SysV AMD64 ABI (`rdi, rsi, rdx, rcx, r8, r9`, return in `rax`).
- Syscall primitives return `>= 0` on success, negative `-errno` on failure.
- No heap allocation (`brk`/`mmap`); all buffers use caller-supplied bounded `Arena` (`{ uint8_t *base; uint64_t cap; uint64_t pos; }`, 24 bytes).

## Phase 1 Modules (`80aabfe`)
1. **`gs_rt_fs.s`** (`1,432 B` `.o`) — `openat` (257), `openat_safe_create` (`O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW|O_CLOEXEC = 0xA00C1`), `read` (0), `write` (1), `write_all`, `close` (3), `fstat` (5), `lstat` (6), `rename` (82), `mkdir` (83), `unlink` (87), `fsync` (74), `getdents64` (217).
2. **`gs_rt_proc.s`** (`968 B` `.o`) — `fork` (57), `vfork` (58), `pipe2` (293), `execve` (59), `wait4` (61), `clock_gettime` (228), `nanosleep` (35), `exit_group` (231).
3. **`gs_rt_arena.s`** (`2,000 B` `.o`) — `arena_init`, `arena_reset`, `arena_alloc`, `append_bytes`, `append_u8`, `append_cstr`, `append_u64_dec`, `append_i64_dec` (`INT64_MIN`-safe), `mem_copy`, `mem_eq`, `cstr_len`, `slice_eq`.
4. **`gs_rt_json.s`** (`5,288 B` `.o`) — `gs_json_validate_strict` (RFC 8259, fail-closed: `-2` duplicate keys, `-3` depth > 32, `-4` control/escape, `-5` trailing garbage, `-6` overflow, `-7` > 4096 keys) + `gs_json_emit_str`, `gs_json_emit_kv_str`, `gs_json_emit_kv_i64`.

## Phase 2 Modules & First Standalone Tool (`670c154`)
5. **`gs_rt_net.s`** (`1,224 B` `.o`) — `socket` (41), `connect` (42), `sendto` (44), `recvfrom` (45), `shutdown` (48), `bind` (49), `listen` (50), `setsockopt` (54), `accept4` (288), `poll` (7), `epoll_create1` (291), `epoll_ctl` (233), `epoll_wait` (232).
6. **`gs_rt_crypto.s`** (`4,088 B` `.o`) — standalone FIPS 180-4 `gs_sha256` (stack-only, does NOT touch `src/selfhost/sha256.gs`), `gs_hex_encode`, `gs_hex_decode`, RFC 4648 `gs_b64_encode`, `gs_b64_decode`.
7. **`gs_doctor.elf`** (`9,288 B`, also installed at `selfhost-pure-gs/bin/gs_doctor.elf`) — standalone zero-libc replacement for the core filesystem/guard/stack checks of `scripts/gs-doctor.sh` (text & strict `--json` modes, zero shell forks, zero coreutils loops).

## Phase 3 Modules & `gs_http_probe.elf`
8. **`gs_rt_http.s`** (`4,488 B` `.o`) — zero-libc HTTP/1.1 client/request-builder & response parser built on `gs_rt_net.s` and `gs_rt_arena.s`: `gs_http_build_get`, `gs_http_find_header` (case-insensitive), `gs_http_parse_response` (`Content-Length`, status code, fail-closed `-4` on chunked `Transfer-Encoding`), `gs_http_get_ipv4` (bounded `poll` timeout `-3`, arena overflow `-5`). `HttpResp` layout (32 B): `[+0] status_code`, `[+8] header_len`, `[+16] body_ptr`, `[+24] body_len`.
9. **`gs_http_probe.elf`** (`13,112 B`, also installed at `selfhost-pure-gs/bin/gs_http_probe.elf`) — standalone zero-libc IPv4 HTTP/1.1 health-check/probe CLI replacing `curl` probes with strict `--json` output.
10. **`test_gs_rt_p3.elf`** (`8,880 B`) — live loopback HTTP/1.1 server/client roundtrip + parser/header/fail-closed test suite (`GS_RT_P3_SELFTEST=PASS 21/21`).

## Phase 4 Multi-Stage Compiler Driver (`gs_driver_p3.elf`)
11. **`gs_driver_p3.c` → `gs_driver_p3.elf`** (`15,744 B`, also installed at `selfhost-pure-gs/bin/gs_driver_p3.elf`) — standalone zero-libc multi-stage compiler driver compiled with `-ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os` and linked with `ld -static --no-dynamic-linker -s -nostdlib -e _start` against `gs_rt_{fs,proc,arena,json,crypto}.o`. Supports `--verify-stack [--json]`, `--fixed-point [--json]` (parallel 5-stage S1→S5 via `fork`/`execve`/`wait4`), `--det-compile <src.gs> <out.elf> [flags...]` (2x parallel deterministic compile + atomic `rename`), `--sha256 <file>`, and `--check-elf64 <file>`.

## Build & Verify
```sh
./build_and_test.sh
```
Verifies `INTERP=0 DYN_SEC=0 NEEDED=0` on all 6 binaries, executes `test_gs_rt.elf` (`38/38`), `test_gs_rt_p2.elf` (`32/32`), `test_gs_rt_p3.elf` (`21/21`), `gs_doctor.elf` (text + `--json`), `gs_driver_p3.elf` (`--verify-stack --json` + `--fixed-point --json`), and `sha256sum -c SHA256SUMS` (`21/21 OK`).

## Phase 5 Stdlib Primitives & Structured Diagnostics (`GS-SELFHOST-STDLIB-AND-CLI-DRIVER-PERFECTION`)
- **`gs_rt_fs.s`**: added `gs_sys_openat_ro_nofollow` (`O_RDONLY|O_NOFOLLOW|O_CLOEXEC = 0xA0000`), `gs_sys_read_all` (`-EINTR` retry), `gs_sys_pread64` (17), `gs_sys_lseek` (8), `gs_sys_ftruncate` (77), `gs_sys_faccessat` (269).
- **`gs_rt_proc.s`**: added `gs_sys_getpid` (39), `gs_sys_getppid` (110), `gs_sys_kill` (62), `gs_sys_dup2` (33).
- **`gs_rt_arena.s`**: added `gs_mem_zero`, `gs_cstr_eq`, `gs_arena_append_hex_u64`.
- **`gs_driver_p3.c`**: switched `read_file_and_hash` to `gs_sys_openat_ro_nofollow` + `gs_sys_read_all`, added structured stderr diagnostics (`ERR[<op>]: <path>: <ERRNO> (code=<n>)`), specific missing-arg usage errors for `--sha256` / `--check-elf64`, unknown-flag echo, path-overflow guard in `--det-compile`, and `--version`.
- **`test_gs_rt_p4.c` → `test_gs_rt_p4.elf`**: standalone zero-libc test suite for all new Phase 5 stdlib primitives (`env -i PATH=""`).
