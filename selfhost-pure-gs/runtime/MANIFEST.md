# Pure-GS Zero-Libc x86-64 Linux Runtime Library (`selfhost-pure-gs/runtime/`)

Reusable static zero-libc building blocks for standalone pure-GS ELF64 replacements (no Python, no Node, no glibc, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `env -i PATH=""`).

## ABI Contract
- Standard SysV AMD64 ABI (`rdi, rsi, rdx, rcx, r8, r9`, return in `rax`).
- Syscall primitives return `>= 0` on success, negative `-errno` on failure.
- No heap allocation (`brk`/`mmap`); all buffers use caller-supplied bounded `Arena` (`{ uint8_t *base; uint64_t cap; uint64_t pos; }`, 24 bytes).

## Modules
1. **`gs_rt_fs.s`** — Filesystem & directory syscalls:
   - `gs_sys_openat` (257), `gs_sys_openat_safe_create` (`O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW|O_CLOEXEC` = `0xA00C1`)
   - `gs_sys_read` (0), `gs_sys_write` (1), `gs_sys_write_all` (retries `-EINTR`, fails `-EIO` on 0-byte write)
   - `gs_sys_close` (3), `gs_sys_fstat` (5), `gs_sys_lstat` (6)
   - `gs_sys_rename` (82), `gs_sys_mkdir` (83), `gs_sys_unlink` (87), `gs_sys_fsync` (74), `gs_sys_getdents64` (217)
2. **`gs_rt_proc.s`** — Process & time syscalls:
   - `gs_sys_fork` (57), `gs_sys_vfork` (58, preserves return address), `gs_sys_pipe2` (293), `gs_sys_execve` (59), `gs_sys_wait4` (61)
   - `gs_sys_clock_gettime` (228), `gs_sys_nanosleep` (35), `gs_sys_exit_group` (231)
3. **`gs_rt_arena.s`** — Bounded arena byte-buffer & slice primitives:
   - `gs_arena_init`, `gs_arena_reset`, `gs_arena_alloc` (overflow-safe alignment)
   - `gs_arena_append_bytes`, `gs_arena_append_u8`, `gs_arena_append_cstr`, `gs_arena_append_u64_dec`, `gs_arena_append_i64_dec` (`INT64_MIN`-safe)
   - `gs_mem_copy`, `gs_mem_eq`, `gs_cstr_len`, `gs_slice_eq`
4. **`gs_rt_json.s`** — Strict RFC 8259 JSON validator + canonical serializer:
   - `gs_json_validate_strict(buf, len, scratch_arena)`
   - Error codes: `0=OK`, `-1=syntax/EOF`, `-2=duplicate key (fail-closed)`, `-3=depth > 32`, `-4=control char/bad escape`, `-5=trailing garbage`, `-6=arena overflow`, `-7=object > 64 keys`
   - `gs_json_emit_str`, `gs_json_emit_kv_str`, `gs_json_emit_kv_i64`

## Build & Verify
```sh
./build_and_test.sh
```
Assembles all modules with `as --64`, links `test_gs_rt.elf` with `ld -static --no-dynamic-linker -s`, checks `INTERP=0 DYN_SEC=0 NEEDED=0`, executes `env -i PATH="" ./test_gs_rt.elf` (`38/38` checks), and verifies `SHA256SUMS`.
