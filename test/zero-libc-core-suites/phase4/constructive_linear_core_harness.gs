// Pure-GS zero-libc port: phase4/constructive_linear_core_harness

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

effect(mmap) fn s_selftest(m:int) -> int = let p = m + 16384 in let _ = (buf_set_byte(p, 0, 45) + buf_set_byte(p, 1, 45) + buf_set_byte(p, 2, 115) + buf_set_byte(p, 3, 101) + buf_set_byte(p, 4, 108) + buf_set_byte(p, 5, 102) + buf_set_byte(p, 6, 116) + buf_set_byte(p, 7, 101) + buf_set_byte(p, 8, 115) + buf_set_byte(p, 9, 116) + buf_set_byte(p, 10, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_op(m:int) -> int = let p = m + 16400 in let _ = (buf_set_byte(p, 0, 45) + buf_set_byte(p, 1, 45) + buf_set_byte(p, 2, 111) + buf_set_byte(p, 3, 112) + buf_set_byte(p, 4, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_pass(m:int) -> int = let p = m + 16408 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 80) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 83) + buf_set_byte(p, 12, 83) + buf_set_byte(p, 13, 61) + buf_set_byte(p, 14, 49) + buf_set_byte(p, 15, 49) + buf_set_byte(p, 16, 47) + buf_set_byte(p, 17, 49) + buf_set_byte(p, 18, 49) + buf_set_byte(p, 19, 10) + buf_set_byte(p, 20, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_fail(m:int) -> int = let p = m + 16432 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 70) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 73) + buf_set_byte(p, 12, 76) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_usage(m:int) -> int = let p = m + 16448 in let _ = (buf_set_byte(p, 0, 117) + buf_set_byte(p, 1, 115) + buf_set_byte(p, 2, 97) + buf_set_byte(p, 3, 103) + buf_set_byte(p, 4, 101) + buf_set_byte(p, 5, 58) + buf_set_byte(p, 6, 32) + buf_set_byte(p, 7, 45) + buf_set_byte(p, 8, 45) + buf_set_byte(p, 9, 115) + buf_set_byte(p, 10, 101) + buf_set_byte(p, 11, 108) + buf_set_byte(p, 12, 102) + buf_set_byte(p, 13, 116) + buf_set_byte(p, 14, 101) + buf_set_byte(p, 15, 115) + buf_set_byte(p, 16, 116) + buf_set_byte(p, 17, 32) + buf_set_byte(p, 18, 124) + buf_set_byte(p, 19, 32) + buf_set_byte(p, 20, 45) + buf_set_byte(p, 21, 45) + buf_set_byte(p, 22, 111) + buf_set_byte(p, 23, 112) + buf_set_byte(p, 24, 32) + buf_set_byte(p, 25, 60) + buf_set_byte(p, 26, 110) + buf_set_byte(p, 27, 97) + buf_set_byte(p, 28, 109) + buf_set_byte(p, 29, 101) + buf_set_byte(p, 30, 62) + buf_set_byte(p, 31, 10) + buf_set_byte(p, 32, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_unk(m:int) -> int = let p = m + 16488 in let _ = (buf_set_byte(p, 0, 117) + buf_set_byte(p, 1, 110) + buf_set_byte(p, 2, 107) + buf_set_byte(p, 3, 110) + buf_set_byte(p, 4, 111) + buf_set_byte(p, 5, 119) + buf_set_byte(p, 6, 110) + buf_set_byte(p, 7, 32) + buf_set_byte(p, 8, 45) + buf_set_byte(p, 9, 45) + buf_set_byte(p, 10, 111) + buf_set_byte(p, 11, 112) + buf_set_byte(p, 12, 10) + buf_set_byte(p, 13, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_o1(m:int) -> int = let p = m + 16504 in let _ = (buf_set_byte(p, 0, 97) + buf_set_byte(p, 1, 108) + buf_set_byte(p, 2, 108) + buf_set_byte(p, 3, 111) + buf_set_byte(p, 4, 99) + buf_set_byte(p, 5, 97) + buf_set_byte(p, 6, 116) + buf_set_byte(p, 7, 101) + buf_set_byte(p, 8, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_o2(m:int) -> int = let p = m + 16520 in let _ = (buf_set_byte(p, 0, 115) + buf_set_byte(p, 1, 112) + buf_set_byte(p, 2, 108) + buf_set_byte(p, 3, 105) + buf_set_byte(p, 4, 116) + buf_set_byte(p, 5, 95) + buf_set_byte(p, 6, 98) + buf_set_byte(p, 7, 117) + buf_set_byte(p, 8, 100) + buf_set_byte(p, 9, 103) + buf_set_byte(p, 10, 101) + buf_set_byte(p, 11, 116) + buf_set_byte(p, 12, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_o3(m:int) -> int = let p = m + 16536 in let _ = (buf_set_byte(p, 0, 112) + buf_set_byte(p, 1, 97) + buf_set_byte(p, 2, 99) + buf_set_byte(p, 3, 107) + buf_set_byte(p, 4, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_o4(m:int) -> int = let p = m + 16544 in let _ = (buf_set_byte(p, 0, 102) + buf_set_byte(p, 1, 101) + buf_set_byte(p, 2, 101) + buf_set_byte(p, 3, 95) + buf_set_byte(p, 4, 114) + buf_set_byte(p, 5, 101) + buf_set_byte(p, 6, 115) + buf_set_byte(p, 7, 101) + buf_set_byte(p, 8, 114) + buf_set_byte(p, 9, 118) + buf_set_byte(p, 10, 101) + buf_set_byte(p, 11, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_o5(m:int) -> int = let p = m + 16560 in let _ = (buf_set_byte(p, 0, 108) + buf_set_byte(p, 1, 101) + buf_set_byte(p, 2, 100) + buf_set_byte(p, 3, 103) + buf_set_byte(p, 4, 101) + buf_set_byte(p, 5, 114) + buf_set_byte(p, 6, 95) + buf_set_byte(p, 7, 114) + buf_set_byte(p, 8, 101) + buf_set_byte(p, 9, 115) + buf_set_byte(p, 10, 101) + buf_set_byte(p, 11, 114) + buf_set_byte(p, 12, 118) + buf_set_byte(p, 13, 101) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_o6(m:int) -> int = let p = m + 16576 in let _ = (buf_set_byte(p, 0, 115) + buf_set_byte(p, 1, 99) + buf_set_byte(p, 2, 97) + buf_set_byte(p, 3, 108) + buf_set_byte(p, 4, 101) + buf_set_byte(p, 5, 100) + buf_set_byte(p, 6, 95) + buf_set_byte(p, 7, 115) + buf_set_byte(p, 8, 117) + buf_set_byte(p, 9, 109) + buf_set_byte(p, 10, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_o7(m:int) -> int = let p = m + 16592 in let _ = (buf_set_byte(p, 0, 99) + buf_set_byte(p, 1, 111) + buf_set_byte(p, 2, 110) + buf_set_byte(p, 3, 100) + buf_set_byte(p, 4, 105) + buf_set_byte(p, 5, 116) + buf_set_byte(p, 6, 105) + buf_set_byte(p, 7, 111) + buf_set_byte(p, 8, 110) + buf_set_byte(p, 9, 97) + buf_set_byte(p, 10, 108) + buf_set_byte(p, 11, 95) + buf_set_byte(p, 12, 114) + buf_set_byte(p, 13, 101) + buf_set_byte(p, 14, 108) + buf_set_byte(p, 15, 97) + buf_set_byte(p, 16, 116) + buf_set_byte(p, 17, 105) + buf_set_byte(p, 18, 111) + buf_set_byte(p, 19, 110) + buf_set_byte(p, 20, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_o8(m:int) -> int = let p = m + 16616 in let _ = (buf_set_byte(p, 0, 98) + buf_set_byte(p, 1, 97) + buf_set_byte(p, 2, 110) + buf_set_byte(p, 3, 100) + buf_set_byte(p, 4, 95) + buf_set_byte(p, 5, 115) + buf_set_byte(p, 6, 112) + buf_set_byte(p, 7, 108) + buf_set_byte(p, 8, 105) + buf_set_byte(p, 9, 116) + buf_set_byte(p, 10, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_o9(m:int) -> int = let p = m + 16632 in let _ = (buf_set_byte(p, 0, 118) + buf_set_byte(p, 1, 101) + buf_set_byte(p, 2, 99) + buf_set_byte(p, 3, 95) + buf_set_byte(p, 4, 115) + buf_set_byte(p, 5, 112) + buf_set_byte(p, 6, 108) + buf_set_byte(p, 7, 105) + buf_set_byte(p, 8, 116) + buf_set_byte(p, 9, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_o10(m:int) -> int = let p = m + 16648 in let _ = (buf_set_byte(p, 0, 103) + buf_set_byte(p, 1, 117) + buf_set_byte(p, 2, 97) + buf_set_byte(p, 3, 114) + buf_set_byte(p, 4, 100) + buf_set_byte(p, 5, 101) + buf_set_byte(p, 6, 100) + buf_set_byte(p, 7, 95) + buf_set_byte(p, 8, 115) + buf_set_byte(p, 9, 112) + buf_set_byte(p, 10, 108) + buf_set_byte(p, 11, 105) + buf_set_byte(p, 12, 116) + buf_set_byte(p, 13, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_o11(m:int) -> int = let p = m + 16664 in let _ = (buf_set_byte(p, 0, 105) + buf_set_byte(p, 1, 109) + buf_set_byte(p, 2, 112) + buf_set_byte(p, 3, 111) + buf_set_byte(p, 4, 115) + buf_set_byte(p, 5, 115) + buf_set_byte(p, 6, 105) + buf_set_byte(p, 7, 98) + buf_set_byte(p, 8, 108) + buf_set_byte(p, 9, 101) + buf_set_byte(p, 10, 0)) & 0 in p + (_ & 0);

// Work slots at w: +0..+159 (10 i128 slots)
effect(mmap)
fn c_set(p:int, v:int) -> int = i128_from_i64(p, v);

effect(mmap)
fn i128_copy(dst:int, src:int) -> int =
  i128_set(dst, rd64le(src, 0), rd64le(src, 8));

effect(mmap)
fn i128_shl1(dst:int, src:int) -> int = i128_add(dst, src, src);

effect(mmap)
fn i128_mul_k(w:int, dst:int, src:int, k:int) -> int =
  let tk = w + 144 in
  let _0 = i128_from_i64(tk, k) in
  i128_mul(dst, src, tk + (_0 & 0));

effect(mmap)
fn solve_allocate(w:int, r0:int, r1:int, budget:int, min_ops:int) -> int =
  let b = w + 0 in let mo = w + 16 in let z = w + 32 in let s = w + 48 in
  let _0 = c_set(b, budget) + c_set(mo, min_ops) + c_set(z, 0) in
  let d0 = _0 & 0 in
  (i128_cmp(b + d0, mo + d0) < 0 || i128_cmp(mo + d0, z + d0) < 0) ? 3 :
  let _1 = i128_copy(r0, mo + d0) + i128_sub(r1, b + d0, mo + d0) in
  let d1 = _1 & 0 in
  let _2 = i128_add(s, r0 + d1, r1 + d1) in
  let d2 = _2 & 0 in
  (i128_cmp(r0 + d2, mo + d2) < 0 || i128_cmp(r1 + d2, z + d2) < 0 || i128_cmp(s + d2, b + d2) > 0) ? 4 : 0;

effect(mmap)
fn solve_split_budget(w:int, r0:int, r1:int, total:int, ca:int, cb:int) -> int =
  let t = w + 0 in let a = w + 16 in let b = w + 32 in let z = w + 48 in let s = w + 64 in
  let _0 = c_set(t, total) + c_set(a, ca) + c_set(b, cb) + c_set(z, 0) in
  let d0 = _0 & 0 in
  let _0b = i128_add(s, a + d0, b + d0) in
  let d0b = _0b & 0 in
  (i128_cmp(t + d0b, z + d0b) < 0 || i128_cmp(a + d0b, z + d0b) < 0 || i128_cmp(b + d0b, z + d0b) < 0 || i128_cmp(s + d0b, t + d0b) < 0) ? 3 :
  let _1 = i128_copy(r0, i128_cmp(t + d0b, a + d0b) < 0 ? (t + d0b) : (a + d0b)) in
  let d1 = _1 & 0 in
  let _1b = i128_sub(r1, t + d1, r0 + d1) in
  let d1b = _1b & 0 in
  let _2 = i128_add(s, r0 + d1b, r1 + d1b) in
  let d2 = _2 & 0 in
  (i128_cmp(r0 + d2, z + d2) < 0 || i128_cmp(r0 + d2, a + d2) > 0 || i128_cmp(r1 + d2, z + d2) < 0 || i128_cmp(r1 + d2, b + d2) > 0 || i128_cmp(s + d2, t + d2) < 0) ? 4 : 0;

effect(mmap)
fn solve_pack(w:int, r0:int, r1:int, cap:int) -> int =
  let c = w + 0 in let c3 = w + 16 in let c2 = w + 32 in let c1 = w + 48 in let t = w + 64 in
  let _0 = c_set(c, cap) + c_set(c3, 3) + c_set(c2, 2) + c_set(c1, 1) in
  let d0 = _0 & 0 in
  i128_cmp(c + d0, c3 + d0) < 0 ? 3 :
  let _1 = i128_copy(r1, c1 + d0) + i128_sub(r0, c + d0, c2 + d0) in
  let d1 = _1 & 0 in
  let _2a = i128_shl1(t, r1 + d1) in
  let d2a = _2a & 0 in
  let _2 = i128_add(t, r0 + d2a, t + d2a) in
  let d2 = _2 & 0 in
  (i128_cmp(r0 + d2, c1 + d2) < 0 || i128_cmp(r1 + d2, c1 + d2) < 0 || i128_cmp(t + d2, c + d2) > 0) ? 4 : 0;

effect(mmap)
fn solve_fee_reserve(w:int, r0:int, r1:int, amount:int, min_fee:int) -> int =
  let am = w + 0 in let mf = w + 16 in let c1 = w + 32 in let t = w + 48 in let s = w + 64 in
  let _0 = c_set(am, amount) + c_set(mf, min_fee) + c_set(c1, 1) in
  let d0 = _0 & 0 in
  let _1 = i128_mul_k(w, t, mf + d0, 11) in
  let d1 = _1 & 0 in
  (i128_cmp(mf + d1, c1 + d1) < 0 || i128_cmp(am + d1, t + d1) < 0) ? 3 :
  let _2 = i128_copy(r1, mf + d1) + i128_sub(r0, am + d1, mf + d1) in
  let d2 = _2 & 0 in
  let _3 = i128_mul_k(w, t, r1 + d2, 10) + i128_add(s, r0 + d2, r1 + d2) in
  let d3 = _3 & 0 in
  (i128_cmp(r1 + d3, mf + d3) < 0 || i128_cmp(t + d3, r0 + d3) > 0 || i128_cmp(s + d3, am + d3) > 0) ? 4 : 0;

effect(mmap)
fn solve_ledger_reserve(w:int, r0:int, r1:int, r2:int, bal:int, mh:int, ms:int) -> int =
  let b = w + 0 in let mhold = w + 16 in let msend = w + 32 in let z = w + 48 in let c1 = w + 64 in let c2 = w + 80 in let t = w + 96 in
  let _0 = c_set(b, bal) + c_set(mhold, mh) + c_set(msend, ms) + c_set(z, 0) + c_set(c1, 1) + c_set(c2, 2) in
  let d0 = _0 & 0 in
  let _0b = i128_add(t, mhold + d0, c2 + d0) in
  let d0b = _0b & 0 in
  (i128_cmp(mhold + d0b, z + d0b) < 0 || i128_cmp(msend + d0b, c1 + d0b) < 0 || i128_cmp(b + d0b, t + d0b) < 0) ? 3 :
  let _1 = i128_copy(r0, c1 + d0b) + i128_copy(r2, c1 + d0b) + i128_sub(r1, b + d0b, c2 + d0b) in
  let d1 = _1 & 0 in
  let _2a = i128_add(t, r0 + d1, r1 + d1) in
  let d2a = _2a & 0 in
  let _2 = i128_add(t, t + d2a, r2 + d2a) in
  let d2 = _2 & 0 in
  (i128_cmp(r0 + d2, c1 + d2) < 0 || i128_cmp(r0 + d2, msend + d2) > 0 || i128_cmp(r1 + d2, mhold + d2) < 0 || i128_cmp(r2 + d2, c1 + d2) < 0 || i128_cmp(t + d2, b + d2) > 0) ? 4 : 0;

effect(mmap)
fn solve_scaled_sum(w:int, r0:int, r1:int, tv:int) -> int =
  let t = w + 0 in let c1 = w + 16 in let c2 = w + 32 in let c5 = w + 48 in let lhs = w + 64 in let rhs = w + 80 in
  let _0 = c_set(t, tv) + c_set(c1, 1) + c_set(c2, 2) + c_set(c5, 5) in
  let d0 = _0 & 0 in
  i128_cmp(t + d0, c5 + d0) < 0 ? 3 :
  let _1 = i128_copy(r0, c1 + d0) + i128_copy(r1, c2 + d0) in
  let d1 = _1 & 0 in
  let _2a = i128_shl1(lhs, r0 + d1) + i128_shl1(rhs, r1 + d1) in
  let d2a = _2a & 0 in
  let _2 = i128_add(lhs, lhs + d2a, rhs + d2a) in
  let d2 = _2 & 0 in
  let _3a = i128_shl1(rhs, t + d2) in
  let d3a = _3a & 0 in
  let _3 = i128_add(rhs, rhs + d3a, c1 + d3a) in
  let d3 = _3 & 0 in
  (i128_cmp(r0 + d3, c1 + d3) < 0 || i128_cmp(r1 + d3, c2 + d3) < 0 || i128_cmp(lhs + d3, rhs + d3) > 0) ? 4 : 0;

effect(mmap)
fn solve_cond_rel(w:int, r0:int, r1:int, tv:int) -> int =
  let t = w + 0 in let z = w + 16 in let c2 = w + 32 in let c3 = w + 48 in let c7 = w + 64 in let s = w + 80 in let s2 = w + 96 in
  let _0 = c_set(t, tv) + c_set(z, 0) + c_set(c2, 2) + c_set(c3, 3) + c_set(c7, 7) in
  let d0 = _0 & 0 in
  i128_cmp(t + d0, z + d0) >= 0 ?
    (let _1 = i128_copy(r0, t + d0) + i128_add(r1, t + d0, c2 + d0) in
     let d1 = _1 & 0 in
     let _2 = i128_add(s, r0 + d1, c2 + d1) + i128_add(s2, t + d1, c7 + d1) in
     let d2 = _2 & 0 in
     (i128_cmp(r0 + d2, t + d2) < 0 || i128_cmp(r1 + d2, s + d2) < 0 || i128_cmp(r1 + d2, s2 + d2) > 0) ? 4 : 0) :
    (let _1 = i128_copy(r1, t + d0) + i128_sub(r0, t + d0, c3 + d0) in
     let d1 = _1 & 0 in
     let _2 = i128_sub(s, r1 + d1, c3 + d1) in
     let d2 = _2 & 0 in
     (i128_cmp(r1 + d2, t + d2) > 0 || i128_cmp(r0 + d2, s + d2) > 0) ? 4 : 0);

effect(mmap)
fn solve_band_split(w:int, r0:int, r1:int, lov:int, hiv:int, ca:int, cb:int) -> int =
  let lo = w + 0 in let hi = w + 16 in let a = w + 32 in let b = w + 48 in let z = w + 64 in let s = w + 80 in
  let _0 = c_set(lo, lov) + c_set(hi, hiv) + c_set(a, ca) + c_set(b, cb) + c_set(z, 0) in
  let d0 = _0 & 0 in
  let _0b = i128_add(s, a + d0, b + d0) in
  let d0b = _0b & 0 in
  (i128_cmp(lo + d0b, z + d0b) < 0 || i128_cmp(hi + d0b, lo + d0b) < 0 || i128_cmp(a + d0b, z + d0b) < 0 || i128_cmp(b + d0b, z + d0b) < 0 || i128_cmp(s + d0b, lo + d0b) < 0) ? 3 :
  let _1 = i128_copy(r0, i128_cmp(lo + d0b, a + d0b) < 0 ? (lo + d0b) : (a + d0b)) in
  let d1 = _1 & 0 in
  let _1b = i128_sub(r1, lo + d1, r0 + d1) in
  let d1b = _1b & 0 in
  let _2 = i128_add(s, r0 + d1b, r1 + d1b) in
  let d2 = _2 & 0 in
  (i128_cmp(r0 + d2, z + d2) < 0 || i128_cmp(r0 + d2, a + d2) > 0 || i128_cmp(r1 + d2, z + d2) < 0 || i128_cmp(r1 + d2, b + d2) > 0 || i128_cmp(s + d2, lo + d2) < 0 || i128_cmp(s + d2, hi + d2) > 0) ? 4 : 0;

effect(mmap)
fn solve_vec_split(w:int, r0:int, r1:int, r2:int, tot:int) -> int =
  let t = w + 0 in let c1 = w + 16 in let c2 = w + 32 in let c3 = w + 48 in let c6 = w + 64 in let s = w + 80 in
  let _0 = c_set(t, tot) + c_set(c1, 1) + c_set(c2, 2) + c_set(c3, 3) + c_set(c6, 6) in
  let d0 = _0 & 0 in
  i128_cmp(t + d0, c6 + d0) < 0 ? 3 :
  let _1 = i128_copy(r0, c1 + d0) + i128_copy(r1, c2 + d0) + i128_sub(r2, t + d0, c3 + d0) in
  let d1 = _1 & 0 in
  let _2a = i128_add(s, r0 + d1, r1 + d1) in
  let d2a = _2a & 0 in
  let _2 = i128_add(s, s + d2a, r2 + d2a) in
  let d2 = _2 & 0 in
  (i128_cmp(r0 + d2, c1 + d2) < 0 || i128_cmp(r1 + d2, c2 + d2) < 0 || i128_cmp(r2 + d2, c3 + d2) < 0 || i128_cmp(s + d2, t + d2) > 0) ? 4 : 0;

effect(mmap)
fn solve_guarded_split(w:int, r0:int, r1:int, r2:int, xv:int, yv:int, cv:int, enf:int) -> int =
  let x = w + 0 in let y = w + 16 in let c = w + 32 in let z = w + 48 in let c7 = w + 64 in let s = w + 80 in
  let _0 = c_set(x, xv) + c_set(y, yv) + c_set(c, cv) + c_set(z, 0) + c_set(c7, 7) in
  let d0 = _0 & 0 in
  let _0b = i128_add(s, x + d0, y + d0) in
  let d0b = _0b & 0 in
  (i128_cmp(c + d0b, z + d0b) < 0 || (enf != 0 && enf != 1)) ? 3 :
  let ok = (enf == 0 || (i128_cmp(x + d0b, z + d0b) >= 0 && i128_cmp(y + d0b, z + d0b) >= 0 && i128_cmp(s + d0b, c + d0b) <= 0)) ? 1 : 0 in
  let _1 = ok != 0 ? (i128_copy(r0, x + d0b) + i128_copy(r1, y + d0b)) : (i128_copy(r0, z + d0b) + i128_copy(r1, z + d0b)) in
  let d1 = _1 & 0 in
  let _2 = i128_copy(r2, c7 + d1) + i128_add(s, r0 + d1, r1 + d1) in
  let d2 = _2 & 0 in
  (i128_cmp(r2 + d2, c7 + d2) != 0 || (enf != 0 && (i128_cmp(r0 + d2, z + d2) < 0 || i128_cmp(r1 + d2, z + d2) < 0 || i128_cmp(s + d2, c + d2) > 0))) ? 4 : 0;

effect(mmap, write)
fn emit2(out:int, rc:int, r0:int, r1:int) -> int =
  rc != 0 ? rc :
  (i128_fits_i64(r0) == 0 || i128_fits_i64(r1) == 0) ? 5 :
  let _ = wr64le(out, 0, rd64le(r0, 0)) + wr64le(out, 8, rd64le(r1, 0)) in
  let _w = fx_write(1, out + (_ & 0), 16) in 0 + (_w & 0);

effect(mmap, write)
fn emit3(out:int, rc:int, r0:int, r1:int, r2:int) -> int =
  rc != 0 ? rc :
  (i128_fits_i64(r0) == 0 || i128_fits_i64(r1) == 0 || i128_fits_i64(r2) == 0) ? 5 :
  let _ = wr64le(out, 0, rd64le(r0, 0)) + wr64le(out, 8, rd64le(r1, 0)) + wr64le(out, 16, rd64le(r2, 0)) in
  let _w = fx_write(1, out + (_ & 0), 24) in 0 + (_w & 0);

effect(mmap, write)
fn run_selftest(m:int, box:int, w:int, r0:int, r1:int, r2:int) -> int =
  let p1 = (solve_allocate(w, r0, r1, 10, 3) == 0 && rd64le(r0, 0) == 3 && rd64le(r1, 0) == 7) ? 1 : 0 in
  let p2 = (solve_split_budget(w, r0, r1, 10, 4, 6) == 0 && rd64le(r0, 0) == 4 && rd64le(r1, 0) == 6) ? 1 : 0 in
  let p3 = (solve_pack(w, r0, r1, 10) == 0 && rd64le(r0, 0) == 8 && rd64le(r1, 0) == 1) ? 1 : 0 in
  let p4 = (solve_fee_reserve(w, r0, r1, 1000, 5) == 0 && rd64le(r0, 0) == 995 && rd64le(r1, 0) == 5) ? 1 : 0 in
  let p5 = (solve_ledger_reserve(w, r0, r1, r2, 100, 20, 50) == 0 && rd64le(r0, 0) == 1 && rd64le(r1, 0) == 98 && rd64le(r2, 0) == 1) ? 1 : 0 in
  let p6 = (solve_scaled_sum(w, r0, r1, 5) == 0 && rd64le(r0, 0) == 1 && rd64le(r1, 0) == 2) ? 1 : 0 in
  let p7 = (solve_cond_rel(w, r0, r1, 0) == 0 && rd64le(r0, 0) == 0 && rd64le(r1, 0) == 2) ? 1 : 0 in
  let p8 = (solve_cond_rel(w, r0, r1, 0 - 1) == 0 && rd64le(r0, 0) == (0 - 4) && rd64le(r1, 0) == (0 - 1)) ? 1 : 0 in
  let p9 = (solve_band_split(w, r0, r1, 5, 7, 3, 4) == 0 && rd64le(r0, 0) == 3 && rd64le(r1, 0) == 2) ? 1 : 0 in
  let p10 = (solve_vec_split(w, r0, r1, r2, 100) == 0 && rd64le(r0, 0) == 1 && rd64le(r1, 0) == 2 && rd64le(r2, 0) == 97) ? 1 : 0 in
  let p11 = (solve_guarded_split(w, r0, r1, r2, 0 - 5, 8, 5, 1) == 0 && rd64le(r0, 0) == 0 && rd64le(r1, 0) == 0 && rd64le(r2, 0) == 7) ? 1 : 0 in
  (p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11) == 11 ?
    (let _ = wr_cstr(1, box, s_pass(m)) in 0 + (_ & 0)) :
    (let _ = wr_cstr(2, box, s_fail(m)) in 1 + (_ & 0));

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 0 in
  let err_out = m + 512 in
  let out = m + 576 in
  let r0 = m + 640 in
  let r1 = m + 656 in
  let r2 = m + 672 in
  let w = m + 1024 in
  let in_buf = m + 4096 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(box, 1), s_selftest(m)) != 0) ?
    run_selftest(m, box, w, r0, r1, r2) :
  (ac < 3 || c_streq(box, argv_ptr(box, 1), s_op(m)) == 0) ?
    (let _ = wr_cstr(2, box, s_usage(m)) in 2 + (_ & 0)) :
  (let n = read_all_stdin(box, in_buf, 256, err_out) in
   let err = rd64le(err_out, 0) in
   err != 0 ? err :
   let op = argv_ptr(box, 2) in
   c_streq(box, op, s_o1(m)) != 0 ? (n != 16 ? 2 : emit2(out, solve_allocate(w, r0, r1, rd64le(in_buf, 0), rd64le(in_buf, 8)), r0, r1)) :
   c_streq(box, op, s_o2(m)) != 0 ? (n != 24 ? 2 : emit2(out, solve_split_budget(w, r0, r1, rd64le(in_buf, 0), rd64le(in_buf, 8), rd64le(in_buf, 16)), r0, r1)) :
   c_streq(box, op, s_o3(m)) != 0 ? (n != 8 ? 2 : emit2(out, solve_pack(w, r0, r1, rd64le(in_buf, 0)), r0, r1)) :
   c_streq(box, op, s_o4(m)) != 0 ? (n != 16 ? 2 : emit2(out, solve_fee_reserve(w, r0, r1, rd64le(in_buf, 0), rd64le(in_buf, 8)), r0, r1)) :
   c_streq(box, op, s_o5(m)) != 0 ? (n != 24 ? 2 : emit3(out, solve_ledger_reserve(w, r0, r1, r2, rd64le(in_buf, 0), rd64le(in_buf, 8), rd64le(in_buf, 16)), r0, r1, r2)) :
   c_streq(box, op, s_o6(m)) != 0 ? (n != 8 ? 2 : emit2(out, solve_scaled_sum(w, r0, r1, rd64le(in_buf, 0)), r0, r1)) :
   c_streq(box, op, s_o7(m)) != 0 ? (n != 8 ? 2 : emit2(out, solve_cond_rel(w, r0, r1, rd64le(in_buf, 0)), r0, r1)) :
   c_streq(box, op, s_o8(m)) != 0 ? (n != 32 ? 2 : emit2(out, solve_band_split(w, r0, r1, rd64le(in_buf, 0), rd64le(in_buf, 8), rd64le(in_buf, 16), rd64le(in_buf, 24)), r0, r1)) :
   c_streq(box, op, s_o9(m)) != 0 ? (n != 8 ? 2 : emit3(out, solve_vec_split(w, r0, r1, r2, rd64le(in_buf, 0)), r0, r1, r2)) :
   c_streq(box, op, s_o10(m)) != 0 ? (n != 32 ? 2 : emit3(out, solve_guarded_split(w, r0, r1, r2, rd64le(in_buf, 0), rd64le(in_buf, 8), rd64le(in_buf, 16), rd64le(in_buf, 24)), r0, r1, r2)) :
   c_streq(box, op, s_o11(m)) != 0 ? (n != 8 ? 2 : 3) :
   (let _ = wr_cstr(2, box, s_unk(m)) in 2 + (_ & 0)));

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
