// Pure-GS zero-libc port for 01_phase33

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
fn s_2(m:int) -> int = m + 1088;
fn s_3(m:int) -> int = m + 1104;
effect(mmap)
fn init_strs(m:int) -> int =
  ((buf_set_byte(m + 1024, 0, 45) + buf_set_byte(m + 1024, 1, 45) + buf_set_byte(m + 1024, 2, 115) + buf_set_byte(m + 1024, 3, 101) + buf_set_byte(m + 1024, 4, 108) + buf_set_byte(m + 1024, 5, 102) + buf_set_byte(m + 1024, 6, 116) + buf_set_byte(m + 1024, 7, 101) + buf_set_byte(m + 1024, 8, 115) + buf_set_byte(m + 1024, 9, 116) + buf_set_byte(m + 1024, 10, 0)) +
   (buf_set_byte(m + 1040, 0, 83) + buf_set_byte(m + 1040, 1, 69) + buf_set_byte(m + 1040, 2, 76) + buf_set_byte(m + 1040, 3, 70) + buf_set_byte(m + 1040, 4, 84) + buf_set_byte(m + 1040, 5, 69) + buf_set_byte(m + 1040, 6, 83) + buf_set_byte(m + 1040, 7, 84) + buf_set_byte(m + 1040, 8, 95) + buf_set_byte(m + 1040, 9, 80) + buf_set_byte(m + 1040, 10, 65) + buf_set_byte(m + 1040, 11, 83) + buf_set_byte(m + 1040, 12, 83) + buf_set_byte(m + 1040, 13, 32) + buf_set_byte(m + 1040, 14, 112) + buf_set_byte(m + 1040, 15, 97) + buf_set_byte(m + 1040, 16, 114) + buf_set_byte(m + 1040, 17, 115) + buf_set_byte(m + 1040, 18, 101) + buf_set_byte(m + 1040, 19, 114) + buf_set_byte(m + 1040, 20, 95) + buf_set_byte(m + 1040, 21, 115) + buf_set_byte(m + 1040, 22, 116) + buf_set_byte(m + 1040, 23, 97) + buf_set_byte(m + 1040, 24, 116) + buf_set_byte(m + 1040, 25, 101) + buf_set_byte(m + 1040, 26, 115) + buf_set_byte(m + 1040, 27, 61) + buf_set_byte(m + 1040, 28, 49) + buf_set_byte(m + 1040, 29, 51) + buf_set_byte(m + 1040, 30, 56) + buf_set_byte(m + 1040, 31, 32) + buf_set_byte(m + 1040, 32, 110) + buf_set_byte(m + 1040, 33, 101) + buf_set_byte(m + 1040, 34, 115) + buf_set_byte(m + 1040, 35, 116) + buf_set_byte(m + 1040, 36, 61) + buf_set_byte(m + 1040, 37, 51) + buf_set_byte(m + 1040, 38, 56) + buf_set_byte(m + 1040, 39, 52) + buf_set_byte(m + 1040, 40, 10) + buf_set_byte(m + 1040, 41, 0)) +
   (buf_set_byte(m + 1088, 0, 83) + buf_set_byte(m + 1088, 1, 69) + buf_set_byte(m + 1088, 2, 76) + buf_set_byte(m + 1088, 3, 70) + buf_set_byte(m + 1088, 4, 84) + buf_set_byte(m + 1088, 5, 69) + buf_set_byte(m + 1088, 6, 83) + buf_set_byte(m + 1088, 7, 84) + buf_set_byte(m + 1088, 8, 95) + buf_set_byte(m + 1088, 9, 70) + buf_set_byte(m + 1088, 10, 65) + buf_set_byte(m + 1088, 11, 73) + buf_set_byte(m + 1088, 12, 76) + buf_set_byte(m + 1088, 13, 10) + buf_set_byte(m + 1088, 14, 0)) +
   (buf_set_byte(m + 1104, 0, 66) + buf_set_byte(m + 1104, 1, 65) + buf_set_byte(m + 1104, 2, 68) + buf_set_byte(m + 1104, 3, 95) + buf_set_byte(m + 1104, 4, 73) + buf_set_byte(m + 1104, 5, 78) + buf_set_byte(m + 1104, 6, 80) + buf_set_byte(m + 1104, 7, 85) + buf_set_byte(m + 1104, 8, 84) + buf_set_byte(m + 1104, 9, 95) + buf_set_byte(m + 1104, 10, 76) + buf_set_byte(m + 1104, 11, 69) + buf_set_byte(m + 1104, 12, 78) + buf_set_byte(m + 1104, 13, 10) + buf_set_byte(m + 1104, 14, 0))) & 0;

fn parser_atom(head:int, paren:int, call:int) -> int =
  head == 7 ? 10 :
  (u_ge(head, 1) != 0 && u_le(head, 4) != 0) ? head :
  (head == 5 && paren != 0) ? 5 :
  head == 6 ? 6 :
  (paren != 0 && call != 0) ? (call + 6) : 0;

fn parser_argument(state:int, next:int) -> int =
  state == 0 ? (next == 1 ? 0 : 1) : (next == 2 ? 2 : 0);

fn parser_follow(a:int, b:int) -> int = u_ge(b, a) != 0 ? 1 : 0;
fn parser_continue(finished:int, next:int) -> int = (finished == 0 && next != 0) ? 1 : 0;

effect(mmap)
fn sw_atom(st:int, i:int) -> int =
  let head = (i >> 3) & 7 in
  let paren = (i >> 2) & 1 in
  let call = i & 3 in
  let h = rd64le(st, 8) in
  let c = rd64le(st, 0) in
  let _ = wr64le(st, 8, fnv64_u64_single(h, parser_atom(head, paren, call))) + wr64le(st, 0, c + 1) in
  st + (_ & 0);

fn fnv64_u64_single(h:int, v:int) -> int =
  (h ^ v) * 1099511628211;

effect(mmap)
fn sw_arg(st:int, i:int) -> int =
  let s = i / 3 in
  let nxt = i % 3 in
  let h = rd64le(st, 8) in
  let c = rd64le(st, 0) in
  let _ = wr64le(st, 8, fnv64_u64_single(h, parser_argument(s, nxt))) + wr64le(st, 0, c + 1) in
  st + (_ & 0);

effect(mmap)
fn sw_follow(st:int, i:int) -> int =
  let a = (i >> 3) & 7 in
  let b = i & 7 in
  let h = rd64le(st, 8) in
  let c = rd64le(st, 0) in
  let _ = wr64le(st, 8, fnv64_u64_single(h, parser_follow(a, b))) + wr64le(st, 0, c + 1) in
  st + (_ & 0);

effect(mmap)
fn sw_cont(st:int, i:int) -> int =
  let fin = (i >> 1) & 1 in
  let nxt = i & 1 in
  let h = rd64le(st, 8) in
  let c = rd64le(st, 0) in
  let _ = wr64le(st, 8, fnv64_u64_single(h, parser_continue(fin, nxt))) + wr64le(st, 0, c + 1) in
  st + (_ & 0);

effect(mmap)
fn sweep_all(st:int) -> int =
  let _0 = wr64le(st, 0, 0) + wr64le(st, 8, 0 - 3750763034362895579) in
  let _1 = iterate(sw_atom, 64, st + (_0 & 0)) in
  let _2 = iterate(sw_arg, 6, _1) in
  let _3 = iterate(sw_follow, 64, _2) in
  let _4 = iterate(sw_cont, 4, _3) in
  _4 & 0;

effect(mmap)
fn exec_cmd(out:int, sw:int, cmd:int, a0:int, a1:int, a2:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) + wr64le(out, 24, 0) in
  let base = out + (_z & 0) in
  cmd == 1 ?
    ((u_ge(a0, 8) != 0 || u_ge(a1, 2) != 0 || u_ge(a2, 4) != 0) ? wr64le(base, 0, 2) :
     wr64le(base, 8, parser_atom(a0, a1, a2))) :
  cmd == 2 ?
    ((u_ge(a0, 2) != 0 || u_ge(a1, 3) != 0) ? wr64le(base, 0, 2) :
     wr64le(base, 8, parser_argument(a0, a1))) :
  cmd == 3 ?
    ((u_ge(a0, 8) != 0 || u_ge(a1, 8) != 0) ? wr64le(base, 0, 2) :
     wr64le(base, 8, parser_follow(a0, a1))) :
  cmd == 4 ?
    ((u_ge(a0, 2) != 0 || u_ge(a1, 2) != 0) ? wr64le(base, 0, 2) :
     wr64le(base, 8, parser_continue(a0, a1))) :
  cmd == 5 ?
    (u_gt(a0, 384) != 0 ? (wr64le(base, 0, 1) + wr64le(base, 8, a0)) : wr64le(base, 8, a0)) :
  cmd == 6 ?
    (let _s = sweep_all(sw) in
     wr64le(base, 8, rd64le(sw + _s, 0)) + wr64le(base, 16, rd64le(sw + _s, 8))) :
  wr64le(base, 0, 3);

effect(mmap, write)
fn run_selftest(m:int) -> int =
  let sw = m + 8192 in
  let out = m + 8256 in
  let box = m + 8500 in
  let _s = sweep_all(sw) in
  rd64le(sw + _s, 0) != 138 ? (let _ = wr_cstr(2, box, s_2(m)) in 1 + (_ & 0)) :
  let _1 = exec_cmd(out, sw, 5, 384, 0, 0) in
  (rd64le(out + (_1 & 0), 0) != 0 || rd64le(out + (_1 & 0), 8) != 384) ? (let _ = wr_cstr(2, box, s_2(m)) in 2 + (_ & 0)) :
  let _2 = exec_cmd(out, sw, 5, 385, 0, 0) in
  rd64le(out + (_2 & 0), 0) != 1 ? (let _ = wr_cstr(2, box, s_2(m)) in 3 + (_ & 0)) :
  let _3 = exec_cmd(out, sw, 1, 7, 0, 0) in
  (rd64le(out + (_3 & 0), 0) != 0 || rd64le(out + (_3 & 0), 8) != 10) ? (let _ = wr_cstr(2, box, s_2(m)) in 4 + (_ & 0)) :
  let _4 = exec_cmd(out, sw, 1, 0, 1, 3) in
  (rd64le(out + (_4 & 0), 0) != 0 || rd64le(out + (_4 & 0), 8) != 9) ? (let _ = wr_cstr(2, box, s_2(m)) in 5 + (_ & 0)) :
  (let _ = wr_cstr(1, box, s_1(m)) in _ & 0);

effect(mmap, write)
fn loop_step(ctx:int, i:int) -> int =
  let n = rd64le(ctx, 8) in
  let off = i * 32 in
  off >= n ? ctx :
  let gin = rd64le(ctx, 0) in
  let out = rd64le(ctx, 16) in
  let sw = rd64le(ctx, 24) in
  let cmd = rd64le(gin + off, 0) in
  let a0 = rd64le(gin + off, 8) in
  let a1 = rd64le(gin + off, 16) in
  let a2 = rd64le(gin + off, 24) in
  let _e = exec_cmd(out, sw, cmd, a0, a1, a2) in
  let _w = fx_write(1, out + (_e & 0), 32) in
  ctx + (_w & 0);

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 8500 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(box, 1), s_0(m)) != 0) ? run_selftest(m) :
  let gin = m + 16384 in
  let rctx = m + 8600 in
  let n = read_all_stdin(rctx, gin, 4096) in
  (n % 32) != 0 ? (let _ = wr_cstr(2, box, s_3(m)) in 4 + (_ & 0)) :
  let ctx = m + 8700 in
  let _0 = wr64le(ctx, 0, gin) + wr64le(ctx, 8, n) + wr64le(ctx, 16, m + 8256) + wr64le(ctx, 24, m + 8192) in
  let _1 = iterate(loop_step, 128, ctx + (_0 & 0)) in
  _1 & 0;

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  let _s = init_strs(m + (x & 0)) in
  sys_exit(main_impl(m + (_s & 0)));
