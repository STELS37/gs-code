// Pure-GS zero-libc port for 13_phase34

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
fn s_2(m:int) -> int = m + 1072;
fn s_3(m:int) -> int = m + 1088;
effect(mmap)
fn init_strs(m:int) -> int =
  ((buf_set_byte(m + 1024, 0, 45) + buf_set_byte(m + 1024, 1, 45) + buf_set_byte(m + 1024, 2, 115) + buf_set_byte(m + 1024, 3, 101) + buf_set_byte(m + 1024, 4, 108) + buf_set_byte(m + 1024, 5, 102) + buf_set_byte(m + 1024, 6, 116) + buf_set_byte(m + 1024, 7, 101) + buf_set_byte(m + 1024, 8, 115) + buf_set_byte(m + 1024, 9, 116) + buf_set_byte(m + 1024, 10, 0)) +
   (buf_set_byte(m + 1040, 0, 83) + buf_set_byte(m + 1040, 1, 69) + buf_set_byte(m + 1040, 2, 76) + buf_set_byte(m + 1040, 3, 70) + buf_set_byte(m + 1040, 4, 84) + buf_set_byte(m + 1040, 5, 69) + buf_set_byte(m + 1040, 6, 83) + buf_set_byte(m + 1040, 7, 84) + buf_set_byte(m + 1040, 8, 95) + buf_set_byte(m + 1040, 9, 80) + buf_set_byte(m + 1040, 10, 65) + buf_set_byte(m + 1040, 11, 83) + buf_set_byte(m + 1040, 12, 83) + buf_set_byte(m + 1040, 13, 32) + buf_set_byte(m + 1040, 14, 112) + buf_set_byte(m + 1040, 15, 110) + buf_set_byte(m + 1040, 16, 103) + buf_set_byte(m + 1040, 17, 95) + buf_set_byte(m + 1040, 18, 100) + buf_set_byte(m + 1040, 19, 101) + buf_set_byte(m + 1040, 20, 99) + buf_set_byte(m + 1040, 21, 111) + buf_set_byte(m + 1040, 22, 100) + buf_set_byte(m + 1040, 23, 101) + buf_set_byte(m + 1040, 24, 61) + buf_set_byte(m + 1040, 25, 55) + buf_set_byte(m + 1040, 26, 47) + buf_set_byte(m + 1040, 27, 55) + buf_set_byte(m + 1040, 28, 10) + buf_set_byte(m + 1040, 29, 0)) +
   (buf_set_byte(m + 1072, 0, 83) + buf_set_byte(m + 1072, 1, 69) + buf_set_byte(m + 1072, 2, 76) + buf_set_byte(m + 1072, 3, 70) + buf_set_byte(m + 1072, 4, 84) + buf_set_byte(m + 1072, 5, 69) + buf_set_byte(m + 1072, 6, 83) + buf_set_byte(m + 1072, 7, 84) + buf_set_byte(m + 1072, 8, 95) + buf_set_byte(m + 1072, 9, 70) + buf_set_byte(m + 1072, 10, 65) + buf_set_byte(m + 1072, 11, 73) + buf_set_byte(m + 1072, 12, 76) + buf_set_byte(m + 1072, 13, 10) + buf_set_byte(m + 1072, 14, 0)) +
   (buf_set_byte(m + 1088, 0, 66) + buf_set_byte(m + 1088, 1, 65) + buf_set_byte(m + 1088, 2, 68) + buf_set_byte(m + 1088, 3, 95) + buf_set_byte(m + 1088, 4, 73) + buf_set_byte(m + 1088, 5, 78) + buf_set_byte(m + 1088, 6, 80) + buf_set_byte(m + 1088, 7, 85) + buf_set_byte(m + 1088, 8, 84) + buf_set_byte(m + 1088, 9, 95) + buf_set_byte(m + 1088, 10, 76) + buf_set_byte(m + 1088, 11, 69) + buf_set_byte(m + 1088, 12, 78) + buf_set_byte(m + 1088, 13, 10) + buf_set_byte(m + 1088, 14, 0))) & 0;

fn iabs64(x:int) -> int = x < 0 ? (0 - x) : x;

fn paeth_pred(a:int, b:int, c:int) -> int =
  let p = a + b - c in
  let da = iabs64(p - a) in
  let db = iabs64(p - b) in
  let dc = iabs64(p - c) in
  (da <= db && da <= dc) ? a : (db <= dc ? b : c);

fn png_pred(flt:int, a:int, b:int, c:int) -> int =
  flt == 0 ? 0 :
  flt == 1 ? a :
  flt == 2 ? b :
  flt == 3 ? ((a + b) >> 1) :
  flt == 4 ? paeth_pred(a, b, c) : 0;

fn crc_bit(c:int) -> int =
  let c1 = (c >> 1) & 2147483647 in
  (c & 1) != 0 ? (c1 ^ 3988292384) : c1;

fn crc_byte(c0:int, b:int) -> int =
  let c = (c0 ^ (b & 255)) & 4294967295 in
  crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(c))))))));

effect(mmap)
fn crc_step(ctx:int, i:int) -> int =
  let b = rd64le(ctx, 0) in
  let c = rd64le(ctx, 8) in
  let nc = crc_byte(c, buf_byte(b, i)) in
  let _ = wr64le(ctx, 8, nc) in
  ctx + (_ & 0);

effect(mmap)
fn crc32_ihdr(buf:int, w:int, h:int, depth:int, a3:int) -> int =
  let _0 = buf_set_byte(buf, 0, 73) + buf_set_byte(buf, 1, 72) + buf_set_byte(buf, 2, 68) + buf_set_byte(buf, 3, 82) +
           buf_set_byte(buf, 4, (w >> 24) & 255) + buf_set_byte(buf, 5, (w >> 16) & 255) + buf_set_byte(buf, 6, (w >> 8) & 255) + buf_set_byte(buf, 7, w & 255) +
           buf_set_byte(buf, 8, (h >> 24) & 255) + buf_set_byte(buf, 9, (h >> 16) & 255) + buf_set_byte(buf, 10, (h >> 8) & 255) + buf_set_byte(buf, 11, h & 255) +
           buf_set_byte(buf, 12, depth & 255) + buf_set_byte(buf, 13, a3 & 255) +
           buf_set_byte(buf, 14, 0) + buf_set_byte(buf, 15, 0) + buf_set_byte(buf, 16, (a3 >> 8) & 255) in
  let ctx = buf + 32 in
  let _1 = wr64le(ctx, 0, buf + (_0 & 0)) + wr64le(ctx, 8, 4294967295) in
  let _2 = iterate(crc_step, 17, ctx + (_1 & 0)) in
  rd64le(_2, 8) ^ 4294967295;

fn adam7_x0(p:int) -> int = p == 1 ? 4 : (p == 3 ? 2 : (p == 5 ? 1 : 0));
fn adam7_y0(p:int) -> int = p == 2 ? 4 : (p == 4 ? 2 : (p == 6 ? 1 : 0));
fn adam7_dx(p:int) -> int = (p <= 1) ? 8 : ((p <= 3) ? 4 : ((p <= 5) ? 2 : 1));
fn adam7_dy(p:int) -> int = (p <= 2) ? 8 : ((p <= 4) ? 4 : 2);

fn valid_fmt_ch(color:int) -> int =
  color == 0 ? 1 : (color == 2 ? 3 : (color == 3 ? 1 : (color == 4 ? 2 : (color == 6 ? 4 : 0))));

fn valid_fmt_ok(color:int, depth:int) -> int =
  color == 0 ? ((depth == 1 || depth == 2 || depth == 4 || depth == 8 || depth == 16) ? 1 : 0) :
  color == 3 ? ((depth == 1 || depth == 2 || depth == 4 || depth == 8) ? 1 : 0) :
  (color == 2 || color == 4 || color == 6) ? ((depth == 8 || depth == 16) ? 1 : 0) : 0;

effect(mmap)
fn exec_cmd(out:int, st:int, cmd:int, a0:int, a1:int, a2:int, a3:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) + wr64le(out, 24, 0) + wr64le(out, 32, 0) in
  let ob = out + (_z & 0) in
  cmd == 1 ?
    (let ch = valid_fmt_ch(a0) in
     valid_fmt_ok(a0, a1) == 0 ? wr64le(ob, 0, 1) + wr64le(ob, 16, ch) :
     wr64le(ob, 8, 1) + wr64le(ob, 16, ch)) :
  cmd == 2 ?
    (u_gt(a0, 4) != 0 ? wr64le(ob, 0, 2) :
     wr64le(ob, 8, ((a1 & 255) + png_pred(a0, a2 & 255, (a3 >> 8) & 255, a3 & 255)) & 255)) :
  cmd == 3 ?
    (u_gt(a0, 4) != 0 ? wr64le(ob, 0, 2) :
     wr64le(ob, 8, ((a1 & 255) - png_pred(a0, a2 & 255, (a3 >> 8) & 255, a3 & 255)) & 255)) :
  cmd == 4 ?
    wr64le(ob, 8, paeth_pred(a0 & 255, a1 & 255, a2 & 255)) :
  cmd == 5 ?
    wr64le(ob, 8, crc32_ihdr(st, a0, a1, a2, a3)) :
  cmd == 6 ?
    (u_ge(a0, 7) != 0 ? wr64le(ob, 0, 3) :
     let x0 = adam7_x0(a0) in let y0 = adam7_y0(a0) in
     let dx = adam7_dx(a0) in let dy = adam7_dy(a0) in
     let pw = u_gt(a1, x0) != 0 ? ((a1 - x0 + dx - 1) / dx) : 0 in
     let ph = u_gt(a2, y0) != 0 ? ((a2 - y0 + dy - 1) / dy) : 0 in
     wr64le(ob, 8, pw) + wr64le(ob, 16, ph)) :
  cmd == 7 ?
    (let sd = a1 in let od = a2 in
     let sd_ok = (sd == 1 || sd == 2 || sd == 4 || sd == 8 || sd == 16) ? 1 : 0 in
     let od_ok = (od == 8 || od == 16) ? 1 : 0 in
     (sd_ok == 0 || od_ok == 0) ? wr64le(ob, 0, 3) :
     let smax = (1 << sd) - 1 in
     let omax = (1 << od) - 1 in
     let val = a0 & smax in
     let scaled = (val * omax + (smax / 2)) / smax in
     let trns = (a3 != 4294967295 && val == (a3 & smax)) ? 1 : 0 in
     wr64le(ob, 8, scaled) + wr64le(ob, 16, trns)) :
  wr64le(ob, 0, 4);

effect(mmap, write)
fn run_selftest(m:int) -> int =
  let out = m + 8192 in
  let st = m + 9000 in
  let box = m + 8500 in
  let _1 = exec_cmd(out, st, 1, 6, 8, 0, 0) in
  (rd64le(out + (_1 & 0), 0) != 0 || rd64le(out + (_1 & 0), 8) != 1 || rd64le(out + (_1 & 0), 16) != 4) ? (let _ = wr_cstr(2, box, s_2(m)) in 1 + (_ & 0)) :
  let _2 = exec_cmd(out, st, 1, 3, 16, 0, 0) in
  rd64le(out + (_2 & 0), 0) != 1 ? (let _ = wr_cstr(2, box, s_2(m)) in 2 + (_ & 0)) :
  let _3 = exec_cmd(out, st, 4, 10, 20, 15, 0) in
  (rd64le(out + (_3 & 0), 0) != 0 || rd64le(out + (_3 & 0), 8) != 15) ? (let _ = wr_cstr(2, box, s_2(m)) in 3 + (_ & 0)) :
  let _4 = exec_cmd(out, st, 3, 4, 100, 10, (20 << 8) | 15) in
  (rd64le(out + (_4 & 0), 0) != 0 || rd64le(out + (_4 & 0), 8) != 85) ? (let _ = wr_cstr(2, box, s_2(m)) in 4 + (_ & 0)) :
  let _5 = exec_cmd(out, st, 2, 4, 85, 10, (20 << 8) | 15) in
  (rd64le(out + (_5 & 0), 0) != 0 || rd64le(out + (_5 & 0), 8) != 100) ? (let _ = wr_cstr(2, box, s_2(m)) in 5 + (_ & 0)) :
  let _6 = exec_cmd(out, st, 6, 0, 5, 6, 0) in
  (rd64le(out + (_6 & 0), 0) != 0 || rd64le(out + (_6 & 0), 8) != 1 || rd64le(out + (_6 & 0), 16) != 1) ? (let _ = wr_cstr(2, box, s_2(m)) in 6 + (_ & 0)) :
  let _7 = exec_cmd(out, st, 7, 2, 2, 8, 65534) in
  (rd64le(out + (_7 & 0), 0) != 0 || rd64le(out + (_7 & 0), 8) != 170 || rd64le(out + (_7 & 0), 16) != 1) ? (let _ = wr_cstr(2, box, s_2(m)) in 7 + (_ & 0)) :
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
  let _0 = wr64le(ctx, 0, gin) + wr64le(ctx, 8, n) + wr64le(ctx, 16, m + 8192) + wr64le(ctx, 24, m + 9000) in
  let _1 = iterate(loop_step, 103, ctx + (_0 & 0)) in
  _1 & 0;

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  let _s = init_strs(m + (x & 0)) in
  sys_exit(main_impl(m + (_s & 0)));
