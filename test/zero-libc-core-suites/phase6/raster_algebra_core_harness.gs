// Pure-GS zero-libc port: phase6/raster_algebra_core_harness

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
effect(mmap) fn s_pass(m:int) -> int = let p = m + 16408 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 80) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 83) + buf_set_byte(p, 12, 83) + buf_set_byte(p, 13, 61) + buf_set_byte(p, 14, 56) + buf_set_byte(p, 15, 47) + buf_set_byte(p, 16, 56) + buf_set_byte(p, 17, 10) + buf_set_byte(p, 18, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_fail(m:int) -> int = let p = m + 16432 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 70) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 73) + buf_set_byte(p, 12, 76) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_usage(m:int) -> int = let p = m + 16448 in let _ = (buf_set_byte(p, 0, 117) + buf_set_byte(p, 1, 115) + buf_set_byte(p, 2, 97) + buf_set_byte(p, 3, 103) + buf_set_byte(p, 4, 101) + buf_set_byte(p, 5, 58) + buf_set_byte(p, 6, 32) + buf_set_byte(p, 7, 45) + buf_set_byte(p, 8, 45) + buf_set_byte(p, 9, 115) + buf_set_byte(p, 10, 101) + buf_set_byte(p, 11, 108) + buf_set_byte(p, 12, 102) + buf_set_byte(p, 13, 116) + buf_set_byte(p, 14, 101) + buf_set_byte(p, 15, 115) + buf_set_byte(p, 16, 116) + buf_set_byte(p, 17, 32) + buf_set_byte(p, 18, 124) + buf_set_byte(p, 19, 32) + buf_set_byte(p, 20, 45) + buf_set_byte(p, 21, 45) + buf_set_byte(p, 22, 111) + buf_set_byte(p, 23, 112) + buf_set_byte(p, 24, 32) + buf_set_byte(p, 25, 60) + buf_set_byte(p, 26, 110) + buf_set_byte(p, 27, 97) + buf_set_byte(p, 28, 109) + buf_set_byte(p, 29, 101) + buf_set_byte(p, 30, 62) + buf_set_byte(p, 31, 10) + buf_set_byte(p, 32, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_unk(m:int) -> int = let p = m + 16488 in let _ = (buf_set_byte(p, 0, 117) + buf_set_byte(p, 1, 110) + buf_set_byte(p, 2, 107) + buf_set_byte(p, 3, 110) + buf_set_byte(p, 4, 111) + buf_set_byte(p, 5, 119) + buf_set_byte(p, 6, 110) + buf_set_byte(p, 7, 32) + buf_set_byte(p, 8, 45) + buf_set_byte(p, 9, 45) + buf_set_byte(p, 10, 111) + buf_set_byte(p, 11, 112) + buf_set_byte(p, 12, 10) + buf_set_byte(p, 13, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_over(m:int) -> int = let p = m + 16504 in let _ = (buf_set_byte(p, 0, 111) + buf_set_byte(p, 1, 118) + buf_set_byte(p, 2, 101) + buf_set_byte(p, 3, 114) + buf_set_byte(p, 4, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_blend(m:int) -> int = let p = m + 16512 in let _ = (buf_set_byte(p, 0, 98) + buf_set_byte(p, 1, 108) + buf_set_byte(p, 2, 101) + buf_set_byte(p, 3, 110) + buf_set_byte(p, 4, 100) + buf_set_byte(p, 5, 95) + buf_set_byte(p, 6, 117) + buf_set_byte(p, 7, 56) + buf_set_byte(p, 8, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_grad(m:int) -> int = let p = m + 16528 in let _ = (buf_set_byte(p, 0, 103) + buf_set_byte(p, 1, 114) + buf_set_byte(p, 2, 97) + buf_set_byte(p, 3, 100) + buf_set_byte(p, 4, 105) + buf_set_byte(p, 5, 101) + buf_set_byte(p, 6, 110) + buf_set_byte(p, 7, 116) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 116) + buf_set_byte(p, 10, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_rect(m:int) -> int = let p = m + 16544 in let _ = (buf_set_byte(p, 0, 114) + buf_set_byte(p, 1, 101) + buf_set_byte(p, 2, 99) + buf_set_byte(p, 3, 116) + buf_set_byte(p, 4, 95) + buf_set_byte(p, 5, 99) + buf_set_byte(p, 6, 111) + buf_set_byte(p, 7, 118) + buf_set_byte(p, 8, 101) + buf_set_byte(p, 9, 114) + buf_set_byte(p, 10, 101) + buf_set_byte(p, 11, 100) + buf_set_byte(p, 12, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_ell(m:int) -> int = let p = m + 16560 in let _ = (buf_set_byte(p, 0, 101) + buf_set_byte(p, 1, 108) + buf_set_byte(p, 2, 108) + buf_set_byte(p, 3, 105) + buf_set_byte(p, 4, 112) + buf_set_byte(p, 5, 115) + buf_set_byte(p, 6, 101) + buf_set_byte(p, 7, 95) + buf_set_byte(p, 8, 99) + buf_set_byte(p, 9, 111) + buf_set_byte(p, 10, 118) + buf_set_byte(p, 11, 101) + buf_set_byte(p, 12, 114) + buf_set_byte(p, 13, 101) + buf_set_byte(p, 14, 100) + buf_set_byte(p, 15, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_res(m:int) -> int = let p = m + 16576 in let _ = (buf_set_byte(p, 0, 114) + buf_set_byte(p, 1, 101) + buf_set_byte(p, 2, 115) + buf_set_byte(p, 3, 111) + buf_set_byte(p, 4, 108) + buf_set_byte(p, 5, 118) + buf_set_byte(p, 6, 101) + buf_set_byte(p, 7, 95) + buf_set_byte(p, 8, 52) + buf_set_byte(p, 9, 120) + buf_set_byte(p, 10, 0)) & 0 in p + (_ & 0);

effect(mmap)
fn raster_over(out:int, s:int, d:int, a:int) -> int =
  (s < 0 || s > 255 || d < 0 || d > 255 || a < 0 || a > 255) ? 3 :
  let n = s * a + d * (255 - a) in
  (n < 0 || n > 65025) ? 4 :
  let _ = wr64le(out, 0, n) in 0 + (_ & 0);

effect(mmap)
fn raster_blend_u8(out:int, s:int, d:int, a:int) -> int =
  let rc = raster_over(out, s, d, a) in
  rc != 0 ? rc :
  let v = (rd64le(out, 0) + 127) / 255 in
  (v < 0 || v > 255) ? 4 :
  let _ = wr64le(out, 0, v) in 0 + (_ & 0);

effect(mmap)
fn grad_bsearch_step(st:int, i:int) -> int =
  let lo = rd64le(st, 0) in
  let hi = rd64le(st, 8) in
  lo >= hi ? st :
  let d = rd64le(st, 16) in
  let num = rd64le(st, 24) in
  let tmp = rd64le(st, 32) in
  let mid_v = rd64le(st, 40) in
  let mid = (lo + hi + 1) >> 1 in
  let _0 = i128_from_i64(mid_v, mid) in
  let _1 = i128_mul(tmp, mid_v + (_0 & 0), d) in
  i128_cmp(tmp + (_1 & 0), num) <= 0 ?
    (let _ = wr64le(st, 0, mid) in st + (_ & 0)) :
    (let _ = wr64le(st, 8, mid - 1) in st + (_ & 0));

effect(mmap)
fn raster_gradient_t(w:int, out:int, x:int, y:int, x0:int, y0:int, x1:int, y1:int) -> int =
  let t0 = w + 0 in
  let t1 = w + 16 in
  let t2 = w + 32 in
  let t3 = w + 48 in
  let dx = w + 64 in
  let dy = w + 80 in
  let d = w + 96 in
  let n = w + 112 in
  let num = w + 128 in
  let zero = w + 144 in
  let bst = w + 160 in
  let btmp = w + 224 in
  let bmid = w + 240 in
  let _0 = i128_from_i64(zero, 0) +
           i128_from_i64(t0, x1) + i128_from_i64(t1, x0) + i128_sub(dx, t0, t1) +
           i128_from_i64(t0, y1) + i128_from_i64(t1, y0) + i128_sub(dy, t0, t1) in
  let _1 = i128_mul(t0, dx + (_0 & 0), dx) + i128_mul(t1, dy + (_0 & 0), dy) + i128_add(d, t0, t1) in
  let _2 = i128_from_i64(t0, x) + i128_from_i64(t1, x0) + i128_sub(t2, t0, t1) + i128_mul(t2, t2, dx + (_1 & 0)) in
  let _3 = i128_from_i64(t0, y) + i128_from_i64(t1, y0) + i128_sub(t3, t0, t1) + i128_mul(t3, t3, dy + (_1 & 0)) + i128_add(n, t2 + (_2 & 0), t3) in
  let zz = zero + (_3 & 0) in
  let dd = d + (_3 & 0) in
  let nn = n + (_3 & 0) in
  (i128_cmp(dd, zz) == 0 || i128_cmp(nn, zz) <= 0) ?
    (let _ = wr64le(out, 0, 0) in 0 + (_ & 0)) :
  i128_cmp(nn, dd) >= 0 ?
    (let _ = wr64le(out, 0, 255) in 0 + (_ & 0)) :
  (let _4 = i128_from_i64(t0, 255) + i128_mul(t1, nn, t0) + i128_shr1(t2, dd) + i128_add(num, t1, t2) in
   let _5 = wr64le(bst, 0, 0) + wr64le(bst, 8, 255) + wr64le(bst, 16, dd) + wr64le(bst, 24, num + (_4 & 0)) + wr64le(bst, 32, btmp) + wr64le(bst, 40, bmid) in
   let _6 = iterate(grad_bsearch_step, 10, bst + (_5 & 0)) in
   let v = rd64le(bst + (_6 & 0), 0) in
   (v < 0 || v > 255) ? 4 :
   let _ = wr64le(out, 0, v) in 0 + (_ & 0));

effect(mmap)
fn raster_rect(out:int, x:int, y:int, a:int, b:int, d:int, e:int) -> int =
  let v = (a <= x && x < d && b <= y && y < e) ? 1 : 0 in
  let _ = wr64le(out, 0, v) in 0 + (_ & 0);

effect(mmap)
fn raster_ellipse(w:int, out:int, x:int, y:int, a:int, b:int, d:int, e:int) -> int =
  let t0 = w + 0 in
  let t1 = w + 16 in
  let t2 = w + 32 in
  let ww = w + 48 in
  let hh = w + 64 in
  let tx = w + 80 in
  let ty = w + 96 in
  let lhs = w + 112 in
  let rhs = w + 128 in
  let zero = w + 144 in
  let _0 = i128_from_i64(zero, 0) +
           i128_from_i64(t0, d) + i128_from_i64(t1, a) + i128_sub(ww, t0, t1) +
           i128_from_i64(t0, e) + i128_from_i64(t1, b) + i128_sub(hh, t0, t1) in
  (i128_cmp(ww + (_0 & 0), zero + (_0 & 0)) <= 0 || i128_cmp(hh + (_0 & 0), zero + (_0 & 0)) <= 0) ?
    (let _ = wr64le(out, 0, 0) in 0 + (_ & 0)) :
  (let _1 = i128_from_i64(t0, x) + i128_add(t0, t0, t0) + i128_from_i64(t1, a) + i128_sub(t0, t0, t1) + i128_from_i64(t1, d) + i128_sub(t0, t0, t1) + i128_mul(tx, t0, hh) in
   let _2 = i128_from_i64(t0, y) + i128_add(t0, t0, t0) + i128_from_i64(t1, b) + i128_sub(t0, t0, t1) + i128_from_i64(t1, e) + i128_sub(t0, t0, t1) + i128_mul(ty, t0 + (_1 & 0), ww) in
   let _3 = i128_mul(t0, tx + (_2 & 0), tx) + i128_mul(t1, ty + (_2 & 0), ty) + i128_add(lhs, t0, t1) in
   let _4 = i128_mul(t2, ww, hh) + i128_mul(rhs, t2, t2) in
   let v = i128_cmp(lhs + (_3 & 0), rhs + (_4 & 0)) <= 0 ? 1 : 0 in
   let _ = wr64le(out, 0, v) in 0 + (_ & 0));

effect(mmap)
fn raster_resolve_4x(out:int, sr:int, sg:int, sb:int, sa:int) -> int =
  (sr < 0 || sg < 0 || sb < 0 || sa < 0 || sa > 1020 || sr > 1020 || sg > 1020 || sb > 1020) ? 3 :
  let a0 = (sa + 2) / 4 in
  let alpha = a0 > 255 ? 255 : a0 in
  let r0 = alpha == 0 ? 0 : ((sr * 255 + sa / 2) / sa) in
  let g0 = alpha == 0 ? 0 : ((sg * 255 + sa / 2) / sa) in
  let b0 = alpha == 0 ? 0 : ((sb * 255 + sa / 2) / sa) in
  let r = r0 > 255 ? 255 : r0 in
  let g = g0 > 255 ? 255 : g0 in
  let b = b0 > 255 ? 255 : b0 in
  let _ = wr64le(out, 0, r) + wr64le(out, 8, g) + wr64le(out, 16, b) + wr64le(out, 24, alpha) in
  0 + (_ & 0);

effect(mmap, write)
fn run_selftest(m:int, box:int, w:int, out:int) -> int =
  let p1 = (raster_over(out, 255, 0, 255) == 0 && rd64le(out, 0) == 65025) ? 1 : 0 in
  let p2 = (raster_over(out, 0, 255, 0) == 0 && rd64le(out, 0) == 65025) ? 1 : 0 in
  let p3 = raster_over(out, 255, 0, 256) == 3 ? 1 : 0 in
  let p4 = (raster_blend_u8(out, 255, 0, 128) == 0 && rd64le(out, 0) == 128) ? 1 : 0 in
  let p5 = (raster_gradient_t(w, out, 128, 0, 0, 0, 256, 0) == 0 && rd64le(out, 0) == 128) ? 1 : 0 in
  let r6a = (raster_rect(out, 1, 1, 0, 0, 2, 2) == 0 && rd64le(out, 0) == 1) ? 1 : 0 in
  let r6b = (raster_rect(out, 2, 1, 0, 0, 2, 2) == 0 && rd64le(out, 0) == 0) ? 1 : 0 in
  let p6 = (r6a == 1 && r6b == 1) ? 1 : 0 in
  let r7a = (raster_ellipse(w, out, 2, 2, 0, 0, 4, 4) == 0 && rd64le(out, 0) == 1) ? 1 : 0 in
  let r7b = (raster_ellipse(w, out, 0, 0, 0, 0, 4, 4) == 0 && rd64le(out, 0) == 0) ? 1 : 0 in
  let p7 = (r7a == 1 && r7b == 1) ? 1 : 0 in
  let p8 = (raster_resolve_4x(out, 1020, 0, 0, 1020) == 0 && rd64le(out, 0) == 255 && rd64le(out, 8) == 0 && rd64le(out, 16) == 0 && rd64le(out, 24) == 255) ? 1 : 0 in
  (p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8) == 8 ?
    (let _ = wr_cstr(1, box, s_pass(m)) in 0 + (_ & 0)) :
    (let _ = wr_cstr(2, box, s_fail(m)) in 1 + (_ & 0));

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 0 in
  let err_out = m + 512 in
  let out = m + 640 in
  let w = m + 1024 in
  let in_buf = m + 4096 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(box, 1), s_selftest(m)) != 0) ?
    run_selftest(m, box, w, out) :
  (ac < 3 || c_streq(box, argv_ptr(box, 1), s_op(m)) == 0) ?
    (let _ = wr_cstr(2, box, s_usage(m)) in 2 + (_ & 0)) :
  (let n = read_all_stdin(box, in_buf, 128, err_out) in
   let err = rd64le(err_out, 0) in
   err != 0 ? err :
   let op = argv_ptr(box, 2) in
   c_streq(box, op, s_over(m)) != 0 ?
     (n != 24 ? 2 :
      let rc = raster_over(out, rd64le(in_buf, 0), rd64le(in_buf, 8), rd64le(in_buf, 16)) in
      rc != 0 ? rc : (let _w = fx_write(1, out, 8) in _w < 0 ? 2 : 0)) :
   c_streq(box, op, s_blend(m)) != 0 ?
     (n != 24 ? 2 :
      let rc = raster_blend_u8(out, rd64le(in_buf, 0), rd64le(in_buf, 8), rd64le(in_buf, 16)) in
      rc != 0 ? rc : (let _w = fx_write(1, out, 8) in _w < 0 ? 2 : 0)) :
   c_streq(box, op, s_grad(m)) != 0 ?
     (n != 48 ? 2 :
      let rc = raster_gradient_t(w, out, rd64le(in_buf, 0), rd64le(in_buf, 8), rd64le(in_buf, 16), rd64le(in_buf, 24), rd64le(in_buf, 32), rd64le(in_buf, 40)) in
      rc != 0 ? rc : (let _w = fx_write(1, out, 8) in _w < 0 ? 2 : 0)) :
   c_streq(box, op, s_rect(m)) != 0 ?
     (n != 48 ? 2 :
      let rc = raster_rect(out, rd64le(in_buf, 0), rd64le(in_buf, 8), rd64le(in_buf, 16), rd64le(in_buf, 24), rd64le(in_buf, 32), rd64le(in_buf, 40)) in
      rc != 0 ? rc : (let _w = fx_write(1, out, 8) in _w < 0 ? 2 : 0)) :
   c_streq(box, op, s_ell(m)) != 0 ?
     (n != 48 ? 2 :
      let rc = raster_ellipse(w, out, rd64le(in_buf, 0), rd64le(in_buf, 8), rd64le(in_buf, 16), rd64le(in_buf, 24), rd64le(in_buf, 32), rd64le(in_buf, 40)) in
      rc != 0 ? rc : (let _w = fx_write(1, out, 8) in _w < 0 ? 2 : 0)) :
   c_streq(box, op, s_res(m)) != 0 ?
     (n != 32 ? 2 :
      let rc = raster_resolve_4x(out, rd64le(in_buf, 0), rd64le(in_buf, 8), rd64le(in_buf, 16), rd64le(in_buf, 24)) in
      rc != 0 ? rc : (let _w = fx_write(1, out, 32) in _w < 0 ? 2 : 0)) :
   (let _ = wr_cstr(2, box, s_unk(m)) in 2 + (_ & 0)));

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
