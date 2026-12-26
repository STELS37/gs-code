// Pure-GS zero-libc port: phase29/native_collection_opt_core_harness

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

effect(mmap) fn s_selftest(m:int) -> int = let p = m + 24576 in let _ = (buf_set_byte(p, 0, 45) + buf_set_byte(p, 1, 45) + buf_set_byte(p, 2, 115) + buf_set_byte(p, 3, 101) + buf_set_byte(p, 4, 108) + buf_set_byte(p, 5, 102) + buf_set_byte(p, 6, 116) + buf_set_byte(p, 7, 101) + buf_set_byte(p, 8, 115) + buf_set_byte(p, 9, 116) + buf_set_byte(p, 10, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_pass(m:int) -> int = let p = m + 24592 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 80) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 83) + buf_set_byte(p, 12, 83) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_fail(m:int) -> int = let p = m + 24608 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 70) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 73) + buf_set_byte(p, 12, 76) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);

effect(mmap)
fn i128_affine(w:int, out:int, v_p:int, i:int, k:int) -> int =
  let kv = w + 0 in
  let iv = w + 16 in
  let pr = w + 32 in
  let _0 = i128_from_i64(kv, k) + i128_from_i64(iv, i) in
  let _1 = i128_mul(pr, v_p, kv + (_0 & 0)) in
  i128_add(out, pr + (_1 & 0), iv + (_0 & 0));

effect(mmap)
fn i128_mix(w:int, out:int, v_p:int, i:int) -> int =
  let t = w + 0 in
  let _0 = i128_from_i64(t, i * 3) in
  i128_sub(out, v_p, t + (_0 & 0));

effect(mmap)
fn i128_sum_acc(w:int, acc:int, v_p:int, i:int, k:int) -> int =
  let kv = w + 0 in
  let iv = w + 16 in
  let pr = w + 32 in
  let _0 = i128_from_i64(kv, k) + i128_from_i64(iv, i) in
  let _1 = i128_mul(pr, v_p, kv + (_0 & 0)) in
  let _2 = i128_add(acc, acc, pr + (_1 & 0)) in
  i128_add(acc, acc + (_2 & 0), iv + (_0 & 0));

effect(mmap)
fn reset_step(st:int, i:int) -> int =
  let _ = wr64le(st, i * 8, 0) + wr64le(st + 512, i * 8, 0) in
  st + (_ & 0);

effect(mmap)
fn reset_state(st:int) -> int =
  iterate(reset_step, 64, st) & 0;

effect(mmap)
fn pipe_x_step(ctx:int, i:int) -> int =
  let st = rd64le(ctx, 0) in
  let w = rd64le(ctx, 8) in
  let acc = rd64le(ctx, 16) in
  let vp = rd64le(ctx, 24) in
  let _0 = i128_from_i64(vp, rd64le(st, i * 8)) in
  let _1 = i128_affine(w, vp, vp + (_0 & 0), i, 2) in
  let _2 = i128_mix(w, vp, vp + (_1 & 0), i) in
  let _3 = i128_sum_acc(w, acc, vp + (_2 & 0), i, 5) in
  ctx + (_3 & 0);

effect(mmap)
fn pipe_y_step(ctx:int, i:int) -> int =
  let st = rd64le(ctx, 0) in
  let w = rd64le(ctx, 8) in
  let acc = rd64le(ctx, 16) in
  let vp = rd64le(ctx, 24) in
  let nx = rd64le(ctx, 32) in
  let g = nx + i in
  let _0 = i128_from_i64(vp, rd64le(st + 512, i * 8)) in
  let _1 = i128_affine(w, vp, vp + (_0 & 0), i, 3) in
  let _2 = i128_mix(w, vp, vp + (_1 & 0), g) in
  let _3 = i128_sum_acc(w, acc, vp + (_2 & 0), g, 5) in
  ctx + (_3 & 0);

effect(mmap)
fn eval_pipeline(ctx:int, st:int, w:int, out:int, nx:int, ny:int) -> int =
  let acc = w + 128 in
  let vp = w + 144 in
  let _0 = i128_from_i64(acc, 7) + wr64le(ctx, 0, st) + wr64le(ctx, 8, w) + wr64le(ctx, 16, acc) + wr64le(ctx, 24, vp) + wr64le(ctx, 32, nx) in
  let _1 = iterate(pipe_x_step, nx, ctx + (_0 & 0)) in
  let _2 = iterate(pipe_y_step, ny, ctx + (_1 & 0)) in
  let a2 = acc + (_2 & 0) in
  (wr64le(out, 0, rd64le(a2, 0)) + wr64le(out, 8, rd64le(a2, 8))) & 0;

effect(mmap)
fn eval_element(w:int, st:int, out:int, nx:int, ny:int, idx:int) -> int =
  let vp = w + 144 in
  (idx < 0 || u_ge(idx, nx + ny) != 0) ?
    (let _ = wr64le(out, 0, 0 - 99) + wr64le(out, 8, 0 - 1) in 0 + (_ & 0)) :
  idx < nx ?
    (let _0 = i128_from_i64(vp, rd64le(st, idx * 8)) in
     let _1 = i128_affine(w, vp, vp + (_0 & 0), idx, 2) in
     let _2 = i128_mix(w, vp, vp + (_1 & 0), idx) in
     let v = vp + (_2 & 0) in
     (wr64le(out, 0, rd64le(v, 0)) + wr64le(out, 8, rd64le(v, 8))) & 0) :
  (let yi = idx - nx in
   let _0 = i128_from_i64(vp, rd64le(st + 512, yi * 8)) in
   let _1 = i128_affine(w, vp, vp + (_0 & 0), yi, 3) in
   let _2 = i128_mix(w, vp, vp + (_1 & 0), idx) in
   let v = vp + (_2 & 0) in
   (wr64le(out, 0, rd64le(v, 0)) + wr64le(out, 8, rd64le(v, 8))) & 0);

effect(mmap)
fn exec_cmd(ctx:int, st:int, w:int, out:int, cmd:int, a0:int, a1:int, a2:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) in
  cmd == 1 ? (reset_state(st) + (_z & 0)) :
  cmd == 2 ?
    (u_ge(a0, 64) != 0 ? (1 + (_z & 0)) :
     let _ = wr64le(st, a0 * 8, a1) + wr64le(out, 0, a1) in 0 + ((_z + _) & 0)) :
  cmd == 3 ?
    (u_ge(a0, 64) != 0 ? (1 + (_z & 0)) :
     let _ = wr64le(st + 512, a0 * 8, a1) + wr64le(out, 0, a1) in 0 + ((_z + _) & 0)) :
  (cmd == 4 || cmd == 5) ?
    ((u_gt(a0, 64) != 0 || u_gt(a1, 64) != 0) ? (1 + (_z & 0)) :
     let _ = eval_pipeline(ctx, st, w, out, a0, a1) in 0 + ((_z + _) & 0)) :
  cmd == 6 ?
    ((u_gt(a0, 64) != 0 || u_gt(a1, 64) != 0) ? (1 + (_z & 0)) :
     let _ = wr64le(out, 0, a0 + a1) in 0 + ((_z + _) & 0)) :
  (cmd == 7 || cmd == 8) ?
    ((u_gt(a0, 64) != 0 || u_gt(a1, 64) != 0) ? (1 + (_z & 0)) :
     let _ = eval_element(w, st, out, a0, a1, a2) in 0 + ((_z + _) & 0)) :
  cmd == 9 ?
    (a0 <= 0 ? (2 + (_z & 0)) :
     let _ = wr64le(out, 0, a0) in 0 + ((_z + _) & 0)) :
  3 + (_z & 0);

effect(mmap, write)
fn run_selftest(m:int, box:int, ctx:int, st:int, w:int, out:int) -> int =
  let _r = reset_state(st) + wr64le(st, 0, 1) + wr64le(st, 8, 2) + wr64le(st + 512, 0, 0 - 7) + wr64le(st + 512, 8, 3) in
  let s1 = st + (_r & 0) in
  let r1 = exec_cmd(ctx, s1, w, out, 4, 2, 2, 0) in
  let f0 = rd64le(out, 0) in let f1 = rd64le(out, 8) in
  let r2 = exec_cmd(ctx, s1, w, out, 5, 2, 2, 0) in
  let m0 = rd64le(out, 0) in let m1 = rd64le(out, 8) in
  let ok1 = (r1 == 0 && r2 == 0 && f0 == m0 && f1 == m1) ? 1 : 0 in
  let r3 = exec_cmd(ctx, s1, w, out, 7, 2, 2, 2) in
  let e0 = rd64le(out, 0) in let e1 = rd64le(out, 8) in
  let r4 = exec_cmd(ctx, s1, w, out, 8, 2, 2, 2) in
  let em0 = rd64le(out, 0) in let em1 = rd64le(out, 8) in
  let ok2 = (r3 == 0 && r4 == 0 && e0 == em0 && e1 == em1) ? 1 : 0 in
  let r5 = exec_cmd(ctx, s1, w, out, 7, 2, 2, 0 - 1) in
  let ok3 = (r5 == 0 && rd64le(out, 0) == (0 - 99)) ? 1 : 0 in
  let r6 = exec_cmd(ctx, s1, w, out, 9, 0, 0, 0) in
  let r7 = exec_cmd(ctx, s1, w, out, 9, 5, 0, 0) in
  let ok4 = (r6 == 2 && r7 == 0 && rd64le(out, 0) == 5) ? 1 : 0 in
  let ok5 = exec_cmd(ctx, s1, w, out, 99, 0, 0, 0) == 3 ? 1 : 0 in
  (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1 && ok5 == 1) ?
    (let _ = wr_cstr(1, box, s_pass(m)) in 0 + (_ & 0)) :
    (let _ = wr_cstr(2, box, s_fail(m)) in 1 + (_ & 0));

effect(mmap, write)
fn loop_step(lctx:int, i:int) -> int =
  let off = i * 32 in
  let in_buf = rd64le(lctx, 0) in
  let ctx = rd64le(lctx, 8) in
  let st = rd64le(lctx, 16) in
  let w = rd64le(lctx, 24) in
  let out = rd64le(lctx, 32) in
  let resp = rd64le(lctx, 40) in
  let rc = exec_cmd(ctx, st, w, out, rd64le(in_buf, off), rd64le(in_buf, off + 8), rd64le(in_buf, off + 16), rd64le(in_buf, off + 24)) in
  let _ = emit_resp32(resp, rc, rd64le(out, 0), rd64le(out, 8), rd64le(out, 16)) in
  lctx + (_ & 0);

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 0 in
  let err_out = m + 512 in
  let ctx = m + 640 in
  let out = m + 768 in
  let resp = m + 896 in
  let lctx = m + 1024 in
  let w = m + 1280 in
  let st = m + 2048 in
  let in_buf = m + 4096 in
  let ac = count_argc(box) in
  (ac == 2 && c_streq(box, argv_ptr(box, 1), s_selftest(m)) != 0) ?
    run_selftest(m, box, ctx, st, w, out) :
  ac != 1 ? 4 :
  (let n = read_all_stdin(box, in_buf, 4096, err_out) in
   let err = rd64le(err_out, 0) in
   err != 0 ? err :
   (n == 0 || (n % 32) != 0) ? 3 :
   let _0 = reset_state(st) in
   let _1 = wr64le(lctx, 0, in_buf) + wr64le(lctx, 8, ctx) + wr64le(lctx, 16, st + (_0 & 0)) + wr64le(lctx, 24, w) + wr64le(lctx, 32, out) + wr64le(lctx, 40, resp) in
   let _2 = iterate(loop_step, n / 32, lctx + (_1 & 0)) in
   0 + (_2 & 0));

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
