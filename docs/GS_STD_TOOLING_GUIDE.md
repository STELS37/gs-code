# Pure-GS Zero-Libc Tooling Guide (`std/kit`)

`std/kit` is the Layer 2 batteries-included pure-GS zero-libc SDK covering Python's top-12 CLI/gate/test imports (`os`, `subprocess`, `pathlib`, `json`, `hashlib`, `struct`, `sys`, `tempfile`, `shutil`, `time`, `argparse`, `fcntl`) with zero external runtime dependencies (`PT_INTERP=0`, `PT_DYNAMIC=0`, `DT_NEEDED=0`, `env={}`).

## Modules

| Module | Replaces (Python) | Key API |
| --- | --- | --- |
| `std/arena.gs` | `struct`, `sys`, bytes/buffers | `arena_init`, `arena_alloc`, `arena_reset`, `slice_make/ptr/len/eq`, `sb_init/push_byte/push_slice/push_cstr/push_i64/finish_cstr`, `k_put_u32_le`, `k_get_u32_le`, `k_put_u64_le`, `k_get_u64_le`, `k_fx_*` syscalls |
| `std/fs_io.gs` | `os`, `pathlib`, `tempfile`, `shutil`, `fcntl` | `fs_path_safe`, `fs_read_all` (`O_NOFOLLOW`), `fs_write_atomic` (`O_EXCL\|O_NOFOLLOW` tmp -> `fsync` -> `rename` -> dir `fsync`), `fs_mkdtemp`, `fs_list_dir`, `fs_rm_rf`, `fs_flock_open`, `fs_flock` |
| `std/exec.gs` | `subprocess` | `exec_capture(prog, argv_ptrs, wrk, res, out_buf, out_cap, err_buf, err_cap, timeout_ms)` (`pipe2` + `fork`/`execve` with `env={}` + `wait4(WNOHANG)`/`CLOCK_MONOTONIC` poll + `SIGKILL`) |
| `std/hash_io.gs` | `hashlib` | `sha256_bytes(ctx, sl)`, `sha256_file(ctx, path, chunk, cap, scr)`, `sha256_eq_hex(ctx, exp_hex, scr)` (reuses `selfhost-pure-gs/src-clusters/shared_sha256_pure.gs`; fenced `src/selfhost/sha256.gs` untouched) |
| `std/json_io.gs` | `json` | `json_get_i64(sl, key, scr)`, `json_get_str(sl, key, out_buf, out_cap, scr)`, `jw_obj_open/close`, `jw_comma`, `jw_kv_str`, `jw_kv_i64` |
| `std/args.gs` | `argparse`, `sys.argv` | `arg_argc_live`, `arg_has(tbl, end, argc, flag, scr)`, `arg_str(tbl, end, argc, flag, default, scr)`, `arg_i64(tbl, end, argc, flag, default, scr)` |
| `std/test.gs` | `unittest`/`pytest`, `time` | `test_init`, `assert_eq`, `assert_str_eq`, `assert_rc`, `assert_sha256`, `bench_ns`, `test_finish` (`KIT_PASS`/`KIT_FAIL` + exit `0`/`1`) |

## Quick Start (1-Line `import std/kit` + Cached `./scripts/gs test`)

`scripts/gs-selfhost-compile.sh` and `./scripts/gs run|test` natively resolve `import std/kit` (or any individual module `import std/arena|fs_io|exec|hash_io|json_io|args|test`) into the full 8-module zero-libc topological chain with automatic CLI ABI, `--no-isolate`, `--regions 0`, and content-addressed `.gs-cache/bin/` caching (invalidated on source or SDK edits):

```bash
./scripts/gs new kit-test tests/my_gate.gs
./scripts/gs test tests/my_gate.gs
```

## Low-Level Explicit Build Command (`--cli --no-isolate`)

```bash
scripts/gs-selfhost-compile.sh my_gate.gs my_gate.elf \
  --dep selfhost-pure-gs/src-clusters/shared_sha256_pure.gs \
  --dep std/arena.gs \
  --dep std/fs_io.gs \
  --dep std/exec.gs \
  --dep std/hash_io.gs \
  --dep std/json_io.gs \
  --dep std/args.gs \
  --dep std/test.gs \
  --cli --no-isolate --scalar-result
```

Run under an empty environment:

```bash
env -i PATH= ./my_gate.elf
```

## Two Mandatory Compiler Rules

1. **Loops use `iterate(step_fn, count, init_acc, ctx)` — zero self-recursion.**
   `gs_driver_p3.elf` rejects self-recursive functions with `E_S2_RESOLVE`. Write a step function with signature:
   ```gs
   fn my_step(acc:int, i:int, ctx:int) -> int =
     let _w = ksb(acc, i, kb(ctx, i)) in
     acc + (_w & 0);
   ```
   Parameter order is `(acc, i, ctx)` — `acc` is first, loop index `i` is second, constant context `ctx` is third.

2. **Chain every side-effectful `let _x = ...` with `(_x & 0)` (DCE rule).**
   The compiler eliminates dead `let` bindings that do not flow into the return expression. Thread a zero-valued dependency token through sequential writes, syscalls, and assertions:
   ```gs
   let a1 = assert_eq(st, out, got1, exp1, nm) in
   let a2 = assert_eq(st + (a1 & 0), out, got2, exp2, nm) in
   test_finish(st + (a2 & 0), out);
   ```

## Minimal 30-Line Gate Example

```gs
// my_gate.gs — verifies atomic write + FIPS 180-4 SHA-256 + JSON round-trip.
effect(openat,write,read,fsync,rename,mkdirat,unlinkat,close,proc,clock_gettime,mmap)
fn main() -> int =
  let mem = k_fx_mmap(16384) in
  let st = mem in
  let out = mem + 64 in
  let scr = mem + 512 in
  let ctx = mem + 1024 in
  let a = arena_init(mem + 2048, 8192) in
  let _ti = test_init(st) in
  let jbuf = arena_alloc(a + (_ti & 0), 128) in
  let sbh = arena_alloc(a, 32) in
  let _si = sb_init(sbh, jbuf, 128) in
  let k = arena_alloc(a + (_si & 0), 8) in
  let _k0 = ksb(k, 0, 118) in
  let _kz = ksb(k + (_k0 & 0), 1, 0) in
  let _w0 = jw_obj_open(sbh + (_kz & 0)) in
  let _w1 = jw_kv_i64(sbh + (_w0 & 0), k, 7, scr) in
  let _w2 = jw_obj_close(sbh + (_w1 & 0)) in
  let sl = arena_alloc(a + (_w2 & 0), 16) in
  let _sm = slice_make(sl, sb_ptr(sbh), sb_len(sbh)) in
  let a1 = assert_eq(st + (_sm & 0), out, json_get_i64(sl, k, scr), 7, k) in
  let _h = sha256_bytes(ctx + (a1 & 0), sl) in
  let a2 = assert_eq(st + (_h & 0), out, kb(ctx, 240) != 0 ? 1 : 0, 1, k) in
  test_finish(st + (a2 & 0), out);
```

## Self-Test Verification

`std/kit_selftest.gs` compiles deterministically (`DET=2/2`) to `std/kit_selftest.elf` and verifies:
- `arena_init` / `arena_alloc` / `StrBuf` / `Slice`
- `arg_has` / `arg_i64`
- `fs_open_ro_nf` rejecting `..` (`-22`) and symlinks (`-40` `ELOOP`)
- `fs_mkdtemp`, `fs_write_atomic`, `fs_read_all`, `fs_list_dir`, `fs_rm_rf`
- concurrent `fs_flock` (`LOCK_EX|LOCK_NB`) contention across `fork()`
- `JsonWriter` + `json_get_i64` / `json_get_str`
- `sha256_bytes` FIPS 180-4 `"abc"` + 1-byte tamper rejection
- `exec_capture` under `env={}` (`/bin/echo HI`) + `SIGKILL` timeout watchdog (`/bin/sleep 5`, `timeout_ms=100`, `rc=-999`, `timed_out=1`)
- `bench_ns` monotonic timing
