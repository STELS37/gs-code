import "gs_pqc_keccak_lib.gs"
// Pure-GS zero-libc FIPS 205 SLH-DSA-SHAKE-128f (Level 1, stateless hash-based signature)
// Strictly PQC-Only: native 64-bit Keccak-f[1600] / SHAKE256, WOTS+, FORS, XMSS, Hypertree.
// Parameters (FIPS 205 Table 2): n=16, h=66, d=22, h'=3, a=6, k=33, lg_w=4, w=16, len=35, m=34.
// Sizes: PK=32 B, SK=64 B, SIG=17088 B.

/// Read unsigned byte at offset from buffer ((b:int, off:int) -> int, effect(mmap)).
effect(mmap) fn sl_u8(b:int, off:int) -> int = buf_byte(b, off) & 255;

/// Write low 8 bits of byte value into buffer at offset ((b:int, off:int, v:int) -> int, effect(mmap)).
effect(mmap) fn sl_sb(b:int, off:int, v:int) -> int = buf_set_byte(b, off, v & 255) & 0;

/// Read unaligned 32-bit little-endian word from buffer ((b:int, off:int) -> int, effect(mmap)).
effect(mmap) fn sl_get32_le(b:int, off:int) -> int =
  (buf_u64(b, off & -8) >> ((off & 7) << 3)) & 4294967295;

/// Byte-swap a 32-bit integer between big-endian and little-endian ((v:int) -> int).
fn sl_bswap32(v:int) -> int =
  (((v & 255) << 24) | ((v & 65280) << 8) | ((v >> 8) & 65280) | ((v >> 24) & 255));

/// Write 32-bit integer into buffer at byte offset ((b:int, off:int, v:int) -> int, effect(mmap)).
effect(mmap) fn sl_put32_be(b:int, off:int, v:int) -> int =
  let be = sl_bswap32(v) & 4294967295 in
  (off & 7) == 0 ?
    (buf_set_u64(b, off, (buf_u64(b, off) & -4294967296) | be) & 0) :
  (off & 7) == 4 ?
    (buf_set_u64(b, off - 4, (buf_u64(b, off - 4) & 4294967295) | (be << 32)) & 0) :
  (let _0 = sl_sb(b, off, v >> 24) in
   let _1 = sl_sb(b, off + 1, v >> 16) in
   let _2 = sl_sb(b, off + 2, v >> 8) in
   let _3 = sl_sb(b, off + 3, v) in
   (_0 + _1 + _2 + _3) & 0);

/// Read 32-bit integer from buffer at byte offset ((b:int, off:int) -> int, effect(mmap)).
effect(mmap) fn sl_get32_be(b:int, off:int) -> int =
  (off & 7) == 0 ? sl_bswap32(buf_u64(b, off) & 4294967295) :
  (off & 7) == 4 ? sl_bswap32((buf_u64(b, off - 4) >> 32) & 4294967295) :
  ((sl_u8(b, off) << 24) | (sl_u8(b, off + 1) << 16) | (sl_u8(b, off + 2) << 8) | sl_u8(b, off + 3));

/// Iteration step helper `sl_copy_q_step` (sl copy q step) for SLH-DSA gate (acc:int, i:int, b:int, dst:int, src:int) -> int (effect(mmap)); calls pk64_put_u64.
effect(mmap) fn sl_copy_q_step(acc:int, i:int, b:int, dst:int, src:int) -> int =
  acc + pk64_put_u64(b, dst + i * 8, buf_u64(b, src + i * 8));

/// Iteration step helper `sl_copy_step` (sl copy step) for SLH-DSA gate (acc:int, i:int, b:int, dst:int, src:int) -> int (effect(mmap)); calls sl_sb, sl_u8.
effect(mmap) fn sl_copy_step(acc:int, i:int, b:int, dst:int, src:int) -> int =
  acc + sl_sb(b, dst + i, sl_u8(b, src + i));

/// SLH-DSA gate helper `sl_copy` (sl copy) (b:int, dst:int, src:int, len:int) -> int (effect(mmap)); calls pk64_put_u64.
effect(mmap) fn sl_copy(b:int, dst:int, src:int, len:int) -> int =
  len == 16 ? ((pk64_put_u64(b, dst, buf_u64(b, src)) + pk64_put_u64(b, dst + 8, buf_u64(b, src + 8))) & 0) :
  len == 32 ? ((pk64_put_u64(b, dst, buf_u64(b, src)) + pk64_put_u64(b, dst + 8, buf_u64(b, src + 8)) + pk64_put_u64(b, dst + 16, buf_u64(b, src + 16)) + pk64_put_u64(b, dst + 24, buf_u64(b, src + 24))) & 0) :
  (len > 0 && (len & 7) == 0) ? iterate(sl_copy_q_step, len >> 3, 0, b, dst, src) :
  len > 0 ? iterate(sl_copy_step, len, 0, b, dst, src) : 0;

/// Iteration step helper `sl_zero_q_step` (sl zero q step) for SLH-DSA gate (acc:int, i:int, b:int, dst:int) -> int (effect(mmap)); calls pk64_put_u64.
effect(mmap) fn sl_zero_q_step(acc:int, i:int, b:int, dst:int) -> int =
  acc + pk64_put_u64(b, dst + i * 8, 0);

/// Iteration step helper `sl_zero_step` (sl zero step) for SLH-DSA gate (acc:int, i:int, b:int, dst:int) -> int (effect(mmap)); calls sl_sb.
effect(mmap) fn sl_zero_step(acc:int, i:int, b:int, dst:int) -> int =
  acc + sl_sb(b, dst + i, 0);

/// SLH-DSA gate helper `sl_zero` (sl zero) (b:int, dst:int, len:int) -> int (effect(mmap)); calls pk64_put_u64.
effect(mmap) fn sl_zero(b:int, dst:int, len:int) -> int =
  len == 32 ? ((pk64_put_u64(b, dst, 0) + pk64_put_u64(b, dst + 8, 0) + pk64_put_u64(b, dst + 16, 0) + pk64_put_u64(b, dst + 24, 0)) & 0) :
  (len > 0 && (len & 7) == 0) ? iterate(sl_zero_q_step, len >> 3, 0, b, dst) :
  len > 0 ? iterate(sl_zero_step, len, 0, b, dst) : 0;

/// Iteration step helper `sl_ct_eq_step` (sl ct eq step) for SLH-DSA gate (acc:int, i:int, b:int, a_off:int, b_off:int) -> int (effect(mmap)); calls sl_u8.
effect(mmap) fn sl_ct_eq_step(acc:int, i:int, b:int, a_off:int, b_off:int) -> int =
  acc | (sl_u8(b, a_off + i) ^ sl_u8(b, b_off + i));

/// SLH-DSA gate helper `sl_ct_eq` (sl ct eq) (b:int, a_off:int, b_off:int, len:int) -> int (effect(mmap)).
effect(mmap) fn sl_ct_eq(b:int, a_off:int, b_off:int, len:int) -> int =
  iterate(sl_ct_eq_step, len, 0, b, a_off, b_off) == 0 ? 1 : 0;

// ---- Native 64-bit Keccak-f[1600] (FIPS 202, rate=136 for SHAKE256) ----
/// SLH-DSA gate helper `sl_rotl64` (sl rotl64) (x:int, n:int) -> int (pure).
fn sl_rotl64(x:int, n:int) -> int =
  n == 0 ? x : ((x << n) | ((x >> (64 - n)) & ((1 << n) - 1)));



// ---- Streaming SHAKE256 (rate=136, suffix=0x1F) ----
/// SLH-DSA gate helper `sp_reset` (sp reset) (b:int) -> int (effect(mmap)); calls pk_zero_state_u64, pk_put32_u64.
effect(mmap) fn sp_reset(b:int) -> int =
  let _z = pk_zero_state_u64(b) in
  let _p = pk_put32_u64(b, 4204, 0) in
  (_z + _p) & 0;

/// SLH-DSA gate helper `sp_abs_byte` (sp abs byte) (b:int, v:int) -> int (effect(mmap)); calls sl_get32_le, sl_sb, sl_u8, keccak_f1600.
effect(mmap) fn sp_abs_byte(b:int, v:int) -> int =
  let pos = sl_get32_le(b, 4204) in
  let _x = sl_sb(b, pos, sl_u8(b, pos) ^ (v & 255)) in
  let np = pos + 1 in
  np == 136 ? (let _f = keccak_f1600(b + _x) in pk_put32_u64(b, 4204, 0) + (_f & 0)) : (pk_put32_u64(b, 4204, np) + _x);

/// Iteration step helper `sp_abs_step` (sp abs step) for SLH-DSA gate (acc:int, i:int, b:int, src:int) -> int (effect(mmap)); calls sp_abs_byte, sl_u8.
effect(mmap) fn sp_abs_step(acc:int, i:int, b:int, src:int) -> int =
  acc + sp_abs_byte(b, sl_u8(b, src + i));

/// Iteration step helper `sp_xor_blk136_step` (sp xor blk136 step) for SLH-DSA gate (acc:int, blk:int, b:int, src:int) -> int (effect(mmap)); calls pk64_put_u64.
effect(mmap) fn sp_xor_blk136_step(acc:int, blk:int, b:int, src:int) -> int =
  let p = b + src + blk * 136 in
  let _0  = pk64_put_u64(b, 0,   buf_u64(b, 0)   ^ buf_u64(p, 0)) in
  let _1  = pk64_put_u64(b, 8,   buf_u64(b, 8)   ^ buf_u64(p, 8)) in
  let _2  = pk64_put_u64(b, 16,  buf_u64(b, 16)  ^ buf_u64(p, 16)) in
  let _3  = pk64_put_u64(b, 24,  buf_u64(b, 24)  ^ buf_u64(p, 24)) in
  let _4  = pk64_put_u64(b, 32,  buf_u64(b, 32)  ^ buf_u64(p, 32)) in
  let _5  = pk64_put_u64(b, 40,  buf_u64(b, 40)  ^ buf_u64(p, 40)) in
  let _6  = pk64_put_u64(b, 48,  buf_u64(b, 48)  ^ buf_u64(p, 48)) in
  let _7  = pk64_put_u64(b, 56,  buf_u64(b, 56)  ^ buf_u64(p, 56)) in
  let _8  = pk64_put_u64(b, 64,  buf_u64(b, 64)  ^ buf_u64(p, 64)) in
  let _9  = pk64_put_u64(b, 72,  buf_u64(b, 72)  ^ buf_u64(p, 72)) in
  let _10 = pk64_put_u64(b, 80,  buf_u64(b, 80)  ^ buf_u64(p, 80)) in
  let _11 = pk64_put_u64(b, 88,  buf_u64(b, 88)  ^ buf_u64(p, 88)) in
  let _12 = pk64_put_u64(b, 96,  buf_u64(b, 96)  ^ buf_u64(p, 96)) in
  let _13 = pk64_put_u64(b, 104, buf_u64(b, 104) ^ buf_u64(p, 104)) in
  let _14 = pk64_put_u64(b, 112, buf_u64(b, 112) ^ buf_u64(p, 112)) in
  let _15 = pk64_put_u64(b, 120, buf_u64(b, 120) ^ buf_u64(p, 120)) in
  let _16 = pk64_put_u64(b, 128, buf_u64(b, 128) ^ buf_u64(p, 128)) in
  let _f = keccak_f1600(b + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16) & 0)) in
  acc + (_f & 0);

/// Iteration step helper `sp_xor_q_step` (sp xor q step) for SLH-DSA gate (acc:int, i:int, b:int, src:int) -> int (effect(mmap)); calls pk64_put_u64.
effect(mmap) fn sp_xor_q_step(acc:int, i:int, b:int, src:int) -> int =
  let off = i * 8 in
  acc + pk64_put_u64(b, off, buf_u64(b, off) ^ buf_u64(b, src + off));

/// SLH-DSA gate helper `sp_abs` (sp abs) (b:int, src:int, len:int) -> int (effect(mmap)); calls sl_get32_le, pk_put32_u64.
effect(mmap) fn sp_abs(b:int, src:int, len:int) -> int =
  let pos = sl_get32_le(b, 4204) in
  (pos == 0 && len >= 136) ? (
    let full = len / 136 in
    let rem = len - full * 136 in
    let _bf = iterate(sp_xor_blk136_step, full, 0, b, src) in
    let s2 = src + full * 136 in
    let r8 = rem >> 3 in
    let rtail = rem & 7 in
    let _q = r8 > 0 ? iterate(sp_xor_q_step, r8, _bf & 0, b, s2) : (_bf & 0) in
    let _p = pk_put32_u64(b + (_q & 0), 4204, r8 * 8) in
    rtail > 0 ? iterate(sp_abs_step, rtail, _p & 0, b, s2 + r8 * 8) : (_p & 0)
  ) : (len > 0 ? iterate(sp_abs_step, len, 0, b, src) : 0);

/// SLH-DSA gate helper `sp_fin_sq` (sp fin sq) (b:int, dst:int, out_len:int) -> int (effect(mmap)); calls sl_get32_le, sl_sb, sl_u8, keccak_f1600.
effect(mmap) fn sp_fin_sq(b:int, dst:int, out_len:int) -> int =
  let pos = sl_get32_le(b, 4204) in
  let _p0 = sl_sb(b, pos, sl_u8(b, pos) ^ 31) in
  let _p1 = sl_sb(b, 135, sl_u8(b, 135) ^ 128) in
  let _f = keccak_f1600(b + _p0 + _p1) in
  let _c = out_len == 16 ? (
    let bf = b + (_f & 0) in
    (pk64_put_u64(bf, dst, buf_u64(bf, 0)) + pk64_put_u64(bf, dst + 8, buf_u64(bf, 8))) & 0
  ) : sl_copy(b + (_f & 0), dst, 0, out_len) in
  _c & 0;

// ---- FIPS 205 ADRS (32 B, big-endian) ----
/// SLH-DSA gate helper `adrs_zero` (adrs zero) (b:int, a:int) -> int (effect(mmap)); calls sl_zero.
effect(mmap) fn adrs_zero(b:int, a:int) -> int = sl_zero(b, a, 32);

/// SLH-DSA gate helper `adrs_set_layer` (adrs set layer) (b:int, a:int, l:int) -> int (effect(mmap)); calls sl_put32_be.
effect(mmap) fn adrs_set_layer(b:int, a:int, l:int) -> int = sl_put32_be(b, a, l);

/// SLH-DSA gate helper `adrs_set_tree` (adrs set tree) (b:int, a:int, t:int) -> int (effect(mmap)); calls sl_bswap32.
effect(mmap) fn adrs_set_tree(b:int, a:int, t:int) -> int =
  let _z = buf_set_u64(b, a, buf_u64(b, a) & 4294967295) in
  let _hl = buf_set_u64(b, a + 8, (sl_bswap32(t >> 32) & 4294967295) | ((sl_bswap32(t) & 4294967295) << 32)) in
  (_z + _hl) & 0;

/// SLH-DSA gate helper `adrs_set_type` (adrs set type) (b:int, a:int, ty:int) -> int (effect(mmap)); calls sl_bswap32.
effect(mmap) fn adrs_set_type(b:int, a:int, ty:int) -> int =
  let _t = buf_set_u64(b, a + 16, sl_bswap32(ty) & 4294967295) in
  let _z = buf_set_u64(b, a + 24, 0) in
  (_t + _z) & 0;

/// SLH-DSA gate helper `adrs_set_kp` (adrs set kp) (b:int, a:int, kp:int) -> int (effect(mmap)); calls sl_put32_be.
effect(mmap) fn adrs_set_kp(b:int, a:int, kp:int) -> int = sl_put32_be(b, a + 20, kp);

/// SLH-DSA gate helper `adrs_get_kp` (adrs get kp) (b:int, a:int) -> int (effect(mmap)); calls sl_get32_be.
effect(mmap) fn adrs_get_kp(b:int, a:int) -> int = sl_get32_be(b, a + 20);

/// SLH-DSA gate helper `adrs_set_chain` (adrs set chain) (b:int, a:int, c:int) -> int (effect(mmap)); calls sl_put32_be.
effect(mmap) fn adrs_set_chain(b:int, a:int, c:int) -> int = sl_put32_be(b, a + 24, c);

/// SLH-DSA gate helper `adrs_set_th` (adrs set th) (b:int, a:int, th:int) -> int (effect(mmap)); calls sl_put32_be.
effect(mmap) fn adrs_set_th(b:int, a:int, th:int) -> int = sl_put32_be(b, a + 24, th);

/// SLH-DSA gate helper `adrs_set_hash` (adrs set hash) (b:int, a:int, h:int) -> int (effect(mmap)); calls sl_put32_be.
effect(mmap) fn adrs_set_hash(b:int, a:int, h:int) -> int = sl_put32_be(b, a + 28, h);

/// SLH-DSA gate helper `adrs_set_ti` (adrs set ti) (b:int, a:int, ti:int) -> int (effect(mmap)); calls sl_put32_be.
effect(mmap) fn adrs_set_ti(b:int, a:int, ti:int) -> int = sl_put32_be(b, a + 28, ti);

/// SLH-DSA gate helper `adrs_get_ti` (adrs get ti) (b:int, a:int) -> int (effect(mmap)); calls sl_get32_be.
effect(mmap) fn adrs_get_ti(b:int, a:int) -> int = sl_get32_be(b, a + 28);

/// ---- FIPS 205 SHAKE256 instantiations (n=16, m=34) ----
/// Fast single-block helpers (64B / 80B < 136B)
effect(mmap) fn s256_fast_64(b:int, pk_seed:int, adrs:int, ml:int, dst:int) -> int =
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

/// SLH-DSA gate helper `s256_fast_80` (s256 fast 80) (b:int, pk_seed:int, adrs:int, ml:int, dst:int) -> int (effect(mmap)).
effect(mmap) fn s256_fast_80(b:int, pk_seed:int, adrs:int, ml:int, dst:int) -> int =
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

/// SLH-DSA gate helper `s256_fast_long` (s256 fast long) (b:int, pk_seed:int, adrs:int, ml:int, mlen:int, dst:int) -> int (effect(mmap)).
effect(mmap) fn s256_fast_long(b:int, pk_seed:int, adrs:int, ml:int, mlen:int, dst:int) -> int =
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
  let _10 = buf_set_u64(b, 80,  buf_u64(b, ml + 32)) in
  let _11 = buf_set_u64(b, 88,  buf_u64(b, ml + 40)) in
  let _12 = buf_set_u64(b, 96,  buf_u64(b, ml + 48)) in
  let _13 = buf_set_u64(b, 104, buf_u64(b, ml + 56)) in
  let _14 = buf_set_u64(b, 112, buf_u64(b, ml + 64)) in
  let _15 = buf_set_u64(b, 120, buf_u64(b, ml + 72)) in
  let _16 = buf_set_u64(b, 128, buf_u64(b, ml + 80)) in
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
  let _p  = pk_put32_u64(bf, 4204, 0) in
  let _a  = sp_abs(bf + _p, ml + 88, mlen - 88) in
  sp_fin_sq(bf + _a, dst, 16);

/// SLH-DSA gate helper `s256_seed_adrs_ml` (s256 seed adrs ml) (b:int, pk_seed:int, adrs:int, ml:int, mlen:int, dst:int) -> int (effect(mmap)); calls s256_fast_64, s256_fast_80, s256_fast_long, sp_reset.
effect(mmap) fn s256_seed_adrs_ml(b:int, pk_seed:int, adrs:int, ml:int, mlen:int, dst:int) -> int =
  mlen == 16 ? s256_fast_64(b, pk_seed, adrs, ml, dst) :
  mlen == 32 ? s256_fast_80(b, pk_seed, adrs, ml, dst) :
  mlen >= 88 ? s256_fast_long(b, pk_seed, adrs, ml, mlen, dst) :
  (let _r = sp_reset(b) in
   let _0 = sp_abs(b + _r, pk_seed, 16) in
   let _1 = sp_abs(b + _0, adrs, 32) in
   let _2 = sp_abs(b + _1, ml, mlen) in
   sp_fin_sq(b + _2, dst, 16));

/// SLH-DSA gate helper `s256_h_msg` (s256 h msg) (b:int, r_off:int, pk_sr:int, msg:int, mlen:int, dst:int) -> int (effect(mmap)); calls sp_reset, sp_abs, sp_fin_sq.
effect(mmap) fn s256_h_msg(b:int, r_off:int, pk_sr:int, msg:int, mlen:int, dst:int) -> int =
  let pk_seed = (pk_sr >> 32) & 4294967295 in
  let pk_root = pk_sr & 4294967295 in
  let _r = sp_reset(b) in
  let _0 = sp_abs(b + _r, r_off, 16) in
  let _1 = sp_abs(b + _0, pk_seed, 16) in
  let _2 = sp_abs(b + _1, pk_root, 16) in
  let _3 = sp_abs(b + _2, msg, mlen) in
  sp_fin_sq(b + _3, dst, 34);

/// SLH-DSA gate helper `s256_prf_msg` (s256 prf msg) (b:int, sk_prf:int, opt_rand:int, msg:int, mlen:int, dst:int) -> int (effect(mmap)); calls sp_reset, sp_abs, sp_fin_sq.
effect(mmap) fn s256_prf_msg(b:int, sk_prf:int, opt_rand:int, msg:int, mlen:int, dst:int) -> int =
  let _r = sp_reset(b) in
  let _0 = sp_abs(b + _r, sk_prf, 16) in
  let _1 = sp_abs(b + _0, opt_rand, 16) in
  let _2 = sp_abs(b + _1, msg, mlen) in
  sp_fin_sq(b + _2, dst, 16);

// ---- WOTS+ (w=16, lg_w=4, len1=32, len2=3, len=35) ----
/// Iteration step helper `wots_msg_step` (wots msg step) for SLH-DSA gate (acc:int, i:int, b:int, msg_off:int, out_off:int) -> int (effect(mmap)); calls sl_u8, sl_sb.
effect(mmap) fn wots_msg_step(acc:int, i:int, b:int, msg_off:int, out_off:int) -> int =
  let byte_v = sl_u8(b, msg_off + i) in
  let n0 = (byte_v >> 4) & 15 in
  let n1 = byte_v & 15 in
  let _0 = sl_sb(b, out_off + i * 2, n0) in
  let _1 = sl_sb(b, out_off + i * 2 + 1, n1) in
  acc + (15 - n0) + (15 - n1);

/// SLH-DSA gate helper `wots_encode_msg` (wots encode msg) (b:int, msg_off:int, out_off:int) -> int (effect(mmap)); calls sl_sb.
effect(mmap) fn wots_encode_msg(b:int, msg_off:int, out_off:int) -> int =
  let csum = iterate(wots_msg_step, 16, 0, b, msg_off, out_off) in
  let _0 = sl_sb(b, out_off + 32, (csum >> 8) & 15) in
  let _1 = sl_sb(b, out_off + 33, (csum >> 4) & 15) in
  let _2 = sl_sb(b, out_off + 34, csum & 15) in
  (_0 + _1 + _2) & 0;

/// Iteration step helper `chain_fast_step` (chain fast step) for SLH-DSA gate (acc:int, k:int, b:int, pa:int, start:int) -> int (effect(mmap)); calls sl_bswap32.
effect(mmap) fn chain_fast_step(acc:int, k:int, b:int, pa:int, start:int) -> int =
  let pk_seed = (pa >> 32) & 4294967295 in
  let adrs = pa & 4294967295 in
  let bf = b + (acc & 0) in
  let m0 = k == 0 ? buf_u64(bf, 48) : buf_u64(bf, 0) in
  let m1 = k == 0 ? buf_u64(bf, 56) : buf_u64(bf, 8) in
  let a3 = (buf_u64(bf, adrs + 24) & 4294967295) | (sl_bswap32(start + k) << 32) in
  let _0  = buf_set_u64(bf, 0,   buf_u64(bf, pk_seed)) in
  let _1  = buf_set_u64(bf, 8,   buf_u64(bf, pk_seed + 8)) in
  let _2  = buf_set_u64(bf, 16,  buf_u64(bf, adrs)) in
  let _3  = buf_set_u64(bf, 24,  buf_u64(bf, adrs + 8)) in
  let _4  = buf_set_u64(bf, 32,  buf_u64(bf, adrs + 16)) in
  let _5  = buf_set_u64(bf, 40,  a3) in
  let _6  = buf_set_u64(bf, 48,  m0) in
  let _7  = buf_set_u64(bf, 56,  m1) in
  let _8  = buf_set_u64(bf, 64,  31) in
  let _9  = buf_set_u64(bf, 72,  0) in
  let _10 = buf_set_u64(bf, 80,  0) in
  let _11 = buf_set_u64(bf, 88,  0) in
  let _12 = buf_set_u64(bf, 96,  0) in
  let _13 = buf_set_u64(bf, 104, 0) in
  let _14 = buf_set_u64(bf, 112, 0) in
  let _15 = buf_set_u64(bf, 120, 0) in
  let _16 = buf_set_u64(bf, 128, -9223372036854775808) in
  let _17 = buf_set_u64(bf, 136, 0) in
  let _18 = buf_set_u64(bf, 144, 0) in
  let _19 = buf_set_u64(bf, 152, 0) in
  let _20 = buf_set_u64(bf, 160, 0) in
  let _21 = buf_set_u64(bf, 168, 0) in
  let _22 = buf_set_u64(bf, 176, 0) in
  let _23 = buf_set_u64(bf, 184, 0) in
  let _24 = buf_set_u64(bf, 192, 0) in
  keccak_f1600(bf + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24) & 0)) & 0;

/// SLH-DSA gate helper `wots_chain` (wots chain) (b:int, buf:int, start:int, steps:int, pk_seed:int, adrs:int) -> int (effect(mmap)); calls sl_bswap32.
effect(mmap) fn wots_chain(b:int, buf:int, start:int, steps:int, pk_seed:int, adrs:int) -> int =
  steps <= 0 ? 0 :
  (let _m0 = buf_set_u64(b, 48, buf_u64(b, buf)) in
   let _m1 = buf_set_u64(b, 56, buf_u64(b, buf + 8)) in
   let _f = iterate(chain_fast_step, steps, (_m0 + _m1) & 0, b, (pk_seed << 32) | (adrs & 4294967295), start) in
   let bf = b + (_f & 0) in
   let _w0 = buf_set_u64(bf, buf, buf_u64(bf, 0)) in
   let _w1 = buf_set_u64(bf, buf + 8, buf_u64(bf, 8)) in
   let _ah = buf_set_u64(bf, adrs + 24, (buf_u64(bf, adrs + 24) & 4294967295) | (sl_bswap32(start + steps - 1) << 32)) in
   (_w0 + _w1 + _ah) & 0);

/// Iteration step helper `wots_pkgen_step` (wots pkgen step) for SLH-DSA gate (acc:int, i:int, b:int, seeds:int, adrs_p:int) -> int (effect(mmap)); calls adrs_set_chain, s256_seed_adrs_ml, wots_chain.
effect(mmap) fn wots_pkgen_step(acc:int, i:int, b:int, seeds:int, adrs_p:int) -> int =
  let sk_seed = (seeds >> 32) & 4294967295 in
  let pk_seed = seeds & 4294967295 in
  let adrs = (adrs_p >> 32) & 4294967295 in
  let sk_adrs = adrs_p & 4294967295 in
  let _c0 = adrs_set_chain(b, sk_adrs, i) in
  let _p  = s256_seed_adrs_ml(b + _c0, pk_seed, sk_adrs, sk_seed, 16, 1408 + i * 16) in
  let _c1 = adrs_set_chain(b + _p, adrs, i) in
  let _ch = wots_chain(b + _c1, 1408 + i * 16, 0, 15, pk_seed, adrs) in
  acc + (_ch & 0);

/// SLH-DSA gate helper `wots_pkgen` (wots pkgen) (b:int, sk_seed:int, pk_seed:int, adrs:int, dst:int) -> int (effect(mmap)); calls adrs_get_kp, sl_copy, adrs_set_type, adrs_set_kp.
effect(mmap) fn wots_pkgen(b:int, sk_seed:int, pk_seed:int, adrs:int, dst:int) -> int =
  let kp = adrs_get_kp(b, adrs) in
  let _0 = sl_copy(b, 1216, adrs, 32) in
  let _1 = adrs_set_type(b + _0, 1216, 5) in
  let _2 = adrs_set_kp(b + _1, 1216, kp) in
  let _3 = iterate(wots_pkgen_step, 35, _2 & 0, b, (sk_seed << 32) | (pk_seed & 4294967295), (adrs << 32) | 1216) in
  let _4 = sl_copy(b + _3, 1216, adrs, 32) in
  let _5 = adrs_set_type(b + _4, 1216, 1) in
  let _6 = adrs_set_kp(b + _5, 1216, kp) in
  s256_seed_adrs_ml(b + _6, pk_seed, 1216, 1408, 560, dst);

/// Iteration step helper `wots_sign_step` (wots sign step) for SLH-DSA gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls sl_get32_le, sl_u8, adrs_set_chain, s256_seed_adrs_ml.
effect(mmap) fn wots_sign_step(acc:int, i:int, b:int) -> int =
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

/// SLH-DSA gate helper `wots_sign` (wots sign) (b:int, m_off:int, sk_seed:int, pk_seed:int, adrs:int, sig_off:int) -> int (effect(mmap)); calls wots_encode_msg, adrs_get_kp, sl_copy, adrs_set_type.
effect(mmap) fn wots_sign(b:int, m_off:int, sk_seed:int, pk_seed:int, adrs:int, sig_off:int) -> int =
  let _em = wots_encode_msg(b, m_off, 1296) in
  let kp = adrs_get_kp(b, adrs) in
  let _0 = sl_copy(b + _em, 1216, adrs, 32) in
  let _1 = adrs_set_type(b + _0, 1216, 5) in
  let _2 = adrs_set_kp(b + _1, 1216, kp) in
  let _p0 = pk_put32_u64(b + _2, 4240, sk_seed) in
  let _p1 = pk_put32_u64(b + _p0, 4244, pk_seed) in
  let _p2 = pk_put32_u64(b + _p1, 4248, adrs) in
  let _p3 = pk_put32_u64(b + _p2, 4252, sig_off) in
  iterate(wots_sign_step, 35, _p3 & 0, b);

/// Iteration step helper `wots_pkfs_step` (wots pkfs step) for SLH-DSA gate (acc:int, i:int, b:int, sig_off:int, pa:int) -> int (effect(mmap)); calls sl_u8, sl_copy, adrs_set_chain, wots_chain.
effect(mmap) fn wots_pkfs_step(acc:int, i:int, b:int, sig_off:int, pa:int) -> int =
  let pk_seed = (pa >> 32) & 4294967295 in
  let adrs = pa & 4294967295 in
  let st = sl_u8(b, 1296 + i) in
  let _cp = sl_copy(b, 1408 + i * 16, sig_off + i * 16, 16) in
  let _c1 = adrs_set_chain(b + _cp, adrs, i) in
  let _ch = wots_chain(b + _c1, 1408 + i * 16, st, 15 - st, pk_seed, adrs) in
  acc + (_ch & 0);

/// SLH-DSA gate helper `wots_pk_from_sig` (wots pk from sig) (b:int, sig_off:int, m_off:int, pk_seed:int, adrs:int, dst:int) -> int (effect(mmap)); calls wots_encode_msg, adrs_get_kp, sl_copy, adrs_set_type.
effect(mmap) fn wots_pk_from_sig(b:int, sig_off:int, m_off:int, pk_seed:int, adrs:int, dst:int) -> int =
  let _em = wots_encode_msg(b, m_off, 1296) in
  let kp = adrs_get_kp(b, adrs) in
  let _3 = iterate(wots_pkfs_step, 35, _em & 0, b, sig_off, (pk_seed << 32) | (adrs & 4294967295)) in
  let _4 = sl_copy(b + _3, 1216, adrs, 32) in
  let _5 = adrs_set_type(b + _4, 1216, 1) in
  let _6 = adrs_set_kp(b + _5, 1216, kp) in
  s256_seed_adrs_ml(b + _6, pk_seed, 1216, 1408, 560, dst);

// ---- XMSS (h'=3, 8 leaves, iterative bottom-up at 28000) ----
/// Iteration step helper `xmss_leaf_step` (xmss leaf step) for SLH-DSA gate (acc:int, t:int, b:int) -> int (effect(mmap)); calls sl_get32_le, adrs_set_type, adrs_set_kp, wots_pkgen.
effect(mmap) fn xmss_leaf_step(acc:int, t:int, b:int) -> int =
  let sk_seed = sl_get32_le(b, 4352) in
  let pk_seed = sl_get32_le(b, 4356) in
  let adrs    = sl_get32_le(b, 4360) in
  let base_i  = sl_get32_le(b, 4364) in
  let _0 = adrs_set_type(b, adrs, 0) in
  let _1 = adrs_set_kp(b + _0, adrs, base_i + t) in
  acc + wots_pkgen(b + _1, sk_seed, pk_seed, adrs, 28000 + t * 16);

/// Iteration step helper `xmss_merge_step` (xmss merge step) for SLH-DSA gate (acc:int, t:int, b:int) -> int (effect(mmap)); calls sl_get32_le, adrs_set_type, adrs_set_th, adrs_set_ti.
effect(mmap) fn xmss_merge_step(acc:int, t:int, b:int) -> int =
  let pk_seed = sl_get32_le(b, 4356) in
  let adrs    = sl_get32_le(b, 4360) in
  let lvl     = sl_get32_le(b, 4368) in
  let base_p  = sl_get32_le(b, 4372) in
  let _0 = adrs_set_type(b, adrs, 2) in
  let _1 = adrs_set_th(b + _0, adrs, lvl) in
  let _2 = adrs_set_ti(b + _1, adrs, base_p + t) in
  acc + s256_seed_adrs_ml(b + _2, pk_seed, adrs, 28000 + t * 32, 32, 28000 + t * 16);

/// Iteration step helper `xmss_lvl_step` (xmss lvl step) for SLH-DSA gate (acc:int, l:int, b:int) -> int (effect(mmap)); calls sl_get32_le, pk_put32_u64.
effect(mmap) fn xmss_lvl_step(acc:int, l:int, b:int) -> int =
  let z       = sl_get32_le(b, 4376) in
  let idx     = sl_get32_le(b, 4380) in
  let lvl     = l + 1 in
  let cnt     = 1 << (z - lvl) in
  let base_p  = idx << (z - lvl) in
  let _p0 = pk_put32_u64(b, 4368, lvl) in
  let _p1 = pk_put32_u64(b + _p0, 4372, base_p) in
  acc + iterate(xmss_merge_step, cnt, _p1 & 0, b);

/// SLH-DSA gate helper `xmss_node` (xmss node) (b:int, seeds:int, idx:int, z:int, adrs:int, dst:int) -> int (effect(mmap)); calls pk_put32_u64, sl_copy.
effect(mmap) fn xmss_node(b:int, seeds:int, idx:int, z:int, adrs:int, dst:int) -> int =
  let sk_seed = (seeds >> 32) & 4294967295 in
  let pk_seed = seeds & 4294967295 in
  let _p0 = pk_put32_u64(b, 4352, sk_seed) in
  let _p1 = pk_put32_u64(b + _p0, 4356, pk_seed) in
  let _p2 = pk_put32_u64(b + _p1, 4360, adrs) in
  let _p3 = pk_put32_u64(b + _p2, 4364, idx << z) in
  let _p4 = pk_put32_u64(b + _p3, 4376, z) in
  let _p5 = pk_put32_u64(b + _p4, 4380, idx) in
  let cnt0 = 1 << z in
  let _lf = iterate(xmss_leaf_step, cnt0, _p5 & 0, b) in
  let _lv = z > 0 ? iterate(xmss_lvl_step, z, _lf & 0, b) : (_lf & 0) in
  sl_copy(b + _lv, dst, 28000, 16);

/// Iteration step helper `xmss_auth_step` (xmss auth step) for SLH-DSA gate (acc:int, j:int, b:int) -> int (effect(mmap)); calls sl_get32_le, xmss_node.
effect(mmap) fn xmss_auth_step(acc:int, j:int, b:int) -> int =
  let sk_seed = sl_get32_le(b, 4260) in
  let idx     = sl_get32_le(b, 4264) in
  let pk_seed = sl_get32_le(b, 4268) in
  let adrs    = sl_get32_le(b, 4272) in
  let sig_off = sl_get32_le(b, 4276) in
  let k = (idx >> j) ^ 1 in
  let _n = xmss_node(b, (sk_seed << 32) | (pk_seed & 4294967295), k, j, adrs, sig_off + 560 + j * 16) in
  acc + (_n & 0);

/// SLH-DSA gate helper `xmss_sign` (xmss sign) (b:int, m_off:int, seeds:int, idx:int, adrs:int, sig_off:int) -> int (effect(mmap)); calls pk_put32_u64, adrs_set_type, adrs_set_kp, wots_sign.
effect(mmap) fn xmss_sign(b:int, m_off:int, seeds:int, idx:int, adrs:int, sig_off:int) -> int =
  let sk_seed = (seeds >> 32) & 4294967295 in
  let pk_seed = seeds & 4294967295 in
  let _p0 = pk_put32_u64(b, 4260, sk_seed) in
  let _p1 = pk_put32_u64(b + _p0, 4264, idx) in
  let _p2 = pk_put32_u64(b + _p1, 4268, pk_seed) in
  let _p3 = pk_put32_u64(b + _p2, 4272, adrs) in
  let _p4 = pk_put32_u64(b + _p3, 4276, sig_off) in
  let _a = iterate(xmss_auth_step, 3, _p4 & 0, b) in
  let _0 = adrs_set_type(b + _a, adrs, 0) in
  let _1 = adrs_set_kp(b + _0, adrs, idx) in
  wots_sign(b + _1, m_off, sk_seed, pk_seed, adrs, sig_off);

/// Iteration step helper `xmss_up_step` (xmss up step) for SLH-DSA gate (acc:int, k:int, b:int) -> int (effect(mmap)); calls sl_get32_le, adrs_set_th, adrs_get_ti, adrs_set_ti.
effect(mmap) fn xmss_up_step(acc:int, k:int, b:int) -> int =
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

/// SLH-DSA gate helper `xmss_pk_from_sig` (xmss pk from sig) (b:int, idx:int, sig_off:int, m_off:int, pa:int, dst:int) -> int (effect(mmap)); calls adrs_set_type, adrs_set_kp, wots_pk_from_sig, adrs_set_ti.
effect(mmap) fn xmss_pk_from_sig(b:int, idx:int, sig_off:int, m_off:int, pa:int, dst:int) -> int =
  let pk_seed = (pa >> 32) & 4294967295 in
  let adrs = pa & 4294967295 in
  let _0 = adrs_set_type(b, adrs, 0) in
  let _1 = adrs_set_kp(b + _0, adrs, idx) in
  let _w = wots_pk_from_sig(b + _1, sig_off, m_off, pk_seed, adrs, dst) in
  let _2 = adrs_set_type(b + _w, adrs, 2) in
  let _3 = adrs_set_ti(b + _2, adrs, idx) in
  let _p0 = pk_put32_u64(b + _3, 4280, idx) in
  let _p1 = pk_put32_u64(b + _p0, 4284, sig_off) in
  let _p2 = pk_put32_u64(b + _p1, 4288, pk_seed) in
  let _p3 = pk_put32_u64(b + _p2, 4292, adrs) in
  let _p4 = pk_put32_u64(b + _p3, 4296, dst) in
  iterate(xmss_up_step, 3, _p4 & 0, b);

/// ---- FORS (a=6, k=33, 64 leaves/tree) ----
/// base_2b(md, 6, 33) -> 1344..1376
effect(mmap) fn base2b6_step(acc:int, i:int, b:int, md_off:int, out_off:int) -> int =
  let bit_pos = i * 6 in
  let byte_i = bit_pos / 8 in
  let shift = bit_pos - byte_i * 8 in
  let b0 = sl_u8(b, md_off + byte_i) in
  let b1 = sl_u8(b, md_off + byte_i + 1) in
  let val = (((b0 << 8) | b1) >> (10 - shift)) & 63 in
  acc + sl_sb(b, out_off + i, val);

/// SLH-DSA gate helper `fors_skgen` (fors skgen) (b:int, sk_seed:int, pk_seed:int, adrs:int, idx:int, dst:int) -> int (effect(mmap)); calls adrs_get_kp, sl_copy, adrs_set_type, adrs_set_kp.
effect(mmap) fn fors_skgen(b:int, sk_seed:int, pk_seed:int, adrs:int, idx:int, dst:int) -> int =
  let kp = adrs_get_kp(b, adrs) in
  let _0 = sl_copy(b, 1216, adrs, 32) in
  let _1 = adrs_set_type(b + _0, 1216, 6) in
  let _2 = adrs_set_kp(b + _1, 1216, kp) in
  let _3 = adrs_set_ti(b + _2, 1216, idx) in
  s256_seed_adrs_ml(b + _3, pk_seed, 1216, sk_seed, 16, dst);

/// Iteration step helper `fors_leaf_step` (fors leaf step) for SLH-DSA gate (acc:int, t:int, b:int) -> int (effect(mmap)); calls sl_get32_le, fors_skgen, adrs_set_th, adrs_set_ti.
effect(mmap) fn fors_leaf_step(acc:int, t:int, b:int) -> int =
  let sk_seed = sl_get32_le(b, 4392) in
  let pk_seed = sl_get32_le(b, 4396) in
  let adrs    = sl_get32_le(b, 4400) in
  let base_i  = sl_get32_le(b, 4404) in
  let ii      = base_i + t in
  let _s = fors_skgen(b, sk_seed, pk_seed, adrs, ii, 2600) in
  let _0 = adrs_set_th(b + _s, adrs, 0) in
  let _1 = adrs_set_ti(b + _0, adrs, ii) in
  acc + s256_seed_adrs_ml(b + _1, pk_seed, adrs, 2600, 16, 28512 + t * 16);

/// Iteration step helper `fors_merge_step` (fors merge step) for SLH-DSA gate (acc:int, t:int, b:int) -> int (effect(mmap)); calls sl_get32_le, adrs_set_th, adrs_set_ti, s256_seed_adrs_ml.
effect(mmap) fn fors_merge_step(acc:int, t:int, b:int) -> int =
  let pk_seed = sl_get32_le(b, 4396) in
  let adrs    = sl_get32_le(b, 4400) in
  let lvl     = sl_get32_le(b, 4408) in
  let base_p  = sl_get32_le(b, 4412) in
  let _0 = adrs_set_th(b, adrs, lvl) in
  let _1 = adrs_set_ti(b + _0, adrs, base_p + t) in
  acc + s256_seed_adrs_ml(b + _1, pk_seed, adrs, 28512 + t * 32, 32, 28512 + t * 16);

/// Iteration step helper `fors_lvl_step` (fors lvl step) for SLH-DSA gate (acc:int, l:int, b:int) -> int (effect(mmap)); calls sl_get32_le, pk_put32_u64.
effect(mmap) fn fors_lvl_step(acc:int, l:int, b:int) -> int =
  let z      = sl_get32_le(b, 4416) in
  let idx    = sl_get32_le(b, 4420) in
  let lvl    = l + 1 in
  let cnt    = 1 << (z - lvl) in
  let base_p = idx << (z - lvl) in
  let _p0 = pk_put32_u64(b, 4408, lvl) in
  let _p1 = pk_put32_u64(b + _p0, 4412, base_p) in
  acc + iterate(fors_merge_step, cnt, _p1 & 0, b);

/// SLH-DSA gate helper `fors_node` (fors node) (b:int, seeds:int, idx:int, z:int, adrs:int, dst:int) -> int (effect(mmap)); calls pk_put32_u64, sl_copy.
effect(mmap) fn fors_node(b:int, seeds:int, idx:int, z:int, adrs:int, dst:int) -> int =
  let sk_seed = (seeds >> 32) & 4294967295 in
  let pk_seed = seeds & 4294967295 in
  let _p0 = pk_put32_u64(b, 4392, sk_seed) in
  let _p1 = pk_put32_u64(b + _p0, 4396, pk_seed) in
  let _p2 = pk_put32_u64(b + _p1, 4400, adrs) in
  let _p3 = pk_put32_u64(b + _p2, 4404, idx << z) in
  let _p4 = pk_put32_u64(b + _p3, 4416, z) in
  let _p5 = pk_put32_u64(b + _p4, 4420, idx) in
  let cnt0 = 1 << z in
  let _lf = iterate(fors_leaf_step, cnt0, _p5 & 0, b) in
  let _lv = z > 0 ? iterate(fors_lvl_step, z, _lf & 0, b) : (_lf & 0) in
  sl_copy(b + _lv, dst, 28512, 16);

/// Iteration step helper `fors_sign_auth_step` (fors sign auth step) for SLH-DSA gate (acc:int, j:int, b:int) -> int (effect(mmap)); calls sl_get32_le, fors_node.
effect(mmap) fn fors_sign_auth_step(acc:int, j:int, b:int) -> int =
  let sk_seed = sl_get32_le(b, 4300) in
  let pk_seed = sl_get32_le(b, 4304) in
  let adrs    = sl_get32_le(b, 4308) in
  let ti      = sl_get32_le(b, 4312) in
  let idx_i   = sl_get32_le(b, 4316) in
  let out_off = sl_get32_le(b, 4320) in
  let s = (idx_i >> j) ^ 1 in
  let _n = fors_node(b, (sk_seed << 32) | (pk_seed & 4294967295), ti * (1 << (6 - j)) + s, j, adrs, out_off + j * 16) in
  acc + (_n & 0);

/// Iteration step helper `fors_sign_tree_step` (fors sign tree step) for SLH-DSA gate (acc:int, i:int, b:int, seeds:int, as_p:int) -> int (effect(mmap)); calls sl_u8, fors_skgen, pk_put32_u64.
effect(mmap) fn fors_sign_tree_step(acc:int, i:int, b:int, seeds:int, as_p:int) -> int =
  let sk_seed = (seeds >> 32) & 4294967295 in
  let pk_seed = seeds & 4294967295 in
  let adrs = (as_p >> 32) & 4294967295 in
  let sig_off = as_p & 4294967295 in
  let idx_i = sl_u8(b, 1344 + i) in
  let tree_sig = sig_off + i * 112 in
  let _sk = fors_skgen(b, sk_seed, pk_seed, adrs, i * 64 + idx_i, tree_sig) in
  let _p0 = pk_put32_u64(b + _sk, 4300, sk_seed) in
  let _p1 = pk_put32_u64(b + _p0, 4304, pk_seed) in
  let _p2 = pk_put32_u64(b + _p1, 4308, adrs) in
  let _p3 = pk_put32_u64(b + _p2, 4312, i) in
  let _p4 = pk_put32_u64(b + _p3, 4316, idx_i) in
  let _p5 = pk_put32_u64(b + _p4, 4320, tree_sig + 16) in
  let _au = iterate(fors_sign_auth_step, 6, _p5 & 0, b) in
  acc + (_au & 0);

/// SLH-DSA gate helper `fors_sign` (fors sign) (b:int, md_off:int, sk_seed:int, pk_seed:int, adrs:int, sig_off:int) -> int (effect(mmap)).
effect(mmap) fn fors_sign(b:int, md_off:int, sk_seed:int, pk_seed:int, adrs:int, sig_off:int) -> int =
  let _bi = iterate(base2b6_step, 33, 0, b, md_off, 1344) in
  iterate(fors_sign_tree_step, 33, _bi & 0, b, (sk_seed << 32) | (pk_seed & 4294967295), (adrs << 32) | (sig_off & 4294967295));

/// Iteration step helper `fors_up_step` (fors up step) for SLH-DSA gate (acc:int, j:int, b:int) -> int (effect(mmap)); calls sl_get32_le, adrs_set_th, adrs_get_ti, adrs_set_ti.
effect(mmap) fn fors_up_step(acc:int, j:int, b:int) -> int =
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

/// Iteration step helper `fors_pkfs_tree_step` (fors pkfs tree step) for SLH-DSA gate (acc:int, i:int, b:int, sig_off:int, pa:int) -> int (effect(mmap)); calls sl_u8, adrs_set_th, adrs_set_ti, s256_seed_adrs_ml.
effect(mmap) fn fors_pkfs_tree_step(acc:int, i:int, b:int, sig_off:int, pa:int) -> int =
  let pk_seed = (pa >> 32) & 4294967295 in
  let adrs = pa & 4294967295 in
  let idx_i = sl_u8(b, 1344 + i) in
  let tree_sig = sig_off + i * 112 in
  let root_i = 2048 + i * 16 in
  let _0 = adrs_set_th(b, adrs, 0) in
  let _1 = adrs_set_ti(b + _0, adrs, i * 64 + idx_i) in
  let _f = s256_seed_adrs_ml(b + _1, pk_seed, adrs, tree_sig, 16, root_i) in
  let _p0 = pk_put32_u64(b + _f, 4324, idx_i) in
  let _p1 = pk_put32_u64(b + _p0, 4328, tree_sig + 16) in
  let _p2 = pk_put32_u64(b + _p1, 4332, pk_seed) in
  let _p3 = pk_put32_u64(b + _p2, 4336, adrs) in
  let _p4 = pk_put32_u64(b + _p3, 4340, root_i) in
  let _u = iterate(fors_up_step, 6, _p4 & 0, b) in
  acc + (_u & 0);

/// SLH-DSA gate helper `fors_pk_from_sig` (fors pk from sig) (b:int, sig_off:int, md_off:int, pk_seed:int, adrs:int, dst:int) -> int (effect(mmap)); calls adrs_get_kp, sl_copy, adrs_set_type, adrs_set_kp.
effect(mmap) fn fors_pk_from_sig(b:int, sig_off:int, md_off:int, pk_seed:int, adrs:int, dst:int) -> int =
  let _bi = iterate(base2b6_step, 33, 0, b, md_off, 1344) in
  let _tr = iterate(fors_pkfs_tree_step, 33, _bi & 0, b, sig_off, (pk_seed << 32) | (adrs & 4294967295)) in
  let kp = adrs_get_kp(b + _tr, adrs) in
  let _0 = sl_copy(b, 1216, adrs, 32) in
  let _1 = adrs_set_type(b + _0, 1216, 4) in
  let _2 = adrs_set_kp(b + _1, 1216, kp) in
  s256_seed_adrs_ml(b + _2, pk_seed, 1216, 2048, 528, dst);

// ---- Split digest (m=34: 25B md, 8B idx_tree masked to 63 bits, 1B idx_leaf masked to 3 bits) ----
/// SLH-DSA gate helper `get_u64_be` (get u64 be) (b:int, off:int) -> int (effect(mmap)); calls sl_u8.
effect(mmap) fn get_u64_be(b:int, off:int) -> int =
  (sl_u8(b, off) << 56) | (sl_u8(b, off + 1) << 48) | (sl_u8(b, off + 2) << 40) | (sl_u8(b, off + 3) << 32) |
  (sl_u8(b, off + 4) << 24) | (sl_u8(b, off + 5) << 16) | (sl_u8(b, off + 6) << 8) | sl_u8(b, off + 7);

// ---- Hypertree sign/verify (d=22 layers, each XMSS 608 B) ----
/// Iteration step helper `ht_sign_step` (ht sign step) for SLH-DSA gate (acc:int, j:int, b:int, seeds:int, rs:int) -> int (effect(mmap)); calls adrs_zero, adrs_set_layer, adrs_set_tree, xmss_sign.
effect(mmap) fn ht_sign_step(acc:int, j:int, b:int, seeds:int, rs:int) -> int =
  let sk_seed = (seeds >> 32) & 4294967295 in
  let pk_seed = seeds & 4294967295 in
  let root = (rs >> 32) & 4294967295 in
  let sig_base = rs & 4294967295 in
  let idx_tree = buf_u64(b, 4216) in
  let idx_leaf = buf_u64(b, 4224) in
  let _a0 = adrs_zero(b, 1184) in
  let _a1 = adrs_set_layer(b + _a0, 1184, j) in
  let _a2 = adrs_set_tree(b + _a1, 1184, idx_tree) in
  let s_off = sig_base + j * 608 in
  let _ss = xmss_sign(b + _a2, root, (sk_seed << 32) | (pk_seed & 4294967295), idx_leaf, 1184, s_off) in
  let _nr = xmss_pk_from_sig(b + _ss, idx_leaf, s_off, root, (pk_seed << 32) | 1184, root) in
  let _nl = pk64_put_u64(b + _nr, 4224, idx_tree & 7) in
  let _nt = pk64_put_u64(b + _nl, 4216, (idx_tree >> 3) & 2305843009213693951) in
  acc + (_nt & 0);

/// Iteration step helper `ht_verify_step` (ht verify step) for SLH-DSA gate (acc:int, j:int, b:int, pk_seed:int, rs:int) -> int (effect(mmap)); calls adrs_zero, adrs_set_layer, adrs_set_tree, xmss_pk_from_sig.
effect(mmap) fn ht_verify_step(acc:int, j:int, b:int, pk_seed:int, rs:int) -> int =
  let root = (rs >> 32) & 4294967295 in
  let sig_base = rs & 4294967295 in
  let idx_tree = buf_u64(b, 4216) in
  let idx_leaf = buf_u64(b, 4224) in
  let _a0 = adrs_zero(b, 1184) in
  let _a1 = adrs_set_layer(b + _a0, 1184, j) in
  let _a2 = adrs_set_tree(b + _a1, 1184, idx_tree) in
  let s_off = sig_base + j * 608 in
  let _nr = xmss_pk_from_sig(b + _a2, idx_leaf, s_off, root, (pk_seed << 32) | 1184, root) in
  let _nl = pk64_put_u64(b + _nr, 4224, idx_tree & 7) in
  let _nt = pk64_put_u64(b + _nl, 4216, (idx_tree >> 3) & 2305843009213693951) in
  acc + (_nt & 0);

// ---- Top-level KeyGen / Sign / Verify ----
/// SLH-DSA gate helper `slh_keygen` (slh keygen) (b:int) -> int (effect(mmap)); calls adrs_zero, adrs_set_layer, xmss_node, sl_copy.
effect(mmap) fn slh_keygen(b:int) -> int =
  let _a0 = adrs_zero(b, 1184) in
  let _a1 = adrs_set_layer(b + _a0, 1184, 21) in
  let _pk = xmss_node(b + _a1, (1024 << 32) | 1056, 0, 3, 1184, 1072) in
  let _c0 = sl_copy(b + _pk, 32768, 1056, 16) in
  let _c1 = sl_copy(b + _c0, 32784, 1072, 16) in
  (_c1) & 0;

/// SLH-DSA gate helper `slh_sign` (slh sign) (b:int, msg:int, mlen:int, addrnd:int, sig_off:int) -> int (effect(mmap)); calls s256_prf_msg, s256_h_msg, get_u64_be, sl_u8.
effect(mmap) fn slh_sign(b:int, msg:int, mlen:int, addrnd:int, sig_off:int) -> int =
  let _rf = s256_prf_msg(b, 1040, addrnd, msg, mlen, sig_off) in
  let _dg = s256_h_msg(b + _rf, sig_off, (1056 << 32) | 1072, msg, mlen, 1152) in
  let idx_tree = get_u64_be(b + _dg, 1177) & 9223372036854775807 in
  let idx_leaf = sl_u8(b, 1185) & 7 in
  let _it = pk64_put_u64(b, 4216, idx_tree) in
  let _il = pk64_put_u64(b + _it, 4224, idx_leaf) in
  let _a0 = adrs_zero(b + _il, 1184) in
  let _a1 = adrs_set_tree(b + _a0, 1184, idx_tree) in
  let _a2 = adrs_set_type(b + _a1, 1184, 3) in
  let _a3 = adrs_set_kp(b + _a2, 1184, idx_leaf) in
  let _fs = fors_sign(b + _a3, 1152, 1024, 1056, 1184, sig_off + 16) in
  let _fp = fors_pk_from_sig(b + _fs, sig_off + 16, 1152, 1056, 1184, 1264) in
  iterate(ht_sign_step, 22, _fp & 0, b, (1024 << 32) | 1056, (1264 << 32) | ((sig_off + 3712) & 4294967295));

/// SLH-DSA gate helper `slh_verify` (slh verify) (b:int, msg:int, mlen:int, sig_off:int, sig_len:int, pk_off:int) -> int (effect(mmap)); calls s256_h_msg, get_u64_be, sl_u8, pk64_put_u64.
effect(mmap) fn slh_verify(b:int, msg:int, mlen:int, sig_off:int, sig_len:int, pk_off:int) -> int =
  sig_len != 17088 ? 0 : (
    let _dg = s256_h_msg(b, sig_off, (pk_off << 32) | ((pk_off + 16) & 4294967295), msg, mlen, 1152) in
    let idx_tree = get_u64_be(b + _dg, 1177) & 9223372036854775807 in
    let idx_leaf = sl_u8(b, 1185) & 7 in
    let _it = pk64_put_u64(b, 4216, idx_tree) in
    let _il = pk64_put_u64(b + _it, 4224, idx_leaf) in
    let _a0 = adrs_zero(b + _il, 1184) in
    let _a1 = adrs_set_tree(b + _a0, 1184, idx_tree) in
    let _a2 = adrs_set_type(b + _a1, 1184, 3) in
    let _a3 = adrs_set_kp(b + _a2, 1184, idx_leaf) in
    let _fp = fors_pk_from_sig(b + _a3, sig_off + 16, 1152, pk_off, 1184, 1264) in
    let _ht = iterate(ht_verify_step, 22, _fp & 0, b, pk_off, (1264 << 32) | ((sig_off + 3712) & 4294967295)) in
    sl_ct_eq(b + _ht, 1264, pk_off + 16, 16)
  );

// ---- Init deterministic test inputs matching independent Python FIPS 205 ref ----
/// Iteration step helper `init_seq_step` (init seq step) for SLH-DSA gate (acc:int, i:int, b:int, dst:int, base:int) -> int (effect(mmap)); calls sl_sb.
effect(mmap) fn init_seq_step(acc:int, i:int, b:int, dst:int, base:int) -> int =
  acc + sl_sb(b, dst + i, base + i);

/// SLH-DSA gate helper `init_msg` (init msg) (b:int, off:int) -> int (effect(mmap)); calls sl_sb.
effect(mmap) fn init_msg(b:int, off:int) -> int =
  let _0 = buf_set_u64(b, off, 3626330400603591495) + buf_set_u64(b, off + 8, 4912662261181265200) + buf_set_u64(b, off + 16, 4993156390759252307) + buf_set_u64(b, off + 21, 7365692377358748481) in let _1 = 0 in let _2 = 0 in let _3 = 0 in let _4 = 0 in let _5 = 0 in let _6 = 0 in let _7 = 0 in let _8 = 0 in let _9 = 0 in let _10 = 0 in let _11 = 0 in let _12 = 0 in let _13 = 0 in let _14 = 0 in let _15 = 0 in let _16 = 0 in let _17 = 0 in let _18 = 0 in let _19 = 0 in let _20 = 0 in let _21 = 0 in let _22 = 0 in let _23 = 0 in let _24 = 0 in let _25 = 0 in let _26 = 0 in let _27 = 0 in let _28 = 0 in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26+_27+_28) & 0;

/// Expected PK_ROOT (fb9a32a81bd1de242fe5406f7d3a6245) & R (67bbba8a343f131e5c7e0841b22ab903)
effect(mmap) fn check_pk_root(b:int, off:int) -> int =
  (buf_u64(b, off) == 2656790746911382267 && buf_u64(b, off + 8) == 4999622846746518831) ? 1 : 0;

/// SLH-DSA gate helper `check_r` (check r) (b:int, off:int) -> int (effect(mmap)); calls sl_u8.
effect(mmap) fn check_r(b:int, off:int) -> int =
  (buf_u64(b, off) == 2167145340593683303 && buf_u64(b, off + 8) == 268292597888876124) ? 1 : 0;

/// SLH-DSA gate helper `sl_e4` (sl e4) (b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int (effect(mmap)); calls sl_sb.
effect(mmap) fn sl_e4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  let _0 = sl_sb(b, o, c0) in
  let _1 = sl_sb(b, o + 1, c1) in
  let _2 = sl_sb(b, o + 2, c2) in
  let _3 = sl_sb(b, o + 3, c3) in
  o + 4 + ((_0 + _1 + _2 + _3) & 0);

/// SLH-DSA gate helper `sl_emit_pass` (sl emit pass) (b:int) -> int (effect(mmap, write)); calls sl_e4, sl_sb, sys_write.
effect(mmap, write) fn sl_emit_pass(b:int) -> int =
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

/// SLH-DSA gate helper `sl_run_all` (sl run all) (b:int) -> int (effect(mmap, write)); calls pk_init_rc, init_msg, slh_keygen, check_pk_root.
effect(mmap, write) fn sl_run_all(b:int) -> int =
  let _rc = pk_init_rc(b) in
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

// ---- Clean sys_exit-free library API (for direct import by on-wire consumers) ----
/// SLH-DSA gate helper `sl_api_init` (sl api init) (b:int) -> int (effect(mmap)); calls pk_init_rc.
effect(mmap) fn sl_api_init(b:int) -> int =
  pk_init_rc(b) & 0;

/// SLH-DSA gate CLI entry point dispatching flags and returning 0 on pass (effect(mmap, write, exit_group)); calls sys_mmap_rw, sys_exit, sl_run_all.
effect(mmap, write, exit_group) fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(65536) in
  b <= 0 ? sys_exit(90) : sys_exit(sl_run_all(b));
