// Pure-GS zero-libc port for 04_phase8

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
fn s_2(m:int) -> int = m + 1048;
fn s_3(m:int) -> int = m + 1056;
fn s_4(m:int) -> int = m + 1088;
fn s_5(m:int) -> int = m + 1112;
effect(mmap)
fn init_strs(m:int) -> int =
  ((buf_set_byte(m + 1024, 0, 45) + buf_set_byte(m + 1024, 1, 45) + buf_set_byte(m + 1024, 2, 115) + buf_set_byte(m + 1024, 3, 101) + buf_set_byte(m + 1024, 4, 108) + buf_set_byte(m + 1024, 5, 102) + buf_set_byte(m + 1024, 6, 116) + buf_set_byte(m + 1024, 7, 101) + buf_set_byte(m + 1024, 8, 115) + buf_set_byte(m + 1024, 9, 116) + buf_set_byte(m + 1024, 10, 0)) +
   (buf_set_byte(m + 1040, 0, 45) + buf_set_byte(m + 1040, 1, 45) + buf_set_byte(m + 1040, 2, 111) + buf_set_byte(m + 1040, 3, 112) + buf_set_byte(m + 1040, 4, 0)) +
   (buf_set_byte(m + 1048, 0, 114) + buf_set_byte(m + 1048, 1, 117) + buf_set_byte(m + 1048, 2, 110) + buf_set_byte(m + 1048, 3, 0)) +
   (buf_set_byte(m + 1056, 0, 117) + buf_set_byte(m + 1056, 1, 115) + buf_set_byte(m + 1056, 2, 97) + buf_set_byte(m + 1056, 3, 103) + buf_set_byte(m + 1056, 4, 101) + buf_set_byte(m + 1056, 5, 58) + buf_set_byte(m + 1056, 6, 32) + buf_set_byte(m + 1056, 7, 45) + buf_set_byte(m + 1056, 8, 45) + buf_set_byte(m + 1056, 9, 115) + buf_set_byte(m + 1056, 10, 101) + buf_set_byte(m + 1056, 11, 108) + buf_set_byte(m + 1056, 12, 102) + buf_set_byte(m + 1056, 13, 116) + buf_set_byte(m + 1056, 14, 101) + buf_set_byte(m + 1056, 15, 115) + buf_set_byte(m + 1056, 16, 116) + buf_set_byte(m + 1056, 17, 32) + buf_set_byte(m + 1056, 18, 124) + buf_set_byte(m + 1056, 19, 32) + buf_set_byte(m + 1056, 20, 45) + buf_set_byte(m + 1056, 21, 45) + buf_set_byte(m + 1056, 22, 111) + buf_set_byte(m + 1056, 23, 112) + buf_set_byte(m + 1056, 24, 32) + buf_set_byte(m + 1056, 25, 114) + buf_set_byte(m + 1056, 26, 117) + buf_set_byte(m + 1056, 27, 110) + buf_set_byte(m + 1056, 28, 10) + buf_set_byte(m + 1056, 29, 0)) +
   (buf_set_byte(m + 1088, 0, 83) + buf_set_byte(m + 1088, 1, 69) + buf_set_byte(m + 1088, 2, 76) + buf_set_byte(m + 1088, 3, 70) + buf_set_byte(m + 1088, 4, 84) + buf_set_byte(m + 1088, 5, 69) + buf_set_byte(m + 1088, 6, 83) + buf_set_byte(m + 1088, 7, 84) + buf_set_byte(m + 1088, 8, 95) + buf_set_byte(m + 1088, 9, 80) + buf_set_byte(m + 1088, 10, 65) + buf_set_byte(m + 1088, 11, 83) + buf_set_byte(m + 1088, 12, 83) + buf_set_byte(m + 1088, 13, 61) + buf_set_byte(m + 1088, 14, 56) + buf_set_byte(m + 1088, 15, 47) + buf_set_byte(m + 1088, 16, 56) + buf_set_byte(m + 1088, 17, 10) + buf_set_byte(m + 1088, 18, 0)) +
   (buf_set_byte(m + 1112, 0, 83) + buf_set_byte(m + 1112, 1, 69) + buf_set_byte(m + 1112, 2, 76) + buf_set_byte(m + 1112, 3, 70) + buf_set_byte(m + 1112, 4, 84) + buf_set_byte(m + 1112, 5, 69) + buf_set_byte(m + 1112, 6, 83) + buf_set_byte(m + 1112, 7, 84) + buf_set_byte(m + 1112, 8, 95) + buf_set_byte(m + 1112, 9, 70) + buf_set_byte(m + 1112, 10, 65) + buf_set_byte(m + 1112, 11, 73) + buf_set_byte(m + 1112, 12, 76) + buf_set_byte(m + 1112, 13, 10) + buf_set_byte(m + 1112, 14, 0))) & 0;

effect(mmap)
fn reset_step(st:int, i:int) -> int =
  let base = st + 32 + i * 40 in
  let _ = wr64le(base, 0, 0) + wr64le(base, 8, 0) + wr64le(base, 16, 0) + wr64le(base, 24, 0) + wr64le(base, 32, 0) in
  st + (_ & 0);

effect(mmap)
fn state_reset(st:int) -> int =
  let _0 = wr64le(st, 0, 0) + wr64le(st, 8, 0) in
  let _1 = iterate(reset_step, 32, st + (_0 & 0)) in
  _1 & 0;

effect(mmap)
fn find_step(st:int, i:int) -> int =
  let res = rd64le(st, 24) in
  res >= 0 ? st :
  let cnt = rd64le(st, 8) in
  u_ge(i, cnt) != 0 ? st :
  let tid = rd64le(st, 16) in
  rd64le(st, 32 + i * 40) == tid ? (let _ = wr64le(st, 24, i) in st + (_ & 0)) : st;

effect(mmap)
fn find_slot(st:int, id:int) -> int =
  let _0 = wr64le(st, 16, id) + wr64le(st, 24, 0 - 1) in
  let _1 = iterate(find_step, 32, st + (_0 & 0)) in
  rd64le(_1, 24);

effect(mmap)
fn cmd_propose(st:int, id:int, tp:int) -> int =
  id == 0 ? 3 :
  let idx = find_slot(st, id) in
  idx >= 0 ?
    (let base = st + 32 + idx * 40 in
     (rd64le(base, 32) == 1 && rd64le(base, 8) == tp) ? 1 : 3) :
  let cnt = rd64le(st, 8) in
  u_ge(cnt, 32) != 0 ? 3 :
  let base = st + 32 + cnt * 40 in
  let _ = wr64le(base, 0, id) + wr64le(base, 8, tp) + wr64le(base, 16, 0) + wr64le(base, 24, 0) + wr64le(base, 32, 1) + wr64le(st, 8, cnt + 1) in
  _ & 0;

effect(mmap)
fn cmd_accept(st:int, id:int, exp_rev:int) -> int =
  exp_rev != rd64le(st, 0) ? 3 :
  let idx = find_slot(st, id) in
  idx < 0 ? 2 :
  let base = st + 32 + idx * 40 in
  rd64le(base, 32) != 1 ? 3 :
  let nr = rd64le(st, 0) + 1 in
  let _ = wr64le(st, 0, nr) + wr64le(base, 32, 2) + wr64le(base, 16, nr) + wr64le(base, 24, 1) in
  _ & 0;

effect(mmap)
fn cmd_integrate(st:int, id:int) -> int =
  let idx = find_slot(st, id) in
  idx < 0 ? 2 :
  let base = st + 32 + idx * 40 in
  let s = rd64le(base, 32) in
  s == 2 ? 1 :
  s != 1 ? 3 :
  let nr = rd64le(st, 0) + 1 in
  let _ = wr64le(st, 0, nr) + wr64le(base, 32, 2) + wr64le(base, 16, nr) + wr64le(base, 24, 1) in
  _ & 0;

effect(mmap)
fn cmd_forget(st:int, id:int) -> int =
  let idx = find_slot(st, id) in
  idx < 0 ? 2 :
  let base = st + 32 + idx * 40 in
  let s = rd64le(base, 32) in
  s == 2 ? 3 :
  s == 3 ? 1 :
  let _ = wr64le(base, 32, 3) in
  _ & 0;

effect(mmap, write)
fn run_selftest(m:int) -> int =
  let st = m + 9000 in
  let box = m + 8500 in
  let _r = state_reset(st) in
  let st0 = st + _r in
  let p1 = (cmd_propose(st0, 101, 0) == 0 && cmd_propose(st0, 101, 0) == 1) ? 1 : 0 in
  let p2 = cmd_propose(st0, 102, 1) == 0 ? 1 : 0 in
  let p3 = cmd_accept(st0, 101, 99) == 3 ? 1 : 0 in
  let p4 = (cmd_accept(st0, 101, 0) == 0 && rd64le(st0, 0) == 1) ? 1 : 0 in
  let p5 = (cmd_integrate(st0, 102) == 0 && cmd_integrate(st0, 102) == 1 && rd64le(st0, 0) == 2 && rd64le(st0, 32 + 40 + 24) == 1) ? 1 : 0 in
  let p6 = (cmd_forget(st0, 101) == 3 && rd64le(st0, 32 + 32) == 2) ? 1 : 0 in
  let p7 = (cmd_propose(st0, 103, 2) == 0 && cmd_forget(st0, 103) == 0 && cmd_integrate(st0, 103) == 3 && rd64le(st0, 0) == 2) ? 1 : 0 in
  let p8 = (cmd_propose(st0, 0, 0) == 3 && cmd_integrate(st0, 999) == 2) ? 1 : 0 in
  (p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8) == 8 ?
    (let _ = wr_cstr(1, box, s_4(m)) in _ & 0) :
    (let _ = wr_cstr(2, box, s_5(m)) in 1 + (_ & 0));

effect(mmap)
fn run_step(ctx:int, i:int) -> int =
  let err = rd64le(ctx, 24) in
  err != 0 ? ctx :
  let steps = rd64le(ctx, 8) in
  i >= steps ? ctx :
  let gin = rd64le(ctx, 0) in
  let st = rd64le(ctx, 16) in
  let p = gin + i * 32 in
  let cmd = rd64le(p, 0) in
  let id = rd64le(p, 8) in
  let a0 = rd64le(p, 16) in
  cmd == 1 ? (let rc = cmd_propose(st, id, a0) in let _ = wr64le(ctx, 32, rc) in ctx + (_ & 0)) :
  cmd == 2 ? (let rc = cmd_accept(st, id, a0) in let _ = wr64le(ctx, 32, rc) in ctx + (_ & 0)) :
  cmd == 3 ? (let rc = cmd_integrate(st, id) in let _ = wr64le(ctx, 32, rc) in ctx + (_ & 0)) :
  cmd == 4 ? (let rc = cmd_forget(st, id) in let _ = wr64le(ctx, 32, rc) in ctx + (_ & 0)) :
  (let _ = wr64le(ctx, 24, 1) in ctx + (_ & 0));

effect(mmap)
fn agg_step(ctx:int, i:int) -> int =
  let st = rd64le(ctx, 0) in
  let cnt = rd64le(st, 8) in
  u_ge(i, cnt) != 0 ? ctx :
  let base = st + 32 + i * 40 in
  let s = rd64le(base, 32) in
  let rec = rd64le(base, 24) in
  let _0 = s == 1 ? wr64le(ctx, 8, rd64le(ctx, 8) + 1) :
           s == 2 ? wr64le(ctx, 16, rd64le(ctx, 16) + 1) :
           s == 3 ? wr64le(ctx, 24, rd64le(ctx, 24) + 1) : 0 in
  let _1 = wr64le(ctx, 32, rd64le(ctx, 32) + rec) in
  ctx + ((_0 + _1) & 0);

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 8500 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(box, 1), s_0(m)) != 0) ? run_selftest(m) :
  (ac < 3 || c_streq(box, argv_ptr(box, 1), s_1(m)) == 0 || c_streq(box, argv_ptr(box, 2), s_2(m)) == 0) ?
    (let _ = wr_cstr(2, box, s_3(m)) in 2 + (_ & 0)) :
  let gin = m + 16384 in
  let rctx = m + 8600 in
  let n = read_all_stdin(rctx, gin, 256) in
  n >= 256 ? 3 :
  (n % 32) != 0 ? 2 :
  let steps = n / 32 in
  (steps == 0 || steps > 8) ? 3 :
  let st = m + 9000 in
  let _r = state_reset(st) in
  let ctx = m + 8700 in
  let _0 = wr64le(ctx, 0, gin) + wr64le(ctx, 8, steps) + wr64le(ctx, 16, st + _r) + wr64le(ctx, 24, 0) + wr64le(ctx, 32, 0) in
  let _1 = iterate(run_step, 8, ctx + (_0 & 0)) in
  rd64le(_1, 24) != 0 ? 2 :
  let last_rc = rd64le(_1, 32) in
  let actx = m + 8800 in
  let _2 = wr64le(actx, 0, st) + wr64le(actx, 8, 0) + wr64le(actx, 16, 0) + wr64le(actx, 24, 0) + wr64le(actx, 32, 0) in
  let _3 = iterate(agg_step, 32, actx + (_2 & 0)) in
  let out = m + 8192 in
  let _4 = wr64le(out, 0, last_rc) + wr64le(out, 8, rd64le(st, 0)) + wr64le(out, 16, rd64le(_3, 8)) + wr64le(out, 24, rd64le(_3, 16)) + wr64le(out, 32, rd64le(_3, 24)) + wr64le(out, 40, rd64le(_3, 32)) in
  let _w = fx_write(1, out + (_4 & 0), 48) in
  _w < 0 ? 2 : 0;

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  let _s = init_strs(m + (x & 0)) in
  sys_exit(main_impl(m + (_s & 0)));
