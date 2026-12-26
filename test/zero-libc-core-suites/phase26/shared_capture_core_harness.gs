// Pure-GS zero-libc port for 09_phase26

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
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64le(b:int, off:int) -> int =
  let lo = rd32le(b, off) in
  let hi = rd32le(b, off + 4) in
  lo | (hi << 32);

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

effect(mmap, read)
fn read_all_step(rctx:int, step:int) -> int =
  let done = rd64le(rctx, 24) in
  done != 0 ? rctx :
  let buf = rd64le(rctx, 0) in
  let cap = rd64le(rctx, 8) in
  let tot = rd64le(rctx, 16) in
  tot >= cap ? (let _ = wr64le(rctx, 24, 1) in rctx + (_ & 0)) :
  let n = fx_read(0, buf + tot, cap - tot) in
  n <= 0 ? (let _ = wr64le(rctx, 24, 1) in rctx + (_ & 0)) :
  (let _ = wr64le(rctx, 16, tot + n) in rctx + (_ & 0));

effect(mmap, read)
fn read_all_stdin(rctx:int, buf:int, cap:int) -> int =
  let _0 = wr64le(rctx, 0, buf) + wr64le(rctx, 8, cap) + wr64le(rctx, 16, 0) + wr64le(rctx, 24, 0) in
  let _1 = iterate(read_all_step, 64, rctx + (_0 & 0)) in
  rd64le(rctx + (_1 & 0), 16);

fn u_gt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sa > sb ? 1 : 0) : (a > b ? 1 : 0);

fn u_lt(a:int, b:int) -> int = u_gt(b, a);
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;

fn fnv64_byte(h:int, b:int) -> int =
  (h ^ (b & 255)) * 1099511628211;

fn fnv64_u64(h:int, v:int) -> int =
  let h1 = fnv64_byte(h, v) in
  let h2 = fnv64_byte(h1, v >> 8) in
  let h3 = fnv64_byte(h2, v >> 16) in
  let h4 = fnv64_byte(h3, v >> 24) in
  let h5 = fnv64_byte(h4, v >> 32) in
  let h6 = fnv64_byte(h5, v >> 40) in
  let h7 = fnv64_byte(h6, v >> 48) in
  fnv64_byte(h7, v >> 56);

fn mix64(x0:int) -> int =
  let x1 = x0 ^ ((x0 >> 30) & 17179869183) in
  let x2 = x1 * (0 - 4658895280553007687) in
  let x3 = x2 ^ ((x2 >> 27) & 137438953471) in
  let x4 = x3 * (0 - 7723592293110705685) in
  x4 ^ ((x4 >> 31) & 8589934591);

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

fn s_0(m:int) -> int = m + 1024;
fn s_1(m:int) -> int = m + 1040;
fn s_2(m:int) -> int = m + 1056;
effect(mmap)
fn init_strs(m:int) -> int =
  ((buf_set_byte(m + 1024, 0, 45) + buf_set_byte(m + 1024, 1, 45) + buf_set_byte(m + 1024, 2, 115) + buf_set_byte(m + 1024, 3, 101) + buf_set_byte(m + 1024, 4, 108) + buf_set_byte(m + 1024, 5, 102) + buf_set_byte(m + 1024, 6, 116) + buf_set_byte(m + 1024, 7, 101) + buf_set_byte(m + 1024, 8, 115) + buf_set_byte(m + 1024, 9, 116) + buf_set_byte(m + 1024, 10, 0)) +
   (buf_set_byte(m + 1040, 0, 83) + buf_set_byte(m + 1040, 1, 69) + buf_set_byte(m + 1040, 2, 76) + buf_set_byte(m + 1040, 3, 70) + buf_set_byte(m + 1040, 4, 84) + buf_set_byte(m + 1040, 5, 69) + buf_set_byte(m + 1040, 6, 83) + buf_set_byte(m + 1040, 7, 84) + buf_set_byte(m + 1040, 8, 95) + buf_set_byte(m + 1040, 9, 80) + buf_set_byte(m + 1040, 10, 65) + buf_set_byte(m + 1040, 11, 83) + buf_set_byte(m + 1040, 12, 83) + buf_set_byte(m + 1040, 13, 10) + buf_set_byte(m + 1040, 14, 0)) +
   (buf_set_byte(m + 1056, 0, 83) + buf_set_byte(m + 1056, 1, 69) + buf_set_byte(m + 1056, 2, 76) + buf_set_byte(m + 1056, 3, 70) + buf_set_byte(m + 1056, 4, 84) + buf_set_byte(m + 1056, 5, 69) + buf_set_byte(m + 1056, 6, 83) + buf_set_byte(m + 1056, 7, 84) + buf_set_byte(m + 1056, 8, 95) + buf_set_byte(m + 1056, 9, 70) + buf_set_byte(m + 1056, 10, 65) + buf_set_byte(m + 1056, 11, 73) + buf_set_byte(m + 1056, 12, 76) + buf_set_byte(m + 1056, 13, 10) + buf_set_byte(m + 1056, 14, 0))) & 0;

effect(mmap)
fn reset_state(st:int) -> int =
  (wr64le(st, 0, 0) + wr64le(st, 8, 0) + wr64le(st, 16, 0) +
   wr64le(st, 24, 0) + wr64le(st, 32, 0) + wr64le(st, 40, 0) +
   wr64le(st, 48, 0) + wr64le(st, 56, 0) + wr64le(st, 64, 0) +
   wr64le(st, 72, 0) + wr64le(st, 80, 0) + wr64le(st, 88, 0) +
   wr64le(st, 96, 0) + wr64le(st, 104, 0) + wr64le(st, 112, 0) +
   wr64le(st, 120, 0) + wr64le(st, 128, 0)) & 0;

effect(mmap)
fn exec_cmd(out:int, st:int, cmd:int, a0:int, a1:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) + wr64le(out, 24, 0) in
  let ob = out + (_z & 0) in
  cmd == 1 ? (reset_state(st) + (_z & 0)) & 0 :
  cmd == 2 ?
    (u_ge(a0, 3) != 0 ? wr64le(ob, 0, 1) :
     let _s = wr64le(st, a0 * 8, a1) in wr64le(ob, 8, a1) + (_s & 0)) :
  cmd == 4 ?
    (let _s = wr64le(st, 112, a0) + wr64le(st, 120, a1) in
     wr64le(ob, 8, a0) + wr64le(ob, 16, a1) + (_s & 0)) :
  cmd == 5 ?
    (let _s = wr64le(st, 120, a0) in
     wr64le(ob, 8, rd64le(st, 112)) + wr64le(ob, 16, a0) + (_s & 0)) :
  cmd == 6 ?
    wr64le(ob, 8, rd64le(st, 128)) + wr64le(ob, 16, rd64le(st, 112)) + wr64le(ob, 24, rd64le(st, 120)) :
  cmd == 3 ?
    (a0 != 0 ?
       (let _s = wr64le(st, 96, 0) in wr64le(ob, 0, 2) + wr64le(ob, 8, rd64le(st, 128)) + (_s & 0)) :
     let can_reuse = (rd64le(st, 96) != 0 && rd64le(st, 104) == rd64le(st, 120)) ? 1 : 0 in
     let mode = can_reuse != 0 ? 1 : 2 in
     let s0 = rd64le(st, 0) in let s1 = rd64le(st, 8) in let s2 = rd64le(st, 16) in
     let d0 = (can_reuse == 0 || rd64le(st, 24) != s0) ? 1 : 0 in
     let d1 = (can_reuse == 0 || rd64le(st, 32) != s1) ? 1 : 0 in
     let d2 = (can_reuse == 0 || rd64le(st, 40) != s2) ? 1 : 0 in
     let parsed = d0 + d1 + d2 in
     let reused_ast = 3 - parsed in
     let a_ch = rd64le(st, 72) != s0 ? 1 : 0 in
     let i0 = (can_reuse == 0 || d0 != 0) ? 1 : 0 in
     let i1 = (can_reuse == 0 || d1 != 0 || a_ch != 0) ? 1 : 0 in
     let i2 = (can_reuse == 0 || d2 != 0) ? 1 : 0 in
     let fnv0 = 0 - 3750763034362895579 in
     let nf0 = i0 != 0 ? fnv64_u64(fnv64_u64(fnv0, 0), s0) : rd64le(st, 48) in
     let nf1 = i1 != 0 ? fnv64_u64(fnv64_u64(fnv64_u64(fnv0, 1), s1), s0) : rd64le(st, 56) in
     let nf2 = i2 != 0 ? fnv64_u64(fnv64_u64(fnv0, 2), s2) : rd64le(st, 64) in
     let rf = (1 - i0) + (1 - i1) + (1 - i2) in
     let root = fnv64_u64(fnv64_u64(fnv64_u64(fnv0, nf0), nf1), nf2) in
     let rec = fnv64_u64(fnv64_u64(fnv0, root), mode) in
     let _s = wr64le(st, 24, s0) + wr64le(st, 32, s1) + wr64le(st, 40, s2) +
              wr64le(st, 48, nf0) + wr64le(st, 56, nf1) + wr64le(st, 64, nf2) +
              wr64le(st, 72, s0) + wr64le(st, 80, s1) + wr64le(st, 88, s2) +
              wr64le(st, 112, root) + wr64le(st, 120, rec) + wr64le(st, 128, root) +
              wr64le(st, 104, rec) + wr64le(st, 96, 1) in
     let stats = parsed | (reused_ast << 8) | (rf << 16) | (mode << 24) in
     wr64le(ob, 8, root) + wr64le(ob, 16, rec) + wr64le(ob, 24, stats) + (_s & 0)) :
  wr64le(ob, 0, 3);

effect(mmap, write)
fn run_selftest(m:int) -> int =
  let out = m + 8192 in
  let st = m + 9000 in
  let box = m + 8500 in
  let _r = reset_state(st) in
  let _s0 = exec_cmd(out, st + _r, 2, 0, 101) in
  let _s1 = exec_cmd(out, st + (_s0 & 0), 2, 1, 202) in
  let _s2 = exec_cmd(out, st + (_s1 & 0), 2, 2, 303) in
  let _1 = exec_cmd(out, st + (_s2 & 0), 3, 0, 0) in
  let root1 = rd64le(out + (_1 & 0), 8) in
  (rd64le(out + (_1 & 0), 0) != 0 || (rd64le(out + (_1 & 0), 24) & 255) != 3) ? (let _ = wr_cstr(2, box, s_2(m)) in 1 + (_ & 0)) :
  let _e1 = exec_cmd(out, st, 2, 1, 209) in
  let _2 = exec_cmd(out, st + (_e1 & 0), 3, 0, 0) in
  let st2 = rd64le(out + (_2 & 0), 24) in
  (rd64le(out + (_2 & 0), 0) != 0 || (st2 & 255) != 1 || ((st2 >> 8) & 255) != 2 || ((st2 >> 16) & 255) != 2 || ((st2 >> 24) & 255) != 1) ? (let _ = wr_cstr(2, box, s_2(m)) in 4 + (_ & 0)) :
  let _e0 = exec_cmd(out, st, 2, 0, 109) in
  let _3 = exec_cmd(out, st + (_e0 & 0), 3, 0, 0) in
  let st3 = rd64le(out + (_3 & 0), 24) in
  (rd64le(out + (_3 & 0), 0) != 0 || (st3 & 255) != 1 || ((st3 >> 8) & 255) != 2 || ((st3 >> 16) & 255) != 1) ? (let _ = wr_cstr(2, box, s_2(m)) in 6 + (_ & 0)) :
  let _rr = exec_cmd(out, st, 5, 3735928559, 0) in
  let _e2 = exec_cmd(out, st + (_rr & 0), 2, 2, 309) in
  let _4 = exec_cmd(out, st + (_e2 & 0), 3, 0, 0) in
  let st4 = rd64le(out + (_4 & 0), 24) in
  let pin_b = rd64le(out + (_4 & 0), 8) in
  (rd64le(out + (_4 & 0), 0) != 0 || (st4 & 255) != 3 || ((st4 >> 24) & 255) != 2) ? (let _ = wr_cstr(2, box, s_2(m)) in 8 + (_ & 0)) :
  let _5 = exec_cmd(out, st, 3, 1, 0) in
  (rd64le(out + (_5 & 0), 0) != 2 || rd64le(out + (_5 & 0), 8) != pin_b) ? (let _ = wr_cstr(2, box, s_2(m)) in 9 + (_ & 0)) :
  let _6 = exec_cmd(out, st, 3, 0, 0) in
  let st6 = rd64le(out + (_6 & 0), 24) in
  (rd64le(out + (_6 & 0), 0) != 0 || (st6 & 255) != 3 || ((st6 >> 24) & 255) != 2 || root1 == 0) ? (let _ = wr_cstr(2, box, s_2(m)) in 11 + (_ & 0)) :
  let _7 = exec_cmd(out, st, 99, 0, 0) in
  rd64le(out + (_7 & 0), 0) != 3 ? (let _ = wr_cstr(2, box, s_2(m)) in 13 + (_ & 0)) :
  (let _ = wr_cstr(1, box, s_1(m)) in _ & 0);

effect(mmap, write)
fn loop_step(ctx:int, i:int) -> int =
  let n = rd64le(ctx, 8) in
  let off = i * 32 in
  off >= n ? ctx :
  let gin = rd64le(ctx, 0) in
  let out = rd64le(ctx, 16) in
  let st = rd64le(ctx, 24) in
  let _e = exec_cmd(out, st, rd64le(gin + off, 0), rd64le(gin + off, 8), rd64le(gin + off, 16)) in
  let _w = fx_write(1, out + (_e & 0), 32) in
  ctx + (_w & 0);

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 8500 in
  let ac = count_argc(box) in
  (ac == 2 && c_streq(box, argv_ptr(box, 1), s_0(m)) != 0) ? run_selftest(m) :
  ac != 1 ? 4 :
  let gin = m + 16384 in
  let rctx = m + 8600 in
  let n = read_all_stdin(rctx, gin, 4096) in
  (n == 0 || (n % 32) != 0) ? 3 :
  let st = m + 9000 in
  let _r = reset_state(st) in
  let ctx = m + 8700 in
  let _0 = wr64le(ctx, 0, gin) + wr64le(ctx, 8, n) + wr64le(ctx, 16, m + 8192) + wr64le(ctx, 24, st + _r) in
  let _1 = iterate(loop_step, 128, ctx + (_0 & 0)) in
  _1 & 0;

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  let _s = init_strs(m + (x & 0)) in
  sys_exit(main_impl(m + (_s & 0)));
