// Pure-GS zero-libc port for phase41/native_storage_lifetime_core_harness

effect(mmap, write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap, read) fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr32le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b + (_1 & 0), off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b + (_2 & 0), off + 3, (v >> 24) & 255) in
  _3 & 0;

effect(mmap)
fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = wr32le(b, off, v) in
  let _1 = wr32le(b + (_0 & 0), off + 4, v >> 32) in
  _1 & 0;

effect(mmap)
fn wr16le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 8) & 255) in
  _1 & 0;

effect(mmap)
fn rd16le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64le(b:int, off:int) -> int =
  let lo = rd32le(b, off) in
  let hi = rd32le(b, off + 4) in
  lo | (hi << 32);

fn sext32(x:int) -> int =
  let v = x & 4294967295 in
  (v & 2147483648) != 0 ? (v - 4294967296) : v;

fn sext8(x:int) -> int =
  let v = x & 255 in
  (v & 128) != 0 ? (v - 256) : v;

fn u_gt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sa > sb ? 1 : 0) : (a > b ? 1 : 0);

fn u_lt(a:int, b:int) -> int = u_gt(b, a);
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;

effect(mmap)
fn strlen_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  buf_byte(p, i) == 0 ? (let _0 = wr64le(box, 8, 1) in let _1 = wr64le(box + (_0 & 0), 16, i) in box + (_1 & 0)) : box;

effect(mmap)
fn c_strlen(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) in
  let _1 = wr64le(box + (_0 & 0), 8, 0) in
  let _2 = wr64le(box + (_1 & 0), 16, 0) in
  let _3 = iterate(strlen_step, 4096, box + (_2 & 0)) in
  rd64le(box + (_3 & 0), 16);

effect(mmap)
fn streq_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let a = rd64le(box, 0) in
  let b = rd64le(box, 8) in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? (let _0 = wr64le(box, 16, 1) in let _1 = wr64le(box + (_0 & 0), 24, 0) in box + (_1 & 0)) :
  ca == 0 ? (let _0 = wr64le(box, 16, 1) in let _1 = wr64le(box + (_0 & 0), 24, 1) in box + (_1 & 0)) : box;

effect(mmap)
fn c_streq(box:int, a:int, b:int) -> int =
  let _0 = wr64le(box, 0, a) in
  let _1 = wr64le(box + (_0 & 0), 8, b) in
  let _2 = wr64le(box + (_1 & 0), 16, 0) in
  let _3 = wr64le(box + (_2 & 0), 24, 0) in
  let _4 = iterate(streq_step, 4096, box + (_3 & 0)) in
  rd64le(box + (_4 & 0), 24);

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
  tot >= cap ? (let _0 = wr64le(rctx, 24, 1) in rctx + (_0 & 0)) :
  let n = fx_read(0, buf + tot, cap - tot) in
  n <= 0 ? (let _0 = wr64le(rctx, 24, 1) in rctx + (_0 & 0)) :
  (let _0 = wr64le(rctx, 16, tot + n) in rctx + (_0 & 0));

effect(mmap, read)
fn read_all_stdin(rctx:int, buf:int, cap:int) -> int =
  let _0 = wr64le(rctx, 0, buf) in
  let _1 = wr64le(rctx + (_0 & 0), 8, cap) in
  let _2 = wr64le(rctx + (_1 & 0), 16, 0) in
  let _3 = wr64le(rctx + (_2 & 0), 24, 0) in
  let _4 = iterate(read_all_step, 128, rctx + (_3 & 0)) in
  rd64le(rctx + (_4 & 0), 16);

effect(mmap)
fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap)
fn argc_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _0 = wr64le(box, 0, i) in let _1 = wr64le(box + (_0 & 0), 8, 1) in box + (_1 & 0)) : box;

effect(mmap)
fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 0) in
  let _1 = wr64le(box + (_0 & 0), 8, 0) in
  let _2 = iterate(argc_step, 128, box + (_1 & 0)) in
  rd64le(box + (_2 & 0), 0);

effect(mmap, write)
fn emit_resp32(out:int, rc:int, o0:int, o1:int, o2:int) -> int =
  let _0 = wr64le(out, 0, rc) in
  let _1 = wr64le(out + (_0 & 0), 8, o0) in
  let _2 = wr64le(out + (_1 & 0), 16, o1) in
  let _3 = wr64le(out + (_2 & 0), 24, o2) in
  fx_write(1, out + (_3 & 0), 32);

effect(mmap, write)
fn emit_resp40(out:int, rc:int, o0:int, o1:int, o2:int, o3:int) -> int =
  let _0 = wr64le(out, 0, rc) in
  let _1 = wr64le(out + (_0 & 0), 8, o0) in
  let _2 = wr64le(out + (_1 & 0), 16, o1) in
  let _3 = wr64le(out + (_2 & 0), 24, o2) in
  let _4 = wr64le(out + (_3 & 0), 32, o3) in
  fx_write(1, out + (_4 & 0), 40);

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

fn fnv32_byte(h:int, b:int) -> int =
  ((h ^ (b & 255)) * 16777619) & 4294967295;

fn mix64(x0:int) -> int =
  let x1 = x0 ^ ((x0 >> 30) & 17179869183) in
  let x2 = x1 * (0 - 4658895280553007687) in
  let x3 = x2 ^ ((x2 >> 27) & 137438953471) in
  let x4 = x3 * (0 - 7723592293110705685) in
  x4 ^ ((x4 >> 31) & 8589934591);

// Layout (mmap 16384):
// 0..31: box, 32..63: rctx, 64..103: out, 128..4223: g_in (4096)
// 4352..: scalars: +0 g_align, +8 g_cap, +16 g_byte_len, +24 g_life_align, +32 g_life_cap, +40 g_obj_count
// 4480..5247: g_live[32] (24B: +0 in_use, +8 off, +16 size)
// 5376..6399: g_objs[32] (32B: +0 bytes, +8 start, +16 end, +24 off)
// 6400..: scratch: +0 rc, +8 o0, +16 o1, +24 o2, +32 o3, +40 n, +48 ok, +56 off, +64 sz, +72 best, +80 slot, +88 sep, +96 req, +104 pairs, +112 peak, +120 live_here, +128 idx, +136 err

fn blk_off(i:int) -> int = 4480 + i * 24;
fn obj_off(i:int) -> int = 5376 + i * 32;

fn align_up(n:int, a:int) -> int =
  let rem = n % a in
  rem == 0 ? n : (n + (a - rem));

effect(mmap)
fn rst_blk(st:int, i:int) -> int =
  let o = blk_off(i) in
  let _0 = wr64le(st, o, 0) in
  let _1 = wr64le(st + (_0 & 0), o + 8, 0) in
  let _2 = wr64le(st + (_1 & 0), o + 16, 0) in
  st + (_2 & 0);

effect(mmap)
fn arena_init(st:int, al:int, cap:int) -> int =
  let _0 = wr64le(st, 4352, al) in
  let _1 = wr64le(st + (_0 & 0), 4360, cap) in
  let _2 = wr64le(st + (_1 & 0), 4368, 0) in
  let _3 = iterate(rst_blk, 32, st + (_2 & 0)) in
  _3 & 0;

effect(mmap)
fn live_cnt_step(st:int, i:int) -> int =
  rd64le(st, blk_off(i)) != 0 ? (let _0 = wr64le(st, 6480, rd64le(st, 6480) + 1) in st + (_0 & 0)) : st;

effect(mmap)
fn live_count(st:int) -> int =
  let _0 = wr64le(st, 6480, 0) in
  let _1 = iterate(live_cnt_step, 32, st + (_0 & 0)) in
  rd64le(st + (_1 & 0), 6480);

effect(mmap)
fn ifree_step(st:int, i:int) -> int =
  rd64le(st, 6448) == 0 ? st :
  let o = blk_off(i) in
  rd64le(st, o) == 0 ? st :
  let a = rd64le(st, o + 8) in
  let b = a + rd64le(st, o + 16) in
  let off = rd64le(st, 6456) in
  let sz = rd64le(st, 6464) in
  (u_lt(off, b) != 0 && u_lt(a, off + sz) != 0) ? (let _0 = wr64le(st, 6448, 0) in st + (_0 & 0)) : st;

effect(mmap)
fn interval_free(st:int, off:int, sz:int) -> int =
  u_gt(off + sz, rd64le(st, 4360)) != 0 ? 0 :
  let _0 = wr64le(st, 6448, 1) in
  let _1 = wr64le(st + (_0 & 0), 6456, off) in
  let _2 = wr64le(st + (_1 & 0), 6464, sz) in
  let _3 = iterate(ifree_step, 32, st + (_2 & 0)) in
  rd64le(st + (_3 & 0), 6448);

effect(mmap)
fn best_step(st:int, i:int) -> int =
  let o = blk_off(i) in
  rd64le(st, o) == 0 ? st :
  let cand = align_up(rd64le(st, o + 8) + rd64le(st, o + 16), rd64le(st, 4352)) in
  let best = rd64le(st, 6472) in
  let cap = rd64le(st, 4360) in
  let sz = rd64le(st, 6464) in
  (u_lt(cand, best) != 0 && u_le(cand, cap - sz) != 0 && interval_free(st, cand, sz) != 0) ?
    (let _0 = wr64le(st, 6472, cand) in st + (_0 & 0)) : st;

effect(mmap)
fn free_slot_step(st:int, i:int) -> int =
  rd64le(st, 6480) >= 0 ? st :
  rd64le(st, blk_off(i)) == 0 ? (let _0 = wr64le(st, 6480, i) in st + (_0 & 0)) : st;

effect(mmap)
fn find_blk_free_step(st:int, i:int) -> int =
  rd64le(st, 6480) >= 0 ? st :
  let o = blk_off(i) in
  (rd64le(st, o) != 0 && rd64le(st, o + 8) == rd64le(st, 6456) && rd64le(st, o + 16) == rd64le(st, 6464)) ?
    (let _0 = wr64le(st, 6480, i) in st + (_0 & 0)) : st;

effect(mmap)
fn peak_step(st:int, k:int) -> int =
  k >= rd64le(st, 4392) ? st :
  let ko = obj_off(k) in
  let io = obj_off(rd64le(st, 6528)) in
  let is_s = rd64le(st, io + 8) in
  (u_le(rd64le(st, ko + 8), is_s) != 0 && u_lt(is_s, rd64le(st, ko + 16)) != 0) ?
    (let _0 = wr64le(st, 6520, rd64le(st, 6520) + align_up(rd64le(st, ko), rd64le(st, 4376))) in st + (_0 & 0)) : st;

effect(mmap)
fn pair_step(st:int, j:int) -> int =
  let i = rd64le(st, 6528) in
  (rd64le(st, 6536) != 0 || j >= i) ? st :
  let io = obj_off(i) in
  let jo = obj_off(j) in
  (u_lt(rd64le(st, io + 8), rd64le(st, jo + 16)) != 0 && u_lt(rd64le(st, jo + 8), rd64le(st, io + 16)) != 0) ?
    (let _p = wr64le(st, 6504, rd64le(st, 6504) + 1) in
     let al = rd64le(st, 4376) in
     let a0 = rd64le(st, io + 24) in
     let a1 = a0 + align_up(rd64le(st, io), al) in
     let b0 = rd64le(st, jo + 24) in
     let b1 = b0 + align_up(rd64le(st, jo), al) in
     (u_lt(a0, b1) != 0 && u_lt(b0, a1) != 0) ?
       (let _e = wr64le(st + (_p & 0), 6536, 5) in st + (_e & 0)) : st + (_p & 0)) : st;

effect(mmap)
fn life_step(st:int, i:int) -> int =
  (rd64le(st, 6536) != 0 || i >= rd64le(st, 4392)) ? st :
  let io = obj_off(i) in
  let al = rd64le(st, 4376) in
  let cap = rd64le(st, 4384) in
  let sz = align_up(rd64le(st, io), al) in
  let off = rd64le(st, io + 24) in
  (off % al) != 0 ? (let _0 = wr64le(st, 6536, 4) in st + (_0 & 0)) :
  u_gt(off + sz, cap) != 0 ? (let _0 = wr64le(st, 6536, 2) in st + (_0 & 0)) :
  let _0 = wr64le(st, 6488, rd64le(st, 6488) + sz) in
  let _1 = u_gt(off + sz, rd64le(st, 6496)) != 0 ? wr64le(st + (_0 & 0), 6496, off + sz) : _0 in
  let _2 = wr64le(st + (_1 & 0), 6520, 0) in
  let _3 = wr64le(st + (_2 & 0), 6528, i) in
  let _4 = iterate(peak_step, 32, st + (_3 & 0)) in
  let lh = rd64le(st + (_4 & 0), 6520) in
  let _5 = u_gt(lh, rd64le(st, 6512)) != 0 ? wr64le(st, 6512, lh) : 0 in
  let _6 = iterate(pair_step, 32, st + (_5 & 0)) in
  st + (_6 & 0);

effect(mmap)
fn set_res(st:int, rc:int, o0:int, o1:int, o2:int, o3:int) -> int =
  let _0 = wr64le(st, 6400, rc) in
  let _1 = wr64le(st + (_0 & 0), 6408, o0) in
  let _2 = wr64le(st + (_1 & 0), 6416, o1) in
  let _3 = wr64le(st + (_2 & 0), 6424, o2) in
  let _4 = wr64le(st + (_3 & 0), 6432, o3) in
  rc + (_4 & 0);

effect(mmap)
fn exec_cmd(st:int, cmd:int, a0:int, a1:int, a2:int, a3:int) -> int =
  let _z = set_res(st, 0, 0, 0, 0, 0) in
  let s = st + (_z & 0) in
  cmd == 1 ?
    ((a0 == 0 || a1 == 0) ? set_res(s, 1, 0, 0, 0, 0) :
     let _r = arena_init(s, a0, a1) in
     set_res(s + (_r & 0), 0, a0, a1, 0, 0)) :
  cmd == 2 ?
    (let al = rd64le(s, 4352) in
     let cap = rd64le(s, 4360) in
     (a0 == 0 || al == 0) ? set_res(s, 1, 0, 0, rd64le(s, 4368), live_count(s)) :
     let sz = align_up(a0, al) in
     u_gt(sz, cap) != 0 ? set_res(s, 2, 0, 0, rd64le(s, 4368), live_count(s)) :
     let b0 = interval_free(s, 0, sz) != 0 ? 0 : (cap + 1) in
     let _0 = wr64le(s, 6464, sz) in
     let _1 = wr64le(s + (_0 & 0), 6472, b0) in
     let _2 = iterate(best_step, 32, s + (_1 & 0)) in
     let best = rd64le(s + (_2 & 0), 6472) in
     u_gt(best, cap) != 0 ? set_res(s, 2, 0, 0, rd64le(s, 4368), live_count(s)) :
     let _f0 = wr64le(s, 6480, 0 - 1) in
     let _f1 = iterate(free_slot_step, 32, s + (_f0 & 0)) in
     let slot = rd64le(s + (_f1 & 0), 6480) in
     slot < 0 ? set_res(s, 6, 0, 0, rd64le(s, 4368), live_count(s)) :
     let o = blk_off(slot) in
     let _w0 = wr64le(s, o, 1) in
     let _w1 = wr64le(s + (_w0 & 0), o + 8, best) in
     let _w2 = wr64le(s + (_w1 & 0), o + 16, sz) in
     let _w3 = u_gt(best + sz, rd64le(s, 4368)) != 0 ? wr64le(s + (_w2 & 0), 4368, best + sz) : _w2 in
     let s2 = s + (_w3 & 0) in
     set_res(s2, 0, best, sz, rd64le(s2, 4368), live_count(s2))) :
  cmd == 3 ?
    (let al = rd64le(s, 4352) in
     (a1 == 0 || al == 0) ? set_res(s, 1, rd64le(s, 4368), live_count(s), 0, 0) :
     let sz = align_up(a1, al) in
     let _f0 = wr64le(s, 6456, a0) in
     let _f1 = wr64le(s + (_f0 & 0), 6464, sz) in
     let _f2 = wr64le(s + (_f1 & 0), 6480, 0 - 1) in
     let _f3 = iterate(find_blk_free_step, 32, s + (_f2 & 0)) in
     let idx = rd64le(s + (_f3 & 0), 6480) in
     idx < 0 ? set_res(s, 3, rd64le(s, 4368), live_count(s), 0, 0) :
     let o = blk_off(idx) in
     let _w0 = wr64le(s, o, 0) in
     let _w1 = wr64le(s + (_w0 & 0), o + 8, 0) in
     let _w2 = wr64le(s + (_w1 & 0), o + 16, 0) in
     let s2 = s + (_w2 & 0) in
     set_res(s2, 0, rd64le(s2, 4368), live_count(s2), 0, 0)) :
  cmd == 4 ?
    set_res(s, 0, rd64le(s, 4368), live_count(s), rd64le(s, 4360), rd64le(s, 4352)) :
  cmd == 5 ?
    ((a0 == 0 || a1 == 0) ? set_res(s, 1, 0, 0, 0, 0) :
     let _0 = wr64le(s, 4376, a0) in
     let _1 = wr64le(s + (_0 & 0), 4384, a1) in
     let _2 = wr64le(s + (_1 & 0), 4392, 0) in
     set_res(s + (_2 & 0), 0, a0, a1, 0, 0)) :
  cmd == 6 ?
    ((a0 == 0 || u_le(a2, a1) != 0 || rd64le(s, 4376) == 0) ? set_res(s, 1, 0, 0, 0, 0) :
     let cnt = rd64le(s, 4392) in
     cnt >= 32 ? set_res(s, 6, 0, 0, 0, 0) :
     let o = obj_off(cnt) in
     let _0 = wr64le(s, o + 0, a0) in
     let _1 = wr64le(s + (_0 & 0), o + 8, a1) in
     let _2 = wr64le(s + (_1 & 0), o + 16, a2) in
     let _3 = wr64le(s + (_2 & 0), o + 24, a3) in
     let _4 = wr64le(s + (_3 & 0), 4392, cnt + 1) in
     set_res(s + (_4 & 0), 0, cnt + 1, 0, 0, 0)) :
  cmd == 7 ?
    (rd64le(s, 4376) == 0 ? set_res(s, 1, 0, 0, 0, 0) :
     let _0 = wr64le(s, 6488, 0) in
     let _1 = wr64le(s + (_0 & 0), 6496, 0) in
     let _2 = wr64le(s + (_1 & 0), 6504, 0) in
     let _3 = wr64le(s + (_2 & 0), 6512, 0) in
     let _4 = wr64le(s + (_3 & 0), 6536, 0) in
     let _5 = iterate(life_step, 32, s + (_4 & 0)) in
     let s2 = s + (_5 & 0) in
     let rc = rd64le(s2, 6536) in
     rc != 0 ? set_res(s2, rc, 0, 0, 0, 0) :
     set_res(s2, 0, rd64le(s2, 6512), rd64le(s2, 6496), rd64le(s2, 6488), rd64le(s2, 6504))) :
  set_res(s, 7, 0, 0, 0, 0);

effect(mmap, write)
fn run_selftest(st:int) -> int =
  let _0 = exec_cmd(st, 1, 16, 128, 0, 0) in
  let st = st + (_0 & 0) in
  let _1 = exec_cmd(st + (_0 & 0), 2, 17, 0, 0, 0) in
  let st = st + (_1 & 0) in
  (rd64le(st + (_1 & 0), 6400) != 0 || rd64le(st, 6408) != 0 || rd64le(st, 6416) != 32) ? 1 :
  let _2 = exec_cmd(st, 2, 16, 0, 0, 0) in
  let st = st + (_2 & 0) in
  (rd64le(st, 6400) != 0 || rd64le(st, 6408) != 32) ? 2 :
  let _3 = exec_cmd(st, 2, 16, 0, 0, 0) in
  let st = st + (_3 & 0) in
  (rd64le(st, 6400) != 0 || rd64le(st, 6408) != 48) ? 3 :
  let _f1 = exec_cmd(st, 3, 32, 16, 0, 0) in
  let st = st + (_f1 & 0) in
  let _f2 = exec_cmd(st + (_f1 & 0), 3, 48, 16, 0, 0) in
  let st = st + (_f2 & 0) in
  let _4 = exec_cmd(st + (_f2 & 0), 2, 80, 0, 0, 0) in
  let st = st + (_4 & 0) in
  (rd64le(st + (_4 & 0), 6400) != 0 || rd64le(st, 6408) != 32 || rd64le(st, 6424) != 112) ? 4 :
  let _5 = exec_cmd(st, 3, 32, 16, 0, 0) in
  let st = st + (_5 & 0) in
  rd64le(st, 6400) != 3 ? 5 :
  let _6a = exec_cmd(st, 3, 32, 80, 0, 0) in
  let st = st + (_6a & 0) in
  let _6b = exec_cmd(st + (_6a & 0), 3, 32, 80, 0, 0) in
  let st = st + (_6b & 0) in
  rd64le(st + (_6b & 0), 6400) != 3 ? 6 :
  let _7a = exec_cmd(st, 5, 16, 48, 0, 0) in
  let st = st + (_7a & 0) in
  let _7b = exec_cmd(st + (_7a & 0), 6, 32, 0, 4, 0) in
  let st = st + (_7b & 0) in
  let _7c = exec_cmd(st + (_7b & 0), 6, 16, 2, 5, 32) in
  let st = st + (_7c & 0) in
  let _7d = exec_cmd(st + (_7c & 0), 6, 32, 5, 8, 0) in
  let st = st + (_7d & 0) in
  let _7e = exec_cmd(st + (_7d & 0), 7, 0, 0, 0, 0) in
  let st = st + (_7e & 0) in
  (rd64le(st + (_7e & 0), 6400) != 0 || rd64le(st, 6408) != 48 || rd64le(st, 6416) != 48 || rd64le(st, 6424) != 80 || rd64le(st, 6432) != 1) ? 7 :
  let _8a = exec_cmd(st, 5, 16, 48, 0, 0) in
  let st = st + (_8a & 0) in
  let _8b = exec_cmd(st + (_8a & 0), 6, 32, 0, 4, 0) in
  let st = st + (_8b & 0) in
  let _8c = exec_cmd(st + (_8b & 0), 6, 16, 2, 5, 0) in
  let st = st + (_8c & 0) in
  let _8d = exec_cmd(st + (_8c & 0), 7, 0, 0, 0, 0) in
  let st = st + (_8d & 0) in
  rd64le(st + (_8d & 0), 6400) != 5 ? 8 :
  let _w = wr_cstr(1, st, (st + 16384)) in
  _w & 0;

effect(mmap, write)
fn frame_step(st:int, i:int) -> int =
  let n = rd64le(st, 6440) in
  let off = i * 40 in
  off >= n ? st :
  let cmd = rd64le(st, 128 + off) in
  let a0 = rd64le(st, 128 + off + 8) in
  let a1 = rd64le(st, 128 + off + 16) in
  let a2 = rd64le(st, 128 + off + 24) in
  let a3 = rd64le(st, 128 + off + 32) in
  let _e = exec_cmd(st, cmd, a0, a1, a2, a3) in
  let s = st + (_e & 0) in
  let _w = emit_resp40(s + 64, rd64le(s, 6400), rd64le(s, 6408), rd64le(s, 6416), rd64le(s, 6424), rd64le(s, 6432)) in
  s + (_w & 0);

effect(mmap)
fn init_lit_0(st:int) -> int =
  let _b0 = buf_set_byte(st, 16384, 83) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16385, 69) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16386, 76) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16387, 70) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16388, 84) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16389, 69) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16390, 83) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16391, 84) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16392, 95) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16393, 80) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16394, 65) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16395, 83) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16396, 83) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16397, 32) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16398, 115) in
  let _b15 = buf_set_byte(st + (_b14 & 0), 16399, 116) in
  let _b16 = buf_set_byte(st + (_b15 & 0), 16400, 111) in
  let _b17 = buf_set_byte(st + (_b16 & 0), 16401, 114) in
  let _b18 = buf_set_byte(st + (_b17 & 0), 16402, 97) in
  let _b19 = buf_set_byte(st + (_b18 & 0), 16403, 103) in
  let _b20 = buf_set_byte(st + (_b19 & 0), 16404, 101) in
  let _b21 = buf_set_byte(st + (_b20 & 0), 16405, 95) in
  let _b22 = buf_set_byte(st + (_b21 & 0), 16406, 108) in
  let _b23 = buf_set_byte(st + (_b22 & 0), 16407, 105) in
  let _b24 = buf_set_byte(st + (_b23 & 0), 16408, 102) in
  let _b25 = buf_set_byte(st + (_b24 & 0), 16409, 101) in
  let _b26 = buf_set_byte(st + (_b25 & 0), 16410, 116) in
  let _b27 = buf_set_byte(st + (_b26 & 0), 16411, 105) in
  let _b28 = buf_set_byte(st + (_b27 & 0), 16412, 109) in
  let _b29 = buf_set_byte(st + (_b28 & 0), 16413, 101) in
  let _b30 = buf_set_byte(st + (_b29 & 0), 16414, 61) in
  let _b31 = buf_set_byte(st + (_b30 & 0), 16415, 56) in
  let _b32 = buf_set_byte(st + (_b31 & 0), 16416, 47) in
  let _b33 = buf_set_byte(st + (_b32 & 0), 16417, 56) in
  let _b34 = buf_set_byte(st + (_b33 & 0), 16418, 10) in
  let _b35 = buf_set_byte(st + (_b34 & 0), 16419, 0) in
  st + (_b35 & 0) & 0;

effect(mmap)
fn init_lit_1(st:int) -> int =
  let _b0 = buf_set_byte(st, 16424, 45) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16425, 45) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16426, 115) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16427, 101) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16428, 108) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16429, 102) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16430, 116) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16431, 101) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16432, 115) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16433, 116) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16434, 0) in
  st + (_b10 & 0) & 0;

effect(mmap)
fn init_lit_2(st:int) -> int =
  let _b0 = buf_set_byte(st, 16440, 83) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16441, 69) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16442, 76) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16443, 70) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16444, 84) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16445, 69) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16446, 83) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16447, 84) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16448, 95) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16449, 70) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16450, 65) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16451, 73) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16452, 76) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16453, 10) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16454, 0) in
  st + (_b14 & 0) & 0;

effect(mmap)
fn init_lit_3(st:int) -> int =
  let _b0 = buf_set_byte(st, 16456, 66) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16457, 65) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16458, 68) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16459, 95) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16460, 73) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16461, 78) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16462, 80) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16463, 85) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16464, 84) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16465, 95) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16466, 76) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16467, 69) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16468, 78) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16469, 10) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16470, 0) in
  st + (_b14 & 0) & 0;

effect(mmap)
fn init_lits(st:int) -> int =
  let _l0 = init_lit_0(st) in
  let _l1 = init_lit_1(st + (_l0 & 0)) in
  let _l2 = init_lit_2(st + (_l1 & 0)) in
  let _l3 = init_lit_3(st + (_l2 & 0)) in
  st + (_l3 & 0) & 0;

effect(mmap, read, write)
fn main() -> int =
  let st0 = sys_mmap_rw(24576) in
  let _li = init_lits(st0) in
  let st = st0 + (_li & 0) in
  let argc = count_argc(st) in
  (argc >= 2 && c_streq(st, argv_ptr(st, 1), (st + 16424)) != 0) ?
    (let sr = run_selftest(st) in
     sr != 0 ? (let _w = wr_cstr(2, st, (st + 16440)) in sr + (_w & 0)) : 0) :
  let n = read_all_stdin(st + 32, st + 128, 4096) in
  (n % 40) != 0 ? (let _w = wr_cstr(2, st, (st + 16456)) in 4 + (_w & 0)) :
  let _r = arena_init(st, 16, 128) in
  let _l0 = wr64le(st + (_r & 0), 4376, 16) in
  let _l1 = wr64le(st + (_l0 & 0), 4384, 48) in
  let _l2 = wr64le(st + (_l1 & 0), 4392, 0) in
  let _n = wr64le(st + (_l2 & 0), 6440, n) in
  let _d = iterate(frame_step, 103, st + (_n & 0)) in
  _d & 0;
