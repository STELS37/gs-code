// Pure-GS zero-libc port for phase16/native_memory_fragments_core_harness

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
// 2304..: g_frags[64], each 32 B: +0 hash, +8 body_tag, +16 valid, +24 corrupt
// 4352..: g_tasks[32], each 48 B: +0 rev, +8 goal_count, +16 semantic_hash, +24 valid, +32 goals (4x u16 packed)
// 6000..: scalars:
//   +0 frag_count, +8 task_count, +16 total_refs, +24 cache_next, +32 cache_hits,
//   +40 source_reads, +48 ckpt_valid, +56 ckpt_tasks, +64 ckpt_frags, +72 ckpt_crc
// 6144..: g_cache[4] (each 16 B: +0 frag_id, +8 used)
// 6400..: scratch: +0 out0, +8 out1, +16 out2, +24 n, +32 crc_h, +40 crc_lim, +48 found

fn frag_off(i:int) -> int = 2304 + i * 32;
fn task_off(i:int) -> int = 4352 + i * 48;
fn cache_off(i:int) -> int = 6144 + i * 16;

effect(mmap)
fn rst_frag(st:int, i:int) -> int =
  let o = frag_off(i) in
  let _0 = wr64le(st, o, 0) in
  let _1 = wr64le(st + (_0 & 0), o + 8, 0) in
  let _2 = wr64le(st + (_1 & 0), o + 16, 0) in
  let _3 = wr64le(st + (_2 & 0), o + 24, 0) in
  st + (_3 & 0);

effect(mmap)
fn rst_task(st:int, i:int) -> int =
  let o = task_off(i) in
  let _0 = wr64le(st, o, 0) in
  let _1 = wr64le(st + (_0 & 0), o + 8, 0) in
  let _2 = wr64le(st + (_1 & 0), o + 16, 0) in
  let _3 = wr64le(st + (_2 & 0), o + 24, 0) in
  let _4 = wr64le(st + (_3 & 0), o + 32, 0) in
  st + (_4 & 0);

effect(mmap)
fn rst_cache(st:int, i:int) -> int =
  let o = cache_off(i) in
  let _0 = wr64le(st, o, 0) in
  let _1 = wr64le(st + (_0 & 0), o + 8, 0) in
  st + (_1 & 0);

effect(mmap)
fn reset_state(st:int) -> int =
  let _0 = iterate(rst_frag, 64, st) in
  let _1 = iterate(rst_task, 32, st + (_0 & 0)) in
  let _2 = iterate(rst_cache, 4, st + (_1 & 0)) in
  let _3 = wr64le(st + (_2 & 0), 6000, 0) in
  let _4 = wr64le(st + (_3 & 0), 6008, 0) in
  let _5 = wr64le(st + (_4 & 0), 6016, 0) in
  let _6 = wr64le(st + (_5 & 0), 6024, 0) in
  let _7 = wr64le(st + (_6 & 0), 6032, 0) in
  let _8 = wr64le(st + (_7 & 0), 6040, 0) in
  let _9 = wr64le(st + (_8 & 0), 6048, 0) in
  let _a = wr64le(st + (_9 & 0), 6056, 0) in
  let _b = wr64le(st + (_a & 0), 6064, 0) in
  let _c = wr64le(st + (_b & 0), 6072, 0) in
  _c & 0;

effect(mmap)
fn cache_lookup(st:int, fid:int) -> int =
  ((rd64le(st, cache_off(0) + 8) != 0 && rd64le(st, cache_off(0)) == fid) ||
   (rd64le(st, cache_off(1) + 8) != 0 && rd64le(st, cache_off(1)) == fid) ||
   (rd64le(st, cache_off(2) + 8) != 0 && rd64le(st, cache_off(2)) == fid) ||
   (rd64le(st, cache_off(3) + 8) != 0 && rd64le(st, cache_off(3)) == fid)) ? 1 : 0;

effect(mmap)
fn cache_insert(st:int, fid:int) -> int =
  cache_lookup(st, fid) != 0 ? 0 :
  let nxt = rd64le(st, 6024) in
  let o = cache_off(nxt) in
  let _0 = wr64le(st, o, fid) in
  let _1 = wr64le(st + (_0 & 0), o + 8, 1) in
  let _2 = wr64le(st + (_1 & 0), 6024, (nxt + 1) & 3) in
  _2 & 0;

effect(mmap)
fn crc_step(st:int, i:int) -> int =
  let lim = rd64le(st, 6440) in
  i >= lim ? st :
  let h0 = rd64le(st, 6432) in
  let o = frag_off(i) in
  let h1 = fnv64_u64(h0, rd64le(st, o)) in
  let h2 = fnv64_u64(h1, rd64le(st, o + 8)) in
  let _0 = wr64le(st, 6432, h2) in
  st + (_0 & 0);

effect(mmap)
fn compute_ckpt_crc(st:int, frags:int, tasks:int, refs:int) -> int =
  let h0 = 0 - 3750763034362895579 in
  let h1 = fnv64_u64(h0, frags) in
  let h2 = fnv64_u64(h1, tasks) in
  let h3 = fnv64_u64(h2, refs) in
  let _0 = wr64le(st, 6432, h3) in
  let _1 = wr64le(st + (_0 & 0), 6440, frags) in
  let _2 = iterate(crc_step, 64, st + (_1 & 0)) in
  rd64le(st + (_2 & 0), 6432);

effect(mmap)
fn set_out(st:int, rc:int, o0:int, o1:int, o2:int) -> int =
  let _0 = wr64le(st, 6400, o0) in
  let _1 = wr64le(st + (_0 & 0), 6408, o1) in
  let _2 = wr64le(st + (_1 & 0), 6416, o2) in
  rc + (_2 & 0);

effect(mmap)
fn find_frag_step(st:int, i:int) -> int =
  let found = rd64le(st, 6448) in
  let fc = rd64le(st, 6000) in
  (found >= 0 || i >= fc) ? st :
  let target = rd64le(st, 6456) in
  let o = frag_off(i) in
  (rd64le(st, o + 16) != 0 && rd64le(st, o) == target) ?
    (let _0 = wr64le(st, 6448, i) in st + (_0 & 0)) : st;

effect(mmap)
fn find_task_dup_step(st:int, i:int) -> int =
  let found = rd64le(st, 6448) in
  let tc = rd64le(st, 6008) in
  (found >= 0 || i >= tc) ? st :
  let rev = rd64le(st, 6456) in
  let sh = rd64le(st, 6464) in
  let o = task_off(i) in
  (rd64le(st, o + 24) != 0 && rd64le(st, o) == rev && rd64le(st, o + 16) == sh) ?
    (let _0 = wr64le(st, 6448, i) in st + (_0 & 0)) : st;

effect(mmap)
fn put_task_val_step(st:int, i:int) -> int =
  let err = rd64le(st, 6448) in
  let a2 = rd64le(st, 6472) in
  (err != 0 || i >= a2) ? st :
  let a1 = rd64le(st, 6464) in
  let gid = (a1 >> (16 * i)) & 65535 in
  let fc = rd64le(st, 6000) in
  (gid >= fc || rd64le(st, frag_off(gid) + 16) == 0) ?
    (let _0 = wr64le(st, 6448, 1) in st + (_0 & 0)) :
  rd64le(st, frag_off(gid) + 24) != 0 ?
    (let _0 = wr64le(st, 6448, 4) in st + (_0 & 0)) :
  let h = fnv64_u64(rd64le(st, 6432), rd64le(st, frag_off(gid))) in
  let _0 = wr64le(st, 6432, h) in
  st + (_0 & 0);

effect(mmap)
fn get_task_step(st:int, i:int) -> int =
  let err = rd64le(st, 6448) in
  let gc = rd64le(st, 6472) in
  (err != 0 || i >= gc) ? st :
  let packed = rd64le(st, 6464) in
  let gid = (packed >> (16 * i)) & 65535 in
  rd64le(st, frag_off(gid) + 24) != 0 ?
    (let _0 = wr64le(st, 6448, 4) in st + (_0 & 0)) :
  cache_lookup(st, gid) != 0 ?
    (let _0 = wr64le(st, 6032, rd64le(st, 6032) + 1) in st + (_0 & 0)) :
    (let _0 = wr64le(st, 6040, rd64le(st, 6040) + 1) in
     let _1 = cache_insert(st + (_0 & 0), gid) in
     st + (_1 & 0));

effect(mmap)
fn exec_cmd(st:int, op:int, a0:int, a1:int, a2:int) -> int =
  let _z = set_out(st, 0, 0, 0, 0) in
  let s = st + (_z & 0) in
  op == 1 ?
    (a0 == 0 ? 3 :
     let _f0 = wr64le(s, 6448, 0 - 1) in
     let _f1 = wr64le(s + (_f0 & 0), 6456, a0) in
     let _f2 = iterate(find_frag_step, 64, s + (_f1 & 0)) in
     let found = rd64le(s + (_f2 & 0), 6448) in
     found >= 0 ?
       (rd64le(s, frag_off(found) + 24) != 0 ? 4 :
        let _ci = cache_insert(s, found) in
        set_out(s + (_ci & 0), 0, found, 0, rd64le(s, 6000))) :
     let fc = rd64le(s, 6000) in
     fc >= 64 ? 2 :
     let o = frag_off(fc) in
     let _0 = wr64le(s, 6000, fc + 1) in
     let _1 = wr64le(s + (_0 & 0), o + 0, a0) in
     let _2 = wr64le(s + (_1 & 0), o + 8, a1) in
     let _3 = wr64le(s + (_2 & 0), o + 16, 1) in
     let _4 = wr64le(s + (_3 & 0), o + 24, 0) in
     let _ci = cache_insert(s + (_4 & 0), fc) in
     set_out(s + (_ci & 0), 0, fc, 1, fc + 1)) :
  op == 2 ?
    ((a2 == 0 || a2 > 4) ? 3 :
     rd64le(s, 6008) >= 32 ? 2 :
     let h0 = fnv64_u64(fnv64_u64(0 - 3750763034362895579, a0), a2) in
     let _0 = wr64le(s, 6432, h0) in
     let _1 = wr64le(s + (_0 & 0), 6448, 0) in
     let _2 = wr64le(s + (_1 & 0), 6464, a1) in
     let _3 = wr64le(s + (_2 & 0), 6472, a2) in
     let _4 = iterate(put_task_val_step, 4, s + (_3 & 0)) in
     let err = rd64le(s + (_4 & 0), 6448) in
     err != 0 ? err :
     let h = rd64le(s, 6432) in
     let _d0 = wr64le(s, 6448, 0 - 1) in
     let _d1 = wr64le(s + (_d0 & 0), 6456, a0) in
     let _d2 = wr64le(s + (_d1 & 0), 6464, h) in
     let _d3 = iterate(find_task_dup_step, 32, s + (_d2 & 0)) in
     let dup = rd64le(s + (_d3 & 0), 6448) in
     dup >= 0 ? set_out(s, 0, dup, rd64le(s, 6016), rd64le(s, 6008)) :
     let tid = rd64le(s, 6008) in
     let nrefs = rd64le(s, 6016) + a2 in
     let o = task_off(tid) in
     let _w0 = wr64le(s, 6008, tid + 1) in
     let _w1 = wr64le(s + (_w0 & 0), 6016, nrefs) in
     let _w2 = wr64le(s + (_w1 & 0), o + 0, a0) in
     let _w3 = wr64le(s + (_w2 & 0), o + 8, a2) in
     let _w4 = wr64le(s + (_w3 & 0), o + 16, h) in
     let _w5 = wr64le(s + (_w4 & 0), o + 24, 1) in
     let _w6 = wr64le(s + (_w5 & 0), o + 32, a1) in
     set_out(s + (_w6 & 0), 0, tid, nrefs, tid + 1)) :
  op == 3 ?
    ((u_ge(a0, rd64le(s, 6008)) != 0 || rd64le(s, task_off(a0) + 24) == 0) ? 1 :
     let o = task_off(a0) in
     let gc = rd64le(s, o + 8) in
     let _0 = wr64le(s, 6448, 0) in
     let _1 = wr64le(s + (_0 & 0), 6464, rd64le(s, o + 32)) in
     let _2 = wr64le(s + (_1 & 0), 6472, gc) in
     let _3 = iterate(get_task_step, 4, s + (_2 & 0)) in
     let err = rd64le(s + (_3 & 0), 6448) in
     err != 0 ? err :
     set_out(s, 0, rd64le(s, o), gc, rd64le(s, o + 16))) :
  op == 4 ?
    set_out(s, 0, rd64le(s, 6000), rd64le(s, 6016), (rd64le(s, 6032) << 32) | (rd64le(s, 6040) & 4294967295)) :
  op == 5 ?
    let fc = rd64le(s, 6000) in
    let tc = rd64le(s, 6008) in
    let crc = compute_ckpt_crc(s, fc, tc, rd64le(s, 6016)) in
    let _0 = wr64le(s, 6064, fc) in
    let _1 = wr64le(s + (_0 & 0), 6056, tc) in
    let _2 = wr64le(s + (_1 & 0), 6072, crc) in
    let _3 = wr64le(s + (_2 & 0), 6048, 1) in
    set_out(s + (_3 & 0), 0, tc, crc, fc) :
  op == 6 ?
    (rd64le(s, 6048) == 0 ? 5 :
     let c_crc = a0 != 0 ? a0 : rd64le(s, 6072) in
     let actual = compute_ckpt_crc(s, rd64le(s, 6064), rd64le(s, 6056), rd64le(s, 6016)) in
     c_crc != actual ? set_out(s, 5, 1, 0, rd64le(s, 6008)) :
     set_out(s, 0, 0, rd64le(s, 6056), rd64le(s, 6008) - rd64le(s, 6056))) :
  op == 7 ?
    ((u_ge(a0, rd64le(s, 6000)) != 0 || rd64le(s, frag_off(a0) + 16) == 0) ? 1 :
     let _0 = wr64le(s, frag_off(a0) + 24, 1) in
     set_out(s + (_0 & 0), 0, a0, 0, 0)) :
  op == 8 ?
    ((u_ge(a0, rd64le(s, 6000)) != 0 || rd64le(s, frag_off(a0) + 16) == 0) ? 1 :
     rd64le(s, frag_off(a0) + 24) != 0 ? 4 :
     let hit = cache_lookup(s, a0) in
     let _u = hit != 0 ? wr64le(s, 6032, rd64le(s, 6032) + 1) :
                         (let _a = wr64le(s, 6040, rd64le(s, 6040) + 1) in cache_insert(s + (_a & 0), a0)) in
     set_out(s + (_u & 0), 0, rd64le(s, frag_off(a0)), rd64le(s, frag_off(a0) + 8), hit)) :
  6;

effect(mmap, write)
fn run_selftest(st:int) -> int =
  let _r = reset_state(st) in
  let s = st + (_r & 0) in
  let r1 = exec_cmd(s, 1, 4369, 10, 0) in
  let p1 = (r1 == 0 && rd64le(s, 6400) == 0 && rd64le(s, 6408) == 1 && rd64le(s, 6416) == 1) ? 1 : 0 in
  let _x = exec_cmd(s + (p1 & 0), 1, 8738, 20, 0) in
  let r2 = exec_cmd(s + (_x & 0), 1, 4369, 10, 0) in
  let p2 = (r2 == 0 && rd64le(s, 6400) == 0 && rd64le(s, 6408) == 0 && rd64le(s, 6416) == 2) ? 1 : 0 in
  let r3 = exec_cmd(s + (p2 & 0), 2, 0, 65536, 2) in
  let p3 = (r3 == 0 && rd64le(s, 6400) == 0 && rd64le(s, 6408) == 2 && rd64le(s, 6416) == 1) ? 1 : 0 in
  let r4 = exec_cmd(s + (p3 & 0), 2, 0, 1, 2) in
  let p4 = (r4 == 0 && rd64le(s, 6400) == 1 && rd64le(s, 6408) == 4 && rd64le(s, 6416) == 2) ? 1 : 0 in
  let _g0 = exec_cmd(s + (p4 & 0), 3, 0, 0, 0) in
  let h0 = rd64le(s + (_g0 & 0), 6416) in
  let _g1 = exec_cmd(s + (h0 & 0), 3, 1, 0, 0) in
  let h1 = rd64le(s + (_g1 & 0), 6416) in
  let p5 = h0 != h1 ? 1 : 0 in
  let r6 = exec_cmd(s + (p5 & 0), 8, 0, 0, 0) in
  let p6 = (r6 == 0 && rd64le(s, 6416) == 1) ? 1 : 0 in
  let _ck = exec_cmd(s + (p6 & 0), 5, 0, 0, 0) in
  let r7 = exec_cmd(s + (_ck & 0), 6, 0, 0, 0) in
  let p7 = (r7 == 0 && rd64le(s, 6400) == 0 && rd64le(s, 6408) == 2 && rd64le(s, 6416) == 0) ? 1 : 0 in
  let r8 = exec_cmd(s + (p7 & 0), 6, 3735928559, 0, 0) in
  let p8 = (r8 == 5 && rd64le(s, 6400) == 1 && rd64le(s, 6416) == 2) ? 1 : 0 in
  let _cf = exec_cmd(s + (p8 & 0), 7, 1, 0, 0) in
  let r9 = exec_cmd(s + (_cf & 0), 3, 0, 0, 0) in
  let p9 = r9 == 4 ? 1 : 0 in
  let pass = p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 in
  pass == 9 ? (let _w = wr_cstr(1, s, (st + 16384)) in _w & 0) :
              (let _w = wr_cstr(2, s, (st + 16408)) in 1 + (_w & 0));

effect(mmap, write)
fn frame_step(st:int, i:int) -> int =
  let n = rd64le(st, 6424) in
  let off = i * 32 in
  off >= n ? st :
  let op = rd64le(st, 128 + off + 0) in
  let a0 = rd64le(st, 128 + off + 8) in
  let a1 = rd64le(st, 128 + off + 16) in
  let a2 = rd64le(st, 128 + off + 24) in
  let rc = exec_cmd(st, op, a0, a1, a2) in
  let _w = emit_resp32(st + 64, rc, rd64le(st, 6400), rd64le(st, 6408), rd64le(st, 6416)) in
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
    (let a1 = argv_ptr(st, 1) in
     c_streq(st, a1, (st + 16424)) != 0 ? run_selftest(st) :
     (let _w = wr_cstr(2, st, (st + 16440)) in 4 + (_w & 0))) :
  let n = read_all_stdin(st + 32, st + 128, 2048) in
  (n == 0 || (n & 31) != 0) ? (let _w = wr_cstr(2, st, (st + 16456)) in 3 + (_w & 0)) :
  let _r = reset_state(st) in
  let _n = wr64le(st + (_r & 0), 6424, n) in
  let _d = iterate(frame_step, 64, st + (_n & 0)) in
  _d & 0;
