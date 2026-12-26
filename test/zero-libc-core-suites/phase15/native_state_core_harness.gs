// Pure-GS zero-libc port for 11_phase15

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
fn s_2(m:int) -> int = m + 1064;
fn s_3(m:int) -> int = m + 1080;
fn s_4(m:int) -> int = m + 1096;
effect(mmap)
fn init_strs(m:int) -> int =
  ((buf_set_byte(m + 1024, 0, 45) + buf_set_byte(m + 1024, 1, 45) + buf_set_byte(m + 1024, 2, 115) + buf_set_byte(m + 1024, 3, 101) + buf_set_byte(m + 1024, 4, 108) + buf_set_byte(m + 1024, 5, 102) + buf_set_byte(m + 1024, 6, 116) + buf_set_byte(m + 1024, 7, 101) + buf_set_byte(m + 1024, 8, 115) + buf_set_byte(m + 1024, 9, 116) + buf_set_byte(m + 1024, 10, 0)) +
   (buf_set_byte(m + 1040, 0, 83) + buf_set_byte(m + 1040, 1, 69) + buf_set_byte(m + 1040, 2, 76) + buf_set_byte(m + 1040, 3, 70) + buf_set_byte(m + 1040, 4, 84) + buf_set_byte(m + 1040, 5, 69) + buf_set_byte(m + 1040, 6, 83) + buf_set_byte(m + 1040, 7, 84) + buf_set_byte(m + 1040, 8, 95) + buf_set_byte(m + 1040, 9, 80) + buf_set_byte(m + 1040, 10, 65) + buf_set_byte(m + 1040, 11, 83) + buf_set_byte(m + 1040, 12, 83) + buf_set_byte(m + 1040, 13, 61) + buf_set_byte(m + 1040, 14, 56) + buf_set_byte(m + 1040, 15, 47) + buf_set_byte(m + 1040, 16, 56) + buf_set_byte(m + 1040, 17, 10) + buf_set_byte(m + 1040, 18, 0)) +
   (buf_set_byte(m + 1064, 0, 83) + buf_set_byte(m + 1064, 1, 69) + buf_set_byte(m + 1064, 2, 76) + buf_set_byte(m + 1064, 3, 70) + buf_set_byte(m + 1064, 4, 84) + buf_set_byte(m + 1064, 5, 69) + buf_set_byte(m + 1064, 6, 83) + buf_set_byte(m + 1064, 7, 84) + buf_set_byte(m + 1064, 8, 95) + buf_set_byte(m + 1064, 9, 70) + buf_set_byte(m + 1064, 10, 65) + buf_set_byte(m + 1064, 11, 73) + buf_set_byte(m + 1064, 12, 76) + buf_set_byte(m + 1064, 13, 10) + buf_set_byte(m + 1064, 14, 0)) +
   (buf_set_byte(m + 1080, 0, 69) + buf_set_byte(m + 1080, 1, 82) + buf_set_byte(m + 1080, 2, 82) + buf_set_byte(m + 1080, 3, 95) + buf_set_byte(m + 1080, 4, 66) + buf_set_byte(m + 1080, 5, 65) + buf_set_byte(m + 1080, 6, 68) + buf_set_byte(m + 1080, 7, 95) + buf_set_byte(m + 1080, 8, 65) + buf_set_byte(m + 1080, 9, 82) + buf_set_byte(m + 1080, 10, 71) + buf_set_byte(m + 1080, 11, 10) + buf_set_byte(m + 1080, 12, 0)) +
   (buf_set_byte(m + 1096, 0, 69) + buf_set_byte(m + 1096, 1, 82) + buf_set_byte(m + 1096, 2, 82) + buf_set_byte(m + 1096, 3, 95) + buf_set_byte(m + 1096, 4, 66) + buf_set_byte(m + 1096, 5, 65) + buf_set_byte(m + 1096, 6, 68) + buf_set_byte(m + 1096, 7, 95) + buf_set_byte(m + 1096, 8, 76) + buf_set_byte(m + 1096, 9, 69) + buf_set_byte(m + 1096, 10, 78) + buf_set_byte(m + 1096, 11, 10) + buf_set_byte(m + 1096, 12, 0))) & 0;

effect(mmap)
fn reset_state(st:int) -> int =
  (wr64le(st, 0, 0) + wr64le(st, 8, 100) + wr64le(st, 16, 25) + wr64le(st, 24, 0) + wr64le(st, 64, 0)) & 0;

effect(mmap)
fn auto_rb(st:int) -> int =
  rd64le(st, 64) == 0 ? 0 :
  (wr64le(st, 0, rd64le(st, 32)) + wr64le(st, 8, rd64le(st, 40)) + wr64le(st, 16, rd64le(st, 48)) + wr64le(st, 24, rd64le(st, 56)) + wr64le(st, 64, 0)) & 0;

effect(mmap)
fn exec_cmd(out:int, st:int, op:int, exp_rev:int, a1:int, a2:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) + wr64le(out, 24, 0) in
  let ob = out + (_z & 0) in
  let rev = rd64le(st, 0) in
  let bal = rd64le(st, 8) in
  let sav = rd64le(st, 16) in
  let fr = rd64le(st, 24) in
  let itx = rd64le(st, 64) in
  op == 1 ?
    wr64le(ob, 8, rev) + wr64le(ob, 16, bal) + wr64le(ob, 24, (fr << 48) | (sav & 281474976710655)) :
  op == 6 ?
    (itx != 0 ? wr64le(ob, 0, 4) :
     let _s = wr64le(st, 32, rev) + wr64le(st, 40, bal) + wr64le(st, 48, sav) + wr64le(st, 56, fr) + wr64le(st, 64, 1) in
     wr64le(ob, 8, rev) + (_s & 0)) :
  op == 7 ?
    (itx == 0 ? wr64le(ob, 0, 4) :
     let _s = wr64le(st, 64, 0) in
     wr64le(ob, 8, rev) + wr64le(ob, 16, bal) + wr64le(ob, 24, sav) + (_s & 0)) :
  op == 8 ?
    (itx == 0 ? wr64le(ob, 0, 4) :
     let sr = rd64le(st, 32) in let sb = rd64le(st, 40) in let ss = rd64le(st, 48) in let sf = rd64le(st, 56) in
     let _s = wr64le(st, 0, sr) + wr64le(st, 8, sb) + wr64le(st, 16, ss) + wr64le(st, 24, sf) + wr64le(st, 64, 0) in
     wr64le(ob, 8, sr) + wr64le(ob, 16, sb) + wr64le(ob, 24, ss) + (_s & 0)) :
  (exp_rev != (0 - 1) && exp_rev != rev) ?
    (let _rb = auto_rb(st) in wr64le(ob, 0, 1) + wr64le(ob, 8, rev) + (_rb & 0)) :
  op == 5 ?
    (u_gt(a1, 1) != 0 ? (let _rb = auto_rb(st) in wr64le(ob, 0, 3) + (_rb & 0)) :
     let _s = wr64le(st, 24, a1) + wr64le(st, 0, rev + 1) in
     wr64le(ob, 8, rev + 1) + wr64le(ob, 16, a1) + (_s & 0)) :
  op == 2 ?
    (fr != 0 ? (let _rb = auto_rb(st) in wr64le(ob, 0, 2) + (_rb & 0)) :
     (a1 < 0 || a1 > 281474976710655) ? (let _rb = auto_rb(st) in wr64le(ob, 0, 3) + (_rb & 0)) :
     let _s = wr64le(st, 8, bal + a1) + wr64le(st, 0, rev + 1) in
     wr64le(ob, 8, rev + 1) + wr64le(ob, 16, bal + a1) + wr64le(ob, 24, sav) + (_s & 0)) :
  op == 3 ?
    (fr != 0 ? (let _rb = auto_rb(st) in wr64le(ob, 0, 2) + (_rb & 0)) :
     (a1 < 0 || (bal - a1) < 0) ? (let _rb = auto_rb(st) in wr64le(ob, 0, 3) + (_rb & 0)) :
     let _s = wr64le(st, 8, bal - a1) + wr64le(st, 0, rev + 1) in
     wr64le(ob, 8, rev + 1) + wr64le(ob, 16, bal - a1) + wr64le(ob, 24, sav) + (_s & 0)) :
  op == 4 ?
    (fr != 0 ? (let _rb = auto_rb(st) in wr64le(ob, 0, 2) + (_rb & 0)) :
     a2 < 0 ? (let _rb = auto_rb(st) in wr64le(ob, 0, 3) + (_rb & 0)) :
     a1 == 0 ?
       ((bal - a2) < 0 ? (let _rb = auto_rb(st) in wr64le(ob, 0, 3) + (_rb & 0)) :
        let _s = wr64le(st, 8, bal - a2) + wr64le(st, 16, sav + a2) + wr64le(st, 0, rev + 1) in
        wr64le(ob, 8, rev + 1) + wr64le(ob, 16, bal - a2) + wr64le(ob, 24, sav + a2) + (_s & 0)) :
     a1 == 1 ?
       ((sav - a2) < 0 ? (let _rb = auto_rb(st) in wr64le(ob, 0, 3) + (_rb & 0)) :
        let _s = wr64le(st, 16, sav - a2) + wr64le(st, 8, bal + a2) + wr64le(st, 0, rev + 1) in
        wr64le(ob, 8, rev + 1) + wr64le(ob, 16, bal + a2) + wr64le(ob, 24, sav - a2) + (_s & 0)) :
     (let _rb = auto_rb(st) in wr64le(ob, 0, 3) + (_rb & 0))) :
  (let _rb = auto_rb(st) in wr64le(ob, 0, 5) + (_rb & 0));

effect(mmap, write)
fn run_selftest(m:int) -> int =
  let out = m + 8192 in
  let st = m + 9000 in
  let box = m + 8500 in
  let _r = reset_state(st) in
  let _1 = exec_cmd(out, st + _r, 1, 0, 0, 0) in
  let p1 = (rd64le(out + (_1 & 0), 0) == 0 && rd64le(out + (_1 & 0), 8) == 0 && rd64le(out + (_1 & 0), 16) == 100 && (rd64le(out + (_1 & 0), 24) & 281474976710655) == 25) ? 1 : 0 in
  let _2 = exec_cmd(out, st, 2, 0, 50, 0) in
  let p2 = (rd64le(out + (_2 & 0), 0) == 0 && rd64le(out + (_2 & 0), 8) == 1 && rd64le(out + (_2 & 0), 16) == 150) ? 1 : 0 in
  let _3 = exec_cmd(out, st, 2, 0, 10, 0) in
  let p3 = (rd64le(out + (_3 & 0), 0) == 1 && rd64le(st, 8) == 150) ? 1 : 0 in
  let _4 = exec_cmd(out, st, 3, 1, 200, 0) in
  let p4 = (rd64le(out + (_4 & 0), 0) == 3 && rd64le(st, 8) == 150) ? 1 : 0 in
  let _5 = exec_cmd(out, st, 4, 1, 0, 40) in
  let p5 = (rd64le(out + (_5 & 0), 0) == 0 && rd64le(out + (_5 & 0), 16) == 110 && rd64le(out + (_5 & 0), 24) == 65) ? 1 : 0 in
  let _6a = exec_cmd(out, st, 5, 2, 1, 0) in
  let _6b = exec_cmd(out, st + (_6a & 0), 2, 3, 10, 0) in
  let p6 = (rd64le(out + (_6b & 0), 0) == 2 && rd64le(st, 8) == 110) ? 1 : 0 in
  let _6c = exec_cmd(out, st, 5, 3, 0, 0) in
  let _7a = exec_cmd(out, st + (_6c & 0), 6, 0, 0, 0) in
  let _7b = exec_cmd(out, st + (_7a & 0), 2, 4, 20, 0) in
  let _7c = exec_cmd(out, st + (_7b & 0), 3, 5, 500, 0) in
  let p7 = (rd64le(out + (_7c & 0), 0) == 3 && rd64le(st, 64) == 0 && rd64le(st, 0) == 4 && rd64le(st, 8) == 110) ? 1 : 0 in
  let _8a = exec_cmd(out, st, 6, 0, 0, 0) in
  let _8b = exec_cmd(out, st + (_8a & 0), 2, 4, 15, 0) in
  let _8c = exec_cmd(out, st + (_8b & 0), 7, 0, 0, 0) in
  let p8 = (rd64le(out + (_8c & 0), 0) == 0 && rd64le(out + (_8c & 0), 8) == 5 && rd64le(out + (_8c & 0), 16) == 125 && rd64le(out + (_8c & 0), 24) == 65) ? 1 : 0 in
  (p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8) == 8 ?
    (let _ = wr_cstr(1, box, s_1(m)) in _ & 0) :
    (let _ = wr_cstr(2, box, s_2(m)) in 1 + (_ & 0));

effect(mmap, write)
fn loop_step(ctx:int, i:int) -> int =
  let n = rd64le(ctx, 8) in
  let off = i * 32 in
  off >= n ? ctx :
  let gin = rd64le(ctx, 0) in
  let out = rd64le(ctx, 16) in
  let st = rd64le(ctx, 24) in
  let _e = exec_cmd(out, st, rd64le(gin + off, 0), rd64le(gin + off, 8), rd64le(gin + off, 16), rd64le(gin + off, 24)) in
  let _w = fx_write(1, out + (_e & 0), 32) in
  ctx + (_w & 0);

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 8500 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(box, 1), s_0(m)) != 0) ? run_selftest(m) :
  ac >= 2 ? (let _ = wr_cstr(2, box, s_3(m)) in 4 + (_ & 0)) :
  let gin = m + 16384 in
  let rctx = m + 8600 in
  let n = read_all_stdin(rctx, gin, 1024) in
  (n == 0 || (n % 32) != 0) ? (let _ = wr_cstr(2, box, s_4(m)) in 3 + (_ & 0)) :
  let st = m + 9000 in
  let _r = reset_state(st) in
  let ctx = m + 8700 in
  let _0 = wr64le(ctx, 0, gin) + wr64le(ctx, 8, n) + wr64le(ctx, 16, m + 8192) + wr64le(ctx, 24, st + _r) in
  let _1 = iterate(loop_step, 32, ctx + (_0 & 0)) in
  _1 & 0;

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  let _s = init_strs(m + (x & 0)) in
  sys_exit(main_impl(m + (_s & 0)));
