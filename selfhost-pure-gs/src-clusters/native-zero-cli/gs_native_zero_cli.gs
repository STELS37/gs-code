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

effect(mmap)
fn lit_selftest_ok(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 78) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 84) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 86) + buf_set_byte(b, 5, 69) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 90)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 69) + buf_set_byte(b, 9, 82) + buf_set_byte(b, 10, 79) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 67) + buf_set_byte(b, 13, 76) + buf_set_byte(b, 14, 73) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 83) + buf_set_byte(b, 17, 69) + buf_set_byte(b, 18, 76) + buf_set_byte(b, 19, 70)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 84) + buf_set_byte(b, 21, 69) + buf_set_byte(b, 22, 83) + buf_set_byte(b, 23, 84)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 95) + buf_set_byte(b, 25, 79) + buf_set_byte(b, 26, 75) + buf_set_byte(b, 27, 10)) & 0 in
  28 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_usage_c0(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 103) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 45) + buf_set_byte(b, 3, 122)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 111) + buf_set_byte(b, 7, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 60) + buf_set_byte(b, 9, 97) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 124) + buf_set_byte(b, 15, 100)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 97) + buf_set_byte(b, 18, 103) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 115) + buf_set_byte(b, 22, 101) + buf_set_byte(b, 23, 124)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 111) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 108)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 105) + buf_set_byte(b, 29, 110) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 124)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 115) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 105) + buf_set_byte(b, 35, 99)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 101) + buf_set_byte(b, 37, 124) + buf_set_byte(b, 38, 114) + buf_set_byte(b, 39, 101)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 112) + buf_set_byte(b, 41, 97) + buf_set_byte(b, 42, 105) + buf_set_byte(b, 43, 114)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 124) + buf_set_byte(b, 45, 99) + buf_set_byte(b, 46, 111) + buf_set_byte(b, 47, 109)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 112) + buf_set_byte(b, 49, 105) + buf_set_byte(b, 50, 108) + buf_set_byte(b, 51, 101)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 45) + buf_set_byte(b, 53, 101) + buf_set_byte(b, 54, 108) + buf_set_byte(b, 55, 102)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 124) + buf_set_byte(b, 57, 99) + buf_set_byte(b, 58, 111) + buf_set_byte(b, 59, 109)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 112) + buf_set_byte(b, 61, 105) + buf_set_byte(b, 62, 108) + buf_set_byte(b, 63, 101)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 45) + buf_set_byte(b, 65, 104) + buf_set_byte(b, 66, 116) + buf_set_byte(b, 67, 116)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 112) + buf_set_byte(b, 69, 45) + buf_set_byte(b, 70, 101) + buf_set_byte(b, 71, 108)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 102) + buf_set_byte(b, 73, 124) + buf_set_byte(b, 74, 101) + buf_set_byte(b, 75, 108)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 102) + buf_set_byte(b, 77, 45) + buf_set_byte(b, 78, 97) + buf_set_byte(b, 79, 117)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 100) + buf_set_byte(b, 81, 105) + buf_set_byte(b, 82, 116) + buf_set_byte(b, 83, 124)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 112) + buf_set_byte(b, 85, 97) + buf_set_byte(b, 86, 99) + buf_set_byte(b, 87, 107)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 45) + buf_set_byte(b, 89, 122) + buf_set_byte(b, 90, 101) + buf_set_byte(b, 91, 114)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 111) + buf_set_byte(b, 93, 45) + buf_set_byte(b, 94, 100) + buf_set_byte(b, 95, 105)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 115) + buf_set_byte(b, 97, 116) + buf_set_byte(b, 98, 124) + buf_set_byte(b, 99, 109)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 99) + buf_set_byte(b, 101, 112) + buf_set_byte(b, 102, 124) + buf_set_byte(b, 103, 100)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 101) + buf_set_byte(b, 105, 112) + buf_set_byte(b, 106, 45) + buf_set_byte(b, 107, 97)) & 0 in
  let _k27 = (buf_set_byte(b, 108, 117) + buf_set_byte(b, 109, 100) + buf_set_byte(b, 110, 105) + buf_set_byte(b, 111, 116)) & 0 in
  let _k28 = (buf_set_byte(b, 112, 62) + buf_set_byte(b, 113, 32) + buf_set_byte(b, 114, 91) + buf_set_byte(b, 115, 116)) & 0 in
  let _k29 = (buf_set_byte(b, 116, 97) + buf_set_byte(b, 117, 114) + buf_set_byte(b, 118, 103) + buf_set_byte(b, 119, 101)) & 0 in
  let _k30 = (buf_set_byte(b, 120, 116) + buf_set_byte(b, 121, 93) + buf_set_byte(b, 122, 32) + buf_set_byte(b, 123, 91)) & 0 in
  let _k31 = (buf_set_byte(b, 124, 45) + buf_set_byte(b, 125, 45) + buf_set_byte(b, 126, 118) + buf_set_byte(b, 127, 101)) & 0 in
  128 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31) & 0);

effect(mmap)
fn lit_usage_c1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 114) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 93) + buf_set_byte(b, 5, 32) + buf_set_byte(b, 6, 91) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 97) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 93)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 32) + buf_set_byte(b, 17, 91) + buf_set_byte(b, 18, 45) + buf_set_byte(b, 19, 45)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 97) + buf_set_byte(b, 21, 117) + buf_set_byte(b, 22, 116) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 120)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 93) + buf_set_byte(b, 29, 32) + buf_set_byte(b, 30, 91) + buf_set_byte(b, 31, 45)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 45) + buf_set_byte(b, 33, 99) + buf_set_byte(b, 34, 97) + buf_set_byte(b, 35, 99)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 104) + buf_set_byte(b, 37, 101) + buf_set_byte(b, 38, 45) + buf_set_byte(b, 39, 102)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 105) + buf_set_byte(b, 41, 108) + buf_set_byte(b, 42, 101) + buf_set_byte(b, 43, 32)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 112) + buf_set_byte(b, 45, 97) + buf_set_byte(b, 46, 116) + buf_set_byte(b, 47, 104)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 93) + buf_set_byte(b, 49, 32) + buf_set_byte(b, 50, 91) + buf_set_byte(b, 51, 45)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 45) + buf_set_byte(b, 53, 115) + buf_set_byte(b, 54, 111) + buf_set_byte(b, 55, 108)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 118) + buf_set_byte(b, 57, 101) + buf_set_byte(b, 58, 114) + buf_set_byte(b, 59, 32)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 110) + buf_set_byte(b, 61, 97) + buf_set_byte(b, 62, 116) + buf_set_byte(b, 63, 105)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 118) + buf_set_byte(b, 65, 101) + buf_set_byte(b, 66, 124) + buf_set_byte(b, 67, 97)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 117) + buf_set_byte(b, 69, 116) + buf_set_byte(b, 70, 111) + buf_set_byte(b, 71, 124)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 122) + buf_set_byte(b, 73, 51) + buf_set_byte(b, 74, 93) + buf_set_byte(b, 75, 32)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 91) + buf_set_byte(b, 77, 45) + buf_set_byte(b, 78, 45) + buf_set_byte(b, 79, 111)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 117) + buf_set_byte(b, 81, 116) + buf_set_byte(b, 82, 32) + buf_set_byte(b, 83, 112)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 97) + buf_set_byte(b, 85, 116) + buf_set_byte(b, 86, 104) + buf_set_byte(b, 87, 93)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 32) + buf_set_byte(b, 89, 91) + buf_set_byte(b, 90, 45) + buf_set_byte(b, 91, 45)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 116) + buf_set_byte(b, 93, 114) + buf_set_byte(b, 94, 97) + buf_set_byte(b, 95, 110)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 115) + buf_set_byte(b, 97, 112) + buf_set_byte(b, 98, 111) + buf_set_byte(b, 99, 114)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 116) + buf_set_byte(b, 101, 32) + buf_set_byte(b, 102, 108) + buf_set_byte(b, 103, 105)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 115) + buf_set_byte(b, 105, 116) + buf_set_byte(b, 106, 101) + buf_set_byte(b, 107, 110)) & 0 in
  let _k27 = (buf_set_byte(b, 108, 124) + buf_set_byte(b, 109, 115) + buf_set_byte(b, 110, 111) + buf_set_byte(b, 111, 99)) & 0 in
  let _k28 = (buf_set_byte(b, 112, 107) + buf_set_byte(b, 113, 101) + buf_set_byte(b, 114, 116) + buf_set_byte(b, 115, 124)) & 0 in
  let _k29 = (buf_set_byte(b, 116, 115) + buf_set_byte(b, 117, 116) + buf_set_byte(b, 118, 100) + buf_set_byte(b, 119, 105)) & 0 in
  let _k30 = (buf_set_byte(b, 120, 111) + buf_set_byte(b, 121, 93) + buf_set_byte(b, 122, 32) + buf_set_byte(b, 123, 91)) & 0 in
  let _k31 = (buf_set_byte(b, 124, 45) + buf_set_byte(b, 125, 45) + buf_set_byte(b, 126, 104) + buf_set_byte(b, 127, 111)) & 0 in
  128 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31) & 0);

effect(mmap)
fn lit_usage_c2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 32) + buf_set_byte(b, 3, 49)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 50) + buf_set_byte(b, 5, 55) + buf_set_byte(b, 6, 46) + buf_set_byte(b, 7, 48)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 46) + buf_set_byte(b, 9, 48) + buf_set_byte(b, 10, 46) + buf_set_byte(b, 11, 49)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 93) + buf_set_byte(b, 13, 32) + buf_set_byte(b, 14, 91) + buf_set_byte(b, 15, 45)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116) + buf_set_byte(b, 21, 32) + buf_set_byte(b, 22, 56) + buf_set_byte(b, 23, 48)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 56) + buf_set_byte(b, 25, 48) + buf_set_byte(b, 26, 93) + buf_set_byte(b, 27, 32)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 91) + buf_set_byte(b, 29, 45) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 107)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 101) + buf_set_byte(b, 34, 112) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 97) + buf_set_byte(b, 37, 108) + buf_set_byte(b, 38, 105) + buf_set_byte(b, 39, 118)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 101) + buf_set_byte(b, 41, 93) + buf_set_byte(b, 42, 32) + buf_set_byte(b, 43, 91)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 45) + buf_set_byte(b, 45, 45) + buf_set_byte(b, 46, 114) + buf_set_byte(b, 47, 101)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 117) + buf_set_byte(b, 49, 115) + buf_set_byte(b, 50, 101) + buf_set_byte(b, 51, 45)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 112) + buf_set_byte(b, 53, 111) + buf_set_byte(b, 54, 114) + buf_set_byte(b, 55, 116)) & 0 in
  let _k14 = buf_set_byte(b, 56, 93) in
  57 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14) & 0);

effect(mmap)
fn lit_usage(b:int) -> int =
  let _c0 = lit_usage_c0(b + 0) in
  let _c1 = lit_usage_c1(b + 128) in
  let _c2 = lit_usage_c2(b + 256) in
  313 + ((_c0 + _c1 + _c2) & 0);

effect(mmap)
fn lit_usage_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 44) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 117) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 97) + buf_set_byte(b, 15, 103)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 34) + buf_set_byte(b, 18, 58) + buf_set_byte(b, 19, 34)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_usage_suf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 125) + buf_set_byte(b, 2, 10)) & 0 in
  3 + (_k0 & 0);

effect(mmap)
fn lit_err_unknown_sub(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 44)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 34) + buf_set_byte(b, 21, 117) + buf_set_byte(b, 22, 110) + buf_set_byte(b, 23, 107)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 110) + buf_set_byte(b, 25, 111) + buf_set_byte(b, 26, 119) + buf_set_byte(b, 27, 110)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 95) + buf_set_byte(b, 29, 115) + buf_set_byte(b, 30, 117) + buf_set_byte(b, 31, 98)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 99) + buf_set_byte(b, 33, 111) + buf_set_byte(b, 34, 109) + buf_set_byte(b, 35, 109)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 97) + buf_set_byte(b, 37, 110) + buf_set_byte(b, 38, 100) + buf_set_byte(b, 39, 34)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 125) + buf_set_byte(b, 41, 10)) & 0 in
  42 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_err_usage_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 44)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  let _k5 = buf_set_byte(b, 20, 34) in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_err_suf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 125) + buf_set_byte(b, 2, 10)) & 0 in
  3 + (_k0 & 0);

effect(mmap)
fn lit_err_unknown_cmd(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 107) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 119) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 99) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 109) + buf_set_byte(b, 11, 109)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 97) + buf_set_byte(b, 13, 110) + buf_set_byte(b, 14, 100) + buf_set_byte(b, 15, 58)) & 0 in
  let _k4 = buf_set_byte(b, 16, 32) in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_err_check_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 116) + buf_set_byte(b, 10, 45) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 117) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 32) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 113) + buf_set_byte(b, 18, 117) + buf_set_byte(b, 19, 105)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 114) + buf_set_byte(b, 21, 101) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 60) + buf_set_byte(b, 25, 111) + buf_set_byte(b, 26, 117) + buf_set_byte(b, 27, 116)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 68) + buf_set_byte(b, 29, 105) + buf_set_byte(b, 30, 114) + buf_set_byte(b, 31, 62)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 32) + buf_set_byte(b, 33, 60) + buf_set_byte(b, 34, 97) + buf_set_byte(b, 35, 98)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 115) + buf_set_byte(b, 37, 83) + buf_set_byte(b, 38, 114) + buf_set_byte(b, 39, 99)) & 0 in
  let _k10 = buf_set_byte(b, 40, 62) in
  41 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_err_extract_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 107) + buf_set_byte(b, 10, 103) + buf_set_byte(b, 11, 32)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 114) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 113) + buf_set_byte(b, 15, 117)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 115)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 32) + buf_set_byte(b, 21, 60) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 112)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 101) + buf_set_byte(b, 25, 99) + buf_set_byte(b, 26, 62)) & 0 in
  27 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_err_audit_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 97) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 32) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 113) + buf_set_byte(b, 14, 117) + buf_set_byte(b, 15, 105)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 114) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 115) + buf_set_byte(b, 19, 32)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 60) + buf_set_byte(b, 21, 112) + buf_set_byte(b, 22, 97) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 104) + buf_set_byte(b, 25, 62)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_err_audit_open(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 111) + buf_set_byte(b, 1, 112) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 102) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 111) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 121) + buf_set_byte(b, 17, 109) + buf_set_byte(b, 18, 108) + buf_set_byte(b, 19, 105)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 110) + buf_set_byte(b, 21, 107) + buf_set_byte(b, 22, 95) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 95) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 111) + buf_set_byte(b, 29, 95) + buf_set_byte(b, 30, 108) + buf_set_byte(b, 31, 97)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 114) + buf_set_byte(b, 33, 103) + buf_set_byte(b, 34, 101)) & 0 in
  35 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_err_elf_open(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 97) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 108) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 100) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 95) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 111) + buf_set_byte(b, 22, 95) + buf_set_byte(b, 23, 115)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 109) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 108) + buf_set_byte(b, 27, 108)) & 0 in
  28 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_err_elf_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 32) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 113) + buf_set_byte(b, 13, 117) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 32) + buf_set_byte(b, 19, 97)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 110) + buf_set_byte(b, 21, 32) + buf_set_byte(b, 22, 69) + buf_set_byte(b, 23, 76)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 70) + buf_set_byte(b, 25, 32) + buf_set_byte(b, 26, 102) + buf_set_byte(b, 27, 105)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 108) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 32) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 97) + buf_set_byte(b, 33, 116) + buf_set_byte(b, 34, 104)) & 0 in
  35 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_err_pack_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 112) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 45) + buf_set_byte(b, 5, 122) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 45) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 32) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 113) + buf_set_byte(b, 18, 117) + buf_set_byte(b, 19, 105)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 114) + buf_set_byte(b, 21, 101) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 97) + buf_set_byte(b, 25, 110) + buf_set_byte(b, 26, 32) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 117) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 112) + buf_set_byte(b, 31, 117)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 116) + buf_set_byte(b, 33, 32) + buf_set_byte(b, 34, 100) + buf_set_byte(b, 35, 105)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 114) + buf_set_byte(b, 37, 101) + buf_set_byte(b, 38, 99) + buf_set_byte(b, 39, 116)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 111) + buf_set_byte(b, 41, 114) + buf_set_byte(b, 42, 121) + buf_set_byte(b, 43, 32)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 112) + buf_set_byte(b, 45, 97) + buf_set_byte(b, 46, 116) + buf_set_byte(b, 47, 104)) & 0 in
  48 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11) & 0);

effect(mmap)
fn lit_err_compile_elf_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 32)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 114) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 113) + buf_set_byte(b, 15, 117)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 115)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 32) + buf_set_byte(b, 21, 60) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 105)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 46) + buf_set_byte(b, 27, 103)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 62) + buf_set_byte(b, 30, 32) + buf_set_byte(b, 31, 60)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 110) + buf_set_byte(b, 34, 116) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 121) + buf_set_byte(b, 37, 95) + buf_set_byte(b, 38, 102) + buf_set_byte(b, 39, 110)) & 0 in
  let _k10 = buf_set_byte(b, 40, 62) in
  41 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_err_compile_http_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 116) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 45) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 102)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 32) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 113)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 117) + buf_set_byte(b, 21, 105) + buf_set_byte(b, 22, 114) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 32) + buf_set_byte(b, 26, 60) + buf_set_byte(b, 27, 102)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 105) + buf_set_byte(b, 29, 108) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 46)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 103) + buf_set_byte(b, 33, 115) + buf_set_byte(b, 34, 62) + buf_set_byte(b, 35, 32)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 60) + buf_set_byte(b, 37, 104) + buf_set_byte(b, 38, 97) + buf_set_byte(b, 39, 110)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 100) + buf_set_byte(b, 41, 108) + buf_set_byte(b, 42, 101) + buf_set_byte(b, 43, 114)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 95) + buf_set_byte(b, 45, 102) + buf_set_byte(b, 46, 110) + buf_set_byte(b, 47, 62)) & 0 in
  48 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11) & 0);

effect(mmap)
fn lit_err_compile_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 113) + buf_set_byte(b, 11, 117)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 32) + buf_set_byte(b, 17, 60) + buf_set_byte(b, 18, 102) + buf_set_byte(b, 19, 105)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 108) + buf_set_byte(b, 21, 101) + buf_set_byte(b, 22, 46) + buf_set_byte(b, 23, 103)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 62) + buf_set_byte(b, 26, 32) + buf_set_byte(b, 27, 60)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 110) + buf_set_byte(b, 30, 116) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 121) + buf_set_byte(b, 33, 95) + buf_set_byte(b, 34, 102) + buf_set_byte(b, 35, 110)) & 0 in
  let _k9 = buf_set_byte(b, 36, 62) in
  37 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0);

effect(mmap)
fn lit_err_cmd_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 67) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 109)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 113) + buf_set_byte(b, 11, 117)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 32) + buf_set_byte(b, 17, 97) + buf_set_byte(b, 18, 32) + buf_set_byte(b, 19, 102)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 105) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 101) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 112) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 104)) & 0 in
  28 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_err_slice_args(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 32) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 113) + buf_set_byte(b, 9, 117) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 32) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 116) + buf_set_byte(b, 17, 32) + buf_set_byte(b, 18, 108) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 97) + buf_set_byte(b, 21, 115) + buf_set_byte(b, 22, 116) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 111) + buf_set_byte(b, 25, 110) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 32)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 116) + buf_set_byte(b, 29, 97) + buf_set_byte(b, 30, 114) + buf_set_byte(b, 31, 103)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 116) + buf_set_byte(b, 34, 32) + buf_set_byte(b, 35, 115)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 121) + buf_set_byte(b, 37, 109) + buf_set_byte(b, 38, 98) + buf_set_byte(b, 39, 111)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 108) + buf_set_byte(b, 41, 47) + buf_set_byte(b, 42, 111) + buf_set_byte(b, 43, 112)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 101) + buf_set_byte(b, 45, 114) + buf_set_byte(b, 46, 97) + buf_set_byte(b, 47, 116)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 105) + buf_set_byte(b, 49, 111) + buf_set_byte(b, 50, 110) + buf_set_byte(b, 51, 47)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 102) + buf_set_byte(b, 53, 108) + buf_set_byte(b, 54, 111) + buf_set_byte(b, 55, 119)) & 0 in
  56 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

effect(mmap)
fn lit_err_repo_root(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 118) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 114) + buf_set_byte(b, 21, 111) + buf_set_byte(b, 22, 111) + buf_set_byte(b, 23, 116)) & 0 in
  24 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_err_fork(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 102) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 102) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 100)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_err_execve(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 118) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 100) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 102) + buf_set_byte(b, 13, 97) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 100)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_err_flag_missing(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 109) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 102) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 97) + buf_set_byte(b, 11, 103)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 97) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 101)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_err_flag_int(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 105) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 118) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 110) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 103) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 32)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 102) + buf_set_byte(b, 17, 108) + buf_set_byte(b, 18, 97) + buf_set_byte(b, 19, 103)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 32) + buf_set_byte(b, 21, 118) + buf_set_byte(b, 22, 97) + buf_set_byte(b, 23, 108)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 117) + buf_set_byte(b, 25, 101)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_err_flag_unknown(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 117) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 107) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 119) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 102) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 97) + buf_set_byte(b, 11, 103)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_selftest(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = buf_set_byte(b, 8, 0) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_help(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 104) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = buf_set_byte(b, 4, 0) in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_hhelp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 104) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_h(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 0)) & 0 in
  3 + (_k0 & 0);

effect(mmap)
fn lit_cmd_parse_flags(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 112) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 103) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_dispatch(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 100) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = buf_set_byte(b, 8, 0) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_check_dist_out(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 116) + buf_set_byte(b, 10, 45) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 117) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_extract_pkg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 120) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 107) + buf_set_byte(b, 10, 103) + buf_set_byte(b, 11, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_audit_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 97) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_dep_audit(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 100) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 0)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_elf_audit(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 0)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_pack_zero_dist(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 112) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 45) + buf_set_byte(b, 5, 122) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 45) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_compile_elf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_compile_http_elf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 116) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 45) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 102)) & 0 in
  let _k4 = buf_set_byte(b, 16, 0) in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_cmd_audit(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 97) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_diagnose(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 100) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 110) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = buf_set_byte(b, 8, 0) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_outline(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 111) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 0)) & 0 in
  8 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_slice(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_repair(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 114) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_mcp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 109) + buf_set_byte(b, 1, 99) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 0)) & 0 in
  4 + (_k0 & 0);

effect(mmap)
fn lit_flag_verify(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 118) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 121)) & 0 in
  let _k2 = buf_set_byte(b, 8, 0) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_no_verify(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 45) + buf_set_byte(b, 5, 118) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 121) + buf_set_byte(b, 11, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_repair(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = buf_set_byte(b, 8, 0) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_auto_fix(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 117)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 102)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 120) + buf_set_byte(b, 10, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_no_cache(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 45) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 99)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_cache_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 104) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 102) + buf_set_byte(b, 9, 105) + buf_set_byte(b, 10, 108) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = buf_set_byte(b, 12, 0) in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_flag_solver(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 118) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = buf_set_byte(b, 8, 0) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_out(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 117)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_flag_transport(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 112)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_host(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 104) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_flag_port(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_flag_backlog(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 98) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 107) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 103) + buf_set_byte(b, 9, 0)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_keep_alive(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 107) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 105) + buf_set_byte(b, 10, 118) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = buf_set_byte(b, 12, 0) in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_flag_reuse_port(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 117) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = buf_set_byte(b, 12, 0) in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_flag_src_root(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 116) + buf_set_byte(b, 10, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_rsn_safe(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 101)) & 0 in
  4 + (_k0 & 0);

effect(mmap)
fn lit_rsn_blank(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 109) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = buf_set_byte(b, 4, 121) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_rsn_nul(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 117) + buf_set_byte(b, 10, 108)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_rsn_root(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 102) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 121) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 109) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 111) + buf_set_byte(b, 13, 111) + buf_set_byte(b, 14, 116)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_rsn_forb(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 102) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 98)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 100) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 121)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 109)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 100) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 114)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_rsn_inside(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 105) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 117) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 95) + buf_set_byte(b, 14, 116) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 101)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_ok_true_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 44)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_ok_false_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 44)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_pkg_null(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 44) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 112) + buf_set_byte(b, 13, 107) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 34)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 58) + buf_set_byte(b, 17, 110) + buf_set_byte(b, 18, 117) + buf_set_byte(b, 19, 108)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 108) + buf_set_byte(b, 21, 125) + buf_set_byte(b, 22, 10)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_pkg_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 44) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 112) + buf_set_byte(b, 13, 107) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 34)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 58) + buf_set_byte(b, 17, 34)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_reason_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 34)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 58) + buf_set_byte(b, 9, 34)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_mode_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 109) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 100)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 34) + buf_set_byte(b, 6, 58) + buf_set_byte(b, 7, 34)) & 0 in
  8 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_target_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 34)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 58) + buf_set_byte(b, 9, 34)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_outdir_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 117) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 68) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 34)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 58) + buf_set_byte(b, 9, 34)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_file_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 102) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 34) + buf_set_byte(b, 6, 58) + buf_set_byte(b, 7, 34)) & 0 in
  8 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_entry_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 121) + buf_set_byte(b, 6, 34) + buf_set_byte(b, 7, 58)) & 0 in
  let _k2 = buf_set_byte(b, 8, 34) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flags_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 102) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 34) + buf_set_byte(b, 7, 58)) & 0 in
  let _k2 = buf_set_byte(b, 8, 123) in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_pos_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 112) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 97) + buf_set_byte(b, 10, 108) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 58) + buf_set_byte(b, 13, 91)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_targets_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58) + buf_set_byte(b, 10, 91)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_mcp_running(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 44) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 109) + buf_set_byte(b, 13, 111) + buf_set_byte(b, 14, 100) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 34) + buf_set_byte(b, 17, 58) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 109)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 99) + buf_set_byte(b, 21, 112) + buf_set_byte(b, 22, 45) + buf_set_byte(b, 23, 115)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 116) + buf_set_byte(b, 25, 100) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 45) + buf_set_byte(b, 29, 114) + buf_set_byte(b, 30, 117) + buf_set_byte(b, 31, 110)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 110) + buf_set_byte(b, 33, 105) + buf_set_byte(b, 34, 110) + buf_set_byte(b, 35, 103)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 34) + buf_set_byte(b, 37, 125) + buf_set_byte(b, 38, 10)) & 0 in
  39 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0);

effect(mmap)
fn lit_dep_src(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 0)) & 0 in
  4 + (_k0 & 0);

effect(mmap)
fn lit_proc_self_exe(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 112) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 47) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 47) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 120) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_node_bin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 98) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 47) + buf_set_byte(b, 9, 110) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_node_flag1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 121) + buf_set_byte(b, 10, 112) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 61) + buf_set_byte(b, 13, 109) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 100)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 108) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 0)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_node_flag2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 0)) & 0 in
  3 + (_k0 & 0);

effect(mmap)
fn lit_cli_js(b:int) -> int =
  let _k0 = buf_set_byte(b, 0, 0) in
  1 + (_k0 & 0);

effect(mmap)
fn lit_slash_src(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = buf_set_byte(b, 4, 0) in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_elf_ok_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 44) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 122) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 111)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 68) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 112) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 110) + buf_set_byte(b, 21, 100) + buf_set_byte(b, 22, 101) + buf_set_byte(b, 23, 110)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 99) + buf_set_byte(b, 25, 121) + buf_set_byte(b, 26, 34) + buf_set_byte(b, 27, 58)) & 0 in
  28 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_elf_cls(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 67) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 34) + buf_set_byte(b, 11, 58)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 69) + buf_set_byte(b, 14, 76) + buf_set_byte(b, 15, 70)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 54) + buf_set_byte(b, 17, 52) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 44)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 34) + buf_set_byte(b, 21, 97) + buf_set_byte(b, 22, 114) + buf_set_byte(b, 23, 99)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 104) + buf_set_byte(b, 25, 34) + buf_set_byte(b, 26, 58) + buf_set_byte(b, 27, 34)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 120) + buf_set_byte(b, 29, 56) + buf_set_byte(b, 30, 54) + buf_set_byte(b, 31, 45)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 54) + buf_set_byte(b, 33, 52) + buf_set_byte(b, 34, 34) + buf_set_byte(b, 35, 44)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 34) + buf_set_byte(b, 37, 98) + buf_set_byte(b, 38, 121) + buf_set_byte(b, 39, 116)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 101) + buf_set_byte(b, 41, 115) + buf_set_byte(b, 42, 34) + buf_set_byte(b, 43, 58)) & 0 in
  44 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_elf_sha(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 50) + buf_set_byte(b, 6, 53) + buf_set_byte(b, 7, 54)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58) + buf_set_byte(b, 10, 34)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_elf_hi(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 44) + buf_set_byte(b, 2, 34) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 73) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_elf_hd(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 104) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 68) + buf_set_byte(b, 6, 121) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 109) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_elf_nc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 100) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 67) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 110)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 116) + buf_set_byte(b, 13, 34) + buf_set_byte(b, 14, 58)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_af_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 107)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 34) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 44) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 122) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 111)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 68) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 112) + buf_set_byte(b, 19, 34)) & 0 in
  let _k5 = buf_set_byte(b, 20, 58) in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_af_szd(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 90) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 68) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 112) + buf_set_byte(b, 15, 34)) & 0 in
  let _k4 = buf_set_byte(b, 16, 58) in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_af_st(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 99)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 69) + buf_set_byte(b, 9, 120) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 114) + buf_set_byte(b, 13, 110) + buf_set_byte(b, 14, 97) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 34) + buf_set_byte(b, 17, 58)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_af_dy(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 110) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 99) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 120) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 110) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 34) + buf_set_byte(b, 18, 58)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_af_rq(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 113) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 120) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 110) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 34) + buf_set_byte(b, 18, 58)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_true(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 116) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 117) + buf_set_byte(b, 3, 101)) & 0 in
  4 + (_k0 & 0);

effect(mmap)
fn lit_false(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 102) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = buf_set_byte(b, 4, 101) in
  5 + ((_k0 + _k1) & 0);


// Pure-GS zero-libc port of selfhost-pure-gs/src-clusters/native-zero-cli/gs_native_zero_cli.c
// Reuses shared_sha256_pure.gs verbatim (does NOT touch src/selfhost/sha256.gs).
//
// Memory arena layout (base `m`, total 12 MiB = 12582912 B):
//   m +        0 ..   1023 : s256 ctx (1024 B)
//   m +     4096 ..   8191 : scratch / cmd literal buffer (4 KiB)
//   m +     8192 ..  16383 : msg / json output buffer (8 KiB)
//   m +    16384 ..  20479 : path buffer A (4 KiB)
//   m +    20480 ..  24575 : path buffer B (4 KiB)
//   m +    24576 ..  28671 : stat struct (256 B) + wait status (16 B) + nargv[96] (768 B)
//   m +    28672 ..  32767 : parsed flags struct (4 KiB):
//                            +0   has_verify (i64)    +8   verify_val (i64)
//                            +16  has_repair (i64)    +24  repair_val (i64)
//                            +32  has_autofix (i64)   +40  autofix_val (i64)
//                            +48  has_cache (i64)     +56  cache_val (i64)
//                            +64  has_ka (i64)        +72  has_rp (i64)
//                            +80  has_port (i64)      +88  port_val (i64)
//                            +96  has_backlog (i64)   +104 backlog_val (i64)
//                            +112 cache_file_ptr      +120 solver_ptr
//                            +128 out_ptr             +136 transport_ptr
//                            +144 host_ptr            +152 src_root_ptr
//                            +160 npos                +168 pos_ptrs[64] (512 B)
//   m +    32768 ..  49151 : k_cli_js buffer (16 KiB)
//   m +    49152 ..  57343 : node argv strings (8 KiB)
//   m +    65536 .. 131071 : getdents64 buffer (64 KiB)
//   m +   131072 .. 4325375: file buffer (4 MiB)

fn o_s256(m:int) -> int = m;
fn o_tmp(m:int) -> int = m + 4096;
fn o_out(m:int) -> int = m + 8192;
fn o_pa(m:int) -> int = m + 16384;
fn o_pb(m:int) -> int = m + 20480;
fn o_stat(m:int) -> int = m + 24576;
fn o_wst(m:int) -> int = m + 24832;
fn o_nargv(m:int) -> int = m + 24960;
fn o_pf(m:int) -> int = m + 28672;
fn o_js(m:int) -> int = m + 32768;
fn o_nstr(m:int) -> int = m + 49152;
fn o_dent(m:int) -> int = m + 65536;
fn o_fbuf(m:int) -> int = m + 131072;
fn fbuf_cap() -> int = 4194304;

// ---- basic memory / string helpers ----
effect(mmap)
fn rd_i64(b:int, o:int) -> int = rd_u64_le(b, o);

effect(mmap)
fn wr_i64(b:int, o:int, v:int) -> int = wr_u64_le(b, o, v);

effect(mmap)
fn cstr_len_step(len:int, i:int, p:int) -> int =
  len >= 0 ? len : (buf_byte(p, i) == 0 ? i : -1);

effect(mmap)
fn cstr_len(p:int) -> int =
  let r = iterate(cstr_len_step, 4096, -1, p) in
  r < 0 ? 0 : r;

effect(mmap)
fn cstr_eq_step(ok:int, i:int, a:int, b:int) -> int =
  ok != 1 ? ok :
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? 0 : (ca == 0 ? 2 : 1);

effect(mmap)
fn cstr_eq(a:int, b:int) -> int =
  iterate(cstr_eq_step, 512, 1, a, b) == 2 ? 1 : 0;

effect(mmap)
fn cstr_prefix_step(ok:int, i:int, s:int, p:int) -> int =
  ok != 1 ? ok :
  let cp = buf_byte(p, i) in
  cp == 0 ? 2 : (buf_byte(s, i) == cp ? 1 : 0);

effect(mmap)
fn cstr_prefix(s:int, p:int) -> int =
  iterate(cstr_prefix_step, 512, 1, s, p) == 2 ? 1 : 0;

effect(mmap)
fn mem_copy_step(acc:int, i:int, dst:int, src:int) -> int =
  let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + (_w & 0);

effect(mmap)
fn mem_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(mem_copy_step, n, 0, dst, src);

effect(mmap)
fn mem_zero_step(acc:int, i:int, dst:int) -> int =
  let _w = buf_set_byte(dst, i, 0) in
  acc + (_w & 0);

effect(mmap)
fn mem_zero(dst:int, n:int) -> int =
  n <= 0 ? 0 : iterate(mem_zero_step, n, 0, dst);

effect(mmap)
fn sbuf_raw(b:int, pos:int, src:int, n:int) -> int =
  let _c = mem_copy(b + pos, src, n) in
  pos + n + (_c & 0);

effect(mmap)
fn sbuf_cstr(b:int, pos:int, src:int) -> int =
  sbuf_raw(b, pos, src, cstr_len(src));

effect(mmap)
fn sbuf_byte(b:int, pos:int, ch:int) -> int =
  let _w = buf_set_byte(b, pos, ch & 255) in
  pos + 1 + (_w & 0);

effect(mmap)
fn sbuf_jstr_step(pos:int, i:int, dst:int, src:int, n:int) -> int =
  i >= n ? pos :
  let c = buf_byte(src, i) in
  c == 34 ? sbuf_byte(dst, sbuf_byte(dst, pos, 92), 34) :
  c == 92 ? sbuf_byte(dst, sbuf_byte(dst, pos, 92), 92) :
  c == 10 ? sbuf_byte(dst, sbuf_byte(dst, pos, 92), 110) :
  c == 13 ? sbuf_byte(dst, sbuf_byte(dst, pos, 92), 114) :
  c == 9  ? sbuf_byte(dst, sbuf_byte(dst, pos, 92), 116) :
  sbuf_byte(dst, pos, c);

effect(mmap)
fn sbuf_jstr(dst:int, pos:int, src:int, n:int) -> int =
  iterate(sbuf_jstr_step, n, pos, dst, src, n);

effect(mmap)
fn sbuf_jcstr(dst:int, pos:int, src:int) -> int =
  sbuf_jstr(dst, pos, src, cstr_len(src));

effect(mmap)
fn fmt_u64_rev_step(st:int, _i:int, tmp:int) -> int =
  let v = st >> 16 in
  let n = st & 65535 in
  (n > 0 && v == 0) ? st :
  let d = v % 10 in
  let _w = buf_set_byte(tmp, n, 48 + d) in
  ((v / 10) << 16) | (n + 1 + (_w & 0));

effect(mmap)
fn fmt_u64_copy_step(acc:int, i:int, dst:int, pos:int, tmp:int, n:int) -> int =
  let _w = buf_set_byte(dst, pos + i, buf_byte(tmp, n - 1 - i)) in
  acc + (_w & 0);

effect(mmap)
fn sbuf_u64(dst:int, pos:int, v:int, tmp:int) -> int =
  let st = iterate(fmt_u64_rev_step, 24, (v << 16) | 0, tmp) in
  let n = st & 65535 in
  let _c = iterate(fmt_u64_copy_step, n, 0, dst, pos, tmp, n) in
  pos + n + (_c & 0);

effect(write, mmap)
fn write_all(fd:int, buf:int, n:int) -> int =
  n <= 0 ? 0 : (sys_write(fd, buf, n) & 0);

effect(mmap)
fn argv_eq_lit(idx:int, tmp:int, len_ret:int) -> int =
  let _z = buf_set_byte(tmp, len_ret, 0) in
  cstr_eq(cli_argv_ptr(idx) + (_z & 0), tmp);

effect(mmap)
fn parse_u64_step(st:int, i:int, p:int) -> int =
  st < 0 ? st :
  let c = buf_byte(p, i) in
  c == 0 ? st :
  (c < 48 || c > 57) ? -1 :
  (st * 10 + (c - 48));

effect(mmap)
fn parse_nonneg_int(p:int) -> int =
  let n = cstr_len(p) in
  n <= 0 ? -1 :
  iterate(parse_u64_step, n, 0, p);

// ---- fail-closed error helper ----
effect(mmap, write)
fn emit_err_cstr(m:int, msg:int) -> int =
  let b = o_out(m) in
  let p0 = lit_err_usage_pre(b) in
  let p1 = sbuf_jcstr(b, p0, msg) in
  let p2 = p1 + lit_err_suf(b + p1) in
  let _w = write_all(2, b, p2) in
  1 + (_w & 0);

effect(mmap, write)
fn emit_err_lit(m:int, len:int) -> int =
  let b = o_out(m) in
  let _cp = mem_copy(o_tmp(m) + 2048, b, len) in
  let _z = buf_set_byte(o_tmp(m) + 2048, len, 0) in
  emit_err_cstr(m + ((_cp + _z) & 0), o_tmp(m) + 2048);

effect(mmap, write)
fn do_usage(m:int) -> int =
  let b = o_out(m) in
  let p0 = lit_usage_pre(b) in
  let p1 = p0 + lit_usage(b + p0) in
  let p2 = p1 + lit_usage_suf(b + p1) in
  let _w = write_all(1, b, p2) in
  0 + (_w & 0);

// ---- parse_flags ----
effect(mmap)
fn pf_init(m:int) -> int =
  mem_zero(o_pf(m), 1024);

effect(mmap)
fn pf_add_pos(pf:int, ptr:int) -> int =
  let n = rd_i64(pf, 160) in
  n >= 64 ? -1 :
  let _w = wr_i64(pf, 168 + n * 8, ptr) in
  let _w2 = wr_i64(pf, 160, n + 1) in
  (_w + _w2) & 0;

effect(mmap)
fn pf_step(st:int, k:int, m:int, argc:int) -> int =
  st < 0 ? st :
  st >= argc ? st :
  let a = cli_argv_ptr(st) in
  let pf = o_pf(m) in
  let t = o_tmp(m) in
  cstr_eq(a, t + (lit_flag_verify(t) & 0)) == 1 ? (st + 1 + ((wr_i64(pf, 0, 1) + wr_i64(pf, 8, 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_no_verify(t) & 0)) == 1 ? (st + 1 + ((wr_i64(pf, 0, 1) + wr_i64(pf, 8, 0)) & 0)) :
  cstr_eq(a, t + (lit_flag_repair(t) & 0)) == 1 ? (st + 1 + ((wr_i64(pf, 16, 1) + wr_i64(pf, 24, 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_auto_fix(t) & 0)) == 1 ? (st + 1 + ((wr_i64(pf, 32, 1) + wr_i64(pf, 40, 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_no_cache(t) & 0)) == 1 ? (st + 1 + ((wr_i64(pf, 48, 1) + wr_i64(pf, 56, 0)) & 0)) :
  cstr_eq(a, t + (lit_flag_keep_alive(t) & 0)) == 1 ? (st + 1 + (wr_i64(pf, 64, 1) & 0)) :
  cstr_eq(a, t + (lit_flag_reuse_port(t) & 0)) == 1 ? (st + 1 + (wr_i64(pf, 72, 1) & 0)) :
  cstr_eq(a, t + (lit_flag_cache_file(t) & 0)) == 1 ? (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) : st + 2 + (wr_i64(pf, 112, cli_argv_ptr(st + 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_solver(t) & 0)) == 1 ? (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) : st + 2 + (wr_i64(pf, 120, cli_argv_ptr(st + 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_out(t) & 0)) == 1 ? (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) : st + 2 + (wr_i64(pf, 128, cli_argv_ptr(st + 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_transport(t) & 0)) == 1 ? (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) : st + 2 + (wr_i64(pf, 136, cli_argv_ptr(st + 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_host(t) & 0)) == 1 ? (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) : st + 2 + (wr_i64(pf, 144, cli_argv_ptr(st + 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_src_root(t) & 0)) == 1 ? (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) : st + 2 + (wr_i64(pf, 152, cli_argv_ptr(st + 1)) & 0)) :
  cstr_eq(a, t + (lit_flag_port(t) & 0)) == 1 ?
    (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) :
     let pv = parse_nonneg_int(cli_argv_ptr(st + 1)) in
     pv < 0 ? (-2 + ((wr_i64(pf, 704, a) + wr_i64(pf, 712, cli_argv_ptr(st + 1))) & 0)) : st + 2 + ((wr_i64(pf, 80, 1) + wr_i64(pf, 88, pv)) & 0)) :
  cstr_eq(a, t + (lit_flag_backlog(t) & 0)) == 1 ?
    (st + 1 >= argc ? (-1 + (wr_i64(pf, 704, a) & 0)) :
     let bv = parse_nonneg_int(cli_argv_ptr(st + 1)) in
     bv < 0 ? (-2 + ((wr_i64(pf, 704, a) + wr_i64(pf, 712, cli_argv_ptr(st + 1))) & 0)) : st + 2 + ((wr_i64(pf, 96, 1) + wr_i64(pf, 104, bv)) & 0)) :
  (pf_add_pos(pf, a) < 0 ? -4 : st + 1);

effect(mmap)
fn lit_pf_pre(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 70) + buf_set_byte(b, 1, 108) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 32) + buf_set_byte(b, 5, 39)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_pf_req_val(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 39) + buf_set_byte(b, 1, 32) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 113) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 32) + buf_set_byte(b, 11, 97)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 97) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 101)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_pf_req_int(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 39) + buf_set_byte(b, 1, 32) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 113) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 32) + buf_set_byte(b, 11, 97)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 110) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 110)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 110) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 103)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 97) + buf_set_byte(b, 21, 116) + buf_set_byte(b, 22, 105) + buf_set_byte(b, 23, 118)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 101) + buf_set_byte(b, 25, 32) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 110)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 116) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 103) + buf_set_byte(b, 31, 101)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 114) + buf_set_byte(b, 33, 44) + buf_set_byte(b, 34, 32) + buf_set_byte(b, 35, 103)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 111) + buf_set_byte(b, 37, 116) + buf_set_byte(b, 38, 32) + buf_set_byte(b, 39, 39)) & 0 in
  40 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0);

effect(mmap, write)
fn emit_pf_err(m:int, pf_rc:int) -> int =
  pf_rc == -3 ? emit_err_lit(m, lit_err_flag_unknown(o_out(m))) :
  let pf = o_pf(m) in
  let fl = rd_i64(pf, 704) in
  let vl = rd_i64(pf, 712) in
  let b = o_out(m) in
  let p0 = lit_err_usage_pre(b) in
  let p1 = p0 + lit_pf_pre(b + p0) in
  let p2 = fl != 0 ? sbuf_jcstr(b, p1, fl) : p1 in
  let p3 = pf_rc == -2 ?
    (let pa = p2 + lit_pf_req_int(b + p2) in
     let pb = vl != 0 ? sbuf_jcstr(b, pa, vl) : pa in
     sbuf_byte(b, pb, 39)) :
    (p2 + lit_pf_req_val(b + p2)) in
  let p4 = p3 + lit_err_suf(b + p3) in
  let _w = write_all(2, b, p4) in
  1 + (_w & 0);

effect(mmap)
fn parse_flags(m:int, argc:int, start:int) -> int =
  let _z = pf_init(m) in
  iterate(pf_step, 128, start + (_z & 0), m, argc);

effect(mmap)
fn sb_comma(b:int, pos:int, need:int) -> int =
  need == 0 ? pos : sbuf_byte(b, pos, 44);

effect(mmap)
fn sb_bool(b:int, pos:int, v:int) -> int =
  v != 0 ? (pos + lit_true(b + pos)) : (pos + lit_false(b + pos));

effect(mmap)
fn sb_kv_bool(b:int, pos:int, first:int, key_len:int, key_buf:int, v:int) -> int =
  let p0 = sb_comma(b, pos, first) in
  let p1 = sbuf_byte(b, p0, 34) in
  let p2 = sbuf_raw(b, p1, key_buf, key_len) in
  let p3 = sbuf_byte(b, sbuf_byte(b, p2, 34), 58) in
  sb_bool(b, p3, v);

effect(mmap)
fn emit_flags_into(m:int, b:int, pos0:int) -> int =
  let pf = o_pf(m) in
  let t = o_tmp(m) + 1024 in
  let p0 = sbuf_byte(b, pos0, 123) in
  let n0 = 0 in
  // verify
  let p1 = rd_i64(pf, 0) == 0 ? p0 :
    let _k = (buf_set_byte(t,0,118) + buf_set_byte(t,1,101) + buf_set_byte(t,2,114) + buf_set_byte(t,3,105) + buf_set_byte(t,4,102) + buf_set_byte(t,5,121)) & 0 in
    let q0 = sb_comma(b, p0, n0) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 6) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sb_bool(b, q3, rd_i64(pf, 8)) in
  let n1 = n0 + (rd_i64(pf, 0) != 0 ? 1 : 0) in
  // repair
  let p2 = rd_i64(pf, 16) == 0 ? p1 :
    let _k = (buf_set_byte(t,0,114) + buf_set_byte(t,1,101) + buf_set_byte(t,2,112) + buf_set_byte(t,3,97) + buf_set_byte(t,4,105) + buf_set_byte(t,5,114)) & 0 in
    let q0 = sb_comma(b, p1, n1) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 6) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sb_bool(b, q3, rd_i64(pf, 24)) in
  let n2 = n1 + (rd_i64(pf, 16) != 0 ? 1 : 0) in
  // autoFix
  let p3 = rd_i64(pf, 32) == 0 ? p2 :
    let _k = (buf_set_byte(t,0,97) + buf_set_byte(t,1,117) + buf_set_byte(t,2,116) + buf_set_byte(t,3,111) + buf_set_byte(t,4,70) + buf_set_byte(t,5,105) + buf_set_byte(t,6,120)) & 0 in
    let q0 = sb_comma(b, p2, n2) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 7) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sb_bool(b, q3, rd_i64(pf, 40)) in
  let n3 = n2 + (rd_i64(pf, 32) != 0 ? 1 : 0) in
  // cache
  let p4 = rd_i64(pf, 48) == 0 ? p3 :
    let _k = (buf_set_byte(t,0,99) + buf_set_byte(t,1,97) + buf_set_byte(t,2,99) + buf_set_byte(t,3,104) + buf_set_byte(t,4,101)) & 0 in
    let q0 = sb_comma(b, p3, n3) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 5) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sb_bool(b, q3, rd_i64(pf, 56)) in
  let n4 = n3 + (rd_i64(pf, 48) != 0 ? 1 : 0) in
  // cacheFile
  let p5 = rd_i64(pf, 112) == 0 ? p4 :
    let _k = (buf_set_byte(t,0,99) + buf_set_byte(t,1,97) + buf_set_byte(t,2,99) + buf_set_byte(t,3,104) + buf_set_byte(t,4,101) + buf_set_byte(t,5,70) + buf_set_byte(t,6,105) + buf_set_byte(t,7,108) + buf_set_byte(t,8,101)) & 0 in
    let q0 = sb_comma(b, p4, n4) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 9) in
    let q3 = sbuf_byte(b, sbuf_byte(b, sbuf_byte(b, q2, 34), 58), 34) in
    let q4 = sbuf_jcstr(b, q3, rd_i64(pf, 112)) in
    sbuf_byte(b, q4, 34) in
  let n5 = n4 + (rd_i64(pf, 112) != 0 ? 1 : 0) in
  // solver
  let p6 = rd_i64(pf, 120) == 0 ? p5 :
    let _k = (buf_set_byte(t,0,115) + buf_set_byte(t,1,111) + buf_set_byte(t,2,108) + buf_set_byte(t,3,118) + buf_set_byte(t,4,101) + buf_set_byte(t,5,114)) & 0 in
    let q0 = sb_comma(b, p5, n5) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 6) in
    let q3 = sbuf_byte(b, sbuf_byte(b, sbuf_byte(b, q2, 34), 58), 34) in
    let q4 = sbuf_jcstr(b, q3, rd_i64(pf, 120)) in
    sbuf_byte(b, q4, 34) in
  let n6 = n5 + (rd_i64(pf, 120) != 0 ? 1 : 0) in
  // out
  let p7 = rd_i64(pf, 128) == 0 ? p6 :
    let _k = (buf_set_byte(t,0,111) + buf_set_byte(t,1,117) + buf_set_byte(t,2,116)) & 0 in
    let q0 = sb_comma(b, p6, n6) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 3) in
    let q3 = sbuf_byte(b, sbuf_byte(b, sbuf_byte(b, q2, 34), 58), 34) in
    let q4 = sbuf_jcstr(b, q3, rd_i64(pf, 128)) in
    sbuf_byte(b, q4, 34) in
  let n7 = n6 + (rd_i64(pf, 128) != 0 ? 1 : 0) in
  // transport
  let p8 = rd_i64(pf, 136) == 0 ? p7 :
    let _k = (buf_set_byte(t,0,116) + buf_set_byte(t,1,114) + buf_set_byte(t,2,97) + buf_set_byte(t,3,110) + buf_set_byte(t,4,115) + buf_set_byte(t,5,112) + buf_set_byte(t,6,111) + buf_set_byte(t,7,114) + buf_set_byte(t,8,116)) & 0 in
    let q0 = sb_comma(b, p7, n7) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 9) in
    let q3 = sbuf_byte(b, sbuf_byte(b, sbuf_byte(b, q2, 34), 58), 34) in
    let q4 = sbuf_jcstr(b, q3, rd_i64(pf, 136)) in
    sbuf_byte(b, q4, 34) in
  let n8 = n7 + (rd_i64(pf, 136) != 0 ? 1 : 0) in
  // host
  let p9 = rd_i64(pf, 144) == 0 ? p8 :
    let _k = (buf_set_byte(t,0,104) + buf_set_byte(t,1,111) + buf_set_byte(t,2,115) + buf_set_byte(t,3,116)) & 0 in
    let q0 = sb_comma(b, p8, n8) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 4) in
    let q3 = sbuf_byte(b, sbuf_byte(b, sbuf_byte(b, q2, 34), 58), 34) in
    let q4 = sbuf_jcstr(b, q3, rd_i64(pf, 144)) in
    sbuf_byte(b, q4, 34) in
  let n9 = n8 + (rd_i64(pf, 144) != 0 ? 1 : 0) in
  // port
  let p10 = rd_i64(pf, 80) == 0 ? p9 :
    let _k = (buf_set_byte(t,0,112) + buf_set_byte(t,1,111) + buf_set_byte(t,2,114) + buf_set_byte(t,3,116)) & 0 in
    let q0 = sb_comma(b, p9, n9) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 4) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sbuf_u64(b, q3, rd_i64(pf, 88), t + 128) in
  let n10 = n9 + (rd_i64(pf, 80) != 0 ? 1 : 0) in
  // backlog
  let p11 = rd_i64(pf, 96) == 0 ? p10 :
    let _k = (buf_set_byte(t,0,98) + buf_set_byte(t,1,97) + buf_set_byte(t,2,99) + buf_set_byte(t,3,107) + buf_set_byte(t,4,108) + buf_set_byte(t,5,111) + buf_set_byte(t,6,103)) & 0 in
    let q0 = sb_comma(b, p10, n10) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 7) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sbuf_u64(b, q3, rd_i64(pf, 104), t + 128) in
  let n11 = n10 + (rd_i64(pf, 96) != 0 ? 1 : 0) in
  // keepAlive
  let p12 = rd_i64(pf, 64) == 0 ? p11 :
    let _k = (buf_set_byte(t,0,107) + buf_set_byte(t,1,101) + buf_set_byte(t,2,101) + buf_set_byte(t,3,112) + buf_set_byte(t,4,65) + buf_set_byte(t,5,108) + buf_set_byte(t,6,105) + buf_set_byte(t,7,118) + buf_set_byte(t,8,101)) & 0 in
    let q0 = sb_comma(b, p11, n11) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 9) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sb_bool(b, q3, 1) in
  let n12 = n11 + (rd_i64(pf, 64) != 0 ? 1 : 0) in
  // reusePort
  let p13 = rd_i64(pf, 72) == 0 ? p12 :
    let _k = (buf_set_byte(t,0,114) + buf_set_byte(t,1,101) + buf_set_byte(t,2,117) + buf_set_byte(t,3,115) + buf_set_byte(t,4,101) + buf_set_byte(t,5,80) + buf_set_byte(t,6,111) + buf_set_byte(t,7,114) + buf_set_byte(t,8,116)) & 0 in
    let q0 = sb_comma(b, p12, n12) in
    let q1 = sbuf_byte(b, q0, 34) in
    let q2 = sbuf_raw(b, q1, t + (_k & 0), 9) in
    let q3 = sbuf_byte(b, sbuf_byte(b, q2, 34), 58) in
    sb_bool(b, q3, 1) in
  sbuf_byte(b, p13, 125);

effect(mmap)
fn emit_pos_step(pos:int, i:int, b:int, pf:int) -> int =
  let p0 = sb_comma(b, pos, i) in
  let p1 = sbuf_byte(b, p0, 34) in
  let p2 = sbuf_jcstr(b, p1, rd_i64(pf, 168 + i * 8)) in
  sbuf_byte(b, p2, 34);

effect(mmap)
fn emit_pos_into(m:int, b:int, pos0:int) -> int =
  let pf = o_pf(m) in
  let n = rd_i64(pf, 160) in
  let p0 = sbuf_byte(b, pos0, 91) in
  let p1 = iterate(emit_pos_step, n, p0, b, pf) in
  sbuf_byte(b, p1, 93);

// ---- check-dist-out ----
effect(mmap)
fn is_blank_step(blk:int, i:int, p:int) -> int =
  blk != 1 ? blk :
  let c = buf_byte(p, i) in
  c == 0 ? 2 :
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

effect(mmap)
fn is_blank(p:int) -> int =
  iterate(is_blank_step, 512, 1, p) == 2 ? 1 : 0;

effect(mmap)
fn has_esc_nul_step(found:int, i:int, p:int) -> int =
  found != 0 ? found :
  let c = buf_byte(p, i) in
  c == 0 ? 2 :
  (c == 92 && buf_byte(p, i + 1) == 48) ? 1 : 0;

effect(mmap)
fn has_esc_nul(p:int) -> int =
  iterate(has_esc_nul_step, 512, 0, p) == 1 ? 1 : 0;

effect(mmap)
fn is_forb_dir(p:int) -> int =
  // /, /etc, /usr, /bin, /sbin, /lib, /lib64, /proc, /sys, /dev, /boot, /var, /root
  let n = cstr_len(p) in
  n == 0 ? 0 :
  let c0 = buf_byte(p, 0) in
  c0 != 47 ? 0 :
  n == 1 ? 1 :
  let c1 = buf_byte(p, 1) in
  let c2 = buf_byte(p, 2) in
  let c3 = buf_byte(p, 3) in
  let c4 = buf_byte(p, 4) in
  (n == 4 && c1 == 101 && c2 == 116 && c3 == 99) ? 1 : // /etc
  (n == 4 && c1 == 117 && c2 == 115 && c3 == 114) ? 1 : // /usr
  (n == 4 && c1 == 98  && c2 == 105 && c3 == 110) ? 1 : // /bin
  (n == 4 && c1 == 108 && c2 == 105 && c3 == 98)  ? 1 : // /lib
  (n == 4 && c1 == 115 && c2 == 121 && c3 == 115) ? 1 : // /sys
  (n == 4 && c1 == 100 && c2 == 101 && c3 == 118) ? 1 : // /dev
  (n == 4 && c1 == 118 && c2 == 97  && c3 == 114) ? 1 : // /var
  (n == 5 && c1 == 115 && c2 == 98  && c3 == 105 && c4 == 110) ? 1 : // /sbin
  (n == 5 && c1 == 112 && c2 == 114 && c3 == 111 && c4 == 99)  ? 1 : // /proc
  (n == 5 && c1 == 98  && c2 == 111 && c3 == 111 && c4 == 116) ? 1 : // /boot
  (n == 5 && c1 == 114 && c2 == 111 && c3 == 111 && c4 == 116) ? 1 : 0; // /root

effect(mmap)
fn strip_trailing_slash_step(n:int, _i:int, p:int) -> int =
  n <= 1 ? n : (buf_byte(p, n - 1) == 47 ? n - 1 : n);

effect(mmap)
fn path_norm_copy(dst:int, src:int) -> int =
  let n = cstr_len(src) in
  let _c = mem_copy(dst, src, n) in
  let n2 = iterate(strip_trailing_slash_step, 16, n, dst) in
  let _z = buf_set_byte(dst, n2, 0) in
  n2 + ((_c + _z) & 0);

effect(mmap, write)
fn do_check_dist_out(m:int, out_raw:int, src_raw:int) -> int =
  let b = o_out(m) in
  let pa = o_pa(m) in
  let pb = o_pb(m) in
  let _na = path_norm_copy(pa, out_raw) in
  let _nb = path_norm_copy(pb, src_raw) in
  let code =
    is_blank(out_raw) == 1 ? 1 :
    has_esc_nul(out_raw) == 1 ? 2 :
    buf_byte(pa, 0) != 47 ? 0 :
    (cstr_len(pa) == 1) ? 3 :
    is_forb_dir(pa) == 1 ? 4 :
    (cstr_prefix(pa, pb) == 1 &&
     (buf_byte(pa, cstr_len(pb)) == 0 || buf_byte(pa, cstr_len(pb)) == 47)) ? 5 :
    0 in
  let ok = code == 0 ? 1 : 0 in
  let p0 = ok == 1 ? lit_ok_true_pre(b) : lit_ok_false_pre(b) in
  let p1 = p0 + lit_reason_pre(b + p0) in
  let p2 = p1 + (
    code == 0 ? lit_rsn_safe(b + p1) :
    code == 1 ? lit_rsn_blank(b + p1) :
    code == 2 ? lit_rsn_nul(b + p1) :
    code == 3 ? lit_rsn_root(b + p1) :
    code == 4 ? lit_rsn_forb(b + p1) :
    lit_rsn_inside(b + p1)) in
  let p3 = p2 + lit_err_suf(b + p2) in
  let _w = write_all(1, b, p3 + ((_na + _nb) & 0)) in
  (ok == 1 ? 0 : 1) + (_w & 0);

// ---- extract-pkg ----
effect(mmap)
fn find_slash_step(pos:int, i:int, s:int, n:int) -> int =
  pos >= 0 ? pos : (i >= n ? -1 : (buf_byte(s, i) == 47 ? i : -1));

effect(mmap)
fn is_node_prefix(s:int, n:int) -> int =
  n >= 5 && buf_byte(s, 0) == 110 && buf_byte(s, 1) == 111 &&
  buf_byte(s, 2) == 100 && buf_byte(s, 3) == 101 && buf_byte(s, 4) == 58 ? 1 : 0;

effect(mmap)
fn is_file_prefix(s:int, n:int) -> int =
  n >= 5 && buf_byte(s, 0) == 102 && buf_byte(s, 1) == 105 &&
  buf_byte(s, 2) == 108 && buf_byte(s, 3) == 101 && buf_byte(s, 4) == 58 ? 1 : 0;

effect(mmap)
fn is_data_prefix(s:int, n:int) -> int =
  n >= 5 && buf_byte(s, 0) == 100 && buf_byte(s, 1) == 97 &&
  buf_byte(s, 2) == 116 && buf_byte(s, 3) == 97 && buf_byte(s, 4) == 58 ? 1 : 0;

effect(mmap)
fn extract_pkg_into(s:int, n:int, out:int) -> int =
  n <= 0 ? 0 :
  let c0 = buf_byte(s, 0) in
  (c0 == 46 || c0 == 47) ? 0 :
  (is_node_prefix(s, n) == 1 || is_file_prefix(s, n) == 1 || is_data_prefix(s, n) == 1) ? 0 :
  c0 == 64 ? // @scope/pkg[/sub]
    (let s1 = iterate(find_slash_step, n, -1, s, n) in
     s1 <= 1 ? 0 :
     let s2 = iterate(find_slash_step, n - s1 - 1, -1, s + s1 + 1, n - s1 - 1) in
     let plen = s2 < 0 ? n : (s1 + 1 + s2) in
     let _c = mem_copy(out, s, plen) in
     let _z = buf_set_byte(out, plen, 0) in
     plen + ((_c + _z) & 0)) :
  (let s1 = iterate(find_slash_step, n, -1, s, n) in
   let plen = s1 < 0 ? n : s1 in
   let _c = mem_copy(out, s, plen) in
   let _z = buf_set_byte(out, plen, 0) in
   plen + ((_c + _z) & 0));

effect(mmap, write)
fn do_extract_pkg(m:int, spec:int) -> int =
  let b = o_out(m) in
  let pbuf = o_pa(m) in
  let plen = extract_pkg_into(spec, cstr_len(spec), pbuf) in
  plen == 0 ?
    (let _w = write_all(1, b, lit_pkg_null(b)) in _w & 0) :
    (let p0 = lit_pkg_pre(b) in
     let p1 = sbuf_jstr(b, p0, pbuf, plen) in
     let p2 = p1 + lit_err_suf(b + p1) in
     let _w = write_all(1, b, p2) in _w & 0);

// ---- file read helper (O_NOFOLLOW=0400000=131072, regular file fstat) ----
effect(mmap, openat, read, close, fstat)
fn read_file_nofollow(m:int, path:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? -1 :
  let st = o_stat(m) in
  let frc = sys_fstat(fd, st) in
  frc < 0 ? (let _c = sys_close(fd) in -1 + (_c & 0)) :
  let mode = rd_u32_le(st, 24) & 61440 in
  mode != 32768 ? (let _c = sys_close(fd) in -1 + (_c & 0)) :
  let sz = rd_u64_le(st, 48) in
  sz >= fbuf_cap() ? (let _c = sys_close(fd) in -1 + (_c & 0)) :
  let fb = o_fbuf(m) in
  let got = sz == 0 ? 0 : sys_read(fd, fb, sz) in
  let _c = sys_close(fd) in
  got < 0 ? -1 + (_c & 0) :
  let _z = buf_set_byte(fb, got, 0) in
  got + ((_c + _z) & 0);

// ---- scan buffer for external imports (static / dynamic / require) ----
effect(mmap)
fn match_bytes_step(ok:int, i:int, buf:int, off:int, pat:int) -> int =
  ok == 0 ? 0 : (buf_byte(buf, off + i) == buf_byte(pat, i) ? 1 : 0);

effect(mmap)
fn match_bytes(buf:int, off:int, pat:int, plen:int) -> int =
  iterate(match_bytes_step, plen, 1, buf, off, pat);

effect(mmap)
fn skip_ws_step(pos:int, _i:int, buf:int, n:int) -> int =
  pos >= n ? pos :
  let c = buf_byte(buf, pos) in
  (c == 32 || c == 9 || c == 10 || c == 13) ? pos + 1 : pos;

effect(mmap)
fn find_quote_end_step(end:int, i:int, buf:int, n:int, q:int) -> int =
  end >= 0 ? end : (i >= n ? -1 : (buf_byte(buf, i) == q ? i : -1));

effect(mmap)
fn scan_ext_step(st:int, i:int, buf:int, n:int, tmp:int) -> int =
  // st packs: static_cnt | (dyn_cnt << 16) | (req_cnt << 32)
  // Check "from " (102,114,111,109)
  let c0 = buf_byte(buf, i) in
  (c0 == 102 && i + 6 < n &&
   buf_byte(buf, i + 1) == 114 && buf_byte(buf, i + 2) == 111 && buf_byte(buf, i + 3) == 109) ?
    (let p = iterate(skip_ws_step, 16, i + 4, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0 ? st + 1 : st) : st) :
  // Check "import(" (105,109,112,111,114,116,40)
  (c0 == 105 && i + 9 < n &&
   buf_byte(buf, i + 1) == 109 && buf_byte(buf, i + 2) == 112 &&
   buf_byte(buf, i + 3) == 111 && buf_byte(buf, i + 4) == 114 &&
   buf_byte(buf, i + 5) == 116 && buf_byte(buf, i + 6) == 40) ?
    (let p = iterate(skip_ws_step, 16, i + 7, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0 ? st + 65536 : st) : st) :
  // Check "require(" (114,101,113,117,105,114,101,40)
  (c0 == 114 && i + 10 < n &&
   buf_byte(buf, i + 1) == 101 && buf_byte(buf, i + 2) == 113 &&
   buf_byte(buf, i + 3) == 117 && buf_byte(buf, i + 4) == 105 &&
   buf_byte(buf, i + 5) == 114 && buf_byte(buf, i + 6) == 101 &&
   buf_byte(buf, i + 7) == 40) ?
    (let p = iterate(skip_ws_step, 16, i + 8, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0 ? st + 4294967296 : st) : st) :
  st;

effect(mmap)
fn scan_buf_counts(buf:int, n:int, tmp:int) -> int =
  iterate(scan_ext_step, n, 0, buf, n, tmp);

effect(mmap, openat, read, write, close, fstat)
fn do_audit_file(m:int, path:int) -> int =
  let got = read_file_nofollow(m, path) in
  got < 0 ? emit_err_lit(m, lit_err_audit_open(o_out(m))) :
  let counts = scan_buf_counts(o_fbuf(m), got, o_pa(m)) in
  let st_c = counts & 65535 in
  let dy_c = (counts >> 16) & 65535 in
  let rq_c = (counts >> 32) & 65535 in
  let zd = st_c == 0 ? 1 : 0 in
  let szd = (st_c == 0 && dy_c == 0 && rq_c == 0) ? 1 : 0 in
  let b = o_out(m) in
  let p0 = lit_af_pre(b) in
  let p1 = sb_bool(b, p0, zd) in
  let p2 = p1 + lit_af_szd(b + p1) in
  let p3 = sb_bool(b, p2, szd) in
  let p4 = p3 + lit_af_st(b + p3) in
  let p5 = sbuf_u64(b, p4, st_c, o_tmp(m)) in
  let p6 = p5 + lit_af_dy(b + p5) in
  let p7 = sbuf_u64(b, p6, dy_c, o_tmp(m)) in
  let p8 = p7 + lit_af_rq(b + p7) in
  let p9 = sbuf_u64(b, p8, rq_c, o_tmp(m)) in
  let p10 = sbuf_byte(b, sbuf_byte(b, p9, 125), 10) in
  let _w = write_all(1, b, p10) in
  _w & 0;

// ---- elf-audit ----
effect(mmap)
fn elf_dyn_step(cnt:int, i:int, fb:int, d_off:int) -> int =
  let tag = rd_u64_le(fb, d_off + i * 16) in
  tag == 1 ? cnt + 1 : cnt;

effect(mmap)
fn elf_phdr_step(st:int, i:int, fb:int, phoff:int, phentsz:int, got:int) -> int =
  let off = phoff + i * phentsz in
  off + 56 > got ? st :
  let pt = rd_u32_le(fb, off) in
  // PT_INTERP=3 (bit0), PT_DYNAMIC=2 (bit1)
  pt == 3 ? (st | 1) :
  pt == 2 ? (
    let d_off = rd_u64_le(fb, off + 8) in
    let d_sz = rd_u64_le(fb, off + 32) in
    let nent = (d_off + d_sz <= got) ? (d_sz / 16) : 0 in
    let ncnt = iterate(elf_dyn_step, nent, 0, fb, d_off) in
    (st | 2 | (ncnt << 8))
  ) : st;

effect(mmap, openat, read, write, close, fstat)
fn do_elf_audit(m:int, path:int) -> int =
  let got = read_file_nofollow(m, path) in
  got < 64 ? emit_err_lit(m, lit_err_elf_open(o_out(m))) :
  let fb = o_fbuf(m) in
  (buf_byte(fb, 0) != 127 || buf_byte(fb, 1) != 69 || buf_byte(fb, 2) != 76 || buf_byte(fb, 3) != 70) ?
    emit_err_lit(m, lit_err_elf_open(o_out(m))) :
  let ei_class = buf_byte(fb, 4) in
  let e_mach = rd_u16_le(fb, 18) in
  let phoff = rd_u64_le(fb, 32) in
  let phentsz = rd_u16_le(fb, 54) in
  let phnum = rd_u16_le(fb, 56) in
  let pst = (ei_class == 2 && phentsz >= 56 && phnum > 0 && phnum <= 64) ?
    iterate(elf_phdr_step, phnum, 0, fb, phoff, phentsz, got) : 0 in
  let has_interp = pst & 1 in
  let has_dyn = (pst >> 1) & 1 in
  let needed = (pst >> 8) & 65535 in
  let zdep = (ei_class == 2 && e_mach == 62 && has_interp == 0 && has_dyn == 0 && needed == 0) ? 1 : 0 in
  let c = o_s256(m) in
  let _si = s256_init(c) in
  let _su = s256_update(c, fb, got) in
  let _sf = s256_final_hex(c) in
  let b = o_out(m) in
  let p0 = lit_elf_ok_pre(b) in
  let p1 = sb_bool(b, p0, zdep) in
  let p2 = p1 + lit_elf_cls(b + p1) in
  let p3 = sbuf_u64(b, p2, got, o_tmp(m)) in
  let p4 = p3 + lit_elf_sha(b + p3) in
  let p5 = sbuf_raw(b, p4, c + 240, 64) in
  let p6 = p5 + lit_elf_hi(b + p5) in
  let p7 = sb_bool(b, p6, has_interp) in
  let p8 = p7 + lit_elf_hd(b + p7) in
  let p9 = sb_bool(b, p8, has_dyn) in
  let p10 = p9 + lit_elf_nc(b + p9) in
  let p11 = sbuf_u64(b, p10, needed, o_tmp(m)) in
  let p12 = sbuf_byte(b, sbuf_byte(b, p11, 125), 10) in
  let _w = write_all(1, b, p12 + ((_si + _su + _sf) & 0)) in
  0 + (_w & 0);

// ---- dispatch ----
effect(mmap, write)
fn do_dispatch(m:int, argc:int) -> int =
  argc < 3 ? do_usage(m) :
  let cmd = cli_argv_ptr(2) in
  let t = o_tmp(m) in
  let b = o_out(m) in
  (cstr_eq(cmd, t + (lit_cmd_help(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_hhelp(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_h(t) & 0)) == 1) ? do_usage(m) :
  cstr_eq(cmd, t + (lit_cmd_mcp(t) & 0)) == 1 ?
    (let _w = write_all(1, b, lit_mcp_running(b)) in _w & 0) :
  let pf_rc = parse_flags(m, argc, 3) in
  pf_rc < 0 ? emit_err_lit(m, pf_rc == -2 ? lit_err_flag_int(b) : pf_rc == -3 ? lit_err_flag_unknown(b) : lit_err_flag_missing(b)) :
  let pf = o_pf(m) in
  let npos = rd_i64(pf, 160) in
  cstr_eq(cmd, t + (lit_cmd_dep_audit(t) & 0)) == 1 ?
    (let tgt = npos > 0 ? rd_i64(pf, 168) : (t + 512 + (lit_dep_src(t + 512) & 0)) in
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_target_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, tgt) in
     let p6 = p5 + lit_err_suf(b + p5) in
     let _w = write_all(1, b, p6) in _w & 0) :
  cstr_eq(cmd, t + (lit_cmd_elf_audit(t) & 0)) == 1 ?
    (npos < 1 ? emit_err_lit(m, lit_err_elf_args(b)) :
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_target_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, rd_i64(pf, 168)) in
     let p6 = p5 + lit_err_suf(b + p5) in
     let _w = write_all(1, b, p6) in _w & 0) :
  cstr_eq(cmd, t + (lit_cmd_pack_zero_dist(t) & 0)) == 1 ?
    (npos < 1 ? emit_err_lit(m, lit_err_pack_args(b)) :
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_outdir_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, rd_i64(pf, 168)) in
     let p6 = p5 + lit_err_suf(b + p5) in
     let _w = write_all(1, b, p6) in _w & 0) :
  (cstr_eq(cmd, t + (lit_cmd_compile_elf(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_compile_http_elf(t) & 0)) == 1) ?
    (npos < 2 ? emit_err_lit(m, cstr_eq(cmd, t + (lit_cmd_compile_http_elf(t) & 0)) == 1 ? lit_err_compile_http_args(b) : lit_err_compile_elf_args(b)) :
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_file_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, rd_i64(pf, 168)) in
     let p6 = sbuf_byte(b, sbuf_byte(b, p5, 34), 44) in
     let p7 = p6 + lit_entry_pre(b + p6) in
     let p8 = sbuf_jcstr(b, p7, rd_i64(pf, 176)) in
     let p9 = sbuf_byte(b, sbuf_byte(b, p8, 34), 44) in
     let p10 = p9 + lit_flags_pre(b + p9) - 1 in
     let p11 = emit_flags_into(m, b, p10) in
     let p12 = sbuf_byte(b, sbuf_byte(b, p11, 125), 10) in
     let _w = write_all(1, b, p12) in _w & 0) :
  cstr_eq(cmd, t + (lit_cmd_audit(t) & 0)) == 1 ?
    (let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_targets_pre(b + p3) - 1 in
     let p5 = emit_pos_into(m, b, p4) in
     let p6 = sbuf_byte(b, p5, 44) in
     let p7 = p6 + lit_flags_pre(b + p6) - 1 in
     let p8 = emit_flags_into(m, b, p7) in
     let p9 = sbuf_byte(b, sbuf_byte(b, p8, 125), 10) in
     let _w = write_all(1, b, p9) in _w & 0) :
  (cstr_eq(cmd, t + (lit_cmd_outline(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_slice(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_diagnose(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_repair(t) & 0)) == 1) ?
    (npos < 1 ? emit_err_lit(m, lit_err_cmd_file(b)) :
     (cstr_eq(cmd, t + (lit_cmd_slice(t) & 0)) == 1 && npos < 2) ? emit_err_lit(m, lit_err_slice_args(b)) :
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_file_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, rd_i64(pf, 168)) in
     let p6 = sbuf_byte(b, sbuf_byte(b, p5, 34), 44) in
     let p7 = p6 + lit_flags_pre(b + p6) - 1 in
     let p8 = emit_flags_into(m, b, p7) in
     let p9 = sbuf_byte(b, sbuf_byte(b, p8, 125), 10) in
     let _w = write_all(1, b, p9) in _w & 0) :
  (let p0 = lit_err_usage_pre(b) in
   let p1 = p0 + lit_err_unknown_cmd(b + p0) in
   let p2 = sbuf_jcstr(b, p1, cmd) in
   let p3 = p2 + lit_err_suf(b + p2) in
   let _w = write_all(2, b, p3) in 1 + (_w & 0));

// ---- resolve repo root from /proc/self/exe ----
effect(mmap, read)
fn find_last_slash_step(last:int, i:int, buf:int, n:int) -> int =
  i >= n ? last : (buf_byte(buf, i) == 47 ? i : last);

effect(mmap, read)
fn strip_n_dirs(buf:int, n:int) -> int =
  iterate(find_last_slash_step, n, -1, buf, n);

effect(mmap, read)
fn resolve_repo_root(m:int, out:int) -> int =
  let exe = o_pa(m) in
  let p = o_tmp(m) + 512 in
  let _pl = lit_proc_self_exe(p) in
  let r = sys_readlinkat(-100, p + (_pl & 0), exe, 511) in
  r <= 0 ? 0 :
  let _z0 = buf_set_byte(exe, r, 0) in
  // <repo>/selfhost-pure-gs/src-clusters/native-zero-cli/gs_native_zero_cli.elf -> strip 4 dirs
  let l1 = strip_n_dirs(exe, r + (_z0 & 0)) in
  let l2 = l1 > 0 ? strip_n_dirs(exe, l1) : -1 in
  let l3 = l2 > 0 ? strip_n_dirs(exe, l2) : -1 in
  let l4 = l3 > 0 ? strip_n_dirs(exe, l3) : -1 in
  l4 <= 0 ? 0 :
  let _c = mem_copy(out, exe, l4) in
  let _z = buf_set_byte(out, l4, 0) in
  l4 + ((_c + _z) & 0);

// ---- node bridge via fork + execve + wait4 ----
effect(mmap)
fn bridge_argv_step(acc:int, i:int, av:int, argc:int, base:int) -> int =
  let idx = 2 + i in
  idx >= argc ? acc :
  let _w = wr_i64(av, (base + i) * 8, cli_argv_ptr(idx)) in
  acc + (_w & 0);

effect(mmap, read, write, fork, execve, wait4, exit_group)
fn do_node_bridge(m:int, argc:int, mode_ptr:int) -> int =
  let repo = o_pb(m) in
  let rlen = resolve_repo_root(m, repo) in
  rlen <= 0 ? emit_err_lit(m, lit_err_repo_root(o_out(m))) :
  let _sl = lit_slash_src(repo + rlen) in
  let ns = o_nstr(m) in
  let nbin = ns in
  let _b0 = lit_node_bin(nbin) in
  let nf1 = ns + 64 in
  let _b1 = lit_node_flag1(nf1) in
  let nf2 = ns + 128 in
  let _b2 = lit_node_flag2(nf2) in
  let js = o_js(m) in
  let _js = lit_cli_js(js) in
  let av = o_nargv(m) in
  let _a0 = wr_i64(av, 0, nbin) in
  let _a1 = wr_i64(av, 8, nf1) in
  let _a2 = wr_i64(av, 16, nf2) in
  let _a3 = wr_i64(av, 24, js) in
  let _a4 = wr_i64(av, 32, repo) in
  let _a5 = wr_i64(av, 40, mode_ptr) in
  let rest = argc > 2 ? (argc - 2) : 0 in
  let cap_rest = rest > 80 ? 80 : rest in
  let _ar = iterate(bridge_argv_step, cap_rest, 0, av, argc, 6) in
  let _az = wr_i64(av, (6 + cap_rest) * 8, 0) in
  let dep = (_sl + _b0 + _b1 + _b2 + _js + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _ar + _az) & 0 in
  let pid = sys_fork() + dep in
  pid < 0 ? emit_err_lit(m, lit_err_fork(o_out(m))) :
  pid == 0 ?
    (let _ex = sys_execve(nbin, av, cli_envp()) in
     let _em = emit_err_lit(m, lit_err_execve(o_out(m))) in
     sys_exit(127 + ((_ex + _em) & 0))) :
  (let wst = o_wst(m) in
   let wr = sys_wait4(pid, wst, 0, 0) in
   wr < 0 ? 1 :
   let st = rd_u32_le(wst, 0) in
   (st & 127) == 0 ? ((st >> 8) & 255) : 1);

// ---- selftest ----
effect(mmap, write)
fn do_selftest(m:int) -> int =
  let b = o_out(m) in
  let _w = write_all(1, b, lit_selftest_ok(b)) in
  0 + (_w & 0);

// ---- dep-audit (recursive getdents64 walk of .mjs files) ----
effect(mmap)
fn lit_da_hdr(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58) + buf_set_byte(b, 10, 34) + buf_set_byte(b, 11, 103)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 99) + buf_set_byte(b, 15, 111)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 100) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 47) + buf_set_byte(b, 19, 122)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 111) + buf_set_byte(b, 23, 45)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 100) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 112) + buf_set_byte(b, 27, 45)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 97) + buf_set_byte(b, 29, 117) + buf_set_byte(b, 30, 100) + buf_set_byte(b, 31, 105)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 116) + buf_set_byte(b, 33, 45) + buf_set_byte(b, 34, 118) + buf_set_byte(b, 35, 49)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 34) + buf_set_byte(b, 37, 44) + buf_set_byte(b, 38, 34) + buf_set_byte(b, 39, 116)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 111) + buf_set_byte(b, 41, 116) + buf_set_byte(b, 42, 97) + buf_set_byte(b, 43, 108)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 77) + buf_set_byte(b, 45, 106) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 70)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 105) + buf_set_byte(b, 49, 108) + buf_set_byte(b, 50, 101) + buf_set_byte(b, 51, 115)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 34) + buf_set_byte(b, 53, 58)) & 0 in
  54 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

effect(mmap)
fn lit_da_zd(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 122) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 68) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 70) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 34) + buf_set_byte(b, 15, 58)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_da_ed(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 120)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 68) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 112) + buf_set_byte(b, 13, 70) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_da_zdp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 122) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 68) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 80) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_da_szd(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 90) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 68) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 112) + buf_set_byte(b, 15, 70)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 108) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 115)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 34) + buf_set_byte(b, 21, 58)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_da_szdp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 90) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 68) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 112) + buf_set_byte(b, 15, 80)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 99) + buf_set_byte(b, 17, 116) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_da_ebp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 120)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 66) + buf_set_byte(b, 11, 121)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 80) + buf_set_byte(b, 13, 97) + buf_set_byte(b, 14, 99) + buf_set_byte(b, 15, 107)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 97) + buf_set_byte(b, 17, 103) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 34)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 58)) & 0 in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_da_dbp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 110) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 99) + buf_set_byte(b, 9, 66) + buf_set_byte(b, 10, 121) + buf_set_byte(b, 11, 80)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 97) + buf_set_byte(b, 13, 99) + buf_set_byte(b, 14, 107) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 103) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_da_rbp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 113) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 66) + buf_set_byte(b, 10, 121) + buf_set_byte(b, 11, 80)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 97) + buf_set_byte(b, 13, 99) + buf_set_byte(b, 14, 107) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 103) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_da_ef(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 120)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 70) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 108) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 115) + buf_set_byte(b, 15, 34)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 58)) & 0 in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_da_def(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 110) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 99) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 120) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 110) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 70) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 108)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 115) + buf_set_byte(b, 22, 34) + buf_set_byte(b, 23, 58)) & 0 in
  24 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_da_ref(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 113) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 120) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 110) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 70) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 108)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 115) + buf_set_byte(b, 22, 34) + buf_set_byte(b, 23, 58)) & 0 in
  24 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_da_file_k(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 34) + buf_set_byte(b, 7, 58)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_da_pkgs_k(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 44) + buf_set_byte(b, 2, 34) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 107) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 103) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 58) + buf_set_byte(b, 13, 91)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_da_err_inv(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 105) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 118) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 100) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 114)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_da_err_open(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 110)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 97) + buf_set_byte(b, 15, 105)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 100) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 95) + buf_set_byte(b, 23, 115)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 121) + buf_set_byte(b, 25, 109) + buf_set_byte(b, 26, 108) + buf_set_byte(b, 27, 105)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 110) + buf_set_byte(b, 29, 107)) & 0 in
  30 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn da_out(m:int) -> int = m + 4456448;
effect(mmap)
fn da_hdr(m:int) -> int = m + 4718592;
effect(mmap)
fn da_dirs(m:int) -> int = m + 4722688;
effect(mmap)
fn da_files(m:int) -> int = m + 4755456;
effect(mmap)
fn da_hst(m:int) -> int = m + 4886528;
effect(mmap)
fn da_hdy(m:int) -> int = m + 4902912;
effect(mmap)
fn da_hrq(m:int) -> int = m + 4919296;
effect(mmap)
fn da_est(m:int) -> int = m + 4935680;
effect(mmap)
fn da_edy(m:int) -> int = m + 5459968;
effect(mmap)
fn da_erq(m:int) -> int = m + 5984256;
effect(mmap)
fn da_pst(m:int) -> int = m + 6508544;
effect(mmap)
fn da_pdy(m:int) -> int = m + 6512640;
effect(mmap)
fn da_prq(m:int) -> int = m + 6516736;
effect(mmap)
fn da_dent(m:int) -> int = m + 6520832;

effect(mmap)
fn is_mjs_name(p:int, n:int) -> int =
  n >= 4 && buf_byte(p, n - 4) == 46 && buf_byte(p, n - 3) == 109 &&
  buf_byte(p, n - 2) == 106 && buf_byte(p, n - 1) == 115 ? 1 : 0;

effect(mmap)
fn cstr_cmp_step(res:int, i:int, a:int, b:int) -> int =
  res != 0 ? res :
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca < cb ? -1 : ca > cb ? 1 : ca == 0 ? 0 : 0;

effect(mmap)
fn cstr_cmp(a:int, b:int) -> int =
  iterate(cstr_cmp_step, 512, 0, a, b);

effect(mmap)
fn cstr_copy_to(dst:int, src:int, maxn:int) -> int =
  let n = cstr_len(src) in
  let k = n < maxn ? n : maxn - 1 in
  let _c = mem_copy(dst, src, k) in
  let _z = buf_set_byte(dst, k, 0) in
  k + ((_c + _z) & 0);

effect(mmap)
fn da_join_path(dst:int, dir_p:int, name_p:int) -> int =
  let dl = cstr_len(dir_p) in
  let nl = cstr_len(name_p) in
  let need_sl = (dl > 0 && buf_byte(dir_p, dl - 1) == 47) ? 0 : 1 in
  (dl + need_sl + nl >= 510) ? -1 :
  let _c1 = mem_copy(dst, dir_p, dl) in
  let p1 = need_sl == 1 ? sbuf_byte(dst, dl, 47) : dl in
  let _c2 = mem_copy(dst + p1, name_p, nl) in
  let _z = buf_set_byte(dst, p1 + nl, 0) in
  p1 + nl + ((_c1 + _c2 + _z) & 0);

effect(mmap)
fn da_pset_has_step(found:int, i:int, base:int, pkg:int) -> int =
  found == 1 ? 1 : (cstr_eq(base + i * 64, pkg) == 1 ? 1 : 0);

effect(mmap)
fn da_pset_add(m:int, base:int, cnt_off:int, pkg:int) -> int =
  let h = da_hdr(m) in
  let cnt = rd_i64(h, cnt_off) in
  cnt >= 24 ? 0 :
  let has = cnt > 0 ? iterate(da_pset_has_step, cnt, 0, base, pkg) : 0 in
  has == 1 ? 0 :
  let _c = cstr_copy_to(base + cnt * 64, pkg, 64) in
  let _w = wr_i64(h, cnt_off, cnt + 1) in
  1 + ((_c + _w) & 0);

effect(mmap)
fn da_hist_find_step(idx:int, i:int, base:int, pkg:int) -> int =
  idx >= 0 ? idx : (cstr_eq(base + i * 128, pkg) == 1 ? i : -1);

effect(mmap)
fn da_hist_inc(m:int, base:int, cnt_off:int, pkg:int) -> int =
  let h = da_hdr(m) in
  let cnt = rd_i64(h, cnt_off) in
  let idx = cnt > 0 ? iterate(da_hist_find_step, cnt, -1, base, pkg) : -1 in
  idx >= 0 ?
    (let cur = rd_i64(base + idx * 128, 120) in
     wr_i64(base + idx * 128, 120, cur + 1) & 0) :
  cnt >= 128 ? 0 :
    (let _c = cstr_copy_to(base + cnt * 128, pkg, 120) in
     let _w1 = wr_i64(base + cnt * 128, 120, 1) in
     let _w2 = wr_i64(h, cnt_off, cnt + 1) in
     (_c + _w1 + _w2) & 0);

effect(mmap)
fn da_ext_add(m:int, base:int, cnt_off:int, rel:int, pbase:int, n_pkg:int) -> int =
  let h = da_hdr(m) in
  let idx = rd_i64(h, cnt_off) in
  idx >= 256 ? 0 :
  let rec = base + idx * 2048 in
  let _c = cstr_copy_to(rec, rel, 256) in
  let _w = wr_i64(rec, 256, n_pkg) in
  let _cp = mem_copy(rec + 264, pbase, n_pkg * 64) in
  let _w2 = wr_i64(h, cnt_off, idx + 1) in
  (_c + _w + _cp + _w2) & 0;

effect(mmap)
fn da_scan_step(acc:int, i:int, m:int, buf:int, n:int) -> int =
  let c0 = buf_byte(buf, i) in
  let tmp = o_pa(m) in
  (c0 == 102 && i + 6 < n &&
   buf_byte(buf, i + 1) == 114 && buf_byte(buf, i + 2) == 111 && buf_byte(buf, i + 3) == 109) ?
    (let p = iterate(skip_ws_step, 16, i + 4, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        (e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0) ?
          (acc + (da_pset_add(m, da_pst(m), 80, tmp) & 0)) : acc) : acc) :
  (c0 == 105 && i + 9 < n &&
   buf_byte(buf, i + 1) == 109 && buf_byte(buf, i + 2) == 112 &&
   buf_byte(buf, i + 3) == 111 && buf_byte(buf, i + 4) == 114 &&
   buf_byte(buf, i + 5) == 116 && buf_byte(buf, i + 6) == 40) ?
    (let p = iterate(skip_ws_step, 16, i + 7, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        (e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0) ?
          (acc + (da_pset_add(m, da_pdy(m), 88, tmp) & 0)) : acc) : acc) :
  (c0 == 114 && i + 10 < n &&
   buf_byte(buf, i + 1) == 101 && buf_byte(buf, i + 2) == 113 &&
   buf_byte(buf, i + 3) == 117 && buf_byte(buf, i + 4) == 105 &&
   buf_byte(buf, i + 5) == 114 && buf_byte(buf, i + 6) == 101 &&
   buf_byte(buf, i + 7) == 40) ?
    (let p = iterate(skip_ws_step, 16, i + 8, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        (e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0) ?
          (acc + (da_pset_add(m, da_prq(m), 96, tmp) & 0)) : acc) : acc) :
  acc;

effect(mmap)
fn da_dent_step(off:int, _i:int, m:int, dlen:int, dir_ptr:int) -> int =
  off >= dlen ? off :
  let dent = da_dent(m) in
  let reclen = rd_u16_le(dent, off + 16) in
  reclen <= 0 ? dlen :
  let d_type = buf_byte(dent, off + 18) in
  let name = dent + off + 19 in
  let nlen = cstr_len(name) in
  let next_off = off + reclen in
  (nlen == 0 || (nlen == 1 && buf_byte(name, 0) == 46) ||
   (nlen == 2 && buf_byte(name, 0) == 46 && buf_byte(name, 1) == 46)) ? next_off :
  let h = da_hdr(m) in
  let jp = o_pb(m) in
  let jlen = da_join_path(jp, dir_ptr, name) in
  jlen < 0 ? next_off :
  d_type == 4 ?
    (let tail = rd_i64(h, 120) in
     tail >= 64 ? next_off :
     let _c = cstr_copy_to(da_dirs(m) + tail * 512, jp, 512) in
     let _w = wr_i64(h, 120, tail + 1) in
     next_off + ((_c + _w) & 0)) :
  (d_type == 8 && is_mjs_name(name, nlen) == 1) ?
    (let nf = rd_i64(h, 0) in
     nf >= 512 ? next_off :
     let _c = cstr_copy_to(da_files(m) + nf * 256, jp, 256) in
     let _w = wr_i64(h, 0, nf + 1) in
     next_off + ((_c + _w) & 0)) :
  next_off;

effect(mmap, openat, read, close)
fn da_walk_step(acc:int, _i:int, m:int) -> int =
  let h = da_hdr(m) in
  let head = rd_i64(h, 112) in
  let tail = rd_i64(h, 120) in
  head >= tail ? acc :
  let dir_ptr = da_dirs(m) + head * 512 in
  let _wh = wr_i64(h, 112, head + 1) in
  let fd = sys_openat(-100, dir_ptr, 196608, 0) in
  fd < 0 ? (acc + (_wh & 0)) :
  let dlen = sys_getdents64(fd, da_dent(m), 65536) in
  let _cl = sys_close(fd) in
  let _dw = dlen > 0 ? iterate(da_dent_step, 1024, 0, m, dlen, dir_ptr) : 0 in
  acc + ((_wh + _cl + _dw) & 0);

effect(mmap)
fn da_hist_inc_all_step(acc:int, j:int, m:int, hbase:int, hcnt_off:int, pbase:int) -> int =
  acc + (da_hist_inc(m, hbase, hcnt_off, pbase + j * 64) & 0);

effect(mmap)
fn da_sort_files_inner(acc:int, j:int, files:int, i:int) -> int =
  let a = files + i * 256 in
  let b = files + (i + 1 + j) * 256 in
  cstr_cmp(a, b) > 0 ?
    (let tmp = files + 511 * 256 in
     let _c1 = mem_copy(tmp, a, 256) in
     let _c2 = mem_copy(a, b, 256) in
     let _c3 = mem_copy(b, tmp, 256) in
     acc + ((_c1 + _c2 + _c3) & 0)) : acc;

effect(mmap)
fn da_sort_files_outer(acc:int, i:int, files:int, n:int) -> int =
  let rem = n - 1 - i in
  rem <= 0 ? acc :
  acc + (iterate(da_sort_files_inner, rem, 0, files, i) & 0);

effect(mmap, openat, read, close, fstat)
fn da_proc_file_step(acc:int, i:int, m:int, abs_src:int) -> int =
  let h = da_hdr(m) in
  let fpath = da_files(m) + i * 256 in
  let got = read_file_nofollow(m, fpath) in
  got < 0 ? acc :
  let src_len = rd_i64(h, 104) in
  let rel = (cstr_prefix(fpath, abs_src) == 1 && buf_byte(fpath, src_len) == 47) ? (fpath + src_len + 1) : fpath in
  let _w0 = wr_i64(h, 80, 0) in
  let _w1 = wr_i64(h, 88, 0) in
  let _w2 = wr_i64(h, 96, 0) in
  let _sc = got > 0 ? iterate(da_scan_step, got, 0, m, o_fbuf(m), got) : 0 in
  let n_st = rd_i64(h, 80) in
  let n_dy = rd_i64(h, 88) in
  let n_rq = rd_i64(h, 96) in
  let _z = n_st == 0 ?
    (wr_i64(h, 8, rd_i64(h, 8) + 1) & 0) :
    ((wr_i64(h, 16, rd_i64(h, 16) + 1) +
      da_ext_add(m, da_est(m), 56, rel, da_pst(m), n_st) +
      iterate(da_hist_inc_all_step, n_st, 0, m, da_hst(m), 32, da_pst(m))) & 0) in
  let _d = n_dy > 0 ?
    ((da_ext_add(m, da_edy(m), 64, rel, da_pdy(m), n_dy) +
      iterate(da_hist_inc_all_step, n_dy, 0, m, da_hdy(m), 40, da_pdy(m))) & 0) : 0 in
  let _r = n_rq > 0 ?
    ((da_ext_add(m, da_erq(m), 72, rel, da_prq(m), n_rq) +
      iterate(da_hist_inc_all_step, n_rq, 0, m, da_hrq(m), 48, da_prq(m))) & 0) : 0 in
  let _s = (n_st == 0 && n_dy == 0 && n_rq == 0) ?
    (wr_i64(h, 24, rd_i64(h, 24) + 1) & 0) : 0 in
  acc + ((_w0 + _w1 + _w2 + _sc + _z + _d + _r + _s) & 0);

effect(mmap)
fn sb_pct1(dst:int, pos:int, num:int, den:int, tmp:int) -> int =
  den == 0 ? sbuf_u64(dst, pos, 100, tmp) :
  let tenths = (num * 1000 + (den / 2)) / den in
  let whole = tenths / 10 in
  let frac = tenths % 10 in
  let p1 = sbuf_u64(dst, pos, whole, tmp) in
  frac == 0 ? p1 :
  let p2 = sbuf_byte(dst, p1, 46) in
  sbuf_byte(dst, p2, 48 + frac);

effect(mmap)
fn da_emit_hist_step(pos:int, i:int, hbase:int, tmp:int, out:int) -> int =
  let p0 = i > 0 ? sbuf_byte(out, pos, 44) : pos in
  let p1 = sbuf_byte(out, p0, 34) in
  let p2 = sbuf_jcstr(out, p1, hbase + i * 128) in
  let p3 = sbuf_byte(out, p2, 34) in
  let p4 = sbuf_byte(out, p3, 58) in
  sbuf_u64(out, p4, rd_i64(hbase + i * 128, 120), tmp);

effect(mmap)
fn da_emit_hist(out:int, pos:int, hbase:int, cnt:int, tmp:int) -> int =
  let p0 = sbuf_byte(out, pos, 123) in
  let p1 = cnt > 0 ? iterate(da_emit_hist_step, cnt, p0, hbase, tmp, out) : p0 in
  sbuf_byte(out, p1, 125);

effect(mmap)
fn da_emit_pkg_step(pos:int, j:int, rec:int, out:int) -> int =
  let p0 = j > 0 ? sbuf_byte(out, pos, 44) : pos in
  let p1 = sbuf_byte(out, p0, 34) in
  let p2 = sbuf_jcstr(out, p1, rec + 264 + j * 64) in
  sbuf_byte(out, p2, 34);

effect(mmap)
fn da_emit_ext_step(pos:int, i:int, ebase:int, out:int) -> int =
  let rec = ebase + i * 2048 in
  let p0 = i > 0 ? sbuf_byte(out, pos, 44) : pos in
  let p1 = p0 + lit_da_file_k(out + p0) in
  let p2 = sbuf_jcstr(out, p1, rec) in
  let p3 = p2 + lit_da_pkgs_k(out + p2) in
  let np = rd_i64(rec, 256) in
  let p4 = np > 0 ? iterate(da_emit_pkg_step, np, p3, rec, out) : p3 in
  let p5 = sbuf_byte(out, p4, 93) in
  sbuf_byte(out, p5, 125);

effect(mmap)
fn da_emit_ext(out:int, pos:int, ebase:int, cnt:int) -> int =
  let p0 = sbuf_byte(out, pos, 91) in
  let p1 = cnt > 0 ? iterate(da_emit_ext_step, cnt, p0, ebase, out) : p0 in
  sbuf_byte(out, p1, 93);

effect(mmap, openat, read, write, close, fstat)
fn do_dep_audit(m:int, dir_path:int) -> int =
  let abs_src = o_nstr(m) in
  let sl = path_norm_copy(abs_src, dir_path) in
  sl <= 0 ? emit_err_lit(m, lit_da_err_inv(o_out(m))) :
  let fd0 = sys_openat(-100, abs_src, 196608, 0) in
  fd0 < 0 ? emit_err_lit(m, lit_da_err_open(o_out(m))) :
  let _c0 = sys_close(fd0) in
  let h = da_hdr(m) in
  let _hz = mem_zero(h, 256) in
  let _sl = wr_i64(h, 104, sl) in
  let _dq = cstr_copy_to(da_dirs(m), abs_src, 512) in
  let _dt = wr_i64(h, 120, 1) in
  let _wk = iterate(da_walk_step, 64, 0, m) in
  let nf = rd_i64(h, 0) in
  let _sf = nf > 1 ? iterate(da_sort_files_outer, nf - 1, 0, da_files(m), nf) : 0 in
  let _pf = nf > 0 ? iterate(da_proc_file_step, nf, 0, m, abs_src) : 0 in
  let out = da_out(m) in
  let tmp = o_tmp(m) in
  let zero_cnt = rd_i64(h, 8) in
  let ext_cnt = rd_i64(h, 16) in
  let strict_cnt = rd_i64(h, 24) in
  let p0 = lit_da_hdr(out) in
  let p1 = sbuf_u64(out, p0, nf, tmp) in
  let p2 = p1 + lit_da_zd(out + p1) in
  let p3 = sbuf_u64(out, p2, zero_cnt, tmp) in
  let p4 = p3 + lit_da_ed(out + p3) in
  let p5 = sbuf_u64(out, p4, ext_cnt, tmp) in
  let p6 = p5 + lit_da_zdp(out + p5) in
  let p7 = sb_pct1(out, p6, zero_cnt, nf, tmp) in
  let p8 = p7 + lit_da_szd(out + p7) in
  let p9 = sbuf_u64(out, p8, strict_cnt, tmp) in
  let p10 = p9 + lit_da_szdp(out + p9) in
  let p11 = sb_pct1(out, p10, strict_cnt, nf, tmp) in
  let p12 = p11 + lit_da_ebp(out + p11) in
  let p13 = da_emit_hist(out, p12, da_hst(m), rd_i64(h, 32), tmp) in
  let p14 = p13 + lit_da_dbp(out + p13) in
  let p15 = da_emit_hist(out, p14, da_hdy(m), rd_i64(h, 40), tmp) in
  let p16 = p15 + lit_da_rbp(out + p15) in
  let p17 = da_emit_hist(out, p16, da_hrq(m), rd_i64(h, 48), tmp) in
  let p18 = p17 + lit_da_ef(out + p17) in
  let p19 = da_emit_ext(out, p18, da_est(m), rd_i64(h, 56)) in
  let p20 = p19 + lit_da_def(out + p19) in
  let p21 = da_emit_ext(out, p20, da_edy(m), rd_i64(h, 64)) in
  let p22 = p21 + lit_da_ref(out + p21) in
  let p23 = da_emit_ext(out, p22, da_erq(m), rd_i64(h, 72)) in
  let p24 = sbuf_byte(out, p23, 125) in
  let p25 = sbuf_byte(out, p24, 10) in
  let _dep = (_c0 + _hz + _sl + _dq + _dt + _wk + _sf + _pf) & 0 in
  let _w = write_all(1, out, p25 + _dep) in
  0 + (_w & 0);

// ---- main ----
effect(mmap, openat, read, write, close, fstat, mkdirat, fchmod, fork, execve, wait4, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(12582912) in
  m <= 0 ? sys_exit(1) :
  let argc = cli_argc() in
  argc < 2 ? sys_exit(do_usage(m)) :
  let t = o_tmp(m) in
  let sub = cli_argv_ptr(1) in
  cstr_eq(sub, t + (lit_cmd_selftest(t) & 0)) == 1 ? sys_exit(do_selftest(m)) :
  (cstr_eq(sub, t + (lit_cmd_help(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_hhelp(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_h(t) & 0)) == 1) ? sys_exit(do_usage(m)) :
  cstr_eq(sub, t + (lit_cmd_parse_flags(t) & 0)) == 1 ?
    (let pf_rc = parse_flags(m, argc, 2) in
     pf_rc < 0 ? sys_exit(emit_pf_err(m, pf_rc)) :
     let b = o_out(m) in
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_flags_pre(b + p0) - 1 in
     let p2 = emit_flags_into(m, b, p1) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_pos_pre(b + p3) - 1 in
     let p5 = emit_pos_into(m, b, p4) in
     let p6 = sbuf_byte(b, sbuf_byte(b, p5, 125), 10) in
     let _w = write_all(1, b, p6) in
     sys_exit(_w & 0)) :
  cstr_eq(sub, t + (lit_cmd_dispatch(t) & 0)) == 1 ? sys_exit(do_dispatch(m, argc)) :
  cstr_eq(sub, t + (lit_cmd_check_dist_out(t) & 0)) == 1 ?
    (argc < 4 ? sys_exit(emit_err_lit(m, lit_err_check_args(o_out(m)))) :
     sys_exit(do_check_dist_out(m, cli_argv_ptr(2), cli_argv_ptr(3)))) :
  cstr_eq(sub, t + (lit_cmd_extract_pkg(t) & 0)) == 1 ?
    (argc < 3 ? sys_exit(emit_err_lit(m, lit_err_extract_args(o_out(m)))) :
     sys_exit(do_extract_pkg(m, cli_argv_ptr(2)))) :
  cstr_eq(sub, t + (lit_cmd_audit_file(t) & 0)) == 1 ?
    (argc < 3 ? sys_exit(emit_err_lit(m, lit_err_audit_args(o_out(m)))) :
     sys_exit(do_audit_file(m, cli_argv_ptr(2)))) :
  cstr_eq(sub, t + (lit_cmd_elf_audit(t) & 0)) == 1 ?
    (argc < 3 ? sys_exit(emit_err_lit(m, lit_err_elf_args(o_out(m)))) :
     sys_exit(do_elf_audit(m, cli_argv_ptr(2)))) :
  cstr_eq(sub, t + (lit_cmd_dep_audit(t) & 0)) == 1 ?
    (let tgt = argc >= 3 ? cli_argv_ptr(2) : (t + 512 + (lit_dep_src(t + 512) & 0)) in
     sys_exit(do_dep_audit(m, tgt))) :
  cstr_eq(sub, t + (lit_cmd_pack_zero_dist(t) & 0)) == 1 ?
    (let pf_rc = parse_flags(m, argc, 2) in
     (pf_rc < 0 || rd_i64(o_pf(m), 160) < 1) ? sys_exit(emit_err_lit(m, lit_err_pack_args(o_out(m)))) :
     sys_exit(do_check_dist_out(m, rd_i64(o_pf(m), 168), t + 512 + (lit_dep_src(t + 512) & 0)))) :
  (cstr_eq(sub, t + (lit_cmd_compile_elf(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_compile_http_elf(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_audit(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_diagnose(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_outline(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_slice(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_repair(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_mcp(t) & 0)) == 1) ?
    (cstr_eq(sub, t + (lit_cmd_mcp(t) & 0)) == 1 ? sys_exit(do_node_bridge(m, argc, sub)) :
     let pf_rc = parse_flags(m, argc, 2) in
     pf_rc < 0 ? sys_exit(emit_pf_err(m, pf_rc)) :
     let npos = rd_i64(o_pf(m), 160) in
     ((cstr_eq(sub, t + (lit_cmd_compile_elf(t) & 0)) == 1 || cstr_eq(sub, t + (lit_cmd_compile_http_elf(t) & 0)) == 1) && npos < 2) ?
       sys_exit(emit_err_lit(m, lit_err_compile_args(o_out(m)))) :
     ((cstr_eq(sub, t + (lit_cmd_diagnose(t) & 0)) == 1 || cstr_eq(sub, t + (lit_cmd_outline(t) & 0)) == 1 ||
       cstr_eq(sub, t + (lit_cmd_slice(t) & 0)) == 1 || cstr_eq(sub, t + (lit_cmd_repair(t) & 0)) == 1) && npos < 1) ?
       sys_exit(emit_err_lit(m, lit_err_cmd_file(o_out(m)))) :
     (cstr_eq(sub, t + (lit_cmd_slice(t) & 0)) == 1 && npos < 2) ?
       sys_exit(emit_err_lit(m, lit_err_slice_args(o_out(m)))) :
     sys_exit(do_node_bridge(m, argc, sub))) :
  (let _w = write_all(2, o_out(m), lit_err_unknown_sub(o_out(m))) in
   sys_exit(1 + (_w & 0)));
