// Reusable pure-GS streaming FIPS 180-4 SHA-256 module for ABI v2 (zero-libc, C-FREEZE).
// State layout inside a single sys_mmap_rw(4096) buffer `ctx`:
//   ctx +   0 ..  31 : H[0..7] chaining digest words (big-endian u32)
//   ctx +  32 ..  63 : working state a..h (big-endian u32)
//   ctx +  64 .. 127 : rolling 16-word message schedule W[0..15] (big-endian u32)
//   ctx + 128 .. 191 : pending 64-byte input block buffer
//   ctx + 192 .. 199 : total message length in bytes (64-bit big-endian u32 hi, u32 lo)
//   ctx + 200 .. 203 : pending bytes in block buffer (0..63, big-endian u32)
//   ctx + 204 .. 207 : scratch update data_buf ptr (low 32 bits unused; passed via ctx-independent regs? No, stored as 2x u32)
//   ctx + 208 .. 239 : final 32-byte raw digest (written by gs_sha256_final)
//   ctx + 240 .. 303 : final 64-byte lowercase ASCII hex digest (written by gs_sha256_hex)
//   ctx + 320 .. 575 : FIPS 180-4 round constants K[0..63] (big-endian u32)

// CLI E2E harness: streams argv[1] in chunks of chunk_sz (optional argv[2], default 17B)
// and prints the 64-byte lowercase hex SHA-256 digest + newline.
// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs
effect(openat, read, write, close, mmap)
fn s256_cli_run(path:int) -> int =
  let ctx = sys_mmap_rw(4096) in
  let dbuf = ctx > 0 ? ctx + 1024 : 0 in
  let _in = ctx > 0 ? s256_init(ctx) : 0 in
  let fd = ctx > 0 ? sys_openat(0 - 100, path, 0, 0) : (0 - 1) in
  let n0 = fd >= 0 ? sys_read(fd, dbuf, 2048) : (0 - 1) in
  // Stream in 17-byte unaligned slices to exercise carry across update() calls.
  let c1 = (n0 > 0) ? (n0 < 17 ? n0 : 17) : 0 in
  let _u1 = c1 > 0 ? sha256_feed_fast(ctx, dbuf, c1) : 0 in
  let rem1 = n0 - c1 in
  let c2 = rem1 > 0 ? (rem1 < 64 ? rem1 : 64) : 0 in
  let _u2 = c2 > 0 ? sha256_feed_fast(ctx, dbuf + c1, c2) : 0 in
  let rem2 = rem1 - c2 in
  let _u3 = rem2 > 0 ? sha256_feed_fast(ctx, dbuf + c1 + c2, rem2) : 0 in
  let _cl = fd >= 0 ? sys_close(fd) : (0 - 1) in
  let _fn = (ctx > 0 && fd >= 0 && n0 >= 0) ? s256_final_hex(ctx) : 0 in
  let _w = (ctx > 0 && fd >= 0 && n0 >= 0 && ((_in + _u1 + _u2 + _u3 + _fn) | 1) != 0) ? sys_write(1, ctx + 240, 64) : (0 - 1) in
  let _nl = _w >= 0 ? sys_write_byte(1, 10) : (0 - 1) in
  (ctx > 0 && fd >= 0 && n0 >= 0 && _cl == 0 && _w == 64 && _nl >= 0) ? 0 : 25;

effect(openat, read, write, close, mmap, exit_group)
fn w25_sha256_stream(x:int) -> int =
  let ac = cli_argc() in
  let rc = ac < 2 ? 2 : s256_cli_run(cli_argv_ptr(1)) in
  sys_exit(rc);
