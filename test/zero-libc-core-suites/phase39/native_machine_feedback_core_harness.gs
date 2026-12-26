// Pure-GS zero-libc port: phase39/native_machine_feedback_core_harness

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
effect(mmap) fn s_pass(m:int) -> int = let p = m + 24592 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 80) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 83) + buf_set_byte(p, 12, 83) + buf_set_byte(p, 13, 32) + buf_set_byte(p, 14, 109) + buf_set_byte(p, 15, 97) + buf_set_byte(p, 16, 99) + buf_set_byte(p, 17, 104) + buf_set_byte(p, 18, 105) + buf_set_byte(p, 19, 110) + buf_set_byte(p, 20, 101) + buf_set_byte(p, 21, 95) + buf_set_byte(p, 22, 102) + buf_set_byte(p, 23, 101) + buf_set_byte(p, 24, 101) + buf_set_byte(p, 25, 100) + buf_set_byte(p, 26, 98) + buf_set_byte(p, 27, 97) + buf_set_byte(p, 28, 99) + buf_set_byte(p, 29, 107) + buf_set_byte(p, 30, 61) + buf_set_byte(p, 31, 56) + buf_set_byte(p, 32, 47) + buf_set_byte(p, 33, 56) + buf_set_byte(p, 34, 10) + buf_set_byte(p, 35, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_fail(m:int) -> int = let p = m + 24632 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 70) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 73) + buf_set_byte(p, 12, 76) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_badlen(m:int) -> int = let p = m + 24648 in let _ = (buf_set_byte(p, 0, 66) + buf_set_byte(p, 1, 65) + buf_set_byte(p, 2, 68) + buf_set_byte(p, 3, 95) + buf_set_byte(p, 4, 73) + buf_set_byte(p, 5, 78) + buf_set_byte(p, 6, 80) + buf_set_byte(p, 7, 85) + buf_set_byte(p, 8, 84) + buf_set_byte(p, 9, 95) + buf_set_byte(p, 10, 76) + buf_set_byte(p, 11, 69) + buf_set_byte(p, 12, 78) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);

fn u64_div(a:int, b:int) -> int =
  (a >= 0 && b > 0) ? (a / b) :
  let q = (a >> 1) & 9223372036854775807 in
  let b1 = (b >> 1) & 9223372036854775807 in
  b < 0 ? (u_ge(a, b) != 0 ? 1 : 0) :
  let d = q / b in
  let d2 = d * 2 in
  let rem = a - d2 * b in
  u_ge(rem, b) != 0 ? d2 + 1 : d2;

fn u64_mod(a:int, b:int) -> int =
  a - u64_div(a, b) * b;

fn ratio_bps(t:int, base:int) -> int =
  let q = u64_div(t, base) in
  let r = u64_mod(t, base) in
  let rb = r == 0 ? 0 : u64_div(r * 10000 + base - 1, base) in
  q * 10000 + rb;

effect(mmap)
fn rst_step(st:int, i:int) -> int =
  let b = st + 64 + i * 32 in
  let _ = wr64le(b, 0, 0) + wr64le(b, 8, 0) + wr64le(b, 16, 0) + wr64le(b, 24, 0) in
  st + (_ & 0);

effect(mmap)
fn reset_state(st:int) -> int =
  let _0 = wr64le(st, 0, 0) + wr64le(st, 8, 0) + wr64le(st, 16, 0) + wr64le(st, 24, 0) + wr64le(st, 32, 0) in
  iterate(rst_step, 16, st + (_0 & 0)) & 0;

effect(mmap)
fn dup_step(ctx:int, i:int) -> int =
  let st = rd64le(ctx, 0) in
  let ch = rd64le(ctx, 8) in
  let b = st + 64 + i * 32 in
  (ch != 0 && rd64le(b, 24) == ch) ? (let _ = wr64le(ctx, 16, 1) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn sel_step(ctx:int, i:int) -> int =
  let st = rd64le(ctx, 0) in
  let bt1 = rd64le(st, 0) in
  let bt2 = rd64le(st, 8) in
  let b = st + 64 + i * 32 in
  let id = rd64le(b, 0) in
  let r1 = ratio_bps(rd64le(b, 8), bt1) in
  let r2 = ratio_bps(rd64le(b, 16), bt2) in
  let mx = u_gt(r1, r2) != 0 ? r1 : r2 in
  u_gt(mx, 9500) != 0 ? ctx :
  let imp = rd64le(ctx, 8) in
  let best_id = rd64le(ctx, 16) in
  let best_r1 = rd64le(ctx, 24) in
  let best_r2 = rd64le(ctx, 32) in
  let best_mx = rd64le(ctx, 40) in
  let better = (imp == 0 ||
                u_lt(mx, best_mx) != 0 ||
                (mx == best_mx && u_lt(r1 + r2, best_r1 + best_r2) != 0) ||
                (mx == best_mx && (r1 + r2) == (best_r1 + best_r2) && u_lt(id, best_id) != 0)) ? 1 : 0 in
  better != 0 ?
    (let _ = wr64le(ctx, 8, 1) + wr64le(ctx, 16, id) + wr64le(ctx, 24, r1) + wr64le(ctx, 32, r2) + wr64le(ctx, 40, mx) in ctx + (_ & 0)) :
    ctx;

effect(mmap)
fn exec_cmd(ctx:int, st:int, out:int, cmd:int, a0:int, a1:int, a2:int, a3:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) + wr64le(out, 24, 0) in
  cmd == 1 ? (reset_state(st) + (_z & 0)) :
  cmd == 2 ?
    ((a0 == 0 || a1 == 0) ? (1 + (_z & 0)) :
     let _ = wr64le(st, 0, a0) + wr64le(st, 8, a1) + wr64le(st, 16, a2) + wr64le(st, 24, a3) + wr64le(st, 32, 0) +
             wr64le(out, 0, a0) + wr64le(out, 8, a1) + wr64le(out, 16, a2) + wr64le(out, 24, a3) in
     0 + ((_z + _) & 0)) :
  cmd == 3 ?
    ((a1 == 0 || a2 == 0) ? (1 + (_z & 0)) :
     let cc = rd64le(st, 32) in
     cc >= 16 ? (7 + (_z & 0)) :
     let _0 = wr64le(ctx, 0, st) + wr64le(ctx, 8, a3) + wr64le(ctx, 16, 0) in
     let _1 = iterate(dup_step, cc, ctx + (_0 & 0)) in
     rd64le(ctx + (_1 & 0), 16) != 0 ? (1 + ((_z + _1) & 0)) :
     let b = st + 64 + cc * 32 in
     let _2 = wr64le(b, 0, a0) + wr64le(b, 8, a1) + wr64le(b, 16, a2) + wr64le(b, 24, a3) + wr64le(st, 32, cc + 1) +
              wr64le(out, 0, cc + 1) + wr64le(out, 8, a0) in
     0 + ((_z + _2) & 0)) :
  cmd == 4 ?
    ((rd64le(st, 0) == 0 || rd64le(st, 8) == 0) ? (1 + (_z & 0)) :
     rd64le(st, 24) == 0 ? (2 + (_z & 0)) :
     let _0 = wr64le(ctx, 0, st) + wr64le(ctx, 8, 0) + wr64le(ctx, 16, 0) + wr64le(ctx, 24, 10000) + wr64le(ctx, 32, 10000) + wr64le(ctx, 40, 10000) in
     let _1 = iterate(sel_step, rd64le(st, 32), ctx + (_0 & 0)) in
     let c = ctx + (_1 & 0) in
     let _2 = wr64le(out, 0, rd64le(c, 16)) + wr64le(out, 8, rd64le(c, 24)) + wr64le(out, 16, rd64le(c, 32)) + wr64le(out, 24, rd64le(c, 8)) in
     0 + ((_z + _2) & 0)) :
  cmd == 5 ?
    ((a0 != 0 || a1 != 0 || a2 != 1 || a3 != 0) ? (3 + (_z & 0)) :
     let _ = wr64le(out, 0, 1) in 0 + ((_z + _) & 0)) :
  cmd == 6 ?
    (a3 != 0 ? (6 + (_z & 0)) :
     a0 != rd64le(st, 16) ? (4 + (_z & 0)) :
     (a1 != a2 || a1 == 0) ? (5 + (_z & 0)) :
     let _ = wr64le(out, 0, 1) + wr64le(out, 8, a1) in 0 + ((_z + _) & 0)) :
  cmd == 7 ?
    (let _ = wr64le(out, 0, rd64le(st, 32)) + wr64le(out, 8, rd64le(st, 0)) + wr64le(out, 16, rd64le(st, 8)) + wr64le(out, 24, rd64le(st, 16)) in
     0 + ((_z + _) & 0)) :
  8 + (_z & 0);

effect(mmap, write)
fn run_selftest(m:int, box:int, ctx:int, st:int, out:int) -> int =
  let _r = reset_state(st) in
  let s1 = st + (_r & 0) in
  let _1 = exec_cmd(ctx, s1, out, 2, 100, 100, 161, 0) in
  let r1 = exec_cmd(ctx, s1, out + (_1 & 0), 4, 0, 0, 0, 0) in
  let p1 = r1 == 2 ? 1 : 0 in
  let _2 = exec_cmd(ctx, s1, out, 2, 100, 100, 161, 100000000) +
           exec_cmd(ctx, s1, out, 3, 1, 50, 130, 17) +
           exec_cmd(ctx, s1, out, 3, 2, 85, 90, 34) in
  let r2 = exec_cmd(ctx, s1, out + (_2 & 0), 4, 0, 0, 0, 0) in
  let p2 = (r2 == 0 && rd64le(out, 0) == 2 && rd64le(out, 8) == 8500 && rd64le(out, 16) == 9000 && rd64le(out, 24) == 1) ? 1 : 0 in
  let _3 = exec_cmd(ctx, s1, out, 2, 100, 100, 161, 100000000) +
           exec_cmd(ctx, s1, out, 3, 1, 50, 100, 17) +
           exec_cmd(ctx, s1, out, 3, 2, 96, 96, 34) in
  let r3 = exec_cmd(ctx, s1, out + (_3 & 0), 4, 0, 0, 0, 0) in
  let p3 = (r3 == 0 && rd64le(out, 0) == 0 && rd64le(out, 24) == 0) ? 1 : 0 in
  let p4 = exec_cmd(ctx, s1, out, 5, 1, 0, 1, 0) == 3 ? 1 : 0 in
  let p5 = exec_cmd(ctx, s1, out, 5, 0, 0, 1, 0) == 0 ? 1 : 0 in
  let p6 = exec_cmd(ctx, s1, out, 6, 161, 34, 34, 1) == 6 ? 1 : 0 in
  let p7 = exec_cmd(ctx, s1, out, 6, 178, 34, 34, 0) == 4 ? 1 : 0 in
  let p8 = exec_cmd(ctx, s1, out, 6, 161, 204, 34, 0) == 5 ? 1 : 0 in
  (p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8) == 8 ?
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
  let _ = emit_resp40(resp, rc, rd64le(out, 0), rd64le(out, 8), rd64le(out, 16), rd64le(out, 24)) in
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
