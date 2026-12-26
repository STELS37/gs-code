// Pure-GS zero-libc port: phase10/native_repair_core_harness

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

effect(mmap) fn s_selftest(m:int) -> int = let p = m + 16384 in let _ = (buf_set_byte(p, 0, 45) + buf_set_byte(p, 1, 45) + buf_set_byte(p, 2, 115) + buf_set_byte(p, 3, 101) + buf_set_byte(p, 4, 108) + buf_set_byte(p, 5, 102) + buf_set_byte(p, 6, 116) + buf_set_byte(p, 7, 101) + buf_set_byte(p, 8, 115) + buf_set_byte(p, 9, 116) + buf_set_byte(p, 10, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_pass(m:int) -> int = let p = m + 16400 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 80) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 83) + buf_set_byte(p, 12, 83) + buf_set_byte(p, 13, 61) + buf_set_byte(p, 14, 56) + buf_set_byte(p, 15, 47) + buf_set_byte(p, 16, 56) + buf_set_byte(p, 17, 10) + buf_set_byte(p, 18, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_fail(m:int) -> int = let p = m + 16424 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 70) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 73) + buf_set_byte(p, 12, 76) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_badarg(m:int) -> int = let p = m + 16440 in let _ = (buf_set_byte(p, 0, 69) + buf_set_byte(p, 1, 82) + buf_set_byte(p, 2, 82) + buf_set_byte(p, 3, 95) + buf_set_byte(p, 4, 66) + buf_set_byte(p, 5, 65) + buf_set_byte(p, 6, 68) + buf_set_byte(p, 7, 95) + buf_set_byte(p, 8, 65) + buf_set_byte(p, 9, 82) + buf_set_byte(p, 10, 71) + buf_set_byte(p, 11, 10) + buf_set_byte(p, 12, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_badlen(m:int) -> int = let p = m + 16456 in let _ = (buf_set_byte(p, 0, 69) + buf_set_byte(p, 1, 82) + buf_set_byte(p, 2, 82) + buf_set_byte(p, 3, 95) + buf_set_byte(p, 4, 66) + buf_set_byte(p, 5, 65) + buf_set_byte(p, 6, 68) + buf_set_byte(p, 7, 95) + buf_set_byte(p, 8, 76) + buf_set_byte(p, 9, 69) + buf_set_byte(p, 10, 78) + buf_set_byte(p, 11, 10) + buf_set_byte(p, 12, 0)) & 0 in p + (_ & 0);

effect(mmap)
fn popcnt_step(st:int, i:int) -> int =
  let x = rd64le(st, 0) in
  let c = rd64le(st, 8) in
  let _ = wr64le(st, 0, (x >> 1) & 9223372036854775807) + wr64le(st, 8, c + (x & 1)) in
  st + (_ & 0);

effect(mmap)
fn popcnt64(ctx:int, x:int) -> int =
  let _0 = wr64le(ctx, 0, x) + wr64le(ctx, 8, 0) in
  let _1 = iterate(popcnt_step, 64, ctx + (_0 & 0)) in
  rd64le(ctx + (_1 & 0), 8);

effect(mmap)
fn egcd_step(ctx:int, i:int) -> int =
  let r = rd64le(ctx, 8) in
  r == 0 ? ctx :
  let old_r = rd64le(ctx, 0) in
  let old_s = rd64le(ctx, 16) in
  let s = rd64le(ctx, 24) in
  let old_t = rd64le(ctx, 32) in
  let t = rd64le(ctx, 40) in
  let q = old_r / r in
  let _ = wr64le(ctx, 0, r) + wr64le(ctx, 8, old_r - q * r) +
          wr64le(ctx, 16, s) + wr64le(ctx, 24, old_s - q * s) +
          wr64le(ctx, 32, t) + wr64le(ctx, 40, old_t - q * t) in
  ctx + (_ & 0);

effect(mmap)
fn ext_gcd(ctx:int, out:int, a:int, b:int) -> int =
  let sa = a < 0 ? (0 - 1) : 1 in
  let sb = b < 0 ? (0 - 1) : 1 in
  let _0 = wr64le(ctx, 0, a * sa) + wr64le(ctx, 8, b * sb) + wr64le(ctx, 16, 1) + wr64le(ctx, 24, 0) + wr64le(ctx, 32, 0) + wr64le(ctx, 40, 1) in
  let _1 = iterate(egcd_step, 128, ctx + (_0 & 0)) in
  let c = ctx + (_1 & 0) in
  let g = rd64le(c, 0) in
  let u = rd64le(c, 16) * sa in
  let v = rd64le(c, 32) * sb in
  let _2 = wr64le(out, 0, g) + wr64le(out, 8, u) + wr64le(out, 16, v) in
  g + (_2 & 0);

fn unpack_hi_s32(v:int) -> int = sext32((v >> 32) & 4294967295);
fn unpack_lo_s32(v:int) -> int = sext32(v & 4294967295);

effect(mmap)
fn nearest_admissible(out:int, target:int, lo:int, hi:int, hlo:int, hhi:int) -> int =
  lo > hi ? 1 :
  let c0 = target < lo ? lo : target in
  let cand = c0 > hi ? hi : c0 in
  (hlo > hhi || cand < hlo || cand > hhi) ?
    (let _ = wr64le(out, 0, cand) + wr64le(out, 8, abs64(cand - target)) in 0 + (_ & 0)) :
  let has_l = (hlo - 1 >= lo) ? 1 : 0 in
  let has_r = (hhi + 1 <= hi) ? 1 : 0 in
  (has_l == 0 && has_r == 0) ? 1 :
  let best = (has_l != 0 && has_r == 0) ? (hlo - 1) :
             (has_l == 0 && has_r != 0) ? (hhi + 1) :
             (abs64((hlo - 1) - target) <= abs64((hhi + 1) - target) ? (hlo - 1) : (hhi + 1)) in
  let _ = wr64le(out, 0, best) + wr64le(out, 8, abs64(best - target)) in 0 + (_ & 0);

effect(mmap)
fn exec_cmd(ctx:int, out:int, op:int, a0:int, a1:int, a2:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) in
  op == 1 ?
    (let _ = wr64le(out, 0, abs64(a0)) + wr64le(out, 8, a0 < 0 ? 1 : 0) in 0 + ((_z + _) & 0)) :
  op == 2 ?
    (let m = a0 & a1 in
     (m != 0 && a2 != 0) ?
       (let _ = wr64le(out, 0, m) + wr64le(out, 8, 1) in 1 + ((_z + _) & 0)) :
       (let _ = wr64le(out, 0, m) + wr64le(out, 8, 0) in 0 + ((_z + _) & 0))) :
  op == 3 ?
    (let i1 = a1 != 0 ? (a0 & a1) : a0 in
     let inter = a2 != 0 ? (i1 & a2) : i1 in
     let cnt = popcnt64(ctx, inter) in
     let _ = wr64le(out, 0, inter) + wr64le(out, 8, cnt) in
     (u_gt(cnt, 0) != 0 ? 0 : 1) + ((_z + _) & 0)) :
  op == 4 ?
    (let rc = nearest_admissible(out, a0, unpack_hi_s32(a1), unpack_lo_s32(a1), unpack_hi_s32(a2), unpack_lo_s32(a2)) in
     rc + (_z & 0)) :
  op == 5 ?
    (let g = ext_gcd(ctx, out, a0, a1) in
     (g == 1 ? 0 : 1) + (_z & 0)) :
  op == 6 ?
    (a2 == 0 ? (2 + (_z & 0)) :
     let lo1 = unpack_hi_s32(a0) in let hi1 = unpack_lo_s32(a0) in
     let lo2 = unpack_hi_s32(a1) in let hi2 = unpack_lo_s32(a1) in
     let lo = lo1 > lo2 ? lo1 : lo2 in
     let hi = hi1 < hi2 ? hi1 : hi2 in
     lo > hi ?
       (let _ = wr64le(out, 0, lo) + wr64le(out, 8, hi) in 1 + ((_z + _) & 0)) :
       (let _ = wr64le(out, 0, lo) + wr64le(out, 8, hi) + wr64le(out, 16, hi - lo + 1) in 0 + ((_z + _) & 0))) :
  3 + (_z & 0);

fn pack_s32(hi:int, lo:int) -> int = ((hi & 4294967295) << 32) | (lo & 4294967295);

effect(mmap, write)
fn run_selftest(m:int, box:int, ctx:int, out:int) -> int =
  let r1 = exec_cmd(ctx, out, 1, 0 - 42, 0, 0) in
  let p1 = (r1 == 0 && rd64le(out, 0) == 42 && rd64le(out, 8) == 1) ? 1 : 0 in
  let r2 = exec_cmd(ctx, out, 2, 3, 6, 1) in
  let p2 = (r2 == 1 && rd64le(out, 0) == 2) ? 1 : 0 in
  let r3 = exec_cmd(ctx, out, 3, 11, 7, 3) in
  let p3 = (r3 == 0 && rd64le(out, 0) == 3 && rd64le(out, 8) == 2) ? 1 : 0 in
  let r4 = exec_cmd(ctx, out, 4, 10, pack_s32(0, 20), pack_s32(8, 15)) in
  let p4 = (r4 == 0 && rd64le(out, 0) == 7 && rd64le(out, 8) == 3) ? 1 : 0 in
  let r5 = exec_cmd(ctx, out, 4, 5, pack_s32(5, 10), pack_s32(0, 20)) in
  let p5 = r5 == 1 ? 1 : 0 in
  let r6 = exec_cmd(ctx, out, 5, 17, 5, 0) in
  let p6 = (r6 == 0 && rd64le(out, 0) == 1 && (17 * rd64le(out, 8) + 5 * rd64le(out, 16) == 1)) ? 1 : 0 in
  let r7 = exec_cmd(ctx, out, 5, 12, 18, 0) in
  let p7 = (r7 == 1 && rd64le(out, 0) == 6) ? 1 : 0 in
  let r8 = exec_cmd(ctx, out, 6, pack_s32(1, 5), pack_s32(3, 8), 0) in
  let p8 = r8 == 2 ? 1 : 0 in
  (p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8) == 8 ?
    (let _ = wr_cstr(1, box, s_pass(m)) in 0 + (_ & 0)) :
    (let _ = wr_cstr(2, box, s_fail(m)) in 1 + (_ & 0));

effect(mmap, write)
fn loop_step(lctx:int, i:int) -> int =
  let off = i * 32 in
  let in_buf = rd64le(lctx, 0) in
  let ctx = rd64le(lctx, 8) in
  let out = rd64le(lctx, 16) in
  let resp = rd64le(lctx, 24) in
  let rc = exec_cmd(ctx, out, rd64le(in_buf, off), rd64le(in_buf, off + 8), rd64le(in_buf, off + 16), rd64le(in_buf, off + 24)) in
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
  let in_buf = m + 4096 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(box, 1), s_selftest(m)) != 0) ?
    run_selftest(m, box, ctx, out) :
  ac >= 2 ?
    (let _ = wr_cstr(2, box, s_badarg(m)) in 4 + (_ & 0)) :
  (let n = read_all_stdin(box, in_buf, 1024, err_out) in
   let err = rd64le(err_out, 0) in
   err != 0 ? err :
   (n == 0 || (n % 32) != 0) ?
     (let _ = wr_cstr(2, box, s_badlen(m)) in 3 + (_ & 0)) :
   let _0 = wr64le(lctx, 0, in_buf) + wr64le(lctx, 8, ctx) + wr64le(lctx, 16, out) + wr64le(lctx, 24, resp) in
   let _1 = iterate(loop_step, n / 32, lctx + (_0 & 0)) in
   0 + (_1 & 0));

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
