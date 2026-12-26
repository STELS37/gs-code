// Pure-GS zero-libc FIPS 205 SLH-DSA-SHAKE-128f (Level 1, stateless hash-based signature)
// Strictly PQC-Only: native 64-bit Keccak-f[1600] / SHAKE256, WOTS+, FORS, XMSS, Hypertree.
// Parameters (FIPS 205 Table 2): n=16, h=66, d=22, h'=3, a=6, k=33, lg_w=4, w=16, len=35, m=34.
// Sizes: PK=32 B, SK=64 B, SIG=17088 B.

effect(mmap)
fn sl_u8(b:int, off:int) -> int = buf_byte(b, off) & 255;

effect(mmap)
fn sl_sb(b:int, off:int, v:int) -> int = buf_set_byte(b, off, v & 255) & 0;

effect(mmap)
fn sl_put_u64(b:int, off:int, v:int) -> int = buf_set_u64(b, off, v) & 0;

effect(mmap)
fn sl_put32_le(b:int, off:int, v:int) -> int =
  let _0 = sl_sb(b, off, v) in
  let _1 = sl_sb(b, off + 1, v >> 8) in
  let _2 = sl_sb(b, off + 2, v >> 16) in
  let _3 = sl_sb(b, off + 3, v >> 24) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn sl_get32_le(b:int, off:int) -> int =
  sl_u8(b, off) | (sl_u8(b, off + 1) << 8) | (sl_u8(b, off + 2) << 16) | (sl_u8(b, off + 3) << 24);

effect(mmap)
fn sl_put32_be(b:int, off:int, v:int) -> int =
  let _0 = sl_sb(b, off, v >> 24) in
  let _1 = sl_sb(b, off + 1, v >> 16) in
  let _2 = sl_sb(b, off + 2, v >> 8) in
  let _3 = sl_sb(b, off + 3, v) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn sl_get32_be(b:int, off:int) -> int =
  (sl_u8(b, off) << 24) | (sl_u8(b, off + 1) << 16) | (sl_u8(b, off + 2) << 8) | sl_u8(b, off + 3);

effect(mmap)
fn sl_copy_step(acc:int, i:int, b:int, dst:int, src:int) -> int =
  acc + sl_sb(b, dst + i, sl_u8(b, src + i));

effect(mmap)
fn sl_copy(b:int, dst:int, src:int, len:int) -> int =
  len > 0 ? iterate(sl_copy_step, len, 0, b, dst, src) : 0;

effect(mmap)
fn sl_zero_step(acc:int, i:int, b:int, dst:int) -> int =
  acc + sl_sb(b, dst + i, 0);

effect(mmap)
fn sl_zero(b:int, dst:int, len:int) -> int =
  len > 0 ? iterate(sl_zero_step, len, 0, b, dst) : 0;

effect(mmap)
fn sl_ct_eq_step(acc:int, i:int, b:int, a_off:int, b_off:int) -> int =
  acc | (sl_u8(b, a_off + i) ^ sl_u8(b, b_off + i));

effect(mmap)
fn sl_ct_eq(b:int, a_off:int, b_off:int, len:int) -> int =
  iterate(sl_ct_eq_step, len, 0, b, a_off, b_off) == 0 ? 1 : 0;

// ---- Native 64-bit Keccak-f[1600] (FIPS 202, rate=136 for SHAKE256) ----
fn sl_rotl64(x:int, n:int) -> int =
  n == 0 ? x : ((x << n) | ((x >> (64 - n)) & ((1 << n) - 1)));

effect(mmap)
fn sl_init_rc(b:int) -> int =
  let _0 = sl_put_u64(b, 440, 1) in
  let _1 = sl_put_u64(b, 448, 32898) in
  let _2 = sl_put_u64(b, 456, -9223372036854742902) in
  let _3 = sl_put_u64(b, 464, -9223372034707259392) in
  let _4 = sl_put_u64(b, 472, 32907) in
  let _5 = sl_put_u64(b, 480, 2147483649) in
  let _6 = sl_put_u64(b, 488, -9223372034707259263) in
  let _7 = sl_put_u64(b, 496, -9223372036854743031) in
  let _8 = sl_put_u64(b, 504, 138) in
  let _9 = sl_put_u64(b, 512, 136) in
  let _10 = sl_put_u64(b, 520, 2147516425) in
  let _11 = sl_put_u64(b, 528, 2147483658) in
  let _12 = sl_put_u64(b, 536, 2147516555) in
  let _13 = sl_put_u64(b, 544, -9223372036854775669) in
  let _14 = sl_put_u64(b, 552, -9223372036854742903) in
  let _15 = sl_put_u64(b, 560, -9223372036854743037) in
  let _16 = sl_put_u64(b, 568, -9223372036854743038) in
  let _17 = sl_put_u64(b, 576, -9223372036854775680) in
  let _18 = sl_put_u64(b, 584, 32778) in
  let _19 = sl_put_u64(b, 592, -9223372034707292150) in
  let _20 = sl_put_u64(b, 600, -9223372034707259263) in
  let _21 = sl_put_u64(b, 608, -9223372036854742912) in
  let _22 = sl_put_u64(b, 616, 2147483649) in
  let _23 = sl_put_u64(b, 624, -9223372034707259384) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23) & 0;

effect(mmap)
fn sl_round_step(acc:int, r:int, b:int) -> int =
  let kb = b + (acc & 0) in
  let s0  = buf_u64(kb, 0) in   let s1  = buf_u64(kb, 8) in   let s2  = buf_u64(kb, 16) in  let s3  = buf_u64(kb, 24) in  let s4  = buf_u64(kb, 32) in
  let s5  = buf_u64(kb, 40) in  let s6  = buf_u64(kb, 48) in  let s7  = buf_u64(kb, 56) in  let s8  = buf_u64(kb, 64) in  let s9  = buf_u64(kb, 72) in
  let s10 = buf_u64(kb, 80) in  let s11 = buf_u64(kb, 88) in  let s12 = buf_u64(kb, 96) in  let s13 = buf_u64(kb, 104) in let s14 = buf_u64(kb, 112) in
  let s15 = buf_u64(kb, 120) in let s16 = buf_u64(kb, 128) in let s17 = buf_u64(kb, 136) in let s18 = buf_u64(kb, 144) in let s19 = buf_u64(kb, 152) in
  let s20 = buf_u64(kb, 160) in let s21 = buf_u64(kb, 168) in let s22 = buf_u64(kb, 176) in let s23 = buf_u64(kb, 184) in let s24 = buf_u64(kb, 192) in
  let c0 = s0 ^ s5 ^ s10 ^ s15 ^ s20 in
  let c1 = s1 ^ s6 ^ s11 ^ s16 ^ s21 in
  let c2 = s2 ^ s7 ^ s12 ^ s17 ^ s22 in
  let c3 = s3 ^ s8 ^ s13 ^ s18 ^ s23 in
  let c4 = s4 ^ s9 ^ s14 ^ s19 ^ s24 in
  let d0 = c4 ^ ((c1 << 1) | ((c1 >> 63) & 1)) in
  let d1 = c0 ^ ((c2 << 1) | ((c2 >> 63) & 1)) in
  let d2 = c1 ^ ((c3 << 1) | ((c3 >> 63) & 1)) in
  let d3 = c2 ^ ((c4 << 1) | ((c4 >> 63) & 1)) in
  let d4 = c3 ^ ((c0 << 1) | ((c0 >> 63) & 1)) in
  let t0 = s0 ^ d0 in
  let p1 = s6 ^ d1 in  let t1 = ((p1 << 44) | ((p1 >> 20) & 17592186044415)) in
  let p2 = s12 ^ d2 in let t2 = ((p2 << 43) | ((p2 >> 21) & 8796093022207)) in
  let p3 = s18 ^ d3 in let t3 = ((p3 << 21) | ((p3 >> 43) & 2097151)) in
  let p4 = s24 ^ d4 in let t4 = ((p4 << 14) | ((p4 >> 50) & 16383)) in
  let rc = buf_u64(kb, 440 + r * 8) in
  let _a0  = buf_set_u64(kb, 0,  t0 ^ ((t1 ^ -1) & t2) ^ rc) in
  let _a1  = buf_set_u64(kb, 8,  t1 ^ ((t2 ^ -1) & t3)) in
  let _a2  = buf_set_u64(kb, 16, t2 ^ ((t3 ^ -1) & t4)) in
  let _a3  = buf_set_u64(kb, 24, t3 ^ ((t4 ^ -1) & t0)) in
  let _a4  = buf_set_u64(kb, 32, t4 ^ ((t0 ^ -1) & t1)) in
  let q0 = s3 ^ d3 in  let u0 = ((q0 << 28) | ((q0 >> 36) & 268435455)) in
  let q1 = s9 ^ d4 in  let u1 = ((q1 << 20) | ((q1 >> 44) & 1048575)) in
  let q2 = s10 ^ d0 in let u2 = ((q2 << 3)  | ((q2 >> 61) & 7)) in
  let q3 = s16 ^ d1 in let u3 = ((q3 << 45) | ((q3 >> 19) & 35184372088831)) in
  let q4 = s22 ^ d2 in let u4 = ((q4 << 61) | ((q4 >> 3)  & 2305843009213693951)) in
  let _a5  = buf_set_u64(kb, 40, u0 ^ ((u1 ^ -1) & u2)) in
  let _a6  = buf_set_u64(kb, 48, u1 ^ ((u2 ^ -1) & u3)) in
  let _a7  = buf_set_u64(kb, 56, u2 ^ ((u3 ^ -1) & u4)) in
  let _a8  = buf_set_u64(kb, 64, u3 ^ ((u4 ^ -1) & u0)) in
  let _a9  = buf_set_u64(kb, 72, u4 ^ ((u0 ^ -1) & u1)) in
  let r0 = s1 ^ d1 in  let v0 = ((r0 << 1)  | ((r0 >> 63) & 1)) in
  let r1 = s7 ^ d2 in  let v1 = ((r1 << 6)  | ((r1 >> 58) & 63)) in
  let r2 = s13 ^ d3 in let v2 = ((r2 << 25) | ((r2 >> 39) & 33554431)) in
  let r3 = s19 ^ d4 in let v3 = ((r3 << 8)  | ((r3 >> 56) & 255)) in
  let r4 = s20 ^ d0 in let v4 = ((r4 << 18) | ((r4 >> 46) & 262143)) in
  let _a10 = buf_set_u64(kb, 80,  v0 ^ ((v1 ^ -1) & v2)) in
  let _a11 = buf_set_u64(kb, 88,  v1 ^ ((v2 ^ -1) & v3)) in
  let _a12 = buf_set_u64(kb, 96,  v2 ^ ((v3 ^ -1) & v4)) in
  let _a13 = buf_set_u64(kb, 104, v3 ^ ((v4 ^ -1) & v0)) in
  let _a14 = buf_set_u64(kb, 112, v4 ^ ((v0 ^ -1) & v1)) in
  let m0 = s4 ^ d4 in  let w0 = ((m0 << 27) | ((m0 >> 37) & 134217727)) in
  let m1 = s5 ^ d0 in  let w1 = ((m1 << 36) | ((m1 >> 28) & 68719476735)) in
  let m2 = s11 ^ d1 in let w2 = ((m2 << 10) | ((m2 >> 54) & 1023)) in
  let m3 = s17 ^ d2 in let w3 = ((m3 << 15) | ((m3 >> 49) & 32767)) in
  let m4 = s23 ^ d3 in let w4 = ((m4 << 56) | ((m4 >> 8)  & 72057594037927935)) in
  let _a15 = buf_set_u64(kb, 120, w0 ^ ((w1 ^ -1) & w2)) in
  let _a16 = buf_set_u64(kb, 128, w1 ^ ((w2 ^ -1) & w3)) in
  let _a17 = buf_set_u64(kb, 136, w2 ^ ((w3 ^ -1) & w4)) in
  let _a18 = buf_set_u64(kb, 144, w3 ^ ((w4 ^ -1) & w0)) in
  let _a19 = buf_set_u64(kb, 152, w4 ^ ((w0 ^ -1) & w1)) in
  let n0 = s2 ^ d2 in  let y0 = ((n0 << 62) | ((n0 >> 2)  & 4611686018427387903)) in
  let n1 = s8 ^ d3 in  let y1 = ((n1 << 55) | ((n1 >> 9)  & 36028797018963967)) in
  let n2 = s14 ^ d4 in let y2 = ((n2 << 39) | ((n2 >> 25) & 549755813887)) in
  let n3 = s15 ^ d0 in let y3 = ((n3 << 41) | ((n3 >> 23) & 2199023255551)) in
  let n4 = s21 ^ d1 in let y4 = ((n4 << 2)  | ((n4 >> 62) & 3)) in
  let _a20 = buf_set_u64(kb, 160, y0 ^ ((y1 ^ -1) & y2)) in
  let _a21 = buf_set_u64(kb, 168, y1 ^ ((y2 ^ -1) & y3)) in
  let _a22 = buf_set_u64(kb, 176, y2 ^ ((y3 ^ -1) & y4)) in
  let _a23 = buf_set_u64(kb, 184, y3 ^ ((y4 ^ -1) & y0)) in
  let _a24 = buf_set_u64(kb, 192, y4 ^ ((y0 ^ -1) & y1)) in
  acc + ((_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7+_a8+_a9+_a10+_a11+_a12+_a13+_a14+_a15+_a16+_a17+_a18+_a19+_a20+_a21+_a22+_a23+_a24) & 0);

effect(mmap)
fn sl_round_4x(acc:int, r4:int, b:int) -> int =
  let r0 = r4 * 4 in
  let a1 = sl_round_step(acc, r0, b) in
  let a2 = sl_round_step(a1, r0 + 1, b) in
  let a3 = sl_round_step(a2, r0 + 2, b) in
  sl_round_step(a3, r0 + 3, b);

effect(mmap)
fn keccak_f1600(b:int) -> int = iterate(sl_round_4x, 6, 0, b);

// ---- Streaming SHAKE256 (rate=136, suffix=0x1F) ----
effect(mmap)
fn sp_reset(b:int) -> int =
  let _z = sl_zero(b, 0, 200) in
  let _p = sl_put32_le(b, 4204, 0) in
  (_z + _p) & 0;

effect(mmap)
fn sp_abs_byte(b:int, v:int) -> int =
  let pos = sl_get32_le(b, 4204) in
  let _x = sl_sb(b, pos, sl_u8(b, pos) ^ (v & 255)) in
  let np = pos + 1 in
  np == 136 ? (let _f = keccak_f1600(b + _x) in sl_put32_le(b, 4204, 0) + (_f & 0)) : (sl_put32_le(b, 4204, np) + _x);

effect(mmap)
fn sp_abs_step(acc:int, i:int, b:int, src:int) -> int =
  acc + sp_abs_byte(b, sl_u8(b, src + i));

effect(mmap)
fn sp_xor_blk136_step(acc:int, blk:int, b:int, src:int) -> int =
  let p = b + src + blk * 136 in
  let _0  = sl_put_u64(b, 0,   buf_u64(b, 0)   ^ buf_u64(p, 0)) in
  let _1  = sl_put_u64(b, 8,   buf_u64(b, 8)   ^ buf_u64(p, 8)) in
  let _2  = sl_put_u64(b, 16,  buf_u64(b, 16)  ^ buf_u64(p, 16)) in
  let _3  = sl_put_u64(b, 24,  buf_u64(b, 24)  ^ buf_u64(p, 24)) in
  let _4  = sl_put_u64(b, 32,  buf_u64(b, 32)  ^ buf_u64(p, 32)) in
  let _5  = sl_put_u64(b, 40,  buf_u64(b, 40)  ^ buf_u64(p, 40)) in
  let _6  = sl_put_u64(b, 48,  buf_u64(b, 48)  ^ buf_u64(p, 48)) in
  let _7  = sl_put_u64(b, 56,  buf_u64(b, 56)  ^ buf_u64(p, 56)) in
  let _8  = sl_put_u64(b, 64,  buf_u64(b, 64)  ^ buf_u64(p, 64)) in
  let _9  = sl_put_u64(b, 72,  buf_u64(b, 72)  ^ buf_u64(p, 72)) in
  let _10 = sl_put_u64(b, 80,  buf_u64(b, 80)  ^ buf_u64(p, 80)) in
  let _11 = sl_put_u64(b, 88,  buf_u64(b, 88)  ^ buf_u64(p, 88)) in
  let _12 = sl_put_u64(b, 96,  buf_u64(b, 96)  ^ buf_u64(p, 96)) in
  let _13 = sl_put_u64(b, 104, buf_u64(b, 104) ^ buf_u64(p, 104)) in
  let _14 = sl_put_u64(b, 112, buf_u64(b, 112) ^ buf_u64(p, 112)) in
  let _15 = sl_put_u64(b, 120, buf_u64(b, 120) ^ buf_u64(p, 120)) in
  let _16 = sl_put_u64(b, 128, buf_u64(b, 128) ^ buf_u64(p, 128)) in
  let _f = keccak_f1600(b + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16) & 0)) in
  acc + (_f & 0);

effect(mmap)
fn sp_abs(b:int, src:int, len:int) -> int =
  let pos = sl_get32_le(b, 4204) in
  (pos == 0 && len >= 136) ? (
    let full = len / 136 in
    let rem = len - full * 136 in
    let _bf = iterate(sp_xor_blk136_step, full, 0, b, src) in
    rem > 0 ? iterate(sp_abs_step, rem, _bf & 0, b, src + full * 136) : (_bf & 0)
  ) : (len > 0 ? iterate(sp_abs_step, len, 0, b, src) : 0);

effect(mmap)
fn sp_fin_sq(b:int, dst:int, out_len:int) -> int =
  let pos = sl_get32_le(b, 4204) in
  let _p0 = sl_sb(b, pos, sl_u8(b, pos) ^ 31) in
  let _p1 = sl_sb(b, 135, sl_u8(b, 135) ^ 128) in
  let _f = keccak_f1600(b + _p0 + _p1) in
  let _c = out_len == 16 ? (
    let bf = b + (_f & 0) in
    (sl_put_u64(bf, dst, buf_u64(bf, 0)) + sl_put_u64(bf, dst + 8, buf_u64(bf, 8))) & 0
  ) : sl_copy(b + (_f & 0), dst, 0, out_len) in
  _c & 0;

// ---- FIPS 205 ADRS (32 B, big-endian) ----
effect(mmap)
fn adrs_zero(b:int, a:int) -> int = sl_zero(b, a, 32);

effect(mmap)
fn adrs_set_layer(b:int, a:int, l:int) -> int = sl_put32_be(b, a, l);

effect(mmap)
fn adrs_set_tree(b:int, a:int, t:int) -> int =
  let _z = sl_zero(b, a + 4, 4) in
  let _h = sl_put32_be(b, a + 8, t >> 32) in
  let _l = sl_put32_be(b, a + 12, t) in
  (_z + _h + _l) & 0;

effect(mmap)
fn adrs_set_type(b:int, a:int, ty:int) -> int =
  let _t = sl_put32_be(b, a + 16, ty) in
  let _z = sl_zero(b, a + 20, 12) in
  (_t + _z) & 0;

effect(mmap)
fn adrs_set_kp(b:int, a:int, kp:int) -> int = sl_put32_be(b, a + 20, kp);

effect(mmap)
fn adrs_get_kp(b:int, a:int) -> int = sl_get32_be(b, a + 20);

effect(mmap)
fn adrs_set_chain(b:int, a:int, c:int) -> int = sl_put32_be(b, a + 24, c);

effect(mmap)
fn adrs_set_th(b:int, a:int, th:int) -> int = sl_put32_be(b, a + 24, th);

effect(mmap)
fn adrs_set_hash(b:int, a:int, h:int) -> int = sl_put32_be(b, a + 28, h);

effect(mmap)
fn adrs_set_ti(b:int, a:int, ti:int) -> int = sl_put32_be(b, a + 28, ti);

effect(mmap)
fn adrs_get_ti(b:int, a:int) -> int = sl_get32_be(b, a + 28);

// ---- FIPS 205 SHAKE256 instantiations (n=16, m=34) ----
// Fast single-block helpers (64B / 80B < 136B)
effect(mmap)
fn s256_fast_64(b:int, pk_seed:int, adrs:int, ml:int, dst:int) -> int =
  let _0  = buf_set_u64(b, 0,   buf_u64(b, pk_seed)) in
  let _1  = buf_set_u64(b, 8,   buf_u64(b, pk_seed + 8)) in
  let _2  = buf_set_u64(b, 16,  buf_u64(b, adrs)) in
  let _3  = buf_set_u64(b, 24,  buf_u64(b, adrs + 8)) in
  let _4  = buf_set_u64(b, 32,  buf_u64(b, adrs + 16)) in
  let _5  = buf_set_u64(b, 40,  buf_u64(b, adrs + 24)) in
  let _6  = buf_set_u64(b, 48,  buf_u64(b, ml)) in
  let _7  = buf_set_u64(b, 56,  buf_u64(b, ml + 8)) in
  let _8  = buf_set_u64(b, 64,  31) in
  let _9  = buf_set_u64(b, 72,  0) in
  let _10 = buf_set_u64(b, 80,  0) in
  let _11 = buf_set_u64(b, 88,  0) in
  let _12 = buf_set_u64(b, 96,  0) in
  let _13 = buf_set_u64(b, 104, 0) in
  let _14 = buf_set_u64(b, 112, 0) in
  let _15 = buf_set_u64(b, 120, 0) in
  let _16 = buf_set_u64(b, 128, -9223372036854775808) in
  let _17 = buf_set_u64(b, 136, 0) in
  let _18 = buf_set_u64(b, 144, 0) in
  let _19 = buf_set_u64(b, 152, 0) in
  let _20 = buf_set_u64(b, 160, 0) in
  let _21 = buf_set_u64(b, 168, 0) in
  let _22 = buf_set_u64(b, 176, 0) in
  let _23 = buf_set_u64(b, 184, 0) in
  let _24 = buf_set_u64(b, 192, 0) in
  let _f  = keccak_f1600(b + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24) & 0)) in
  let bf  = b + (_f & 0) in
  (buf_set_u64(bf, dst, buf_u64(bf, 0)) + buf_set_u64(bf, dst + 8, buf_u64(bf, 8))) & 0;

effect(mmap)
fn s256_fast_80(b:int, pk_seed:int, adrs:int, ml:int, dst:int) -> int =
  let _0  = buf_set_u64(b, 0,   buf_u64(b, pk_seed)) in
  let _1  = buf_set_u64(b, 8,   buf_u64(b, pk_seed + 8)) in
  let _2  = buf_set_u64(b, 16,  buf_u64(b, adrs)) in
  let _3  = buf_set_u64(b, 24,  buf_u64(b, adrs + 8)) in
  let _4  = buf_set_u64(b, 32,  buf_u64(b, adrs + 16)) in
  let _5  = buf_set_u64(b, 40,  buf_u64(b, adrs + 24)) in
  let _6  = buf_set_u64(b, 48,  buf_u64(b, ml)) in
  let _7  = buf_set_u64(b, 56,  buf_u64(b, ml + 8)) in
  let _8  = buf_set_u64(b, 64,  buf_u64(b, ml + 16)) in
  let _9  = buf_set_u64(b, 72,  buf_u64(b, ml + 24)) in
  let _10 = buf_set_u64(b, 80,  31) in
  let _11 = buf_set_u64(b, 88,  0) in
  let _12 = buf_set_u64(b, 96,  0) in
  let _13 = buf_set_u64(b, 104, 0) in
  let _14 = buf_set_u64(b, 112, 0) in
  let _15 = buf_set_u64(b, 120, 0) in
  let _16 = buf_set_u64(b, 128, -9223372036854775808) in
  let _17 = buf_set_u64(b, 136, 0) in
  let _18 = buf_set_u64(b, 144, 0) in
  let _19 = buf_set_u64(b, 152, 0) in
  let _20 = buf_set_u64(b, 160, 0) in
  let _21 = buf_set_u64(b, 168, 0) in
  let _22 = buf_set_u64(b, 176, 0) in
  let _23 = buf_set_u64(b, 184, 0) in
  let _24 = buf_set_u64(b, 192, 0) in
  let _f  = keccak_f1600(b + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24) & 0)) in
  let bf  = b + (_f & 0) in
  (buf_set_u64(bf, dst, buf_u64(bf, 0)) + buf_set_u64(bf, dst + 8, buf_u64(bf, 8))) & 0;

effect(mmap)
fn s256_seed_adrs_ml(b:int, pk_seed:int, adrs:int, ml:int, mlen:int, dst:int) -> int =
  mlen == 16 ? s256_fast_64(b, pk_seed, adrs, ml, dst) :
  mlen == 32 ? s256_fast_80(b, pk_seed, adrs, ml, dst) :
  (let _r = sp_reset(b) in
   let _0 = sp_abs(b + _r, pk_seed, 16) in
   let _1 = sp_abs(b + _0, adrs, 32) in
   let _2 = sp_abs(b + _1, ml, mlen) in
   sp_fin_sq(b + _2, dst, 16));

effect(mmap)
fn s256_h_msg(b:int, r_off:int, pk_seed:int, pk_root:int, msg:int, mlen:int, dst:int) -> int =
  let _r = sp_reset(b) in
  let _0 = sp_abs(b + _r, r_off, 16) in
  let _1 = sp_abs(b + _0, pk_seed, 16) in
  let _2 = sp_abs(b + _1, pk_root, 16) in
  let _3 = sp_abs(b + _2, msg, mlen) in
  sp_fin_sq(b + _3, dst, 34);

effect(mmap)
fn s256_prf_msg(b:int, sk_prf:int, opt_rand:int, msg:int, mlen:int, dst:int) -> int =
  let _r = sp_reset(b) in
  let _0 = sp_abs(b + _r, sk_prf, 16) in
  let _1 = sp_abs(b + _0, opt_rand, 16) in
  let _2 = sp_abs(b + _1, msg, mlen) in
  sp_fin_sq(b + _2, dst, 16);

// ---- WOTS+ (w=16, lg_w=4, len1=32, len2=3, len=35) ----
effect(mmap)
fn wots_msg_step(acc:int, i:int, b:int, msg_off:int, out_off:int) -> int =
  let byte_v = sl_u8(b, msg_off + i) in
  let n0 = (byte_v >> 4) & 15 in
  let n1 = byte_v & 15 in
  let _0 = sl_sb(b, out_off + i * 2, n0) in
  let _1 = sl_sb(b, out_off + i * 2 + 1, n1) in
  acc + (15 - n0) + (15 - n1);

effect(mmap)
fn wots_encode_msg(b:int, msg_off:int, out_off:int) -> int =
  let csum = iterate(wots_msg_step, 16, 0, b, msg_off, out_off) in
  let _0 = sl_sb(b, out_off + 32, (csum >> 8) & 15) in
  let _1 = sl_sb(b, out_off + 33, (csum >> 4) & 15) in
  let _2 = sl_sb(b, out_off + 34, csum & 15) in
  (_0 + _1 + _2) & 0;

effect(mmap)
fn chain_step(acc:int, k:int, b:int, buf:int, pk_seed:int, adrs:int, start:int) -> int =
  let _h = adrs_set_hash(b, adrs, start + k) in
  let _f = s256_seed_adrs_ml(b + _h, pk_seed, adrs, buf, 16, buf) in
  acc + (_f & 0);

effect(mmap)
fn wots_chain(b:int, buf:int, start:int, steps:int, pk_seed:int, adrs:int) -> int =
  steps > 0 ? iterate(chain_step, steps, 0, b, buf, pk_seed, adrs, start) : 0;

effect(mmap)
fn wots_pkgen_step(acc:int, i:int, b:int, sk_seed:int, pk_seed:int, adrs:int, sk_adrs:int) -> int =
  let _c0 = adrs_set_chain(b, sk_adrs, i) in
  let _p  = s256_seed_adrs_ml(b + _c0, pk_seed, sk_adrs, sk_seed, 16, 1408 + i * 16) in
  let _c1 = adrs_set_chain(b + _p, adrs, i) in
  let _ch = wots_chain(b + _c1, 1408 + i * 16, 0, 15, pk_seed, adrs) in
  acc + (_ch & 0);

effect(mmap)
fn wots_pkgen(b:int, sk_seed:int, pk_seed:int, adrs:int, dst:int) -> int =
  let kp = adrs_get_kp(b, adrs) in
  let _0 = sl_copy(b, 1216, adrs, 32) in
  let _1 = adrs_set_type(b + _0, 1216, 5) in
  let _2 = adrs_set_kp(b + _1, 1216, kp) in
  let _3 = iterate(wots_pkgen_step, 35, _2 & 0, b, sk_seed, pk_seed, adrs, 1216) in
  let _4 = sl_copy(b + _3, 1216, adrs, 32) in
  let _5 = adrs_set_type(b + _4, 1216, 1) in
  let _6 = adrs_set_kp(b + _5, 1216, kp) in
  s256_seed_adrs_ml(b + _6, pk_seed, 1216, 1408, 560, dst);

effect(mmap)
fn wots_sign_step(acc:int, i:int, b:int) -> int =
  let sk_seed = sl_get32_le(b, 4240) in
  let pk_seed = sl_get32_le(b, 4244) in
  let adrs    = sl_get32_le(b, 4248) in
  let sig_off = sl_get32_le(b, 4252) in
  let steps = sl_u8(b, 1296 + i) in
  let _c0 = adrs_set_chain(b, 1216, i) in
  let _p  = s256_seed_adrs_ml(b + _c0, pk_seed, 1216, sk_seed, 16, sig_off + i * 16) in
  let _c1 = adrs_set_chain(b + _p, adrs, i) in
  let _ch = wots_chain(b + _c1, sig_off + i * 16, 0, steps, pk_seed, adrs) in
  acc + (_ch & 0);

effect(mmap)
fn wots_sign(b:int, m_off:int, sk_seed:int, pk_seed:int, adrs:int, sig_off:int) -> int =
  let _em = wots_encode_msg(b, m_off, 1296) in
  let kp = adrs_get_kp(b, adrs) in
  let _0 = sl_copy(b + _em, 1216, adrs, 32) in
  let _1 = adrs_set_type(b + _0, 1216, 5) in
  let _2 = adrs_set_kp(b + _1, 1216, kp) in
  let _p0 = sl_put32_le(b + _2, 4240, sk_seed) in
  let _p1 = sl_put32_le(b + _p0, 4244, pk_seed) in
  let _p2 = sl_put32_le(b + _p1, 4248, adrs) in
  let _p3 = sl_put32_le(b + _p2, 4252, sig_off) in
  iterate(wots_sign_step, 35, _p3 & 0, b);

effect(mmap)
fn wots_pkfs_step(acc:int, i:int, b:int, sig_off:int, pk_seed:int, adrs:int) -> int =
  let st = sl_u8(b, 1296 + i) in
  let _cp = sl_copy(b, 1408 + i * 16, sig_off + i * 16, 16) in
  let _c1 = adrs_set_chain(b + _cp, adrs, i) in
  let _ch = wots_chain(b + _c1, 1408 + i * 16, st, 15 - st, pk_seed, adrs) in
  acc + (_ch & 0);

effect(mmap)
fn wots_pk_from_sig(b:int, sig_off:int, m_off:int, pk_seed:int, adrs:int, dst:int) -> int =
  let _em = wots_encode_msg(b, m_off, 1296) in
  let kp = adrs_get_kp(b, adrs) in
  let _3 = iterate(wots_pkfs_step, 35, _em & 0, b, sig_off, pk_seed, adrs) in
  let _4 = sl_copy(b + _3, 1216, adrs, 32) in
  let _5 = adrs_set_type(b + _4, 1216, 1) in
  let _6 = adrs_set_kp(b + _5, 1216, kp) in
  s256_seed_adrs_ml(b + _6, pk_seed, 1216, 1408, 560, dst);

// ---- XMSS (h'=3, 8 leaves, iterative bottom-up at 28000) ----
effect(mmap)
fn xmss_leaf_step(acc:int, t:int, b:int) -> int =
  let sk_seed = sl_get32_le(b, 4352) in
  let pk_seed = sl_get32_le(b, 4356) in
  let adrs    = sl_get32_le(b, 4360) in
  let base_i  = sl_get32_le(b, 4364) in
  let _0 = adrs_set_type(b, adrs, 0) in
  let _1 = adrs_set_kp(b + _0, adrs, base_i + t) in
  acc + wots_pkgen(b + _1, sk_seed, pk_seed, adrs, 28000 + t * 16);

effect(mmap)
fn xmss_merge_step(acc:int, t:int, b:int) -> int =
  let pk_seed = sl_get32_le(b, 4356) in
  let adrs    = sl_get32_le(b, 4360) in
  let lvl     = sl_get32_le(b, 4368) in
  let base_p  = sl_get32_le(b, 4372) in
  let _0 = adrs_set_type(b, adrs, 2) in
  let _1 = adrs_set_th(b + _0, adrs, lvl) in
  let _2 = adrs_set_ti(b + _1, adrs, base_p + t) in
  acc + s256_seed_adrs_ml(b + _2, pk_seed, adrs, 28000 + t * 32, 32, 28000 + t * 16);

effect(mmap)
fn xmss_lvl_step(acc:int, l:int, b:int) -> int =
  let z       = sl_get32_le(b, 4376) in
  let idx     = sl_get32_le(b, 4380) in
  let lvl     = l + 1 in
  let cnt     = 1 << (z - lvl) in
  let base_p  = idx << (z - lvl) in
  let _p0 = sl_put32_le(b, 4368, lvl) in
  let _p1 = sl_put32_le(b + _p0, 4372, base_p) in
  acc + iterate(xmss_merge_step, cnt, _p1 & 0, b);

effect(mmap)
fn xmss_node(b:int, sk_seed:int, idx:int, z:int, pk_seed:int, adrs:int, dst:int) -> int =
  let _p0 = sl_put32_le(b, 4352, sk_seed) in
  let _p1 = sl_put32_le(b + _p0, 4356, pk_seed) in
  let _p2 = sl_put32_le(b + _p1, 4360, adrs) in
  let _p3 = sl_put32_le(b + _p2, 4364, idx << z) in
  let _p4 = sl_put32_le(b + _p3, 4376, z) in
  let _p5 = sl_put32_le(b + _p4, 4380, idx) in
  let cnt0 = 1 << z in
  let _lf = iterate(xmss_leaf_step, cnt0, _p5 & 0, b) in
  let _lv = z > 0 ? iterate(xmss_lvl_step, z, _lf & 0, b) : (_lf & 0) in
  sl_copy(b + _lv, dst, 28000, 16);

effect(mmap)
fn xmss_auth_step(acc:int, j:int, b:int) -> int =
  let sk_seed = sl_get32_le(b, 4260) in
  let idx     = sl_get32_le(b, 4264) in
  let pk_seed = sl_get32_le(b, 4268) in
  let adrs    = sl_get32_le(b, 4272) in
  let sig_off = sl_get32_le(b, 4276) in
  let k = (idx >> j) ^ 1 in
  let _n = xmss_node(b, sk_seed, k, j, pk_seed, adrs, sig_off + 560 + j * 16) in
  acc + (_n & 0);

effect(mmap)
fn xmss_sign(b:int, m_off:int, sk_seed:int, idx:int, pk_seed:int, adrs:int, sig_off:int) -> int =
  let _p0 = sl_put32_le(b, 4260, sk_seed) in
  let _p1 = sl_put32_le(b + _p0, 4264, idx) in
  let _p2 = sl_put32_le(b + _p1, 4268, pk_seed) in
  let _p3 = sl_put32_le(b + _p2, 4272, adrs) in
  let _p4 = sl_put32_le(b + _p3, 4276, sig_off) in
  let _a = iterate(xmss_auth_step, 3, _p4 & 0, b) in
  let _0 = adrs_set_type(b + _a, adrs, 0) in
  let _1 = adrs_set_kp(b + _0, adrs, idx) in
  wots_sign(b + _1, m_off, sk_seed, pk_seed, adrs, sig_off);

effect(mmap)
fn xmss_up_step(acc:int, k:int, b:int) -> int =
  let idx     = sl_get32_le(b, 4280) in
  let sig_off = sl_get32_le(b, 4284) in
  let pk_seed = sl_get32_le(b, 4288) in
  let adrs    = sl_get32_le(b, 4292) in
  let node    = sl_get32_le(b, 4296) in
  let _h = adrs_set_th(b, adrs, k + 1) in
  let ak = sig_off + 560 + k * 16 in
  let ti = adrs_get_ti(b + _h, adrs) in
  ((idx >> k) & 1) == 0 ? (
    let _ti = adrs_set_ti(b, adrs, ti >> 1) in
    let _c0 = sl_copy(b + _ti, 2600, node, 16) in
    let _c1 = sl_copy(b + _c0, 2616, ak, 16) in
    acc + s256_seed_adrs_ml(b + _c1, pk_seed, adrs, 2600, 32, node)
  ) : (
    let _ti = adrs_set_ti(b, adrs, (ti - 1) >> 1) in
    let _c0 = sl_copy(b + _ti, 2600, ak, 16) in
    let _c1 = sl_copy(b + _c0, 2616, node, 16) in
    acc + s256_seed_adrs_ml(b + _c1, pk_seed, adrs, 2600, 32, node)
  );

effect(mmap)
fn xmss_pk_from_sig(b:int, idx:int, sig_off:int, m_off:int, pk_seed:int, adrs:int, dst:int) -> int =
  let _0 = adrs_set_type(b, adrs, 0) in
  let _1 = adrs_set_kp(b + _0, adrs, idx) in
  let _w = wots_pk_from_sig(b + _1, sig_off, m_off, pk_seed, adrs, dst) in
  let _2 = adrs_set_type(b + _w, adrs, 2) in
  let _3 = adrs_set_ti(b + _2, adrs, idx) in
  let _p0 = sl_put32_le(b + _3, 4280, idx) in
  let _p1 = sl_put32_le(b + _p0, 4284, sig_off) in
  let _p2 = sl_put32_le(b + _p1, 4288, pk_seed) in
  let _p3 = sl_put32_le(b + _p2, 4292, adrs) in
  let _p4 = sl_put32_le(b + _p3, 4296, dst) in
  iterate(xmss_up_step, 3, _p4 & 0, b);

// ---- FORS (a=6, k=33, 64 leaves/tree) ----
// base_2b(md, 6, 33) -> 1344..1376
effect(mmap)
fn base2b6_step(acc:int, i:int, b:int, md_off:int, out_off:int) -> int =
  let bit_pos = i * 6 in
  let byte_i = bit_pos / 8 in
  let shift = bit_pos - byte_i * 8 in
  let b0 = sl_u8(b, md_off + byte_i) in
  let b1 = sl_u8(b, md_off + byte_i + 1) in
  let val = (((b0 << 8) | b1) >> (10 - shift)) & 63 in
  acc + sl_sb(b, out_off + i, val);

effect(mmap)
fn fors_skgen(b:int, sk_seed:int, pk_seed:int, adrs:int, idx:int, dst:int) -> int =
  let kp = adrs_get_kp(b, adrs) in
  let _0 = sl_copy(b, 1216, adrs, 32) in
  let _1 = adrs_set_type(b + _0, 1216, 6) in
  let _2 = adrs_set_kp(b + _1, 1216, kp) in
  let _3 = adrs_set_ti(b + _2, 1216, idx) in
  s256_seed_adrs_ml(b + _3, pk_seed, 1216, sk_seed, 16, dst);

effect(mmap)
fn fors_leaf_step(acc:int, t:int, b:int) -> int =
  let sk_seed = sl_get32_le(b, 4392) in
  let pk_seed = sl_get32_le(b, 4396) in
  let adrs    = sl_get32_le(b, 4400) in
  let base_i  = sl_get32_le(b, 4404) in
  let ii      = base_i + t in
  let _s = fors_skgen(b, sk_seed, pk_seed, adrs, ii, 2600) in
  let _0 = adrs_set_th(b + _s, adrs, 0) in
  let _1 = adrs_set_ti(b + _0, adrs, ii) in
  acc + s256_seed_adrs_ml(b + _1, pk_seed, adrs, 2600, 16, 28512 + t * 16);

effect(mmap)
fn fors_merge_step(acc:int, t:int, b:int) -> int =
  let pk_seed = sl_get32_le(b, 4396) in
  let adrs    = sl_get32_le(b, 4400) in
  let lvl     = sl_get32_le(b, 4408) in
  let base_p  = sl_get32_le(b, 4412) in
  let _0 = adrs_set_th(b, adrs, lvl) in
  let _1 = adrs_set_ti(b + _0, adrs, base_p + t) in
  acc + s256_seed_adrs_ml(b + _1, pk_seed, adrs, 28512 + t * 32, 32, 28512 + t * 16);

effect(mmap)
fn fors_lvl_step(acc:int, l:int, b:int) -> int =
  let z      = sl_get32_le(b, 4416) in
  let idx    = sl_get32_le(b, 4420) in
  let lvl    = l + 1 in
  let cnt    = 1 << (z - lvl) in
  let base_p = idx << (z - lvl) in
  let _p0 = sl_put32_le(b, 4408, lvl) in
  let _p1 = sl_put32_le(b + _p0, 4412, base_p) in
  acc + iterate(fors_merge_step, cnt, _p1 & 0, b);

effect(mmap)
fn fors_node(b:int, sk_seed:int, idx:int, z:int, pk_seed:int, adrs:int, dst:int) -> int =
  let _p0 = sl_put32_le(b, 4392, sk_seed) in
  let _p1 = sl_put32_le(b + _p0, 4396, pk_seed) in
  let _p2 = sl_put32_le(b + _p1, 4400, adrs) in
  let _p3 = sl_put32_le(b + _p2, 4404, idx << z) in
  let _p4 = sl_put32_le(b + _p3, 4416, z) in
  let _p5 = sl_put32_le(b + _p4, 4420, idx) in
  let cnt0 = 1 << z in
  let _lf = iterate(fors_leaf_step, cnt0, _p5 & 0, b) in
  let _lv = z > 0 ? iterate(fors_lvl_step, z, _lf & 0, b) : (_lf & 0) in
  sl_copy(b + _lv, dst, 28512, 16);

effect(mmap)
fn fors_sign_auth_step(acc:int, j:int, b:int) -> int =
  let sk_seed = sl_get32_le(b, 4300) in
  let pk_seed = sl_get32_le(b, 4304) in
  let adrs    = sl_get32_le(b, 4308) in
  let ti      = sl_get32_le(b, 4312) in
  let idx_i   = sl_get32_le(b, 4316) in
  let out_off = sl_get32_le(b, 4320) in
  let s = (idx_i >> j) ^ 1 in
  let _n = fors_node(b, sk_seed, ti * (1 << (6 - j)) + s, j, pk_seed, adrs, out_off + j * 16) in
  acc + (_n & 0);

effect(mmap)
fn fors_sign_tree_step(acc:int, i:int, b:int, sk_seed:int, pk_seed:int, adrs:int, sig_off:int) -> int =
  let idx_i = sl_u8(b, 1344 + i) in
  let tree_sig = sig_off + i * 112 in
  let _sk = fors_skgen(b, sk_seed, pk_seed, adrs, i * 64 + idx_i, tree_sig) in
  let _p0 = sl_put32_le(b + _sk, 4300, sk_seed) in
  let _p1 = sl_put32_le(b + _p0, 4304, pk_seed) in
  let _p2 = sl_put32_le(b + _p1, 4308, adrs) in
  let _p3 = sl_put32_le(b + _p2, 4312, i) in
  let _p4 = sl_put32_le(b + _p3, 4316, idx_i) in
  let _p5 = sl_put32_le(b + _p4, 4320, tree_sig + 16) in
  let _au = iterate(fors_sign_auth_step, 6, _p5 & 0, b) in
  acc + (_au & 0);

effect(mmap)
fn fors_sign(b:int, md_off:int, sk_seed:int, pk_seed:int, adrs:int, sig_off:int) -> int =
  let _bi = iterate(base2b6_step, 33, 0, b, md_off, 1344) in
  iterate(fors_sign_tree_step, 33, _bi & 0, b, sk_seed, pk_seed, adrs, sig_off);

effect(mmap)
fn fors_up_step(acc:int, j:int, b:int) -> int =
  let idx_i    = sl_get32_le(b, 4324) in
  let auth_off = sl_get32_le(b, 4328) in
  let pk_seed  = sl_get32_le(b, 4332) in
  let adrs     = sl_get32_le(b, 4336) in
  let node     = sl_get32_le(b, 4340) in
  let _h = adrs_set_th(b, adrs, j + 1) in
  let aj = auth_off + j * 16 in
  let ti = adrs_get_ti(b + _h, adrs) in
  ((idx_i >> j) & 1) == 0 ? (
    let _ti = adrs_set_ti(b, adrs, ti >> 1) in
    let _c0 = sl_copy(b + _ti, 2600, node, 16) in
    let _c1 = sl_copy(b + _c0, 2616, aj, 16) in
    acc + s256_seed_adrs_ml(b + _c1, pk_seed, adrs, 2600, 32, node)
  ) : (
    let _ti = adrs_set_ti(b, adrs, (ti - 1) >> 1) in
    let _c0 = sl_copy(b + _ti, 2600, aj, 16) in
    let _c1 = sl_copy(b + _c0, 2616, node, 16) in
    acc + s256_seed_adrs_ml(b + _c1, pk_seed, adrs, 2600, 32, node)
  );

effect(mmap)
fn fors_pkfs_tree_step(acc:int, i:int, b:int, sig_off:int, pk_seed:int, adrs:int) -> int =
  let idx_i = sl_u8(b, 1344 + i) in
  let tree_sig = sig_off + i * 112 in
  let root_i = 2048 + i * 16 in
  let _0 = adrs_set_th(b, adrs, 0) in
  let _1 = adrs_set_ti(b + _0, adrs, i * 64 + idx_i) in
  let _f = s256_seed_adrs_ml(b + _1, pk_seed, adrs, tree_sig, 16, root_i) in
  let _p0 = sl_put32_le(b + _f, 4324, idx_i) in
  let _p1 = sl_put32_le(b + _p0, 4328, tree_sig + 16) in
  let _p2 = sl_put32_le(b + _p1, 4332, pk_seed) in
  let _p3 = sl_put32_le(b + _p2, 4336, adrs) in
  let _p4 = sl_put32_le(b + _p3, 4340, root_i) in
  let _u = iterate(fors_up_step, 6, _p4 & 0, b) in
  acc + (_u & 0);

effect(mmap)
fn fors_pk_from_sig(b:int, sig_off:int, md_off:int, pk_seed:int, adrs:int, dst:int) -> int =
  let _bi = iterate(base2b6_step, 33, 0, b, md_off, 1344) in
  let _tr = iterate(fors_pkfs_tree_step, 33, _bi & 0, b, sig_off, pk_seed, adrs) in
  let kp = adrs_get_kp(b + _tr, adrs) in
  let _0 = sl_copy(b, 1216, adrs, 32) in
  let _1 = adrs_set_type(b + _0, 1216, 4) in
  let _2 = adrs_set_kp(b + _1, 1216, kp) in
  s256_seed_adrs_ml(b + _2, pk_seed, 1216, 2048, 528, dst);

// ---- Split digest (m=34: 25B md, 8B idx_tree masked to 63 bits, 1B idx_leaf masked to 3 bits) ----
effect(mmap)
fn get_u64_be(b:int, off:int) -> int =
  (sl_u8(b, off) << 56) | (sl_u8(b, off + 1) << 48) | (sl_u8(b, off + 2) << 40) | (sl_u8(b, off + 3) << 32) |
  (sl_u8(b, off + 4) << 24) | (sl_u8(b, off + 5) << 16) | (sl_u8(b, off + 6) << 8) | sl_u8(b, off + 7);

// ---- Hypertree sign/verify (d=22 layers, each XMSS 608 B) ----
effect(mmap)
fn ht_sign_step(acc:int, j:int, b:int, sk_seed:int, pk_seed:int, root:int, sig_base:int) -> int =
  let idx_tree = buf_u64(b, 4216) in
  let idx_leaf = buf_u64(b, 4224) in
  let _a0 = adrs_zero(b, 1184) in
  let _a1 = adrs_set_layer(b + _a0, 1184, j) in
  let _a2 = adrs_set_tree(b + _a1, 1184, idx_tree) in
  let s_off = sig_base + j * 608 in
  let _ss = xmss_sign(b + _a2, root, sk_seed, idx_leaf, pk_seed, 1184, s_off) in
  let _nr = xmss_pk_from_sig(b + _ss, idx_leaf, s_off, root, pk_seed, 1184, root) in
  let _nl = sl_put_u64(b + _nr, 4224, idx_tree & 7) in
  let _nt = sl_put_u64(b + _nl, 4216, (idx_tree >> 3) & 2305843009213693951) in
  acc + (_nt & 0);

effect(mmap)
fn ht_verify_step(acc:int, j:int, b:int, pk_seed:int, root:int, sig_base:int) -> int =
  let idx_tree = buf_u64(b, 4216) in
  let idx_leaf = buf_u64(b, 4224) in
  let _a0 = adrs_zero(b, 1184) in
  let _a1 = adrs_set_layer(b + _a0, 1184, j) in
  let _a2 = adrs_set_tree(b + _a1, 1184, idx_tree) in
  let s_off = sig_base + j * 608 in
  let _nr = xmss_pk_from_sig(b + _a2, idx_leaf, s_off, root, pk_seed, 1184, root) in
  let _nl = sl_put_u64(b + _nr, 4224, idx_tree & 7) in
  let _nt = sl_put_u64(b + _nl, 4216, (idx_tree >> 3) & 2305843009213693951) in
  acc + (_nt & 0);

// ---- Top-level KeyGen / Sign / Verify ----
effect(mmap)
fn slh_keygen(b:int) -> int =
  let _a0 = adrs_zero(b, 1184) in
  let _a1 = adrs_set_layer(b + _a0, 1184, 21) in
  let _pk = xmss_node(b + _a1, 1024, 0, 3, 1056, 1184, 1072) in
  let _c0 = sl_copy(b + _pk, 32768, 1056, 16) in
  let _c1 = sl_copy(b + _c0, 32784, 1072, 16) in
  (_c1) & 0;

effect(mmap)
fn slh_sign(b:int, msg:int, mlen:int, addrnd:int, sig_off:int) -> int =
  let _rf = s256_prf_msg(b, 1040, addrnd, msg, mlen, sig_off) in
  let _dg = s256_h_msg(b + _rf, sig_off, 1056, 1072, msg, mlen, 1152) in
  let idx_tree = get_u64_be(b + _dg, 1177) & 9223372036854775807 in
  let idx_leaf = sl_u8(b, 1185) & 7 in
  let _it = sl_put_u64(b, 4216, idx_tree) in
  let _il = sl_put_u64(b + _it, 4224, idx_leaf) in
  let _a0 = adrs_zero(b + _il, 1184) in
  let _a1 = adrs_set_tree(b + _a0, 1184, idx_tree) in
  let _a2 = adrs_set_type(b + _a1, 1184, 3) in
  let _a3 = adrs_set_kp(b + _a2, 1184, idx_leaf) in
  let _fs = fors_sign(b + _a3, 1152, 1024, 1056, 1184, sig_off + 16) in
  let _fp = fors_pk_from_sig(b + _fs, sig_off + 16, 1152, 1056, 1184, 1264) in
  iterate(ht_sign_step, 22, _fp & 0, b, 1024, 1056, 1264, sig_off + 3712);

effect(mmap)
fn slh_verify(b:int, msg:int, mlen:int, sig_off:int, sig_len:int, pk_off:int) -> int =
  sig_len != 17088 ? 0 : (
    let _dg = s256_h_msg(b, sig_off, pk_off, pk_off + 16, msg, mlen, 1152) in
    let idx_tree = get_u64_be(b + _dg, 1177) & 9223372036854775807 in
    let idx_leaf = sl_u8(b, 1185) & 7 in
    let _it = sl_put_u64(b, 4216, idx_tree) in
    let _il = sl_put_u64(b + _it, 4224, idx_leaf) in
    let _a0 = adrs_zero(b + _il, 1184) in
    let _a1 = adrs_set_tree(b + _a0, 1184, idx_tree) in
    let _a2 = adrs_set_type(b + _a1, 1184, 3) in
    let _a3 = adrs_set_kp(b + _a2, 1184, idx_leaf) in
    let _fp = fors_pk_from_sig(b + _a3, sig_off + 16, 1152, pk_off, 1184, 1264) in
    let _ht = iterate(ht_verify_step, 22, _fp & 0, b, pk_off, 1264, sig_off + 3712) in
    sl_ct_eq(b + _ht, 1264, pk_off + 16, 16)
  );

// ---- Init deterministic test inputs matching independent Python FIPS 205 ref ----
effect(mmap)
fn init_seq_step(acc:int, i:int, b:int, dst:int, base:int) -> int =
  acc + sl_sb(b, dst + i, base + i);

effect(mmap)
fn init_msg(b:int, off:int) -> int =
  let _0 = sl_sb(b, off + 0, 71) in   let _1 = sl_sb(b, off + 1, 83) in   let _2 = sl_sb(b, off + 2, 45) in
  let _3 = sl_sb(b, off + 3, 70) in   let _4 = sl_sb(b, off + 4, 73) in   let _5 = sl_sb(b, off + 5, 80) in
  let _6 = sl_sb(b, off + 6, 83) in   let _7 = sl_sb(b, off + 7, 50) in   let _8 = sl_sb(b, off + 8, 48) in
  let _9 = sl_sb(b, off + 9, 53) in   let _10 = sl_sb(b, off + 10, 45) in let _11 = sl_sb(b, off + 11, 83) in
  let _12 = sl_sb(b, off + 12, 76) in let _13 = sl_sb(b, off + 13, 72) in let _14 = sl_sb(b, off + 14, 45) in
  let _15 = sl_sb(b, off + 15, 68) in let _16 = sl_sb(b, off + 16, 83) in let _17 = sl_sb(b, off + 17, 65) in
  let _18 = sl_sb(b, off + 18, 45) in let _19 = sl_sb(b, off + 19, 83) in let _20 = sl_sb(b, off + 20, 72) in
  let _21 = sl_sb(b, off + 21, 65) in let _22 = sl_sb(b, off + 22, 75) in let _23 = sl_sb(b, off + 23, 69) in
  let _24 = sl_sb(b, off + 24, 45) in let _25 = sl_sb(b, off + 25, 49) in let _26 = sl_sb(b, off + 26, 50) in
  let _27 = sl_sb(b, off + 27, 56) in let _28 = sl_sb(b, off + 28, 102) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26+_27+_28) & 0;

// Expected PK_ROOT (fb9a32a81bd1de242fe5406f7d3a6245) & R (67bbba8a343f131e5c7e0841b22ab903)
effect(mmap)
fn check_pk_root(b:int, off:int) -> int =
  (sl_u8(b,off+0)==251 && sl_u8(b,off+1)==154 && sl_u8(b,off+2)==50 && sl_u8(b,off+3)==168 &&
   sl_u8(b,off+4)==27  && sl_u8(b,off+5)==209 && sl_u8(b,off+6)==222 && sl_u8(b,off+7)==36 &&
   sl_u8(b,off+8)==47  && sl_u8(b,off+9)==229 && sl_u8(b,off+10)==64 && sl_u8(b,off+11)==111 &&
   sl_u8(b,off+12)==125 && sl_u8(b,off+13)==58 && sl_u8(b,off+14)==98 && sl_u8(b,off+15)==69) ? 1 : 0;

effect(mmap)
fn check_r(b:int, off:int) -> int =
  (sl_u8(b,off+0)==103 && sl_u8(b,off+1)==187 && sl_u8(b,off+2)==186 && sl_u8(b,off+3)==138 &&
   sl_u8(b,off+4)==52  && sl_u8(b,off+5)==63  && sl_u8(b,off+6)==19  && sl_u8(b,off+7)==30 &&
   sl_u8(b,off+8)==92  && sl_u8(b,off+9)==126 && sl_u8(b,off+10)==8  && sl_u8(b,off+11)==65 &&
   sl_u8(b,off+12)==178 && sl_u8(b,off+13)==42 && sl_u8(b,off+14)==185 && sl_u8(b,off+15)==3) ? 1 : 0;

effect(mmap)
fn sl_e4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  let _0 = sl_sb(b, o, c0) in
  let _1 = sl_sb(b, o + 1, c1) in
  let _2 = sl_sb(b, o + 2, c2) in
  let _3 = sl_sb(b, o + 3, c3) in
  o + 4 + ((_0 + _1 + _2 + _3) & 0);

effect(mmap, write)
fn sl_emit_pass(b:int) -> int =
  let o = sl_e4(b, 30720, 83, 76, 72, 68) in  // SLHD
  let o = sl_e4(b, o,     83, 65, 95, 70) in  // SA_F
  let o = sl_e4(b, o,     73, 80, 83, 50) in  // IPS2
  let o = sl_e4(b, o,     48, 53, 61, 80) in  // 05=P
  let o = sl_e4(b, o,     65, 83, 83, 32) in  // ASS 
  let o = sl_e4(b, o,     68, 69, 84, 95) in  // DET_
  let o = sl_e4(b, o,     86, 69, 67, 61) in  // VEC=
  let o = sl_e4(b, o,     49, 32, 78, 69) in  // 1 NE
  let o = sl_e4(b, o,     71, 61, 52, 47) in  // G=4/
  let _0 = sl_sb(b, o, 52) in
  let _1 = sl_sb(b, o + 1, 10) in
  sys_write(1, b + 30720 + ((_0 + _1) & 0), 38);

effect(mmap, write)
fn sl_run_all(b:int) -> int =
  let _rc = sl_init_rc(b) in
  let _s0 = iterate(init_seq_step, 16, _rc, b, 1024, 1) in
  let _s1 = iterate(init_seq_step, 16, _s0, b, 1040, 17) in
  let _s2 = iterate(init_seq_step, 16, _s1, b, 1056, 33) in
  let _s3 = iterate(init_seq_step, 16, _s2, b, 1088, 49) in
  let _m0 = init_msg(b + _s3, 1104) in
  let _kg = slh_keygen(b + _m0) in
  let ok_pk = check_pk_root(b + _kg, 1072) in
  let _sg = slh_sign(b, 1104, 29, 1088, 8192) in
  let ok_r  = check_r(b + _sg, 8192) in
  let ok_vf = slh_verify(b, 1104, 29, 8192, 17088, 32768) in
  let _bm = sl_copy(b, 2800, 1104, 29) in
  let _bm2 = sl_sb(b + _bm, 2828, 103) in
  let n_msg = slh_verify(b + _bm2, 2800, 29, 8192, 17088, 32768) == 0 ? 1 : 0 in
  let _bs = sl_sb(b, 8292, sl_u8(b, 8292) ^ 1) in
  let n_sig = slh_verify(b + _bs, 1104, 29, 8192, 17088, 32768) == 0 ? 1 : 0 in
  let _rs = sl_sb(b, 8292, sl_u8(b, 8292) ^ 1) in
  let _bp = sl_copy(b + _rs, 2700, 32768, 32) in
  let _bp2 = sl_sb(b + _bp, 2720, sl_u8(b, 2720) ^ 1) in
  let n_pk = slh_verify(b + _bp2, 1104, 29, 8192, 17088, 2700) == 0 ? 1 : 0 in
  let n_tr = slh_verify(b, 1104, 29, 8192, 17087, 32768) == 0 ? 1 : 0 in
  let neg = n_msg + n_sig + n_pk + n_tr in
  (ok_pk == 1 && ok_r == 1 && ok_vf == 1 && neg == 4) ? (
    let _w = sl_emit_pass(b) in 0
  ) : (
    ok_pk == 0 ? 11 :
    ok_r  == 0 ? 12 :
    ok_vf == 0 ? 13 :
    n_msg == 0 ? 14 :
    n_sig == 0 ? 15 :
    n_pk  == 0 ? 16 :
    17
  );

effect(mmap, write, exit_group)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(65536) in
  b <= 0 ? sys_exit(90) : sys_exit(sl_run_all(b));
