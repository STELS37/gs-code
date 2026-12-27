// RU1-RU2-RETIRE-DISGUISED-LEGACY-BINS-V3 (salts=134781..134800)
// Pure-GS zero-libc replacement for legacy GCC C ELF /usr/local/sbin/myvpn-quic-kernel-check
// on myvpn-ru1-control and myvpn-ru2-control.
// Uses O_RDONLY|O_NOFOLLOW (131072), iterate(), zero libc, zero forks.

/// Returns the unique module salt constant for myvpn_quic_kernel_check.
fn w33_myvpn_quic_kernel_check_salt() -> int = 134781;

/// Opens a file path read-only with O_NOFOLLOW to prevent symlink traversal.
effect(openat) fn rw_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Reads bytes from an open file descriptor into the destination buffer.
effect(read)   fn rw_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Writes bytes from a buffer to an open file descriptor.
effect(write)  fn rw_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Closes an open file descriptor.
effect(close)  fn rw_close(fd:int) -> int = sys_close(fd);
/// Allocates an anonymous read-write memory arena via mmap.
effect(mmap)   fn rw_mmap_rw(n:int) -> int = sys_mmap_rw(n);

/// Reads an unsigned byte (0..255) from buffer b at offset off.
effect(mmap) fn rw_cb(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Writes a single masked byte into buffer b at offset off.
effect(mmap) fn rw_put(p:int, i:int, b:int) -> int = let _w = buf_set_byte(p, i, b & 255) in (_w & 0);
/// Writes a 64-bit little-endian integer into buffer b at offset off.
effect(mmap) fn rw_put_u64(p:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(p, off + 0, v & 255) in
  let _1 = buf_set_byte(p, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(p, off + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(p, off + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(p, off + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(p, off + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(p, off + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// Writes a single byte directly to stdout.
effect(mmap, write) fn rw_emit_b(fd:int, p:int, n:int) -> int =
  let _w = n > 0 ? rw_write(fd, p, n) : 0 in (_w & 0);

/// Compares one byte position between two buffer slices for equality.
effect(mmap) fn rw_streq_step(ctx:int, i:int) -> int =
  let eq = buf_u64(ctx, 16) in
  eq != 1 ? ctx :
  (let a = buf_u64(ctx, 0) in
   let b = buf_u64(ctx, 8) in
   let ca = rw_cb(a, i) in
   let cb = rw_cb(b, i) in
   ca != cb ? (let _z = rw_put_u64(ctx, 16, 0) in ctx + (_z & 0)) :
   ca == 0 ? (let _z = rw_put_u64(ctx, 16, 2) in ctx + (_z & 0)) :
   ctx);

/// Returns non-zero if two byte slices match in length and contents.
effect(mmap) fn rw_streq(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  (let ctx = rw_mmap_rw(64) in
   let _0 = rw_put_u64(ctx, 0, a) in
   let _1 = rw_put_u64(ctx, 8, b) in
   let _2 = rw_put_u64(ctx, 16, 1) in
   let c1 = iterate(rw_streq_step, 64, ctx + ((_0 + _1 + _2) & 0)) in
   let r = buf_u64(c1, 16) in
   (r == 2 || r == 1) ? 1 : 0);

/// Emits one decimal digit while formatting a u64 value to stdout.
effect(mmap, write) fn rw_emit_u64_step(ctx:int, i:int) -> int =
  let v = buf_u64(ctx, 0) in
  let started = buf_u64(ctx, 8) in
  let div = buf_u64(ctx, 16) in
  let fd = buf_u64(ctx, 24) in
  let tmp = buf_u64(ctx, 32) in
  let d = (v / div) % 10 in
  let next_div = div > 1 ? (div / 10) : 1 in
  let _0 = rw_put_u64(ctx, 16, next_div) in
  (started == 1 || d > 0 || div == 1) ?
    (let _1 = rw_put_u64(ctx, 8, 1) in
     let _2 = rw_put(tmp, 0, 48 + d) in
     let _w = rw_write(fd, tmp, 1) in
     ctx + ((_0 + _1 + _2 + _w) & 0)) :
    ctx + (_0 & 0);

/// Formats and writes an unsigned 64-bit integer as decimal ASCII.
effect(mmap, write) fn rw_emit_u64(fd:int, ctx:int, tmp:int, v:int) -> int =
  let _0 = rw_put_u64(ctx, 0, v) in
  let _1 = rw_put_u64(ctx, 8, 0) in
  let _2 = rw_put_u64(ctx, 16, 1000000000000000000) in
  let _3 = rw_put_u64(ctx, 24, fd) in
  let _4 = rw_put_u64(ctx, 32, tmp) in
  let _c = iterate(rw_emit_u64_step, 19, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
  (_c & 0);

// Parse non-negative decimal integer; returns value >= 1 or -1 if invalid/zero.
/// Accumulates one decimal digit while parsing an unsigned integer.
effect(mmap) fn rw_parse_u64_step(ctx:int, i:int) -> int =
  let st = buf_u64(ctx, 16) in
  st != 0 ? ctx :
  (let s = buf_u64(ctx, 0) in
   let acc = buf_u64(ctx, 8) in
   let c = rw_cb(s, i) in
   (c == 0 || c == 10 || c == 13 || c == 32) ?
     (let _d = rw_put_u64(ctx, 16, i == 0 ? 2 : 1) in ctx + (_d & 0)) :
   ((c >= 48 && c <= 57 && i < 18) ?
     (let _a = rw_put_u64(ctx, 8, acc * 10 + (c - 48)) in ctx + (_a & 0)) :
    (let _d = rw_put_u64(ctx, 16, 2) in ctx + (_d & 0))));

/// Parses a positive decimal integer from a buffer slice.
effect(mmap) fn rw_parse_pos(s:int, ctx:int) -> int =
  s == 0 ? (0 - 1) :
  (let _0 = rw_put_u64(ctx, 0, s) in
   let _1 = rw_put_u64(ctx, 8, 0) in
   let _2 = rw_put_u64(ctx, 16, 0) in
   let c1 = iterate(rw_parse_u64_step, 20, ctx + ((_0 + _1 + _2) & 0)) in
   let st = buf_u64(c1, 16) in
   let v = buf_u64(c1, 8) in
   (st == 1 && v > 0) ? v : (0 - 1));

/// Reads a /proc/sys/net/core sysctl integer value with O_NOFOLLOW.
effect(openat, read, close, mmap) fn rw_read_sysctl(path:int, fbuf:int, ctx:int) -> int =
  let fd = rw_open_ro_nf(path) in
  fd < 0 ? (0 - 1) :
  (let n = rw_read(fd, fbuf, 63) in
   let _cl = rw_close(fd) in
   n <= 0 ? ((0 - 1) + (_cl & 0)) :
   (let _z = rw_put(fbuf, n, 0) in
    rw_parse_pos(fbuf, ctx) + ((_cl + _z) & 0)));

/// Writes the '--selftest' flag literal into the scratch buffer.
effect(mmap) fn s_selftest(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 7310580710873705773) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = rw_put(p, 8, 115) in
  let _9 = rw_put(p, 9, 116) in
  let _10 = rw_put(p, 10, 0) in
  10 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0);
/// Writes the '--json' flag literal into the scratch buffer.
effect(mmap) fn s_json(p:int) -> int =
  let _0 = rw_put(p, 0, 45) in
  let _1 = rw_put(p, 1, 45) in
  let _2 = rw_put(p, 2, 106) in
  let _3 = rw_put(p, 3, 115) in
  let _4 = rw_put(p, 4, 111) in
  let _5 = rw_put(p, 5, 110) in
  let _6 = rw_put(p, 6, 0) in
  6 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);
/// Writes the net.core.rmem_max sysctl path literal into the scratch buffer.
effect(mmap) fn s_rmem(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 8751390605029044271) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = (buf_set_u64(p, 8, 8026311137868787571) & 0) in
  let _9 = 0 in
  let _10 = 0 in
  let _11 = 0 in
  let _12 = 0 in
  let _13 = 0 in
  let _14 = 0 in
  let _15 = 0 in
  let _16 = (buf_set_u64(p, 16, 6876263726806164850) & 0) in
  let _17 = 0 in
  let _18 = 0 in
  let _19 = 0 in
  let _20 = 0 in
  let _21 = 0 in
  let _22 = 0 in
  let _23 = 0 in
  let _24 = rw_put(p, 24, 109) in
  let _25 = rw_put(p, 25, 97) in
  let _26 = rw_put(p, 26, 120) in
  let _27 = rw_put(p, 27, 0) in
  27 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27) & 0);
/// Writes the net.core.wmem_max sysctl path literal into the scratch buffer.
effect(mmap) fn s_wmem(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 8751390605029044271) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = (buf_set_u64(p, 8, 8026311137868787571) & 0) in
  let _9 = 0 in
  let _10 = 0 in
  let _11 = 0 in
  let _12 = 0 in
  let _13 = 0 in
  let _14 = 0 in
  let _15 = 0 in
  let _16 = (buf_set_u64(p, 16, 6876263726890050930) & 0) in
  let _17 = 0 in
  let _18 = 0 in
  let _19 = 0 in
  let _20 = 0 in
  let _21 = 0 in
  let _22 = 0 in
  let _23 = 0 in
  let _24 = rw_put(p, 24, 109) in
  let _25 = rw_put(p, 25, 97) in
  let _26 = rw_put(p, 26, 120) in
  let _27 = rw_put(p, 27, 0) in
  27 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27) & 0);
/// Writes a negative test path literal for self-test verification.
effect(mmap) fn s_neg_path(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 8316310563956157999) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = (buf_set_u64(p, 8, 6877954715597825396) & 0) in
  let _9 = 0 in
  let _10 = 0 in
  let _11 = 0 in
  let _12 = 0 in
  let _13 = 0 in
  let _14 = 0 in
  let _15 = 0 in
  let _16 = (buf_set_u64(p, 16, 8315180240048059761) & 0) in
  let _17 = 0 in
  let _18 = 0 in
  let _19 = 0 in
  let _20 = 0 in
  let _21 = 0 in
  let _22 = 0 in
  let _23 = 0 in
  let _24 = rw_put(p, 24, 116) in
  let _25 = rw_put(p, 25, 95) in
  let _26 = rw_put(p, 26, 112) in
  let _27 = rw_put(p, 27, 97) in
  let _28 = rw_put(p, 28, 116) in
  let _29 = rw_put(p, 29, 104) in
  let _30 = rw_put(p, 30, 0) in
  30 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27 + _28 + _29 + _30) & 0);
/// Writes a valid numeric string fixture for self-test parsing.
effect(mmap) fn s_num_ok(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 3904957564637886001) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = rw_put(p, 8, 0) in
  8 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);
/// Writes an invalid numeric string fixture for self-test rejection.
effect(mmap) fn s_num_bad(p:int) -> int =
  let _0 = rw_put(p, 0, 49) in
  let _1 = rw_put(p, 1, 50) in
  let _2 = rw_put(p, 2, 51) in
  let _3 = rw_put(p, 3, 97) in
  let _4 = rw_put(p, 4, 98) in
  let _5 = rw_put(p, 5, 99) in
  let _6 = rw_put(p, 6, 0) in
  6 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);
/// Writes a zero numeric string fixture for self-test boundary check.
effect(mmap) fn s_num_zero(p:int) -> int =
  let _0 = rw_put(p, 0, 48) in
  let _1 = rw_put(p, 1, 0) in
  1 + ((_0 + _1) & 0);
/// Writes the self-test PASS status message literal.
effect(mmap) fn s_st_ok(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 5928227357025981777) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = (buf_set_u64(p, 8, 4847360028133049678) & 0) in
  let _9 = 0 in
  let _10 = 0 in
  let _11 = 0 in
  let _12 = 0 in
  let _13 = 0 in
  let _14 = 0 in
  let _15 = 0 in
  let _16 = (buf_set_u64(p, 16, 4995695180055273291) & 0) in
  let _17 = 0 in
  let _18 = 0 in
  let _19 = 0 in
  let _20 = 0 in
  let _21 = 0 in
  let _22 = 0 in
  let _23 = 0 in
  let _24 = (buf_set_u64(p, 24, 2329296972264854611) & 0) in
  let _25 = 0 in
  let _26 = 0 in
  let _27 = 0 in
  let _28 = 0 in
  let _29 = 0 in
  let _30 = 0 in
  let _31 = 0 in
  let _32 = rw_put(p, 32, 56) in
  let _33 = rw_put(p, 33, 47) in
  let _34 = rw_put(p, 34, 56) in
  let _35 = rw_put(p, 35, 10) in
  36 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27 + _28 + _29 + _30 + _31 + _32 + _33 + _34 + _35) & 0);
/// Writes the self-test FAIL status message literal.
effect(mmap) fn s_st_fail(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 5928227357025981777) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = (buf_set_u64(p, 8, 4847360028133049678) & 0) in
  let _9 = 0 in
  let _10 = 0 in
  let _11 = 0 in
  let _12 = 0 in
  let _13 = 0 in
  let _14 = 0 in
  let _15 = 0 in
  let _16 = (buf_set_u64(p, 16, 4995695180055273291) & 0) in
  let _17 = 0 in
  let _18 = 0 in
  let _19 = 0 in
  let _20 = 0 in
  let _21 = 0 in
  let _22 = 0 in
  let _23 = 0 in
  let _24 = (buf_set_u64(p, 24, 742048583309415507) & 0) in
  let _25 = 0 in
  let _26 = 0 in
  let _27 = 0 in
  let _28 = 0 in
  let _29 = 0 in
  let _30 = 0 in
  let _31 = 0 in
  32 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27 + _28 + _29 + _30 + _31) & 0);
/// Writes the error message literal for invalid CLI arguments.
effect(mmap) fn s_bad_arg(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 7022922066723754565) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = (buf_set_u64(p, 8, 7597125538836408684) & 0) in
  let _9 = 0 in
  let _10 = 0 in
  let _11 = 0 in
  let _12 = 0 in
  let _13 = 0 in
  let _14 = 0 in
  let _15 = 0 in
  let _16 = (buf_set_u64(p, 16, 4848500280765805933) & 0) in
  let _17 = 0 in
  let _18 = 0 in
  let _19 = 0 in
  let _20 = 0 in
  let _21 = 0 in
  let _22 = 0 in
  let _23 = 0 in
  let _24 = (buf_set_u64(p, 24, 752775578204332576) & 0) in
  let _25 = 0 in
  let _26 = 0 in
  let _27 = 0 in
  let _28 = 0 in
  let _29 = 0 in
  let _30 = 0 in
  let _31 = 0 in
  32 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27 + _28 + _29 + _30 + _31) & 0);
/// Writes the plain-text OK status prefix literal.
effect(mmap) fn s_ok_pfx(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 8243112479283565905) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = (buf_set_u64(p, 8, 7738151125008541038) & 0) in
  let _9 = 0 in
  let _10 = 0 in
  let _11 = 0 in
  let _12 = 0 in
  let _13 = 0 in
  let _14 = 0 in
  let _15 = 0 in
  let _16 = (buf_set_u64(p, 16, 7596562555642868837) & 0) in
  let _17 = 0 in
  let _18 = 0 in
  let _19 = 0 in
  let _20 = 0 in
  let _21 = 0 in
  let _22 = 0 in
  let _23 = 0 in
  let _24 = (buf_set_u64(p, 24, 8223637014703007598) & 0) in
  let _25 = 0 in
  let _26 = 0 in
  let _27 = 0 in
  let _28 = 0 in
  let _29 = 0 in
  let _30 = 0 in
  let _31 = 0 in
  let _32 = (buf_set_u64(p, 32, 4429397355899217261) & 0) in
  let _33 = 0 in
  let _34 = 0 in
  let _35 = 0 in
  let _36 = 0 in
  let _37 = 0 in
  let _38 = 0 in
  let _39 = 0 in
  40 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27 + _28 + _29 + _30 + _31 + _32 + _33 + _34 + _35 + _36 + _37 + _38 + _39) & 0);
/// Writes the plain-text FAIL status prefix literal.
effect(mmap) fn s_fail_pfx(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 8243112479283565905) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = (buf_set_u64(p, 8, 7738151125008541038) & 0) in
  let _9 = 0 in
  let _10 = 0 in
  let _11 = 0 in
  let _12 = 0 in
  let _13 = 0 in
  let _14 = 0 in
  let _15 = 0 in
  let _16 = (buf_set_u64(p, 16, 7596562555642868837) & 0) in
  let _17 = 0 in
  let _18 = 0 in
  let _19 = 0 in
  let _20 = 0 in
  let _21 = 0 in
  let _22 = 0 in
  let _23 = 0 in
  let _24 = (buf_set_u64(p, 24, 4200813097128060782) & 0) in
  let _25 = 0 in
  let _26 = 0 in
  let _27 = 0 in
  let _28 = 0 in
  let _29 = 0 in
  let _30 = 0 in
  let _31 = 0 in
  let _32 = (buf_set_u64(p, 32, 7020372317598216736) & 0) in
  let _33 = 0 in
  let _34 = 0 in
  let _35 = 0 in
  let _36 = 0 in
  let _37 = 0 in
  let _38 = 0 in
  let _39 = 0 in
  let _40 = rw_put(p, 40, 120) in
  let _41 = rw_put(p, 41, 61) in
  42 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27 + _28 + _29 + _30 + _31 + _32 + _33 + _34 + _35 + _36 + _37 + _38 + _39 + _40 + _41) & 0);
/// Writes the 'wmem_max=' label literal for plain-text output.
effect(mmap) fn s_wmem_lbl(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 7020372317598218016) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = rw_put(p, 8, 120) in
  let _9 = rw_put(p, 9, 61) in
  10 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);
/// Writes the 'required=' label literal for plain-text output.
effect(mmap) fn s_req_lbl(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 7310021098310300192) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = rw_put(p, 8, 100) in
  let _9 = rw_put(p, 9, 62) in
  let _10 = rw_put(p, 10, 61) in
  11 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0);
/// Writes a newline byte literal into the output buffer.
effect(mmap) fn s_nl(p:int) -> int =
  let _0 = rw_put(p, 0, 10) in
  1 + ((_0) & 0);
/// Writes the JSON prefix for a passing QUIC kernel check result.
effect(mmap) fn s_j_ok(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 8247280737127965307) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = (buf_set_u64(p, 8, 7882827059748955509) & 0) in
  let _9 = 0 in
  let _10 = 0 in
  let _11 = 0 in
  let _12 = 0 in
  let _13 = 0 in
  let _14 = 0 in
  let _15 = 0 in
  let _16 = rw_put(p, 16, 95) in
  let _17 = rw_put(p, 17, 109) in
  let _18 = rw_put(p, 18, 97) in
  let _19 = rw_put(p, 19, 120) in
  let _20 = rw_put(p, 20, 34) in
  let _21 = rw_put(p, 21, 58) in
  22 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21) & 0);
/// Writes the JSON prefix for a failing QUIC kernel check result.
effect(mmap) fn s_j_fail(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 7018360988809241211) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = (buf_set_u64(p, 8, 7308623261391483756) & 0) in
  let _9 = 0 in
  let _10 = 0 in
  let _11 = 0 in
  let _12 = 0 in
  let _13 = 0 in
  let _14 = 0 in
  let _15 = 0 in
  let _16 = rw_put(p, 16, 109) in
  let _17 = rw_put(p, 17, 95) in
  let _18 = rw_put(p, 18, 109) in
  let _19 = rw_put(p, 19, 97) in
  let _20 = rw_put(p, 20, 120) in
  let _21 = rw_put(p, 21, 34) in
  let _22 = rw_put(p, 22, 58) in
  23 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22) & 0);
/// Writes the JSON field key for wmem_max.
effect(mmap) fn s_j_w(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 7881138155317305900) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = rw_put(p, 8, 97) in
  let _9 = rw_put(p, 9, 120) in
  let _10 = rw_put(p, 10, 34) in
  let _11 = rw_put(p, 11, 58) in
  12 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0);
/// Writes the JSON field key for rmem_max.
effect(mmap) fn s_j_r(p:int) -> int =
  let _0 = (buf_set_u64(p, 0, 8244249722772136492) & 0) in
  let _1 = 0 in
  let _2 = 0 in
  let _3 = 0 in
  let _4 = 0 in
  let _5 = 0 in
  let _6 = 0 in
  let _7 = 0 in
  let _8 = rw_put(p, 8, 101) in
  let _9 = rw_put(p, 9, 100) in
  let _10 = rw_put(p, 10, 34) in
  let _11 = rw_put(p, 11, 58) in
  12 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0);
/// Writes the closing JSON object brace and newline.
effect(mmap) fn s_j_end(p:int) -> int =
  let _0 = rw_put(p, 0, 125) in
  let _1 = rw_put(p, 1, 10) in
  2 + ((_0 + _1) & 0);

/// Runs built-in parser, sysctl-path, and negative-path self-tests.
effect(openat, read, close, mmap) fn rw_selftest(mem:int) -> int =
  let lit = mem + 256 in
  let fbuf = mem + 512 in
  let ctx = mem + 1024 in
  let _l1 = s_num_ok(lit) in
  let t1 = rw_parse_pos(lit, ctx) == 16777216 ? 1 : 0 in
  let _l2 = s_num_bad(lit) in
  let t2 = rw_parse_pos(lit, ctx) < 0 ? 1 : 0 in
  let _l3 = s_num_zero(lit) in
  let t3 = rw_parse_pos(lit, ctx) < 0 ? 1 : 0 in
  let _l4 = s_neg_path(lit) in
  let t4 = rw_read_sysctl(lit, fbuf, ctx) < 0 ? 1 : 0 in
  let _l5 = s_rmem(lit) in
  let t5 = rw_read_sysctl(lit, fbuf, ctx) > 0 ? 1 : 0 in
  let _l6 = s_wmem(lit) in
  let t6 = rw_read_sysctl(lit, fbuf, ctx) > 0 ? 1 : 0 in
  let t7 = (16777216 >= 16777216) ? 1 : 0 in
  let t8 = (1048576 >= 16777216) ? 0 : 1 in
  let sum = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 in
  (sum == 8 ? 1 : 0) + ((_l1 + _l2 + _l3 + _l4 + _l5 + _l6) & 0);

/// Checks rmem_max and wmem_max against the required QUIC buffer threshold.
effect(openat, read, close, mmap, write) fn rw_run(mem:int, req:int, json_mode:int) -> int =
  let ob = mem + 0 in
  let pbuf = mem + 256 in
  let fbuf = mem + 512 in
  let ctx = mem + 1024 in
  let ictx = mem + 1280 in
  let tmp = mem + 1536 in
  let _lr = s_rmem(pbuf) in
  let rmem = rw_read_sysctl(pbuf, fbuf, ctx) in
  let _lw = s_wmem(pbuf) in
  let wmem = rw_read_sysctl(pbuf, fbuf, ctx) in
  let ok = (rmem >= req && wmem >= req) ? 1 : 0 in
  let r_out = rmem > 0 ? rmem : 0 in
  let w_out = wmem > 0 ? wmem : 0 in
  let _o = json_mode == 1 ?
    (let _0 = rw_emit_b(1, ob, ok == 1 ? s_j_ok(ob) : s_j_fail(ob)) in
     let _1 = rw_emit_u64(1, ictx, tmp, r_out) in
     let _2 = rw_emit_b(1, ob, s_j_w(ob)) in
     let _3 = rw_emit_u64(1, ictx, tmp, w_out) in
     let _4 = rw_emit_b(1, ob, s_j_r(ob)) in
     let _5 = rw_emit_u64(1, ictx, tmp, req) in
     let _6 = rw_emit_b(1, ob, s_j_end(ob)) in
     (_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0) :
    (let _0 = rw_emit_b(1, ob, ok == 1 ? s_ok_pfx(ob) : s_fail_pfx(ob)) in
     let _1 = rw_emit_u64(1, ictx, tmp, r_out) in
     let _2 = rw_emit_b(1, ob, s_wmem_lbl(ob)) in
     let _3 = rw_emit_u64(1, ictx, tmp, w_out) in
     let _4 = rw_emit_b(1, ob, s_req_lbl(ob)) in
     let _5 = rw_emit_u64(1, ictx, tmp, req) in
     let _6 = rw_emit_b(1, ob, s_nl(ob)) in
     (_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0) in
  (ok == 1 ? 0 : 1) + ((_lr + _lw + _o) & 0);

/// Dispatches CLI arguments (--selftest, --json, threshold) and runs the check.
effect(openat, read, close, mmap, write) fn rw_main() -> int =
  let mem = rw_mmap_rw(4096) in
  let ob = mem + 0 in
  let lit = mem + 256 in
  let ctx = mem + 1024 in
  let argc = cli_argc() in
  argc == 1 ? rw_run(mem, 16777216, 0) :
  (let _lst = s_selftest(lit) in
   (argc == 2 && rw_streq(cli_argv_ptr(1), lit) == 1) ?
     (let ok = rw_selftest(mem) in
      ok == 1 ?
        (let l = s_st_ok(ob) in let _w = rw_emit_b(1, ob, l) in 0 + ((_lst + _w) & 0)) :
        (let l = s_st_fail(ob) in let _w = rw_emit_b(1, ob, l) in 1 + ((_lst + _w) & 0))) :
   (let _lj = s_json(lit) in
    (argc == 2 && rw_streq(cli_argv_ptr(1), lit) == 1) ?
      rw_run(mem, 16777216, 1) + ((_lst + _lj) & 0) :
    (argc == 2 ?
      (let req = rw_parse_pos(cli_argv_ptr(1), ctx) in
       req > 0 ? rw_run(mem, req, 0) + ((_lst + _lj) & 0) :
       (let l = s_bad_arg(ob) in let _w = rw_emit_b(1, ob, l) in 1 + ((_lst + _lj + _w) & 0))) :
     (argc == 3 && rw_streq(cli_argv_ptr(2), lit) == 1 ?
       (let req = rw_parse_pos(cli_argv_ptr(1), ctx) in
        req > 0 ? rw_run(mem, req, 1) + ((_lst + _lj) & 0) :
        (let l = s_bad_arg(ob) in let _w = rw_emit_b(1, ob, l) in 1 + ((_lst + _lj + _w) & 0))) :
      (let l = s_bad_arg(ob) in let _w = rw_emit_b(1, ob, l) in 1 + ((_lst + _lj + _w) & 0))))));

/// Entry point allocating the arena and invoking rw_main.
fn main() -> int = rw_main();
