// Pure-GS zero-libc port for phase17/native_computation_core_harness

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
// 0..31: box, 32..63: rctx, 64..103: out, 128..2175: g_in (2048)
// 2304..: g_fns[64] (88B: +0 op, +8 sig, +16 lhs, +24 rhs, +32 total, +40 cok, +48 canon_key, +56 fp, +64 impl_id, +72 shared, +80 valid)
// 8000..: scalars/scratch: +0 fn_count, +8 impl_count, +16 o0, +24 o1, +32 o2, +40 n, +48 found, +56 key, +64 lim, +72 shared_cnt

fn fn_off(i:int) -> int = 2304 + i * 88;
fn is_comm(op:int) -> int = (op == 1 || op == 2) ? 1 : 0;

fn compute_canon_key(op:int, sig:int, lhs:int, rhs:int) -> int =
  let swap = (is_comm(op) != 0 && lhs > rhs) ? 1 : 0 in
  let a = swap != 0 ? rhs : lhs in
  let b = swap != 0 ? lhs : rhs in
  let h0 = 0 - 3750763034362895579 in
  fnv64_u64(fnv64_u64(fnv64_u64(fnv64_u64(h0, op), sig), a), b);

fn compute_fp(op:int, sig:int, lhs:int, rhs:int, total:int) -> int =
  let h0 = 0 - 3750763034362895579 in
  fnv64_u64(fnv64_u64(fnv64_u64(fnv64_u64(fnv64_u64(h0, op), sig), lhs), rhs), total);

fn pack_spec(op:int, sig:int, lhs:int, rhs:int) -> int =
  (op << 32) | (sig << 16) | (lhs << 8) | rhs;

effect(mmap)
fn rst_fn(st:int, i:int) -> int =
  let _0 = wr64le(st, fn_off(i) + 80, 0) in st + (_0 & 0);

effect(mmap)
fn reset_state(st:int) -> int =
  let _0 = iterate(rst_fn, 64, st) in
  let _1 = wr64le(st + (_0 & 0), 8000, 0) in
  let _2 = wr64le(st + (_1 & 0), 8008, 0) in
  _2 & 0;

effect(mmap)
fn find_key_step(st:int, i:int) -> int =
  (rd64le(st, 8048) >= 0 || i >= rd64le(st, 8064)) ? st :
  let o = fn_off(i) in
  (rd64le(st, o + 80) != 0 && rd64le(st, o + 32) != 0 && rd64le(st, o + 48) == rd64le(st, 8056)) ?
    (let _0 = wr64le(st, 8048, i) in st + (_0 & 0)) : st;

effect(mmap)
fn stats_step(st:int, i:int) -> int =
  i >= rd64le(st, 8000) ? st :
  let o = fn_off(i) in
  (rd64le(st, o + 80) != 0 && rd64le(st, o + 72) != 0) ?
    (let _0 = wr64le(st, 8072, rd64le(st, 8072) + 1) in st + (_0 & 0)) : st;

effect(mmap)
fn set_out(st:int, rc:int, o0:int, o1:int, o2:int) -> int =
  let _0 = wr64le(st, 8016, o0) in
  let _1 = wr64le(st + (_0 & 0), 8024, o1) in
  let _2 = wr64le(st + (_1 & 0), 8032, o2) in
  rc + (_2 & 0);

effect(mmap)
fn exec_cmd(st:int, cmd:int, a0:int, a1:int, a2:int) -> int =
  let _z = set_out(st, 0, 0, 0, 0) in
  let s = st + (_z & 0) in
  cmd == 1 ?
    (let id = rd64le(s, 8000) in
     id >= 64 ? 2 :
     let op = (a0 >> 32) & 4294967295 in
     let sig = (a0 >> 16) & 65535 in
     let lhs = (a0 >> 8) & 255 in
     let rhs = a0 & 255 in
     let total = (a1 >> 8) & 1 in
     let cok = a1 & 1 in
     (op < 1 || op > 6) ? 3 :
     let efp = compute_fp(op, sig, lhs, rhs, total) in
     (a2 != 0 && a2 != efp) ? 5 :
     let o = fn_off(id) in
     let _0 = wr64le(s, 8000, id + 1) in
     let _1 = wr64le(s + (_0 & 0), o + 0, op) in
     let _2 = wr64le(s + (_1 & 0), o + 8, sig) in
     let _3 = wr64le(s + (_2 & 0), o + 16, lhs) in
     let _4 = wr64le(s + (_3 & 0), o + 24, rhs) in
     let _5 = wr64le(s + (_4 & 0), o + 32, total) in
     let _6 = wr64le(s + (_5 & 0), o + 40, cok) in
     let _7 = wr64le(s + (_6 & 0), o + 56, efp) in
     let _8 = wr64le(s + (_7 & 0), o + 80, 1) in
     let s2 = s + (_8 & 0) in
     total == 0 ?
       (let ic = rd64le(s2, 8008) in
        let _a = wr64le(s2, 8008, ic + 1) in
        let _b = wr64le(s2 + (_a & 0), o + 48, 0) in
        let _c = wr64le(s2 + (_b & 0), o + 64, ic) in
        let _d = wr64le(s2 + (_c & 0), o + 72, 0) in
        set_out(s2 + (_d & 0), 4, id, 0, 0 - 1)) :
     let key = compute_canon_key(op, sig, lhs, rhs) in
     let _k = wr64le(s2, o + 48, key) in
     let _f0 = wr64le(s2 + (_k & 0), 8048, 0 - 1) in
     let _f1 = wr64le(s2 + (_f0 & 0), 8056, key) in
     let _f2 = wr64le(s2 + (_f1 & 0), 8064, id) in
     let _f3 = iterate(find_key_step, 64, s2 + (_f2 & 0)) in
     let found = rd64le(s2 + (_f3 & 0), 8048) in
     found >= 0 ?
       (let iid = rd64le(s2, fn_off(found) + 64) in
        let _a = wr64le(s2, o + 64, iid) in
        let _b = wr64le(s2 + (_a & 0), o + 72, 1) in
        let _c = wr64le(s2 + (_b & 0), fn_off(found) + 72, 1) in
        set_out(s2 + (_c & 0), 0, id, key, iid)) :
       (let ic = rd64le(s2, 8008) in
        let _a = wr64le(s2, 8008, ic + 1) in
        let _b = wr64le(s2 + (_a & 0), o + 64, ic) in
        let _c = wr64le(s2 + (_b & 0), o + 72, 0) in
        set_out(s2 + (_c & 0), 0, id, key, ic))) :
  cmd == 2 ?
    ((u_ge(a0, rd64le(s, 8000)) != 0 || rd64le(s, fn_off(a0) + 80) == 0) ? 1 :
     let o = fn_off(a0) in
     compute_fp(rd64le(s, o), rd64le(s, o + 8), rd64le(s, o + 16), rd64le(s, o + 24), rd64le(s, o + 32)) != rd64le(s, o + 56) ? 5 :
     set_out(s, 0, rd64le(s, o + 64), rd64le(s, o + 48), rd64le(s, o + 72))) :
  cmd == 3 ?
    (let _0 = wr64le(s, 8072, 0) in
     let _1 = iterate(stats_step, 64, s + (_0 & 0)) in
     set_out(s + (_1 & 0), 0, rd64le(s, 8000), rd64le(s, 8008), rd64le(s + (_1 & 0), 8072))) :
  cmd == 4 ?
    ((u_ge(a0, rd64le(s, 8000)) != 0 || rd64le(s, fn_off(a0) + 80) == 0) ? 1 :
     let o = fn_off(a0) in
     let op = rd64le(s, o) in
     compute_fp(op, rd64le(s, o + 8), rd64le(s, o + 16), rd64le(s, o + 24), rd64le(s, o + 32)) != rd64le(s, o + 56) ? 5 :
     let v0 = (rd64le(s, o + 16) & 1) == 0 ? a1 : a2 in
     let v1 = (rd64le(s, o + 24) & 1) == 0 ? a1 : a2 in
     let res = op == 1 ? (v0 + v1) : op == 2 ? (v0 * v1) : op == 3 ? (v0 - v1) :
               op == 4 ? (v0 < v1 ? 1 : 0) : op == 5 ? (v0 <= v1 ? 1 : 0) :
               op == 6 ? ((v0 << 32) | (v1 & 4294967295)) : 0 in
     set_out(s, 0, res, rd64le(s, o + 64), rd64le(s, o + 40))) :
  cmd == 5 ?
    ((u_ge(a0, rd64le(s, 8000)) != 0 || rd64le(s, fn_off(a0) + 80) == 0) ? 1 :
     let o = fn_off(a0) in
     let act = compute_fp(rd64le(s, o), rd64le(s, o + 8), rd64le(s, o + 16), rd64le(s, o + 24), rd64le(s, o + 32)) in
     let m = (act == rd64le(s, o + 56) && (a1 == 0 || act == a1)) ? 1 : 0 in
     set_out(s, m != 0 ? 0 : 5, act, m, 0)) :
  cmd == 6 ?
    ((u_ge(a0, rd64le(s, 8000)) != 0 || rd64le(s, fn_off(a0) + 80) == 0) ? 1 :
     let _0 = wr64le(s, fn_off(a0), a1 & 4294967295) in
     set_out(s + (_0 & 0), 0, a0, 0, 0)) :
  6;

effect(mmap, write)
fn run_selftest(st:int) -> int =
  let _r = reset_state(st) in
  let s = st + (_r & 0) in
  let r1 = exec_cmd(s, 1, pack_spec(1, 0, 0, 1), 257, 0) in
  let impl0 = rd64le(s + (r1 & 0), 8032) in
  let p1 = (r1 == 0 && rd64le(s, 8016) == 0) ? 1 : 0 in
  let r2 = exec_cmd(s + (p1 & 0), 1, pack_spec(1, 0, 1, 0), 256, 0) in
  let p2 = (r2 == 0 && rd64le(s, 8032) == impl0) ? 1 : 0 in
  let _a = exec_cmd(s + (p2 & 0), 1, pack_spec(3, 0, 0, 1), 257, 0) in
  let impl2 = rd64le(s + (_a & 0), 8032) in
  let _b = exec_cmd(s + (impl2 & 0), 1, pack_spec(3, 0, 1, 0), 257, 0) in
  let impl3 = rd64le(s + (_b & 0), 8032) in
  let p3 = impl2 != impl3 ? 1 : 0 in
  let r4 = exec_cmd(s + (p3 & 0), 4, 1, 7, 5) in
  let p4 = (r4 == 0 && rd64le(s, 8016) == 12 && rd64le(s, 8024) == impl0 && rd64le(s, 8032) == 0) ? 1 : 0 in
  let r5 = exec_cmd(s + (p4 & 0), 4, 2, 9, 2) in
  let p5 = (r5 == 0 && rd64le(s, 8016) == 7) ? 1 : 0 in
  let r6 = exec_cmd(s + (p5 & 0), 4, 3, 9, 2) in
  let p6 = (r6 == 0 && rd64le(s, 8016) == (0 - 7)) ? 1 : 0 in
  let r7 = exec_cmd(s + (p6 & 0), 1, pack_spec(1, 0, 0, 1), 1, 0) in
  let p7 = (r7 == 4 && rd64le(s, 8032) == (0 - 1)) ? 1 : 0 in
  let _c = exec_cmd(s + (p7 & 0), 1, pack_spec(1, 1, 0, 1), 257, 0) in
  let p8 = rd64le(s + (_c & 0), 8032) != impl0 ? 1 : 0 in
  let _d = exec_cmd(s + (p8 & 0), 6, 0, 2, 0) in
  let r9 = exec_cmd(s + (_d & 0), 2, 0, 0, 0) in
  let p9 = r9 == 5 ? 1 : 0 in
  let pass = p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 in
  pass == 9 ? (let _w = wr_cstr(1, s, (st + 16384)) in _w & 0) :
              (let _w = wr_cstr(2, s, (st + 16408)) in 1 + (_w & 0));

effect(mmap, write)
fn frame_step(st:int, i:int) -> int =
  let n = rd64le(st, 8040) in
  let off = i * 32 in
  off >= n ? st :
  let cmd = rd64le(st, 128 + off) in
  let a0 = rd64le(st, 128 + off + 8) in
  let a1 = rd64le(st, 128 + off + 16) in
  let a2 = rd64le(st, 128 + off + 24) in
  let rc = exec_cmd(st, cmd, a0, a1, a2) in
  let _w = emit_resp32(st + 64, rc, rd64le(st, 8016), rd64le(st, 8024), rd64le(st, 8032)) in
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
  let _b14 = buf_set_byte(st + (_b13 & 0), 16398, 57) in
  let _b15 = buf_set_byte(st + (_b14 & 0), 16399, 47) in
  let _b16 = buf_set_byte(st + (_b15 & 0), 16400, 57) in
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
  let n = read_all_stdin(st + 32, st + 128, 2048) in
  (n == 0 || (n & 31) != 0) ? (let _w = wr_cstr(2, st, (st + 16456)) in 3 + (_w & 0)) :
  let _r = reset_state(st) in
  let _n = wr64le(st + (_r & 0), 8040, n) in
  let _d = iterate(frame_step, 64, st + (_n & 0)) in
  _d & 0;
