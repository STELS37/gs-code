// tools/gs-canon/gs_mldsa87_gate.gs — Standalone pure-GS zero-libc FIPS 204
// ML-DSA-87 (Level 5: k=8, l=7, eta=2, tau=60, beta=120, gamma1=2^19,
// gamma2=(q-1)/32, omega=75, q=8380417, n=256) gate.
// Uses native 64-bit Keccak-f[1600] (buf_u64/buf_set_u64) matching gsd_pack_bridge.gs.
// Canonical PQC-Only (0 classic asymmetric crypto). Zero libc, zero recursion, DET=2/2.
//
// Arena layout (262144 B = 256 KiB):
//   0..199         A[0..24] Keccak state (25 x 8 B native u64)
//   240..439       B[0..24] rho+pi scratch
//   440..631       RC[0..23] 24 native 64-bit round constants
//   1024..1055     xi (32 B)
//   1056..1087     msg (31 B)
//   1088..1119     msg_bad (31 B)
//   1120..1151     rho (32 B)
//   1152..1215     rho_p (64 B)
//   1216..1247     key (32 B)
//   1248..1311     tr (64 B)
//   1312..1375     mu (64 B)
//   1376..1439     rho_pp (64 B)
//   1440..1471     rnd (32 B, zero)
//   1472..1535     c_tilde (64 B)
//   1536..1599     exp_ctilde (64 B)
//   1600..1663     seed_tmp (128 B at 1600..1727)
//   1728..1791     c_tilde_p (64 B)
//   1792..2047     ctx slots (u32 LE at 1792..1999)
//   2048..3071     zetas[256] (256 x 4 B)
//   4096..6687     pk (2592 B)
//   7168..9759     pk2 (2592 B, wrong-key test)
//   10240..15135   sk (4896 B)
//   16384..21010   sig (4627 B)
//   21504..26130   sig_bad (4627 B)
//   26624..27647   w1_bytes (1024 B = 8 x 128 B)
//   28672..29695   stream_buf (1024 B for SHAKE128/SHAKE256)
//   30720..31743   stdout
//   32768..40959   poly_s1[7]  (7 x 1024 = 7168 B) -> actually put at 32768..39935
//   40960..49151   poly_s2[8]  (8 x 1024 = 8192 B)
//   49152..57343   poly_t0[8]  (8 x 1024 = 8192 B)
//   57344..65535   poly_t1[8]  (8 x 1024 = 8192 B)
//   65536..72703   poly_y[7]   (7 x 1024 = 7168 B)
//   73728..80895   poly_yh[7]  (7 x 1024 = 7168 B)
//   81920..90111   poly_w[8]   (8 x 1024 = 8192 B)
//   90112..97279   poly_z[7]   (7 x 1024 = 7168 B)
//   98304..106495  poly_r0[8]  (8 x 1024 = 8192 B)
//   106496..114687 poly_ct0[8] (8 x 1024 = 8192 B)
//   114688..115711 poly_c      (1024 B)
//   115712..116735 poly_ch     (1024 B)
//   116736..117759 poly_a      (1024 B)
//   117760..118783 poly_acc    (1024 B)
//   118784..119807 poly_tmp    (1024 B)
//   119808..122879 hint_h[8]   (8 x 256 B = 2048 B)
//   122880..124927 hint_hp[8]  (8 x 256 B = 2048 B)
//   131072..138239 poly_s1h[7] (7 x 1024 = 7168 B)
//   139264..147455 poly_s2h[8] (8 x 1024 = 8192 B)
//   147456..155647 poly_t0h[8] (8 x 1024 = 8192 B)

// Context slots (b + 1792 + idx*4, read/write u32):
//   1792: sp_rate     1796: sp_pos      1800: src_ptr     1804: dst_ptr
//   1808: ntt_len     1812: ntt_start   1816: ntt_k       1820: ntt_zeta
//   1824: poly_ptr    1828: rej_cnt     1832: rej_pos     1836: mat_i
//   1840: mat_j       1844: kappa       1848: sign_done   1852: h_cnt
//   1856: bad_flag    1860: sib_pos     1864: sib_signs_lo 1868: sib_signs_hi
//   1872: h_idx       1876: h_lim       1880: h_first     1884: pk_ptr
//   1888: msg_ptr     1892: msg_len     1896: sig_ptr     1900: sig_len
//   1904: tmp_i

effect(mmap) fn md_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn md_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn md_u64(b:int, o:int) -> int = buf_u64(b, o);
effect(mmap) fn md_put_u64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

effect(mmap)
fn md_get32(b:int, o:int) -> int =
  md_u8(b, o) | (md_u8(b, o + 1) << 8) | (md_u8(b, o + 2) << 16) | (md_u8(b, o + 3) << 24);

effect(mmap)
fn md_put32(b:int, o:int, v:int) -> int =
  let _0 = md_sb(b, o, v & 255) in
  let _1 = md_sb(b, o + 1, (v >> 8) & 255) in
  let _2 = md_sb(b, o + 2, (v >> 16) & 255) in
  let _3 = md_sb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

fn md_rotl64(x:int, n:int) -> int =
  n == 0 ? x : ((x << n) | ((x >> (64 - n)) & ((1 << n) - 1)));

// ---- Native 64-bit Keccak-f[1600] (exact match: gsd_pack_bridge.gs) ----
effect(mmap)
fn md_init_rc(b:int) -> int =
  let _0  = md_put_u64(b, 440, 1) in
  let _1  = md_put_u64(b, 448, 32898) in
  let _2  = md_put_u64(b, 456, -9223372036854742902) in
  let _3  = md_put_u64(b, 464, -9223372034707259392) in
  let _4  = md_put_u64(b, 472, 32907) in
  let _5  = md_put_u64(b, 480, 2147483649) in
  let _6  = md_put_u64(b, 488, -9223372034707259263) in
  let _7  = md_put_u64(b, 496, -9223372036854743031) in
  let _8  = md_put_u64(b, 504, 138) in
  let _9  = md_put_u64(b, 512, 136) in
  let _10 = md_put_u64(b, 520, 2147516425) in
  let _11 = md_put_u64(b, 528, 2147483658) in
  let _12 = md_put_u64(b, 536, 2147516555) in
  let _13 = md_put_u64(b, 544, -9223372036854775669) in
  let _14 = md_put_u64(b, 552, -9223372036854742903) in
  let _15 = md_put_u64(b, 560, -9223372036854743037) in
  let _16 = md_put_u64(b, 568, -9223372036854743038) in
  let _17 = md_put_u64(b, 576, -9223372036854775680) in
  let _18 = md_put_u64(b, 584, 32778) in
  let _19 = md_put_u64(b, 592, -9223372034707292150) in
  let _20 = md_put_u64(b, 600, -9223372034707259263) in
  let _21 = md_put_u64(b, 608, -9223372036854742912) in
  let _22 = md_put_u64(b, 616, 2147483649) in
  let _23 = md_put_u64(b, 624, -9223372034707259384) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23) & 0;

effect(mmap)
fn md_round_step(acc:int, r:int, kb:int) -> int =
  let c0 = buf_u64(kb, 0) ^ buf_u64(kb, 40) ^ buf_u64(kb, 80) ^ buf_u64(kb, 120) ^ buf_u64(kb, 160) in
  let c1 = buf_u64(kb, 8) ^ buf_u64(kb, 48) ^ buf_u64(kb, 88) ^ buf_u64(kb, 128) ^ buf_u64(kb, 168) in
  let c2 = buf_u64(kb, 16) ^ buf_u64(kb, 56) ^ buf_u64(kb, 96) ^ buf_u64(kb, 136) ^ buf_u64(kb, 176) in
  let c3 = buf_u64(kb, 24) ^ buf_u64(kb, 64) ^ buf_u64(kb, 104) ^ buf_u64(kb, 144) ^ buf_u64(kb, 184) in
  let c4 = buf_u64(kb, 32) ^ buf_u64(kb, 72) ^ buf_u64(kb, 112) ^ buf_u64(kb, 152) ^ buf_u64(kb, 192) in
  let d0 = c4 ^ md_rotl64(c1, 1) in
  let d1 = c0 ^ md_rotl64(c2, 1) in
  let d2 = c1 ^ md_rotl64(c3, 1) in
  let d3 = c2 ^ md_rotl64(c4, 1) in
  let d4 = c3 ^ md_rotl64(c0, 1) in
  let _b0  = md_put_u64(kb, 240, buf_u64(kb, 0) ^ d0) in
  let _b1  = md_put_u64(kb, 320, md_rotl64(buf_u64(kb, 8) ^ d1, 1)) in
  let _b2  = md_put_u64(kb, 400, md_rotl64(buf_u64(kb, 16) ^ d2, 62)) in
  let _b3  = md_put_u64(kb, 280, md_rotl64(buf_u64(kb, 24) ^ d3, 28)) in
  let _b4  = md_put_u64(kb, 360, md_rotl64(buf_u64(kb, 32) ^ d4, 27)) in
  let _b5  = md_put_u64(kb, 368, md_rotl64(buf_u64(kb, 40) ^ d0, 36)) in
  let _b6  = md_put_u64(kb, 248, md_rotl64(buf_u64(kb, 48) ^ d1, 44)) in
  let _b7  = md_put_u64(kb, 328, md_rotl64(buf_u64(kb, 56) ^ d2, 6)) in
  let _b8  = md_put_u64(kb, 408, md_rotl64(buf_u64(kb, 64) ^ d3, 55)) in
  let _b9  = md_put_u64(kb, 288, md_rotl64(buf_u64(kb, 72) ^ d4, 20)) in
  let _b10 = md_put_u64(kb, 296, md_rotl64(buf_u64(kb, 80) ^ d0, 3)) in
  let _b11 = md_put_u64(kb, 376, md_rotl64(buf_u64(kb, 88) ^ d1, 10)) in
  let _b12 = md_put_u64(kb, 256, md_rotl64(buf_u64(kb, 96) ^ d2, 43)) in
  let _b13 = md_put_u64(kb, 336, md_rotl64(buf_u64(kb, 104) ^ d3, 25)) in
  let _b14 = md_put_u64(kb, 416, md_rotl64(buf_u64(kb, 112) ^ d4, 39)) in
  let _b15 = md_put_u64(kb, 424, md_rotl64(buf_u64(kb, 120) ^ d0, 41)) in
  let _b16 = md_put_u64(kb, 304, md_rotl64(buf_u64(kb, 128) ^ d1, 45)) in
  let _b17 = md_put_u64(kb, 384, md_rotl64(buf_u64(kb, 136) ^ d2, 15)) in
  let _b18 = md_put_u64(kb, 264, md_rotl64(buf_u64(kb, 144) ^ d3, 21)) in
  let _b19 = md_put_u64(kb, 344, md_rotl64(buf_u64(kb, 152) ^ d4, 8)) in
  let _b20 = md_put_u64(kb, 352, md_rotl64(buf_u64(kb, 160) ^ d0, 18)) in
  let _b21 = md_put_u64(kb, 432, md_rotl64(buf_u64(kb, 168) ^ d1, 2)) in
  let _b22 = md_put_u64(kb, 312, md_rotl64(buf_u64(kb, 176) ^ d2, 61)) in
  let _b23 = md_put_u64(kb, 392, md_rotl64(buf_u64(kb, 184) ^ d3, 56)) in
  let _b24 = md_put_u64(kb, 272, md_rotl64(buf_u64(kb, 192) ^ d4, 14)) in
  let z0 = (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24) & 0 in
  let kb2 = kb + z0 in
  let t0 = buf_u64(kb2, 240) in let t1 = buf_u64(kb2, 248) in let t2 = buf_u64(kb2, 256) in let t3 = buf_u64(kb2, 264) in let t4 = buf_u64(kb2, 272) in
  let _a0 = md_put_u64(kb2, 0,  t0 ^ ((t1 ^ -1) & t2) ^ buf_u64(kb2, 440 + r * 8)) in
  let _a1 = md_put_u64(kb2, 8,  t1 ^ ((t2 ^ -1) & t3)) in
  let _a2 = md_put_u64(kb2, 16, t2 ^ ((t3 ^ -1) & t4)) in
  let _a3 = md_put_u64(kb2, 24, t3 ^ ((t4 ^ -1) & t0)) in
  let _a4 = md_put_u64(kb2, 32, t4 ^ ((t0 ^ -1) & t1)) in
  let u0 = buf_u64(kb2, 280) in let u1 = buf_u64(kb2, 288) in let u2 = buf_u64(kb2, 296) in let u3 = buf_u64(kb2, 304) in let u4 = buf_u64(kb2, 312) in
  let _a5 = md_put_u64(kb2, 40, u0 ^ ((u1 ^ -1) & u2)) in
  let _a6 = md_put_u64(kb2, 48, u1 ^ ((u2 ^ -1) & u3)) in
  let _a7 = md_put_u64(kb2, 56, u2 ^ ((u3 ^ -1) & u4)) in
  let _a8 = md_put_u64(kb2, 64, u3 ^ ((u4 ^ -1) & u0)) in
  let _a9 = md_put_u64(kb2, 72, u4 ^ ((u0 ^ -1) & u1)) in
  let v0 = buf_u64(kb2, 320) in let v1 = buf_u64(kb2, 328) in let v2 = buf_u64(kb2, 336) in let v3 = buf_u64(kb2, 344) in let v4 = buf_u64(kb2, 352) in
  let _a10 = md_put_u64(kb2, 80,  v0 ^ ((v1 ^ -1) & v2)) in
  let _a11 = md_put_u64(kb2, 88,  v1 ^ ((v2 ^ -1) & v3)) in
  let _a12 = md_put_u64(kb2, 96,  v2 ^ ((v3 ^ -1) & v4)) in
  let _a13 = md_put_u64(kb2, 104, v3 ^ ((v4 ^ -1) & v0)) in
  let _a14 = md_put_u64(kb2, 112, v4 ^ ((v0 ^ -1) & v1)) in
  let w0 = buf_u64(kb2, 360) in let w1 = buf_u64(kb2, 368) in let w2 = buf_u64(kb2, 376) in let w3 = buf_u64(kb2, 384) in let w4 = buf_u64(kb2, 392) in
  let _a15 = md_put_u64(kb2, 120, w0 ^ ((w1 ^ -1) & w2)) in
  let _a16 = md_put_u64(kb2, 128, w1 ^ ((w2 ^ -1) & w3)) in
  let _a17 = md_put_u64(kb2, 136, w2 ^ ((w3 ^ -1) & w4)) in
  let _a18 = md_put_u64(kb2, 144, w3 ^ ((w4 ^ -1) & w0)) in
  let _a19 = md_put_u64(kb2, 152, w4 ^ ((w0 ^ -1) & w1)) in
  let y0 = buf_u64(kb2, 400) in let y1 = buf_u64(kb2, 408) in let y2 = buf_u64(kb2, 416) in let y3 = buf_u64(kb2, 424) in let y4 = buf_u64(kb2, 432) in
  let _a20 = md_put_u64(kb2, 160, y0 ^ ((y1 ^ -1) & y2)) in
  let _a21 = md_put_u64(kb2, 168, y1 ^ ((y2 ^ -1) & y3)) in
  let _a22 = md_put_u64(kb2, 176, y2 ^ ((y3 ^ -1) & y4)) in
  let _a23 = md_put_u64(kb2, 184, y3 ^ ((y4 ^ -1) & y0)) in
  let _a24 = md_put_u64(kb2, 192, y4 ^ ((y0 ^ -1) & y1)) in
  acc + ((_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7+_a8+_a9+_a10+_a11+_a12+_a13+_a14+_a15+_a16+_a17+_a18+_a19+_a20+_a21+_a22+_a23+_a24) & 0);

effect(mmap)
fn keccak_f1600(b:int) -> int = iterate(md_round_step, 24, 0, b);

// ---- Streaming Sponge (SHAKE128 rate=168, SHAKE256 rate=136, suffix=31) ----
effect(mmap)
fn md_zero_q_step(acc:int, i:int, b:int) -> int =
  let _z = md_put_u64(b, i * 8, 0) in acc + _z;

effect(mmap)
fn sp_reset(b:int, rate:int) -> int =
  let z0 = iterate(md_zero_q_step, 25, 0, b) in
  let _r = md_put32(b, 1792, rate) in
  let _p = md_put32(b, 1796, 0) in
  (z0 + _r + _p) & 0;

effect(mmap)
fn sp_abs_byte(b:int, v:int) -> int =
  let rate = md_get32(b, 1792) in
  let pos = md_get32(b, 1796) in
  let _x = md_sb(b, pos, md_u8(b, pos) ^ (v & 255)) in
  let np = pos + 1 in
  np == rate ? (let _f = keccak_f1600(b) in md_put32(b, 1796, 0)) : md_put32(b, 1796, np);

effect(mmap)
fn sp_abs_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) in
  let _a = sp_abs_byte(b, md_u8(b, src + i)) in
  acc + (_a & 0);

effect(mmap)
fn sp_abs_slice(b:int, src_off:int, len:int) -> int =
  let _s = md_put32(b, 1800, src_off) in
  iterate(sp_abs_step, len, _s & 0, b);

effect(mmap)
fn sp_fin(b:int, suffix:int) -> int =
  let rate = md_get32(b, 1792) in
  let pos = md_get32(b, 1796) in
  let _p0 = md_sb(b, pos, md_u8(b, pos) ^ suffix) in
  let _p1 = md_sb(b, rate - 1, md_u8(b, rate - 1) ^ 128) in
  let _f = keccak_f1600(b) in
  let _r = md_put32(b, 1796, 0) in
  (_p0 + _p1 + _f + _r) & 0;

effect(mmap)
fn sp_sq_byte(b:int) -> int =
  let rate = md_get32(b, 1792) in
  let pos = md_get32(b, 1796) in
  let v = md_u8(b, pos) in
  let np = pos + 1 in
  let _u = np == rate ? (let _f = keccak_f1600(b) in md_put32(b, 1796, 0)) : md_put32(b, 1796, np) in
  (v + (_u & 0)) & 255;

effect(mmap)
fn sp_sq_step(acc:int, i:int, b:int) -> int =
  let dst = md_get32(b, 1804) in
  let _s = md_sb(b, dst + i, sp_sq_byte(b)) in
  acc + (_s & 0);

effect(mmap)
fn sp_sq_slice(b:int, dst_off:int, len:int) -> int =
  let _d = md_put32(b, 1804, dst_off) in
  iterate(sp_sq_step, len, _d & 0, b);

// ---- Byte helpers ----
effect(mmap)
fn md_copy_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) in
  let dst = md_get32(b, 1804) in
  let _s = md_sb(b, dst + i, md_u8(b, src + i)) in
  acc + (_s & 0);

effect(mmap)
fn md_copy(b:int, src:int, dst:int, len:int) -> int =
  let _0 = md_put32(b, 1800, src) in
  let _1 = md_put32(b, 1804, dst) in
  iterate(md_copy_step, len, (_0 + _1) & 0, b);

effect(mmap)
fn md_eq_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) in
  let dst = md_get32(b, 1804) in
  acc | (md_u8(b, src + i) ^ md_u8(b, dst + i));

effect(mmap)
fn md_eq(b:int, a_off:int, b_off:int, len:int) -> int =
  let _0 = md_put32(b, 1800, a_off) in
  let _1 = md_put32(b, 1804, b_off) in
  iterate(md_eq_step, len, 0, b) == 0 ? 1 : 0;

// ---- Field math mod q = 8380417 ----
fn mod_q(x:int) -> int =
  let r = x - (x / 8380417) * 8380417 in
  r < 0 ? r + 8380417 : r;

fn mod_pm(r:int, alpha:int) -> int =
  let m = r - (r / alpha) * alpha in
  let m2 = m < 0 ? m + alpha : m in
  m2 > (alpha >> 1) ? m2 - alpha : m2;

fn inf_norm_c(x:int) -> int =
  let v = mod_q(x) in
  let neg = 8380417 - v in
  v < neg ? v : neg;

fn bitrev8(x:int) -> int =
  ((x & 1) << 7) | ((x & 2) << 5) | ((x & 4) << 3) | ((x & 8) << 1) |
  ((x & 16) >> 1) | ((x & 32) >> 3) | ((x & 64) >> 5) | ((x & 128) >> 7);

fn pow_mod_step(acc:int, bit:int, exp:int) -> int =
  let base = (acc >> 32) & 16777215 in
  let res = acc & 16777215 in
  let nres = ((exp >> bit) & 1) == 1 ? mod_q(res * base) : res in
  let nbase = mod_q(base * base) in
  (nbase << 32) | nres;

fn pow_mod_q(base:int, exp:int) -> int =
  iterate(pow_mod_step, 10, (mod_q(base) << 32) | 1, exp) & 16777215;

effect(mmap)
fn md_init_zetas_step(acc:int, i:int, b:int) -> int =
  let _0 = md_put32(b, 2048 + i * 4, pow_mod_q(1753, bitrev8(i))) in
  acc + (_0 & 0);

effect(mmap)
fn md_init_zetas(b:int) -> int =
  iterate(md_init_zetas_step, 256, 0, b);

effect(mmap) fn pg(b:int, poff:int, i:int) -> int = md_get32(b, poff + i * 4);
effect(mmap) fn ps(b:int, poff:int, i:int, v:int) -> int = md_put32(b, poff + i * 4, mod_q(v));

// ---- NTT / NTT^{-1} (FIPS 204) ----
effect(mmap)
fn ntt_bfly_step(acc:int, j_off:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let start = md_get32(b, 1812) in
  let len = md_get32(b, 1808) in
  let zeta = md_get32(b, 1820) in
  let j = start + j_off in
  let u = pg(b, poff, j) in
  let t = mod_q(zeta * pg(b, poff, j + len)) in
  let _0 = ps(b, poff, j, u + t) in
  let _1 = ps(b, poff, j + len, u - t + 8380417) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn ntt_grp_step(acc:int, grp:int, b:int) -> int =
  let len = md_get32(b, 1808) in
  let k = md_get32(b, 1816) + 1 in
  let _0 = md_put32(b, 1816, k) in
  let _1 = md_put32(b, 1812, grp * 2 * len) in
  let _2 = md_put32(b, 1820, md_get32(b, 2048 + k * 4)) in
  iterate(ntt_bfly_step, len, acc + ((_0 + _1 + _2) & 0), b);

effect(mmap)
fn ntt_stage(b:int, len:int, grps:int) -> int =
  let _l = md_put32(b, 1808, len) in
  iterate(ntt_grp_step, grps, _l & 0, b);

effect(mmap)
fn poly_ntt(b:int, poff:int) -> int =
  let _p = md_put32(b, 1824, poff) in
  let _k = md_put32(b, 1816, 0) in
  let _0 = ntt_stage(b, 128, 1) in
  let _1 = ntt_stage(b, 64, 2) in
  let _2 = ntt_stage(b, 32, 4) in
  let _3 = ntt_stage(b, 16, 8) in
  let _4 = ntt_stage(b, 8, 16) in
  let _5 = ntt_stage(b, 4, 32) in
  let _6 = ntt_stage(b, 2, 64) in
  let _7 = ntt_stage(b, 1, 128) in
  (_p+_k+_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn inv_bfly_step(acc:int, j_off:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let start = md_get32(b, 1812) in
  let len = md_get32(b, 1808) in
  let zeta = md_get32(b, 1820) in
  let j = start + j_off in
  let t = pg(b, poff, j) in
  let v = pg(b, poff, j + len) in
  let _0 = ps(b, poff, j, t + v) in
  let _1 = ps(b, poff, j + len, zeta * (t - v + 8380417)) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn inv_grp_step(acc:int, grp:int, b:int) -> int =
  let len = md_get32(b, 1808) in
  let k = md_get32(b, 1816) - 1 in
  let _0 = md_put32(b, 1816, k) in
  let _1 = md_put32(b, 1812, grp * 2 * len) in
  let _2 = md_put32(b, 1820, 8380417 - md_get32(b, 2048 + k * 4)) in
  iterate(inv_bfly_step, len, acc + ((_0 + _1 + _2) & 0), b);

effect(mmap)
fn inv_stage(b:int, len:int, grps:int) -> int =
  let _l = md_put32(b, 1808, len) in
  iterate(inv_grp_step, grps, _l & 0, b);

effect(mmap)
fn inv_scale_step(acc:int, i:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let _0 = ps(b, poff, i, pg(b, poff, i) * 8347681) in
  acc + (_0 & 0);

effect(mmap)
fn poly_inv_ntt(b:int, poff:int) -> int =
  let _p = md_put32(b, 1824, poff) in
  let _k = md_put32(b, 1816, 256) in
  let _0 = inv_stage(b, 1, 128) in
  let _1 = inv_stage(b, 2, 64) in
  let _2 = inv_stage(b, 4, 32) in
  let _3 = inv_stage(b, 8, 16) in
  let _4 = inv_stage(b, 16, 8) in
  let _5 = inv_stage(b, 32, 4) in
  let _6 = inv_stage(b, 64, 2) in
  let _7 = inv_stage(b, 128, 1) in
  iterate(inv_scale_step, 256, (_p+_k+_0+_1+_2+_3+_4+_5+_6+_7) & 0, b);

effect(mmap)
fn poly_zero_step(acc:int, i:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let _0 = md_put32(b, poff + i * 4, 0) in acc + (_0 & 0);

effect(mmap)
fn poly_zero(b:int, poff:int) -> int =
  let _p = md_put32(b, 1824, poff) in iterate(poly_zero_step, 256, _p & 0, b);

effect(mmap)
fn poly_copy(b:int, src:int, dst:int) -> int = md_copy(b, src, dst, 1024);

effect(mmap)
fn poly_mul_acc_step(acc:int, i:int, b:int) -> int =
  let a = md_get32(b, 1800) in let c = md_get32(b, 1804) in let d = md_get32(b, 1824) in
  let _0 = ps(b, d, i, pg(b, d, i) + mod_q(pg(b, a, i) * pg(b, c, i))) in
  acc + (_0 & 0);

effect(mmap)
fn poly_mul_acc(b:int, a:int, c:int, d:int) -> int =
  let _0 = md_put32(b, 1800, a) in let _1 = md_put32(b, 1804, c) in let _2 = md_put32(b, 1824, d) in
  iterate(poly_mul_acc_step, 256, (_0+_1+_2) & 0, b);

effect(mmap)
fn poly_mul_step(acc:int, i:int, b:int) -> int =
  let a = md_get32(b, 1800) in let c = md_get32(b, 1804) in let d = md_get32(b, 1824) in
  let _0 = ps(b, d, i, pg(b, a, i) * pg(b, c, i)) in
  acc + (_0 & 0);

effect(mmap)
fn poly_mul_ntt(b:int, a:int, c:int, d:int) -> int =
  let _0 = md_put32(b, 1800, a) in let _1 = md_put32(b, 1804, c) in let _2 = md_put32(b, 1824, d) in
  iterate(poly_mul_step, 256, (_0+_1+_2) & 0, b);

effect(mmap)
fn poly_add_step(acc:int, i:int, b:int) -> int =
  let a = md_get32(b, 1800) in let d = md_get32(b, 1824) in
  let _0 = ps(b, d, i, pg(b, d, i) + pg(b, a, i)) in acc + (_0 & 0);

effect(mmap)
fn poly_add_to(b:int, d:int, a:int) -> int =
  let _0 = md_put32(b, 1800, a) in let _1 = md_put32(b, 1824, d) in
  iterate(poly_add_step, 256, (_0+_1) & 0, b);

effect(mmap)
fn poly_sub_step(acc:int, i:int, b:int) -> int =
  let a = md_get32(b, 1800) in let d = md_get32(b, 1824) in
  let _0 = ps(b, d, i, pg(b, d, i) - pg(b, a, i) + 8380417) in acc + (_0 & 0);

effect(mmap)
fn poly_sub_from(b:int, d:int, a:int) -> int =
  let _0 = md_put32(b, 1800, a) in let _1 = md_put32(b, 1824, d) in
  iterate(poly_sub_step, 256, (_0+_1) & 0, b);

effect(mmap)
fn poly_inf_step(acc:int, i:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let v = inf_norm_c(pg(b, poff, i)) in
  v > acc ? v : acc;

effect(mmap)
fn poly_inf_norm(b:int, poff:int) -> int =
  let _p = md_put32(b, 1824, poff) in iterate(poly_inf_step, 256, 0, b);

// ---- Decompose / Power2Round / HighBits / LowBits / Hints (gamma2=261888) ----
fn p2r_r0(r:int) -> int = mod_pm(mod_q(r), 8192);
fn p2r_r1(r:int) -> int = (mod_q(r) - p2r_r0(r)) >> 13;

fn dec_r1(r:int) -> int =
  let rm = mod_q(r) in
  let r0 = mod_pm(rm, 523776) in
  (rm - r0) == 8380416 ? 0 : (rm - r0) / 523776;

fn dec_r0(r:int) -> int =
  let rm = mod_q(r) in
  let r0 = mod_pm(rm, 523776) in
  (rm - r0) == 8380416 ? r0 - 1 : r0;

fn make_hint(z:int, r:int) -> int =
  dec_r1(r) != dec_r1(r + z) ? 1 : 0;

fn use_hint(h:int, r:int) -> int =
  let r1 = dec_r1(r) in
  let r0 = dec_r0(r) in
  h == 0 ? r1 : (r0 > 0 ? ((r1 + 1) & 15) : ((r1 - 1) & 15));

// ---- RejNTTPoly (SHAKE128(rho || s || r)) ----
effect(mmap)
fn rej_ntt_step(acc:int, tr:int, b:int) -> int =
  let cnt = md_get32(b, 1828) in
  cnt >= 256 ? acc : (
    let o = 28672 + tr * 3 in
    let v = md_u8(b, o) | (md_u8(b, o + 1) << 8) | ((md_u8(b, o + 2) & 127) << 16) in
    v < 8380417 ? (
      let _w = ps(b, md_get32(b, 1824), cnt, v) in
      let _c = md_put32(b, 1828, cnt + 1) in
      acc + ((_w + _c) & 0)
    ) : acc
  );

effect(mmap)
fn rej_ntt_poly(b:int, rho_off:int, s_byte:int, r_byte:int, poff:int) -> int =
  let _0 = sp_reset(b, 168) in
  let _1 = sp_abs_slice(b, rho_off, 32) in
  let _2 = sp_abs_byte(b, s_byte) in
  let _3 = sp_abs_byte(b, r_byte) in
  let _4 = sp_fin(b, 31) in
  let _5 = sp_sq_slice(b, 28672, 1000) in
  let _6 = md_put32(b, 1824, poff) in
  let _7 = md_put32(b, 1828, 0) in
  iterate(rej_ntt_step, 333, (_0+_1+_2+_3+_4+_5+_6+_7) & 0, b);

// ---- RejBoundedPoly (eta=2, SHAKE256(rho_p || nonce_le16)) ----
effect(mmap)
fn rej_bnd_push(b:int, z:int) -> int =
  let cnt = md_get32(b, 1828) in
  (cnt < 256 && z < 15) ? (
    let zm = z - (z / 5) * 5 in
    let _w = ps(b, md_get32(b, 1824), cnt, 2 - zm + 8380417) in
    let _c = md_put32(b, 1828, cnt + 1) in
    (_w + _c) & 0
  ) : 0;

effect(mmap)
fn rej_bnd_step(acc:int, i:int, b:int) -> int =
  let bv = md_u8(b, 28672 + i) in
  let _0 = rej_bnd_push(b, bv & 15) in
  let _1 = rej_bnd_push(b, bv >> 4) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn rej_bounded_poly(b:int, rhop_off:int, nonce:int, poff:int) -> int =
  let _0 = sp_reset(b, 136) in
  let _1 = sp_abs_slice(b, rhop_off, 64) in
  let _2 = sp_abs_byte(b, nonce & 255) in
  let _3 = sp_abs_byte(b, (nonce >> 8) & 255) in
  let _4 = sp_fin(b, 31) in
  let _5 = sp_sq_slice(b, 28672, 512) in
  let _6 = md_put32(b, 1824, poff) in
  let _7 = md_put32(b, 1828, 0) in
  iterate(rej_bnd_step, 512, (_0+_1+_2+_3+_4+_5+_6+_7) & 0, b);

// ---- BitPack / BitUnpack ----
// s: 3 bits, offset=2 (8 coeffs -> 3 bytes, 32 groups = 96 B)
effect(mmap)
fn pack_s_step(acc:int, i:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let dst = md_get32(b, 1804) + i * 3 in
  let idx = i * 8 in
  let v0 = (2 - (pg(b, poff, idx) <= 2 ? pg(b, poff, idx) : pg(b, poff, idx) - 8380417)) & 7 in
  let v1 = (2 - (pg(b, poff, idx + 1) <= 2 ? pg(b, poff, idx + 1) : pg(b, poff, idx + 1) - 8380417)) & 7 in
  let v2 = (2 - (pg(b, poff, idx + 2) <= 2 ? pg(b, poff, idx + 2) : pg(b, poff, idx + 2) - 8380417)) & 7 in
  let v3 = (2 - (pg(b, poff, idx + 3) <= 2 ? pg(b, poff, idx + 3) : pg(b, poff, idx + 3) - 8380417)) & 7 in
  let v4 = (2 - (pg(b, poff, idx + 4) <= 2 ? pg(b, poff, idx + 4) : pg(b, poff, idx + 4) - 8380417)) & 7 in
  let v5 = (2 - (pg(b, poff, idx + 5) <= 2 ? pg(b, poff, idx + 5) : pg(b, poff, idx + 5) - 8380417)) & 7 in
  let v6 = (2 - (pg(b, poff, idx + 6) <= 2 ? pg(b, poff, idx + 6) : pg(b, poff, idx + 6) - 8380417)) & 7 in
  let v7 = (2 - (pg(b, poff, idx + 7) <= 2 ? pg(b, poff, idx + 7) : pg(b, poff, idx + 7) - 8380417)) & 7 in
  let w = v0 | (v1 << 3) | (v2 << 6) | (v3 << 9) | (v4 << 12) | (v5 << 15) | (v6 << 18) | (v7 << 21) in
  let _0 = md_sb(b, dst, w) in
  let _1 = md_sb(b, dst + 1, w >> 8) in
  let _2 = md_sb(b, dst + 2, w >> 16) in
  acc + ((_0 + _1 + _2) & 0);

effect(mmap)
fn bit_pack_s(b:int, poff:int, dst:int) -> int =
  let _0 = md_put32(b, 1824, poff) in let _1 = md_put32(b, 1804, dst) in
  iterate(pack_s_step, 32, (_0+_1) & 0, b);

effect(mmap)
fn unpack_s_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) + i * 3 in
  let poff = md_get32(b, 1824) in
  let idx = i * 8 in
  let w = md_u8(b, src) | (md_u8(b, src + 1) << 8) | (md_u8(b, src + 2) << 16) in
  let _0 = ps(b, poff, idx, 2 - (w & 7) + 8380417) in
  let _1 = ps(b, poff, idx + 1, 2 - ((w >> 3) & 7) + 8380417) in
  let _2 = ps(b, poff, idx + 2, 2 - ((w >> 6) & 7) + 8380417) in
  let _3 = ps(b, poff, idx + 3, 2 - ((w >> 9) & 7) + 8380417) in
  let _4 = ps(b, poff, idx + 4, 2 - ((w >> 12) & 7) + 8380417) in
  let _5 = ps(b, poff, idx + 5, 2 - ((w >> 15) & 7) + 8380417) in
  let _6 = ps(b, poff, idx + 6, 2 - ((w >> 18) & 7) + 8380417) in
  let _7 = ps(b, poff, idx + 7, 2 - ((w >> 21) & 7) + 8380417) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
fn bit_unpack_s(b:int, src:int, poff:int) -> int =
  let _0 = md_put32(b, 1800, src) in let _1 = md_put32(b, 1824, poff) in
  iterate(unpack_s_step, 32, (_0+_1) & 0, b);

// t1: 10 bits (4 coeffs -> 5 bytes, 64 groups = 320 B)
effect(mmap)
fn pack_t1_step(acc:int, i:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let dst = md_get32(b, 1804) + i * 5 in
  let idx = i * 4 in
  let c0 = pg(b, poff, idx) & 1023 in
  let c1 = pg(b, poff, idx + 1) & 1023 in
  let c2 = pg(b, poff, idx + 2) & 1023 in
  let c3 = pg(b, poff, idx + 3) & 1023 in
  let _0 = md_sb(b, dst, c0) in
  let _1 = md_sb(b, dst + 1, (c0 >> 8) | (c1 << 2)) in
  let _2 = md_sb(b, dst + 2, (c1 >> 6) | (c2 << 4)) in
  let _3 = md_sb(b, dst + 3, (c2 >> 4) | (c3 << 6)) in
  let _4 = md_sb(b, dst + 4, c3 >> 2) in
  acc + ((_0+_1+_2+_3+_4) & 0);

effect(mmap)
fn bit_pack_t1(b:int, poff:int, dst:int) -> int =
  let _0 = md_put32(b, 1824, poff) in let _1 = md_put32(b, 1804, dst) in
  iterate(pack_t1_step, 64, (_0+_1) & 0, b);

effect(mmap)
fn unpack_t1_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) + i * 5 in
  let poff = md_get32(b, 1824) in
  let idx = i * 4 in
  let s0 = md_u8(b, src) in let s1 = md_u8(b, src + 1) in
  let s2 = md_u8(b, src + 2) in let s3 = md_u8(b, src + 3) in let s4 = md_u8(b, src + 4) in
  let _0 = ps(b, poff, idx, (s0 | (s1 << 8)) & 1023) in
  let _1 = ps(b, poff, idx + 1, ((s1 >> 2) | (s2 << 6)) & 1023) in
  let _2 = ps(b, poff, idx + 2, ((s2 >> 4) | (s3 << 4)) & 1023) in
  let _3 = ps(b, poff, idx + 3, ((s3 >> 6) | (s4 << 2)) & 1023) in
  acc + ((_0+_1+_2+_3) & 0);

effect(mmap)
fn bit_unpack_t1(b:int, src:int, poff:int) -> int =
  let _0 = md_put32(b, 1800, src) in let _1 = md_put32(b, 1824, poff) in
  iterate(unpack_t1_step, 64, (_0+_1) & 0, b);

// t0: 13 bits, offset=4096 (8 coeffs -> 13 bytes, 32 groups = 416 B)
fn t0_val(x:int) -> int = 4096 - (x <= 4096 ? x : x - 8380417);

effect(mmap)
fn pack_t0_step(acc:int, i:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let dst = md_get32(b, 1804) + i * 13 in
  let idx = i * 8 in
  let c0 = t0_val(pg(b, poff, idx)) & 8191 in
  let c1 = t0_val(pg(b, poff, idx + 1)) & 8191 in
  let c2 = t0_val(pg(b, poff, idx + 2)) & 8191 in
  let c3 = t0_val(pg(b, poff, idx + 3)) & 8191 in
  let c4 = t0_val(pg(b, poff, idx + 4)) & 8191 in
  let c5 = t0_val(pg(b, poff, idx + 5)) & 8191 in
  let c6 = t0_val(pg(b, poff, idx + 6)) & 8191 in
  let c7 = t0_val(pg(b, poff, idx + 7)) & 8191 in
  let _0  = md_sb(b, dst, c0) in
  let _1  = md_sb(b, dst + 1, (c0 >> 8) | (c1 << 5)) in
  let _2  = md_sb(b, dst + 2, c1 >> 3) in
  let _3  = md_sb(b, dst + 3, (c1 >> 11) | (c2 << 2)) in
  let _4  = md_sb(b, dst + 4, (c2 >> 6) | (c3 << 7)) in
  let _5  = md_sb(b, dst + 5, c3 >> 1) in
  let _6  = md_sb(b, dst + 6, (c3 >> 9) | (c4 << 4)) in
  let _7  = md_sb(b, dst + 7, c4 >> 4) in
  let _8  = md_sb(b, dst + 8, (c4 >> 12) | (c5 << 1)) in
  let _9  = md_sb(b, dst + 9, (c5 >> 7) | (c6 << 6)) in
  let _10 = md_sb(b, dst + 10, c6 >> 2) in
  let _11 = md_sb(b, dst + 11, (c6 >> 10) | (c7 << 3)) in
  let _12 = md_sb(b, dst + 12, c7 >> 5) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12) & 0);

effect(mmap)
fn bit_pack_t0(b:int, poff:int, dst:int) -> int =
  let _0 = md_put32(b, 1824, poff) in let _1 = md_put32(b, 1804, dst) in
  iterate(pack_t0_step, 32, (_0+_1) & 0, b);

effect(mmap)
fn unpack_t0_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) + i * 13 in
  let poff = md_get32(b, 1824) in
  let idx = i * 8 in
  let s0 = md_u8(b, src) in let s1 = md_u8(b, src + 1) in let s2 = md_u8(b, src + 2) in
  let s3 = md_u8(b, src + 3) in let s4 = md_u8(b, src + 4) in let s5 = md_u8(b, src + 5) in
  let s6 = md_u8(b, src + 6) in let s7 = md_u8(b, src + 7) in let s8 = md_u8(b, src + 8) in
  let s9 = md_u8(b, src + 9) in let s10 = md_u8(b, src + 10) in let s11 = md_u8(b, src + 11) in
  let s12 = md_u8(b, src + 12) in
  let c0 = (s0 | (s1 << 8)) & 8191 in
  let c1 = ((s1 >> 5) | (s2 << 3) | (s3 << 11)) & 8191 in
  let c2 = ((s3 >> 2) | (s4 << 6)) & 8191 in
  let c3 = ((s4 >> 7) | (s5 << 1) | (s6 << 9)) & 8191 in
  let c4 = ((s6 >> 4) | (s7 << 4) | (s8 << 12)) & 8191 in
  let c5 = ((s8 >> 1) | (s9 << 7)) & 8191 in
  let c6 = ((s9 >> 6) | (s10 << 2) | (s11 << 10)) & 8191 in
  let c7 = ((s11 >> 3) | (s12 << 5)) & 8191 in
  let _0 = ps(b, poff, idx, 4096 - c0 + 8380417) in
  let _1 = ps(b, poff, idx + 1, 4096 - c1 + 8380417) in
  let _2 = ps(b, poff, idx + 2, 4096 - c2 + 8380417) in
  let _3 = ps(b, poff, idx + 3, 4096 - c3 + 8380417) in
  let _4 = ps(b, poff, idx + 4, 4096 - c4 + 8380417) in
  let _5 = ps(b, poff, idx + 5, 4096 - c5 + 8380417) in
  let _6 = ps(b, poff, idx + 6, 4096 - c6 + 8380417) in
  let _7 = ps(b, poff, idx + 7, 4096 - c7 + 8380417) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
fn bit_unpack_t0(b:int, src:int, poff:int) -> int =
  let _0 = md_put32(b, 1800, src) in let _1 = md_put32(b, 1824, poff) in
  iterate(unpack_t0_step, 32, (_0+_1) & 0, b);

// z: 20 bits, offset=524288 (2 coeffs -> 5 bytes, 128 groups = 640 B)
fn z_val(x:int) -> int = 524288 - (x <= 524288 ? x : x - 8380417);

effect(mmap)
fn pack_z_step(acc:int, i:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let dst = md_get32(b, 1804) + i * 5 in
  let idx = i * 2 in
  let c0 = z_val(pg(b, poff, idx)) & 1048575 in
  let c1 = z_val(pg(b, poff, idx + 1)) & 1048575 in
  let _0 = md_sb(b, dst, c0) in
  let _1 = md_sb(b, dst + 1, c0 >> 8) in
  let _2 = md_sb(b, dst + 2, ((c0 >> 16) & 15) | ((c1 & 15) << 4)) in
  let _3 = md_sb(b, dst + 3, c1 >> 4) in
  let _4 = md_sb(b, dst + 4, c1 >> 12) in
  acc + ((_0+_1+_2+_3+_4) & 0);

effect(mmap)
fn bit_pack_z(b:int, poff:int, dst:int) -> int =
  let _0 = md_put32(b, 1824, poff) in let _1 = md_put32(b, 1804, dst) in
  iterate(pack_z_step, 128, (_0+_1) & 0, b);

effect(mmap)
fn unpack_z_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) + i * 5 in
  let poff = md_get32(b, 1824) in
  let idx = i * 2 in
  let s0 = md_u8(b, src) in let s1 = md_u8(b, src + 1) in let s2 = md_u8(b, src + 2) in
  let s3 = md_u8(b, src + 3) in let s4 = md_u8(b, src + 4) in
  let c0 = s0 | (s1 << 8) | ((s2 & 15) << 16) in
  let c1 = (s2 >> 4) | (s3 << 4) | (s4 << 12) in
  let _0 = ps(b, poff, idx, 524288 - c0 + 8380417) in
  let _1 = ps(b, poff, idx + 1, 524288 - c1 + 8380417) in
  acc + ((_0+_1) & 0);

effect(mmap)
fn bit_unpack_z(b:int, src:int, poff:int) -> int =
  let _0 = md_put32(b, 1800, src) in let _1 = md_put32(b, 1824, poff) in
  iterate(unpack_z_step, 128, (_0+_1) & 0, b);

// w1: 4 bits (2 coeffs -> 1 byte, 128 groups = 128 B)
effect(mmap)
fn pack_w1_hb_step(acc:int, i:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let dst = md_get32(b, 1804) + i in
  let c0 = dec_r1(pg(b, poff, i * 2)) & 15 in
  let c1 = dec_r1(pg(b, poff, i * 2 + 1)) & 15 in
  let _0 = md_sb(b, dst, c0 | (c1 << 4)) in acc + (_0 & 0);

effect(mmap)
fn pack_w1_hb(b:int, poff:int, dst:int) -> int =
  let _0 = md_put32(b, 1824, poff) in let _1 = md_put32(b, 1804, dst) in
  iterate(pack_w1_hb_step, 128, (_0+_1) & 0, b);

// ---- SampleInBall (tau=60, c_tilde=64 B) ----
effect(mmap)
fn sib_find_j_step(acc:int, step:int, b:int) -> int =
  acc != 999 ? acc : (
    let pos = md_get32(b, 1860) in
    let j = md_u8(b, 28672 + pos) in
    let _p = md_put32(b, 1860, pos + 1) in
    let lim = md_get32(b, 1904) in
    j <= lim ? j : 999
  );

effect(mmap)
fn sib_step(acc:int, step:int, b:int) -> int =
  let i = 196 + step in
  let _l = md_put32(b, 1904, i) in
  let j = iterate(sib_find_j_step, 504, 999, b) in
  let sign_bit = (step < 32 ? (md_get32(b, 1864) >> step) : (md_get32(b, 1868) >> (step - 32))) & 1 in
  let _ci = ps(b, 114688, i, pg(b, 114688, j)) in
  let _cj = ps(b, 114688, j, sign_bit == 0 ? 1 : 8380416) in
  acc + ((_l + _ci + _cj) & 0);

effect(mmap)
fn sample_in_ball(b:int, ctilde_off:int) -> int =
  let _0 = sp_reset(b, 136) in
  let _1 = sp_abs_slice(b, ctilde_off, 64) in
  let _2 = sp_fin(b, 31) in
  let _3 = sp_sq_slice(b, 28672, 512) in
  let _4 = md_put32(b, 1864, md_get32(b, 28672)) in
  let _5 = md_put32(b, 1868, md_get32(b, 28676)) in
  let _6 = md_put32(b, 1860, 8) in
  let _z = poly_zero(b, 114688) in
  iterate(sib_step, 60, (_0+_1+_2+_3+_4+_5+_6+_z) & 0, b);

// ---- HintBitPack / HintBitUnpack (omega=75, k=8 -> 83 B) ----
effect(mmap)
fn hpack_j_step(acc:int, j:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let hv = md_u8(b, 119808 + i * 256 + j) in
  hv != 0 ? (
    let idx = md_get32(b, 1872) in
    let dst = md_get32(b, 1804) in
    let _w = md_sb(b, dst + idx, j) in
    let _c = md_put32(b, 1872, idx + 1) in
    acc + ((_w + _c) & 0)
  ) : acc;

effect(mmap)
fn hpack_i_step(acc:int, i:int, b:int) -> int =
  let _i = md_put32(b, 1836, i) in
  let _s = iterate(hpack_j_step, 256, acc + (_i & 0), b) in
  let dst = md_get32(b, 1804) in
  let _w = md_sb(b, dst + 75 + i, md_get32(b, 1872)) in
  _s + (_w & 0);

effect(mmap)
fn hint_bit_pack(b:int, dst:int) -> int =
  let _d = md_put32(b, 1804, dst) in
  let _idx = md_put32(b, 1872, 0) in
  let _z = md_put32(b, 1800, 0) in
  let _clr = iterate(hclr_step, 83, (_d+_idx+_z) & 0, b) in
  iterate(hpack_i_step, 8, _clr & 0, b);

effect(mmap)
fn hclr_step(acc:int, i:int, b:int) -> int =
  let _w = md_sb(b, md_get32(b, 1804) + i, 0) in acc + (_w & 0);

effect(mmap)
fn hunp_zero_step(acc:int, i:int, b:int) -> int =
  let _w = md_sb(b, 122880 + i, 0) in acc + (_w & 0);

effect(mmap)
fn hunp_i_step(acc:int, i:int, b:int) -> int =
  md_get32(b, 1856) != 0 ? acc : (
    let src = md_get32(b, 1800) in
    let idx = md_get32(b, 1872) in
    let lim = md_u8(b, src + 75 + i) in
    (lim < idx || lim > 75) ? md_put32(b, 1856, 1) : (
      let _f = md_put32(b, 1880, idx) in
      let _l = md_put32(b, 1876, lim) in
      let _i = md_put32(b, 1836, i) in
      let _s = iterate(hunp_idx_step, 75, acc + ((_f+_l+_i) & 0), b) in
      let _u = md_put32(b, 1872, lim) in
      _s + (_u & 0)
    )
  );

effect(mmap)
fn hunp_idx_step(acc:int, step:int, b:int) -> int =
  md_get32(b, 1856) != 0 ? acc : (
    let first = md_get32(b, 1880) in
    let idx = first + step in
    let lim = md_get32(b, 1876) in
    idx >= lim ? acc : (
      let src = md_get32(b, 1800) in
      let v = md_u8(b, src + idx) in
      (idx > first && v <= md_u8(b, src + idx - 1)) ? md_put32(b, 1856, 1) : (
        let i = md_get32(b, 1836) in
        let _w = md_sb(b, 122880 + i * 256 + v, 1) in
        acc + (_w & 0)
      )
    )
  );

effect(mmap)
fn hunp_tail_step(acc:int, step:int, b:int) -> int =
  let idx = md_get32(b, 1872) + step in
  idx >= 75 ? acc : (md_u8(b, md_get32(b, 1800) + idx) != 0 ? md_put32(b, 1856, 1) : acc);

// Returns 0 on valid hint, 1 on malformed hint
effect(mmap)
fn hint_bit_unpack(b:int, src:int) -> int =
  let _0 = md_put32(b, 1800, src) in
  let _1 = md_put32(b, 1872, 0) in
  let _2 = md_put32(b, 1856, 0) in
  let _z = iterate(hunp_zero_step, 2048, (_0+_1+_2) & 0, b) in
  let _p = iterate(hunp_i_step, 8, _z & 0, b) in
  let _t = iterate(hunp_tail_step, 75, _p & 0, b) in
  md_get32(b, 1856);

// ---- ML-DSA-87 KeyGen_internal(xi_off, pk_dst, sk_dst) ----
effect(mmap)
fn kg_s1_step(acc:int, r:int, b:int) -> int =
  let _0 = rej_bounded_poly(b, 1152, r, 32768 + r * 1024) in
  let _1 = poly_copy(b, 32768 + r * 1024, 131072 + r * 1024) in
  let _2 = poly_ntt(b, 131072 + r * 1024) in
  acc + ((_0+_1+_2) & 0);

effect(mmap)
fn kg_s2_step(acc:int, r:int, b:int) -> int =
  let _0 = rej_bounded_poly(b, 1152, 7 + r, 40960 + r * 1024) in
  acc + (_0 & 0);

effect(mmap)
fn kg_aj_step(acc:int, j:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let _a = rej_ntt_poly(b, 1120, j, i, 116736) in
  let _m = poly_mul_acc(b, 116736, 131072 + j * 1024, 117760) in
  acc + ((_a+_m) & 0);

effect(mmap)
fn kg_p2r_step(acc:int, c:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let v = pg(b, 117760, c) in
  let _1 = ps(b, 57344 + i * 1024, c, p2r_r1(v)) in
  let _0 = ps(b, 49152 + i * 1024, c, p2r_r0(v) + 8380417) in
  acc + ((_1+_0) & 0);

effect(mmap)
fn kg_row_step(acc:int, i:int, b:int) -> int =
  let _i = md_put32(b, 1836, i) in
  let _z = poly_zero(b, 117760) in
  let _s = iterate(kg_aj_step, 7, (_i+_z) & 0, b) in
  let _inv = poly_inv_ntt(b, 117760) in
  let _add = poly_add_to(b, 117760, 40960 + i * 1024) in
  let _pr = iterate(kg_p2r_step, 256, (_s+_inv+_add) & 0, b) in
  let _pt1 = bit_pack_t1(b, 57344 + i * 1024, md_get32(b, 1884) + 32 + i * 320) in
  acc + ((_pr+_pt1) & 0);

effect(mmap)
fn kg_pack_s1_step(acc:int, r:int, b:int) -> int =
  acc + (bit_pack_s(b, 32768 + r * 1024, md_get32(b, 1908) + 128 + r * 96) & 0);

effect(mmap)
fn kg_pack_s2_step(acc:int, r:int, b:int) -> int =
  acc + (bit_pack_s(b, 40960 + r * 1024, md_get32(b, 1908) + 800 + r * 96) & 0);

effect(mmap)
fn kg_pack_t0_step(acc:int, r:int, b:int) -> int =
  acc + (bit_pack_t0(b, 49152 + r * 1024, md_get32(b, 1908) + 1568 + r * 416) & 0);

effect(mmap)
fn mldsa87_keygen(b:int, xi_off:int, pk_dst:int, sk_dst:int) -> int =
  let _pkp = md_put32(b, 1884, pk_dst) in
  let _0 = sp_reset(b, 136) in
  let _1 = sp_abs_slice(b, xi_off, 32) in
  let _2 = sp_abs_byte(b, 8) in
  let _3 = sp_abs_byte(b, 7) in
  let _4 = sp_fin(b, 31) in
  let _5 = sp_sq_slice(b, 1600, 128) in
  let _cr = md_copy(b, 1600, 1120, 32) in
  let _crp = md_copy(b, 1632, 1152, 64) in
  let _ck = md_copy(b, 1696, 1216, 32) in
  let _s1 = iterate(kg_s1_step, 7, 0, b) in
  let _s2 = iterate(kg_s2_step, 8, 0, b) in
  let _rows = iterate(kg_row_step, 8, 0, b) in
  let _pkr = md_copy(b, 1120, pk_dst, 32) in
  // tr = SHAKE256(pk, 64)
  let _t0 = sp_reset(b, 136) in
  let _t1 = sp_abs_slice(b, pk_dst, 2592) in
  let _t2 = sp_fin(b, 31) in
  let _t3 = sp_sq_slice(b, 1248, 64) in
  // sk = rho || key || tr || pack(s1) || pack(s2) || pack(t0)
  let _sk0 = md_copy(b, 1120, sk_dst, 32) in
  let _sk1 = md_copy(b, 1216, sk_dst + 32, 32) in
  let _sk2 = md_copy(b, 1248, sk_dst + 64, 64) in
  let _skp = md_put32(b, 1908, sk_dst) in
  let _ps1 = iterate(kg_pack_s1_step, 7, 0, b) in
  let _skp2 = 0 in
  let _ps2 = iterate(kg_pack_s2_step, 8, 0, b) in
  let _skp3 = 0 in
  let _pt0 = iterate(kg_pack_t0_step, 8, 0, b) in
  (_pkp+_0+_1+_2+_3+_4+_5+_cr+_crp+_ck+_s1+_s2+_rows+_pkr+_t0+_t1+_t2+_t3+_sk0+_sk1+_sk2+_skp+_ps1+_skp2+_ps2+_skp3+_pt0) & 0;

// ---- ML-DSA-87 Sign_internal(sk_off, msg_off, msg_len, sig_dst) ----
effect(mmap)
fn sg_unp_s1_step(acc:int, r:int, b:int) -> int =
  let sk = md_get32(b, 1908) in
  let p = 131072 + r * 1024 in
  let _0 = bit_unpack_s(b, sk + 128 + r * 96, p) in
  let _1 = poly_ntt(b, p) in acc + ((_0+_1) & 0);

effect(mmap)
fn sg_unp_s2_step(acc:int, r:int, b:int) -> int =
  let sk = md_get32(b, 1908) in
  let p = 139264 + r * 1024 in
  let _0 = bit_unpack_s(b, sk + 800 + r * 96, p) in
  let _1 = poly_ntt(b, p) in acc + ((_0+_1) & 0);

effect(mmap)
fn sg_unp_t0_step(acc:int, r:int, b:int) -> int =
  let sk = md_get32(b, 1908) in
  let p = 147456 + r * 1024 in
  let _0 = bit_unpack_t0(b, sk + 1568 + r * 416, p) in
  let _1 = poly_ntt(b, p) in acc + ((_0+_1) & 0);

effect(mmap)
fn sg_exp_y_step(acc:int, r:int, b:int) -> int =
  let mu_r = md_get32(b, 1844) + r in
  let _0 = sp_reset(b, 136) in
  let _1 = sp_abs_slice(b, 1376, 64) in
  let _2 = sp_abs_byte(b, mu_r & 255) in
  let _3 = sp_abs_byte(b, (mu_r >> 8) & 255) in
  let _4 = sp_fin(b, 31) in
  let _5 = sp_sq_slice(b, 28672, 640) in
  let _6 = bit_unpack_z(b, 28672, 65536 + r * 1024) in
  let _7 = poly_copy(b, 65536 + r * 1024, 73728 + r * 1024) in
  let _8 = poly_ntt(b, 73728 + r * 1024) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7+_8) & 0);

effect(mmap)
fn sg_wj_step(acc:int, j:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let _a = rej_ntt_poly(b, 1120, j, i, 116736) in
  let _m = poly_mul_acc(b, 116736, 73728 + j * 1024, 81920 + i * 1024) in
  acc + ((_a+_m) & 0);

effect(mmap)
fn sg_w_row_step(acc:int, i:int, b:int) -> int =
  let _i = md_put32(b, 1836, i) in
  let w_off = 81920 + i * 1024 in
  let _z = poly_zero(b, w_off) in
  let _s = iterate(sg_wj_step, 7, (_i+_z) & 0, b) in
  let _inv = poly_inv_ntt(b, w_off) in
  let _pw = pack_w1_hb(b, w_off, 26624 + i * 128) in
  acc + ((_s+_inv+_pw) & 0);

effect(mmap)
fn sg_z_step(acc:int, r:int, b:int) -> int =
  let z_off = 90112 + r * 1024 in
  let _m = poly_mul_ntt(b, 115712, 131072 + r * 1024, z_off) in
  let _inv = poly_inv_ntt(b, z_off) in
  let _add = poly_add_to(b, z_off, 65536 + r * 1024) in
  let nrm = poly_inf_norm(b, z_off) in
  let _bf = nrm >= 524168 ? md_put32(b, 1856, 1) : 0 in
  acc + ((_m+_inv+_add+_bf) & 0);

effect(mmap)
fn sg_r0_step(acc:int, i:int, b:int) -> int =
  let r0_off = 98304 + i * 1024 in
  let _m = poly_mul_ntt(b, 115712, 139264 + i * 1024, r0_off) in
  let _inv = poly_inv_ntt(b, r0_off) in
  let _cp = poly_copy(b, 81920 + i * 1024, 118784) in
  let _sub = poly_sub_from(b, 118784, r0_off) in
  let _st = poly_copy(b, 118784, r0_off) in
  let _chk = iterate(sg_r0_chk_step, 256, 0, b) in
  let _bf = _chk != 0 ? md_put32(b, 1856, 1) : 0 in
  acc + ((_m+_inv+_cp+_sub+_st+_bf) & 0);

effect(mmap)
fn sg_r0_chk_step(acc:int, c:int, b:int) -> int =
  let lb = dec_r0(pg(b, 118784, c)) in
  let ab = lb < 0 ? -lb : lb in
  ab >= 261768 ? 1 : acc;

effect(mmap)
fn sg_ct0_step(acc:int, i:int, b:int) -> int =
  let ct0_off = 106496 + i * 1024 in
  let _m = poly_mul_ntt(b, 115712, 147456 + i * 1024, ct0_off) in
  let _inv = poly_inv_ntt(b, ct0_off) in
  let _bf = poly_inf_norm(b, ct0_off) >= 261888 ? md_put32(b, 1856, 1) : 0 in
  acc + ((_m+_inv+_bf) & 0);

effect(mmap)
fn sg_hint_c_step(acc:int, c:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let ct0 = pg(b, 106496 + i * 1024, c) in
  let r0 = pg(b, 98304 + i * 1024, c) in
  let hb = make_hint(8380417 - ct0, r0 + ct0) in
  let _w = md_sb(b, 119808 + i * 256 + c, hb) in
  acc + hb + (_w & 0);

effect(mmap)
fn sg_hint_i_step(acc:int, i:int, b:int) -> int =
  let _i = md_put32(b, 1836, i) in
  iterate(sg_hint_c_step, 256, acc + (_i & 0), b);

effect(mmap)
fn sg_pack_z_step(acc:int, r:int, b:int) -> int =
  acc + (bit_pack_z(b, 90112 + r * 1024, md_get32(b, 1896) + 64 + r * 640) & 0);

effect(mmap)
fn sg_loop_step(acc:int, iter:int, b:int) -> int =
  md_get32(b, 1848) != 0 ? acc : (
    let _y = iterate(sg_exp_y_step, 7, 0, b) in
    let _k = md_put32(b, 1844, md_get32(b, 1844) + 7) in
    let _w = iterate(sg_w_row_step, 8, 0, b) in
    // c_tilde = SHAKE256(mu || w1_bytes, 64)
    let _c0 = sp_reset(b, 136) in
    let _c1 = sp_abs_slice(b, 1312, 64) in
    let _c2 = sp_abs_slice(b, 26624, 1024) in
    let _c3 = sp_fin(b, 31) in
    let _c4 = sp_sq_slice(b, 1472, 64) in
    let _sb = sample_in_ball(b, 1472) in
    let _ch0 = poly_copy(b, 114688, 115712) in
    let _ch1 = poly_ntt(b, 115712) in
    let _bf0 = md_put32(b, 1856, 0) in
    let _zs = iterate(sg_z_step, 7, 0, b) in
    md_get32(b, 1856) != 0 ? acc : (
      let _r0s = iterate(sg_r0_step, 8, 0, b) in
      md_get32(b, 1856) != 0 ? acc : (
        let _ct0s = iterate(sg_ct0_step, 8, 0, b) in
        md_get32(b, 1856) != 0 ? acc : (
          let hcnt = iterate(sg_hint_i_step, 8, 0, b) in
          hcnt > 75 ? acc : (
            let sig = md_get32(b, 1896) in
            let _sc = md_copy(b, 1472, sig, 64) in
            let _pz = iterate(sg_pack_z_step, 7, 0, b) in
            let _ph = hint_bit_pack(b, sig + 4544) in
            let _dn = md_put32(b, 1848, 1) in
            acc + ((_sc+_pz+_ph+_dn) & 0)
          )
        )
      )
    )
  );

effect(mmap)
fn mldsa87_sign(b:int, sk_off:int, msg_off:int, msg_len:int, sig_dst:int) -> int =
  let _sp = md_put32(b, 1896, sig_dst) in
  let _cr = md_copy(b, sk_off, 1120, 32) in
  let _ck = md_copy(b, sk_off + 32, 1216, 32) in
  let _ct = md_copy(b, sk_off + 64, 1248, 64) in
  let _skp = md_put32(b, 1908, sk_off) in
  let _u1 = iterate(sg_unp_s1_step, 7, 0, b) in
  let _u2 = iterate(sg_unp_s2_step, 8, 0, b) in
  let _u3 = iterate(sg_unp_t0_step, 8, 0, b) in
  // mu = SHAKE256(tr || msg, 64)
  let _m0 = sp_reset(b, 136) in
  let _m1 = sp_abs_slice(b, 1248, 64) in
  let _m2 = sp_abs_slice(b, msg_off, msg_len) in
  let _m3 = sp_fin(b, 31) in
  let _m4 = sp_sq_slice(b, 1312, 64) in
  // rho_pp = SHAKE256(key || rnd(32 zero) || mu, 64)
  let _r0 = sp_reset(b, 136) in
  let _r1 = sp_abs_slice(b, 1216, 32) in
  let _r2 = sp_abs_slice(b, 1440, 32) in
  let _r3 = sp_abs_slice(b, 1312, 64) in
  let _r4 = sp_fin(b, 31) in
  let _r5 = sp_sq_slice(b, 1376, 64) in
  let _kp = md_put32(b, 1844, 0) in
  let _dn = md_put32(b, 1848, 0) in
  let _lp = iterate(sg_loop_step, 32, 0, b) in
  md_get32(b, 1848) == 1 ? 0 : 91;

// ---- ML-DSA-87 Verify_internal(pk_off, msg_off, msg_len, sig_off, sig_len) -> 1 valid / 0 fail ----
effect(mmap)
fn vf_unp_t1_step(acc:int, i:int, b:int) -> int =
  let pk = md_get32(b, 1884) in
  acc + (bit_unpack_t1(b, pk + 32 + i * 320, 57344 + i * 1024) & 0);

effect(mmap)
fn vf_unp_z_step(acc:int, r:int, b:int) -> int =
  let sig = md_get32(b, 1896) in
  let p = 90112 + r * 1024 in
  let _0 = bit_unpack_z(b, sig + 64 + r * 640, p) in
  let _bf = poly_inf_norm(b, p) >= 524168 ? md_put32(b, 1856, 1) : 0 in
  let _nt = poly_ntt(b, p) in
  acc + ((_0+_bf+_nt) & 0);

effect(mmap)
fn vf_aj_step(acc:int, j:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let _a = rej_ntt_poly(b, 1120, j, i, 116736) in
  let _m = poly_mul_acc(b, 116736, 90112 + j * 1024, 117760) in
  acc + ((_a+_m) & 0);

effect(mmap)
fn vf_t1sh_step(acc:int, c:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let _0 = ps(b, 118784, c, pg(b, 57344 + i * 1024, c) << 13) in
  acc + (_0 & 0);

effect(mmap)
fn vf_uh_step(acc:int, c:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let c0 = use_hint(md_u8(b, 122880 + i * 256 + (c * 2)), pg(b, 117760, c * 2)) & 15 in
  let c1 = use_hint(md_u8(b, 122880 + i * 256 + (c * 2 + 1)), pg(b, 117760, c * 2 + 1)) & 15 in
  let _0 = md_sb(b, 26624 + i * 128 + c, c0 | (c1 << 4)) in
  acc + (_0 & 0);

effect(mmap)
fn vf_row_step(acc:int, i:int, b:int) -> int =
  let _i = md_put32(b, 1836, i) in
  let _z = poly_zero(b, 117760) in
  let _s = iterate(vf_aj_step, 7, (_i+_z) & 0, b) in
  let _sh = iterate(vf_t1sh_step, 256, 0, b) in
  let _nt = poly_ntt(b, 118784) in
  let _ct = poly_mul_ntt(b, 115712, 118784, 116736) in
  let _sub = poly_sub_from(b, 117760, 116736) in
  let _inv = poly_inv_ntt(b, 117760) in
  let _uh = iterate(vf_uh_step, 128, 0, b) in
  acc + ((_s+_sh+_nt+_ct+_sub+_inv+_uh) & 0);

effect(mmap)
fn mldsa87_verify(b:int, pk_off:int, msg_off:int, msg_len:int, sig_off:int, sig_len:int) -> int =
  sig_len != 4627 ? 0 : (
    let _pkp = md_put32(b, 1884, pk_off) in
    let _sgp = md_put32(b, 1896, sig_off) in
    let _bf0 = md_put32(b, 1856, 0) in
    let hbad = hint_bit_unpack(b, sig_off + 4544) in
    hbad != 0 ? 0 : (
      let _zs = iterate(vf_unp_z_step, 7, 0, b) in
      md_get32(b, 1856) != 0 ? 0 : (
        let _cr = md_copy(b, pk_off, 1120, 32) in
        let _t1 = iterate(vf_unp_t1_step, 8, 0, b) in
        // tr = SHAKE256(pk, 64)
        let _tr0 = sp_reset(b, 136) in
        let _tr1 = sp_abs_slice(b, pk_off, 2592) in
        let _tr2 = sp_fin(b, 31) in
        let _tr3 = sp_sq_slice(b, 1248, 64) in
        // mu = SHAKE256(tr || msg, 64)
        let _m0 = sp_reset(b, 136) in
        let _m1 = sp_abs_slice(b, 1248, 64) in
        let _m2 = sp_abs_slice(b, msg_off, msg_len) in
        let _m3 = sp_fin(b, 31) in
        let _m4 = sp_sq_slice(b, 1312, 64) in
        let _sb = sample_in_ball(b, sig_off) in
        let _ch0 = poly_copy(b, 114688, 115712) in
        let _ch1 = poly_ntt(b, 115712) in
        let _rows = iterate(vf_row_step, 8, 0, b) in
        // c_tilde' = SHAKE256(mu || w1_bytes, 64)
        let _c0 = sp_reset(b, 136) in
        let _c1 = sp_abs_slice(b, 1312, 64) in
        let _c2 = sp_abs_slice(b, 26624, 1024) in
        let _c3 = sp_fin(b, 31) in
        let _c4 = sp_sq_slice(b, 1728, 64) in
        md_eq(b, 1728, sig_off, 64)
      )
    )
  );

// ---- Test vectors & entry point ----
effect(mmap)
fn md_e8(b:int, o:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> int =
  let _0 = md_sb(b, o, v0) in let _1 = md_sb(b, o + 1, v1) in
  let _2 = md_sb(b, o + 2, v2) in let _3 = md_sb(b, o + 3, v3) in
  let _4 = md_sb(b, o + 4, v4) in let _5 = md_sb(b, o + 5, v5) in
  let _6 = md_sb(b, o + 6, v6) in let _7 = md_sb(b, o + 7, v7) in
  o + 8 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
fn md_init_xi_step(acc:int, i:int, b:int) -> int =
  let _0 = md_sb(b, 1024 + i, (i * 19 + 33) & 255) in acc + (_0 & 0);

effect(mmap)
fn md_init_msgs(b:int) -> int =
  // "GS-CODE-PQC-ONLY-MLDSA87-LEVEL5" (31 bytes)
  let o = md_e8(b, 1056, 71, 83, 45, 67, 79, 68, 69, 45) in
  let o = md_e8(b, o,    80, 81, 67, 45, 79, 78, 76, 89) in
  let o = md_e8(b, o,    45, 77, 76, 68, 83, 65, 56, 55) in
  let o = md_e8(b, o,    45, 76, 69, 86, 69, 76, 53, 0) in
  let _c = md_copy(b, 1056, 1088, 31) in
  let _b = md_sb(b, 1088 + 30, 52) in // "LEVEL4"
  // Expected CTILDE = f9cb6f1abf6e5b027b253a151c0233e0f80592f2ee22aba0be705d7e79748f237102a2c879688711a5877cfcd2b74adeba4324438ff152f2b558610a46147c4f
  let e = md_e8(b, 1536, 249, 203, 111, 26, 191, 110, 91, 2) in
  let e = md_e8(b, e,    123, 37, 58, 21, 28, 2, 51, 224) in
  let e = md_e8(b, e,    248, 5, 146, 242, 238, 34, 171, 160) in
  let e = md_e8(b, e,    190, 112, 93, 126, 121, 116, 143, 35) in
  let e = md_e8(b, e,    113, 2, 162, 200, 121, 104, 135, 17) in
  let e = md_e8(b, e,    165, 135, 124, 252, 210, 183, 74, 222) in
  let e = md_e8(b, e,    186, 67, 36, 67, 143, 241, 82, 242) in
  let _e = md_e8(b, e,   181, 88, 97, 10, 70, 20, 124, 79) in
  (o+_c+_b+_e) & 0;

effect(mmap, write)
fn md_emit_pass(b:int) -> int =
  let o = md_e8(b, 30720, 77, 76, 68, 83, 65, 56, 55, 95) in // MLDSA87_
  let o = md_e8(b, o,     70, 73, 80, 83, 50, 48, 52, 61) in // FIPS204=
  let o = md_e8(b, o,     80, 65, 83, 83, 32, 68, 69, 84) in // PASS DET
  let o = md_e8(b, o,     95, 86, 69, 67, 61, 49, 32, 78) in // _VEC=1 N
  let o = md_e8(b, o,     69, 71, 61, 52, 47, 52, 10, 0) in  // EG=4/4\n
  sys_write(1, b + 30720, 39);

effect(mmap, write)
fn md_run_all(b:int) -> int =
  let _rc = md_init_rc(b) in
  let _zt = md_init_zetas(b) in
  let _xi = iterate(md_init_xi_step, 32, 0, b) in
  let _ms = md_init_msgs(b) in
  // 1) KeyGen
  let _kg = mldsa87_keygen(b, 1024, 4096, 10240) in
  // 2) Sign
  let sr = mldsa87_sign(b, 10240, 1056, 31, 16384) in
  // 3) Check exact CTILDE match
  let ok_ct = md_eq(b, 16384, 1536, 64) in
  // 4) Verify valid
  let ok_vf = mldsa87_verify(b, 4096, 1056, 31, 16384, 4627) in
  // 5) Neg 1: tampered message
  let n1 = mldsa87_verify(b, 4096, 1088, 31, 16384, 4627) == 0 ? 1 : 0 in
  // 6) Neg 2: tampered sig
  let _cp = md_copy(b, 16384, 21504, 4627) in
  let _fl = md_sb(b, 21504, md_u8(b, 21504) ^ 1) in
  let n2 = mldsa87_verify(b, 4096, 1056, 31, 21504, 4627) == 0 ? 1 : 0 in
  // 7) Neg 3: wrong pk
  let _xi2 = md_sb(b, 1024, md_u8(b, 1024) + 1) in
  let _kg2 = mldsa87_keygen(b, 1024, 7168, 21504) in
  let n3 = mldsa87_verify(b, 7168, 1056, 31, 16384, 4627) == 0 ? 1 : 0 in
  // 8) Neg 4: truncated sig
  let n4 = mldsa87_verify(b, 4096, 1056, 31, 16384, 4626) == 0 ? 1 : 0 in
  let sum = (sr == 0 ? 1 : 0) + ok_ct + ok_vf + n1 + n2 + n3 + n4 in
  sum == 7 ? (let _w = md_emit_pass(b) in 0) : (
    sr != 0 ? 11 :
    ok_ct == 0 ? 12 :
    ok_vf == 0 ? 13 :
    n1 == 0 ? 14 :
    n2 == 0 ? 15 :
    n3 == 0 ? 16 :
    17
  );

effect(mmap, write, exit_group)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(262144) in
  b <= 0 ? sys_exit(90) : sys_exit(md_run_all(b));
