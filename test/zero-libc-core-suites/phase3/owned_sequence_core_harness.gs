// Pure-GS zero-libc port: phase3/owned_sequence_core_harness

effect(mmap, write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap, read) fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr32le(b:int, off:int, v:int) -> int =
  (buf_set_byte(b, off, v & 255) +
   buf_set_byte(b, off + 1, (v >> 8) & 255) +
   buf_set_byte(b, off + 2, (v >> 16) & 255) +
   buf_set_byte(b, off + 3, (v >> 24) & 255)) & 0;

effect(mmap)
fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = wr32le(b, off, v) in
  let _1 = wr32le(b, off + 4, v >> 32) in
  (_0 + _1) & 0;

effect(mmap)
fn rd16le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64le(b:int, off:int) -> int =
  rd32le(b, off) | (rd32le(b, off + 4) << 32);

fn sext32(v:int) -> int =
  let x = v & 4294967295 in
  (x & 2147483648) != 0 ? (x - 4294967296) : x;

fn sext8(v:int) -> int =
  let x = v & 255 in
  (x & 128) != 0 ? (x - 256) : x;

fn u_gt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sa > sb ? 1 : 0) : (a > b ? 1 : 0);

fn u_lt(a:int, b:int) -> int = u_gt(b, a);
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;

fn abs64(x:int) -> int = x < 0 ? (0 - x) : x;

effect(mmap)
fn strlen_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  buf_byte(p, i) == 0 ? (let _ = wr64le(box, 8, 1) + wr64le(box, 16, i) in box + (_ & 0)) : box;

effect(mmap)
fn c_strlen(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
  let _1 = iterate(strlen_step, 1024, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 16);

effect(mmap)
fn streq_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let a = rd64le(box, 0) in
  let b = rd64le(box, 8) in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? (let _ = wr64le(box, 16, 1) + wr64le(box, 24, 0) in box + (_ & 0)) :
  ca == 0 ? (let _ = wr64le(box, 16, 1) + wr64le(box, 24, 1) in box + (_ & 0)) : box;

effect(mmap)
fn c_streq(box:int, a:int, b:int) -> int =
  let _0 = wr64le(box, 0, a) + wr64le(box, 8, b) + wr64le(box, 16, 0) + wr64le(box, 24, 0) in
  let _1 = iterate(streq_step, 1024, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 24);

effect(mmap, write)
fn wr_cstr(fd:int, box:int, p:int) -> int =
  let n = c_strlen(box, p) in
  n <= 0 ? 0 : fx_write(fd, p, n);

effect(mmap)
fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap)
fn argc_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _ = wr64le(box, 0, i) + wr64le(box, 8, 1) in box + (_ & 0)) : box;

effect(mmap)
fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 0) + wr64le(box, 8, 0) in
  let _1 = iterate(argc_step, 64, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 0);

effect(mmap, read)
fn read_stdin_step(box:int, i:int) -> int =
  let done = rd64le(box, 24) in
  done != 0 ? box :
  let in_buf = rd64le(box, 0) in
  let max_in = rd64le(box, 8) in
  let total = rd64le(box, 16) in
  total >= max_in ? (let _ = wr64le(box, 24, 1) + wr64le(box, 32, 3) in box + (_ & 0)) :
  let r = fx_read(0, in_buf + total, max_in - total) in
  r < 0 ? (let _ = wr64le(box, 24, 1) + wr64le(box, 32, 2) in box + (_ & 0)) :
  r == 0 ? (let _ = wr64le(box, 24, 1) + wr64le(box, 32, 0) in box + (_ & 0)) :
  (let _ = wr64le(box, 16, total + r) in box + (_ & 0));

effect(mmap, read)
fn read_all_stdin(box:int, in_buf:int, max_in:int, err_out:int) -> int =
  let _0 = wr64le(box, 0, in_buf) + wr64le(box, 8, max_in) + wr64le(box, 16, 0) + wr64le(box, 24, 0) + wr64le(box, 32, 0) in
  let _1 = iterate(read_stdin_step, 4096, box + (_0 & 0)) in
  let err = rd64le(box + (_1 & 0), 32) in
  let _2 = wr64le(err_out, 0, err) in
  rd64le(box + ((_1 + _2) & 0), 16);

effect(mmap, write)
fn emit_resp32(out:int, rc:int, o0:int, o1:int, o2:int) -> int =
  let _0 = wr64le(out, 0, rc & 4294967295) + wr64le(out, 8, o0) + wr64le(out, 16, o1) + wr64le(out, 24, o2) in
  fx_write(1, out + (_0 & 0), 32);

effect(mmap, write)
fn emit_resp40(out:int, rc:int, o0:int, o1:int, o2:int, o3:int) -> int =
  let _0 = wr64le(out, 0, rc) + wr64le(out, 8, o0) + wr64le(out, 16, o1) + wr64le(out, 24, o2) + wr64le(out, 32, o3) in
  fx_write(1, out + (_0 & 0), 40);

fn fnv1a_byte(h:int, b:int) -> int =
  (h ^ (b & 255)) * 1099511628211;

fn fnv1a_u64(h:int, v:int) -> int =
  let h0 = fnv1a_byte(h, v) in
  let h1 = fnv1a_byte(h0, v >> 8) in
  let h2 = fnv1a_byte(h1, v >> 16) in
  let h3 = fnv1a_byte(h2, v >> 24) in
  let h4 = fnv1a_byte(h3, v >> 32) in
  let h5 = fnv1a_byte(h4, v >> 40) in
  let h6 = fnv1a_byte(h5, v >> 48) in
  fnv1a_byte(h6, v >> 56);

fn mix64(x:int) -> int =
  let a = (x ^ ((x >> 30) & 17179869183)) * (0 - 4658895280553007687) in
  let b = (a ^ ((a >> 27) & 137438953471)) * (0 - 7723592293110705685) in
  b ^ ((b >> 31) & 8589934591);


effect(mmap)
fn i128_set(p:int, lo:int, hi:int) -> int =
  (wr64le(p, 0, lo) + wr64le(p, 8, hi)) & 0;

effect(mmap)
fn i128_from_i64(p:int, v:int) -> int =
  i128_set(p, v, v < 0 ? (0 - 1) : 0);

effect(mmap)
fn i128_add(out:int, a:int, b:int) -> int =
  let alo = rd64le(a, 0) in
  let ahi = rd64le(a, 8) in
  let blo = rd64le(b, 0) in
  let bhi = rd64le(b, 8) in
  let lo = alo + blo in
  let carry = u_lt(lo, alo) in
  i128_set(out, lo, ahi + bhi + carry);

effect(mmap)
fn i128_sub(out:int, a:int, b:int) -> int =
  let alo = rd64le(a, 0) in
  let ahi = rd64le(a, 8) in
  let blo = rd64le(b, 0) in
  let bhi = rd64le(b, 8) in
  let lo = alo - blo in
  let borrow = u_lt(alo, blo) in
  i128_set(out, lo, ahi - bhi - borrow);

effect(mmap)
fn i128_neg(out:int, a:int) -> int =
  let alo = rd64le(a, 0) in
  let ahi = rd64le(a, 8) in
  let lo = 0 - alo in
  let borrow = alo != 0 ? 1 : 0 in
  i128_set(out, lo, (0 - ahi) - borrow);

fn u64_mul_hi(a:int, b:int) -> int =
  let a0 = a & 4294967295 in
  let a1 = (a >> 32) & 4294967295 in
  let b0 = b & 4294967295 in
  let b1 = (b >> 32) & 4294967295 in
  let p00 = a0 * b0 in
  let p01 = a0 * b1 in
  let p10 = a1 * b0 in
  let p11 = a1 * b1 in
  let mid = ((p00 >> 32) & 4294967295) + (p01 & 4294967295) + (p10 & 4294967295) in
  p11 + ((p01 >> 32) & 4294967295) + ((p10 >> 32) & 4294967295) + ((mid >> 32) & 4294967295);

effect(mmap)
fn i128_mul(out:int, a:int, b:int) -> int =
  let alo = rd64le(a, 0) in
  let ahi = rd64le(a, 8) in
  let blo = rd64le(b, 0) in
  let bhi = rd64le(b, 8) in
  let lo = alo * blo in
  let hi = u64_mul_hi(alo, blo) + alo * bhi + ahi * blo in
  i128_set(out, lo, hi);

effect(mmap)
fn i128_cmp(a:int, b:int) -> int =
  let ahi = rd64le(a, 8) in
  let bhi = rd64le(b, 8) in
  ahi != bhi ? (ahi < bhi ? (0 - 1) : 1) :
  let alo = rd64le(a, 0) in
  let blo = rd64le(b, 0) in
  alo == blo ? 0 : (u_lt(alo, blo) != 0 ? (0 - 1) : 1);

effect(mmap)
fn i128_fits_i64(a:int) -> int =
  let lo = rd64le(a, 0) in
  let hi = rd64le(a, 8) in
  let sgn = lo < 0 ? (0 - 1) : 0 in
  hi == sgn ? 1 : 0;

effect(mmap)
fn i128_shr1(out:int, a:int) -> int =
  let lo = rd64le(a, 0) in
  let hi = rd64le(a, 8) in
  let nlo = ((lo >> 1) & 9223372036854775807) | ((hi & 1) << 63) in
  let nhi = hi >> 1 in
  i128_set(out, nlo, nhi);

effect(mmap) fn s_selftest(m:int) -> int = let p = m + 4096 in let _ = (buf_set_byte(p, 0, 45) + buf_set_byte(p, 1, 45) + buf_set_byte(p, 2, 115) + buf_set_byte(p, 3, 101) + buf_set_byte(p, 4, 108) + buf_set_byte(p, 5, 102) + buf_set_byte(p, 6, 116) + buf_set_byte(p, 7, 101) + buf_set_byte(p, 8, 115) + buf_set_byte(p, 9, 116) + buf_set_byte(p, 10, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_op(m:int) -> int = let p = m + 4112 in let _ = (buf_set_byte(p, 0, 45) + buf_set_byte(p, 1, 45) + buf_set_byte(p, 2, 111) + buf_set_byte(p, 3, 112) + buf_set_byte(p, 4, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_pass(m:int) -> int = let p = m + 4120 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 80) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 83) + buf_set_byte(p, 12, 83) + buf_set_byte(p, 13, 61) + buf_set_byte(p, 14, 52) + buf_set_byte(p, 15, 47) + buf_set_byte(p, 16, 52) + buf_set_byte(p, 17, 10) + buf_set_byte(p, 18, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_fail(m:int) -> int = let p = m + 4144 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 70) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 73) + buf_set_byte(p, 12, 76) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_usage(m:int) -> int = let p = m + 4160 in let _ = (buf_set_byte(p, 0, 117) + buf_set_byte(p, 1, 115) + buf_set_byte(p, 2, 97) + buf_set_byte(p, 3, 103) + buf_set_byte(p, 4, 101) + buf_set_byte(p, 5, 58) + buf_set_byte(p, 6, 32) + buf_set_byte(p, 7, 111) + buf_set_byte(p, 8, 119) + buf_set_byte(p, 9, 110) + buf_set_byte(p, 10, 101) + buf_set_byte(p, 11, 100) + buf_set_byte(p, 12, 95) + buf_set_byte(p, 13, 115) + buf_set_byte(p, 14, 101) + buf_set_byte(p, 15, 113) + buf_set_byte(p, 16, 117) + buf_set_byte(p, 17, 101) + buf_set_byte(p, 18, 110) + buf_set_byte(p, 19, 99) + buf_set_byte(p, 20, 101) + buf_set_byte(p, 21, 95) + buf_set_byte(p, 22, 99) + buf_set_byte(p, 23, 111) + buf_set_byte(p, 24, 114) + buf_set_byte(p, 25, 101) + buf_set_byte(p, 26, 95) + buf_set_byte(p, 27, 104) + buf_set_byte(p, 28, 97) + buf_set_byte(p, 29, 114) + buf_set_byte(p, 30, 110) + buf_set_byte(p, 31, 101) + buf_set_byte(p, 32, 115) + buf_set_byte(p, 33, 115) + buf_set_byte(p, 34, 46) + buf_set_byte(p, 35, 101) + buf_set_byte(p, 36, 108) + buf_set_byte(p, 37, 102) + buf_set_byte(p, 38, 32) + buf_set_byte(p, 39, 45) + buf_set_byte(p, 40, 45) + buf_set_byte(p, 41, 115) + buf_set_byte(p, 42, 101) + buf_set_byte(p, 43, 108) + buf_set_byte(p, 44, 102) + buf_set_byte(p, 45, 116) + buf_set_byte(p, 46, 101) + buf_set_byte(p, 47, 115) + buf_set_byte(p, 48, 116) + buf_set_byte(p, 49, 32) + buf_set_byte(p, 50, 124) + buf_set_byte(p, 51, 32) + buf_set_byte(p, 52, 45) + buf_set_byte(p, 53, 45) + buf_set_byte(p, 54, 111) + buf_set_byte(p, 55, 112) + buf_set_byte(p, 56, 32) + buf_set_byte(p, 57, 60) + buf_set_byte(p, 58, 110) + buf_set_byte(p, 59, 97) + buf_set_byte(p, 60, 109) + buf_set_byte(p, 61, 101) + buf_set_byte(p, 62, 62) + buf_set_byte(p, 63, 10) + buf_set_byte(p, 64, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_unk(m:int) -> int = let p = m + 4232 in let _ = (buf_set_byte(p, 0, 117) + buf_set_byte(p, 1, 110) + buf_set_byte(p, 2, 107) + buf_set_byte(p, 3, 110) + buf_set_byte(p, 4, 111) + buf_set_byte(p, 5, 119) + buf_set_byte(p, 6, 110) + buf_set_byte(p, 7, 32) + buf_set_byte(p, 8, 45) + buf_set_byte(p, 9, 45) + buf_set_byte(p, 10, 111) + buf_set_byte(p, 11, 112) + buf_set_byte(p, 12, 10) + buf_set_byte(p, 13, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_sf(m:int) -> int = let p = m + 4248 in let _ = (buf_set_byte(p, 0, 115) + buf_set_byte(p, 1, 101) + buf_set_byte(p, 2, 108) + buf_set_byte(p, 3, 101) + buf_set_byte(p, 4, 99) + buf_set_byte(p, 5, 116) + buf_set_byte(p, 6, 95) + buf_set_byte(p, 7, 102) + buf_set_byte(p, 8, 111) + buf_set_byte(p, 9, 114) + buf_set_byte(p, 10, 109) + buf_set_byte(p, 11, 97) + buf_set_byte(p, 12, 116) + buf_set_byte(p, 13, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_ps(m:int) -> int = let p = m + 4264 in let _ = (buf_set_byte(p, 0, 112) + buf_set_byte(p, 1, 97) + buf_set_byte(p, 2, 105) + buf_set_byte(p, 3, 114) + buf_set_byte(p, 4, 95) + buf_set_byte(p, 5, 115) + buf_set_byte(p, 6, 116) + buf_set_byte(p, 7, 97) + buf_set_byte(p, 8, 103) + buf_set_byte(p, 9, 101) + buf_set_byte(p, 10, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_pr(m:int) -> int = let p = m + 4280 in let _ = (buf_set_byte(p, 0, 112) + buf_set_byte(p, 1, 97) + buf_set_byte(p, 2, 105) + buf_set_byte(p, 3, 114) + buf_set_byte(p, 4, 95) + buf_set_byte(p, 5, 114) + buf_set_byte(p, 6, 117) + buf_set_byte(p, 7, 110) + buf_set_byte(p, 8, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_dr(m:int) -> int = let p = m + 4296 in let _ = (buf_set_byte(p, 0, 100) + buf_set_byte(p, 1, 101) + buf_set_byte(p, 2, 109) + buf_set_byte(p, 3, 97) + buf_set_byte(p, 4, 110) + buf_set_byte(p, 5, 100) + buf_set_byte(p, 6, 95) + buf_set_byte(p, 7, 114) + buf_set_byte(p, 8, 101) + buf_set_byte(p, 9, 112) + buf_set_byte(p, 10, 111) + buf_set_byte(p, 11, 114) + buf_set_byte(p, 12, 116) + buf_set_byte(p, 13, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_do(m:int) -> int = let p = m + 4312 in let _ = (buf_set_byte(p, 0, 100) + buf_set_byte(p, 1, 101) + buf_set_byte(p, 2, 109) + buf_set_byte(p, 3, 97) + buf_set_byte(p, 4, 110) + buf_set_byte(p, 5, 100) + buf_set_byte(p, 6, 95) + buf_set_byte(p, 7, 111) + buf_set_byte(p, 8, 108) + buf_set_byte(p, 9, 100) + buf_set_byte(p, 10, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_drd(m:int) -> int = let p = m + 4328 in let _ = (buf_set_byte(p, 0, 100) + buf_set_byte(p, 1, 101) + buf_set_byte(p, 2, 109) + buf_set_byte(p, 3, 97) + buf_set_byte(p, 4, 110) + buf_set_byte(p, 5, 100) + buf_set_byte(p, 6, 95) + buf_set_byte(p, 7, 114) + buf_set_byte(p, 8, 101) + buf_set_byte(p, 9, 97) + buf_set_byte(p, 10, 100) + buf_set_byte(p, 11, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_dp(m:int) -> int = let p = m + 4344 in let _ = (buf_set_byte(p, 0, 100) + buf_set_byte(p, 1, 101) + buf_set_byte(p, 2, 109) + buf_set_byte(p, 3, 97) + buf_set_byte(p, 4, 110) + buf_set_byte(p, 5, 100) + buf_set_byte(p, 6, 95) + buf_set_byte(p, 7, 112) + buf_set_byte(p, 8, 111) + buf_set_byte(p, 9, 115) + buf_set_byte(p, 10, 105) + buf_set_byte(p, 11, 116) + buf_set_byte(p, 12, 105) + buf_set_byte(p, 13, 118) + buf_set_byte(p, 14, 101) + buf_set_byte(p, 15, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_db(m:int) -> int = let p = m + 4360 in let _ = (buf_set_byte(p, 0, 100) + buf_set_byte(p, 1, 101) + buf_set_byte(p, 2, 109) + buf_set_byte(p, 3, 97) + buf_set_byte(p, 4, 110) + buf_set_byte(p, 5, 100) + buf_set_byte(p, 6, 95) + buf_set_byte(p, 7, 98) + buf_set_byte(p, 8, 111) + buf_set_byte(p, 9, 116) + buf_set_byte(p, 10, 104) + buf_set_byte(p, 11, 0)) & 0 in p + (_ & 0);

effect(mmap)
fn checked_add(err_p:int, a:int, b:int) -> int =
  let r = a + b in
  let ov = ((a >= 0 && b >= 0 && r < 0) || (a < 0 && b < 0 && r >= 0)) ? 1 : 0 in
  ov != 0 ? (let _ = wr64le(err_p, 0, 3) in 0 + (_ & 0)) : r;

effect(mmap)
fn checked_sub(err_p:int, a:int, b:int) -> int =
  let r = a - b in
  let ov = ((a >= 0 && b < 0 && r < 0) || (a < 0 && b >= 0 && r >= 0)) ? 1 : 0 in
  ov != 0 ? (let _ = wr64le(err_p, 0, 3) in 0 + (_ & 0)) : r;

effect(mmap, read)
fn read_big_step(box:int, i:int) -> int =
  let done = rd64le(box, 24) in
  done != 0 ? box :
  let in_buf = rd64le(box, 0) in
  let max_in = rd64le(box, 8) in
  let total = rd64le(box, 16) in
  total >= max_in ? (let _ = wr64le(box, 24, 1) + wr64le(box, 32, 3) in box + (_ & 0)) :
  let r = fx_read(0, in_buf + total, max_in - total) in
  r < 0 ? (let _ = wr64le(box, 24, 1) + wr64le(box, 32, 2) in box + (_ & 0)) :
  r == 0 ? (let _ = wr64le(box, 24, 1) + wr64le(box, 32, 0) in box + (_ & 0)) :
  (let _ = wr64le(box, 16, total + r) in box + (_ & 0));

effect(mmap, read)
fn read_big_stdin(box:int, in_buf:int, max_in:int, err_out:int) -> int =
  let _0 = wr64le(box, 0, in_buf) + wr64le(box, 8, max_in) + wr64le(box, 16, 0) + wr64le(box, 24, 0) + wr64le(box, 32, 0) in
  let _1 = iterate(read_big_step, 131072, box + (_0 & 0)) in
  let err = rd64le(box + (_1 & 0), 32) in
  let _2 = wr64le(err_out, 0, err) in
  rd64le(box + ((_1 + _2) & 0), 16);

effect(mmap)
fn copy_i64_step(ctx:int, i:int) -> int =
  let src = rd64le(ctx, 0) in
  let dst = rd64le(ctx, 8) in
  let _ = wr64le(dst, i * 8, rd64le(src, i * 8)) in
  ctx + (_ & 0);

effect(mmap)
fn pair_pass_step(ctx:int, i:int) -> int =
  let err_p = rd64le(ctx, 24) in
  rd64le(err_p, 0) != 0 ? ctx :
  let work = rd64le(ctx, 0) in
  let len = rd64le(ctx, 8) in
  let k = rd64le(ctx, 16) in
  u_ge(i, len) != 0 ? ctx :
  let old = rd64le(work, i * 8) in
  let v1 = checked_add(err_p, old, k) in
  let _0 = rd64le(err_p, 0) == 0 ? wr64le(work, i * 8, v1) : 0 in
  let _1 = (rd64le(err_p, 0) == 0 && u_lt(i + 1, len) != 0) ?
             (let v2 = checked_sub(err_p, old, k) in
              rd64le(err_p, 0) == 0 ? wr64le(work, (i + 1) * 8, v2) : 0) : 0 in
  ctx + ((_0 + _1) & 0);

effect(mmap)
fn apply_pair_pass(ctx:int, work:int, len:int, n:int, k:int, err_p:int) -> int =
  let _0 = wr64le(ctx, 0, work) + wr64le(ctx, 8, len) + wr64le(ctx, 16, k) + wr64le(ctx, 24, err_p) in
  iterate(pair_pass_step, n, ctx + (_0 & 0)) & 0;

effect(mmap)
fn select_format(w:int, val:int, n:int, k:int) -> int =
  let tn = w + 0 in let tk = w + 16 in let td = w + 32 in let tv = w + 48 in
  let te = w + 64 in let tlo = w + 80 in let thi = w + 96 in let c = w + 112 in
  let _0 = i128_from_i64(tn, n) + i128_from_i64(tk, k) + i128_from_i64(tv, val) in
  let _1 = i128_mul(td, tn + (_0 & 0), tk + (_0 & 0)) in
  let _2 = i128_add(te, tv + (_0 & 0), td + (_1 & 0)) in
  let vv = tv + (_2 & 0) in
  let ee = te + (_2 & 0) in
  let v_lt_e = i128_cmp(vv, ee) < 0 ? 1 : 0 in
  let _3 = v_lt_e != 0 ?
    (i128_set(tlo, rd64le(vv, 0), rd64le(vv, 8)) + i128_set(thi, rd64le(ee, 0), rd64le(ee, 8))) :
    (i128_set(tlo, rd64le(ee, 0), rd64le(ee, 8)) + i128_set(thi, rd64le(vv, 0), rd64le(vv, 8))) in
  let lo = tlo + (_3 & 0) in
  let hi = thi + (_3 & 0) in
  let _c0 = i128_from_i64(c, 0 - 2147483648) in
  let ge_s32min = i128_cmp(lo, c + (_c0 & 0)) >= 0 ? 1 : 0 in
  let _c1 = i128_from_i64(c, 2147483647) in
  let le_s32max = i128_cmp(hi, c + (_c1 & 0)) <= 0 ? 1 : 0 in
  (ge_s32min != 0 && le_s32max != 0) ? 0 :
  let _c2 = i128_from_i64(c, 0) in
  let ge_0 = i128_cmp(lo, c + (_c2 & 0)) >= 0 ? 1 : 0 in
  let _c3 = i128_from_i64(c, 4294967295) in
  let le_u32max = i128_cmp(hi, c + (_c3 & 0)) <= 0 ? 1 : 0 in
  (val > 2147483647 && ge_0 != 0 && le_u32max != 0) ? 1 :
  let _c4 = i128_from_i64(c, 0 - 9007199254740991) in
  let ge_safe = i128_cmp(lo, c + (_c4 & 0)) >= 0 ? 1 : 0 in
  let _c5 = i128_from_i64(c, 9007199254740991) in
  let le_safe = i128_cmp(hi, c + (_c5 & 0)) <= 0 ? 1 : 0 in
  (ge_safe != 0 && le_safe != 0) ? 2 : 3;

effect(mmap, write)
fn wr_i64_le(out:int, v:int) -> int =
  let _ = wr64le(out, 0, v) in
  fx_write(1, out + (_ & 0), 8);

effect(mmap, write)
fn run_selftest(m:int, box:int, ctx:int, w:int, work:int, err_p:int) -> int =
  let _0 = wr64le(err_p, 0, 0) + wr64le(work, 0, 10) + wr64le(work, 8, 20) + wr64le(work, 16, 30) in
  let _1 = apply_pair_pass(ctx, work + (_0 & 0), 3, 2, 0 - 3, err_p) in
  let p1 = (rd64le(work + (_1 & 0), 0) == 7 && rd64le(work + (_1 & 0), 8) == 10 && rd64le(work + (_1 & 0), 16) == 16) ? 1 : 0 in
  let _2 = apply_pair_pass(ctx, work + (_1 & 0), 3, 2, 0 - 3, err_p) in
  let p2 = (rd64le(work + (_2 & 0), 0) == 4 && rd64le(work + (_2 & 0), 8) == 7 && rd64le(work + (_2 & 0), 16) == 13) ? 1 : 0 in
  let p3 = (select_format(w, 0 - 2147483648, 4, 1) == 0 &&
            select_format(w, 2147483647, 4, 1) == 2 &&
            select_format(w, 4294967295, 4, 0 - 1) == 1 &&
            select_format(w, 4294967295, 4, 1) == 2 &&
            select_format(w, 0 - 2147483648, 4, 0 - 1) == 2 &&
            select_format(w, 9007199254740991, 4, 1) == 3) ? 1 : 0 in
  let _3 = wr64le(work, 0, 10) + wr64le(work, 8, 20) + wr64le(work, 16, 30) in
  let _4 = apply_pair_pass(ctx, work + (_3 & 0), 3, 2, 3, err_p) in
  let ww = work + (_4 & 0) in
  let p4 = ((rd64le(ww, 0) + rd64le(ww, 8) + rd64le(ww, 16)) == 27 && (rd64le(ww, 0) + rd64le(ww, 8) + 10) == 33) ? 1 : 0 in
  (p1 + p2 + p3 + p4) == 4 ?
    (let _ = wr_cstr(1, box, s_pass(m)) in 0 + (_ & 0)) :
    (let _ = wr_cstr(2, box, s_fail(m)) in 1 + (_ & 0));

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 0 in
  let err_out = m + 512 in
  let err_p = m + 544 in
  let out = m + 576 in
  let ctx = m + 640 in
  let w = m + 1024 in
  let in_buf = m + 16384 in
  let work = m + 540672 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(box, 1), s_selftest(m)) != 0) ?
    run_selftest(m, box, ctx, w, work, err_p) :
  (ac != 3 || c_streq(box, argv_ptr(box, 1), s_op(m)) == 0) ?
    (let _ = wr_cstr(2, box, s_usage(m)) in 2 + (_ & 0)) :
  (let nb = read_big_stdin(box, in_buf, 524288, err_out) in
   let rerr = rd64le(err_out, 0) in
   rerr != 0 ? rerr :
   let op = argv_ptr(box, 2) in
   c_streq(box, op, s_sf(m)) != 0 ?
     (nb != 24 ? 2 :
      let val = rd64le(in_buf, 0) in
      let n = rd64le(in_buf, 8) in
      let k = rd64le(in_buf, 16) in
      n < 0 ? 3 :
      let _ = wr_i64_le(out, select_format(w, val, n, k)) in 0 + (_ & 0)) :
   (c_streq(box, op, s_ps(m)) != 0 || c_streq(box, op, s_pr(m)) != 0) ?
     (nb < 24 ? 2 :
      let len = rd64le(in_buf, 0) in
      u_gt(len, 65536) != 0 ? 3 :
      nb != (24 + len * 8) ? 2 :
      let n = rd64le(in_buf, 8) in
      let k = rd64le(in_buf, 16) in
      (n < 0 || n > 65536) ? 3 :
      let _0 = wr64le(err_p, 0, 0) + wr64le(ctx, 0, in_buf + 24) + wr64le(ctx, 8, work) in
      let _1 = iterate(copy_i64_step, len, ctx + (_0 & 0)) in
      let _2 = apply_pair_pass(ctx, work + (_1 & 0), len, n, k, err_p) in
      let _3 = c_streq(box, op, s_pr(m)) != 0 ? apply_pair_pass(ctx, work + (_2 & 0), len, n, k, err_p) : 0 in
      rd64le(err_p + ((_2 + _3) & 0), 0) != 0 ? rd64le(err_p, 0) :
      let _w = fx_write(1, work + ((_2 + _3) & 0), len * 8) in 0 + (_w & 0)) :
   c_streq(box, op, s_dr(m)) != 0 ?
     (nb < 24 ? 2 :
      let len = rd64le(in_buf, 0) in
      u_gt(len, 65536) != 0 ? 3 :
      nb != (24 + len * 8) ? 2 :
      let n = rd64le(in_buf, 8) in
      let k = rd64le(in_buf, 16) in
      (n < 0 || n > 65536) ? 3 :
      let _0 = wr64le(err_p, 0, 0) + wr64le(ctx, 0, in_buf + 24) + wr64le(ctx, 8, work) in
      let _1 = iterate(copy_i64_step, len, ctx + (_0 & 0)) in
      let _2 = apply_pair_pass(ctx, work + (_1 & 0), len, n, k, err_p) in
      rd64le(err_p + (_2 & 0), 0) != 0 ? rd64le(err_p, 0) :
      let ww = work + (_2 & 0) in
      let g0 = u_gt(len, 0) != 0 ? rd64le(ww, 0) : 0 in
      let g1 = u_gt(len, 1) != 0 ? rd64le(ww, 8) : 0 in
      let gn = (n >= 0 && u_lt(n, len) != 0) ? rd64le(ww, n * 8) : 0 in
      let s = checked_add(err_p, checked_add(err_p, g0, g1), gn) in
      rd64le(err_p, 0) != 0 ? rd64le(err_p, 0) :
      let _w = wr_i64_le(out, s) in 0 + (_w & 0)) :
   c_streq(box, op, s_do(m)) != 0 ?
     (nb < 24 ? 2 :
      let len = rd64le(in_buf, 0) in
      u_gt(len, 65536) != 0 ? 3 :
      nb != (24 + len * 8) ? 2 :
      let n = rd64le(in_buf, 8) in
      let k = rd64le(in_buf, 16) in
      (n < 0 || n > 65536) ? 3 :
      let orig0 = u_gt(len, 0) != 0 ? rd64le(in_buf, 24) : 0 in
      let _0 = wr64le(err_p, 0, 0) + wr64le(ctx, 0, in_buf + 24) + wr64le(ctx, 8, work) in
      let _1 = iterate(copy_i64_step, len, ctx + (_0 & 0)) in
      let _2 = apply_pair_pass(ctx, work + (_1 & 0), len, n, k, err_p) in
      rd64le(err_p + (_2 & 0), 0) != 0 ? rd64le(err_p, 0) :
      let ww = work + (_2 & 0) in
      let g0 = u_gt(len, 0) != 0 ? rd64le(ww, 0) : 0 in
      let g1 = u_gt(len, 1) != 0 ? rd64le(ww, 8) : 0 in
      let s = checked_add(err_p, checked_add(err_p, g0, g1), orig0) in
      rd64le(err_p, 0) != 0 ? rd64le(err_p, 0) :
      let _w = wr_i64_le(out, s) in 0 + (_w & 0)) :
   c_streq(box, op, s_drd(m)) != 0 ?
     (nb < 32 ? 2 :
      let len = rd64le(in_buf, 0) in
      u_gt(len, 65536) != 0 ? 3 :
      nb != (32 + len * 8) ? 2 :
      let n = rd64le(in_buf, 8) in
      let k = rd64le(in_buf, 16) in
      let j = rd64le(in_buf, 24) in
      (n < 0 || n > 65536) ? 3 :
      let _0 = wr64le(err_p, 0, 0) + wr64le(ctx, 0, in_buf + 32) + wr64le(ctx, 8, work) in
      let _1 = iterate(copy_i64_step, len, ctx + (_0 & 0)) in
      let _2 = apply_pair_pass(ctx, work + (_1 & 0), len, n, k, err_p) in
      rd64le(err_p + (_2 & 0), 0) != 0 ? rd64le(err_p, 0) :
      let v = (j < 0 || u_ge(j, len) != 0) ? (0 - 77) : rd64le(work + (_2 & 0), j * 8) in
      let _w = wr_i64_le(out, v) in 0 + (_w & 0)) :
   c_streq(box, op, s_dp(m)) != 0 ?
     (nb < 32 ? 2 :
      let len = rd64le(in_buf, 0) in
      u_gt(len, 65536) != 0 ? 3 :
      nb != (32 + len * 8) ? 2 :
      let n = rd64le(in_buf, 8) in
      let k = rd64le(in_buf, 16) in
      let j = rd64le(in_buf, 24) in
      (n < 0 || n > 65536) ? 3 :
      let _0 = wr64le(err_p, 0, 0) + wr64le(ctx, 0, in_buf + 32) + wr64le(ctx, 8, work) in
      let _1 = iterate(copy_i64_step, len, ctx + (_0 & 0)) in
      let _2 = apply_pair_pass(ctx, work + (_1 & 0), len, n, k, err_p) in
      rd64le(err_p + (_2 & 0), 0) != 0 ? rd64le(err_p, 0) :
      let v = (j >= 0 && u_lt(j, len) != 0) ? rd64le(work + (_2 & 0), j * 8) : 0 in
      let _w = wr_i64_le(out, v > 0 ? 1 : 0) in 0 + (_w & 0)) :
   c_streq(box, op, s_db(m)) != 0 ?
     (nb < 32 ? 2 :
      let len = rd64le(in_buf, 0) in
      u_gt(len, 65536) != 0 ? 3 :
      nb != (32 + len * 8) ? 2 :
      let n = rd64le(in_buf, 8) in
      let k = rd64le(in_buf, 16) in
      let b = rd64le(in_buf, 24) in
      (n < 0 || n > 65536 || (b != 0 && b != 1)) ? 3 :
      let _0 = wr64le(err_p, 0, 0) + wr64le(ctx, 0, in_buf + 32) + wr64le(ctx, 8, work) in
      let _1 = iterate(copy_i64_step, len, ctx + (_0 & 0)) in
      let _2 = apply_pair_pass(ctx, work + (_1 & 0), len, n, k, err_p) in
      rd64le(err_p + (_2 & 0), 0) != 0 ? rd64le(err_p, 0) :
      let ww = work + (_2 & 0) in
      b != 0 ?
        (let g0 = u_gt(len, 0) != 0 ? rd64le(ww, 0) : 0 in
         let g1 = u_gt(len, 1) != 0 ? rd64le(ww, 8) : 0 in
         let s = checked_add(err_p, g0, g1) in
         rd64le(err_p, 0) != 0 ? rd64le(err_p, 0) :
         let _w = wr_i64_le(out, s) in 0 + (_w & 0)) :
        (let gn = (n >= 0 && u_lt(n, len) != 0) ? rd64le(ww, n * 8) : 0 in
         let _w = wr_i64_le(out, gn) in 0 + (_w & 0))) :
   (let _ = wr_cstr(2, box, s_unk(m)) in 2 + (_ & 0)));

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(1572864) in
  sys_exit(main_impl(m + (x & 0)));
