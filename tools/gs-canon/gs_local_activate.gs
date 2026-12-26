// Shared pure-GS zero-libc FIPS 180-4 SHA-256 helper (extracted from scripts/pure-gs/gs_release_seal.gs).
// Does NOT touch src/selfhost/sha256.gs.
// Context layout at `c` (1024 B):
//   c +   0 ..  31 : H[0..7] (big-endian u32)
//   c +  32 ..  95 : block[64]
//   c +  96 .. 103 : total_bits (le u64)
//   c + 104 .. 111 : blen (le u64)
//   c + 128 .. 159 : working vars a..h
//   c + 240 .. 303 : hex64 ASCII digest output
//   c + 320 .. 575 : K[0..63]
//   c + 640 .. 895 : W[0..63]

fn s256_m32(x:int) -> int = x & 4294967295;
fn s256_rotr32(x:int, n:int) -> int = s256_m32((s256_m32(x) >> n) | (s256_m32(x) << (32 - n)));
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);

effect(mmap)
fn s256_get_u32(b:int, o:int) -> int =
  (buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3);

effect(mmap)
fn s256_set_u32(b:int, o:int, v:int) -> int =
  let u = s256_m32(v) in
  let _0 = buf_set_byte(b, o, (u >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (u >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (u >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, u & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn rd_u16_le(b:int, o:int) -> int = buf_byte(b, o) | (buf_byte(b, o + 1) << 8);

effect(mmap)
fn rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);

effect(mmap)
fn rd_u64_le(b:int, o:int) -> int = rd_u32_le(b, o) | (rd_u32_le(b, o + 4) << 32);

effect(mmap)
fn wr_u64_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(b, o + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(b, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(b, o + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(b, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

// ---- FIPS 180-4 SHA-256 ----
effect(mmap)
fn s256_init_k0(c:int) -> int =
  let _0 = s256_set_u32(c, 320, 1116352408) in let _1 = s256_set_u32(c, 324, 1899447441) in
  let _2 = s256_set_u32(c, 328, 3049323471) in let _3 = s256_set_u32(c, 332, 3921009573) in
  let _4 = s256_set_u32(c, 336, 961987163) in let _5 = s256_set_u32(c, 340, 1508970993) in
  let _6 = s256_set_u32(c, 344, 2453635748) in let _7 = s256_set_u32(c, 348, 2870763221) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k1(c:int) -> int =
  let _0 = s256_set_u32(c, 352, 3624381080) in let _1 = s256_set_u32(c, 356, 310598401) in
  let _2 = s256_set_u32(c, 360, 607225278) in let _3 = s256_set_u32(c, 364, 1426881987) in
  let _4 = s256_set_u32(c, 368, 1925078388) in let _5 = s256_set_u32(c, 372, 2162078206) in
  let _6 = s256_set_u32(c, 376, 2614888103) in let _7 = s256_set_u32(c, 380, 3248222580) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k2(c:int) -> int =
  let _0 = s256_set_u32(c, 384, 3835390401) in let _1 = s256_set_u32(c, 388, 4022224774) in
  let _2 = s256_set_u32(c, 392, 264347078) in let _3 = s256_set_u32(c, 396, 604807628) in
  let _4 = s256_set_u32(c, 400, 770255983) in let _5 = s256_set_u32(c, 404, 1249150122) in
  let _6 = s256_set_u32(c, 408, 1555081692) in let _7 = s256_set_u32(c, 412, 1996064986) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k3(c:int) -> int =
  let _0 = s256_set_u32(c, 416, 2554220882) in let _1 = s256_set_u32(c, 420, 2821834349) in
  let _2 = s256_set_u32(c, 424, 2952996808) in let _3 = s256_set_u32(c, 428, 3210313671) in
  let _4 = s256_set_u32(c, 432, 3336571891) in let _5 = s256_set_u32(c, 436, 3584528711) in
  let _6 = s256_set_u32(c, 440, 113926993) in let _7 = s256_set_u32(c, 444, 338241895) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k4(c:int) -> int =
  let _0 = s256_set_u32(c, 448, 666307205) in let _1 = s256_set_u32(c, 452, 773529912) in
  let _2 = s256_set_u32(c, 456, 1294757372) in let _3 = s256_set_u32(c, 460, 1396182291) in
  let _4 = s256_set_u32(c, 464, 1695183700) in let _5 = s256_set_u32(c, 468, 1986661051) in
  let _6 = s256_set_u32(c, 472, 2177026350) in let _7 = s256_set_u32(c, 476, 2456956037) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k5(c:int) -> int =
  let _0 = s256_set_u32(c, 480, 2730485921) in let _1 = s256_set_u32(c, 484, 2820302411) in
  let _2 = s256_set_u32(c, 488, 3259730800) in let _3 = s256_set_u32(c, 492, 3345764771) in
  let _4 = s256_set_u32(c, 496, 3516065817) in let _5 = s256_set_u32(c, 500, 3600352804) in
  let _6 = s256_set_u32(c, 504, 4094571909) in let _7 = s256_set_u32(c, 508, 275423344) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k6(c:int) -> int =
  let _0 = s256_set_u32(c, 512, 430227734) in let _1 = s256_set_u32(c, 516, 506948616) in
  let _2 = s256_set_u32(c, 520, 659060556) in let _3 = s256_set_u32(c, 524, 883997877) in
  let _4 = s256_set_u32(c, 528, 958139571) in let _5 = s256_set_u32(c, 532, 1322822218) in
  let _6 = s256_set_u32(c, 536, 1537002063) in let _7 = s256_set_u32(c, 540, 1747873779) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k7(c:int) -> int =
  let _0 = s256_set_u32(c, 544, 1955562222) in let _1 = s256_set_u32(c, 548, 2024104815) in
  let _2 = s256_set_u32(c, 552, 2227730452) in let _3 = s256_set_u32(c, 556, 2361852424) in
  let _4 = s256_set_u32(c, 560, 2428436474) in let _5 = s256_set_u32(c, 564, 2756734187) in
  let _6 = s256_set_u32(c, 568, 3204031479) in let _7 = s256_set_u32(c, 572, 3329325298) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init(c:int) -> int =
  let _k0 = s256_init_k0(c) in let _k1 = s256_init_k1(c) in
  let _k2 = s256_init_k2(c) in let _k3 = s256_init_k3(c) in
  let _k4 = s256_init_k4(c) in let _k5 = s256_init_k5(c) in
  let _k6 = s256_init_k6(c) in let _k7 = s256_init_k7(c) in
  let _h0 = s256_set_u32(c, 0, 1779033703) in let _h1 = s256_set_u32(c, 4, 3144134277) in
  let _h2 = s256_set_u32(c, 8, 1013904242) in let _h3 = s256_set_u32(c, 12, 2773480762) in
  let _h4 = s256_set_u32(c, 16, 1359893119) in let _h5 = s256_set_u32(c, 20, 2600822924) in
  let _h6 = s256_set_u32(c, 24, 528734635) in let _h7 = s256_set_u32(c, 28, 1541459225) in
  let _tl = wr_u64_le(c, 96, 0) in
  let _bl = wr_u64_le(c, 104, 0) in
  (_k0+_k1+_k2+_k3+_k4+_k5+_k6+_k7+_h0+_h1+_h2+_h3+_h4+_h5+_h6+_h7+_tl+_bl) & 0;

effect(mmap)
fn s256_load_w_step(acc:int, i:int, c:int) -> int =
  let w = s256_get_u32(c, 32 + i * 4) in
  let _s = s256_set_u32(c, 640 + i * 4, w) in
  acc + (_s & 0);

effect(mmap)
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

effect(mmap)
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

effect(mmap)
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

effect(mmap)
fn s256_feed_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl, buf_byte(src, i)) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let _cm = s256_compress(c + (_b & 0)) in
     let _wb = wr_u64_le(c + (_cm & 0), 104, 0) in
     src + (_wb & 0)) :
    (let _wb = wr_u64_le(c + (_b & 0), 104, nbl) in
     src + (_wb & 0));

effect(mmap)
fn s256_update(c:int, src:int, n:int) -> int =
  let tl = rd_u64_le(c, 96) + n * 8 in
  let _wt = wr_u64_le(c, 96, tl) in
  let _f = n > 0 ? iterate(s256_feed_step, n, src, c + (_wt & 0)) : 0 in
  (_wt + _f) & 0;

effect(mmap)
fn s256_zero_pad_step(acc:int, i:int, c:int) -> int =
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl + i, 0) in
  acc + (_b & 0);

effect(mmap)
fn s256_hex_step(acc:int, i:int, c:int) -> int =
  let v = buf_byte(c, i) in
  let _0 = buf_set_byte(c, 240 + i * 2, s256_hex_nib(v >> 4)) in
  let _1 = buf_set_byte(c, 240 + i * 2 + 1, s256_hex_nib(v)) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn s256_final_hex(c:int) -> int =
  let bits = rd_u64_le(c, 96) in
  let bl0 = rd_u64_le(c, 104) in
  let _p1 = buf_set_byte(c, 32 + bl0, 128) in
  let bl1 = bl0 + 1 in
  let c1 = c + (_p1 & 0) in
  let _wb1 = wr_u64_le(c1, 104, bl1) in
  let c2 = bl1 > 56 ?
    (let _z = (64 - bl1) > 0 ? iterate(s256_zero_pad_step, 64 - bl1, 0, c1 + (_wb1 & 0)) : 0 in
     let _cm = s256_compress(c1 + (_z & 0)) in
     let _w0 = wr_u64_le(c1 + (_cm & 0), 104, 0) in
     c1 + (_w0 & 0)) :
    (c1 + (_wb1 & 0)) in
  let bl2 = rd_u64_le(c2, 104) in
  let _z2 = (56 - bl2) > 0 ? iterate(s256_zero_pad_step, 56 - bl2, 0, c2) : 0 in
  let c3 = c2 + (_z2 & 0) in
  let _t0 = s256_set_u32(c3, 88, (bits >> 32) & 4294967295) in
  let _t1 = s256_set_u32(c3, 92, bits & 4294967295) in
  let _cm = s256_compress(c3 + ((_t0 + _t1) & 0)) in
  let _hx = iterate(s256_hex_step, 32, 0, c3 + (_cm & 0)) in
  (_hx + _cm) & 0;


// Pure-GS zero-libc local atomic activation & receipt engine.
// Replaces scripts/gs-local-activate.py (zero Python, zero libc, env={}).
// Reuses shared_sha256_pure.gs verbatim (does NOT touch src/selfhost/sha256.gs).
// Guarantees: O_NOFOLLOW, flock(LOCK_EX), fsync+rename, atomic symlink switch,
// idempotent replay, auto-rollback on confirm failure, explicit rollback with
// fail-closed prev_target check, --dry-run, and --self-test (6/6 scenarios).

fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;
effect(mmap)
fn sget(st:int, slot:int) -> int = rd_u64_le(st, slot * 8);
effect(mmap)
fn sset(st:int, slot:int, val:int) -> int =
  let u = wr_u64_le(st, slot * 8, val) in st + (u & 0);

// Generic buffer writer (dst ptr in slot 1, pos in slot 2)
effect(mmap)
fn bp_set(st:int, dst:int, pos:int) -> int =
  sset(sset(st, 1, dst), 2, pos);
effect(mmap)
fn bp_put(st:int, b:int) -> int =
  let p = sget(st, 2) in
  let u = wr_b(sget(st, 1), p, b) in
  sset(st + (u & 0), 2, p + 1);
effect(mmap)
fn bp_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  bp_put(bp_put(bp_put(bp_put(st, a), b), c), d);

effect(mmap)
fn bp_copy_cstr_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  let b = ub(sget(st, 4), i) in
  b == 0 ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  let u = bp_put(st, b) in acc + (u & 0);
effect(mmap)
fn bp_put_cstr(st:int, ptr:int) -> int =
  let s0 = sset(sset(st, 4, ptr), 5, 0) in
  let r = iterate(bp_copy_cstr_step, 4096, 0, s0) in
  s0 + (r & 0);

effect(mmap)
fn bp_copy_n_step(acc:int, i:int, st:int) -> int =
  let u = bp_put(st, ub(sget(st, 4), i)) in acc + (u & 0);
effect(mmap)
fn bp_put_n(st:int, ptr:int, n:int) -> int =
  let s0 = sset(st, 4, ptr) in
  let r = n > 0 ? iterate(bp_copy_n_step, n, 0, s0) : 0 in
  s0 + (r & 0);

// JSON-escaped string writer
effect(mmap)
fn bp_put_jchr(st:int, b:int) -> int =
  b == 34 ? bp_put(bp_put(st, 92), 34) :
  b == 92 ? bp_put(bp_put(st, 92), 92) :
  b == 10 ? bp_put(bp_put(st, 92), 110) :
  b == 13 ? bp_put(bp_put(st, 92), 114) :
  b == 9  ? bp_put(bp_put(st, 92), 116) :
  b < 32  ? bp_put(st, 32) :
  bp_put(st, b);
effect(mmap)
fn bp_put_jstr_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  let b = ub(sget(st, 4), i) in
  b == 0 ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  let u = bp_put_jchr(st, b) in acc + (u & 0);
effect(mmap)
fn bp_put_jstr(st:int, ptr:int) -> int =
  let s0 = bp_put(st, 34) in
  let s1 = sset(sset(s0, 4, ptr), 5, 0) in
  let r = iterate(bp_put_jstr_step, 4096, 0, s1) in
  bp_put(s1 + (r & 0), 34);
effect(mmap)
fn bp_put_jstr_or_null(st:int, ptr:int) -> int =
  ptr == 0 ? bp_put4(st, 110, 117, 108, 108) : bp_put_jstr(st, ptr);
effect(mmap)
fn bp_put_bool(st:int, v:int) -> int =
  v != 0 ? bp_put4(st, 116, 114, 117, 101) : bp_put(bp_put4(st, 102, 97, 108, 115), 101);

// Unsigned int decimal writer
effect(mmap)
fn rev_dig_step(acc:int, i:int, st:int) -> int =
  acc <= 0 ? 0 :
  let c = sget(st, 3) in
  let u = wr_b(st, 330000 + c, 48 + (acc % 10)) in
  let s1 = sset(st + (u & 0), 3, c + 1) in
  (acc / 10) + (s1 & 0);
effect(mmap)
fn emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 3) in
  let u = bp_put(st, ub(st, 330000 + (cnt - 1 - i))) in
  acc + (u & 0);
effect(mmap)
fn bp_put_uint(st:int, v:int) -> int =
  v == 0 ? bp_put(st, 48) :
  let s1 = sset(st, 3, 0) in
  let r0 = iterate(rev_dig_step, 20, v, s1) in
  let cnt = sget(s1 + (r0 & 0), 3) in
  let r1 = iterate(emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

effect(mmap)
fn bp_put_int(st:int, v:int) -> int =
  v < 0 ? (let s1 = bp_put(st, 45) in bp_put_uint(s1, 0 - v)) :
  bp_put_uint(st, v);

// String pool @ st + 262144 (cursor in slot 0)
effect(mmap)
fn pool_begin(st:int) -> int = bp_set(st, st + 262144, sget(st, 0));
effect(mmap)
fn pool_end(st:int) -> int =
  let start = sget(st, 0) in
  let s1 = bp_put(st, 0) in
  let s2 = sset(s1, 0, sget(s1, 2)) in
  st + 262144 + start + (s2 & 0);

// C-string helpers
effect(mmap)
fn cstr_len_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  ub(sget(st, 4), i) == 0 ? (let u = sset(st, 5, 1) in acc + (u & 0)) : acc + 1;
effect(mmap)
fn cstr_len(st:int, ptr:int) -> int =
  ptr == 0 ? 0 :
  let s0 = sset(sset(st, 4, ptr), 5, 0) in
  iterate(cstr_len_step, 8192, 0, s0);

effect(mmap)
fn cstr_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  sget(st, 5) != 0 ? acc :
  let a = ub(sget(st, 4), i) in
  let b = ub(sget(st, 6), i) in
  a != b ? 0 :
  a == 0 ? (let u = sset(st, 5, 1) in 1 + (u & 0)) : 1;
effect(mmap)
fn cstr_eq(st:int, a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  let s0 = sset(sset(sset(st, 4, a), 6, b), 5, 0) in
  iterate(cstr_eq_step, 4096, 1, s0);

effect(mmap)
fn last_slash_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  let b = ub(sget(st, 4), i) in
  b == 0 ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  b == 47 ? i : acc;
effect(mmap)
fn last_slash(st:int, ptr:int) -> int =
  let s0 = sset(sset(st, 4, ptr), 5, 0) in
  iterate(last_slash_step, 4096, 0 - 1, s0);

effect(mmap)
fn basename_ptr(st:int, ptr:int) -> int =
  ptr == 0 ? 0 :
  let idx = last_slash(st, ptr) in
  idx < 0 ? ptr : ptr + idx + 1;

// dirname into pool
effect(mmap)
fn dirname_pool(st:int, ptr:int) -> int =
  let idx = last_slash(st, ptr) in
  idx < 0 ? pool_end(bp_put(pool_begin(st), 46)) :
  idx == 0 ? pool_end(bp_put(pool_begin(st), 47)) :
  pool_end(bp_put_n(pool_begin(st), ptr, idx));

// Path join: a + "/" + b into pool
effect(mmap)
fn path_join(st:int, a:int, b:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put_cstr(p, a) in
  let p = bp_put(p, 47) in
  let p = bp_put_cstr(p, b) in
  pool_end(p);

// Infer version from target path (matching Python _infer_version_from_target)
effect(mmap)
fn infer_version(st:int, target:int) -> int =
  target == 0 ? s_none(st) :
  let len = cstr_len(st, target) in
  len == 0 ? s_none(st) :
  let d = dirname_pool(st, target) in
  let b = basename_ptr(st, d) in
  (b == 0 || ub(b, 0) == 0 || cstr_eq(st, b, s_slash(st)) == 1 || cstr_eq(st, b, s_bin(st)) == 1 || cstr_eq(st, b, s_src(st)) == 1) ?
    basename_ptr(st, target) : b;

// Check substring in buffer
effect(mmap)
fn match_at_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  ub(sget(st, 7), sget(st, 8) + i) == ub(sget(st, 4), i) ? 1 : 0;
effect(mmap)
fn contains_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? 1 :
  let nlen = sget(st, 9) in
  i + nlen > sget(st, 10) ? 0 :
  let s0 = sset(st, 8, i) in
  iterate(match_at_step, nlen, 1, s0);
effect(mmap)
fn buf_find(st:int, hay:int, hlen:int, needle:int) -> int =
  let nlen = cstr_len(st, needle) in
  nlen <= 0 ? 0 :
  nlen > hlen ? (0 - 1) :
  let s0 = sset(sset(sset(sset(st, 4, needle), 7, hay), 9, nlen), 10, hlen) in
  let idx = find_step_wrap(s0, hlen - nlen + 1) in
  idx;
effect(mmap)
fn find_idx_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let s0 = sset(st, 8, i) in
  let nlen = sget(st, 9) in
  iterate(match_at_step, nlen, 1, s0) == 1 ? i : (0 - 1);
fn find_step_wrap(st:int, lim:int) -> int =
  iterate(find_idx_step, lim, 0 - 1, st);

// Extract JSON string value (or null -> 0) for key needle like "\"prev_target\":"
effect(mmap)
fn jcopy_val_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  let b = ub(sget(st, 7), sget(st, 8) + i) in
  b == 34 ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  b == 0  ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  b == 92 ? (
    let nb = ub(sget(st, 7), sget(st, 8) + i + 1) in
    let u = bp_put(st, nb == 110 ? 10 : nb == 114 ? 13 : nb == 116 ? 9 : nb) in
    acc + (u & 0)
  ) :
  let u = bp_put(st, b) in acc + (u & 0);
effect(mmap)
fn skip_ws_step(acc:int, i:int, st:int) -> int =
  let b = ub(sget(st, 7), acc) in
  (b == 32 || b == 9 || b == 10 || b == 13) ? acc + 1 : acc;
effect(mmap)
fn json_get_str(st:int, hay:int, hlen:int, key_colon:int) -> int =
  let pos = buf_find(st, hay, hlen, key_colon) in
  pos < 0 ? 0 :
  let klen = cstr_len(st, key_colon) in
  let v0 = iterate(skip_ws_step, 32, pos + klen, sset(st, 7, hay)) in
  let b0 = ub(hay, v0) in
  b0 != 34 ? 0 :
  let p = pool_begin(st) in
  let s1 = sset(sset(sset(p, 7, hay), 8, v0 + 1), 5, 0) in
  let r = iterate(jcopy_val_step, 4096, 0, s1) in
  pool_end(s1 + (r & 0));

// Syscall helpers (O_RDONLY=0, O_WRONLY=1, O_CREAT=64, O_TRUNC=512, O_NOFOLLOW=131072, LOCK_EX=2, LOCK_UN=8)
effect(mkdir)
fn mkdir_one(path:int) -> int = sys_mkdir(path, 493);

effect(mmap, openat, write, close)
fn mkdir_p_step(acc:int, i:int, st:int) -> int =
  i == 0 ? acc :
  let b = ub(sget(st, 4), i) in
  (b != 47 && b != 0) ? acc :
  let u0 = wr_b(st + 210000, i, 0) in
  let rc = mkdir_one(st + 210000 + (u0 & 0)) in
  let u1 = wr_b(st + 210000, i, b) in
  acc + ((rc + u1) & 0);
effect(mkdir, mmap)
fn mkdir_p(st:int, path:int) -> int =
  let len = cstr_len(st, path) in
  len <= 0 ? 0 :
  let s0 = bp_set(st, st + 210000, 0) in
  let s1 = bp_put(bp_put_cstr(s0, path), 0) in
  let r = iterate(mkdir_p_step, len + 1, 0, sset(s1, 4, st + 210000)) in
  0 + (r & 0);

// readlink -> pointer in pool or 0 if not symlink
effect(readlink, mmap)
fn readlink_pool(st:int, path:int) -> int =
  let n = sys_readlink(path, st + 340000, 4095) in
  n <= 0 ? 0 :
  let u = wr_b(st + 340000, n, 0) in
  pool_end(bp_put_n(pool_begin(st), st + 340000 + (u & 0), n));

// file exists (regular file, O_NOFOLLOW)
effect(openat, close)
fn file_exists_nf(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 :
  let cl = sys_close(fd) in
  1 + (cl & 0);

// Streaming FIPS 180-4 SHA-256 of file using shared_sha256_pure.gs (O_NOFOLLOW)
effect(openat, read, close, mmap)
fn sha_feed_loop_step(acc:int, i:int, st:int) -> int =
  acc <= 0 ? acc :
  let fd = sget(st, 11) in
  let n = sys_read(fd, st + 4096, 65536) in
  n <= 0 ? n :
  let u = s256_update(st + 2048, st + 4096, n) in
  n + (u & 0);
effect(openat, read, close, mmap)
fn sha256_file_pool(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 :
  let c0 = s256_init(st + 2048) in
  let s1 = sset(st + (c0 & 0), 11, fd) in
  let r = iterate(sha_feed_loop_step, 16384, 1, s1) in
  let cl = sys_close(fd + (r & 0)) in
  let fh = s256_final_hex(st + 2048 + (cl & 0)) in
  pool_end(bp_put_n(pool_begin(st), st + 2288 + (fh & 0), 64));

// Copy file (O_NOFOLLOW src & tmp, fsync, rename, chmod 0755)
effect(openat, read, write, close, fsync, rename, fchmod, mmap)
fn copy_loop_step(acc:int, i:int, st:int) -> int =
  acc <= 0 ? acc :
  let sfd = sget(st, 11) in
  let dfd = sget(st, 12) in
  let n = sys_read(sfd, st + 4096, 65536) in
  n <= 0 ? n :
  let w = sys_write(dfd, st + 4096, n) in
  w != n ? (0 - 1) : n;
effect(openat, read, write, close, fsync, rename, fchmod, unlink, mmap, fork, execve, wait4)
fn copy_file_atomic(st:int, src:int, dst:int) -> int =
  let sfd = sys_openat(0 - 100, src, 131072, 0) in
  sfd < 0 ? (0 - 1) :
  let p = pool_begin(st) in
  let p = bp_put_cstr(p, dst) in
  let p = bp_put4(p, 46, 116, 109, 112) in
  let p = bp_put(p, 46) in
  let p = bp_put_int(p, sys_getpid()) in
  let tmp = pool_end(p) in
  let dfd = sys_openat(0 - 100, tmp, 131649, 493) in
  dfd < 0 ? (let c0 = sys_close(sfd) in (0 - 1) + (c0 & 0)) :
  let s1 = sset(sset(st, 11, sfd), 12, dfd) in
  let r = iterate(copy_loop_step, 16384, 1, s1) in
  let fc = sys_fchmod(dfd + (r & 0), 493) in
  let fs = r >= 0 ? sys_fsync(dfd + (fc & 0)) : (0 - 1) in
  let c1 = sys_close(sfd + ((r + fc + fs) & 0)) in
  let c2 = sys_close(dfd + ((r + fc + fs + c1) & 0)) in
  (r < 0 || fs < 0) ? (let u = sys_unlink(tmp + ((c1 + c2) & 0)) in (0 - 1) + ((fc + c1 + c2 + u) & 0)) :
  let rn = sys_rename(tmp + ((c1 + c2) & 0), dst) in
  rn + ((fc + c1 + c2) & 0);

// Atomic write bytes to path (O_NOFOLLOW | O_CREAT | O_WRONLY | O_TRUNC = 131649, mode 0644 = 420)
effect(openat, write, close, fsync, rename, unlink, mmap, fork, execve, wait4)
fn atomic_write_buf(st:int, path:int, buf:int, len:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put_cstr(p, path) in
  let p = bp_put4(p, 46, 116, 109, 112) in
  let p = bp_put(p, 46) in
  let p = bp_put_int(p, sys_getpid()) in
  let tmp = pool_end(p) in
  let fd = sys_openat(0 - 100, tmp, 131649, 420) in
  fd < 0 ? (0 - 1) :
  let w = sys_write(fd, buf, len) in
  let fs = w == len ? sys_fsync(fd + (w & 0)) : (0 - 1) in
  let cl = sys_close(fd + ((w + fs) & 0)) in
  (w != len || fs < 0) ? (let u = sys_unlink(tmp + (cl & 0)) in (0 - 1) + ((cl + u) & 0)) :
  sys_rename(tmp + (cl & 0), path) + (cl & 0);

// Atomic POSIX symlink switch
effect(mkdir, symlink, rename, unlink, mmap, fork, execve, wait4)
fn atomic_symlink_switch(st:int, link_path:int, target:int) -> int =
  let par = dirname_pool(st, link_path) in
  let mk = mkdir_p(st, par) in
  let base = basename_ptr(st, link_path) in
  let p = pool_begin(st) in
  let p = bp_put_cstr(p, par) in
  let p = bp_put(p, 47) in
  let p = bp_put(p, 46) in
  let p = bp_put_cstr(p, base) in
  let p = bp_put4(p, 46, 116, 109, 112) in
  let p = bp_put(p, 46) in
  let p = bp_put_int(p, sys_getpid()) in
  let tmp = pool_end(p) in
  let u0 = sys_unlink(tmp + (mk & 0)) in
  let sy = sys_symlink(target, tmp + (u0 & 0)) in
  sy < 0 ? (sy + ((mk + u0) & 0)) :
  sys_rename(tmp + (sy & 0), link_path) + ((mk + u0) & 0);

// Read file into buffer (O_NOFOLLOW), returns bytes read or -1
effect(openat, read, close)
fn read_file_nf(path:int, buf:int, max_n:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, buf, max_n) in
  let cl = sys_close(fd + (n & 0)) in
  n < 0 ? ((0 - 1) + (cl & 0)) :
  let u = wr_b(buf, n, 0) in
  n + ((cl + u) & 0);

// Substitute {ACTIVE} and {VERSION} in a token into pool
effect(mmap)
fn subst_tok_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  let src = sget(st, 4) in
  let rem = sget(st, 13) in
  i < rem ? acc :
  let b = ub(src, i) in
  b == 0 ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  (b == 123 && ub(src, i+1) == 65 && ub(src, i+2) == 67 && ub(src, i+3) == 84 && ub(src, i+4) == 73 && ub(src, i+5) == 86 && ub(src, i+6) == 69 && ub(src, i+7) == 125) ?
    (let u = bp_put_cstr(st, sget(st, 14)) in let u2 = sset(st, 13, i + 8) in acc + ((u + u2) & 0)) :
  (b == 123 && ub(src, i+1) == 86 && ub(src, i+2) == 69 && ub(src, i+3) == 82 && ub(src, i+4) == 83 && ub(src, i+5) == 73 && ub(src, i+6) == 79 && ub(src, i+7) == 78 && ub(src, i+8) == 125) ?
    (let u = bp_put_cstr(st, sget(st, 15)) in let u2 = sset(st, 13, i + 9) in acc + ((u + u2) & 0)) :
  let u = bp_put(st, b) in acc + (u & 0);
effect(mmap)
fn subst_tok(st:int, tok:int, active:int, ver:int) -> int =
  let p = pool_begin(st) in
  let s1 = sset(sset(sset(sset(sset(p, 4, tok), 5, 0), 13, 0), 14, active), 15, ver) in
  let r = iterate(subst_tok_step, 4096, 0, s1) in
  pool_end(s1 + (r & 0));

// Build confirm argv into st + 1024..1528, store count in slot 33
effect(mmap)
fn build_argv_step(acc:int, i:int, st:int) -> int =
  let raw = sget(st, 16) != 0 ? cli_argv_ptr(sget(st, 32) + i) : rd_u64_le(sget(st, 17), i * 8) in
  let tok = subst_tok(st, raw, sget(st, 14), sget(st, 15)) in
  let u = wr_u64_le(st, 1024 + i * 8, tok) in
  acc + (u & 0);

// Run confirming command via fork/execve/wait4, capture stdout/stderr
effect(openat, read, write, close, dup2, fork, execve, wait4, unlink, getpid, mmap)
fn run_confirm(st:int, active:int, ver:int, from_cli:int, arr_ptr:int, cnt:int) -> int =
  let pid0 = sys_getpid() in
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 97, 99, 111, 95) in
  let out_p = pool_end(bp_put_int(p, pid0)) in
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 97, 99, 101, 95) in
  let err_p = pool_end(bp_put_int(p, pid0)) in
  let s1 = sset(sset(sset(sset(st, 14, active), 15, ver), 16, from_cli), 17, arr_ptr) in
  let rb = iterate(build_argv_step, cnt, 0, s1) in
  let un = wr_u64_le(st + (rb & 0), 1024 + cnt * 8, 0) in
  let ue = wr_u64_le(st, 1536, 0) in
  let uw = wr_u64_le(st, 1544, 0) in
  let cmd0 = rd_u64_le(st, 1024) in
  // Resolve command via /usr/bin/env if no slash in cmd0
  let has_sl = last_slash(st, cmd0) >= 0 ? 1 : 0 in
  let pid = sys_fork() + ((un + ue + uw) & 0) in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let ofd = sys_openat(0 - 100, out_p, 577, 420) in
    let efd = sys_openat(0 - 100, err_p, 577, 420) in
    let d1 = ofd >= 0 ? sys_dup2(ofd, 1) : 0 in
    let d2 = efd >= 0 ? sys_dup2(efd, 2) : 0 in
    let c1 = ofd >= 0 ? sys_close(ofd + (d1 & 0)) : 0 in
    let c2 = efd >= 0 ? sys_close(efd + (d2 & 0)) : 0 in
    let ex = has_sl == 1 ? sys_execve(cmd0 + ((d1+d2+c1+c2) & 0), st + 1024, st + 1536) :
      (let env_p = s_usr_bin_env(st) in
       let sh_u0 = wr_u64_le(st, 1600, env_p) in
       let cp = iterate(cp_argv_step, cnt + 1, 0, st + (sh_u0 & 0)) in
       sys_execve(env_p + (cp & 0), st + 1600, st + 1536)) in
    sys_exit(127 + (ex & 0))
  ) : (
    let wp = sys_wait4(pid, st + 1544, 0, 0) in
    let ws = rd_u64_le(st, 1544) in
    let rc = ((ws & 127) != 0 ? (128 + (ws & 127)) : ((ws >> 8) & 255)) + (wp & 0) in
    let on = read_file_nf(out_p, st + 4096, 512) in
    let en = read_file_nf(err_p, st + 140000, 512) in
    let uo = sys_unlink(out_p) in
    let uerr = sys_unlink(err_p) in
    let s2 = sset(sset(st, 18, on > 0 ? trim_nl(st + 4096, on) : 0), 19, en > 0 ? trim_nl(st + 140000, en) : 0) in
    let u3 = wr_b(st + 4096, sget(s2, 18), 0) in
    let u4 = wr_b(st + 140000, sget(s2, 19), 0) in
    rc + ((uo + uerr + u3 + u4) & 0)
  );
effect(mmap)
fn cp_argv_step(acc:int, i:int, st:int) -> int =
  let u = wr_u64_le(st, 1608 + i * 8, rd_u64_le(st, 1024 + i * 8)) in
  acc + (u & 0);
fn trim_nl_step(n:int, i:int, buf:int) -> int =
  (n > 0 && (ub(buf, n - 1) == 10 || ub(buf, n - 1) == 13)) ? (n - 1) : n;
fn trim_nl(buf:int, n:int) -> int = iterate(trim_nl_step, n, n, buf);

// Write lock helper
effect(openat, flock, close, mmap)
fn lock_open(st:int, state_dir:int) -> int =
  let lp = path_join(st, state_dir, s_lockname(st)) in
  let fd = sys_openat(0 - 100, lp, 131138, 420) in
  fd < 0 ? (0 - 1) :
  let fl = sys_flock(fd, 2) in
  fl < 0 ? (let c = sys_close(fd) in (0 - 1) + (c & 0)) : fd;
effect(flock, close)
fn lock_close(fd:int) -> int =
  fd < 0 ? 0 :
  let u = sys_flock(fd, 8) in
  sys_close(fd) + (u & 0);

// Print helper
effect(write, mmap)
fn write_err(st:int, msg:int) -> int = sys_write(2, msg, cstr_len(st, msg));
effect(write)
fn write_out(buf:int, len:int) -> int = sys_write(1, buf, len);

effect(mmap)
fn s_none(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 110, 111, 110, 101) in
  pool_end(p);

effect(mmap)
fn s_slash(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 47) in
  pool_end(p);

effect(mmap)
fn s_bin(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 98) in
  let p = bp_put(p, 105) in
  let p = bp_put(p, 110) in
  pool_end(p);

effect(mmap)
fn s_src(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 114) in
  let p = bp_put(p, 99) in
  pool_end(p);

effect(mmap)
fn s_lockname(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 46, 97, 99, 116) in
  let p = bp_put4(p, 105, 118, 97, 116) in
  let p = bp_put4(p, 101, 46, 108, 111) in
  let p = bp_put(p, 99) in
  let p = bp_put(p, 107) in
  pool_end(p);

effect(mmap)
fn s_receipts(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 114, 101, 99, 101) in
  let p = bp_put4(p, 105, 112, 116, 115) in
  pool_end(p);

effect(mmap)
fn s_versions(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 118, 101, 114, 115) in
  let p = bp_put4(p, 105, 111, 110, 115) in
  pool_end(p);

effect(mmap)
fn s_dotjson(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 46, 106, 115, 111) in
  let p = bp_put(p, 110) in
  pool_end(p);

effect(mmap)
fn s_curpref(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 99, 117, 114, 114) in
  let p = bp_put4(p, 101, 110, 116, 45) in
  pool_end(p);

effect(mmap)
fn s_usr_bin_env(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 117, 115, 114) in
  let p = bp_put4(p, 47, 98, 105, 110) in
  let p = bp_put4(p, 47, 101, 110, 118) in
  pool_end(p);

effect(mmap)
fn s_def_state(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 115, 114, 118) in
  let p = bp_put4(p, 47, 114, 101, 108) in
  let p = bp_put4(p, 101, 97, 115, 101) in
  let p = bp_put4(p, 115, 47, 103, 115) in
  let p = bp_put4(p, 45, 99, 111, 100) in
  let p = bp_put4(p, 101, 45, 108, 111) in
  let p = bp_put4(p, 99, 97, 108, 45) in
  let p = bp_put4(p, 97, 99, 116, 105) in
  let p = bp_put4(p, 118, 97, 116, 105) in
  let p = bp_put(p, 111) in
  let p = bp_put(p, 110) in
  pool_end(p);

effect(mmap)
fn s_def_cons(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 103, 115, 45, 99) in
  let p = bp_put(p, 111) in
  let p = bp_put(p, 100) in
  let p = bp_put(p, 101) in
  pool_end(p);

effect(mmap)
fn s_def_src(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 108, 111, 99, 97) in
  let p = bp_put(p, 108) in
  pool_end(p);

effect(mmap)
fn s_def_proof(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 117, 110, 118, 101) in
  let p = bp_put4(p, 114, 105, 102, 105) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 100) in
  pool_end(p);

effect(mmap)
fn s_schema(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 103, 115, 45, 108) in
  let p = bp_put4(p, 111, 99, 97, 108) in
  let p = bp_put4(p, 45, 97, 99, 116) in
  let p = bp_put4(p, 105, 118, 97, 116) in
  let p = bp_put4(p, 105, 111, 110, 45) in
  let p = bp_put4(p, 114, 101, 99, 101) in
  let p = bp_put4(p, 105, 112, 116, 47) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 50) in
  pool_end(p);

effect(mmap)
fn s_op_act(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 97, 99, 116, 105) in
  let p = bp_put4(p, 118, 97, 116, 101) in
  pool_end(p);

effect(mmap)
fn s_op_rb(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 114, 111, 108, 108) in
  let p = bp_put4(p, 98, 97, 99, 107) in
  pool_end(p);

effect(mmap)
fn s_st_conf(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 67, 111, 110, 102) in
  let p = bp_put4(p, 105, 114, 109, 101) in
  let p = bp_put(p, 100) in
  pool_end(p);

effect(mmap)
fn s_st_rb(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 82, 79, 76, 76) in
  let p = bp_put4(p, 66, 65, 67, 75) in
  pool_end(p);

effect(mmap)
fn s_st_rbc(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 82, 111, 108, 108) in
  let p = bp_put4(p, 101, 100, 66, 97) in
  let p = bp_put4(p, 99, 107, 67, 111) in
  let p = bp_put4(p, 110, 102, 105, 114) in
  let p = bp_put(p, 109) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 100) in
  pool_end(p);

effect(mmap)
fn s_st_rbf(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 82, 111, 108, 108) in
  let p = bp_put4(p, 98, 97, 99, 107) in
  let p = bp_put4(p, 67, 111, 110, 102) in
  let p = bp_put4(p, 105, 114, 109, 70) in
  let p = bp_put4(p, 97, 105, 108, 101) in
  let p = bp_put(p, 100) in
  pool_end(p);

effect(mmap)
fn s_k_prev_t(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 112, 114, 101) in
  let p = bp_put4(p, 118, 95, 116, 97) in
  let p = bp_put4(p, 114, 103, 101, 116) in
  let p = bp_put(p, 34) in
  let p = bp_put(p, 58) in
  pool_end(p);

effect(mmap)
fn s_k_prev_v(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 112, 114, 101) in
  let p = bp_put4(p, 118, 95, 118, 101) in
  let p = bp_put4(p, 114, 115, 105, 111) in
  let p = bp_put(p, 110) in
  let p = bp_put(p, 34) in
  let p = bp_put(p, 58) in
  pool_end(p);

effect(mmap)
fn s_k_link(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 108, 105, 110) in
  let p = bp_put4(p, 107, 95, 112, 97) in
  let p = bp_put4(p, 116, 104, 34, 58) in
  pool_end(p);

effect(mmap)
fn s_f_selftest(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 115, 101) in
  let p = bp_put4(p, 108, 102, 45, 116) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 116) in
  pool_end(p);

effect(mmap)
fn s_f_dryrun(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 100, 114) in
  let p = bp_put4(p, 121, 45, 114, 117) in
  let p = bp_put(p, 110) in
  pool_end(p);

effect(mmap)
fn s_f_state(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 115, 116) in
  let p = bp_put4(p, 97, 116, 101, 45) in
  let p = bp_put(p, 100) in
  let p = bp_put(p, 105) in
  let p = bp_put(p, 114) in
  pool_end(p);

effect(mmap)
fn s_f_cons(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 99, 111) in
  let p = bp_put4(p, 110, 115, 117, 109) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 114) in
  pool_end(p);

effect(mmap)
fn s_f_link(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 108, 105) in
  let p = bp_put4(p, 110, 107, 45, 112) in
  let p = bp_put(p, 97) in
  let p = bp_put(p, 116) in
  let p = bp_put(p, 104) in
  pool_end(p);

effect(mmap)
fn s_f_art(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 97, 114) in
  let p = bp_put4(p, 116, 105, 102, 97) in
  let p = bp_put(p, 99) in
  let p = bp_put(p, 116) in
  pool_end(p);

effect(mmap)
fn s_f_ver(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 118, 101) in
  let p = bp_put4(p, 114, 115, 105, 111) in
  let p = bp_put(p, 110) in
  pool_end(p);

effect(mmap)
fn s_f_src(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 115, 111) in
  let p = bp_put4(p, 117, 114, 99, 101) in
  pool_end(p);

effect(mmap)
fn s_f_proof(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 112, 114) in
  let p = bp_put(p, 111) in
  let p = bp_put(p, 111) in
  let p = bp_put(p, 102) in
  pool_end(p);

effect(mmap)
fn s_f_idem(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 105, 100) in
  let p = bp_put4(p, 101, 109, 112, 111) in
  let p = bp_put4(p, 116, 101, 110, 99) in
  let p = bp_put4(p, 121, 45, 107, 101) in
  let p = bp_put(p, 121) in
  pool_end(p);

effect(mmap)
fn s_f_rbof(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 114, 111) in
  let p = bp_put4(p, 108, 108, 98, 97) in
  let p = bp_put4(p, 99, 107, 45, 111) in
  let p = bp_put(p, 102) in
  pool_end(p);

effect(mmap)
fn s_f_confirm(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 99, 111) in
  let p = bp_put4(p, 110, 102, 105, 114) in
  let p = bp_put(p, 109) in
  pool_end(p);

effect(mmap)
fn s_f_dashdash(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 45) in
  pool_end(p);

effect(mmap)
fn s_err_args(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 71, 83, 95, 65) in
  let p = bp_put4(p, 67, 84, 95, 69) in
  let p = bp_put4(p, 82, 82, 32, 109) in
  let p = bp_put4(p, 105, 115, 115, 105) in
  let p = bp_put4(p, 110, 103, 32, 114) in
  let p = bp_put4(p, 101, 113, 117, 105) in
  let p = bp_put4(p, 114, 101, 100, 32) in
  let p = bp_put4(p, 97, 114, 103, 117) in
  let p = bp_put4(p, 109, 101, 110, 116) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 10) in
  pool_end(p);

effect(mmap)
fn s_err_art(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 71, 83, 95, 65) in
  let p = bp_put4(p, 67, 84, 95, 69) in
  let p = bp_put4(p, 82, 82, 32, 97) in
  let p = bp_put4(p, 114, 116, 105, 102) in
  let p = bp_put4(p, 97, 99, 116, 32) in
  let p = bp_put4(p, 110, 111, 116, 32) in
  let p = bp_put4(p, 102, 111, 117, 110) in
  let p = bp_put(p, 100) in
  let p = bp_put(p, 10) in
  pool_end(p);

effect(mmap)
fn s_err_srcrec(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 71, 83, 95, 65) in
  let p = bp_put4(p, 67, 84, 95, 69) in
  let p = bp_put4(p, 82, 82, 32, 115) in
  let p = bp_put4(p, 111, 117, 114, 99) in
  let p = bp_put4(p, 101, 32, 114, 101) in
  let p = bp_put4(p, 99, 101, 105, 112) in
  let p = bp_put4(p, 116, 32, 110, 111) in
  let p = bp_put4(p, 116, 32, 102, 111) in
  let p = bp_put4(p, 117, 110, 100, 10) in
  pool_end(p);

effect(mmap)
fn s_err_noprev(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 71, 83, 95, 65) in
  let p = bp_put4(p, 67, 84, 95, 69) in
  let p = bp_put4(p, 82, 82, 32, 114) in
  let p = bp_put4(p, 101, 99, 101, 105) in
  let p = bp_put4(p, 112, 116, 32, 104) in
  let p = bp_put4(p, 97, 115, 32, 110) in
  let p = bp_put4(p, 111, 32, 112, 114) in
  let p = bp_put4(p, 101, 118, 95, 116) in
  let p = bp_put4(p, 97, 114, 103, 101) in
  let p = bp_put4(p, 116, 32, 116, 111) in
  let p = bp_put4(p, 32, 114, 111, 108) in
  let p = bp_put4(p, 108, 32, 98, 97) in
  let p = bp_put4(p, 99, 107, 32, 116) in
  let p = bp_put(p, 111) in
  let p = bp_put(p, 10) in
  pool_end(p);

effect(mmap)
fn s_err_io(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 71, 83, 95, 65) in
  let p = bp_put4(p, 67, 84, 95, 69) in
  let p = bp_put4(p, 82, 82, 32, 105) in
  let p = bp_put4(p, 111, 47, 115, 121) in
  let p = bp_put4(p, 109, 108, 105, 110) in
  let p = bp_put4(p, 107, 47, 108, 111) in
  let p = bp_put4(p, 99, 107, 32, 102) in
  let p = bp_put4(p, 97, 105, 108, 117) in
  let p = bp_put(p, 114) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 10) in
  pool_end(p);

effect(mmap)
fn s_st_pass(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 76, 79, 67, 65) in
  let p = bp_put4(p, 76, 95, 65, 67) in
  let p = bp_put4(p, 84, 73, 86, 65) in
  let p = bp_put4(p, 84, 73, 79, 78) in
  let p = bp_put4(p, 95, 83, 69, 76) in
  let p = bp_put4(p, 70, 84, 69, 83) in
  let p = bp_put4(p, 84, 32, 112, 97) in
  let p = bp_put4(p, 115, 115, 61, 54) in
  let p = bp_put4(p, 32, 102, 97, 105) in
  let p = bp_put4(p, 108, 61, 48, 32) in
  let p = bp_put4(p, 40, 118, 49, 45) in
  let p = bp_put4(p, 62, 118, 50, 44) in
  let p = bp_put4(p, 32, 114, 101, 112) in
  let p = bp_put4(p, 108, 97, 121, 44) in
  let p = bp_put4(p, 32, 114, 111, 108) in
  let p = bp_put4(p, 108, 98, 97, 99) in
  let p = bp_put4(p, 107, 95, 118, 49) in
  let p = bp_put4(p, 44, 32, 114, 98) in
  let p = bp_put4(p, 95, 114, 101, 112) in
  let p = bp_put4(p, 108, 97, 121, 44) in
  let p = bp_put4(p, 32, 118, 51, 45) in
  let p = bp_put4(p, 62, 97, 117, 116) in
  let p = bp_put4(p, 111, 95, 114, 111) in
  let p = bp_put4(p, 108, 108, 98, 97) in
  let p = bp_put4(p, 99, 107, 95, 118) in
  let p = bp_put4(p, 49, 44, 32, 108) in
  let p = bp_put4(p, 105, 110, 107, 95) in
  let p = bp_put4(p, 112, 97, 116, 104) in
  let p = bp_put(p, 41) in
  let p = bp_put(p, 10) in
  pool_end(p);

effect(mmap)
fn s_sh_cmd(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 98, 105, 110) in
  let p = bp_put(p, 47) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 104) in
  pool_end(p);

effect(mmap)
fn s_sh_c(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 99) in
  pool_end(p);

effect(mmap)
fn s_sh_v1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 35, 33, 47, 98) in
  let p = bp_put4(p, 105, 110, 47, 115) in
  let p = bp_put4(p, 104, 10, 101, 99) in
  let p = bp_put4(p, 104, 111, 32, 118) in
  let p = bp_put(p, 49) in
  let p = bp_put(p, 10) in
  pool_end(p);

effect(mmap)
fn s_sh_v2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 35, 33, 47, 98) in
  let p = bp_put4(p, 105, 110, 47, 115) in
  let p = bp_put4(p, 104, 10, 101, 99) in
  let p = bp_put4(p, 104, 111, 32, 118) in
  let p = bp_put(p, 50) in
  let p = bp_put(p, 10) in
  pool_end(p);

effect(mmap)
fn s_sh_v3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 35, 33, 47, 98) in
  let p = bp_put4(p, 105, 110, 47, 115) in
  let p = bp_put4(p, 104, 10, 101, 99) in
  let p = bp_put4(p, 104, 111, 32, 98) in
  let p = bp_put4(p, 114, 111, 107, 101) in
  let p = bp_put4(p, 110, 32, 62, 38) in
  let p = bp_put4(p, 50, 59, 32, 101) in
  let p = bp_put4(p, 120, 105, 116, 32) in
  let p = bp_put(p, 55) in
  let p = bp_put(p, 10) in
  pool_end(p);

effect(mmap)
fn s_sh_probe(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 116, 101, 115, 116) in
  let p = bp_put4(p, 32, 34, 36, 40) in
  let p = bp_put4(p, 47, 98, 105, 110) in
  let p = bp_put4(p, 47, 115, 104, 32) in
  let p = bp_put4(p, 34, 36, 49, 34) in
  let p = bp_put4(p, 41, 34, 32, 61) in
  let p = bp_put4(p, 32, 34, 118, 49) in
  let p = bp_put(p, 34) in
  pool_end(p);

effect(mmap)
fn s_sh_under(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 95) in
  pool_end(p);

effect(mmap)
fn s_active_tok(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 123, 65, 67, 84) in
  let p = bp_put4(p, 73, 86, 69, 125) in
  pool_end(p);

effect(mmap)
fn s_st_t1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  pool_end(p);

effect(mmap)
fn s_st_t2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 50) in
  pool_end(p);

effect(mmap)
fn s_st_t3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 51) in
  pool_end(p);

effect(mmap)
fn s_st_iv1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  pool_end(p);

effect(mmap)
fn s_st_iv2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 50) in
  pool_end(p);

effect(mmap)
fn s_st_iv3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 51) in
  pool_end(p);

effect(mmap)
fn s_st_rbb(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put4(p, 45, 114, 98, 45) in
  let p = bp_put(p, 98) in
  let p = bp_put(p, 97) in
  let p = bp_put(p, 100) in
  pool_end(p);

effect(mmap)
fn s_st_rb1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put4(p, 45, 114, 98, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  pool_end(p);

effect(mmap)
fn s_st_n1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 116, 111, 111, 108) in
  let p = bp_put4(p, 95, 118, 49, 46) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 104) in
  pool_end(p);

effect(mmap)
fn s_st_n2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 116, 111, 111, 108) in
  let p = bp_put4(p, 95, 118, 50, 46) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 104) in
  pool_end(p);

effect(mmap)
fn s_st_n3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 116, 111, 111, 108) in
  let p = bp_put4(p, 95, 118, 51, 95) in
  let p = bp_put4(p, 98, 97, 100, 46) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 104) in
  pool_end(p);

effect(mmap)
fn s_st_p1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 104, 97, 50) in
  let p = bp_put4(p, 53, 54, 58, 112) in
  let p = bp_put4(p, 114, 111, 111, 102) in
  let p = bp_put(p, 49) in
  pool_end(p);

effect(mmap)
fn s_st_p2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 104, 97, 50) in
  let p = bp_put4(p, 53, 54, 58, 112) in
  let p = bp_put4(p, 114, 111, 111, 102) in
  let p = bp_put(p, 50) in
  pool_end(p);

effect(mmap)
fn s_st_p3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 104, 97, 50) in
  let p = bp_put4(p, 53, 54, 58, 112) in
  let p = bp_put4(p, 114, 111, 111, 102) in
  let p = bp_put(p, 51) in
  pool_end(p);

effect(mmap)
fn s_st_g1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 103, 105, 116, 58) in
  let p = bp_put4(p, 116, 101, 115, 116) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  pool_end(p);

effect(mmap)
fn s_st_g2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 103, 105, 116, 58) in
  let p = bp_put4(p, 116, 101, 115, 116) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 50) in
  pool_end(p);

effect(mmap)
fn s_st_g3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 103, 105, 116, 58) in
  let p = bp_put4(p, 116, 101, 115, 116) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 51) in
  pool_end(p);

// Emit JSON receipt into st + 70000, returns length
effect(mmap)
fn emit_receipt_activate(st:int, final_state:int, consumer:int, active_link:int, source_ref:int, proof_digest:int, idem_key:int, replay:int, staged_art:int, src_art:int, art_sha:int, prev_target:int, prev_ver:int, new_ver:int, active_after:int, rolled_back:int, confirm_rc:int, dry_run:int) -> int =
  let b = bp_set(st, st + 70000, 0) in
  let b = bp_put4(b, 123, 10, 32, 32) in
  let b = bp_put4(b, 34, 115, 99, 104) in
  let b = bp_put4(b, 101, 109, 97, 34) in
  let b = bp_put4(b, 58, 32, 34, 103) in
  let b = bp_put4(b, 115, 45, 108, 111) in
  let b = bp_put4(b, 99, 97, 108, 45) in
  let b = bp_put4(b, 97, 99, 116, 105) in
  let b = bp_put4(b, 118, 97, 116, 105) in
  let b = bp_put4(b, 111, 110, 45, 114) in
  let b = bp_put4(b, 101, 99, 101, 105) in
  let b = bp_put4(b, 112, 116, 47, 118) in
  let b = bp_put4(b, 50, 34, 44, 10) in
  let b = bp_put4(b, 32, 32, 34, 111) in
  let b = bp_put4(b, 112, 101, 114, 97) in
  let b = bp_put4(b, 116, 105, 111, 110) in
  let b = bp_put4(b, 34, 58, 32, 34) in
  let b = bp_put4(b, 97, 99, 116, 105) in
  let b = bp_put4(b, 118, 97, 116, 101) in
  let b = bp_put4(b, 34, 44, 10, 32) in
  let b = bp_put4(b, 32, 34, 115, 116) in
  let b = bp_put4(b, 97, 116, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, final_state) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 100, 114, 121) in
  let b = bp_put4(b, 95, 114, 117, 110) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_bool(b, dry_run) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 99, 121) in
  let b = bp_put4(b, 95, 107, 101, 121) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, idem_key) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 116, 95) in
  let b = bp_put4(b, 114, 101, 112, 108) in
  let b = bp_put4(b, 97, 121, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_bool(b, replay) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 99, 111, 110) in
  let b = bp_put4(b, 115, 117, 109, 101) in
  let b = bp_put4(b, 114, 34, 58, 32) in
  let b = bp_put_jstr(b, consumer) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 108, 105, 110) in
  let b = bp_put4(b, 107, 95, 112, 97) in
  let b = bp_put4(b, 116, 104, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, active_link) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 115, 111, 117) in
  let b = bp_put4(b, 114, 99, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, source_ref) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 111) in
  let b = bp_put4(b, 111, 102, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, proof_digest) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 97, 114, 116) in
  let b = bp_put4(b, 105, 102, 97, 99) in
  let b = bp_put4(b, 116, 34, 58, 32) in
  let b = bp_put4(b, 123, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 112) in
  let b = bp_put4(b, 97, 116, 104, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, staged_art) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 111, 117, 114, 99) in
  let b = bp_put4(b, 101, 95, 112, 97) in
  let b = bp_put4(b, 116, 104, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, src_art) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 104, 97, 50, 53) in
  let b = bp_put4(b, 54, 34, 58, 32) in
  let b = bp_put_jstr(b, art_sha) in
  let b = bp_put4(b, 10, 32, 32, 125) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 101) in
  let b = bp_put4(b, 118, 95, 116, 97) in
  let b = bp_put4(b, 114, 103, 101, 116) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr_or_null(b, prev_target) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 101) in
  let b = bp_put4(b, 118, 95, 118, 101) in
  let b = bp_put4(b, 114, 115, 105, 111) in
  let b = bp_put4(b, 110, 34, 58, 32) in
  let b = bp_put_jstr(b, prev_ver) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 110, 101, 119) in
  let b = bp_put4(b, 95, 118, 101, 114) in
  let b = bp_put4(b, 115, 105, 111, 110) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, new_ver) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 97, 99, 116) in
  let b = bp_put4(b, 105, 118, 101, 95) in
  let b = bp_put4(b, 116, 97, 114, 103) in
  let b = bp_put4(b, 101, 116, 95, 97) in
  let b = bp_put4(b, 102, 116, 101, 114) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr_or_null(b, active_after) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 114, 111, 108) in
  let b = bp_put4(b, 108, 101, 100, 95) in
  let b = bp_put4(b, 98, 97, 99, 107) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_bool(b, rolled_back) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 110, 100) in
  let b = bp_put4(b, 101, 112, 101, 110) in
  let b = bp_put4(b, 100, 101, 110, 116) in
  let b = bp_put4(b, 95, 99, 111, 110) in
  let b = bp_put4(b, 102, 105, 114, 109) in
  let b = bp_put4(b, 105, 110, 103, 95) in
  let b = bp_put4(b, 114, 101, 113, 117) in
  let b = bp_put4(b, 101, 115, 116, 34) in
  let b = bp_put4(b, 58, 32, 123, 10) in
  let b = bp_put4(b, 32, 32, 32, 32) in
  let b = bp_put4(b, 34, 114, 101, 116) in
  let b = bp_put4(b, 117, 114, 110, 99) in
  let b = bp_put4(b, 111, 100, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_int(b, confirm_rc) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 116, 100, 111, 117) in
  let b = bp_put4(b, 116, 34, 58, 32) in
  let b = bp_put_jstr(b, st + 4096) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 116, 100, 101, 114) in
  let b = bp_put4(b, 114, 34, 58, 32) in
  let b = bp_put_jstr(b, st + 140000) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 111) in
  let b = bp_put4(b, 107, 34, 58, 32) in
  let b = bp_put_bool(b, confirm_rc == 0 ? 1 : 0) in
  let b = bp_put4(b, 10, 32, 32, 125) in
  let b = bp_put(b, 10) in
  let b = bp_put(b, 125) in
  let b = bp_put(b, 10) in
  sget(b, 2);

effect(mmap)
fn emit_receipt_rollback(st:int, final_state:int, consumer:int, active_link:int, source_ref:int, proof_digest:int, idem_key:int, replay:int, from_key:int, prev_target:int, prev_ver:int, restore_target:int, restore_ver:int, confirm_rc:int) -> int =
  let b = bp_set(st, st + 70000, 0) in
  let b = bp_put4(b, 123, 10, 32, 32) in
  let b = bp_put4(b, 34, 115, 99, 104) in
  let b = bp_put4(b, 101, 109, 97, 34) in
  let b = bp_put4(b, 58, 32, 34, 103) in
  let b = bp_put4(b, 115, 45, 108, 111) in
  let b = bp_put4(b, 99, 97, 108, 45) in
  let b = bp_put4(b, 97, 99, 116, 105) in
  let b = bp_put4(b, 118, 97, 116, 105) in
  let b = bp_put4(b, 111, 110, 45, 114) in
  let b = bp_put4(b, 101, 99, 101, 105) in
  let b = bp_put4(b, 112, 116, 47, 118) in
  let b = bp_put4(b, 50, 34, 44, 10) in
  let b = bp_put4(b, 32, 32, 34, 111) in
  let b = bp_put4(b, 112, 101, 114, 97) in
  let b = bp_put4(b, 116, 105, 111, 110) in
  let b = bp_put4(b, 34, 58, 32, 34) in
  let b = bp_put4(b, 114, 111, 108, 108) in
  let b = bp_put4(b, 98, 97, 99, 107) in
  let b = bp_put4(b, 34, 44, 10, 32) in
  let b = bp_put4(b, 32, 34, 115, 116) in
  let b = bp_put4(b, 97, 116, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, final_state) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 99, 121) in
  let b = bp_put4(b, 95, 107, 101, 121) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, idem_key) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 116, 95) in
  let b = bp_put4(b, 114, 101, 112, 108) in
  let b = bp_put4(b, 97, 121, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_bool(b, replay) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 99, 111, 110) in
  let b = bp_put4(b, 115, 117, 109, 101) in
  let b = bp_put4(b, 114, 34, 58, 32) in
  let b = bp_put_jstr(b, consumer) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 108, 105, 110) in
  let b = bp_put4(b, 107, 95, 112, 97) in
  let b = bp_put4(b, 116, 104, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, active_link) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 115, 111, 117) in
  let b = bp_put4(b, 114, 99, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, source_ref) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 111) in
  let b = bp_put4(b, 111, 102, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, proof_digest) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 114, 111, 108) in
  let b = bp_put4(b, 108, 98, 97, 99) in
  let b = bp_put4(b, 107, 95, 111, 102) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, from_key) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 101) in
  let b = bp_put4(b, 118, 95, 116, 97) in
  let b = bp_put4(b, 114, 103, 101, 116) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr_or_null(b, prev_target) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 101) in
  let b = bp_put4(b, 118, 95, 118, 101) in
  let b = bp_put4(b, 114, 115, 105, 111) in
  let b = bp_put4(b, 110, 34, 58, 32) in
  let b = bp_put_jstr(b, prev_ver) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 110, 101, 119) in
  let b = bp_put4(b, 95, 118, 101, 114) in
  let b = bp_put4(b, 115, 105, 111, 110) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, restore_ver) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 97, 99, 116) in
  let b = bp_put4(b, 105, 118, 101, 95) in
  let b = bp_put4(b, 116, 97, 114, 103) in
  let b = bp_put4(b, 101, 116, 95, 97) in
  let b = bp_put4(b, 102, 116, 101, 114) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr_or_null(b, restore_target) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 110, 100) in
  let b = bp_put4(b, 101, 112, 101, 110) in
  let b = bp_put4(b, 100, 101, 110, 116) in
  let b = bp_put4(b, 95, 99, 111, 110) in
  let b = bp_put4(b, 102, 105, 114, 109) in
  let b = bp_put4(b, 105, 110, 103, 95) in
  let b = bp_put4(b, 114, 101, 113, 117) in
  let b = bp_put4(b, 101, 115, 116, 34) in
  let b = bp_put4(b, 58, 32, 123, 10) in
  let b = bp_put4(b, 32, 32, 32, 32) in
  let b = bp_put4(b, 34, 114, 101, 116) in
  let b = bp_put4(b, 117, 114, 110, 99) in
  let b = bp_put4(b, 111, 100, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_int(b, confirm_rc) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 116, 100, 111, 117) in
  let b = bp_put4(b, 116, 34, 58, 32) in
  let b = bp_put_jstr(b, st + 4096) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 116, 100, 101, 114) in
  let b = bp_put4(b, 114, 34, 58, 32) in
  let b = bp_put_jstr(b, st + 140000) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 111) in
  let b = bp_put4(b, 107, 34, 58, 32) in
  let b = bp_put_bool(b, confirm_rc == 0 ? 1 : 0) in
  let b = bp_put4(b, 10, 32, 32, 125) in
  let b = bp_put(b, 10) in
  let b = bp_put(b, 125) in
  let b = bp_put(b, 10) in
  sget(b, 2);

// Patch "idempotent_replay": false -> true in st + 70000 buffer (returns new len)
effect(mmap)
fn mark_replay_json(st:int, len:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 105, 100, 101) in
  let p = bp_put4(p, 109, 112, 111, 116) in
  let p = bp_put4(p, 101, 110, 116, 95) in
  let p = bp_put4(p, 114, 101, 112, 108) in
  let p = bp_put4(p, 97, 121, 34, 58) in
  let p = bp_put4(p, 32, 102, 97, 108) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 101) in
  let key = pool_end(p) in
  let pos = buf_find(st, st + 70000, len, key) in
  pos < 0 ? len :
  let klen = 26 in
  let b = bp_set(st, st + 210000, 0) in
  let b = bp_put_n(b, st + 70000, pos) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 116, 95) in
  let b = bp_put4(b, 114, 101, 112, 108) in
  let b = bp_put4(b, 97, 121, 34, 58) in
  let b = bp_put4(b, 32, 116, 114, 117) in
  let b = bp_put(b, 101) in
  let b = bp_put_n(b, st + 70000 + pos + klen, len - pos - klen) in
  let nlen = sget(b, 2) in
  let cp = bp_put_n(bp_set(st, st + 70000, 0), st + 210000, nlen) in
  nlen + (cp & 0);

// Build receipt path <state_dir>/receipts/<key>.json
effect(mmap)
fn make_receipt_path(st:int, state_dir:int, key:int) -> int =
  let rdir = path_join(st, state_dir, s_receipts(st)) in
  let p = pool_begin(st) in
  let p = bp_put_cstr(p, key) in
  let p = bp_put4(p, 46, 106, 115, 111) in
  let p = bp_put(p, 110) in
  path_join(st, rdir, pool_end(p));

// Default link path <state_dir>/current-<consumer>
effect(mmap)
fn default_link_path(st:int, state_dir:int, consumer:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 99, 117, 114, 114) in
  let p = bp_put4(p, 101, 110, 116, 45) in
  let p = bp_put_cstr(p, consumer) in
  path_join(st, state_dir, pool_end(p));

// Core activate (returns 0=Confirmed/replay/dryrun, 1=ROLLBACK, 2=missing art, 3=io)
effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, fchmod, unlink, dup2, fork, execve, wait4, getpid, mmap)
fn do_activate(st:int, state_dir:int, consumer:int, art_path:int, new_ver:int, src_ref:int, proof_d:int, idem_key:int, link_arg:int, dry_run:int, from_cli:int, arr_ptr:int, cnt:int) -> int =
  let mk0 = dry_run == 0 ? mkdir_p(st, state_dir) : 0 in
  let lfd = dry_run == 0 ? lock_open(st + (mk0 & 0), state_dir) : 0 in
  (dry_run == 0 && lfd < 0) ? (let w = write_err(st, s_err_io(st)) in 3 + ((mk0 + w) & 0)) :
  let rdir = path_join(st, state_dir, s_receipts(st)) in
  let rpath = make_receipt_path(st, state_dir, idem_key) in
  let rn = dry_run == 0 ? read_file_nf(rpath, st + 70000, 65500) : (0 - 1) in
  rn > 0 ? (
    let nlen = mark_replay_json(st, rn) in
    let u = lock_close(lfd) in
    let w = write_out(st + 70000, nlen) in
    0 + ((u + w) & 0)
  ) :
  file_exists_nf(art_path) == 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_art(st)) in
    2 + ((u + w) & 0)
  ) :
  let art_sha = sha256_file_pool(st, art_path) in
  art_sha == 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_io(st)) in
    3 + ((u + w) & 0)
  ) :
  let vbase = path_join(st, path_join(st, state_dir, s_versions(st)), consumer) in
  let sdir = path_join(st, vbase, new_ver) in
  let staged = path_join(st, sdir, basename_ptr(st, art_path)) in
  let active_link = link_arg != 0 ? link_arg : default_link_path(st, state_dir, consumer) in
  let prev_t = readlink_pool(st, active_link) in
  let prev_v = infer_version(st, prev_t) in
  dry_run != 0 ? (
    let z0 = wr_b(st + 4096, 0, 0) in
    let z1 = wr_b(st + 140000, 0, 0) in
    let jlen = emit_receipt_activate(st + ((z0 + z1) & 0), s_st_conf(st), consumer, active_link, src_ref, proof_d, idem_key, 0, staged, art_path, art_sha, prev_t, prev_v, new_ver, staged, 0, 0, 1) in
    let u = lock_close(lfd) in
    let w = write_out(st + 70000, jlen) in
    0 + ((u + w) & 0)
  ) :
  let m1 = mkdir_p(st, rdir) in
  let m2 = mkdir_p(st + (m1 & 0), sdir) in
  let cp = copy_file_atomic(st + ((m1 + m2) & 0), art_path, staged) in
  cp < 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_io(st)) in
    3 + ((m1 + m2 + u + w) & 0)
  ) :
  let sw = atomic_symlink_switch(st, active_link, staged) in
  sw < 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_io(st)) in
    3 + ((m1 + m2 + u + w) & 0)
  ) :
  let crc = run_confirm(st, active_link, new_ver, from_cli, arr_ptr, cnt) in
  let rb_flag = crc == 0 ? 0 : (
    prev_t != 0 ? (let sr = atomic_symlink_switch(st, active_link, prev_t) in 1 + (sr & 0)) :
    (let ul = sys_unlink(active_link) in 1 + (ul & 0))
  ) in
  let fstate = crc == 0 ? s_st_conf(st) : s_st_rb(st) in
  let after_t = readlink_pool(st, active_link) in
  let jlen = emit_receipt_activate(st, fstate, consumer, active_link, src_ref, proof_d, idem_key, 0, staged, art_path, art_sha, prev_t, prev_v, new_ver, after_t, rb_flag, crc, 0) in
  let wr = atomic_write_buf(st, rpath, st + 70000, jlen) in
  let u = lock_close(lfd) in
  let w = write_out(st + 70000, jlen) in
  (wr < 0 ? 3 : crc == 0 ? 0 : 1) + ((u + w) & 0);

// Core rollback (returns 0=RolledBackConfirmed/replay, 1=RollbackConfirmFailed, 2=missing src/no prev_target, 3=io)
effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, unlink, dup2, fork, execve, wait4, getpid, mmap)
fn do_rollback(st:int, state_dir:int, consumer:int, from_key:int, idem_key:int, src_ref:int, proof_d:int, link_arg:int, from_cli:int, arr_ptr:int, cnt:int) -> int =
  let mk0 = mkdir_p(st, state_dir) in
  let lfd = lock_open(st + (mk0 & 0), state_dir) in
  lfd < 0 ? (let w = write_err(st, s_err_io(st)) in 3 + ((mk0 + w) & 0)) :
  let rpath = make_receipt_path(st, state_dir, idem_key) in
  let rn = read_file_nf(rpath, st + 70000, 65500) in
  rn > 0 ? (
    let nlen = mark_replay_json(st, rn) in
    let u = lock_close(lfd) in
    let w = write_out(st + 70000, nlen) in
    0 + ((u + w) & 0)
  ) :
  let spath = make_receipt_path(st, state_dir, from_key) in
  let sn = read_file_nf(spath, st + 360000, 65500) in
  sn <= 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_srcrec(st)) in
    2 + ((u + w) & 0)
  ) :
  let restore_t = json_get_str(st, st + 360000, sn, s_k_prev_t(st)) in
  restore_t == 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_noprev(st)) in
    2 + ((u + w) & 0)
  ) :
  let restore_v_raw = json_get_str(st, st + 360000, sn, s_k_prev_v(st)) in
  let restore_v = restore_v_raw != 0 ? restore_v_raw : infer_version(st, restore_t) in
  let rec_link = json_get_str(st, st + 360000, sn, s_k_link(st)) in
  let active_link = link_arg != 0 ? link_arg : (rec_link != 0 ? rec_link : default_link_path(st, state_dir, consumer)) in
  let cur_t = readlink_pool(st, active_link) in
  let cur_v = infer_version(st, cur_t) in
  let sw = atomic_symlink_switch(st, active_link, restore_t) in
  sw < 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_io(st)) in
    3 + ((u + w) & 0)
  ) :
  let crc = run_confirm(st, active_link, restore_v, from_cli, arr_ptr, cnt) in
  let fstate = crc == 0 ? s_st_rbc(st) : s_st_rbf(st) in
  let jlen = emit_receipt_rollback(st, fstate, consumer, active_link, src_ref, proof_d, idem_key, 0, from_key, cur_t, cur_v, restore_t, restore_v, crc) in
  let wr = atomic_write_buf(st, rpath, st + 70000, jlen) in
  let u = lock_close(lfd) in
  let w = write_out(st + 70000, jlen) in
  (wr < 0 ? 3 : crc == 0 ? 0 : 1) + ((u + w) & 0);

effect(mmap)
fn s_chk_v2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 115, 99, 104) in
  let p = bp_put4(p, 101, 109, 97, 34) in
  let p = bp_put4(p, 58, 32, 34, 103) in
  let p = bp_put4(p, 115, 45, 108, 111) in
  let p = bp_put4(p, 99, 97, 108, 45) in
  let p = bp_put4(p, 97, 99, 116, 105) in
  let p = bp_put4(p, 118, 97, 116, 105) in
  let p = bp_put4(p, 111, 110, 45, 114) in
  let p = bp_put4(p, 101, 99, 101, 105) in
  let p = bp_put4(p, 112, 116, 47, 118) in
  let p = bp_put(p, 50) in
  let p = bp_put(p, 34) in
  pool_end(p);
effect(mmap)
fn s_chk_conf(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 115, 116, 97) in
  let p = bp_put4(p, 116, 101, 34, 58) in
  let p = bp_put4(p, 32, 34, 67, 111) in
  let p = bp_put4(p, 110, 102, 105, 114) in
  let p = bp_put4(p, 109, 101, 100, 34) in
  pool_end(p);
effect(mmap)
fn s_chk_pnone(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 112, 114, 101) in
  let p = bp_put4(p, 118, 95, 118, 101) in
  let p = bp_put4(p, 114, 115, 105, 111) in
  let p = bp_put4(p, 110, 34, 58, 32) in
  let p = bp_put4(p, 34, 110, 111, 110) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 34) in
  pool_end(p);
effect(mmap)
fn s_chk_rep_t(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 105, 100, 101) in
  let p = bp_put4(p, 109, 112, 111, 116) in
  let p = bp_put4(p, 101, 110, 116, 95) in
  let p = bp_put4(p, 114, 101, 112, 108) in
  let p = bp_put4(p, 97, 121, 34, 58) in
  let p = bp_put4(p, 32, 116, 114, 117) in
  let p = bp_put(p, 101) in
  pool_end(p);
effect(mmap)
fn s_chk_rbc(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 115, 116, 97) in
  let p = bp_put4(p, 116, 101, 34, 58) in
  let p = bp_put4(p, 32, 34, 82, 111) in
  let p = bp_put4(p, 108, 108, 101, 100) in
  let p = bp_put4(p, 66, 97, 99, 107) in
  let p = bp_put4(p, 67, 111, 110, 102) in
  let p = bp_put4(p, 105, 114, 109, 101) in
  let p = bp_put(p, 100) in
  let p = bp_put(p, 34) in
  pool_end(p);
effect(mmap)
fn s_chk_nv1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 110, 101, 119) in
  let p = bp_put4(p, 95, 118, 101, 114) in
  let p = bp_put4(p, 115, 105, 111, 110) in
  let p = bp_put4(p, 34, 58, 32, 34) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  let p = bp_put(p, 34) in
  pool_end(p);
effect(mmap)
fn s_chk_rb(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 115, 116, 97) in
  let p = bp_put4(p, 116, 101, 34, 58) in
  let p = bp_put4(p, 32, 34, 82, 79) in
  let p = bp_put4(p, 76, 76, 66, 65) in
  let p = bp_put(p, 67) in
  let p = bp_put(p, 75) in
  let p = bp_put(p, 34) in
  pool_end(p);
effect(mmap)
fn s_chk_rbt(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 114, 111, 108) in
  let p = bp_put4(p, 108, 101, 100, 95) in
  let p = bp_put4(p, 98, 97, 99, 107) in
  let p = bp_put4(p, 34, 58, 32, 116) in
  let p = bp_put(p, 114) in
  let p = bp_put(p, 117) in
  let p = bp_put(p, 101) in
  pool_end(p);
effect(mmap)
fn s_chk_okf(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 111, 107, 34) in
  let p = bp_put4(p, 58, 32, 102, 97) in
  let p = bp_put(p, 108) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 101) in
  pool_end(p);
effect(mmap)
fn st_has(st:int, needle:int) -> int = buf_find(st, st + 70000, 4096, needle) >= 0 ? 1 : 0;
effect(openat, read, close, mmap)
fn st_eq_v1(st:int, link:int) -> int =
  let t = readlink_pool(st, link) in
  t == 0 ? 0 : cstr_eq(st, infer_version(st, t), s_st_t1(st));

// Quiet wrapper for --self-test (suppresses receipt stdout)
effect(mmap, openat, read, close, write)
fn st_write_file(st:int, path:int, data:int) -> int =
  let len = cstr_len(st, data) in
  let fd = sys_openat(0 - 100, path, 577, 493) in
  fd < 0 ? (0 - 1) :
  let w = sys_write(fd, data, len) in
  let cl = sys_close(fd) in
  w == len ? (0 + (cl & 0)) : (0 - 1);

effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, fchmod, unlink, dup2, fork, execve, wait4, getpid, mmap)
fn run_selftest(st:int) -> int =
  let pid0 = sys_getpid() in
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 97, 99, 116, 95) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 116) in
  let p = bp_put(p, 95) in
  let root = pool_end(bp_put_int(p, pid0)) in
  let state = path_join(st, root, s_def_src(st)) in
  let bin_d = path_join(st, root, s_bin(st)) in
  let link = path_join(st, bin_d, s_def_cons(st)) in
  let a1 = path_join(st, root, s_st_n1(st)) in
  let a2 = path_join(st, root, s_st_n2(st)) in
  let a3 = path_join(st, root, s_st_n3(st)) in
  let m0 = mkdir_p(st, root) in
  let m1 = mkdir_p(st, bin_d) in
  let w1 = st_write_file(st, a1, s_sh_v1(st)) in
  let w2 = st_write_file(st, a2, s_sh_v2(st)) in
  let w3 = st_write_file(st, a3, s_sh_v3(st)) in
  (m0 < 0 || m1 < 0 || w1 < 0 || w2 < 0 || w3 < 0) ? 10 :
  // build cmd1: ["/bin/sh", "{ACTIVE}"] at st + 400000
  let u0 = wr_u64_le(st, 400000, s_sh_cmd(st)) in
  let u1 = wr_u64_le(st, 400008, s_active_tok(st)) in
  // build cmd2: ["/bin/sh", "-c", 'test "$(/bin/sh "$1")" = "v1"', "_", "{ACTIVE}"] at st + 401000
  let u2 = wr_u64_le(st, 401000, s_sh_cmd(st)) in
  let u3 = wr_u64_le(st, 401008, s_sh_c(st)) in
  let u4 = wr_u64_le(st, 401016, s_sh_probe(st)) in
  let u5 = wr_u64_le(st, 401024, s_sh_under(st)) in
  let u6 = wr_u64_le(st, 401032, s_active_tok(st)) in
  let z = (u0+u1+u2+u3+u4+u5+u6) & 0 in
  // 1. activate v1
  let r1 = do_activate(st + z, state, s_def_cons(st), a1, s_st_t1(st), s_st_g1(st), s_st_p1(st), s_st_iv1(st), link, 0, 0, st + 400000, 2) in
  (r1 != 0 || st_has(st, s_chk_v2(st)) == 0 || st_has(st, s_chk_conf(st)) == 0 || st_has(st, s_chk_pnone(st)) == 0) ? 11 :
  // 2. rollback on initial v1 must fail closed (rc=2)
  let rbad = do_rollback(st, state, s_def_cons(st), s_st_iv1(st), s_st_rbb(st), s_op_rb(st), s_op_rb(st), link, 0, st + 400000, 2) in
  rbad != 2 ? 12 :
  // 3. activate v2
  let r2 = do_activate(st, state, s_def_cons(st), a2, s_st_t2(st), s_st_g2(st), s_st_p2(st), s_st_iv2(st), link, 0, 0, st + 400000, 2) in
  (r2 != 0 || st_has(st, s_chk_conf(st)) == 0) ? 13 :
  // 4. replay idem-v2
  let r2p = do_activate(st, state, s_def_cons(st), a2, s_st_t2(st), s_st_g2(st), s_st_p2(st), s_st_iv2(st), link, 0, 0, st + 400000, 2) in
  (r2p != 0 || st_has(st, s_chk_rep_t(st)) == 0) ? 14 :
  // 5. explicit rollback v2 -> v1 with confirming probe + replay
  let rb1 = do_rollback(st, state, s_def_cons(st), s_st_iv2(st), s_st_rb1(st), s_op_rb(st), s_op_rb(st), link, 0, st + 401000, 5) in
  (rb1 != 0 || st_has(st, s_chk_v2(st)) == 0 || st_has(st, s_chk_rbc(st)) == 0 || st_has(st, s_chk_nv1(st)) == 0 || st_eq_v1(st, link) == 0) ? 15 :
  let rb1p = do_rollback(st, state, s_def_cons(st), s_st_iv2(st), s_st_rb1(st), s_op_rb(st), s_op_rb(st), link, 0, st + 401000, 5) in
  (rb1p != 0 || st_has(st, s_chk_rep_t(st)) == 0) ? 17 :
  // 6. activate failing v3 -> auto-rollback to v1 (rc=1)
  let r3 = do_activate(st, state, s_def_cons(st), a3, s_st_t3(st), s_st_g3(st), s_st_p3(st), s_st_iv3(st), link, 0, 0, st + 400000, 2) in
  (r3 != 1 || st_has(st, s_chk_rb(st)) == 0 || st_has(st, s_chk_rbt(st)) == 0 || st_has(st, s_chk_okf(st)) == 0 || st_eq_v1(st, link) == 0) ? 16 :
  let ok = write_out(s_st_pass(st), cstr_len(st, s_st_pass(st))) in
  0 + (ok & 0);

// CLI parser
effect(mmap)
fn parse_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) > 0 ? acc :
  i >= sget(st, 20) ? acc :
  sget(st, 19) != 0 ? (let u = sset(st, 19, 0) in acc + (u & 0)) :
  let a = cli_argv_ptr(i + 1) in
  cstr_eq(st, a, s_f_selftest(st)) == 1 ? (let u = sset(st, 22, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_dryrun(st)) == 1 ? (let u = sset(st, 21, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_state(st)) == 1 ? (let u = sset(sset(st, 23, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_cons(st)) == 1 ? (let u = sset(sset(st, 24, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_link(st)) == 1 ? (let u = sset(sset(st, 25, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_art(st)) == 1 ? (let u = sset(sset(st, 26, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_ver(st)) == 1 ? (let u = sset(sset(st, 27, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_src(st)) == 1 ? (let u = sset(sset(st, 28, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_proof(st)) == 1 ? (let u = sset(sset(st, 29, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_idem(st)) == 1 ? (let u = sset(sset(st, 30, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_rbof(st)) == 1 ? (let u = sset(sset(st, 31, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_confirm(st)) == 1 ? (
    let cs0 = i + 2 in
    let cs = (cs0 < sget(st, 20) && cstr_eq(st, cli_argv_ptr(cs0), s_f_dashdash(st)) == 1) ? cs0 + 1 : cs0 in
    let cc = sget(st, 20) - cs in
    let u = sset(sset(st, 32, cs), 33, cc > 0 ? cc : 0) in
    acc + (u & 0)
  ) : acc;

effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, fchmod, unlink, dup2, fork, execve, wait4, getpid, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let st = sys_mmap_rw(1048576) in
  st <= 0 ? sys_exit(202) :
  let s0 = sset(sset(sset(sset(sset(st, 0, 0), 20, argc), 23, s_def_state(st)), 24, s_def_cons(st)), 28, s_def_src(st)) in
  let s0 = sset(s0, 29, s_def_proof(st)) in
  let rp = iterate(parse_step, argc > 1 ? argc - 1 : 0, 0, sset(s0, 19, 0)) in
  let s1 = s0 + (rp & 0) in
  sget(s1, 22) != 0 ? sys_exit(run_selftest(s1)) :
  let rbof = sget(s1, 31) in
  let idem = sget(s1, 30) in
  let cc = sget(s1, 33) in
  rbof != 0 ? (
    (idem == 0 || cc <= 0) ? (let w = write_err(s1, s_err_args(s1)) in sys_exit(2 + (w & 0))) :
    sys_exit(do_rollback(s1, sget(s1, 23), sget(s1, 24), rbof, idem, sget(s1, 28), sget(s1, 29), sget(s1, 25), 1, 0, cc))
  ) : (
    let art = sget(s1, 26) in
    let ver = sget(s1, 27) in
    let dr = sget(s1, 21) in
    (art == 0 || ver == 0 || idem == 0 || (dr == 0 && cc <= 0)) ? (let w = write_err(s1, s_err_args(s1)) in sys_exit(2 + (w & 0))) :
    sys_exit(do_activate(s1, sget(s1, 23), sget(s1, 24), art, ver, sget(s1, 28), sget(s1, 29), idem, sget(s1, 25), dr, 1, 0, cc))
  );
