// tools/gs-canon/gs_schema_gate.gs
// Pure-GS Zero-Libc Schema & FIPS 180-4 SHA-256 Content Gate (DET=1, zero_libc=1)
// Replaces key checks of retired scripts/test-std-schema.py:
//   - std/manifest.tsv: 7-col TSV, non-empty module_id/source_path, unique module_id (rc=2), unique source_path (rc=3), bad cols (rc=6)
//   - std/SHA256SUMS:   64 lowercase hex + "  " + non-empty filename (rc=4), unique filename (rc=5)
//   - Real SHA-256 content verification of every file in SHA256SUMS relative to dirname(SHA256SUMS):
//       missing/unreadable file (rc=7), SHA-256 mismatch (rc=8)
// Usage:
//   gs_schema_gate.elf <manifest.tsv> <SHA256SUMS>
// Exit codes: 0=OK, 1=IO/usage, 2=dup_id, 3=dup_path, 4=bad_sum, 5=dup_sum, 6=bad_cols, 7=missing_file, 8=sha_mismatch

fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;
fn rd32(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64(p:int, off:int) -> int =
  (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);
fn wr32(p:int, off:int, v:int) -> int =
  let p1 = wr_b(p, off, v) in
  let p2 = wr_b(p1, off + 1, v >> 8) in
  let p3 = wr_b(p2, off + 2, v >> 16) in
  wr_b(p3, off + 3, v >> 24);
fn wr64(p:int, off:int, v:int) -> int =
  let p1 = wr32(p, off, v) in wr32(p1, off + 4, v >> 32);
fn sget(st:int, idx:int) -> int = rd64(st, idx * 8);
fn sset(st:int, idx:int, v:int) -> int = wr64(st, idx * 8, v);

// ---- FIPS 180-4 SHA-256 (reused pure-GS zero-libc kernel from gs_local_activate.gs) ----
fn s256_m32(x:int) -> int = x & 4294967295;
fn s256_rotr32(x:int, n:int) -> int = s256_m32((s256_m32(x) >> n) | (s256_m32(x) << (32 - n)));
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);
fn s256_get_u32(b:int, o:int) -> int =
  (ub(b, o) << 24) | (ub(b, o + 1) << 16) | (ub(b, o + 2) << 8) | ub(b, o + 3);
fn s256_set_u32(b:int, o:int, v:int) -> int =
  let u = s256_m32(v) in
  let _0 = wr_b(b, o, u >> 24) in
  let _1 = wr_b(b, o + 1, u >> 16) in
  let _2 = wr_b(b, o + 2, u >> 8) in
  let _3 = wr_b(b, o + 3, u) in
  b + ((_0 + _1 + _2 + _3) & 0);

fn s256_init_k0(c:int) -> int =
  let _0 = s256_set_u32(c, 320, 1116352408) in let _1 = s256_set_u32(c, 324, 1899447441) in
  let _2 = s256_set_u32(c, 328, 3049323471) in let _3 = s256_set_u32(c, 332, 3921009573) in
  let _4 = s256_set_u32(c, 336, 961987163) in let _5 = s256_set_u32(c, 340, 1508970993) in
  let _6 = s256_set_u32(c, 344, 2453635748) in let _7 = s256_set_u32(c, 348, 2870763221) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;
fn s256_init_k1(c:int) -> int =
  let _0 = s256_set_u32(c, 352, 3624381080) in let _1 = s256_set_u32(c, 356, 310598401) in
  let _2 = s256_set_u32(c, 360, 607225278) in let _3 = s256_set_u32(c, 364, 1426881987) in
  let _4 = s256_set_u32(c, 368, 1925078388) in let _5 = s256_set_u32(c, 372, 2162078206) in
  let _6 = s256_set_u32(c, 376, 2614888103) in let _7 = s256_set_u32(c, 380, 3248222580) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;
fn s256_init_k2(c:int) -> int =
  let _0 = s256_set_u32(c, 384, 3835390401) in let _1 = s256_set_u32(c, 388, 4022224774) in
  let _2 = s256_set_u32(c, 392, 264347078) in let _3 = s256_set_u32(c, 396, 604807628) in
  let _4 = s256_set_u32(c, 400, 770255983) in let _5 = s256_set_u32(c, 404, 1249150122) in
  let _6 = s256_set_u32(c, 408, 1555081692) in let _7 = s256_set_u32(c, 412, 1996064986) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;
fn s256_init_k3(c:int) -> int =
  let _0 = s256_set_u32(c, 416, 2554220882) in let _1 = s256_set_u32(c, 420, 2821834349) in
  let _2 = s256_set_u32(c, 424, 2952996808) in let _3 = s256_set_u32(c, 428, 3210313671) in
  let _4 = s256_set_u32(c, 432, 3336571891) in let _5 = s256_set_u32(c, 436, 3584528711) in
  let _6 = s256_set_u32(c, 440, 113926993) in let _7 = s256_set_u32(c, 444, 338241895) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;
fn s256_init_k4(c:int) -> int =
  let _0 = s256_set_u32(c, 448, 666307205) in let _1 = s256_set_u32(c, 452, 773529912) in
  let _2 = s256_set_u32(c, 456, 1294757372) in let _3 = s256_set_u32(c, 460, 1396182291) in
  let _4 = s256_set_u32(c, 464, 1695183700) in let _5 = s256_set_u32(c, 468, 1986661051) in
  let _6 = s256_set_u32(c, 472, 2177026350) in let _7 = s256_set_u32(c, 476, 2456956037) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;
fn s256_init_k5(c:int) -> int =
  let _0 = s256_set_u32(c, 480, 2730485921) in let _1 = s256_set_u32(c, 484, 2820302411) in
  let _2 = s256_set_u32(c, 488, 3259730800) in let _3 = s256_set_u32(c, 492, 3345764771) in
  let _4 = s256_set_u32(c, 496, 3516065817) in let _5 = s256_set_u32(c, 500, 3600352804) in
  let _6 = s256_set_u32(c, 504, 4094571909) in let _7 = s256_set_u32(c, 508, 275423344) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;
fn s256_init_k6(c:int) -> int =
  let _0 = s256_set_u32(c, 512, 430227734) in let _1 = s256_set_u32(c, 516, 506948616) in
  let _2 = s256_set_u32(c, 520, 659060556) in let _3 = s256_set_u32(c, 524, 883997877) in
  let _4 = s256_set_u32(c, 528, 958139571) in let _5 = s256_set_u32(c, 532, 1322822218) in
  let _6 = s256_set_u32(c, 536, 1537002063) in let _7 = s256_set_u32(c, 540, 1747873779) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;
fn s256_init_k7(c:int) -> int =
  let _0 = s256_set_u32(c, 544, 1955562222) in let _1 = s256_set_u32(c, 548, 2024104815) in
  let _2 = s256_set_u32(c, 552, 2227730452) in let _3 = s256_set_u32(c, 556, 2361852424) in
  let _4 = s256_set_u32(c, 560, 2428436474) in let _5 = s256_set_u32(c, 564, 2756734187) in
  let _6 = s256_set_u32(c, 568, 3204031479) in let _7 = s256_set_u32(c, 572, 3329325298) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

fn s256_init(c:int) -> int =
  let _k0 = s256_init_k0(c) in let _k1 = s256_init_k1(c) in
  let _k2 = s256_init_k2(c) in let _k3 = s256_init_k3(c) in
  let _k4 = s256_init_k4(c) in let _k5 = s256_init_k5(c) in
  let _k6 = s256_init_k6(c) in let _k7 = s256_init_k7(c) in
  let _h0 = s256_set_u32(c, 0, 1779033703) in let _h1 = s256_set_u32(c, 4, 3144134277) in
  let _h2 = s256_set_u32(c, 8, 1013904242) in let _h3 = s256_set_u32(c, 12, 2773480762) in
  let _h4 = s256_set_u32(c, 16, 1359893119) in let _h5 = s256_set_u32(c, 20, 2600822924) in
  let _h6 = s256_set_u32(c, 24, 528734635) in let _h7 = s256_set_u32(c, 28, 1541459225) in
  let _tl = wr64(c, 96, 0) in
  let _bl = wr64(c, 104, 0) in
  (_k0+_k1+_k2+_k3+_k4+_k5+_k6+_k7+_h0+_h1+_h2+_h3+_h4+_h5+_h6+_h7+_tl+_bl) & 0;

fn s256_load_w_step(acc:int, i:int, c:int) -> int =
  let _s = s256_set_u32(c, 640 + i * 4, s256_get_u32(c, 32 + i * 4)) in
  acc + (_s & 0);

fn s256_exp_w_step(acc:int, i:int, c:int) -> int =
  let idx = i + 16 in
  let w15 = s256_get_u32(c, 640 + (idx - 15) * 4) in
  let w2 = s256_get_u32(c, 640 + (idx - 2) * 4) in
  let s0 = s256_rotr32(w15, 7) ^ s256_rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = s256_rotr32(w2, 17) ^ s256_rotr32(w2, 19) ^ (w2 >> 10) in
  let w16 = s256_get_u32(c, 640 + (idx - 16) * 4) in
  let w7 = s256_get_u32(c, 640 + (idx - 7) * 4) in
  let _s = s256_set_u32(c, 640 + idx * 4, s256_m32(w16 + s0 + w7 + s1)) in
  acc + (_s & 0);

fn s256_round_step(acc:int, i:int, c:int) -> int =
  let a = s256_get_u32(c, 128) in let b = s256_get_u32(c, 132) in
  let cv = s256_get_u32(c, 136) in let d = s256_get_u32(c, 140) in
  let e = s256_get_u32(c, 144) in let f = s256_get_u32(c, 148) in
  let g = s256_get_u32(c, 152) in let h = s256_get_u32(c, 156) in
  let S1 = s256_rotr32(e, 6) ^ s256_rotr32(e, 11) ^ s256_rotr32(e, 25) in
  let ch = (e & f) ^ (s256_m32(0 - 1 - e) & g) in
  let t1 = s256_m32(h + S1 + ch + s256_get_u32(c, 320 + i * 4) + s256_get_u32(c, 640 + i * 4)) in
  let S0 = s256_rotr32(a, 2) ^ s256_rotr32(a, 13) ^ s256_rotr32(a, 22) in
  let maj = (a & b) ^ (a & cv) ^ (b & cv) in
  let t2 = s256_m32(S0 + maj) in
  let _0 = s256_set_u32(c, 156, g) in let _1 = s256_set_u32(c, 152, f) in
  let _2 = s256_set_u32(c, 148, e) in let _3 = s256_set_u32(c, 144, s256_m32(d + t1)) in
  let _4 = s256_set_u32(c, 140, cv) in let _5 = s256_set_u32(c, 136, b) in
  let _6 = s256_set_u32(c, 132, a) in let _7 = s256_set_u32(c, 128, s256_m32(t1 + t2)) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

fn s256_compress(c:int) -> int =
  let _l = iterate(s256_load_w_step, 16, 0, c) in
  let _e = iterate(s256_exp_w_step, 48, 0, c + (_l & 0)) in
  let c1 = c + ((_l + _e) & 0) in
  let _0 = s256_set_u32(c1, 128, s256_get_u32(c1, 0)) in
  let _1 = s256_set_u32(c1, 132, s256_get_u32(c1, 4)) in
  let _2 = s256_set_u32(c1, 136, s256_get_u32(c1, 8)) in
  let _3 = s256_set_u32(c1, 140, s256_get_u32(c1, 12)) in
  let _4 = s256_set_u32(c1, 144, s256_get_u32(c1, 16)) in
  let _5 = s256_set_u32(c1, 148, s256_get_u32(c1, 20)) in
  let _6 = s256_set_u32(c1, 152, s256_get_u32(c1, 24)) in
  let _7 = s256_set_u32(c1, 156, s256_get_u32(c1, 28)) in
  let _r = iterate(s256_round_step, 64, 0, c1 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0)) in
  let c2 = c1 + (_r & 0) in
  let _a0 = s256_set_u32(c2, 0, s256_m32(s256_get_u32(c2, 0) + s256_get_u32(c2, 128))) in
  let _a1 = s256_set_u32(c2, 4, s256_m32(s256_get_u32(c2, 4) + s256_get_u32(c2, 132))) in
  let _a2 = s256_set_u32(c2, 8, s256_m32(s256_get_u32(c2, 8) + s256_get_u32(c2, 136))) in
  let _a3 = s256_set_u32(c2, 12, s256_m32(s256_get_u32(c2, 12) + s256_get_u32(c2, 140))) in
  let _a4 = s256_set_u32(c2, 16, s256_m32(s256_get_u32(c2, 16) + s256_get_u32(c2, 144))) in
  let _a5 = s256_set_u32(c2, 20, s256_m32(s256_get_u32(c2, 20) + s256_get_u32(c2, 148))) in
  let _a6 = s256_set_u32(c2, 24, s256_m32(s256_get_u32(c2, 24) + s256_get_u32(c2, 152))) in
  let _a7 = s256_set_u32(c2, 28, s256_m32(s256_get_u32(c2, 28) + s256_get_u32(c2, 156))) in
  (_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7) & 0;

fn s256_feed_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let bl = rd64(c, 104) in
  let _b = wr_b(c, 32 + bl, ub(src, i)) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let _cm = s256_compress(c + (_b & 0)) in
     let _wb = wr64(c + (_cm & 0), 104, 0) in
     src + (_wb & 0)) :
    (let _wb = wr64(c + (_b & 0), 104, nbl) in src + (_wb & 0));

fn s256_zero_pad_step(acc:int, i:int, c:int) -> int =
  let bl = rd64(c, 104) in
  bl == 56 ? acc :
  let _b = wr_b(c, 32 + bl, 0) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let _cm = s256_compress(c + (_b & 0)) in
     let _wb = wr64(c + (_cm & 0), 104, 0) in
     acc + (_wb & 0)) :
    (let _wb = wr64(c + (_b & 0), 104, nbl) in acc + (_wb & 0));

fn s256_hex_step(acc:int, i:int, c:int) -> int =
  let dst = acc & 281474976710655 in
  let bv = ub(c, i) in
  let _0 = wr_b(dst, i * 2, s256_hex_nib(bv >> 4)) in
  let _1 = wr_b(dst, i * 2 + 1, s256_hex_nib(bv)) in
  dst + ((_0 + _1) & 0);

fn s256_hash_buf_hex(c:int, src:int, slen:int, out_hex:int) -> int =
  let _i = s256_init(c) in
  let _t = wr64(c + (_i & 0), 96, slen) in
  let _f = iterate(s256_feed_step, slen, src, c + (_t & 0)) in
  let c1 = c + (_f & 0) in
  let bl0 = rd64(c1, 104) in
  let _p80 = wr_b(c1, 32 + bl0, 128) in
  let nbl = bl0 + 1 in
  let c2 = nbl == 64 ?
    (let _cm = s256_compress(c1 + (_p80 & 0)) in wr64(c1 + (_cm & 0), 104, 0)) :
    wr64(c1 + (_p80 & 0), 104, nbl) in
  let _zp = iterate(s256_zero_pad_step, 128, 0, c2) in
  let c3 = c2 + (_zp & 0) in
  let bits = slen * 8 in
  let _l0 = s256_set_u32(c3, 88, bits >> 32) in
  let _l1 = s256_set_u32(c3, 92, bits) in
  let _cf = s256_compress(c3 + ((_l0 + _l1) & 0)) in
  let _hx = iterate(s256_hex_step, 32, out_hex, c3 + (_cf & 0)) in
  out_hex + (_hx & 0);

// Output buffer at st + 1024 (up to 4096 B), rev digits at st + 512
fn ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 4000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);

fn ob_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  ob_put(ob_put(ob_put(ob_put(st, a), b), c), d);

fn rev_digit_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let q = acc / 10 in
  let rem = acc - q * 10 in
  let cnt = sget(st, 1) in
  let u = wr_b(st, 512 + cnt, 48 + rem) in
  let s1 = sset(st + (u & 0), 1, cnt + 1) in
  q + (s1 & 0);

fn emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let idx = cnt - 1 - i in
  let u = ob_put(st, ub(st, 512 + idx)) in
  acc + (u & 0);

fn ob_put_int(st:int, v:int) -> int =
  v == 0 ? ob_put(st, 48) :
  let s0 = v < 0 ? ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = sset(s0, 1, 0) in
  let r0 = iterate(rev_digit_step, 22, av, s1) in
  let cnt = sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

effect(write)
fn ob_flush(st:int) -> int =
  let n = sget(st, 0) in
  n <= 0 ? 0 : sys_write(1, st + 1024, n);

// Read file into st + sget(st, 22) (max 262144 B)
effect(read)
fn read_fd_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 262144 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 262144 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + sget(st, 22) + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n;

effect(openat, read, close)
fn read_file(st:int, path:int, dst_off:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let s0 = sset(sset(sset(st, 2, fd), 3, 0), 22, dst_off) in
  let n = iterate(read_fd_step, 8, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  n + (cl & 0);

fn cstrlen_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc : (ub(p, i) == 0 ? (0 - i - 1) : (i + 1));
fn cstrlen(p:int) -> int =
  let r = iterate(cstrlen_step, 512, 0, p) in
  r < 0 ? (0 - r - 1) : r;

fn last_slash_step(acc:int, i:int, st:int) -> int =
  ub(sget(st, 25), i) == 47 ? (i + 1) : acc;

fn slice_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let base = st + sget(st, 22) in
  ub(base, sget(st, 12) + i) == ub(base, sget(st, 13) + i) ? 1 : 0;

fn slice_eq(st:int, off_a:int, len_a:int, off_b:int, len_b:int) -> int =
  len_a != len_b ? 0 :
  len_a == 0 ? 1 :
  let s0 = sset(sset(sset(st, 12, off_a), 13, off_b), 14, len_a) in
  iterate(slice_eq_step, len_a, 1, s0);

fn dup_check_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? 1 :
  let tbl = st + sget(st, 24) in
  let prev_off = rd32(tbl, i * 8) & 4294967295 in
  let prev_len = rd32(tbl, i * 8 + 4) & 4294967295 in
  slice_eq(st, prev_off, prev_len, sget(st, 10), sget(st, 11));

fn tbl_find_dup(st:int, tbl_off:int, cnt:int, cur_off:int, cur_len:int) -> int =
  cnt <= 0 ? 0 :
  let s0 = sset(sset(sset(st, 24, tbl_off), 10, cur_off), 11, cur_len) in
  iterate(dup_check_step, cnt, 0, s0);

fn tbl_store(st:int, tbl_off:int, idx:int, off:int, len:int) -> int =
  let u1 = wr32(st + tbl_off, idx * 8, off) in
  let u2 = wr32(st + tbl_off, idx * 8 + 4, len) in
  st + (u1 & 0) + (u2 & 0);

fn manifest_scan_step(acc:int, i:int, st:int) -> int =
  let ls = sget(st, 8) in
  let ch = ub(st + sget(st, 22), ls + i) in
  ch != 9 ? acc :
  let t = sget(st, 15) in
  let s0 = t == 0 ? sset(sset(st, 16, i), 17, ls + i + 1) :
           (t == 1 ? sset(st, 18, ls + i - sget(st, 17)) : st) in
  let s1 = sset(s0, 15, t + 1) in
  acc + (s1 & 0);

fn check_manifest_line(st:int, ls:int, le:int) -> int =
  sget(st, 7) != 0 ? 0 :
  let len = le - ls in
  len <= 0 ? 0 :
  ub(st + sget(st, 22), ls) == 35 ? 0 :
  let s0 = sset(sset(sset(sset(sset(st, 8, ls), 15, 0), 16, 0), 17, 0), 18, 0) in
  let r0 = iterate(manifest_scan_step, len, 0, s0) in
  let s1 = s0 + (r0 & 0) in
  let tabs = sget(s1, 15) in
  let c0_len = sget(s1, 16) in
  let c1_start = sget(s1, 17) in
  let c1_len = sget(s1, 18) in
  tabs != 6 || c0_len <= 0 || c1_len <= 0 ? sset(s1, 7, 6) :
  let cnt = sget(s1, 5) in
  cnt >= 1024 ? sset(s1, 7, 6) :
  tbl_find_dup(s1, 65536, cnt, ls, c0_len) != 0 ? sset(s1, 7, 2) :
  tbl_find_dup(s1, 73728, cnt, c1_start, c1_len) != 0 ? sset(s1, 7, 3) :
  let u1 = tbl_store(s1, 65536, cnt, ls, c0_len) in
  let u2 = tbl_store(u1, 73728, cnt, c1_start, c1_len) in
  sset(u2, 5, cnt + 1);

fn manifest_line_step(acc:int, i:int, st:int) -> int =
  sget(st, 7) != 0 ? acc :
  let n = sget(st, 4) in
  let base = st + sget(st, 22) in
  let is_end = (i == n) || (ub(base, i) == 10) ? 1 : 0 in
  is_end == 0 ? acc :
  let le = (i > acc && ub(base, i - 1) == 13) ? (i - 1) : i in
  let u = check_manifest_line(st, acc, le) in
  (i + 1) + (u & 0);

fn is_lhex(c:int) -> int =
  (c >= 48 && c <= 57) || (c >= 97 && c <= 102) ? 1 : 0;

fn hex64_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  is_lhex(ub(st + sget(st, 22), sget(st, 8) + i));

fn check_sums_line(st:int, ls:int, le:int) -> int =
  sget(st, 7) != 0 ? 0 :
  let len = le - ls in
  len <= 0 ? 0 :
  let base = st + sget(st, 22) in
  ub(base, ls) == 35 ? 0 :
  len < 67 ? sset(st, 7, 4) :
  ub(base, ls + 64) != 32 || ub(base, ls + 65) != 32 ? sset(st, 7, 4) :
  let s0 = sset(st, 8, ls) in
  let hok = iterate(hex64_step, 64, 1, s0) in
  hok == 0 ? sset(s0, 7, 4) :
  let fn_start = ls + 66 in
  let fn_len = le - fn_start in
  fn_len <= 0 ? sset(s0, 7, 4) :
  let cnt = sget(s0, 6) in
  cnt >= 1024 ? sset(s0, 7, 4) :
  tbl_find_dup(s0, 81920, cnt, fn_start, fn_len) != 0 ? sset(s0, 7, 5) :
  let u1 = tbl_store(s0, 81920, cnt, fn_start, fn_len) in
  let u2 = tbl_store(u1, 90112, cnt, ls, 64) in
  sset(u2, 6, cnt + 1);

fn sums_line_step(acc:int, i:int, st:int) -> int =
  sget(st, 7) != 0 ? acc :
  let n = sget(st, 4) in
  let base = st + sget(st, 22) in
  let is_end = (i == n) || (ub(base, i) == 10) ? 1 : 0 in
  is_end == 0 ? acc :
  let le = (i > acc && ub(base, i - 1) == 13) ? (i - 1) : i in
  let u = check_sums_line(st, acc, le) in
  (i + 1) + (u & 0);

fn copy_dir_step(acc:int, i:int, st:int) -> int =
  let u = wr_b(st + 16384, i, ub(sget(st, 25), i)) in acc + (u & 0);

fn copy_fn_step(acc:int, i:int, st:int) -> int =
  let dlen = sget(st, 26) in
  let u = wr_b(st + 16384, dlen + i, ub(st + 393216, sget(st, 27) + i)) in
  acc + (u & 0);

fn cmp_hex64_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  ub(st + 9216, i) == ub(st + 393216, sget(st, 28) + i) ? 1 : 0;

effect(openat, read, close)
fn verify_hash_step(acc:int, i:int, st:int) -> int =
  sget(st, 7) != 0 ? acc :
  let fn_off = rd32(st + 81920, i * 8) & 4294967295 in
  let fn_len = rd32(st + 81920, i * 8 + 4) & 4294967295 in
  let hx_off = rd32(st + 90112, i * 8) & 4294967295 in
  let dlen = sget(st, 26) in
  let s0 = sset(sset(st, 27, fn_off), 28, hx_off) in
  let _cd = iterate(copy_dir_step, dlen, 0, s0) in
  let _cf = iterate(copy_fn_step, fn_len, 0, s0 + (_cd & 0)) in
  let _nul = wr_b(s0 + 16384 + ((_cd + _cf) & 0), dlen + fn_len, 0) in
  let flen = read_file(s0 + (_nul & 0), s0 + 16384, 655360) in
  flen < 0 ? sset(s0, 7, 7) :
  let _h = s256_hash_buf_hex(s0 + 8192, s0 + 655360, flen, s0 + 9216) in
  let ok = iterate(cmp_hex64_step, 64, 1, s0 + (_h & 0)) in
  ok == 0 ? sset(s0, 7, 8) : sset(s0, 29, sget(s0, 29) + 1);

effect(write)
fn emit_ok(st:int) -> int =
  let o = ob_put4(sset(st, 0, 0), 71, 83, 95, 83) in // GS_S
  let o = ob_put4(o, 67, 72, 69, 77) in              // CHEM
  let o = ob_put4(o, 65, 95, 71, 65) in              // A_GA
  let o = ob_put4(o, 84, 69, 95, 79) in              // TE_O
  let o = ob_put(o, 75) in                           // K
  let o = ob_put_int(ob_put4(o, 32, 109, 61, 32), sget(st, 5)) in
  let o = ob_put_int(ob_put4(o, 32, 115, 61, 32), sget(st, 6)) in
  let o = ob_put_int(ob_put4(o, 32, 104, 61, 32), sget(st, 29)) in
  let o = ob_put(o, 10) in
  ob_flush(o);

effect(write)
fn emit_fail(st:int, code:int) -> int =
  let o = ob_put4(sset(st, 0, 0), 71, 83, 95, 83) in // GS_S
  let o = ob_put4(o, 67, 72, 69, 77) in              // CHEM
  let o = ob_put4(o, 65, 95, 70, 65) in              // A_FA
  let o = ob_put4(o, 73, 76, 32, 114) in             // IL r
  let o = ob_put_int(ob_put(ob_put(o, 99), 61), code) in
  let o = ob_put(o, 10) in
  ob_flush(o);

effect(openat, read, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? sys_exit(1) :
  let st = sys_mmap_rw(1048576) in
  st < 0 ? sys_exit(1) :
  let s0 = sset(sset(sset(sset(st, 5, 0), 6, 0), 7, 0), 29, 0) in
  let mlen = read_file(s0, cli_argv_ptr(1), 131072) in
  mlen < 0 ? (let f = emit_fail(s0, 1) in sys_exit(1 + (f & 0))) :
  let s1 = sset(sset(s0, 4, mlen), 22, 131072) in
  let r1 = iterate(manifest_line_step, mlen + 1, 0, s1) in
  let err1 = sget(s1 + (r1 & 0), 7) in
  err1 != 0 ? (let f = emit_fail(s1, err1) in sys_exit(err1 + (f & 0))) :
  let sums_path = cli_argv_ptr(2) in
  let slen = read_file(s1, sums_path, 393216) in
  slen < 0 ? (let f = emit_fail(s1, 1) in sys_exit(1 + (f & 0))) :
  let s2 = sset(sset(sset(s1, 4, slen), 22, 393216), 25, sums_path) in
  let r2 = iterate(sums_line_step, slen + 1, 0, s2) in
  let err2 = sget(s2 + (r2 & 0), 7) in
  err2 != 0 ? (let f = emit_fail(s2, err2) in sys_exit(err2 + (f & 0))) :
  let sp_len = cstrlen(sums_path) in
  let dlen = iterate(last_slash_step, sp_len, 0, s2) in
  let s3 = sset(s2, 26, dlen) in
  let scnt = sget(s3, 6) in
  let r3 = iterate(verify_hash_step, scnt, 0, s3) in
  let err3 = sget(s3 + (r3 & 0), 7) in
  err3 != 0 ? (let f = emit_fail(s3, err3) in sys_exit(err3 + (f & 0))) :
  let fl = emit_ok(s3) in
  sys_exit(0 + (fl & 0));
