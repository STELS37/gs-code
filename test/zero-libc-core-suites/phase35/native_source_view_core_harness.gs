// Pure-GS zero-libc port: phase35/native_source_view_core_harness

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

effect(mmap) fn s_selftest(m:int) -> int = let p = m + 24576 in let _ = (buf_set_byte(p, 0, 45) + buf_set_byte(p, 1, 45) + buf_set_byte(p, 2, 115) + buf_set_byte(p, 3, 101) + buf_set_byte(p, 4, 108) + buf_set_byte(p, 5, 102) + buf_set_byte(p, 6, 116) + buf_set_byte(p, 7, 101) + buf_set_byte(p, 8, 115) + buf_set_byte(p, 9, 116) + buf_set_byte(p, 10, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_pass(m:int) -> int = let p = m + 24592 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 80) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 83) + buf_set_byte(p, 12, 83) + buf_set_byte(p, 13, 32) + buf_set_byte(p, 14, 115) + buf_set_byte(p, 15, 111) + buf_set_byte(p, 16, 117) + buf_set_byte(p, 17, 114) + buf_set_byte(p, 18, 99) + buf_set_byte(p, 19, 101) + buf_set_byte(p, 20, 95) + buf_set_byte(p, 21, 118) + buf_set_byte(p, 22, 105) + buf_set_byte(p, 23, 101) + buf_set_byte(p, 24, 119) + buf_set_byte(p, 25, 61) + buf_set_byte(p, 26, 57) + buf_set_byte(p, 27, 47) + buf_set_byte(p, 28, 57) + buf_set_byte(p, 29, 10) + buf_set_byte(p, 30, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_fail(m:int) -> int = let p = m + 24624 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 70) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 73) + buf_set_byte(p, 12, 76) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_badlen(m:int) -> int = let p = m + 24640 in let _ = (buf_set_byte(p, 0, 66) + buf_set_byte(p, 1, 65) + buf_set_byte(p, 2, 68) + buf_set_byte(p, 3, 95) + buf_set_byte(p, 4, 73) + buf_set_byte(p, 5, 78) + buf_set_byte(p, 6, 80) + buf_set_byte(p, 7, 85) + buf_set_byte(p, 8, 84) + buf_set_byte(p, 9, 95) + buf_set_byte(p, 10, 76) + buf_set_byte(p, 11, 69) + buf_set_byte(p, 12, 78) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);

effect(mmap)
fn reset_step(st:int, i:int) -> int =
  let _ = wr64le(st + 64, i * 8, 0) + wr64le(st + 128, i * 8, 0) + wr64le(st + 384, i * 8, 0) in
  st + (_ & 0);

effect(mmap)
fn reset_state(st:int) -> int =
  let _0 = wr64le(st, 0, 0) in
  iterate(reset_step, 32, st + (_0 & 0)) & 0;

effect(mmap)
fn alloc_hit_step(ctx:int, i:int) -> int =
  let st = rd64le(ctx, 0) in
  let h = rd64le(ctx, 8) in
  rd64le(st + 64, i * 8) == h ? (let _ = wr64le(ctx, 16, 1) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn alloc_loop_step(ctx:int, iter:int) -> int =
  let done = rd64le(ctx, 24) in
  done != 0 ? ctx :
  let st = rd64le(ctx, 0) in
  let h = rd64le(ctx, 8) in
  let occ = rd64le(st, 0) in
  let _0 = wr64le(ctx, 16, 0) in
  let _1 = iterate(alloc_hit_step, occ, ctx + (_0 & 0)) in
  let hit = rd64le(ctx + (_1 & 0), 16) in
  hit == 0 ?
    (let _ = wr64le(ctx, 24, 1) in ctx + (_ & 0)) :
  (let suf = rd64le(ctx, 32) + 1 in
   let nh = mix64(h ^ 95) in
   let _ = wr64le(ctx, 8, nh) + wr64le(ctx, 32, suf) in
   u_gt(suf, 16) != 0 ?
     (let _2 = wr64le(ctx, 24, 2) in ctx + ((_ + _2) & 0)) :
     ctx + (_ & 0));

effect(mmap)
fn bind_chk_step(ctx:int, i:int) -> int =
  let st = rd64le(ctx, 0) in
  let scope = rd64le(ctx, 8) in
  let sym_id = rd64le(ctx, 16) in
  let alias_h = rd64le(ctx, 24) in
  let base_off = (scope * 8 + i) * 8 in
  (i != sym_id && rd64le(st + 128, base_off) != 0 && rd64le(st + 384, base_off) == alias_h) ?
    (let _ = wr64le(ctx, 32, 1) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn exec_cmd(ctx:int, st:int, out:int, cmd:int, a0:int, a1:int, a2:int, a3:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) in
  cmd == 1 ? (reset_state(st) + (_z & 0)) :
  cmd == 2 ?
    (let v = a0 != 0 ? a0 : (a1 != 0 ? a1 : (a2 != 0 ? a2 : 1)) in
     let _ = wr64le(out, 0, v) in 0 + ((_z + _) & 0)) :
  cmd == 3 ?
    (let cp = a0 in
     let is_start = a1 in
     ((cp == 8234 || cp == 8235 || cp == 8236 || cp == 8237 || cp == 8238) || (u_ge(cp, 8294) != 0 && u_le(cp, 8297) != 0)) ? (2 + (_z & 0)) :
     (u_ge(cp, 55296) != 0 && u_le(cp, 57343) != 0) ? (3 + (_z & 0)) :
     (u_ge(cp, 768) != 0 && u_le(cp, 879) != 0) ?
       (is_start != 0 ? (1 + (_z & 0)) : (let _ = wr64le(out, 0, 2) in 0 + ((_z + _) & 0))) :
     let ok = ((u_ge(cp, 97) != 0 && u_le(cp, 122) != 0) || (u_ge(cp, 65) != 0 && u_le(cp, 90) != 0) || cp == 95 ||
               (u_ge(cp, 880) != 0 && u_le(cp, 1023) != 0) || (u_ge(cp, 1024) != 0 && u_le(cp, 1279) != 0) ||
               (u_ge(cp, 19968) != 0 && u_le(cp, 40959) != 0) || (u_ge(cp, 66560) != 0 && u_le(cp, 66639) != 0)) ? 1 : 0 in
     ok != 0 ? (let _ = wr64le(out, 0, 1) in 0 + ((_z + _) & 0)) :
     (is_start == 0 && u_ge(cp, 48) != 0 && u_le(cp, 57) != 0) ? (let _ = wr64le(out, 0, 2) in 0 + ((_z + _) & 0)) :
     1 + (_z & 0)) :
  cmd == 4 ?
    (let occ0 = rd64le(st, 0) in
     let _0 = (a1 != 0 && u_lt(occ0, 8) != 0) ? (wr64le(st + 64, occ0 * 8, a1) + wr64le(st, 0, occ0 + 1)) : 0 in
     let _1 = wr64le(ctx, 0, st + (_0 & 0)) + wr64le(ctx, 8, a0) + wr64le(ctx, 16, 0) + wr64le(ctx, 24, 0) + wr64le(ctx, 32, 0) in
     let _2 = iterate(alloc_loop_step, 18, ctx + (_1 & 0)) in
     let c2 = ctx + (_2 & 0) in
     rd64le(c2, 24) == 2 ? (4 + ((_z + _2) & 0)) :
     (let h = rd64le(c2, 8) in
      let suf = rd64le(c2, 32) in
      let occ1 = rd64le(st, 0) in
      let _3 = u_lt(occ1, 8) != 0 ? (wr64le(st + 64, occ1 * 8, h) + wr64le(st, 0, occ1 + 1)) : 0 in
      let _4 = wr64le(out, 0, h) + wr64le(out, 8, suf) in
      0 + ((_z + _3 + _4) & 0))) :
  cmd == 5 ?
    ((u_ge(a0, 4) != 0 || u_ge(a1, 8) != 0) ? (7 + (_z & 0)) :
     let _0 = wr64le(ctx, 0, st) + wr64le(ctx, 8, a0) + wr64le(ctx, 16, a1) + wr64le(ctx, 24, a2) + wr64le(ctx, 32, 0) in
     let _1 = iterate(bind_chk_step, 8, ctx + (_0 & 0)) in
     rd64le(ctx + (_1 & 0), 32) != 0 ? (5 + ((_z + _1) & 0)) :
     let bo = (a0 * 8 + a1) * 8 in
     let _2 = wr64le(st + 128, bo, 1) + wr64le(st + 384, bo, a2) + wr64le(out, 0, a0) + wr64le(out, 8, a2) in
     0 + ((_z + _2) & 0)) :
  cmd == 6 ?
    (u_ge(a0, 8) != 0 ? (7 + (_z & 0)) :
     let _ = wr64le(out, 0, mix64(a1 ^ (a0 + 1))) + wr64le(out, 8, a1) in 0 + ((_z + _) & 0)) :
  cmd == 7 ?
    (let out_e = (a3 >> 32) & 4294967295 in
     let max_len = a3 & 4294967295 in
     (u_gt(a0, a1) != 0 || u_gt(a2, out_e) != 0 || u_gt(a1, max_len) != 0 || u_gt(out_e, max_len) != 0) ? (6 + (_z & 0)) :
     let _ = wr64le(out, 0, 1) in 0 + ((_z + _) & 0)) :
  8 + (_z & 0);

effect(mmap, write)
fn run_selftest(m:int, box:int, ctx:int, st:int, out:int) -> int =
  let _r = reset_state(st) in
  let s1 = st + (_r & 0) in
  let r1 = exec_cmd(ctx, s1, out, 2, 2, 3, 4, 0) in
  let p1 = (r1 == 0 && rd64le(out, 0) == 2) ? 1 : 0 in
  let r2 = exec_cmd(ctx, s1, out, 2, 0, 3, 4, 0) in
  let p2 = (r2 == 0 && rd64le(out, 0) == 3) ? 1 : 0 in
  let r3 = exec_cmd(ctx, s1, out, 3, 769, 1, 0, 0) in
  let p3 = r3 == 1 ? 1 : 0 in
  let r4 = exec_cmd(ctx, s1, out, 3, 8238, 0, 0, 0) in
  let p4 = r4 == 2 ? 1 : 0 in
  let r5 = exec_cmd(ctx, s1, out, 3, 55296, 1, 0, 0) in
  let p5 = r5 == 3 ? 1 : 0 in
  let r6 = exec_cmd(ctx, s1, out, 3, 66560, 1, 0, 0) in
  let p6 = (r6 == 0 && rd64le(out, 0) == 1) ? 1 : 0 in
  let r7 = exec_cmd(ctx, s1, out, 5, 0, 0, 1365, 0) in
  let p7 = r7 == 0 ? 1 : 0 in
  let r8 = exec_cmd(ctx, s1, out, 5, 0, 1, 1365, 0) in
  let p8 = r8 == 5 ? 1 : 0 in
  let r9 = exec_cmd(ctx, s1, out, 5, 1, 0, 1365, 0) in
  let p9 = r9 == 0 ? 1 : 0 in
  (p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9) == 9 ?
    (let _ = wr_cstr(1, box, s_pass(m)) in 0 + (_ & 0)) :
    (let _ = wr_cstr(2, box, s_fail(m)) in 1 + (_ & 0));

effect(mmap, write)
fn loop_step(lctx:int, i:int) -> int =
  let off = i * 40 in
  let in_buf = rd64le(lctx, 0) in
  let ctx = rd64le(lctx, 8) in
  let st = rd64le(lctx, 16) in
  let out = rd64le(lctx, 24) in
  let resp = rd64le(lctx, 32) in
  let rc = exec_cmd(ctx, st, out, rd64le(in_buf, off), rd64le(in_buf, off + 8), rd64le(in_buf, off + 16), rd64le(in_buf, off + 24), rd64le(in_buf, off + 32)) in
  let _ = emit_resp40(resp, rc, rd64le(out, 0), rd64le(out, 8), 0, 0) in
  lctx + (_ & 0);

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 0 in
  let err_out = m + 512 in
  let ctx = m + 640 in
  let out = m + 768 in
  let resp = m + 896 in
  let lctx = m + 1024 in
  let st = m + 1536 in
  let in_buf = m + 4096 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(box, 1), s_selftest(m)) != 0) ?
    run_selftest(m, box, ctx, st, out) :
  (let n = read_all_stdin(box, in_buf, 4096, err_out) in
   let err = rd64le(err_out, 0) in
   err != 0 ? err :
   (n % 40) != 0 ?
     (let _ = wr_cstr(2, box, s_badlen(m)) in 4 + (_ & 0)) :
   let _0 = reset_state(st) in
   let _1 = wr64le(lctx, 0, in_buf) + wr64le(lctx, 8, ctx) + wr64le(lctx, 16, st + (_0 & 0)) + wr64le(lctx, 24, out) + wr64le(lctx, 32, resp) in
   let _2 = iterate(loop_step, n / 40, lctx + (_1 & 0)) in
   0 + (_2 & 0));

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
