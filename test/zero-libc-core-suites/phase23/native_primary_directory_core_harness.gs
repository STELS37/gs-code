// Pure-GS zero-libc port for 14_phase23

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

fn page_slot(v:int) -> int = v & 127;

effect(mmap)
fn hash_step(st:int, i:int) -> int =
  u_ge(i, rd64le(st, 0)) != 0 ? st :
  let k = rd64le(st, 1600 + i * 8) in
  let h = fnv64_u64(rd64le(st, 8), k) in
  let _ = wr64le(st, 8, h) in
  st + (_ & 0);

effect(mmap)
fn dir_order_hash(st:int) -> int =
  let _0 = wr64le(st, 8, 0 - 3750763034362895579) in
  let _1 = iterate(hash_step, 256, st + (_0 & 0)) in
  rd64le(_1, 8);

effect(mmap)
fn page_reset_step(st:int, i:int) -> int =
  let _ = wr32le(st, 64 + i * 4, 0) + wr32le(st, 576 + i * 4, 0) + wr32le(st, 1088 + i * 4, 0) in
  st + (_ & 0);

effect(mmap)
fn page_reset(st:int) -> int =
  iterate(page_reset_step, 128, st) & 0;

effect(mmap)
fn reset_state(st:int) -> int =
  let _0 = page_reset(st) in
  wr64le(st + _0, 0, 0) & 0;

effect(mmap)
fn apply_step(st:int, j:int) -> int =
  u_ge(j, rd64le(st, 8)) != 0 ? st :
  let s = rd32le(st, 576 + j * 4) in
  u_ge(s, 128) != 0 ? st :
  let v = rd32le(st, 1088 + j * 4) in
  let _ = wr32le(st, 64 + s * 4, v) + wr64le(st, 24, rd64le(st, 24) + 1) in
  st + (_ & 0);

effect(mmap)
fn put_scan_step(st:int, i:int) -> int =
  rd64le(st, 24) != 0 ? st :
  u_ge(i, rd64le(st, 0)) != 0 ? st :
  let k = rd64le(st, 8) in
  let addr = rd64le(st, 16) in
  rd64le(st, 1600 + i * 8) == k ? (let _ = wr64le(st, 32, i) in st + (_ & 0)) :
  rd64le(st, 3648 + i * 8) == addr ? (let _ = wr64le(st, 24, 1) in st + (_ & 0)) : st;

effect(mmap)
fn get_scan_step(st:int, i:int) -> int =
  rd64le(st, 16) != 0 ? st :
  u_ge(i, rd64le(st, 0)) != 0 ? st :
  rd64le(st, 1600 + i * 8) == rd64le(st, 8) ?
    (let _ = wr64le(st, 16, 1) + wr64le(st, 24, rd64le(st, 3648 + i * 8)) in st + (_ & 0)) : st;

effect(mmap)
fn shift_step(st:int, j:int) -> int =
  let len = rd64le(st, 0) in
  let start = rd64le(st, 32) in
  (j <= start || u_ge(j, len) != 0) ? st :
  let _ = wr64le(st, 1600 + (j - 1) * 8, rd64le(st, 1600 + j * 8)) +
          wr64le(st, 3648 + (j - 1) * 8, rd64le(st, 3648 + j * 8)) in
  st + (_ & 0);

effect(mmap)
fn exec_cmd(out:int, st:int, cmd:int, a0:int, a1:int, a2:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) + wr64le(out, 24, 0) in
  let ob = out + (_z & 0) in
  cmd == 1 ? wr64le(ob, 8, 128) :
  cmd == 2 ? wr64le(ob, 8, page_slot(a0)) :
  cmd == 3 ? page_reset(st) :
  cmd == 4 ?
    (u_ge(a0, 128) != 0 ? wr64le(ob, 0, 1) :
     let _s = wr32le(st, 64 + a0 * 4, a1) in wr64le(ob, 8, a1 & 4294967295) + (_s & 0)) :
  cmd == 5 ?
    wr64le(ob, 8, rd32le(st, 64 + page_slot(a0) * 4)) :
  cmd == 6 ?
    (u_ge(a0, 128) != 0 ? wr64le(ob, 0, 1) :
     let _s = wr32le(st, 576 + a0 * 4, a1) + wr32le(st, 1088 + a0 * 4, a2) in wr64le(ob, 8, a0) + (_s & 0)) :
  cmd == 7 ?
    (u_gt(a0, 128) != 0 ? wr64le(ob, 0, 1) :
     let _0 = wr64le(st, 8, a0) + wr64le(st, 24, 0) in
     let _1 = iterate(apply_step, 128, st + (_0 & 0)) in
     wr64le(ob, 8, rd64le(_1, 24))) :
  cmd == 8 ? wr64le(st, 0, 0) :
  cmd == 9 ?
    (let _0 = wr64le(st, 8, a0) + wr64le(st, 16, a1) + wr64le(st, 24, 0) + wr64le(st, 32, 0 - 1) in
     let _1 = iterate(put_scan_step, 256, st + (_0 & 0)) in
     rd64le(_1, 24) != 0 ? wr64le(ob, 0, 2) :
     let found = rd64le(_1, 32) in
     found >= 0 ?
       (let _s = wr64le(st, 3648 + found * 8, a1) in
        let h = dir_order_hash(st + (_s & 0)) in
        wr64le(ob, 8, rd64le(st, 0)) + wr64le(ob, 16, h)) :
     let len = rd64le(st, 0) in
     u_ge(len, 256) != 0 ? wr64le(ob, 0, 1) :
     let _s = wr64le(st, 1600 + len * 8, a0) + wr64le(st, 3648 + len * 8, a1) + wr64le(st, 0, len + 1) in
     let h = dir_order_hash(st + (_s & 0)) in
     wr64le(ob, 8, len + 1) + wr64le(ob, 16, h)) :
  cmd == 10 ?
    (let _0 = wr64le(st, 8, a0) + wr64le(st, 16, 0) + wr64le(st, 24, 0) in
     let _1 = iterate(get_scan_step, 256, st + (_0 & 0)) in
     rd64le(_1, 16) == 0 ? wr64le(ob, 0, 3) :
     wr64le(ob, 8, rd64le(_1, 24))) :
  cmd == 11 ?
    (let _0 = wr64le(st, 8, a0) + wr64le(st, 16, 0 - 1) in
     let _1 = iterate(get_scan_step_idx, 256, st + (_0 & 0)) in
     let idx = rd64le(_1, 16) in
     idx < 0 ? wr64le(ob, 0, 3) :
     let _2 = wr64le(st, 32, idx) in
     let _3 = iterate(shift_step, 256, st + (_2 & 0)) in
     let nlen = rd64le(st + (_3 & 0), 0) - 1 in
     let _4 = wr64le(st + (_3 & 0), 0, nlen) in
     let h = dir_order_hash(st + (_4 & 0)) in
     wr64le(ob, 8, nlen) + wr64le(ob, 16, h)) :
  cmd == 12 ?
    (let h = dir_order_hash(st) in wr64le(ob, 8, rd64le(st, 0)) + wr64le(ob, 16, h)) :
  wr64le(ob, 0, 4);

effect(mmap)
fn get_scan_step_idx(st:int, i:int) -> int =
  rd64le(st, 16) >= 0 ? st :
  u_ge(i, rd64le(st, 0)) != 0 ? st :
  rd64le(st, 1600 + i * 8) == rd64le(st, 8) ? (let _ = wr64le(st, 16, i) in st + (_ & 0)) : st;

effect(mmap, write)
fn run_selftest(m:int) -> int =
  let out = m + 8192 in
  let st = m + 9000 in
  let box = m + 8500 in
  let _r = reset_state(st) in
  let _1 = exec_cmd(out, st + _r, 1, 0, 0, 0) in
  (rd64le(out + (_1 & 0), 0) != 0 || rd64le(out + (_1 & 0), 8) != 128) ? (let _ = wr_cstr(2, box, s_2(m)) in 1 + (_ & 0)) :
  let _2 = exec_cmd(out, st, 2, 0 - 1, 0, 0) in
  (rd64le(out + (_2 & 0), 0) != 0 || rd64le(out + (_2 & 0), 8) != 127) ? (let _ = wr_cstr(2, box, s_2(m)) in 2 + (_ & 0)) :
  let _3 = exec_cmd(out, st, 2, 0 - 128, 0, 0) in
  (rd64le(out + (_3 & 0), 0) != 0 || rd64le(out + (_3 & 0), 8) != 0) ? (let _ = wr_cstr(2, box, s_2(m)) in 3 + (_ & 0)) :
  let _4 = exec_cmd(out, st, 2, 0 - 129, 0, 0) in
  (rd64le(out + (_4 & 0), 0) != 0 || rd64le(out + (_4 & 0), 8) != 127) ? (let _ = wr_cstr(2, box, s_2(m)) in 4 + (_ & 0)) :
  let _5 = exec_cmd(out, st, 2, 9007199254740991, 0, 0) in
  (rd64le(out + (_5 & 0), 0) != 0 || rd64le(out + (_5 & 0), 8) != 127) ? (let _ = wr_cstr(2, box, s_2(m)) in 5 + (_ & 0)) :
  let _6 = exec_cmd(out, st, 2, 0 - 9007199254740991, 0, 0) in
  (rd64le(out + (_6 & 0), 0) != 0 || rd64le(out + (_6 & 0), 8) != 1) ? (let _ = wr_cstr(2, box, s_2(m)) in 6 + (_ & 0)) :
  let _7 = exec_cmd(out, st, 6, 0, 5, 4242) in
  let _8 = exec_cmd(out, st + (_7 & 0), 6, 1, 140, 9999) in
  let _9 = exec_cmd(out, st + (_8 & 0), 7, 2, 0, 0) in
  (rd64le(out + (_9 & 0), 0) != 0 || rd64le(out + (_9 & 0), 8) != 1) ? (let _ = wr_cstr(2, box, s_2(m)) in 9 + (_ & 0)) :
  let _10 = exec_cmd(out, st, 5, 0 - 123, 0, 0) in
  (rd64le(out + (_10 & 0), 0) != 0 || rd64le(out + (_10 & 0), 8) != 4242) ? (let _ = wr_cstr(2, box, s_2(m)) in 10 + (_ & 0)) :
  let _11 = exec_cmd(out, st, 7, 129, 0, 0) in
  rd64le(out + (_11 & 0), 0) != 1 ? (let _ = wr_cstr(2, box, s_2(m)) in 11 + (_ & 0)) :
  let _12 = exec_cmd(out, st, 9, 0 - 200, 4294967303, 0) in
  rd64le(out + (_12 & 0), 0) != 0 ? (let _ = wr_cstr(2, box, s_2(m)) in 12 + (_ & 0)) :
  let _13 = exec_cmd(out, st, 9, 1000000000000, 9007199254740991, 0) in
  rd64le(out + (_13 & 0), 0) != 0 ? (let _ = wr_cstr(2, box, s_2(m)) in 13 + (_ & 0)) :
  let _14 = exec_cmd(out, st, 9, 999, 4294967303, 0) in
  rd64le(out + (_14 & 0), 0) != 2 ? (let _ = wr_cstr(2, box, s_2(m)) in 14 + (_ & 0)) :
  let _15 = exec_cmd(out, st, 10, 1000000000000, 0, 0) in
  (rd64le(out + (_15 & 0), 0) != 0 || rd64le(out + (_15 & 0), 8) != 9007199254740991) ? (let _ = wr_cstr(2, box, s_2(m)) in 15 + (_ & 0)) :
  let _16 = exec_cmd(out, st, 11, 123456, 0, 0) in
  rd64le(out + (_16 & 0), 0) != 3 ? (let _ = wr_cstr(2, box, s_2(m)) in 16 + (_ & 0)) :
  let _17 = exec_cmd(out, st, 11, 0 - 200, 0, 0) in
  (rd64le(out + (_17 & 0), 0) != 0 || rd64le(out + (_17 & 0), 8) != 1) ? (let _ = wr_cstr(2, box, s_2(m)) in 17 + (_ & 0)) :
  let _18 = exec_cmd(out, st, 99, 0, 0, 0) in
  rd64le(out + (_18 & 0), 0) != 4 ? (let _ = wr_cstr(2, box, s_2(m)) in 18 + (_ & 0)) :
  (let _ = wr_cstr(1, box, s_1(m)) in _ & 0);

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
