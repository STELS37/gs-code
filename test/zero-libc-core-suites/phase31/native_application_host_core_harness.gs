// Pure-GS zero-libc port: phase31/native_application_host_core_harness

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
effect(mmap) fn s_pass(m:int) -> int = let p = m + 24592 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 80) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 83) + buf_set_byte(p, 12, 83) + buf_set_byte(p, 13, 32) + buf_set_byte(p, 14, 97) + buf_set_byte(p, 15, 112) + buf_set_byte(p, 16, 112) + buf_set_byte(p, 17, 95) + buf_set_byte(p, 18, 104) + buf_set_byte(p, 19, 111) + buf_set_byte(p, 20, 115) + buf_set_byte(p, 21, 116) + buf_set_byte(p, 22, 61) + buf_set_byte(p, 23, 54) + buf_set_byte(p, 24, 47) + buf_set_byte(p, 25, 54) + buf_set_byte(p, 26, 10) + buf_set_byte(p, 27, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_fail(m:int) -> int = let p = m + 24624 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 70) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 73) + buf_set_byte(p, 12, 76) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_badlen(m:int) -> int = let p = m + 24640 in let _ = (buf_set_byte(p, 0, 66) + buf_set_byte(p, 1, 65) + buf_set_byte(p, 2, 68) + buf_set_byte(p, 3, 95) + buf_set_byte(p, 4, 73) + buf_set_byte(p, 5, 78) + buf_set_byte(p, 6, 80) + buf_set_byte(p, 7, 85) + buf_set_byte(p, 8, 84) + buf_set_byte(p, 9, 95) + buf_set_byte(p, 10, 76) + buf_set_byte(p, 11, 69) + buf_set_byte(p, 12, 78) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);

effect(mmap)
fn comp_hash(st:int) -> int =
  let h0 = 5871781006564002453 in
  let h1 = mix64(h0 ^ rd64le(st, 32)) in
  let h2 = mix64(h1 ^ rd64le(st, 40)) in
  let h3 = mix64(h2 ^ rd64le(st, 64)) in
  let h4 = mix64(h3 ^ rd64le(st, 72)) in
  mix64(h4 ^ rd64le(st, 0));

effect(mmap)
fn reset_state(st:int) -> int =
  let _0 = wr64le(st, 0, 268435457) + wr64le(st, 8, 0) + wr64le(st, 16, 0) + wr64le(st, 24, 0) +
           wr64le(st, 32, 0) + wr64le(st, 40, 0) + wr64le(st, 48, 0) + wr64le(st, 56, 2) +
           wr64le(st, 64, 0) + wr64le(st, 72, 64) + wr64le(st, 80, 0) in
  wr64le(st, 88, comp_hash(st + (_0 & 0)));

effect(mmap)
fn exec_cmd(st:int, out:int, cmd:int, a0:int, a1:int, a2:int, a3:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) + wr64le(out, 24, 0) in
  cmd == 1 ? (reset_state(st) + (_z & 0)) :
  cmd == 2 ?
    (a0 != rd64le(st, 0) ? (let _ = wr64le(out, 0, rd64le(st, 0)) in 2 + ((_z + _) & 0)) :
     (a1 != rd64le(st, 8) || a2 != rd64le(st, 88)) ?
       (let _ = wr64le(out, 0, rd64le(st, 8)) + wr64le(out, 8, rd64le(st, 88)) in 3 + ((_z + _) & 0)) :
     a3 < 0 ? (4 + (_z & 0)) :
     let nc = rd64le(st, 32) + a3 in
     nc < rd64le(st, 48) ? (6 + (_z & 0)) :
     let nr = rd64le(st, 8) + 1 in
     let _0 = wr64le(st, 32, nc) + wr64le(st, 8, nr) in
     let sh = comp_hash(st + (_0 & 0)) in
     let _1 = wr64le(st, 88, sh) + wr64le(out, 0, nr) + wr64le(out, 8, sh) + wr64le(out, 16, nc) + wr64le(out, 24, nc * rd64le(st, 56)) in
     0 + ((_z + _1) & 0)) :
  cmd == 3 ?
    (rd64le(st, 64) == 0 ? (5 + (_z & 0)) :
     a0 != rd64le(st, 0) ? (let _ = wr64le(out, 0, rd64le(st, 0)) in 2 + ((_z + _) & 0)) :
     (a1 != rd64le(st, 8) || a2 != rd64le(st, 88)) ?
       (let _ = wr64le(out, 0, rd64le(st, 8)) + wr64le(out, 8, rd64le(st, 88)) in 3 + ((_z + _) & 0)) :
     a3 < 0 ? (4 + (_z & 0)) :
     let nf = rd64le(st, 40) + a3 in
     let nr = rd64le(st, 8) + 1 in
     let _0 = wr64le(st, 40, nf) + wr64le(st, 8, nr) in
     let sh = comp_hash(st + (_0 & 0)) in
     let _1 = wr64le(st, 88, sh) + wr64le(out, 0, nr) + wr64le(out, 8, sh) + wr64le(out, 16, nf) + wr64le(out, 24, rd64le(st, 32) * rd64le(st, 56)) in
     0 + ((_z + _1) & 0)) :
  cmd == 4 ?
    ((rd64le(st, 64) != 0 && a1 == rd64le(st, 0)) ?
       (let _ = wr64le(out, 0, rd64le(st, 8)) + wr64le(out, 8, rd64le(st, 16)) in 1 + ((_z + _) & 0)) :
     let nr = rd64le(st, 8) + 1 in
     let ng = rd64le(st, 16) + 1 in
     let nv = rd64le(st, 24) + 1 in
     let _0 = wr64le(st, 80, rd64le(st, 8)) + wr64le(st, 64, 1) + wr64le(st, 40, a0) + wr64le(st, 0, a1) +
              wr64le(st, 16, ng) + wr64le(st, 24, nv) + wr64le(st, 8, nr) in
     let sh = comp_hash(st + (_0 & 0)) in
     let _1 = wr64le(st, 88, sh) + wr64le(out, 0, nr) + wr64le(out, 8, ng) + wr64le(out, 16, rd64le(st, 72)) + wr64le(out, 24, 0) in
     0 + ((_z + _1) & 0)) :
  cmd == 5 ?
    ((a0 == rd64le(st, 56) && a1 == rd64le(st, 0)) ?
       (let _ = wr64le(out, 0, rd64le(st, 8)) + wr64le(out, 8, rd64le(st, 16)) in 1 + ((_z + _) & 0)) :
     let nr = rd64le(st, 8) + 1 in
     let ng = rd64le(st, 16) in
     let _0 = wr64le(st, 80, rd64le(st, 8)) + wr64le(st, 56, a0) + wr64le(st, 0, a1) + wr64le(st, 8, nr) in
     let sh = comp_hash(st + (_0 & 0)) in
     let _1 = wr64le(st, 88, sh) + wr64le(out, 0, nr) + wr64le(out, 8, ng) + wr64le(out, 16, rd64le(st, 32) * a0) + wr64le(out, 24, 1) in
     0 + ((_z + _1) & 0)) :
  cmd == 6 ?
    (rd64le(st, 32) < a0 ?
       (let _ = wr64le(out, 0, rd64le(st, 8)) + wr64le(out, 8, rd64le(st, 16)) + wr64le(out, 16, rd64le(st, 88)) in 6 + ((_z + _) & 0)) :
     let nr = rd64le(st, 8) + 1 in
     let ng = rd64le(st, 16) in
     let _0 = wr64le(st, 80, rd64le(st, 8)) + wr64le(st, 48, a0) + wr64le(st, 0, a1) + wr64le(st, 8, nr) in
     let sh = comp_hash(st + (_0 & 0)) in
     let _1 = wr64le(st, 88, sh) + wr64le(out, 0, nr) + wr64le(out, 8, ng) + wr64le(out, 16, sh) in
     0 + ((_z + _1) & 0)) :
  cmd == 7 ?
    ((a0 != rd64le(st, 80) || a1 != a2 || a2 != rd64le(st, 88)) ?
       (let _ = wr64le(out, 0, rd64le(st, 80)) + wr64le(out, 8, rd64le(st, 88)) in 7 + ((_z + _) & 0)) :
       (let _ = wr64le(out, 0, rd64le(st, 80)) + wr64le(out, 8, rd64le(st, 88)) in 0 + ((_z + _) & 0))) :
  cmd == 8 ?
    (let _ = wr64le(out, 0, rd64le(st, 0)) + wr64le(out, 8, rd64le(st, 8)) + wr64le(out, 16, rd64le(st, 88)) +
             wr64le(out, 24, (rd64le(st, 16) << 32) | (rd64le(st, 24) & 4294967295)) in
     0 + ((_z + _) & 0)) :
  8 + (_z & 0);

effect(mmap, write)
fn run_selftest(m:int, box:int, st:int, out:int) -> int =
  let _r = reset_state(st) in
  let s1 = st + (_r & 0) in
  let r1 = exec_cmd(s1, out, 8, 0, 0, 0, 0) in
  let c0 = rd64le(out, 0) in let h0 = rd64le(out, 16) in
  let p1 = (r1 == 0 && rd64le(out, 8) == 0) ? 1 : 0 in
  let r2 = exec_cmd(s1, out, 2, c0, 0, h0, 5) in
  let p2 = (r2 == 0 && rd64le(out, 0) == 1 && rd64le(out, 16) == 5 && rd64le(out, 24) == 10) ? 1 : 0 in
  let r3 = exec_cmd(s1, out, 4, 3, 536870914, 0, 0) in
  let p3 = (r3 == 0 && rd64le(out, 0) == 2 && rd64le(out, 8) == 1 && rd64le(out, 16) == 64 && rd64le(out, 24) == 0) ? 1 : 0 in
  let p4 = exec_cmd(s1, out, 2, c0, 2, rd64le(s1, 88), 1) == 2 ? 1 : 0 in
  let r5 = exec_cmd(s1, out, 5, 3, 805306371, 0, 0) in
  let p5 = (r5 == 0 && rd64le(out, 0) == 3 && rd64le(out, 8) == 1 && rd64le(out, 16) == 15 && rd64le(out, 24) == 1) ? 1 : 0 in
  let r6 = exec_cmd(s1, out, 6, 100, 1073741828, 0, 0) in
  let p6 = (r6 == 6 && rd64le(out, 0) == 3) ? 1 : 0 in
  (p1 + p2 + p3 + p4 + p5 + p6) == 6 ?
    (let _ = wr_cstr(1, box, s_pass(m)) in 0 + (_ & 0)) :
    (let _ = wr_cstr(2, box, s_fail(m)) in 1 + (_ & 0));

effect(mmap, write)
fn loop_step(lctx:int, i:int) -> int =
  let off = i * 40 in
  let in_buf = rd64le(lctx, 0) in
  let st = rd64le(lctx, 8) in
  let out = rd64le(lctx, 16) in
  let resp = rd64le(lctx, 24) in
  let rc = exec_cmd(st, out, rd64le(in_buf, off), rd64le(in_buf, off + 8), rd64le(in_buf, off + 16), rd64le(in_buf, off + 24), rd64le(in_buf, off + 32)) in
  let _ = emit_resp40(resp, rc, rd64le(out, 0), rd64le(out, 8), rd64le(out, 16), rd64le(out, 24)) in
  lctx + (_ & 0);

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 0 in
  let err_out = m + 512 in
  let out = m + 768 in
  let resp = m + 896 in
  let lctx = m + 1024 in
  let st = m + 1536 in
  let in_buf = m + 4096 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(box, 1), s_selftest(m)) != 0) ?
    run_selftest(m, box, st, out) :
  (let n = read_all_stdin(box, in_buf, 4096, err_out) in
   let err = rd64le(err_out, 0) in
   err != 0 ? err :
   (n % 40) != 0 ?
     (let _ = wr_cstr(2, box, s_badlen(m)) in 4 + (_ & 0)) :
   let _0 = reset_state(st) in
   let _1 = wr64le(lctx, 0, in_buf) + wr64le(lctx, 8, st + (_0 & 0)) + wr64le(lctx, 16, out) + wr64le(lctx, 24, resp) in
   let _2 = iterate(loop_step, n / 40, lctx + (_1 & 0)) in
   0 + (_2 & 0));

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
