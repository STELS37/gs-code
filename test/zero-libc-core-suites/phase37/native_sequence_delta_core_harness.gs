// Pure-GS zero-libc port for phase37/native_sequence_delta_core_harness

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
// 4352..4863: g_seq[64] (8B each)
// 4864..5375: next_seq[64] (8B each)
// 5376..5631: g_patch_edits[8] (32B each: +0 start, +8 del_count, +16 ins_count, +24 ins_val)
// 5632..5663: single_edit (32B)
// 5700..: scalars: +0 g_len, +8 g_rev, +16 patch_active, +24 patch_base_len, +32 patch_exp_rev, +40 patch_edit_count
// 5800..: out/scratch: +0 rc, +8 o0, +16 o1, +24 o2, +32 o3, +40 n, +48 h, +56 src, +64 dst, +72 prev_end, +80 err, +88 edits_ptr, +96 edit_cnt, +104 base_len, +112 seed

fn seq_off(i:int) -> int = 4352 + i * 8;
fn nseq_off(i:int) -> int = 4864 + i * 8;
fn pedit_off(i:int) -> int = 5376 + i * 32;
fn no_ins() -> int = 0 - 9223372036854775807 - 1;

effect(mmap)
fn seq_hash_step(st:int, i:int) -> int =
  i >= rd64le(st, 5700) ? st :
  let h = mix64(rd64le(st, 5848) ^ (rd64le(st, seq_off(i)) + i * (0 - 7046029254386353131))) in
  let _0 = wr64le(st, 5848, h) in
  st + (_0 & 0);

effect(mmap)
fn seq_hash(st:int) -> int =
  let h0 = mix64(rd64le(st, 5700) ^ 1369956643) in
  let _0 = wr64le(st, 5848, h0) in
  let _1 = iterate(seq_hash_step, 64, st + (_0 & 0)) in
  rd64le(st + (_1 & 0), 5848);

effect(mmap)
fn rst_seq_step(st:int, i:int) -> int =
  let _0 = wr64le(st, seq_off(i), 0) in st + (_0 & 0);

effect(mmap)
fn state_reset(st:int) -> int =
  let _0 = wr64le(st, 5700, 0) in
  let _1 = wr64le(st + (_0 & 0), 5708, 0) in
  let _2 = wr64le(st + (_1 & 0), 5716, 0) in
  let _3 = wr64le(st + (_2 & 0), 5724, 0) in
  let _4 = wr64le(st + (_3 & 0), 5732, 0 - 1) in
  let _5 = wr64le(st + (_4 & 0), 5740, 0) in
  let _6 = iterate(rst_seq_step, 64, st + (_5 & 0)) in
  _6 & 0;

effect(mmap)
fn init_seq_step(st:int, i:int) -> int =
  i >= rd64le(st, 5700) ? st :
  let _0 = wr64le(st, seq_off(i), rd64le(st, 5912) + i) in st + (_0 & 0);

effect(mmap)
fn copy_prefix_step(st:int, i:int) -> int =
  rd64le(st, 5880) != 0 ? st :
  let src = rd64le(st, 5856) in
  let dst = rd64le(st, 5864) in
  let lim = rd64le(st, 5920) in
  src >= lim ? st :
  dst >= 64 ? (let _0 = wr64le(st, 5880, 7) in st + (_0 & 0)) :
  let _0 = wr64le(st, nseq_off(dst), rd64le(st, seq_off(src))) in
  let _1 = wr64le(st + (_0 & 0), 5856, src + 1) in
  let _2 = wr64le(st + (_1 & 0), 5864, dst + 1) in
  st + (_2 & 0);

effect(mmap)
fn val_edit_step(st:int, i:int) -> int =
  (rd64le(st, 5880) != 0 || i >= rd64le(st, 5896)) ? st :
  let eo = rd64le(st, 5888) + i * 32 in
  let estart = rd64le(st, eo + 0) in
  let edel = rd64le(st, eo + 8) in
  let eins = rd64le(st, eo + 16) in
  let eval = rd64le(st, eo + 24) in
  let blen = rd64le(st, 5904) in
  u_gt(eins, 1) != 0 ? (let _0 = wr64le(st, 5880, 8) in st + (_0 & 0)) :
  (u_gt(estart, blen) != 0 || u_gt(edel, blen - estart) != 0) ? (let _0 = wr64le(st, 5880, 3) in st + (_0 & 0)) :
  (i > 0 && u_le(estart, rd64le(st, 5872)) != 0) ? (let _0 = wr64le(st, 5880, 4) in st + (_0 & 0)) :
  (edel == 0 && eins == 0) ? (let _0 = wr64le(st, 5880, 5) in st + (_0 & 0)) :
  (edel == 1 && eins == 1 && rd64le(st, seq_off(estart)) == eval) ? (let _0 = wr64le(st, 5880, 5) in st + (_0 & 0)) :
  let _l = wr64le(st, 5920, estart) in
  let _cp = iterate(copy_prefix_step, 64, st + (_l & 0)) in
  let s = st + (_cp & 0) in
  rd64le(s, 5880) != 0 ? s :
  let _sk = wr64le(s, 5856, rd64le(s, 5856) + edel) in
  let s2 = s + (_sk & 0) in
  let _ins = eins == 1 ?
    (let dst = rd64le(s2, 5864) in
     dst >= 64 ? wr64le(s2, 5880, 7) :
     (let _w = wr64le(s2, nseq_off(dst), eval) in wr64le(s2 + (_w & 0), 5864, dst + 1))) : 0 in
  let _pe = wr64le(s2 + (_ins & 0), 5872, estart + edel) in
  s2 + (_pe & 0);

effect(mmap)
fn commit_copy_step(st:int, i:int) -> int =
  i >= rd64le(st, 5864) ? st :
  let _0 = wr64le(st, seq_off(i), rd64le(st, nseq_off(i))) in st + (_0 & 0);

effect(mmap)
fn validate_and_apply(st:int, base_len:int, exp_rev:int, eptr:int, ecnt:int) -> int =
  let rev = rd64le(st, 5708) in
  (exp_rev != (0 - 1) && exp_rev != rev) ? 6 :
  base_len != rd64le(st, 5700) ? 1 :
  ecnt == 0 ? 2 :
  let _0 = wr64le(st, 5856, 0) in
  let _1 = wr64le(st + (_0 & 0), 5864, 0) in
  let _2 = wr64le(st + (_1 & 0), 5872, 0) in
  let _3 = wr64le(st + (_2 & 0), 5880, 0) in
  let _4 = wr64le(st + (_3 & 0), 5888, eptr) in
  let _5 = wr64le(st + (_4 & 0), 5896, ecnt) in
  let _6 = wr64le(st + (_5 & 0), 5904, base_len) in
  let _7 = iterate(val_edit_step, 8, st + (_6 & 0)) in
  let s = st + (_7 & 0) in
  rd64le(s, 5880) != 0 ? rd64le(s, 5880) :
  let _tl = wr64le(s, 5920, rd64le(s, 5700)) in
  let _cp = iterate(copy_prefix_step, 64, s + (_tl & 0)) in
  let s2 = s + (_cp & 0) in
  rd64le(s2, 5880) != 0 ? rd64le(s2, 5880) :
  let _cm = iterate(commit_copy_step, 64, s2) in
  let s3 = s2 + (_cm & 0) in
  let _w0 = wr64le(s3, 5700, rd64le(s3, 5864)) in
  let _w1 = wr64le(s3 + (_w0 & 0), 5708, rev + 1) in
  _w1 & 0;

effect(mmap)
fn set_res(st:int, rc:int, o0:int, o1:int, o2:int, o3:int) -> int =
  let _0 = wr64le(st, 5800, rc) in
  let _1 = wr64le(st + (_0 & 0), 5808, o0) in
  let _2 = wr64le(st + (_1 & 0), 5816, o1) in
  let _3 = wr64le(st + (_2 & 0), 5824, o2) in
  let _4 = wr64le(st + (_3 & 0), 5832, o3) in
  rc + (_4 & 0);

effect(mmap)
fn exec_cmd(st:int, cmd:int, a0:int, a1:int, a2:int, a3:int) -> int =
  let _z = set_res(st, 0, 0, 0, 0, 0) in
  let s = st + (_z & 0) in
  cmd == 1 ? (let _r = state_reset(s) in _r & 0) :
  cmd == 2 ?
    (u_gt(a0, 64) != 0 ? set_res(s, 7, 0, 0, 0, 0) :
     let _0 = wr64le(s, 5700, a0) in
     let _1 = wr64le(s + (_0 & 0), 5708, 0) in
     let _2 = wr64le(s + (_1 & 0), 5716, 0) in
     let _3 = wr64le(s + (_2 & 0), 5740, 0) in
     let _4 = wr64le(s + (_3 & 0), 5912, a1) in
     let _5 = iterate(init_seq_step, 64, s + (_4 & 0)) in
     let s2 = s + (_5 & 0) in
     set_res(s2, 0, a0, 0, seq_hash(s2), a0 > 0 ? rd64le(s2, seq_off(0)) : 0)) :
  cmd == 3 ?
    (let l = rd64le(s, 5700) in
     set_res(s, 0, l, rd64le(s, 5708), seq_hash(s), l > 0 ? rd64le(s, seq_off(0)) : 0)) :
  cmd == 4 ?
    (u_ge(a0, rd64le(s, 5700)) != 0 ? set_res(s, 3, 0, 0, 0, 0) :
     set_res(s, 0, rd64le(s, seq_off(a0)), rd64le(s, 5700), rd64le(s, 5708), seq_hash(s))) :
  cmd == 5 ?
    (let _0 = wr64le(s, 5716, 1) in
     let _1 = wr64le(s + (_0 & 0), 5724, a0) in
     let _2 = wr64le(s + (_1 & 0), 5732, a1) in
     let _3 = wr64le(s + (_2 & 0), 5740, 0) in
     set_res(s + (_3 & 0), 0, a0, a1, 0, 0)) :
  cmd == 6 ?
    (rd64le(s, 5716) == 0 ? set_res(s, 8, 0, 0, 0, 0) :
     let ec = rd64le(s, 5740) in
     ec >= 8 ? set_res(s, 7, 0, 0, 0, 0) :
     u_gt(a2, 1) != 0 ? set_res(s, 8, 0, 0, 0, 0) :
     let eo = pedit_off(ec) in
     let _0 = wr64le(s, eo + 0, a0) in
     let _1 = wr64le(s + (_0 & 0), eo + 8, a1) in
     let _2 = wr64le(s + (_1 & 0), eo + 16, a2) in
     let _3 = wr64le(s + (_2 & 0), eo + 24, a3) in
     let _4 = wr64le(s + (_3 & 0), 5740, ec + 1) in
     set_res(s + (_4 & 0), 0, ec + 1, 0, 0, 0)) :
  cmd == 7 ?
    (rd64le(s, 5716) == 0 ? set_res(s, 8, 0, 0, 0, 0) :
     let ap = rd64le(s, 5740) in
     let r = validate_and_apply(s, rd64le(s, 5724), rd64le(s, 5732), 5376, ap) in
     let _0 = wr64le(s + (r & 0), 5716, 0) in
     let _1 = wr64le(s + (_0 & 0), 5740, 0) in
     let s2 = s + (_1 & 0) in
     set_res(s2, r, rd64le(s2, 5700), rd64le(s2, 5708), seq_hash(s2), r == 0 ? ap : 0)) :
  cmd == 8 ?
    (let ic = a3 == no_ins() ? 0 : 1 in
     let iv = a3 == no_ins() ? 0 : a3 in
     let _0 = wr64le(s, 5632, a1) in
     let _1 = wr64le(s + (_0 & 0), 5640, a2) in
     let _2 = wr64le(s + (_1 & 0), 5648, ic) in
     let _3 = wr64le(s + (_2 & 0), 5656, iv) in
     let r = validate_and_apply(s + (_3 & 0), a0, 0 - 1, 5632, 1) in
     let s2 = s + (r & 0) in
     set_res(s2, r, rd64le(s2, 5700), rd64le(s2, 5708), seq_hash(s2), r == 0 ? 1 : 0)) :
  cmd == 9 ?
    (let rev = rd64le(s, 5708) in
     set_res(s, a0 != rev ? 6 : 0, rev, rd64le(s, 5700), seq_hash(s), 0)) :
  cmd == 10 ?
    (u_ge(a0, rd64le(s, 5700)) != 0 ? set_res(s, 3, 0, 0, 0, 0) :
     rd64le(s, seq_off(a0)) == a1 ? set_res(s, 0, 0, 0, 0, 0) :
     set_res(s, 0, 1, a0, 1, a1)) :
  set_res(s, 8, 0, 0, 0, 0);

effect(mmap, write)
fn run_selftest(st:int) -> int =
  let _r = state_reset(st) in
  let s = st + (_r & 0) in
  let _1 = exec_cmd(s, 2, 5, 1, 0, 0) in
  let s = s + (_1 & 0) in
  (rd64le(s, 5800) != 0 || rd64le(s, 5808) != 5 || rd64le(s, 5816) != 0) ? 1 :
  let h0 = rd64le(s, 5824) in
  let _2 = exec_cmd(s, 8, 4, 0, 1, 99) in
  let s = s + (_2 & 0) in
  (rd64le(s, 5800) != 1 || rd64le(s, 5808) != 5 || rd64le(s, 5816) != 0 || rd64le(s, 5824) != h0) ? 2 :
  let _3 = exec_cmd(s, 8, 5, 4, 2, 99) in
  let s = s + (_3 & 0) in
  (rd64le(s, 5800) != 3 || rd64le(s, 5824) != h0) ? 3 :
  let _4 = exec_cmd(s, 8, 5, 0, 0, no_ins()) in
  let s = s + (_4 & 0) in
  rd64le(s, 5800) != 5 ? 4 :
  let _5 = exec_cmd(s, 8, 5, 0, 1, 1) in
  let s = s + (_5 & 0) in
  rd64le(s, 5800) != 5 ? 5 :
  let _6a = exec_cmd(s, 5, 5, 0, 0, 0) in
  let s = s + (_6a & 0) in
  let _6b = exec_cmd(s + (_6a & 0), 6, 0, 1, 1, 7) in
  let s = s + (_6b & 0) in
  let _6c = exec_cmd(s + (_6b & 0), 6, 1, 1, 1, 8) in
  let s = s + (_6c & 0) in
  let _6d = exec_cmd(s + (_6c & 0), 7, 0, 0, 0, 0) in
  let s = s + (_6d & 0) in
  (rd64le(s + (_6d & 0), 5800) != 4 || rd64le(s, 5816) != 0 || rd64le(s, 5824) != h0) ? 6 :
  let _7a = exec_cmd(s, 5, 5, 0, 0, 0) in
  let s = s + (_7a & 0) in
  let _7b = exec_cmd(s + (_7a & 0), 7, 0, 0, 0, 0) in
  let s = s + (_7b & 0) in
  (rd64le(s + (_7b & 0), 5800) != 2 || rd64le(s, 5816) != 0) ? 7 :
  let _8a = exec_cmd(s, 5, 5, 0, 0, 0) in
  let s = s + (_8a & 0) in
  let _8b = exec_cmd(s + (_8a & 0), 6, 0, 1, 1, 70) in
  let s = s + (_8b & 0) in
  let _8c = exec_cmd(s + (_8b & 0), 6, 3, 1, 1, 0 - 99) in
  let s = s + (_8c & 0) in
  let _8d = exec_cmd(s + (_8c & 0), 7, 0, 0, 0, 0) in
  let s = s + (_8d & 0) in
  (rd64le(s + (_8d & 0), 5800) != 0 || rd64le(s, 5808) != 5 || rd64le(s, 5816) != 1 || rd64le(s, 5832) != 2) ? 8 :
  let _9 = exec_cmd(s, 9, 0, 0, 0, 0) in
  let s = s + (_9 & 0) in
  rd64le(s, 5800) != 6 ? 9 :
  let _w = wr_cstr(1, s, (st + 16384)) in
  _w & 0;

effect(mmap, write)
fn frame_step(st:int, i:int) -> int =
  let n = rd64le(st, 5840) in
  let off = i * 40 in
  off >= n ? st :
  let cmd = rd64le(st, 128 + off) in
  let a0 = rd64le(st, 128 + off + 8) in
  let a1 = rd64le(st, 128 + off + 16) in
  let a2 = rd64le(st, 128 + off + 24) in
  let a3 = rd64le(st, 128 + off + 32) in
  let _e = exec_cmd(st, cmd, a0, a1, a2, a3) in
  let s = st + (_e & 0) in
  let _w = emit_resp40(s + 64, rd64le(s, 5800), rd64le(s, 5808), rd64le(s, 5816), rd64le(s, 5824), rd64le(s, 5832)) in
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
  let _b15 = buf_set_byte(st + (_b14 & 0), 16399, 101) in
  let _b16 = buf_set_byte(st + (_b15 & 0), 16400, 113) in
  let _b17 = buf_set_byte(st + (_b16 & 0), 16401, 117) in
  let _b18 = buf_set_byte(st + (_b17 & 0), 16402, 101) in
  let _b19 = buf_set_byte(st + (_b18 & 0), 16403, 110) in
  let _b20 = buf_set_byte(st + (_b19 & 0), 16404, 99) in
  let _b21 = buf_set_byte(st + (_b20 & 0), 16405, 101) in
  let _b22 = buf_set_byte(st + (_b21 & 0), 16406, 95) in
  let _b23 = buf_set_byte(st + (_b22 & 0), 16407, 100) in
  let _b24 = buf_set_byte(st + (_b23 & 0), 16408, 101) in
  let _b25 = buf_set_byte(st + (_b24 & 0), 16409, 108) in
  let _b26 = buf_set_byte(st + (_b25 & 0), 16410, 116) in
  let _b27 = buf_set_byte(st + (_b26 & 0), 16411, 97) in
  let _b28 = buf_set_byte(st + (_b27 & 0), 16412, 61) in
  let _b29 = buf_set_byte(st + (_b28 & 0), 16413, 57) in
  let _b30 = buf_set_byte(st + (_b29 & 0), 16414, 47) in
  let _b31 = buf_set_byte(st + (_b30 & 0), 16415, 57) in
  let _b32 = buf_set_byte(st + (_b31 & 0), 16416, 10) in
  let _b33 = buf_set_byte(st + (_b32 & 0), 16417, 0) in
  st + (_b33 & 0) & 0;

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
  let _r = state_reset(st) in
  let _n = wr64le(st + (_r & 0), 5840, n) in
  let _d = iterate(frame_step, 103, st + (_n & 0)) in
  _d & 0;
