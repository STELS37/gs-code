// RU1-RU2-RETIRE-NEXT-LEGACY-GATE-V2 (salts=134581..134600)
// Pure-GS zero-libc replacement for legacy /usr/local/sbin/myvpn-ensure-rsyslog-files.sh
// (actually a GCC-compiled C ELF binary) on myvpn-ru1-control and myvpn-ru2-control.
// Uses O_RDONLY|O_NOFOLLOW (131072), sys_fstat, iterate(), zero libc, zero forks.

/// Returns the unique module salt constant for myvpn_ensure_rsyslog_files.
fn w33_myvpn_rsyslog_files_salt() -> int = 134581;

/// Opens a file path read-only with O_NOFOLLOW to prevent symlink traversal.
effect(openat) fn rw_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Invokes fstat on an open file descriptor to inspect file type and mode.
effect(fstat)  fn rw_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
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

/// Reads a 32-bit little-endian integer from buffer b at offset off.
effect(mmap) fn rw_u32(p:int, off:int) -> int =
  rw_cb(p, off) |
  (rw_cb(p, off + 1) << 8) |
  (rw_cb(p, off + 2) << 16) |
  (rw_cb(p, off + 3) << 24);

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

/// Writes the '--selftest' flag literal into the scratch buffer.
effect(mmap) fn s_selftest(p:int) -> int =
  let _0 = rw_put(p, 0, 45) in
  let _1 = rw_put(p, 1, 45) in
  let _2 = rw_put(p, 2, 115) in
  let _3 = rw_put(p, 3, 101) in
  let _4 = rw_put(p, 4, 108) in
  let _5 = rw_put(p, 5, 102) in
  let _6 = rw_put(p, 6, 116) in
  let _7 = rw_put(p, 7, 101) in
  let _8 = rw_put(p, 8, 115) in
  let _9 = rw_put(p, 9, 116) in
  let _10 = rw_put(p, 10, 0) in
  10 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0);
/// Writes the '--check' flag literal into the scratch buffer.
effect(mmap) fn s_check(p:int) -> int =
  let _0 = rw_put(p, 0, 45) in
  let _1 = rw_put(p, 1, 45) in
  let _2 = rw_put(p, 2, 99) in
  let _3 = rw_put(p, 3, 104) in
  let _4 = rw_put(p, 4, 101) in
  let _5 = rw_put(p, 5, 99) in
  let _6 = rw_put(p, 6, 107) in
  let _7 = rw_put(p, 7, 0) in
  7 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);
/// Writes a negative test path literal for self-test verification.
effect(mmap) fn s_neg_path(p:int) -> int =
  let _0 = rw_put(p, 0, 47) in
  let _1 = rw_put(p, 1, 110) in
  let _2 = rw_put(p, 2, 111) in
  let _3 = rw_put(p, 3, 110) in
  let _4 = rw_put(p, 4, 101) in
  let _5 = rw_put(p, 5, 120) in
  let _6 = rw_put(p, 6, 105) in
  let _7 = rw_put(p, 7, 115) in
  let _8 = rw_put(p, 8, 116) in
  let _9 = rw_put(p, 9, 101) in
  let _10 = rw_put(p, 10, 110) in
  let _11 = rw_put(p, 11, 116) in
  let _12 = rw_put(p, 12, 95) in
  let _13 = rw_put(p, 13, 103) in
  let _14 = rw_put(p, 14, 115) in
  let _15 = rw_put(p, 15, 95) in
  let _16 = rw_put(p, 16, 114) in
  let _17 = rw_put(p, 17, 115) in
  let _18 = rw_put(p, 18, 121) in
  let _19 = rw_put(p, 19, 115) in
  let _20 = rw_put(p, 20, 108) in
  let _21 = rw_put(p, 21, 111) in
  let _22 = rw_put(p, 22, 103) in
  let _23 = rw_put(p, 23, 95) in
  let _24 = rw_put(p, 24, 116) in
  let _25 = rw_put(p, 25, 101) in
  let _26 = rw_put(p, 26, 115) in
  let _27 = rw_put(p, 27, 116) in
  let _28 = rw_put(p, 28, 95) in
  let _29 = rw_put(p, 29, 112) in
  let _30 = rw_put(p, 30, 97) in
  let _31 = rw_put(p, 31, 116) in
  let _32 = rw_put(p, 32, 104) in
  let _33 = rw_put(p, 33, 0) in
  33 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27 + _28 + _29 + _30 + _31 + _32 + _33) & 0);
/// Writes the self-test PASS status message literal.
effect(mmap) fn s_st_ok(p:int) -> int =
  let _0 = rw_put(p, 0, 83) in
  let _1 = rw_put(p, 1, 69) in
  let _2 = rw_put(p, 2, 76) in
  let _3 = rw_put(p, 3, 70) in
  let _4 = rw_put(p, 4, 84) in
  let _5 = rw_put(p, 5, 69) in
  let _6 = rw_put(p, 6, 83) in
  let _7 = rw_put(p, 7, 84) in
  let _8 = rw_put(p, 8, 61) in
  let _9 = rw_put(p, 9, 80) in
  let _10 = rw_put(p, 10, 65) in
  let _11 = rw_put(p, 11, 83) in
  let _12 = rw_put(p, 12, 83) in
  let _13 = rw_put(p, 13, 10) in
  14 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13) & 0);
/// Writes the self-test FAIL status message literal.
effect(mmap) fn s_st_fail(p:int) -> int =
  let _0 = rw_put(p, 0, 83) in
  let _1 = rw_put(p, 1, 69) in
  let _2 = rw_put(p, 2, 76) in
  let _3 = rw_put(p, 3, 70) in
  let _4 = rw_put(p, 4, 84) in
  let _5 = rw_put(p, 5, 69) in
  let _6 = rw_put(p, 6, 83) in
  let _7 = rw_put(p, 7, 84) in
  let _8 = rw_put(p, 8, 61) in
  let _9 = rw_put(p, 9, 70) in
  let _10 = rw_put(p, 10, 65) in
  let _11 = rw_put(p, 11, 73) in
  let _12 = rw_put(p, 12, 76) in
  let _13 = rw_put(p, 13, 10) in
  14 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13) & 0);
/// Writes the error message literal for invalid CLI arguments.
effect(mmap) fn s_bad_arg(p:int) -> int =
  let _0 = rw_put(p, 0, 69) in
  let _1 = rw_put(p, 1, 82) in
  let _2 = rw_put(p, 2, 82) in
  let _3 = rw_put(p, 3, 32) in
  let _4 = rw_put(p, 4, 98) in
  let _5 = rw_put(p, 5, 97) in
  let _6 = rw_put(p, 6, 100) in
  let _7 = rw_put(p, 7, 95) in
  let _8 = rw_put(p, 8, 97) in
  let _9 = rw_put(p, 9, 114) in
  let _10 = rw_put(p, 10, 103) in
  let _11 = rw_put(p, 11, 10) in
  12 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0);
/// Writes the OK status label for an individual rsyslog file check.
effect(mmap) fn s_chk_ok(p:int) -> int =
  let _0 = rw_put(p, 0, 67) in
  let _1 = rw_put(p, 1, 72) in
  let _2 = rw_put(p, 2, 69) in
  let _3 = rw_put(p, 3, 67) in
  let _4 = rw_put(p, 4, 75) in
  let _5 = rw_put(p, 5, 95) in
  let _6 = rw_put(p, 6, 79) in
  let _7 = rw_put(p, 7, 75) in
  let _8 = rw_put(p, 8, 10) in
  9 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);
/// Writes the FAIL status label for an individual rsyslog file check.
effect(mmap) fn s_chk_fail(p:int) -> int =
  let _0 = rw_put(p, 0, 67) in
  let _1 = rw_put(p, 1, 72) in
  let _2 = rw_put(p, 2, 69) in
  let _3 = rw_put(p, 3, 67) in
  let _4 = rw_put(p, 4, 75) in
  let _5 = rw_put(p, 5, 95) in
  let _6 = rw_put(p, 6, 70) in
  let _7 = rw_put(p, 7, 65) in
  let _8 = rw_put(p, 8, 73) in
  let _9 = rw_put(p, 9, 76) in
  let _10 = rw_put(p, 10, 10) in
  11 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0);
/// Writes the overall OK summary prefix.
effect(mmap) fn s_out_ok(p:int) -> int =
  let _0 = rw_put(p, 0, 114) in
  let _1 = rw_put(p, 1, 115) in
  let _2 = rw_put(p, 2, 121) in
  let _3 = rw_put(p, 3, 115) in
  let _4 = rw_put(p, 4, 108) in
  let _5 = rw_put(p, 5, 111) in
  let _6 = rw_put(p, 6, 103) in
  let _7 = rw_put(p, 7, 95) in
  let _8 = rw_put(p, 8, 111) in
  let _9 = rw_put(p, 9, 107) in
  let _10 = rw_put(p, 10, 61) in
  11 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0);
/// Writes the overall FAIL summary prefix.
effect(mmap) fn s_out_fail(p:int) -> int =
  let _0 = rw_put(p, 0, 32) in
  let _1 = rw_put(p, 1, 114) in
  let _2 = rw_put(p, 2, 115) in
  let _3 = rw_put(p, 3, 121) in
  let _4 = rw_put(p, 4, 115) in
  let _5 = rw_put(p, 5, 108) in
  let _6 = rw_put(p, 6, 111) in
  let _7 = rw_put(p, 7, 103) in
  let _8 = rw_put(p, 8, 95) in
  let _9 = rw_put(p, 9, 102) in
  let _10 = rw_put(p, 10, 97) in
  let _11 = rw_put(p, 11, 105) in
  let _12 = rw_put(p, 12, 108) in
  let _13 = rw_put(p, 13, 61) in
  14 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13) & 0);
/// Writes the 'rc=' summary field prefix.
effect(mmap) fn s_out_rc(p:int) -> int =
  let _0 = rw_put(p, 0, 32) in
  let _1 = rw_put(p, 1, 114) in
  let _2 = rw_put(p, 2, 99) in
  let _3 = rw_put(p, 3, 61) in
  4 + ((_0 + _1 + _2 + _3) & 0);
/// Writes a newline byte literal into the output buffer.
effect(mmap) fn s_out_nl(p:int) -> int =
  let _0 = rw_put(p, 0, 10) in
  1 + ((_0) & 0);
/// Writes managed rsyslog log path literal #0 into the buffer.
effect(mmap) fn s_log_0(p:int) -> int =
  let _0 = rw_put(p, 0, 47) in
  let _1 = rw_put(p, 1, 118) in
  let _2 = rw_put(p, 2, 97) in
  let _3 = rw_put(p, 3, 114) in
  let _4 = rw_put(p, 4, 47) in
  let _5 = rw_put(p, 5, 108) in
  let _6 = rw_put(p, 6, 111) in
  let _7 = rw_put(p, 7, 103) in
  let _8 = rw_put(p, 8, 47) in
  let _9 = rw_put(p, 9, 115) in
  let _10 = rw_put(p, 10, 121) in
  let _11 = rw_put(p, 11, 115) in
  let _12 = rw_put(p, 12, 108) in
  let _13 = rw_put(p, 13, 111) in
  let _14 = rw_put(p, 14, 103) in
  let _15 = rw_put(p, 15, 0) in
  15 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0);
/// Writes managed rsyslog log path literal #1 into the buffer.
effect(mmap) fn s_log_1(p:int) -> int =
  let _0 = rw_put(p, 0, 47) in
  let _1 = rw_put(p, 1, 118) in
  let _2 = rw_put(p, 2, 97) in
  let _3 = rw_put(p, 3, 114) in
  let _4 = rw_put(p, 4, 47) in
  let _5 = rw_put(p, 5, 108) in
  let _6 = rw_put(p, 6, 111) in
  let _7 = rw_put(p, 7, 103) in
  let _8 = rw_put(p, 8, 47) in
  let _9 = rw_put(p, 9, 97) in
  let _10 = rw_put(p, 10, 117) in
  let _11 = rw_put(p, 11, 116) in
  let _12 = rw_put(p, 12, 104) in
  let _13 = rw_put(p, 13, 46) in
  let _14 = rw_put(p, 14, 108) in
  let _15 = rw_put(p, 15, 111) in
  let _16 = rw_put(p, 16, 103) in
  let _17 = rw_put(p, 17, 0) in
  17 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17) & 0);
/// Writes managed rsyslog log path literal #2 into the buffer.
effect(mmap) fn s_log_2(p:int) -> int =
  let _0 = rw_put(p, 0, 47) in
  let _1 = rw_put(p, 1, 118) in
  let _2 = rw_put(p, 2, 97) in
  let _3 = rw_put(p, 3, 114) in
  let _4 = rw_put(p, 4, 47) in
  let _5 = rw_put(p, 5, 108) in
  let _6 = rw_put(p, 6, 111) in
  let _7 = rw_put(p, 7, 103) in
  let _8 = rw_put(p, 8, 47) in
  let _9 = rw_put(p, 9, 107) in
  let _10 = rw_put(p, 10, 101) in
  let _11 = rw_put(p, 11, 114) in
  let _12 = rw_put(p, 12, 110) in
  let _13 = rw_put(p, 13, 46) in
  let _14 = rw_put(p, 14, 108) in
  let _15 = rw_put(p, 15, 111) in
  let _16 = rw_put(p, 16, 103) in
  let _17 = rw_put(p, 17, 0) in
  17 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17) & 0);
/// Writes managed rsyslog log path literal #3 into the buffer.
effect(mmap) fn s_log_3(p:int) -> int =
  let _0 = rw_put(p, 0, 47) in
  let _1 = rw_put(p, 1, 118) in
  let _2 = rw_put(p, 2, 97) in
  let _3 = rw_put(p, 3, 114) in
  let _4 = rw_put(p, 4, 47) in
  let _5 = rw_put(p, 5, 108) in
  let _6 = rw_put(p, 6, 111) in
  let _7 = rw_put(p, 7, 103) in
  let _8 = rw_put(p, 8, 47) in
  let _9 = rw_put(p, 9, 109) in
  let _10 = rw_put(p, 10, 97) in
  let _11 = rw_put(p, 11, 105) in
  let _12 = rw_put(p, 12, 108) in
  let _13 = rw_put(p, 13, 46) in
  let _14 = rw_put(p, 14, 108) in
  let _15 = rw_put(p, 15, 111) in
  let _16 = rw_put(p, 16, 103) in
  let _17 = rw_put(p, 17, 0) in
  17 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17) & 0);
/// Writes managed rsyslog log path literal #4 into the buffer.
effect(mmap) fn s_log_4(p:int) -> int =
  let _0 = rw_put(p, 0, 47) in
  let _1 = rw_put(p, 1, 118) in
  let _2 = rw_put(p, 2, 97) in
  let _3 = rw_put(p, 3, 114) in
  let _4 = rw_put(p, 4, 47) in
  let _5 = rw_put(p, 5, 108) in
  let _6 = rw_put(p, 6, 111) in
  let _7 = rw_put(p, 7, 103) in
  let _8 = rw_put(p, 8, 47) in
  let _9 = rw_put(p, 9, 109) in
  let _10 = rw_put(p, 10, 97) in
  let _11 = rw_put(p, 11, 105) in
  let _12 = rw_put(p, 12, 108) in
  let _13 = rw_put(p, 13, 46) in
  let _14 = rw_put(p, 14, 101) in
  let _15 = rw_put(p, 15, 114) in
  let _16 = rw_put(p, 16, 114) in
  let _17 = rw_put(p, 17, 0) in
  17 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17) & 0);
/// Writes managed rsyslog log path literal #5 into the buffer.
effect(mmap) fn s_log_5(p:int) -> int =
  let _0 = rw_put(p, 0, 47) in
  let _1 = rw_put(p, 1, 118) in
  let _2 = rw_put(p, 2, 97) in
  let _3 = rw_put(p, 3, 114) in
  let _4 = rw_put(p, 4, 47) in
  let _5 = rw_put(p, 5, 108) in
  let _6 = rw_put(p, 6, 111) in
  let _7 = rw_put(p, 7, 103) in
  let _8 = rw_put(p, 8, 47) in
  let _9 = rw_put(p, 9, 117) in
  let _10 = rw_put(p, 10, 102) in
  let _11 = rw_put(p, 11, 119) in
  let _12 = rw_put(p, 12, 46) in
  let _13 = rw_put(p, 13, 108) in
  let _14 = rw_put(p, 14, 111) in
  let _15 = rw_put(p, 15, 103) in
  let _16 = rw_put(p, 16, 0) in
  16 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16) & 0);
/// Writes managed rsyslog log path literal #6 into the buffer.
effect(mmap) fn s_log_6(p:int) -> int =
  let _0 = rw_put(p, 0, 47) in
  let _1 = rw_put(p, 1, 118) in
  let _2 = rw_put(p, 2, 97) in
  let _3 = rw_put(p, 3, 114) in
  let _4 = rw_put(p, 4, 47) in
  let _5 = rw_put(p, 5, 108) in
  let _6 = rw_put(p, 6, 111) in
  let _7 = rw_put(p, 7, 103) in
  let _8 = rw_put(p, 8, 47) in
  let _9 = rw_put(p, 9, 99) in
  let _10 = rw_put(p, 10, 108) in
  let _11 = rw_put(p, 11, 111) in
  let _12 = rw_put(p, 12, 117) in
  let _13 = rw_put(p, 13, 100) in
  let _14 = rw_put(p, 14, 45) in
  let _15 = rw_put(p, 15, 105) in
  let _16 = rw_put(p, 16, 110) in
  let _17 = rw_put(p, 17, 105) in
  let _18 = rw_put(p, 18, 116) in
  let _19 = rw_put(p, 19, 46) in
  let _20 = rw_put(p, 20, 108) in
  let _21 = rw_put(p, 21, 111) in
  let _22 = rw_put(p, 22, 103) in
  let _23 = rw_put(p, 23, 0) in
  23 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23) & 0);
/// Writes managed rsyslog log path literal #7 into the buffer.
effect(mmap) fn s_log_7(p:int) -> int =
  let _0 = rw_put(p, 0, 47) in
  let _1 = rw_put(p, 1, 118) in
  let _2 = rw_put(p, 2, 97) in
  let _3 = rw_put(p, 3, 114) in
  let _4 = rw_put(p, 4, 47) in
  let _5 = rw_put(p, 5, 108) in
  let _6 = rw_put(p, 6, 111) in
  let _7 = rw_put(p, 7, 103) in
  let _8 = rw_put(p, 8, 47) in
  let _9 = rw_put(p, 9, 104) in
  let _10 = rw_put(p, 10, 97) in
  let _11 = rw_put(p, 11, 112) in
  let _12 = rw_put(p, 12, 114) in
  let _13 = rw_put(p, 13, 111) in
  let _14 = rw_put(p, 14, 120) in
  let _15 = rw_put(p, 15, 121) in
  let _16 = rw_put(p, 16, 46) in
  let _17 = rw_put(p, 17, 108) in
  let _18 = rw_put(p, 18, 111) in
  let _19 = rw_put(p, 19, 103) in
  let _20 = rw_put(p, 20, 0) in
  20 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20) & 0);

/// Loads the indexed managed rsyslog log file path into the path buffer.
effect(mmap) fn rw_load_log(p:int, idx:int) -> int =
  idx == 0 ? s_log_0(p) :
  idx == 1 ? s_log_1(p) :
  idx == 2 ? s_log_2(p) :
  idx == 3 ? s_log_3(p) :
  idx == 4 ? s_log_4(p) :
  idx == 5 ? s_log_5(p) :
  idx == 6 ? s_log_6(p) :
  s_log_7(p);

// Strict check: O_RDONLY|O_NOFOLLOW + fstat S_ISREG + mode 0640 (416) + uid 102 (syslog) + gid 4 (adm)
/// Checks a rsyslog log file with strict regular-file and mode validation.
effect(openat, fstat, close, mmap) fn rw_check_strict(path:int, st:int) -> int =
  let fd = rw_open_ro_nf(path) in
  fd < 0 ? 0 :
  (let fr = rw_fstat(fd, st) in
   let _cl = rw_close(fd) in
   fr != 0 ? (0 + (_cl & 0)) :
   (let mode = rw_u32(st, 24) in
    let uid = rw_u32(st, 28) in
    let gid = rw_u32(st, 32) in
    let is_reg = ((mode & 61440) == 32768) ? 1 : 0 in
    let perm_ok = ((mode & 511) == 416) ? 1 : 0 in
    let own_ok = (uid == 102 && gid == 4) ? 1 : 0 in
    ((is_reg == 1 && perm_ok == 1 && own_ok == 1) ? 1 : 0) + (_cl & 0)));

// Generic check: O_RDONLY|O_NOFOLLOW + fstat S_ISREG (for --check <path> / negative test)
/// Verifies an open file descriptor refers to a regular file.
effect(openat, fstat, close, mmap) fn rw_check_reg(path:int, st:int) -> int =
  let fd = rw_open_ro_nf(path) in
  fd < 0 ? 0 :
  (let fr = rw_fstat(fd, st) in
   let _cl = rw_close(fd) in
   fr != 0 ? (0 + (_cl & 0)) :
   (let mode = rw_u32(st, 24) in
    (((mode & 61440) == 32768) ? 1 : 0) + (_cl & 0)));

/// Validates one indexed managed rsyslog log path in the check loop.
effect(openat, fstat, close, mmap) fn rw_all_step(ctx:int, idx:int) -> int =
  let pbuf = buf_u64(ctx, 0) in
  let st = buf_u64(ctx, 8) in
  let ok = buf_u64(ctx, 16) in
  let _lp = rw_load_log(pbuf, idx) in
  let r = rw_check_strict(pbuf, st) in
  let _u = rw_put_u64(ctx, 16, ok + r) in
  ctx + ((_lp + _u) & 0);

/// Checks all 8 managed rsyslog log file paths and returns aggregate failures.
effect(openat, fstat, close, mmap, write) fn rw_run_all(mem:int) -> int =
  let ob = mem + 0 in
  let pbuf = mem + 256 in
  let st = mem + 512 in
  let ctx = mem + 1024 in
  let ictx = mem + 1280 in
  let tmp = mem + 1536 in
  let _0 = rw_put_u64(ctx, 0, pbuf) in
  let _1 = rw_put_u64(ctx, 8, st) in
  let _2 = rw_put_u64(ctx, 16, 0) in
  let c1 = iterate(rw_all_step, 8, ctx + ((_0 + _1 + _2) & 0)) in
  let ok = buf_u64(c1, 16) in
  let fail = 8 - ok in
  let rc = fail == 0 ? 0 : 1 in
  let _w0 = rw_emit_b(1, ob, s_out_ok(ob)) in
  let _w1 = rw_emit_u64(1, ictx, tmp, ok) in
  let _w2 = rw_emit_b(1, ob, s_out_fail(ob)) in
  let _w3 = rw_emit_u64(1, ictx, tmp, fail) in
  let _w4 = rw_emit_b(1, ob, s_out_rc(ob)) in
  let _w5 = rw_emit_u64(1, ictx, tmp, rc) in
  let _w6 = rw_emit_b(1, ob, s_out_nl(ob)) in
  rc + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0);

/// Dispatches CLI arguments (--selftest, --check) and prints check results.
effect(openat, fstat, close, mmap, write) fn rw_main() -> int =
  let mem = rw_mmap_rw(4096) in
  let ob = mem + 0 in
  let lit = mem + 256 in
  let st = mem + 512 in
  let argc = cli_argc() in
  argc == 1 ? rw_run_all(mem) :
  (let _lst = s_selftest(lit) in
   (argc == 2 && rw_streq(cli_argv_ptr(1), lit) == 1) ?
     (let _ln = s_neg_path(lit) in
      let neg = rw_check_reg(lit, st) in
      neg == 0 ?
        (let l = s_st_ok(ob) in let _w = rw_emit_b(1, ob, l) in 0 + ((_lst + _ln + _w) & 0)) :
        (let l = s_st_fail(ob) in let _w = rw_emit_b(1, ob, l) in 1 + ((_lst + _ln + _w) & 0))) :
   (let _lck = s_check(lit) in
    (argc == 3 && rw_streq(cli_argv_ptr(1), lit) == 1) ?
      (let ok = rw_check_reg(cli_argv_ptr(2), st) in
       ok == 1 ?
         (let l = s_chk_ok(ob) in let _w = rw_emit_b(1, ob, l) in 0 + ((_lst + _lck + _w) & 0)) :
         (let l = s_chk_fail(ob) in let _w = rw_emit_b(1, ob, l) in 1 + ((_lst + _lck + _w) & 0))) :
    (let l = s_bad_arg(ob) in let _w = rw_emit_b(1, ob, l) in 1 + ((_lst + _lck + _w) & 0))));

/// Entry point allocating the arena and invoking rw_main.
fn main() -> int = rw_main();
