// Pure-GS zero-libc port for phase13/native_relation_inc_core_harness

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
// 0..31: box, 32..63: rctx, 64..103: out, 128..1151: g_in (1024)
// 1280..1919: g_orders[16] (40B: +0 id, +8 cust, +16 rev, +24 completed, +32 active)
// 2048..3071: g_exps[32] (32B: +0 id, +8 order_id, +16 amount, +24 active)
// 3200..3327: g_memo[8] (16B: +0 profit, +8 mult)
// 3400..: scalars/scratch: +0 g_patches, +8 o0, +16 o1, +24 o2, +32 n, +40 found, +48 target, +56 sum, +64 cust, +72 fp, +80 fm

fn ord_off(i:int) -> int = 1280 + i * 40;
fn exp_off(i:int) -> int = 2048 + i * 32;
fn memo_off(i:int) -> int = 3200 + i * 16;

fn unpack_rev_s56(a2:int) -> int =
  let raw = a2 & 72057594037927935 in
  (raw & 36028797018963968) != 0 ? (raw | (0 - 72057594037927936)) : raw;

fn pack_ord(rev:int, comp:int) -> int =
  (rev & 72057594037927935) | (comp != 0 ? 72057594037927936 : 0);

effect(mmap)
fn rst_ord(st:int, i:int) -> int =
  let _0 = wr64le(st, ord_off(i) + 32, 0) in st + (_0 & 0);

effect(mmap)
fn rst_exp(st:int, i:int) -> int =
  let _0 = wr64le(st, exp_off(i) + 24, 0) in st + (_0 & 0);

effect(mmap)
fn rst_memo(st:int, i:int) -> int =
  let _0 = wr64le(st, memo_off(i), 0) in
  let _1 = wr64le(st + (_0 & 0), memo_off(i) + 8, 0) in
  st + (_1 & 0);

effect(mmap)
fn reset_state(st:int) -> int =
  let _0 = wr64le(st, 3400, 0) in
  let _1 = iterate(rst_ord, 16, st + (_0 & 0)) in
  let _2 = iterate(rst_exp, 32, st + (_1 & 0)) in
  let _3 = iterate(rst_memo, 8, st + (_2 & 0)) in
  _3 & 0;

effect(mmap)
fn find_ord_step(st:int, i:int) -> int =
  rd64le(st, 3440) >= 0 ? st :
  let o = ord_off(i) in
  (rd64le(st, o + 32) != 0 && rd64le(st, o) == rd64le(st, 3448)) ?
    (let _0 = wr64le(st, 3440, i) in st + (_0 & 0)) : st;

effect(mmap)
fn find_order(st:int, id:int) -> int =
  let _0 = wr64le(st, 3440, 0 - 1) in
  let _1 = wr64le(st + (_0 & 0), 3448, id) in
  let _2 = iterate(find_ord_step, 16, st + (_1 & 0)) in
  rd64le(st + (_2 & 0), 3440);

effect(mmap)
fn free_ord_step(st:int, i:int) -> int =
  rd64le(st, 3440) >= 0 ? st :
  rd64le(st, ord_off(i) + 32) == 0 ? (let _0 = wr64le(st, 3440, i) in st + (_0 & 0)) : st;

effect(mmap)
fn find_exp_step(st:int, i:int) -> int =
  rd64le(st, 3440) >= 0 ? st :
  let o = exp_off(i) in
  (rd64le(st, o + 24) != 0 && rd64le(st, o) == rd64le(st, 3448)) ?
    (let _0 = wr64le(st, 3440, i) in st + (_0 & 0)) : st;

effect(mmap)
fn find_exp(st:int, id:int) -> int =
  let _0 = wr64le(st, 3440, 0 - 1) in
  let _1 = wr64le(st + (_0 & 0), 3448, id) in
  let _2 = iterate(find_exp_step, 32, st + (_1 & 0)) in
  rd64le(st + (_2 & 0), 3440);

effect(mmap)
fn free_exp_step(st:int, i:int) -> int =
  rd64le(st, 3440) >= 0 ? st :
  rd64le(st, exp_off(i) + 24) == 0 ? (let _0 = wr64le(st, 3440, i) in st + (_0 & 0)) : st;

effect(mmap)
fn sum_exp_step(st:int, i:int) -> int =
  let o = exp_off(i) in
  (rd64le(st, o + 24) != 0 && rd64le(st, o + 8) == rd64le(st, 3448)) ?
    (let _0 = wr64le(st, 3456, rd64le(st, 3456) + rd64le(st, o + 16)) in st + (_0 & 0)) : st;

effect(mmap)
fn sum_exp_for_order(st:int, oid:int) -> int =
  let _0 = wr64le(st, 3456, 0) in
  let _1 = wr64le(st + (_0 & 0), 3448, oid) in
  let _2 = iterate(sum_exp_step, 32, st + (_1 & 0)) in
  rd64le(st + (_2 & 0), 3456);

effect(mmap)
fn apply_memo_delta(st:int, cust:int, dp:int, dm:int) -> int =
  u_ge(cust, 8) != 0 ? 0 :
  let mo = memo_off(cust) in
  let _0 = wr64le(st, mo, rd64le(st, mo) + dp) in
  let _1 = wr64le(st + (_0 & 0), mo + 8, rd64le(st, mo + 8) + dm) in
  let _2 = wr64le(st + (_1 & 0), 3400, rd64le(st, 3400) + 1) in
  _2 & 0;

effect(mmap)
fn full_recompute_step(st:int, i:int) -> int =
  let o = ord_off(i) in
  (rd64le(st, o + 32) == 0 || rd64le(st, o + 24) == 0 || rd64le(st, o + 8) != rd64le(st, 3464)) ? st :
  let es = sum_exp_for_order(st, rd64le(st, o)) in
  let _0 = wr64le(st + (es & 0), 3472, rd64le(st, 3472) + (rd64le(st, o + 16) - es)) in
  let _1 = wr64le(st + (_0 & 0), 3480, rd64le(st, 3480) + 1) in
  st + (_1 & 0);

effect(mmap)
fn set_out(st:int, rc:int, o0:int, o1:int, o2:int) -> int =
  let _0 = wr64le(st, 3408, o0) in
  let _1 = wr64le(st + (_0 & 0), 3416, o1) in
  let _2 = wr64le(st + (_1 & 0), 3424, o2) in
  rc + (_2 & 0);

effect(mmap)
fn exec_cmd(st:int, op:int, a0:int, a1:int, a2:int) -> int =
  let _z = set_out(st, 0, 0, 0, 0) in
  let s = st + (_z & 0) in
  op == 1 ?
    (let comp = (a2 >> 56) & 1 in
     let rev = unpack_rev_s56(a2) in
     u_ge(a1, 8) != 0 ? 2 :
     let idx = find_order(s, a0) in
     let esum = sum_exp_for_order(s, a0) in
     let _u = idx >= 0 ?
       (let o = ord_off(idx) in
        let _d = rd64le(s, o + 24) != 0 ? apply_memo_delta(s, rd64le(s, o + 8), 0 - (rd64le(s, o + 16) - esum), 0 - 1) : 0 in
        let _0 = wr64le(s + (_d & 0), o + 8, a1) in
        let _1 = wr64le(s + (_0 & 0), o + 16, rev) in
        wr64le(s + (_1 & 0), o + 24, comp)) :
       (let _f0 = wr64le(s, 3440, 0 - 1) in
        let _f1 = iterate(free_ord_step, 16, s + (_f0 & 0)) in
        let fi = rd64le(s + (_f1 & 0), 3440) in
        fi < 0 ? (0 - 1) :
        let o = ord_off(fi) in
        let _0 = wr64le(s, o + 0, a0) in
        let _1 = wr64le(s + (_0 & 0), o + 8, a1) in
        let _2 = wr64le(s + (_1 & 0), o + 16, rev) in
        let _3 = wr64le(s + (_2 & 0), o + 24, comp) in
        wr64le(s + (_3 & 0), o + 32, 1)) in
     _u < 0 ? 2 :
     let _a = comp != 0 ? apply_memo_delta(s + (_u & 0), a1, rev - esum, 1) : _u in
     let s2 = s + (_a & 0) in
     set_out(s2, 0, rd64le(s2, 3400), rd64le(s2, memo_off(a1) + 8), rd64le(s2, memo_off(a1)))) :
  op == 2 ?
    (let idx = find_order(s, a0) in
     idx < 0 ? 1 :
     let o = ord_off(idx) in
     let _d = rd64le(s, o + 24) != 0 ?
       (let es = sum_exp_for_order(s, a0) in
        apply_memo_delta(s + (es & 0), rd64le(s, o + 8), 0 - (rd64le(s, o + 16) - es), 0 - 1)) : 0 in
     let _z2 = wr64le(s + (_d & 0), o + 32, 0) in
     set_out(s + (_z2 & 0), 0, rd64le(s + (_z2 & 0), 3400), 0, 0)) :
  op == 3 ?
    (let idx = find_exp(s, a0) in
     let _u = idx >= 0 ?
       (let eo = exp_off(idx) in
        let old_o = find_order(s, rd64le(s, eo + 8)) in
        let _d = (old_o >= 0 && rd64le(s, ord_off(old_o) + 24) != 0) ?
          apply_memo_delta(s, rd64le(s, ord_off(old_o) + 8), rd64le(s, eo + 16), 0) : 0 in
        let _0 = wr64le(s + (_d & 0), eo + 8, a1) in
        wr64le(s + (_0 & 0), eo + 16, a2)) :
       (let _f0 = wr64le(s, 3440, 0 - 1) in
        let _f1 = iterate(free_exp_step, 32, s + (_f0 & 0)) in
        let fi = rd64le(s + (_f1 & 0), 3440) in
        fi < 0 ? (0 - 1) :
        let eo = exp_off(fi) in
        let _0 = wr64le(s, eo + 0, a0) in
        let _1 = wr64le(s + (_0 & 0), eo + 8, a1) in
        let _2 = wr64le(s + (_1 & 0), eo + 16, a2) in
        wr64le(s + (_2 & 0), eo + 24, 1)) in
     _u < 0 ? 2 :
     let new_o = find_order(s + (_u & 0), a1) in
     let _a = (new_o >= 0 && rd64le(s, ord_off(new_o) + 24) != 0) ?
       apply_memo_delta(s, rd64le(s, ord_off(new_o) + 8), 0 - a2, 0) : 0 in
     set_out(s + (_a & 0), 0, rd64le(s + (_a & 0), 3400), 0, 0)) :
  op == 4 ?
    (let idx = find_exp(s, a0) in
     idx < 0 ? 1 :
     let eo = exp_off(idx) in
     let old_o = find_order(s, rd64le(s, eo + 8)) in
     let _d = (old_o >= 0 && rd64le(s, ord_off(old_o) + 24) != 0) ?
       apply_memo_delta(s, rd64le(s, ord_off(old_o) + 8), rd64le(s, eo + 16), 0) : 0 in
     let _z2 = wr64le(s + (_d & 0), eo + 24, 0) in
     set_out(s + (_z2 & 0), 0, rd64le(s + (_z2 & 0), 3400), 0, 0)) :
  op == 5 ?
    (u_ge(a0, 8) != 0 ? 1 :
     let _0 = wr64le(s, 3464, a0) in
     let _1 = wr64le(s + (_0 & 0), 3472, 0) in
     let _2 = wr64le(s + (_1 & 0), 3480, 0) in
     let _3 = iterate(full_recompute_step, 16, s + (_2 & 0)) in
     let s2 = s + (_3 & 0) in
     let mp = rd64le(s2, memo_off(a0)) in
     let mm = rd64le(s2, memo_off(a0) + 8) in
     let fp = rd64le(s2, 3472) in
     let fm = rd64le(s2, 3480) in
     let rc = (mp != fp || mm != fm) ? 3 : 0 in
     set_out(s2, rc, mp, fp, mm)) :
  op == 6 ?
    (let old_idx = find_exp(s, a0) in
     let d0 = (old_idx >= 0 && rd64le(s, exp_off(old_idx) + 8) == a1) ?
       ((0 - a2) + rd64le(s, exp_off(old_idx) + 16)) : (0 - a2) in
     let o = find_order(s, a1) in
     let o0 = (o >= 0 && rd64le(s, ord_off(o) + 24) != 0) ?
       (rd64le(s, memo_off(rd64le(s, ord_off(o) + 8))) + d0) : 0 in
     set_out(s, 0, o0, rd64le(s, 3400), 0)) :
  4;

effect(mmap, write)
fn run_selftest(st:int) -> int =
  let _r = reset_state(st) in
  let s = st + (_r & 0) in
  let _1 = exec_cmd(s, 1, 1, 0, pack_ord(100, 1)) in
  let _2 = exec_cmd(s + (_1 & 0), 1, 2, 1, pack_ord(80, 1)) in
  let _3 = exec_cmd(s + (_2 & 0), 3, 11, 1, 30) in
  let r1 = exec_cmd(s + (_3 & 0), 5, 0, 0, 0) in
  let p1 = (r1 == 0 && rd64le(s, 3408) == 70 && rd64le(s, 3416) == 70 && rd64le(s, 3424) == 1) ? 1 : 0 in
  let pb = rd64le(s + (p1 & 0), 3400) in
  let r2 = exec_cmd(s, 6, 11, 1, 40) in
  let p2 = (r2 == 0 && rd64le(s, 3408) == 60 && rd64le(s, 3416) == pb) ? 1 : 0 in
  let _4 = exec_cmd(s + (p2 & 0), 3, 11, 2, 40) in
  let r3 = exec_cmd(s + (_4 & 0), 5, 0, 0, 0) in
  let p3 = (r3 == 0 && rd64le(s, 3408) == 100) ? 1 : 0 in
  let r4 = exec_cmd(s + (p3 & 0), 5, 1, 0, 0) in
  let p4 = (r4 == 0 && rd64le(s, 3408) == 40) ? 1 : 0 in
  let _5 = exec_cmd(s + (p4 & 0), 1, 2, 2, pack_ord(80, 1)) in
  let r5 = exec_cmd(s + (_5 & 0), 5, 1, 0, 0) in
  let p5 = (r5 == 0 && rd64le(s, 3408) == 0 && rd64le(s, 3424) == 0) ? 1 : 0 in
  let r6 = exec_cmd(s + (p5 & 0), 5, 2, 0, 0) in
  let p6 = (r6 == 0 && rd64le(s, 3408) == 40 && rd64le(s, 3424) == 1) ? 1 : 0 in
  let _6 = exec_cmd(s + (p6 & 0), 3, 11, 1, 0 - 10) in
  let r7 = exec_cmd(s + (_6 & 0), 5, 0, 0, 0) in
  let p7 = (r7 == 0 && rd64le(s, 3408) == 110) ? 1 : 0 in
  let _7 = exec_cmd(s + (p7 & 0), 2, 2, 0, 0) in
  let r8 = exec_cmd(s + (_7 & 0), 5, 2, 0, 0) in
  let p8 = (r8 == 0 && rd64le(s, 3408) == 0 && rd64le(s, 3424) == 0) ? 1 : 0 in
  let pass = p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 in
  pass == 8 ? (let _w = wr_cstr(1, s, (st + 16384)) in _w & 0) :
              (let _w = wr_cstr(2, s, (st + 16408)) in 1 + (_w & 0));

effect(mmap, write)
fn frame_step(st:int, i:int) -> int =
  let n = rd64le(st, 3432) in
  let off = i * 32 in
  off >= n ? st :
  let op = rd64le(st, 128 + off) in
  let a0 = rd64le(st, 128 + off + 8) in
  let a1 = rd64le(st, 128 + off + 16) in
  let a2 = rd64le(st, 128 + off + 24) in
  let rc = exec_cmd(st, op, a0, a1, a2) in
  let _w = emit_resp32(st + 64, rc, rd64le(st, 3408), rd64le(st, 3416), rd64le(st, 3424)) in
  st + (_w & 0);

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
  let _b13 = buf_set_byte(st + (_b12 & 0), 16397, 61) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16398, 56) in
  let _b15 = buf_set_byte(st + (_b14 & 0), 16399, 47) in
  let _b16 = buf_set_byte(st + (_b15 & 0), 16400, 56) in
  let _b17 = buf_set_byte(st + (_b16 & 0), 16401, 10) in
  let _b18 = buf_set_byte(st + (_b17 & 0), 16402, 0) in
  st + (_b18 & 0) & 0;

effect(mmap)
fn init_lit_1(st:int) -> int =
  let _b0 = buf_set_byte(st, 16408, 83) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16409, 69) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16410, 76) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16411, 70) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16412, 84) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16413, 69) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16414, 83) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16415, 84) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16416, 95) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16417, 70) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16418, 65) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16419, 73) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16420, 76) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16421, 10) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16422, 0) in
  st + (_b14 & 0) & 0;

effect(mmap)
fn init_lit_2(st:int) -> int =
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
fn init_lit_3(st:int) -> int =
  let _b0 = buf_set_byte(st, 16440, 69) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16441, 82) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16442, 82) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16443, 95) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16444, 66) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16445, 65) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16446, 68) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16447, 95) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16448, 65) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16449, 82) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16450, 71) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16451, 10) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16452, 0) in
  st + (_b12 & 0) & 0;

effect(mmap)
fn init_lit_4(st:int) -> int =
  let _b0 = buf_set_byte(st, 16456, 69) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16457, 82) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16458, 82) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16459, 95) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16460, 66) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16461, 65) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16462, 68) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16463, 95) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16464, 76) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16465, 69) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16466, 78) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16467, 10) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16468, 0) in
  st + (_b12 & 0) & 0;

effect(mmap)
fn init_lits(st:int) -> int =
  let _l0 = init_lit_0(st) in
  let _l1 = init_lit_1(st + (_l0 & 0)) in
  let _l2 = init_lit_2(st + (_l1 & 0)) in
  let _l3 = init_lit_3(st + (_l2 & 0)) in
  let _l4 = init_lit_4(st + (_l3 & 0)) in
  st + (_l4 & 0) & 0;

effect(mmap, read, write)
fn main() -> int =
  let st0 = sys_mmap_rw(24576) in
  let _li = init_lits(st0) in
  let st = st0 + (_li & 0) in
  let argc = count_argc(st) in
  argc >= 2 ?
    (c_streq(st, argv_ptr(st, 1), (st + 16424)) != 0 ? run_selftest(st) :
     (let _w = wr_cstr(2, st, (st + 16440)) in 4 + (_w & 0))) :
  let n = read_all_stdin(st + 32, st + 128, 1024) in
  (n == 0 || (n & 31) != 0) ? (let _w = wr_cstr(2, st, (st + 16456)) in 3 + (_w & 0)) :
  let _r = reset_state(st) in
  let _n = wr64le(st + (_r & 0), 3432, n) in
  let _d = iterate(frame_step, 32, st + (_n & 0)) in
  _d & 0;
