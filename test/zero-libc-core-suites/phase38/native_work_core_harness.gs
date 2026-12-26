// Pure-GS zero-libc port for phase38/native_work_core_harness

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
// 4352..: scalars: +0 max_permits, +8 permits_used, +16 waits, +24 hits, +32 solver_claims, +40 bypasses
// 4416..: claims[16] (32B: +0 in_use, +8 ns, +16 key, +24 owner)
// 4928..: permits[16] (24B: +0 in_use, +8 owner, +16 cost)
// 5312..: cache[32] (32B: +0 in_use, +8 ns, +16 key, +24 result_hash)
// 6400..: scratch: +0 rc, +8 o0, +16 o1, +24 o2, +32 o3, +40 n, +48 found, +56 ns, +64 key, +72 cnt, +80 rel_c, +88 rel_p, +96 owner, +104 cost

fn claim_off(i:int) -> int = 4416 + i * 32;
fn perm_off(i:int) -> int = 4928 + i * 24;
fn cache_off(i:int) -> int = 5312 + i * 32;

effect(mmap)
fn rst_cp_step(st:int, i:int) -> int =
  let c = claim_off(i) in
  let p = perm_off(i) in
  let _0 = wr64le(st, c, 0) in
  let _1 = wr64le(st + (_0 & 0), c + 8, 0) in
  let _2 = wr64le(st + (_1 & 0), c + 16, 0) in
  let _3 = wr64le(st + (_2 & 0), c + 24, 0) in
  let _4 = wr64le(st + (_3 & 0), p, 0) in
  let _5 = wr64le(st + (_4 & 0), p + 8, 0) in
  let _6 = wr64le(st + (_5 & 0), p + 16, 0) in
  st + (_6 & 0);

effect(mmap)
fn rst_cache_step(st:int, i:int) -> int =
  let o = cache_off(i) in
  let _0 = wr64le(st, o, 0) in
  let _1 = wr64le(st + (_0 & 0), o + 8, 0) in
  let _2 = wr64le(st + (_1 & 0), o + 16, 0) in
  let _3 = wr64le(st + (_2 & 0), o + 24, 0) in
  st + (_3 & 0);

effect(mmap)
fn state_reset(st:int, mp:int) -> int =
  let _0 = iterate(rst_cp_step, 16, st) in
  let _1 = iterate(rst_cache_step, 32, st + (_0 & 0)) in
  let _2 = wr64le(st + (_1 & 0), 4352, mp == 0 ? 2 : mp) in
  let _3 = wr64le(st + (_2 & 0), 4360, 0) in
  let _4 = wr64le(st + (_3 & 0), 4368, 0) in
  let _5 = wr64le(st + (_4 & 0), 4376, 0) in
  let _6 = wr64le(st + (_5 & 0), 4384, 0) in
  let _7 = wr64le(st + (_6 & 0), 4392, 0) in
  _7 & 0;

effect(mmap)
fn find_claim_step(st:int, i:int) -> int =
  rd64le(st, 6448) >= 0 ? st :
  let o = claim_off(i) in
  (rd64le(st, o) != 0 && rd64le(st, o + 8) == rd64le(st, 6456) && rd64le(st, o + 16) == rd64le(st, 6464)) ?
    (let _0 = wr64le(st, 6448, i) in st + (_0 & 0)) : st;

effect(mmap)
fn find_claim(st:int, ns:int, key:int) -> int =
  let _0 = wr64le(st, 6448, 0 - 1) in
  let _1 = wr64le(st + (_0 & 0), 6456, ns) in
  let _2 = wr64le(st + (_1 & 0), 6464, key) in
  let _3 = iterate(find_claim_step, 16, st + (_2 & 0)) in
  rd64le(st + (_3 & 0), 6448);

effect(mmap)
fn find_cache_step(st:int, i:int) -> int =
  rd64le(st, 6448) >= 0 ? st :
  let o = cache_off(i) in
  (rd64le(st, o) != 0 && rd64le(st, o + 8) == rd64le(st, 6456) && rd64le(st, o + 16) == rd64le(st, 6464)) ?
    (let _0 = wr64le(st, 6448, i) in st + (_0 & 0)) : st;

effect(mmap)
fn find_cache(st:int, ns:int, key:int) -> int =
  let _0 = wr64le(st, 6448, 0 - 1) in
  let _1 = wr64le(st + (_0 & 0), 6456, ns) in
  let _2 = wr64le(st + (_1 & 0), 6464, key) in
  let _3 = iterate(find_cache_step, 32, st + (_2 & 0)) in
  rd64le(st + (_3 & 0), 6448);

effect(mmap)
fn free_claim_step(st:int, i:int) -> int =
  rd64le(st, 6448) >= 0 ? st :
  rd64le(st, claim_off(i)) == 0 ? (let _0 = wr64le(st, 6448, i) in st + (_0 & 0)) : st;

effect(mmap)
fn free_cache_step(st:int, i:int) -> int =
  rd64le(st, 6448) >= 0 ? st :
  rd64le(st, cache_off(i)) == 0 ? (let _0 = wr64le(st, 6448, i) in st + (_0 & 0)) : st;

effect(mmap)
fn free_perm_step(st:int, i:int) -> int =
  rd64le(st, 6448) >= 0 ? st :
  rd64le(st, perm_off(i)) == 0 ? (let _0 = wr64le(st, 6448, i) in st + (_0 & 0)) : st;

effect(mmap)
fn find_perm_step(st:int, i:int) -> int =
  rd64le(st, 6448) >= 0 ? st :
  let o = perm_off(i) in
  (rd64le(st, o) != 0 && rd64le(st, o + 8) == rd64le(st, 6496) && rd64le(st, o + 16) == rd64le(st, 6504)) ?
    (let _0 = wr64le(st, 6448, i) in st + (_0 & 0)) : st;

effect(mmap)
fn cnt_claim_step(st:int, i:int) -> int =
  rd64le(st, claim_off(i)) != 0 ? (let _0 = wr64le(st, 6472, rd64le(st, 6472) + 1) in st + (_0 & 0)) : st;

effect(mmap)
fn count_claims(st:int) -> int =
  let _0 = wr64le(st, 6472, 0) in
  let _1 = iterate(cnt_claim_step, 16, st + (_0 & 0)) in
  rd64le(st + (_1 & 0), 6472);

effect(mmap)
fn cnt_cache_step(st:int, i:int) -> int =
  rd64le(st, cache_off(i)) != 0 ? (let _0 = wr64le(st, 6472, rd64le(st, 6472) + 1) in st + (_0 & 0)) : st;

effect(mmap)
fn count_cache(st:int) -> int =
  let _0 = wr64le(st, 6472, 0) in
  let _1 = iterate(cnt_cache_step, 32, st + (_0 & 0)) in
  rd64le(st + (_1 & 0), 6472);

effect(mmap)
fn kill_step(st:int, i:int) -> int =
  let own = rd64le(st, 6496) in
  let co = claim_off(i) in
  let po = perm_off(i) in
  let _c = (rd64le(st, co) != 0 && rd64le(st, co + 24) == own) ?
    (let _0 = wr64le(st, co, 0) in
     let _1 = wr64le(st + (_0 & 0), co + 8, 0) in
     let _2 = wr64le(st + (_1 & 0), co + 16, 0) in
     let _3 = wr64le(st + (_2 & 0), co + 24, 0) in
     wr64le(st + (_3 & 0), 6480, rd64le(st, 6480) + 1)) : 0 in
  let _p = (rd64le(st + (_c & 0), po) != 0 && rd64le(st, po + 8) == own) ?
    (let cost = rd64le(st, po + 16) in
     let _0 = wr64le(st, 6488, rd64le(st, 6488) + cost) in
     let _1 = wr64le(st + (_0 & 0), 4360, rd64le(st, 4360) - cost) in
     let _2 = wr64le(st + (_1 & 0), po, 0) in
     let _3 = wr64le(st + (_2 & 0), po + 8, 0) in
     wr64le(st + (_3 & 0), po + 16, 0)) : 0 in
  st + (_p & 0);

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
    (u_gt(a0, 8) != 0 ? set_res(s, 6, 0, 0, 0, 0) :
     let _r = state_reset(s, a0) in
     set_res(s + (_r & 0), 0, rd64le(s, 4352), 0, 0, 0)) :
  cmd == 2 ?
    (a2 == 0 ? set_res(s, 6, 0, 0, 0, 0) :
     let ci = find_claim(s, a0, a1) in
     ci >= 0 ?
       (let own = rd64le(s, claim_off(ci) + 24) in
        own != a2 ?
          (let w = rd64le(s, 4368) + 1 in
           let _w = wr64le(s, 4368, w) in
           set_res(s + (_w & 0), 1, own, rd64le(s, 4376), w, rd64le(s, 4360))) :
          set_res(s, 0, ci, rd64le(s, 4376), rd64le(s, 4368), rd64le(s, 4360))) :
     let _f0 = wr64le(s, 6448, 0 - 1) in
     let _f1 = iterate(free_claim_step, 16, s + (_f0 & 0)) in
     let fs = rd64le(s + (_f1 & 0), 6448) in
     fs < 0 ? set_res(s, 5, 0, 0, 0, 0) :
     let o = claim_off(fs) in
     let _0 = wr64le(s, o, 1) in
     let _1 = wr64le(s + (_0 & 0), o + 8, a0) in
     let _2 = wr64le(s + (_1 & 0), o + 16, a1) in
     let _3 = wr64le(s + (_2 & 0), o + 24, a2) in
     set_res(s + (_3 & 0), 0, fs, rd64le(s, 4376), rd64le(s, 4368), rd64le(s, 4360))) :
  cmd == 3 ?
    (let ci = find_claim(s, a0, a1) in
     ci < 0 ? set_res(s, 3, 0, 0, 0, 0) :
     rd64le(s, claim_off(ci) + 24) != a2 ? set_res(s, 2, 0, 0, 0, 0) :
     let co = claim_off(ci) in
     let _0 = wr64le(s, co, 0) in
     let _1 = wr64le(s + (_0 & 0), co + 8, 0) in
     let _2 = wr64le(s + (_1 & 0), co + 16, 0) in
     let _3 = wr64le(s + (_2 & 0), co + 24, 0) in
     let ki = find_cache(s + (_3 & 0), a0, a1) in
     ki >= 0 ?
       (let _k = wr64le(s, cache_off(ki) + 24, a3) in
        let s2 = s + (_k & 0) in
        set_res(s2, 0, count_claims(s2), count_cache(s2), a3, rd64le(s2, 4368))) :
     let _f0 = wr64le(s, 6448, 0 - 1) in
     let _f1 = iterate(free_cache_step, 32, s + (_f0 & 0)) in
     let f = rd64le(s + (_f1 & 0), 6448) in
     f < 0 ? set_res(s, 5, 0, 0, 0, 0) :
     let ko = cache_off(f) in
     let _k0 = wr64le(s, ko, 1) in
     let _k1 = wr64le(s + (_k0 & 0), ko + 8, a0) in
     let _k2 = wr64le(s + (_k1 & 0), ko + 16, a1) in
     let _k3 = wr64le(s + (_k2 & 0), ko + 24, a3) in
     let s2 = s + (_k3 & 0) in
     set_res(s2, 0, count_claims(s2), count_cache(s2), a3, rd64le(s2, 4368))) :
  cmd == 4 ?
    (let ki = find_cache(s, a0, a1) in
     ki >= 0 ?
       (let h = rd64le(s, 4376) + 1 in
        let _h = wr64le(s, 4376, h) in
        let s2 = s + (_h & 0) in
        set_res(s2, 0, 1, rd64le(s2, cache_off(ki) + 24), count_cache(s2), h)) :
       set_res(s, 0, 0, 0, count_cache(s), rd64le(s, 4376))) :
  cmd == 5 ?
    ((a0 == 0 || a1 == 0) ? set_res(s, 6, 0, 0, 0, 0) :
     let used = rd64le(s, 4360) in
     let mp = rd64le(s, 4352) in
     (u_gt(a1, mp) != 0 || u_gt(used + a1, mp) != 0 || u_lt(used + a1, used) != 0) ?
       set_res(s, 4, used, mp, rd64le(s, 4384), 0) :
     let _f0 = wr64le(s, 6448, 0 - 1) in
     let _f1 = iterate(free_perm_step, 16, s + (_f0 & 0)) in
     let f = rd64le(s + (_f1 & 0), 6448) in
     f < 0 ? set_res(s, 5, 0, 0, 0, 0) :
     let po = perm_off(f) in
     let nused = used + a1 in
     let nsc = rd64le(s, 4384) + 1 in
     let _0 = wr64le(s, po, 1) in
     let _1 = wr64le(s + (_0 & 0), po + 8, a0) in
     let _2 = wr64le(s + (_1 & 0), po + 16, a1) in
     let _3 = wr64le(s + (_2 & 0), 4360, nused) in
     let _4 = wr64le(s + (_3 & 0), 4384, nsc) in
     set_res(s + (_4 & 0), 0, nused, mp, nsc, 0)) :
  cmd == 6 ?
    ((a0 == 0 || a1 == 0) ? set_res(s, 6, 0, 0, 0, 0) :
     let _f0 = wr64le(s, 6448, 0 - 1) in
     let _f1 = wr64le(s + (_f0 & 0), 6496, a0) in
     let _f2 = wr64le(s + (_f1 & 0), 6504, a1) in
     let _f3 = iterate(find_perm_step, 16, s + (_f2 & 0)) in
     let f = rd64le(s + (_f3 & 0), 6448) in
     f < 0 ? set_res(s, 2, 0, 0, 0, 0) :
     let po = perm_off(f) in
     let nused = rd64le(s, 4360) - a1 in
     let _0 = wr64le(s, po, 0) in
     let _1 = wr64le(s + (_0 & 0), po + 8, 0) in
     let _2 = wr64le(s + (_1 & 0), po + 16, 0) in
     let _3 = wr64le(s + (_2 & 0), 4360, nused) in
     set_res(s + (_3 & 0), 0, nused, rd64le(s, 4352), 0, 0)) :
  cmd == 7 ?
    (a0 == 0 ? set_res(s, 6, 0, 0, 0, 0) :
     let _0 = wr64le(s, 6480, 0) in
     let _1 = wr64le(s + (_0 & 0), 6488, 0) in
     let _2 = wr64le(s + (_1 & 0), 6496, a0) in
     let _3 = iterate(kill_step, 16, s + (_2 & 0)) in
     let s2 = s + (_3 & 0) in
     set_res(s2, 0, rd64le(s2, 6480), rd64le(s2, 6488), count_claims(s2), rd64le(s2, 4360))) :
  cmd == 8 ?
    set_res(s, 0, count_claims(s), count_cache(s), rd64le(s, 4368), rd64le(s, 4360)) :
  cmd == 9 ?
    (let ci = find_claim(s, a0, a1) in
     let ki = find_cache(s, a0, a1) in
     set_res(s, 0, ci >= 0 ? 1 : 0, ci >= 0 ? rd64le(s, claim_off(ci) + 24) : 0, ki >= 0 ? 1 : 0, ki >= 0 ? rd64le(s, cache_off(ki) + 24) : 0)) :
  set_res(s, 6, 0, 0, 0, 0);

effect(mmap, write)
fn run_selftest(st:int) -> int =
  let _r = state_reset(st, 2) in
  let s = st + (_r & 0) in
  let _1 = exec_cmd(s, 2, 1, 100, 1, 0) in
  let s = s + (_1 & 0) in
  rd64le(s, 6400) != 0 ? 1 :
  let _2 = exec_cmd(s, 2, 1, 100, 2, 0) in
  let s = s + (_2 & 0) in
  (rd64le(s, 6400) != 1 || rd64le(s, 6424) != 1) ? 2 :
  let _3 = exec_cmd(s, 3, 1, 100, 2, 43981) in
  let s = s + (_3 & 0) in
  rd64le(s, 6400) != 2 ? 3 :
  let _4 = exec_cmd(s, 2, 1, 200, 2, 0) in
  let s = s + (_4 & 0) in
  rd64le(s, 6400) != 0 ? 4 :
  let _5 = exec_cmd(s, 7, 1, 0, 0, 0) in
  let s = s + (_5 & 0) in
  (rd64le(s, 6400) != 0 || rd64le(s, 6408) != 1) ? 5 :
  let _6 = exec_cmd(s, 4, 1, 100, 0, 0) in
  let s = s + (_6 & 0) in
  (rd64le(s, 6400) != 0 || rd64le(s, 6408) != 0) ? 6 :
  let _7 = exec_cmd(s, 2, 1, 100, 2, 0) in
  let s = s + (_7 & 0) in
  rd64le(s, 6400) != 0 ? 7 :
  let _8 = exec_cmd(s, 3, 1, 100, 2, 3405691582) in
  let s = s + (_8 & 0) in
  rd64le(s, 6400) != 0 ? 8 :
  let _9 = exec_cmd(s, 4, 1, 100, 0, 0) in
  let s = s + (_9 & 0) in
  (rd64le(s, 6400) != 0 || rd64le(s, 6408) != 1 || rd64le(s, 6416) != 3405691582) ? 9 :
  let _10 = exec_cmd(s, 5, 3, 2, 0, 0) in
  let s = s + (_10 & 0) in
  (rd64le(s, 6400) != 0 || rd64le(s, 6408) != 2) ? 10 :
  let _11 = exec_cmd(s, 5, 4, 1, 0, 0) in
  let s = s + (_11 & 0) in
  rd64le(s, 6400) != 4 ? 11 :
  let _w = wr_cstr(1, s, (st + 16384)) in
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
  let _b14 = buf_set_byte(st + (_b13 & 0), 16398, 110) in
  let _b15 = buf_set_byte(st + (_b14 & 0), 16399, 97) in
  let _b16 = buf_set_byte(st + (_b15 & 0), 16400, 116) in
  let _b17 = buf_set_byte(st + (_b16 & 0), 16401, 105) in
  let _b18 = buf_set_byte(st + (_b17 & 0), 16402, 118) in
  let _b19 = buf_set_byte(st + (_b18 & 0), 16403, 101) in
  let _b20 = buf_set_byte(st + (_b19 & 0), 16404, 95) in
  let _b21 = buf_set_byte(st + (_b20 & 0), 16405, 119) in
  let _b22 = buf_set_byte(st + (_b21 & 0), 16406, 111) in
  let _b23 = buf_set_byte(st + (_b22 & 0), 16407, 114) in
  let _b24 = buf_set_byte(st + (_b23 & 0), 16408, 107) in
  let _b25 = buf_set_byte(st + (_b24 & 0), 16409, 61) in
  let _b26 = buf_set_byte(st + (_b25 & 0), 16410, 49) in
  let _b27 = buf_set_byte(st + (_b26 & 0), 16411, 49) in
  let _b28 = buf_set_byte(st + (_b27 & 0), 16412, 47) in
  let _b29 = buf_set_byte(st + (_b28 & 0), 16413, 49) in
  let _b30 = buf_set_byte(st + (_b29 & 0), 16414, 49) in
  let _b31 = buf_set_byte(st + (_b30 & 0), 16415, 10) in
  let _b32 = buf_set_byte(st + (_b31 & 0), 16416, 0) in
  st + (_b32 & 0) & 0;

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
  let _r = state_reset(st, 2) in
  let _n = wr64le(st + (_r & 0), 6440, n) in
  let _d = iterate(frame_step, 103, st + (_n & 0)) in
  _d & 0;
