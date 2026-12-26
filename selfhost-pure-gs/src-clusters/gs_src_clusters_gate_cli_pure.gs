// Pure-GS zero-libc --cli port of gs_src_clusters_gate.c
// Reuses shared_sha256_pure.gs (FIPS 180-4 SHA-256).
// DET=true, zero libc, zero heap, O_RDONLY|O_NOFOLLOW=0x20000, env=empty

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
fn wr_b(b:int, o:int, v:int) -> int =
  let _r = buf_set_byte(b, o, v & 255) in
  b + (_r & 0);

effect(mmap)
fn put_dot(b:int) -> int = wr_b(wr_b(b, 0, 46), 1, 0);

effect(mmap)
fn put_sums(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 83), 1, 72), 2, 65), 3, 50), 4, 53), 5, 54), 6, 83), 7, 85), 8, 77), 9, 83), 10, 0);

effect(mmap)
fn put_name_0(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 99), 1, 111), 2, 109), 3, 112), 4, 105), 5, 108), 6, 101), 7, 114), 8, 45), 9, 99), 10, 111), 11, 100), 12, 101), 13, 103), 14, 101), 15, 110), 16, 0);

effect(mmap)
fn put_rel_0(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 115), 18, 114), 19, 99), 20, 45), 21, 99), 22, 108), 23, 117), 24, 115), 25, 116), 26, 101), 27, 114), 28, 115), 29, 47), 30, 99), 31, 111), 32, 109), 33, 112), 34, 105), 35, 108), 36, 101), 37, 114), 38, 45), 39, 99), 40, 111), 41, 100), 42, 101), 43, 103), 44, 101), 45, 110), 46, 47), 47, 103), 48, 115), 49, 95), 50, 99), 51, 111), 52, 109), 53, 112), 54, 105), 55, 108), 56, 101), 57, 114), 58, 95), 59, 99), 60, 111), 61, 100), 62, 101), 63, 103), 64, 101), 65, 110), 66, 95), 67, 112), 68, 117), 69, 114), 70, 101), 71, 46), 72, 101), 73, 108), 74, 102), 75, 0);

effect(mmap)
fn put_arg_0(b:int) -> int = wr_b(b, 0, 0);

effect(mmap)
fn put_name_1(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 116), 1, 101), 2, 110), 3, 115), 4, 111), 5, 114), 6, 45), 7, 118), 8, 105), 9, 115), 10, 117), 11, 97), 12, 108), 13, 0);

effect(mmap)
fn put_rel_1(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 115), 18, 114), 19, 99), 20, 45), 21, 99), 22, 108), 23, 117), 24, 115), 25, 116), 26, 101), 27, 114), 28, 115), 29, 47), 30, 116), 31, 101), 32, 110), 33, 115), 34, 111), 35, 114), 36, 45), 37, 118), 38, 105), 39, 115), 40, 117), 41, 97), 42, 108), 43, 47), 44, 103), 45, 115), 46, 95), 47, 116), 48, 101), 49, 110), 50, 115), 51, 111), 52, 114), 53, 95), 54, 118), 55, 105), 56, 115), 57, 117), 58, 97), 59, 108), 60, 95), 61, 99), 62, 111), 63, 114), 64, 101), 65, 46), 66, 101), 67, 108), 68, 102), 69, 0);

effect(mmap)
fn put_arg_1(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 45), 1, 45), 2, 115), 3, 101), 4, 108), 5, 102), 6, 116), 7, 101), 8, 115), 9, 116), 10, 0);

effect(mmap)
fn put_name_2(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 108), 1, 97), 2, 110), 3, 103), 4, 45), 5, 112), 6, 114), 7, 111), 8, 111), 9, 102), 10, 45), 11, 114), 12, 101), 13, 99), 14, 111), 15, 114), 16, 100), 17, 115), 18, 0);

effect(mmap)
fn put_rel_2(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 115), 18, 114), 19, 99), 20, 45), 21, 99), 22, 108), 23, 117), 24, 115), 25, 116), 26, 101), 27, 114), 28, 115), 29, 47), 30, 108), 31, 97), 32, 110), 33, 103), 34, 45), 35, 112), 36, 114), 37, 111), 38, 111), 39, 102), 40, 45), 41, 114), 42, 101), 43, 99), 44, 111), 45, 114), 46, 100), 47, 115), 48, 47), 49, 103), 50, 115), 51, 95), 52, 108), 53, 97), 54, 110), 55, 103), 56, 95), 57, 112), 58, 114), 59, 111), 60, 111), 61, 102), 62, 95), 63, 114), 64, 101), 65, 99), 66, 111), 67, 114), 68, 100), 69, 115), 70, 95), 71, 112), 72, 117), 73, 114), 74, 101), 75, 46), 76, 101), 77, 108), 78, 102), 79, 0);

effect(mmap)
fn put_arg_2(b:int) -> int = wr_b(b, 0, 0);

effect(mmap)
fn put_name_3(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 114), 1, 117), 2, 110), 3, 116), 4, 105), 5, 109), 6, 101), 7, 45), 8, 105), 9, 111), 10, 45), 11, 106), 12, 111), 13, 117), 14, 114), 15, 110), 16, 97), 17, 108), 18, 0);

effect(mmap)
fn put_rel_3(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 115), 18, 114), 19, 99), 20, 45), 21, 99), 22, 108), 23, 117), 24, 115), 25, 116), 26, 101), 27, 114), 28, 115), 29, 47), 30, 114), 31, 117), 32, 110), 33, 116), 34, 105), 35, 109), 36, 101), 37, 45), 38, 105), 39, 111), 40, 45), 41, 106), 42, 111), 43, 117), 44, 114), 45, 110), 46, 97), 47, 108), 48, 47), 49, 103), 50, 115), 51, 95), 52, 114), 53, 117), 54, 110), 55, 116), 56, 105), 57, 109), 58, 101), 59, 95), 60, 105), 61, 111), 62, 95), 63, 106), 64, 111), 65, 117), 66, 114), 67, 110), 68, 97), 69, 108), 70, 95), 71, 112), 72, 117), 73, 114), 74, 101), 75, 46), 76, 101), 77, 108), 78, 102), 79, 0);

effect(mmap)
fn put_arg_3(b:int) -> int = wr_b(b, 0, 0);

effect(mmap)
fn put_name_4(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 109), 1, 105), 2, 103), 3, 114), 4, 97), 5, 116), 6, 105), 7, 111), 8, 110), 9, 45), 10, 101), 11, 108), 12, 102), 13, 45), 14, 115), 15, 99), 16, 97), 17, 110), 18, 110), 19, 101), 20, 114), 21, 0);

effect(mmap)
fn put_rel_4(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 115), 18, 114), 19, 99), 20, 45), 21, 99), 22, 108), 23, 117), 24, 115), 25, 116), 26, 101), 27, 114), 28, 115), 29, 47), 30, 109), 31, 105), 32, 103), 33, 114), 34, 97), 35, 116), 36, 105), 37, 111), 38, 110), 39, 45), 40, 101), 41, 108), 42, 102), 43, 45), 44, 115), 45, 99), 46, 97), 47, 110), 48, 110), 49, 101), 50, 114), 51, 47), 52, 103), 53, 115), 54, 95), 55, 109), 56, 105), 57, 103), 58, 114), 59, 97), 60, 116), 61, 105), 62, 111), 63, 110), 64, 95), 65, 101), 66, 108), 67, 102), 68, 95), 69, 115), 70, 99), 71, 97), 72, 110), 73, 110), 74, 101), 75, 114), 76, 46), 77, 101), 78, 108), 79, 102), 80, 0);

effect(mmap)
fn put_arg_4(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 116), 5, 101), 6, 115), 7, 116), 8, 0);

effect(mmap)
fn put_name_5(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 112), 8, 110), 9, 103), 10, 45), 11, 100), 12, 101), 13, 99), 14, 111), 15, 100), 16, 101), 17, 0);

effect(mmap)
fn put_rel_5(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 115), 18, 114), 19, 99), 20, 45), 21, 99), 22, 108), 23, 117), 24, 115), 25, 116), 26, 101), 27, 114), 28, 115), 29, 47), 30, 114), 31, 97), 32, 115), 33, 116), 34, 101), 35, 114), 36, 45), 37, 112), 38, 110), 39, 103), 40, 45), 41, 100), 42, 101), 43, 99), 44, 111), 45, 100), 46, 101), 47, 47), 48, 103), 49, 115), 50, 95), 51, 114), 52, 97), 53, 115), 54, 116), 55, 101), 56, 114), 57, 95), 58, 112), 59, 110), 60, 103), 61, 95), 62, 100), 63, 101), 64, 99), 65, 111), 66, 100), 67, 101), 68, 46), 69, 101), 70, 108), 71, 102), 72, 0);

effect(mmap)
fn put_arg_5(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 116), 5, 101), 6, 115), 7, 116), 8, 0);

effect(mmap)
fn put_name_6(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 100), 1, 111), 2, 99), 3, 45), 4, 103), 5, 101), 6, 110), 7, 101), 8, 114), 9, 97), 10, 116), 11, 111), 12, 114), 13, 0);

effect(mmap)
fn put_rel_6(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 115), 18, 114), 19, 99), 20, 45), 21, 99), 22, 108), 23, 117), 24, 115), 25, 116), 26, 101), 27, 114), 28, 115), 29, 47), 30, 100), 31, 111), 32, 99), 33, 45), 34, 103), 35, 101), 36, 110), 37, 101), 38, 114), 39, 97), 40, 116), 41, 111), 42, 114), 43, 47), 44, 103), 45, 115), 46, 95), 47, 100), 48, 111), 49, 99), 50, 95), 51, 103), 52, 101), 53, 110), 54, 101), 55, 114), 56, 97), 57, 116), 58, 111), 59, 114), 60, 46), 61, 101), 62, 108), 63, 102), 64, 0);

effect(mmap)
fn put_arg_6(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 116), 5, 101), 6, 115), 7, 116), 8, 0);

effect(mmap)
fn put_name_7(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 110), 1, 97), 2, 116), 3, 105), 4, 118), 5, 101), 6, 45), 7, 122), 8, 101), 9, 114), 10, 111), 11, 45), 12, 99), 13, 108), 14, 105), 15, 0);

effect(mmap)
fn put_rel_7(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 115), 18, 114), 19, 99), 20, 45), 21, 99), 22, 108), 23, 117), 24, 115), 25, 116), 26, 101), 27, 114), 28, 115), 29, 47), 30, 110), 31, 97), 32, 116), 33, 105), 34, 118), 35, 101), 36, 45), 37, 122), 38, 101), 39, 114), 40, 111), 41, 45), 42, 99), 43, 108), 44, 105), 45, 47), 46, 103), 47, 115), 48, 95), 49, 110), 50, 97), 51, 116), 52, 105), 53, 118), 54, 101), 55, 95), 56, 122), 57, 101), 58, 114), 59, 111), 60, 95), 61, 99), 62, 108), 63, 105), 64, 46), 65, 101), 66, 108), 67, 102), 68, 0);

effect(mmap)
fn put_arg_7(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 116), 5, 101), 6, 115), 7, 116), 8, 0);

effect(mmap)
fn put_name_8(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 122), 1, 101), 2, 114), 3, 111), 4, 45), 5, 100), 6, 101), 7, 112), 8, 45), 9, 109), 10, 99), 11, 112), 12, 45), 13, 99), 14, 108), 15, 105), 16, 101), 17, 110), 18, 116), 19, 0);

effect(mmap)
fn put_rel_8(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 115), 18, 114), 19, 99), 20, 45), 21, 99), 22, 108), 23, 117), 24, 115), 25, 116), 26, 101), 27, 114), 28, 115), 29, 47), 30, 122), 31, 101), 32, 114), 33, 111), 34, 45), 35, 100), 36, 101), 37, 112), 38, 45), 39, 109), 40, 99), 41, 112), 42, 45), 43, 99), 44, 108), 45, 105), 46, 101), 47, 110), 48, 116), 49, 47), 50, 103), 51, 115), 52, 95), 53, 122), 54, 101), 55, 114), 56, 111), 57, 95), 58, 100), 59, 101), 60, 112), 61, 95), 62, 109), 63, 99), 64, 112), 65, 95), 66, 99), 67, 108), 68, 105), 69, 101), 70, 110), 71, 116), 72, 46), 73, 101), 74, 108), 75, 102), 76, 0);

effect(mmap)
fn put_arg_8(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 116), 5, 101), 6, 115), 7, 116), 8, 0);

effect(mmap)
fn put_name_9(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 97), 1, 100), 2, 97), 3, 112), 4, 116), 5, 101), 6, 114), 7, 115), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 108), 15, 111), 16, 103), 17, 105), 18, 99), 19, 0);

effect(mmap)
fn put_rel_9(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 115), 18, 114), 19, 99), 20, 45), 21, 99), 22, 108), 23, 117), 24, 115), 25, 116), 26, 101), 27, 114), 28, 115), 29, 47), 30, 97), 31, 100), 32, 97), 33, 112), 34, 116), 35, 101), 36, 114), 37, 115), 38, 45), 39, 112), 40, 117), 41, 114), 42, 101), 43, 45), 44, 108), 45, 111), 46, 103), 47, 105), 48, 99), 49, 47), 50, 103), 51, 115), 52, 95), 53, 97), 54, 100), 55, 97), 56, 112), 57, 116), 58, 101), 59, 114), 60, 115), 61, 95), 62, 112), 63, 117), 64, 114), 65, 101), 66, 95), 67, 108), 68, 111), 69, 103), 70, 105), 71, 99), 72, 95), 73, 99), 74, 111), 75, 114), 76, 101), 77, 46), 78, 101), 79, 108), 80, 102), 81, 0);

effect(mmap)
fn put_arg_9(b:int) -> int = wr_b(b, 0, 0);

effect(mmap)
fn put_name_10(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 116), 1, 104), 2, 101), 3, 111), 4, 114), 5, 101), 6, 109), 7, 45), 8, 112), 9, 97), 10, 116), 11, 116), 12, 101), 13, 114), 14, 110), 15, 45), 16, 99), 17, 97), 18, 110), 19, 111), 20, 110), 21, 105), 22, 99), 23, 97), 24, 108), 25, 0);

effect(mmap)
fn put_rel_10(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 115), 18, 114), 19, 99), 20, 45), 21, 99), 22, 108), 23, 117), 24, 115), 25, 116), 26, 101), 27, 114), 28, 115), 29, 47), 30, 116), 31, 104), 32, 101), 33, 111), 34, 114), 35, 101), 36, 109), 37, 45), 38, 112), 39, 97), 40, 116), 41, 116), 42, 101), 43, 114), 44, 110), 45, 45), 46, 99), 47, 97), 48, 110), 49, 111), 50, 110), 51, 105), 52, 99), 53, 97), 54, 108), 55, 47), 56, 103), 57, 115), 58, 95), 59, 116), 60, 104), 61, 101), 62, 111), 63, 114), 64, 101), 65, 109), 66, 95), 67, 112), 68, 97), 69, 116), 70, 116), 71, 101), 72, 114), 73, 110), 74, 95), 75, 99), 76, 97), 77, 110), 78, 111), 79, 110), 80, 105), 81, 99), 82, 97), 83, 108), 84, 46), 85, 101), 86, 108), 87, 102), 88, 0);

effect(mmap)
fn put_arg_10(b:int) -> int = wr_b(b, 0, 0);

effect(mmap)
fn put_name(idx:int, b:int) -> int = (idx == 0) ? put_name_0(b) : ((idx == 1) ? put_name_1(b) : ((idx == 2) ? put_name_2(b) : ((idx == 3) ? put_name_3(b) : ((idx == 4) ? put_name_4(b) : ((idx == 5) ? put_name_5(b) : ((idx == 6) ? put_name_6(b) : ((idx == 7) ? put_name_7(b) : ((idx == 8) ? put_name_8(b) : ((idx == 9) ? put_name_9(b) : ((idx == 10) ? put_name_10(b) : (0)))))))))));

effect(mmap)
fn put_rel(idx:int, b:int) -> int = (idx == 0) ? put_rel_0(b) : ((idx == 1) ? put_rel_1(b) : ((idx == 2) ? put_rel_2(b) : ((idx == 3) ? put_rel_3(b) : ((idx == 4) ? put_rel_4(b) : ((idx == 5) ? put_rel_5(b) : ((idx == 6) ? put_rel_6(b) : ((idx == 7) ? put_rel_7(b) : ((idx == 8) ? put_rel_8(b) : ((idx == 9) ? put_rel_9(b) : ((idx == 10) ? put_rel_10(b) : (0)))))))))));

effect(mmap)
fn put_arg(idx:int, b:int) -> int = (idx == 0) ? put_arg_0(b) : ((idx == 1) ? put_arg_1(b) : ((idx == 2) ? put_arg_2(b) : ((idx == 3) ? put_arg_3(b) : ((idx == 4) ? put_arg_4(b) : ((idx == 5) ? put_arg_5(b) : ((idx == 6) ? put_arg_6(b) : ((idx == 7) ? put_arg_7(b) : ((idx == 8) ? put_arg_8(b) : ((idx == 9) ? put_arg_9(b) : ((idx == 10) ? put_arg_10(b) : (0)))))))))));

fn cluster_mode(idx:int) -> int = (idx == 0) ? 3 : ((idx == 1) ? 0 : ((idx == 2) ? 4 : ((idx == 3) ? 5 : ((idx == 4) ? 0 : ((idx == 5) ? 0 : ((idx == 6) ? 0 : ((idx == 7) ? 0 : ((idx == 8) ? 0 : ((idx == 9) ? 2 : ((idx == 10) ? 1 : (0)))))))))));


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

effect(mmap)
fn sha256_hex_buf(c:int, src:int, n:int) -> int =
  let _0 = s256_init(c) in
  let _1 = s256_update(c + (_0 & 0), src, n) in
  c + 240 + (s256_final_hex(c + (_1 & 0)) & 0);



effect(mmap)
fn rd_b(b:int, o:int) -> int = buf_byte(b, o);

effect(mmap)
fn wr64le(b:int, o:int, v:int) -> int =
  let _r = wr_u64_le(b, o, v) in
  b + (_r & 0);

effect(mmap)
fn rd64le(b:int, o:int) -> int = rd_u64_le(b, o);

effect(mmap)
fn wr32le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  b + ((_0 + _1 + _2 + _3) & 0);

effect(mmap)
fn zero_step(st:int, i:int) -> int =
  let b = rd64le(st, 0) in
  let _0 = buf_set_byte(b, i, 0) in
  st + (_0 & 0);

effect(mmap)
fn zero_buf(b:int, n:int, scr:int) -> int =
  let _f = iterate(zero_step, n, wr64le(scr, 0, b)) in
  b + (_f & 0);

effect(mmap)
fn cstr_len_step(st:int, i:int) -> int =
  let done = rd64le(st, 16) in
  (done != 0) ? st :
  let p = rd64le(st, 0) in
  (buf_byte(p, i) == 0) ? wr64le(st, 16, 1) :
  wr64le(st, 8, rd64le(st, 8) + 1);

effect(mmap)
fn cstr_len(p:int, scr:int) -> int =
  let _f = iterate(cstr_len_step, 512, wr64le(wr64le(wr64le(scr, 0, p), 8, 0), 16, 0)) in
  rd64le(_f, 8);

effect(mmap)
fn copy_step(st:int, i:int) -> int =
  let dst = rd64le(st, 0) in
  let src = rd64le(st, 8) in
  let _r = buf_set_byte(dst, i, buf_byte(src, i)) in
  st + (_r & 0);

effect(mmap)
fn mem_eq_step(st:int, i:int) -> int =
  (rd64le(st, 16) == 0) ? st :
  let a = rd64le(st, 0) in
  let b = rd64le(st, 8) in
  (buf_byte(a, i) != buf_byte(b, i)) ? wr64le(st, 16, 0) : st;

effect(mmap)
fn mem_eq(a:int, b:int, n:int, scr:int) -> int =
  let _f = iterate(mem_eq_step, n, wr64le(wr64le(wr64le(scr, 0, a), 8, b), 16, 1)) in
  rd64le(_f, 16);

effect(mmap)
fn join_path(out:int, root:int, rel:int, scr:int) -> int =
  let rlen = cstr_len(root, scr) in
  let llen = cstr_len(rel, scr) in
  let need_slash = (rlen > 0 && buf_byte(root, rlen - 1) != 47) ? 1 : 0 in
  (rlen + need_slash + llen >= 510) ? 0 :
  let _c1 = iterate(copy_step, rlen, wr64le(wr64le(scr, 0, out), 8, root)) in
  let _sl = (need_slash != 0) ? buf_set_byte(out + (_c1 & 0), rlen, 47) : 0 in
  let off = rlen + need_slash in
  let _c2 = iterate(copy_step, llen, wr64le(wr64le(scr, 0, out + off), 8, rel)) in
  let _z = buf_set_byte(out + (_c2 & 0), off + llen, 0) in
  1 + ((_sl + _z) & 0);

effect(mmap)
fn find_slash_step(st:int, i:int) -> int =
  let p = rd64le(st, 0) in
  (buf_byte(p, i) == 47) ? wr64le(st, 8, i) : st;

effect(mmap)
fn split_dir_base(full:int, dir:int, base:int, scr:int) -> int =
  let flen = cstr_len(full, scr) in
  let _f = iterate(find_slash_step, flen, wr64le(wr64le(scr, 0, full), 8, 0 - 1)) in
  let slash = rd64le(_f, 8) in
  (slash < 0) ?
    (let _d = wr_b(wr_b(dir, 0, 46), 1, 0) in
     let _cb = iterate(copy_step, flen, wr64le(wr64le(scr, 0, base), 8, full)) in
     let _zb = buf_set_byte(base + (_cb & 0), flen, 0) in
     1 + ((_d + _zb) & 0))
  :
    (let dlen = (slash == 0) ? 1 : slash in
     let _cd = iterate(copy_step, dlen, wr64le(wr64le(scr, 0, dir), 8, full)) in
     let _zd = buf_set_byte(dir + (_cd & 0), dlen, 0) in
     let blen = flen - slash - 1 in
     let _cb = iterate(copy_step, blen, wr64le(wr64le(scr, 0, base), 8, full + slash + 1)) in
     let _zb = buf_set_byte(base + (_cb & 0), blen, 0) in
     1 + ((_zd + _zb) & 0));

effect(mmap)
fn emit_u64_rev_step(st:int, i:int) -> int =
  let n = rd64le(st, 0) in
  let d = rd64le(st, 8) in
  let b = rd64le(st, 16) in
  (n == 0 && d > 0) ? st :
  let _w = buf_set_byte(b, d, 48 + (n % 10)) in
  wr64le(wr64le(st, 0, n / 10), 8, d + 1) + (_w & 0);

effect(mmap)
fn emit_u64_fwd_step(st:int, i:int) -> int =
  let tmp = rd64le(st, 0) in
  let out = rd64le(st, 8) in
  let cnt = rd64le(st, 16) in
  let _w = buf_set_byte(out, i, buf_byte(tmp, cnt - 1 - i)) in
  st + (_w & 0);

effect(write, mmap)
fn emit_u64_fd(fd:int, v:int, numbuf:int, scr:int) -> int =
  let tmp = numbuf + 32 in
  let _f = iterate(emit_u64_rev_step, 24, wr64le(wr64le(wr64le(scr, 0, v), 8, 0), 16, tmp)) in
  let cnt = rd64le(_f, 8) in
  let _c = iterate(emit_u64_fwd_step, cnt, wr64le(wr64le(wr64le(scr, 0, tmp), 8, numbuf), 16, cnt)) in
  let w = sys_write(fd, numbuf + (_c & 0), cnt) in
  (w >= 0) ? 0 : 0;

effect(read, mmap)
fn read_loop_step(st:int, i:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  let fd = rd64le(st, 0) in
  let buf = rd64le(st, 8) in
  let cap = rd64le(st, 16) in
  let got = rd64le(st, 32) in
  (got >= cap) ? wr64le(st, 24, 1) :
  let n = sys_read(fd, buf + got, cap - got) in
  (n <= 0) ? wr64le(st, 24, 1) :
  wr64le(st, 32, got + n);

effect(read, mmap)
fn read_all_fd(fd:int, buf:int, cap:int, scr:int) -> int =
  let _f = iterate(read_loop_step, 2048, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, fd), 8, buf), 16, cap), 24, 0), 32, 0)) in
  rd64le(_f, 32);

effect(write, mmap)
fn write_loop_step(st:int, i:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  let fd = rd64le(st, 0) in
  let buf = rd64le(st, 8) in
  let len = rd64le(st, 16) in
  let sent = rd64le(st, 32) in
  (sent >= len) ? wr64le(st, 24, 1) :
  let n = sys_write(fd, buf + sent, len - sent) in
  (n <= 0) ? wr64le(st, 24, 1) :
  wr64le(st, 32, sent + n);

effect(write, mmap)
fn write_all_fd(fd:int, buf:int, len:int, scr:int) -> int =
  let _f = iterate(write_loop_step, 512, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, fd), 8, buf), 16, len), 24, 0), 32, 0)) in
  rd64le(_f, 32);

effect(mmap)
fn elf_ph_step(st:int, i:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  let buf = rd64le(st, 0) in
  let phoff = rd64le(st, 8) in
  let phent = rd64le(st, 16) in
  let pt = rd_u32_le(buf, phoff + i * phent) in
  (pt == 2 || pt == 3) ? wr64le(st, 24, 1) : st;

effect(mmap)
fn check_elf64_zero_libc(buf:int, len:int, scr:int) -> int =
  (len < 64) ? 0 :
  (buf_byte(buf, 0) != 127 || buf_byte(buf, 1) != 69 || buf_byte(buf, 2) != 76 || buf_byte(buf, 3) != 70) ? 0 :
  (buf_byte(buf, 4) != 2 || buf_byte(buf, 5) != 1) ? 0 :
  let phoff = rd_u64_le(buf, 32) in
  let phent = rd_u16_le(buf, 54) in
  let phnum = rd_u16_le(buf, 56) in
  (phent < 56 || phnum == 0) ? 0 :
  (phoff + phent * phnum > len) ? 0 :
  let _f = iterate(elf_ph_step, phnum, wr64le(wr64le(wr64le(wr64le(scr, 0, buf), 8, phoff), 16, phent), 24, 0)) in
  (rd64le(_f, 24) == 0) ? 1 : 0;

// Scan SHA256SUMS lines for matching hex64 digest + basename
effect(mmap)
fn find_nl_step(st:int, i:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  let b = rd64le(st, 0) in
  let p = rd64le(st, 8) in
  let n = rd64le(st, 16) in
  (p + i >= n) ? wr64le(wr64le(st, 24, 1), 32, n) :
  (buf_byte(b, p + i) == 10) ? wr64le(wr64le(st, 24, 1), 32, p + i) : st;

effect(mmap)
fn mc_line_step(st:int, i:int) -> int =
  (rd64le(st, 40) != 0) ? st :
  let mbuf = rd64le(st, 0) in
  let mlen = rd64le(st, 8) in
  let pos = rd64le(st, 16) in
  (pos >= mlen) ? wr64le(st, 40, 2) :
  let scr = rd64le(st, 48) in
  let _nf = iterate(find_nl_step, mlen - pos + 1, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, mbuf), 8, pos), 16, mlen), 24, 0), 32, mlen)) in
  let eol = rd64le(_nf, 32) in
  let next_pos = (eol < mlen) ? (eol + 1) : mlen in
  let lraw = eol - pos in
  let llen = (lraw > 0 && buf_byte(mbuf, pos + lraw - 1) == 13) ? (lraw - 1) : lraw in
  (llen < 67) ? wr64le(st, 16, next_pos) :
  let sp = buf_byte(mbuf, pos + 64) in
  let sp2 = buf_byte(mbuf, pos + 65) in
  (sp != 32 || (sp2 != 32 && sp2 != 42)) ? wr64le(st, 16, next_pos) :
  let fn_len = llen - 66 in
  let base = rd64le(st, 24) in
  let blen = rd64le(st, 56) in
  (fn_len != blen) ? wr64le(st, 16, next_pos) :
  (mem_eq(mbuf + pos + 66, base, blen, scr + 128) == 0) ? wr64le(st, 16, next_pos) :
  let hex = rd64le(st, 32) in
  (mem_eq(mbuf + pos, hex, 64, scr + 128) != 0) ? wr64le(st, 40, 1) : wr64le(st, 40, 3);

effect(openat, fstat, read, close, mmap)
fn verify_manifest_read(fd:int, msz:int, fbuf:int, flen:int, sctx:int, base:int, mbuf:int, scr:int) -> int =
  let got = read_all_fd(fd, mbuf, msz, scr) in
  let _c = sys_close(fd) in
  (got != msz) ? (1 + (_c & 0)) :
  let hex = sha256_hex_buf(sctx, fbuf, flen) in
  let blen = cstr_len(base, scr) in
  let st0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 512, 0, mbuf), 8, got), 16, 0), 24, base), 32, hex), 40, 0), 48, scr + 640), 56, blen) in
  let stf = iterate(mc_line_step, 512, st0) in
  (rd64le(stf, 40) == 1) ? (0 + (_c & 0)) : (1 + (_c & 0));

effect(openat, fstat, read, close, mmap)
fn verify_manifest_open(fd:int, fbuf:int, flen:int, mem:int) -> int =
  let sctx = mem in
  let stbuf = mem + 1024 in
  let base = mem + 2816 in
  let scr = mem + 4096 in
  let mbuf = mem + 8192 in
  let fs = sys_fstat(fd, stbuf) in
  let msz = rd_u64_le(stbuf, 48) in
  (fs < 0 || msz <= 0 || msz > 16384) ?
    (let _c = sys_close(fd) in 1 + (_c & 0))
  :
    verify_manifest_read(fd, msz, fbuf, flen, sctx, base, mbuf, scr);

effect(openat, fstat, read, close, mmap)
fn verify_manifest(full:int, fbuf:int, flen:int, mem:int) -> int =
  let dir = mem + 1792 in
  let mpath = mem + 2304 in
  let base = mem + 2816 in
  let scr = mem + 4096 in
  let _sd = split_dir_base(full, dir, base, scr) in
  let _sl = put_sums(scr + 256) in
  (join_path(mpath, dir + (_sd & 0), scr + 256 + (_sl & 0), scr) == 0) ? 1 :
  let fd = sys_openat(0 - 100, mpath, 131072, 0) in
  (fd < 0) ? 1 : verify_manifest_open(fd, fbuf, flen, mem);
effect(openat, fstat, read, write, close, proc, mmap)
fn run_stdin_child_out(out0:int, out1:int, check_out:int) -> int =
  (check_out != 0) ?
    (let _d = sys_dup2(out1, 1) in
     let _c0 = sys_close(out0 + (_d & 0)) in
     let _c1 = sys_close(out1 + (_c0 & 0)) in
     _c1 & 0)
  : (sys_close(1) & 0);

effect(openat, fstat, read, write, close, proc, mmap)
fn run_stdin_parent_out(out0:int, out1:int, check_out:int, expected_out:int, scr:int, dep:int) -> int =
  (check_out == 0) ? (1 + (dep & 0)) :
    (let _c3 = sys_close(out1 + (dep & 0)) in
     let obuf = scr + 1024 in
     let got = read_all_fd(out0 + (_c3 & 0), obuf, 8, scr) in
     let _c4 = sys_close(out0 + (got & 0)) in
     (got == 8 && rd_u64_le(obuf, 0) == expected_out) ? (1 + (_c4 & 0)) : (0 + (_c4 & 0)));

effect(openat, fstat, read, write, close, proc, mmap)
fn run_selftest_stdin(path:int, inbuf:int, inlen:int, check_out:int, expected_out:int, mem:int) -> int =
  let in_p = mem + 3200 in
  let out_p = mem + 3216 in
  let av = mem + 3232 in
  let ep = mem + 3264 in
  let wst = mem + 3280 in
  let scr = mem + 4096 in
  let _r1 = sys_pipe2(in_p, 0) in
  (_r1 < 0) ? 0 :
  let _r2 = (check_out != 0) ? sys_pipe2(out_p + (_r1 & 0), 0) : (_r1 & 0) in
  (_r2 < 0) ?
    (let _c1 = sys_close(rd_u32_le(in_p, 0)) in
     let _c2 = sys_close(rd_u32_le(in_p, 4) + (_c1 & 0)) in
     0 + (_c2 & 0))
  :
  let in0 = rd_u32_le(in_p + (_r2 & 0), 0) in
  let in1 = rd_u32_le(in_p + (_r2 & 0), 4) in
  let out0 = (check_out != 0) ? rd_u32_le(out_p + (_r2 & 0), 0) : 0 in
  let out1 = (check_out != 0) ? rd_u32_le(out_p + (_r2 & 0), 4) : 0 in
  let pid = sys_fork() in
  (pid < 0) ?
    (let _c1 = sys_close(in0) in
     let _c2 = sys_close(in1 + (_c1 & 0)) in
     0 + (_c2 & 0))
  :
  (pid == 0) ?
    (let _d1 = sys_dup2(in0, 0) in
     let _c1 = sys_close(in0 + (_d1 & 0)) in
     let _c2 = sys_close(in1 + (_c1 & 0)) in
     let _d2 = run_stdin_child_out(out0, out1 + (_c2 & 0), check_out) in
     let _c3 = sys_close(2 + (_d2 & 0)) in
     let _a0 = wr64le(av, 0, path + (_c3 & 0)) in
     let _a1 = wr64le(_a0, 8, 0) in
     let _e0 = wr64le(ep, 0, 0) in
     let _ex = sys_execve(path, _a1, _e0) in
     sys_exit(127 + (_ex & 0)))
  :
    (let _c1 = sys_close(in0) in
     let _ws = (inlen > 0) ? write_all_fd(in1 + (_c1 & 0), inbuf, inlen, scr) : (_c1 & 0) in
     let _c2 = sys_close(in1 + (_ws & 0)) in
     let out_ok = run_stdin_parent_out(out0, out1, check_out, expected_out, scr, _c2) in
     let wr = sys_wait4(pid + (out_ok & 0), wst, 0, 0) in
     let wval = rd_u32_le(wst, 0) in
     (wr != pid) ? 0 :
     ((wval & 127) != 0) ? 0 :
     (out_ok != 0 && ((wval >> 8) & 255) == 0) ? 1 : 0);
effect(openat, fstat, read, write, close, proc, mmap)
fn run_selftest_region(path:int, inlen:int, kind:int, mem:int) -> int =
  let in_p = mem + 3200 in
  let out_p = mem + 3216 in
  let av = mem + 3232 in
  let ep = mem + 3264 in
  let wst = mem + 3280 in
  let scr = mem + 4096 in
  let io_in = mem + 24576 in
  let io_out = mem + 41984 in
  let _r1 = sys_pipe2(in_p, 0) in
  (_r1 < 0) ? 0 :
  let _r2 = sys_pipe2(out_p, 0) in
  (_r2 < 0) ?
    (let _c = sys_close(rd_u32_le(in_p, 0)) + sys_close(rd_u32_le(in_p, 4)) in 0 + (_c & 0))
  :
  let in0 = rd_u32_le(in_p, 0) in
  let in1 = rd_u32_le(in_p, 4) in
  let out0 = rd_u32_le(out_p, 0) in
  let out1 = rd_u32_le(out_p, 4) in
  let pid = sys_fork() in
  (pid < 0) ?
    (let _c = sys_close(in0) + sys_close(in1) + sys_close(out0) + sys_close(out1) in 0 + (_c & 0))
  :
  (pid == 0) ?
    (let _d1 = sys_dup2(in0, 0) in
     let _d2 = sys_dup2(out1, 1 + (_d1 & 0)) in
     let _c1 = sys_close(in0 + (_d2 & 0)) in
     let _c2 = sys_close(in1 + (_c1 & 0)) in
     let _c3 = sys_close(out0 + (_c2 & 0)) in
     let _c4 = sys_close(out1 + (_c3 & 0)) in
     let _c5 = sys_close(2 + (_c4 & 0)) in
     let _a0 = wr64le(av, 0, path + (_c5 & 0)) in
     let _a1 = wr64le(_a0, 8, 0) in
     let _e0 = wr64le(ep, 0, 0) in
     let _ex = sys_execve(path, _a1, _e0) in
     sys_exit(127 + (_ex & 0)))
  :
    (let _c1 = sys_close(in0) in
     let _c2 = sys_close(out1 + (_c1 & 0)) in
     let sent = write_all_fd(in1 + (_c2 & 0), io_in, inlen, scr) in
     let _c3 = sys_close(in1 + (sent & 0)) in
     let got = read_all_fd(out0 + (_c3 & 0), io_out, 16384, scr) in
     let _c4 = sys_close(out0 + (got & 0)) in
     let wr = sys_wait4(pid + (_c4 & 0), wst, 0, 0) in
     let wval = rd_u32_le(wst, 0) in
     (wr != pid || (wval & 127) != 0 || ((wval >> 8) & 255) != 0) ? 0 :
     (sent != inlen || got != 16384) ? 0 :
     (kind == 4) ?
       ((rd_u32_le(io_out, 3968 * 4) == 1 && rd_u32_le(io_out, 3969 * 4) == 0 && rd_u32_le(io_out, 3971 * 4) == 7 && rd_u32_le(io_out, 3972 * 4) == 7) ? 1 : 0)
     :
     (kind == 5) ?
       ((rd_u32_le(io_out, 192 * 4) == 1 && rd_u32_le(io_out, 193 * 4) == 0 && rd_u32_le(io_out, 194 * 4) == 8) ? 1 : 0)
     : 0);

effect(openat, fstat, read, write, close, proc, mmap)
fn run_selftest_cli(path:int, arg:int, mem:int) -> int =
  let av = mem + 3232 in
  let ep = mem + 3264 in
  let wst = mem + 3280 in
  let pid = sys_fork() in
  (pid < 0) ? 0 :
  (pid == 0) ?
    (let _c1 = sys_close(1) in
     let _c2 = sys_close(2 + (_c1 & 0)) in
     let _a0 = wr64le(av, 0, path + (_c2 & 0)) in
     let _a1 = wr64le(_a0, 8, arg) in
     let _a2 = wr64le(_a1, 16, 0) in
     let _e0 = wr64le(ep, 0, 0) in
     let _ex = sys_execve(path, _a2, _e0) in
     sys_exit(127 + (_ex & 0)))
  :
    (let wr = sys_wait4(pid, wst, 0, 0) in
     let wval = rd_u32_le(wst, 0) in
     (wr != pid || (wval & 127) != 0) ? 0 :
     (((wval >> 8) & 255) == 0) ? 1 : 0);

effect(openat, fstat, read, write, close, proc, mmap)
fn run_selftest_child(path:int, arg:int, mode:int, mem:int) -> int =
  let scr = mem + 4096 in
  let io_in = mem + 24576 in
  (mode == 1) ?
    (let z8 = zero_buf(scr + 1536, 8, scr) in
     run_selftest_stdin(path, z8, 8, 0, 0, mem))
  :
  (mode == 2) ?
    (let ap = zero_buf(scr + 1536, 64, scr) in
     let _ap1 = wr_b(ap, 56, 1) in
     let an = zero_buf(scr + 1664, 64, scr) in
     let r1 = run_selftest_stdin(path, _ap1, 64, 1, 0, mem) in
     (r1 == 0) ? 0 : run_selftest_stdin(path, an, 64, 1, 207, mem))
  :
  (mode == 3) ?
    (let a16 = zero_buf(scr + 1536, 128, scr) in
     let _a16 = wr64le(a16, 0, 99) in
     run_selftest_stdin(path, _a16, 128, 1, 1, mem))
  :
  (mode == 4) ?
    (let z = zero_buf(io_in, 16392, scr) in
     let _1 = wr64le(z, 0, 4096) in
     let _2 = wr32le(_1, 8 + 2048 * 4, 1280332337) in
     let _3 = wr32le(_2, 8 + 2049 * 4, 99) in
     run_selftest_region(path, 16392, 4, mem + (_3 & 0)))
  :
  (mode == 5) ?
    (let z = zero_buf(io_in, 16392, scr) in
     let _1 = wr64le(z, 0, 4096) in
     let _2 = wr32le(_1, 8 + 3569 * 4, 99) in
     run_selftest_region(path, 16392, 5, mem + (_2 & 0)))
  :
    run_selftest_cli(path, arg, mem);

effect(openat, fstat, read, write, close, proc, mmap)
fn cluster_step(st:int, i:int) -> int =
  let root = rd64le(st, 0) in
  let mem = rd64le(st, 8) in
  let full = mem + 1280 in
  let stbuf = mem + 1024 in
  let namebuf = mem + 3648 in
  let relbuf = mem + 3392 in
  let argbuf = mem + 3328 in
  let numbuf = mem + 3072 in
  let scr = mem + 4096 in
  let fbuf = mem + 65536 in
  let _nm = put_name(i, namebuf) in
  let _rl = put_rel(i, relbuf) in
  let _ar = put_arg(i, argbuf) in
  let nlen = cstr_len(namebuf + (_nm & 0), scr) in
  let jp = join_path(full, root, relbuf + (_rl & 0), scr) in
  (jp == 0) ? wr64le(st, 24, rd64le(st, 24) + 1) :
  let fd = sys_openat(0 - 100, full, 131072, 0) in
  (fd < 0) ?
    (let _w = sys_write(2, "FAIL missing/symlink ", 21) + sys_write(2, namebuf, nlen) + sys_write(2, "\n", 1) in
     wr64le(st, 24, rd64le(st, 24) + 1) + (_w & 0))
  :
  let st1 = wr64le(st, 16, rd64le(st, 16) + 1) in
  let fs = sys_fstat(fd, stbuf) in
  let smode = rd_u32_le(stbuf, 24) in
  let ssize = rd_u64_le(stbuf, 48) in
  (fs < 0 || (smode & 61440) != 32768 || ssize <= 0 || ssize > 524288) ?
    (let _c = sys_close(fd) in
     let _w = sys_write(2, "FAIL stat/oversize ", 19) + sys_write(2, namebuf, nlen) + sys_write(2, " bytes=", 7) + emit_u64_fd(2, ssize, numbuf, scr) + sys_write(2, "\n", 1) in
     wr64le(st1, 24, rd64le(st1, 24) + 1) + ((_c + _w) & 0))
  :
  let got = read_all_fd(fd, fbuf, ssize, scr) in
  let _c = sys_close(fd) in
  (got != ssize) ? wr64le(st1, 24, rd64le(st1, 24) + 1) + (_c & 0) :
  let mrc = verify_manifest(full, fbuf, got, mem) in
  let eok = check_elf64_zero_libc(fbuf, got, scr) in
  let sok = run_selftest_child(full, argbuf + (_ar & 0), cluster_mode(i), mem) in
  let st2 = (mrc == 0) ? wr64le(st1, 40, rd64le(st1, 40) + 1) : st1 in
  let st3 = (eok != 0) ? wr64le(st2, 48, rd64le(st2, 48) + 1) : st2 in
  let st4 = (sok != 0) ? wr64le(st3, 56, rd64le(st3, 56) + 1) : st3 in
  (mrc == 0 && eok != 0 && sok != 0) ?
    (let _w = sys_write(1, "PASS ", 5) + sys_write(1, namebuf, nlen) + sys_write(1, " bytes=", 7) + emit_u64_fd(1, got, numbuf, scr) + sys_write(1, " sha256sums=OK elf64_zero_libc=OK selftest=OK\n", 46) in
     wr64le(st4, 32, rd64le(st4, 32) + 1) + (_w & 0))
  :
    (let _w1 = sys_write(2, "FAIL ", 5) + sys_write(2, namebuf, nlen) + sys_write(2, " mrc=", 5) in
     let _w2 = (mrc == 0) ? sys_write(2, "OK", 2) : sys_write(2, "BAD", 3) in
     let _w3 = sys_write(2, " elf=", 5) in
     let _w4 = (eok != 0) ? sys_write(2, "OK", 2) : sys_write(2, "BAD", 3) in
     let _w5 = sys_write(2, " st=", 4) in
     let _w6 = (sok != 0) ? sys_write(2, "OK", 2) : sys_write(2, "BAD", 3) in
     let _w7 = sys_write(2, "\n", 1) in
     wr64le(st4, 24, rd64le(st4, 24) + 1) + ((_w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0));

effect(openat, fstat, read, write, close, proc, mmap)
fn run_gate(mem:int) -> int =
  let ac = cli_argc() in
  let numbuf = mem + 3072 in
  let scr = mem + 4096 in
  let state = mem + 3712 in
  let _dp = put_dot(scr + 3072) in
  let root = (ac >= 2 && buf_byte(cli_argv_ptr(1), 0) != 45) ? cli_argv_ptr(1) : (scr + 3072 + (_dp & 0)) in
  let s0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(state, 0, root), 8, mem), 16, 0), 24, 0), 32, 0), 40, 0), 48, 0), 56, 0) in
  let sf = iterate(cluster_step, 11, s0) in
  let present = rd64le(sf, 16) in
  let failed = rd64le(sf, 24) in
  let passed = rd64le(sf, 32) in
  let sha_ok = rd64le(sf, 40) in
  let elf_ok = rd64le(sf, 48) in
  let st_ok = rd64le(sf, 56) in
  let ok = (failed == 0 && passed == 11) ? 1 : 0 in
  let _w1 = sys_write(1, "GS_SRC_CLUSTERS_GATE=", 21) in
  let _w2 = (ok != 0) ? sys_write(1, "PASS", 4) : sys_write(1, "FAIL", 4) in
  let _w3 = sys_write(1, " clusters=", 10) + emit_u64_fd(1, passed, numbuf, scr) + sys_write(1, "/", 1) + emit_u64_fd(1, present, numbuf, scr) in
  let _w4 = sys_write(1, " sha256sums=", 12) + emit_u64_fd(1, sha_ok, numbuf, scr) + sys_write(1, "/", 1) + emit_u64_fd(1, present, numbuf, scr) in
  let _w5 = sys_write(1, " elf_sec=", 9) + emit_u64_fd(1, elf_ok, numbuf, scr) + sys_write(1, "/", 1) + emit_u64_fd(1, present, numbuf, scr) in
  let _w6 = sys_write(1, " selftest=", 10) + emit_u64_fd(1, st_ok, numbuf, scr) + sys_write(1, "/", 1) + emit_u64_fd(1, present, numbuf, scr) in
  let _w7 = sys_write(1, " O_NOFOLLOW=0400000 env=empty\n", 30) in
  (ok != 0) ? (0 + ((_w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0)) : (1 + ((_w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0));



effect(mmap)
fn fx_mmap(sz:int) -> int = sys_mmap_rw(sz);

effect(openat, fstat, read, write, close, proc, mmap, clock_gettime, exit_group)
fn scg_main() -> int =
  let mem = fx_mmap(1048576) in
  (mem <= 0) ? sys_exit(1) : sys_exit(run_gate(mem));
