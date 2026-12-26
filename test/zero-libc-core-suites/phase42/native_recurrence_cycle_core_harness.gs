// Pure-GS zero-libc port for 02_phase42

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
fn s_2(m:int) -> int = m + 1080;
fn s_3(m:int) -> int = m + 1096;
effect(mmap)
fn init_strs(m:int) -> int =
  ((buf_set_byte(m + 1024, 0, 45) + buf_set_byte(m + 1024, 1, 45) + buf_set_byte(m + 1024, 2, 115) + buf_set_byte(m + 1024, 3, 101) + buf_set_byte(m + 1024, 4, 108) + buf_set_byte(m + 1024, 5, 102) + buf_set_byte(m + 1024, 6, 116) + buf_set_byte(m + 1024, 7, 101) + buf_set_byte(m + 1024, 8, 115) + buf_set_byte(m + 1024, 9, 116) + buf_set_byte(m + 1024, 10, 0)) +
   (buf_set_byte(m + 1040, 0, 83) + buf_set_byte(m + 1040, 1, 69) + buf_set_byte(m + 1040, 2, 76) + buf_set_byte(m + 1040, 3, 70) + buf_set_byte(m + 1040, 4, 84) + buf_set_byte(m + 1040, 5, 69) + buf_set_byte(m + 1040, 6, 83) + buf_set_byte(m + 1040, 7, 84) + buf_set_byte(m + 1040, 8, 95) + buf_set_byte(m + 1040, 9, 80) + buf_set_byte(m + 1040, 10, 65) + buf_set_byte(m + 1040, 11, 83) + buf_set_byte(m + 1040, 12, 83) + buf_set_byte(m + 1040, 13, 32) + buf_set_byte(m + 1040, 14, 114) + buf_set_byte(m + 1040, 15, 101) + buf_set_byte(m + 1040, 16, 99) + buf_set_byte(m + 1040, 17, 117) + buf_set_byte(m + 1040, 18, 114) + buf_set_byte(m + 1040, 19, 114) + buf_set_byte(m + 1040, 20, 101) + buf_set_byte(m + 1040, 21, 110) + buf_set_byte(m + 1040, 22, 99) + buf_set_byte(m + 1040, 23, 101) + buf_set_byte(m + 1040, 24, 95) + buf_set_byte(m + 1040, 25, 99) + buf_set_byte(m + 1040, 26, 121) + buf_set_byte(m + 1040, 27, 99) + buf_set_byte(m + 1040, 28, 108) + buf_set_byte(m + 1040, 29, 101) + buf_set_byte(m + 1040, 30, 61) + buf_set_byte(m + 1040, 31, 56) + buf_set_byte(m + 1040, 32, 47) + buf_set_byte(m + 1040, 33, 56) + buf_set_byte(m + 1040, 34, 10) + buf_set_byte(m + 1040, 35, 0)) +
   (buf_set_byte(m + 1080, 0, 83) + buf_set_byte(m + 1080, 1, 69) + buf_set_byte(m + 1080, 2, 76) + buf_set_byte(m + 1080, 3, 70) + buf_set_byte(m + 1080, 4, 84) + buf_set_byte(m + 1080, 5, 69) + buf_set_byte(m + 1080, 6, 83) + buf_set_byte(m + 1080, 7, 84) + buf_set_byte(m + 1080, 8, 95) + buf_set_byte(m + 1080, 9, 70) + buf_set_byte(m + 1080, 10, 65) + buf_set_byte(m + 1080, 11, 73) + buf_set_byte(m + 1080, 12, 76) + buf_set_byte(m + 1080, 13, 10) + buf_set_byte(m + 1080, 14, 0)) +
   (buf_set_byte(m + 1096, 0, 66) + buf_set_byte(m + 1096, 1, 65) + buf_set_byte(m + 1096, 2, 68) + buf_set_byte(m + 1096, 3, 95) + buf_set_byte(m + 1096, 4, 73) + buf_set_byte(m + 1096, 5, 78) + buf_set_byte(m + 1096, 6, 80) + buf_set_byte(m + 1096, 7, 85) + buf_set_byte(m + 1096, 8, 84) + buf_set_byte(m + 1096, 9, 95) + buf_set_byte(m + 1096, 10, 76) + buf_set_byte(m + 1096, 11, 69) + buf_set_byte(m + 1096, 12, 78) + buf_set_byte(m + 1096, 13, 10) + buf_set_byte(m + 1096, 14, 0))) & 0;

fn max0(n:int) -> int = n > 0 ? n : 0;
fn alt_sum(n:int) -> int = let k = max0(n) in 3 * (k / 2) + 2 * (k % 2);
fn rot_sum(n:int) -> int =
  let k = max0(n) in
  let r = k % 3 in
  let tail = r == 0 ? 0 : (r == 1 ? 1 : 5) in
  9 * (k / 3) + tail;

effect(mmap)
fn c4_step(st:int, i:int) -> int =
  let k = rd64le(st, 24) in
  i >= k ? st :
  let x = rd64le(st, 0) in
  let py = rd64le(st, 8) in
  let a = rd64le(st, 16) in
  let na = a + (x < 0 ? 1 : 4) in
  let nx = 0 - py in
  let ny = x in
  let _ = wr64le(st, 0, nx) + wr64le(st, 8, ny) + wr64le(st, 16, na) in
  st + (_ & 0);

effect(mmap)
fn run_c4(st:int, n:int) -> int =
  let k = max0(n) in
  let _0 = wr64le(st, 0, 1) + wr64le(st, 8, 0) + wr64le(st, 16, 0) + wr64le(st, 24, k) in
  let _1 = iterate(c4_step, 10000, st + (_0 & 0)) in
  rd64le(_1, 16);

effect(mmap)
fn c6_step(st:int, i:int) -> int =
  let k = rd64le(st, 24) in
  i >= k ? st :
  let x = rd64le(st, 0) in
  let py = rd64le(st, 8) in
  let a = rd64le(st, 16) in
  let na = a + (x < 0 ? 1 : 4) in
  let nx = 0 - py in
  let ny = x + py in
  let _ = wr64le(st, 0, nx) + wr64le(st, 8, ny) + wr64le(st, 16, na) in
  st + (_ & 0);

effect(mmap)
fn run_c6(st:int, n:int) -> int =
  let k = max0(n) in
  let _0 = wr64le(st, 0, 0 - 1) + wr64le(st, 8, 0) + wr64le(st, 16, 0) + wr64le(st, 24, k) in
  let _1 = iterate(c6_step, 10000, st + (_0 & 0)) in
  rd64le(_1, 16);

effect(mmap)
fn exec_cmd(out:int, st:int, cmd:int, a0:int, a1:int, a2:int, a3:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) + wr64le(out, 24, 0) + wr64le(out, 32, 0) in
  let b = out + (_z & 0) in
  let n = a0 in
  let c = a1 in
  let y = a2 in
  let z = a3 in
  cmd == 1 ? wr64le(b, 8, alt_sum(n)) :
  cmd == 2 ? wr64le(b, 8, rot_sum(n)) :
  cmd == 3 ? wr64le(b, 8, 3 * max0(n) * c) :
  cmd == 4 ? wr64le(b, 8, n < 0 ? 0 : (3 * n + 2) * c) :
  cmd == 5 ? wr64le(b, 8, n < 0 ? 0 : 9 * n + 5) :
  cmd == 6 ? wr64le(b, 8, (n * n) % 3) :
  cmd == 7 ? wr64le(b, 8, rot_sum(n) + c + y + z) :
  cmd == 8 ?
    (let k = max0(n) in
     c == 0 ? wr64le(b, 8, 2 * k * y) :
     let step = c < 0 ? 1 : 2 in
     wr64le(b, 8, (3 * (k / 2) + (k % 2) * step) * y)) :
  cmd == 9 ?
    (n > 10000 ? wr64le(b, 0, 2) : wr64le(b, 8, run_c4(st, n))) :
  cmd == 10 ?
    (n > 10000 ? wr64le(b, 0, 2) : wr64le(b, 8, run_c6(st, n))) :
  cmd == 11 ?
    (let p = a1 in
     let r = a2 in
     (p < 2 || r < 0 || r >= p) ? wr64le(b, 0, 1) :
     let mm = ((n % p) + p) % p in
     wr64le(b, 8, mm == r ? 1 : 0) + wr64le(b, 16, mm)) :
  wr64le(b, 0, 3);

effect(mmap, write)
fn run_selftest(m:int) -> int =
  let out = m + 8192 in
  let st = m + 8256 in
  let box = m + 8500 in
  let _1 = exec_cmd(out, st, 1, 5, 0, 0, 0) in
  (rd64le(out + (_1 & 0), 0) != 0 || rd64le(out + (_1 & 0), 8) != 8) ? (let _ = wr_cstr(2, box, s_2(m)) in 1 + (_ & 0)) :
  let _2 = exec_cmd(out, st, 2, 5, 0, 0, 0) in
  (rd64le(out + (_2 & 0), 0) != 0 || rd64le(out + (_2 & 0), 8) != 14) ? (let _ = wr_cstr(2, box, s_2(m)) in 2 + (_ & 0)) :
  let _3 = exec_cmd(out, st, 3, 4, 3, 0, 0) in
  (rd64le(out + (_3 & 0), 0) != 0 || rd64le(out + (_3 & 0), 8) != 36) ? (let _ = wr_cstr(2, box, s_2(m)) in 3 + (_ & 0)) :
  let _4 = exec_cmd(out, st, 4, 0 - 1, 7, 0, 0) in
  (rd64le(out + (_4 & 0), 0) != 0 || rd64le(out + (_4 & 0), 8) != 0) ? (let _ = wr_cstr(2, box, s_2(m)) in 4 + (_ & 0)) :
  let _5 = exec_cmd(out, st, 6, 0 - 5, 0, 0, 0) in
  (rd64le(out + (_5 & 0), 0) != 0 || rd64le(out + (_5 & 0), 8) != 1) ? (let _ = wr_cstr(2, box, s_2(m)) in 5 + (_ & 0)) :
  let _6 = exec_cmd(out, st, 9, 6, 0, 0, 0) in
  (rd64le(out + (_6 & 0), 0) != 0 || rd64le(out + (_6 & 0), 8) != 21) ? (let _ = wr_cstr(2, box, s_2(m)) in 6 + (_ & 0)) :
  let _7 = exec_cmd(out, st, 11, 0 - 1, 5, 4, 0) in
  (rd64le(out + (_7 & 0), 0) != 0 || rd64le(out + (_7 & 0), 8) != 1 || rd64le(out + (_7 & 0), 16) != 4) ? (let _ = wr_cstr(2, box, s_2(m)) in 7 + (_ & 0)) :
  let _8 = exec_cmd(out, st, 11, 10, 1, 0, 0) in
  rd64le(out + (_8 & 0), 0) != 1 ? (let _ = wr_cstr(2, box, s_2(m)) in 8 + (_ & 0)) :
  (let _ = wr_cstr(1, box, s_1(m)) in _ & 0);

effect(mmap, write)
fn loop_step(ctx:int, i:int) -> int =
  let n = rd64le(ctx, 8) in
  let off = i * 40 in
  off >= n ? ctx :
  let gin = rd64le(ctx, 0) in
  let out = rd64le(ctx, 16) in
  let st = rd64le(ctx, 24) in
  let _e = exec_cmd(out, st, rd64le(gin + off, 0), rd64le(gin + off, 8), rd64le(gin + off, 16), rd64le(gin + off, 24), rd64le(gin + off, 32)) in
  let _w = fx_write(1, out + (_e & 0), 40) in
  ctx + (_w & 0);

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 8500 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(box, 1), s_0(m)) != 0) ? run_selftest(m) :
  let gin = m + 16384 in
  let rctx = m + 8600 in
  let n = read_all_stdin(rctx, gin, 4096) in
  (n % 40) != 0 ? (let _ = wr_cstr(2, box, s_3(m)) in 4 + (_ & 0)) :
  let ctx = m + 8700 in
  let _0 = wr64le(ctx, 0, gin) + wr64le(ctx, 8, n) + wr64le(ctx, 16, m + 8192) + wr64le(ctx, 24, m + 8256) in
  let _1 = iterate(loop_step, 103, ctx + (_0 & 0)) in
  _1 & 0;

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  let _s = init_strs(m + (x & 0)) in
  sys_exit(main_impl(m + (_s & 0)));
