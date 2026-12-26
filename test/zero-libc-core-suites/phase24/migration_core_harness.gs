// Pure-GS zero-libc port: phase24/migration_core_harness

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
effect(mmap) fn s_pass(m:int) -> int = let p = m + 16400 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 80) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 83) + buf_set_byte(p, 12, 83) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_fail(m:int) -> int = let p = m + 16416 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 70) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 73) + buf_set_byte(p, 12, 76) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);

fn ir_hash(id:int) -> int =
  (id == 1 || id == 2) ? (0 - 8133771214581844410) :
  id == 3 ? 3705776035932112337 :
  id == 4 ? 8780494747441342898 :
  (id == 5 || id == 7) ? 4954620033443323234 :
  id == 6 ? 2196118666602058560 :
  id == 8 ? (0 - 8542502866783357740) : 0;

effect(mmap)
fn exec_cmd(w:int, out:int, cmd:int, a0:int, a1:int, a2:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) in
  let t0 = w + 0 in
  let t1 = w + 16 in
  let t2 = w + 32 in
  (cmd == 1 || cmd == 2) ?
    (let _0 = i128_from_i64(t0, a0) + i128_from_i64(t1, a1) in
     i128_cmp(t0 + (_0 & 0), t1 + (_0 & 0)) <= 0 ?
       (let _ = wr64le(out, 0, 0) + wr64le(out, 8, 0) in 0 + ((_z + _) & 0)) :
       (let _1 = i128_sub(t2, t0 + (_0 & 0), t1 + (_0 & 0)) in
        let r = t2 + (_1 & 0) in
        let _2 = wr64le(out, 0, rd64le(r, 0)) + wr64le(out, 8, rd64le(r, 8)) in
        0 + ((_z + _2) & 0))) :
  cmd == 3 ?
    (u_gt(a1, 1) != 0 ? (3 + (_z & 0)) :
     let v = (a1 != 0 && (a0 != (0 - 16) || a0 > 0)) ? 1 : 0 in
     let _ = wr64le(out, 0, v) in 0 + ((_z + _) & 0)) :
  cmd == 4 ?
    (u_gt(a2, 1) != 0 ? (3 + (_z & 0)) :
     let _0 = i128_from_i64(t0, a0) + i128_from_i64(t1, a1) in
     a2 != 0 ?
       (i128_cmp(t0 + (_0 & 0), t1 + (_0 & 0)) > 0 ?
          (let _1 = i128_mul(t2, t0 + (_0 & 0), t1 + (_0 & 0)) in
           let r = t2 + (_1 & 0) in
           let _2 = wr64le(out, 0, rd64le(r, 0)) + wr64le(out, 8, rd64le(r, 8)) in
           0 + ((_z + _2) & 0)) :
          (let _1 = i128_from_i64(t2, 1000) + i128_add(t2, t1 + (_0 & 0), t2) in
           let r = t2 + (_1 & 0) in
           let _2 = wr64le(out, 0, rd64le(r, 0)) + wr64le(out, 8, rd64le(r, 8)) in
           0 + ((_z + _2) & 0))) :
       (let _1 = i128_neg(t2, t0 + (_0 & 0)) in
        let r = t2 + (_1 & 0) in
        let _2 = wr64le(out, 0, rd64le(r, 0)) + wr64le(out, 8, rd64le(r, 8)) in
        0 + ((_z + _2) & 0))) :
  cmd == 5 ?
    (let _ = wr64le(out, 0, a0 == 0 ? 1 : 0) in 0 + ((_z + _) & 0)) :
  cmd == 6 ?
    (a1 == 0 ? (1 + (_z & 0)) :
     (a0 == (0 - 9223372036854775807 - 1) && a1 == (0 - 1)) ? (2 + (_z & 0)) :
     let _ = wr64le(out, 0, a0 / a1) in 0 + ((_z + _) & 0)) :
  cmd == 7 ?
    ((u_ge(a0, 1) != 0 && u_le(a0, 8) != 0) ?
       (let _ = wr64le(out, 0, 1) in 0 + ((_z + _) & 0)) :
     (u_ge(a0, 9) != 0 && u_le(a0, 17) != 0) ?
       (let _ = wr64le(out, 0, 2) in 0 + ((_z + _) & 0)) :
     4 + (_z & 0)) :
  cmd == 8 ?
    ((u_ge(a0, 1) != 0 && u_le(a0, 8) != 0) ?
       (let _ = wr64le(out, 0, ir_hash(a0)) in 0 + ((_z + _) & 0)) :
     4 + (_z & 0)) :
  5 + (_z & 0);

effect(mmap, write)
fn run_selftest(m:int, box:int, w:int, out:int) -> int =
  let r1 = exec_cmd(w, out, 1, 100, 40, 0) in
  let p1 = (r1 == 0 && rd64le(out, 0) == 60) ? 1 : 0 in
  let r2 = exec_cmd(w, out, 1, 9223372036854775807, 0 - 9223372036854775807 - 1, 0) in
  let p2 = (r2 == 0 && rd64le(out, 0) == (0 - 1) && rd64le(out, 8) == 0) ? 1 : 0 in
  let r3 = exec_cmd(w, out, 3, 0 - 16, 1, 0) in
  let p3 = (r3 == 0 && rd64le(out, 0) == 0) ? 1 : 0 in
  let r4 = exec_cmd(w, out, 6, 17, 0, 0) in
  let p4 = r4 == 1 ? 1 : 0 in
  let r5 = exec_cmd(w, out, 6, 0 - 9223372036854775807 - 1, 0 - 1, 0) in
  let p5 = r5 == 2 ? 1 : 0 in
  let r6 = exec_cmd(w, out, 8, 1, 0, 0) in
  let h1 = rd64le(out, 0) in
  let r7 = exec_cmd(w, out, 8, 2, 0, 0) in
  let h2 = rd64le(out, 0) in
  let p6 = (r6 == 0 && r7 == 0 && h1 == h2) ? 1 : 0 in
  (p1 + p2 + p3 + p4 + p5 + p6) == 6 ?
    (let _ = wr_cstr(1, box, s_pass(m)) in 0 + (_ & 0)) :
    (let _ = wr_cstr(2, box, s_fail(m)) in 1 + (_ & 0));

effect(mmap, write)
fn loop_step(lctx:int, i:int) -> int =
  let off = i * 32 in
  let in_buf = rd64le(lctx, 0) in
  let w = rd64le(lctx, 8) in
  let out = rd64le(lctx, 16) in
  let resp = rd64le(lctx, 24) in
  let rc = exec_cmd(w, out, rd64le(in_buf, off), rd64le(in_buf, off + 8), rd64le(in_buf, off + 16), rd64le(in_buf, off + 24)) in
  let _ = emit_resp32(resp, rc, rd64le(out, 0), rd64le(out, 8), rd64le(out, 16)) in
  lctx + (_ & 0);

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 0 in
  let err_out = m + 512 in
  let w = m + 640 in
  let out = m + 896 in
  let resp = m + 1024 in
  let lctx = m + 1152 in
  let in_buf = m + 4096 in
  let ac = count_argc(box) in
  (ac == 2 && c_streq(box, argv_ptr(box, 1), s_selftest(m)) != 0) ?
    run_selftest(m, box, w, out) :
  ac != 1 ? 4 :
  (let n = read_all_stdin(box, in_buf, 4096, err_out) in
   let err = rd64le(err_out, 0) in
   err != 0 ? err :
   (n == 0 || (n % 32) != 0) ? 3 :
   let _0 = wr64le(lctx, 0, in_buf) + wr64le(lctx, 8, w) + wr64le(lctx, 16, out) + wr64le(lctx, 24, resp) in
   let _1 = iterate(loop_step, n / 32, lctx + (_0 & 0)) in
   0 + (_1 & 0));

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
