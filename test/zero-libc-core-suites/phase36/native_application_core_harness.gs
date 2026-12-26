// Pure-GS zero-libc port for 15_phase36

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
   (buf_set_byte(m + 1040, 0, 83) + buf_set_byte(m + 1040, 1, 69) + buf_set_byte(m + 1040, 2, 76) + buf_set_byte(m + 1040, 3, 70) + buf_set_byte(m + 1040, 4, 84) + buf_set_byte(m + 1040, 5, 69) + buf_set_byte(m + 1040, 6, 83) + buf_set_byte(m + 1040, 7, 84) + buf_set_byte(m + 1040, 8, 95) + buf_set_byte(m + 1040, 9, 80) + buf_set_byte(m + 1040, 10, 65) + buf_set_byte(m + 1040, 11, 83) + buf_set_byte(m + 1040, 12, 83) + buf_set_byte(m + 1040, 13, 32) + buf_set_byte(m + 1040, 14, 97) + buf_set_byte(m + 1040, 15, 112) + buf_set_byte(m + 1040, 16, 112) + buf_set_byte(m + 1040, 17, 108) + buf_set_byte(m + 1040, 18, 105) + buf_set_byte(m + 1040, 19, 99) + buf_set_byte(m + 1040, 20, 97) + buf_set_byte(m + 1040, 21, 116) + buf_set_byte(m + 1040, 22, 105) + buf_set_byte(m + 1040, 23, 111) + buf_set_byte(m + 1040, 24, 110) + buf_set_byte(m + 1040, 25, 61) + buf_set_byte(m + 1040, 26, 55) + buf_set_byte(m + 1040, 27, 47) + buf_set_byte(m + 1040, 28, 55) + buf_set_byte(m + 1040, 29, 10) + buf_set_byte(m + 1040, 30, 0)) +
   (buf_set_byte(m + 1072, 0, 83) + buf_set_byte(m + 1072, 1, 69) + buf_set_byte(m + 1072, 2, 76) + buf_set_byte(m + 1072, 3, 70) + buf_set_byte(m + 1072, 4, 84) + buf_set_byte(m + 1072, 5, 69) + buf_set_byte(m + 1072, 6, 83) + buf_set_byte(m + 1072, 7, 84) + buf_set_byte(m + 1072, 8, 95) + buf_set_byte(m + 1072, 9, 70) + buf_set_byte(m + 1072, 10, 65) + buf_set_byte(m + 1072, 11, 73) + buf_set_byte(m + 1072, 12, 76) + buf_set_byte(m + 1072, 13, 10) + buf_set_byte(m + 1072, 14, 0)) +
   (buf_set_byte(m + 1088, 0, 66) + buf_set_byte(m + 1088, 1, 65) + buf_set_byte(m + 1088, 2, 68) + buf_set_byte(m + 1088, 3, 95) + buf_set_byte(m + 1088, 4, 73) + buf_set_byte(m + 1088, 5, 78) + buf_set_byte(m + 1088, 6, 80) + buf_set_byte(m + 1088, 7, 85) + buf_set_byte(m + 1088, 8, 84) + buf_set_byte(m + 1088, 9, 95) + buf_set_byte(m + 1088, 10, 76) + buf_set_byte(m + 1088, 11, 69) + buf_set_byte(m + 1088, 12, 78) + buf_set_byte(m + 1088, 13, 10) + buf_set_byte(m + 1088, 14, 0))) & 0;

fn u128_lt_u64(hi:int, lo:int, amt:int) -> int =
  (hi == 0 && u_lt(lo, amt) != 0) ? 1 : 0;

fn compute_state_hash(blo:int, bhi:int, slo:int, shi:int, fr:int, cid:int) -> int =
  let h0 = 2611923443488327891 in
  let h1 = mix64(h0 ^ blo) in
  let h2 = mix64(h1 ^ bhi) in
  let h3 = mix64(h2 ^ slo) in
  let h4 = mix64(h3 ^ shi) in
  let h5 = mix64(h4 ^ fr) in
  mix64(h5 ^ cid);

effect(mmap)
fn state_reset(st:int) -> int =
  let blo = 3875820019684212736 in
  let bhi = 54 in
  let slo = 25 in
  let shi = 0 in
  let cid = 3232219137 in
  let h = compute_state_hash(blo, bhi, slo, shi, 0, cid) in
  (wr64le(st, 0, blo) + wr64le(st, 8, bhi) + wr64le(st, 16, slo) + wr64le(st, 24, shi) +
   wr64le(st, 32, 0) + wr64le(st, 40, 0) + wr64le(st, 48, cid) + wr64le(st, 56, h)) & 0;

effect(mmap)
fn exec_cmd(out:int, st:int, cmd:int, a0:int, a1:int, a2:int, a3:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) + wr64le(out, 24, 0) + wr64le(out, 32, 0) in
  let ob = out + (_z & 0) in
  let blo = rd64le(st, 0) in let bhi = rd64le(st, 8) in
  let slo = rd64le(st, 16) in let shi = rd64le(st, 24) in
  let fr = rd64le(st, 32) in let rev = rd64le(st, 40) in
  let cid = rd64le(st, 48) in let sh = rd64le(st, 56) in
  cmd == 1 ? (state_reset(st) + (_z & 0)) & 0 :
  cmd == 2 ?
    wr64le(ob, 8, rev) + wr64le(ob, 16, sh) + wr64le(ob, 24, blo) + wr64le(ob, 32, bhi) :
  cmd == 3 ?
    (a0 != cid ? wr64le(ob, 0, 1) :
     (a1 != rev || a2 != sh) ? wr64le(ob, 0, 2) + wr64le(ob, 8, rev) :
     fr != 0 ? wr64le(ob, 0, 3) :
     u128_lt_u64(bhi, blo, a3) != 0 ? wr64le(ob, 0, 4) :
     let bw = u_lt(blo, a3) != 0 ? 1 : 0 in
     let nblo = blo - a3 in let nbhi = bhi - bw in
     let nslo = slo + a3 in
     let cy = u_lt(nslo, slo) != 0 ? 1 : 0 in
     let nshi = shi + cy in
     wr64le(ob, 8, nblo) + wr64le(ob, 16, nbhi) + wr64le(ob, 24, nslo) + wr64le(ob, 32, nshi)) :
  cmd == 4 ?
    (a0 != cid ? wr64le(ob, 0, 1) :
     (a1 != rev || a2 != sh) ? wr64le(ob, 0, 2) + wr64le(ob, 8, rev) :
     fr != 0 ? wr64le(ob, 0, 3) :
     u128_lt_u64(bhi, blo, a3) != 0 ? wr64le(ob, 0, 4) :
     let bw = u_lt(blo, a3) != 0 ? 1 : 0 in
     let nblo = blo - a3 in let nbhi = bhi - bw in
     let nslo = slo + a3 in
     let cy = u_lt(nslo, slo) != 0 ? 1 : 0 in
     let nshi = shi + cy in
     let nrev = rev + 1 in
     let nsh = compute_state_hash(nblo, nbhi, nslo, nshi, fr, cid) in
     let _s = wr64le(st, 0, nblo) + wr64le(st, 8, nbhi) + wr64le(st, 16, nslo) + wr64le(st, 24, nshi) + wr64le(st, 40, nrev) + wr64le(st, 56, nsh) in
     wr64le(ob, 8, nrev) + wr64le(ob, 16, nsh) + wr64le(ob, 24, nblo) + wr64le(ob, 32, nslo) + (_s & 0)) :
  cmd == 5 ?
    (a2 != rev ? wr64le(ob, 0, 2) + wr64le(ob, 8, rev) :
     fr != 0 ? wr64le(ob, 0, 3) + wr64le(ob, 8, 1) :
     u128_lt_u64(bhi, blo, a0) != 0 ? wr64le(ob, 0, 4) + wr64le(ob, 8, 1) :
     let bw1 = u_lt(blo, a0) != 0 ? 1 : 0 in
     let mblo = blo - a0 in let mbhi = bhi - bw1 in
     let mslo = slo + a0 in
     let cy1 = u_lt(mslo, slo) != 0 ? 1 : 0 in
     let mshi = shi + cy1 in
     u128_lt_u64(mbhi, mblo, a1) != 0 ? wr64le(ob, 0, 4) + wr64le(ob, 8, 2) :
     let bw2 = u_lt(mblo, a1) != 0 ? 1 : 0 in
     let nblo = mblo - a1 in let nbhi = mbhi - bw2 in
     let nslo = mslo + a1 in
     let cy2 = u_lt(nslo, mslo) != 0 ? 1 : 0 in
     let nshi = mshi + cy2 in
     let nrev = a3 == 0 ? (rev + 1) : rev in
     let _s = a3 == 0 ?
       (let nsh = compute_state_hash(nblo, nbhi, nslo, nshi, fr, cid) in
        wr64le(st, 0, nblo) + wr64le(st, 8, nbhi) + wr64le(st, 16, nslo) + wr64le(st, 24, nshi) + wr64le(st, 40, nrev) + wr64le(st, 56, nsh)) : 0 in
     wr64le(ob, 8, nrev) + wr64le(ob, 16, nblo) + wr64le(ob, 24, nbhi) + wr64le(ob, 32, nslo) + (_s & 0)) :
  cmd == 6 ?
    (a0 != cid ? wr64le(ob, 0, 1) :
     a1 != rev ? wr64le(ob, 0, 2) + wr64le(ob, 8, rev) :
     let nfr = a2 != 0 ? 1 : 0 in
     let nrev = rev + 1 in
     let nsh = compute_state_hash(blo, bhi, slo, shi, nfr, cid) in
     let _s = wr64le(st, 32, nfr) + wr64le(st, 40, nrev) + wr64le(st, 56, nsh) in
     wr64le(ob, 8, nrev) + wr64le(ob, 16, nsh) + wr64le(ob, 24, nfr) + (_s & 0)) :
  cmd == 7 ?
    (u_ge(a1, 2) != 0 ? wr64le(ob, 8, 404) :
     (a1 == 0 && a0 != 0) ? wr64le(ob, 8, 405) :
     (a1 == 1 && a0 != 1) ? wr64le(ob, 8, 405) :
     a3 == 0 ? wr64le(ob, 8, 421) :
     (a1 == 1 && a2 == 0) ? wr64le(ob, 8, 403) :
     wr64le(ob, 8, 200)) :
  wr64le(ob, 0, 5);

effect(mmap, write)
fn run_selftest(m:int) -> int =
  let out = m + 8192 in
  let st = m + 9000 in
  let box = m + 8500 in
  let cid = 3232219137 in
  let _r = state_reset(st) in
  let _1 = exec_cmd(out, st + _r, 2, 0, 0, 0, 0) in
  let h0 = rd64le(out + (_1 & 0), 16) in
  (rd64le(out + (_1 & 0), 0) != 0 || rd64le(out + (_1 & 0), 8) != 0) ? (let _ = wr_cstr(2, box, s_2(m)) in 1 + (_ & 0)) :
  let _2 = exec_cmd(out, st, 3, cid, 0, h0, 1000) in
  (rd64le(out + (_2 & 0), 0) != 0 || rd64le(out + (_2 & 0), 24) != 1025 || rd64le(st, 40) != 0) ? (let _ = wr_cstr(2, box, s_2(m)) in 2 + (_ & 0)) :
  let _3 = exec_cmd(out, st, 4, cid, 0, h0, 1000) in
  (rd64le(out + (_3 & 0), 0) != 0 || rd64le(out + (_3 & 0), 8) != 1 || rd64le(out + (_3 & 0), 32) != 1025) ? (let _ = wr_cstr(2, box, s_2(m)) in 3 + (_ & 0)) :
  let _4 = exec_cmd(out, st, 4, cid, 0, h0, 1) in
  rd64le(out + (_4 & 0), 0) != 2 ? (let _ = wr_cstr(2, box, s_2(m)) in 4 + (_ & 0)) :
  let _5 = exec_cmd(out, st, 4, 57005, 1, rd64le(st, 56), 1) in
  rd64le(out + (_5 & 0), 0) != 1 ? (let _ = wr_cstr(2, box, s_2(m)) in 5 + (_ & 0)) :
  let _6 = exec_cmd(out, st, 7, 1, 1, 0, 1) in
  rd64le(out + (_6 & 0), 8) != 403 ? (let _ = wr_cstr(2, box, s_2(m)) in 6 + (_ & 0)) :
  let _7 = exec_cmd(out, st, 7, 1, 1, 1, 0) in
  rd64le(out + (_7 & 0), 8) != 421 ? (let _ = wr_cstr(2, box, s_2(m)) in 7 + (_ & 0)) :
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
  let st = m + 9000 in
  let _r = state_reset(st) in
  let ctx = m + 8700 in
  let _0 = wr64le(ctx, 0, gin) + wr64le(ctx, 8, n) + wr64le(ctx, 16, m + 8192) + wr64le(ctx, 24, st + _r) in
  let _1 = iterate(loop_step, 103, ctx + (_0 & 0)) in
  _1 & 0;

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  let _s = init_strs(m + (x & 0)) in
  sys_exit(main_impl(m + (_s & 0)));
