// tools/gs-canon/gs_pqc_fips202.gs — Standalone pure-GS zero-libc FIPS 202
// (Keccak-f[1600] / SHA3-256 / SHA3-512 / SHAKE128 / SHAKE256) verifier.
// Canonical PQC-Only foundation (AGENTS.md Rule 6, 2026-12-26).
// Uses portable 2x32-bit (lo, hi) lanes matching src/selfhost/keccak.gs
// and FIPS 202 domain-separation / sponge rates matching src/selfhost/pq-packed.gs.
// Zero libc, zero recursion (bounded iterate), DET=2/2, single 4 KiB arena page.
//
// Arena layout (bytes):
//   0..199    A[0..24]   state (25 lanes x 8 B, LE lo/hi u32)
//   200..239  C[0..4]    theta column parity
//   240..439  B[0..24]   rho+pi scratch state
//   440..631  RC[0..23]  24 round constants (exact match: src/selfhost/keccak.gs:21-25)
//   640..839  block      padded input block (max rate 168 B)
//   840..967  out        digest / XOF output (max 128 B)
//   968..1095 exp        expected NIST vector bytes
//   1096..1159 msg       test message bytes
//   1200..1599 stdout    compact status report

effect(mmap) fn pk_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn pk_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn pk_get32(b:int, o:int) -> int =
  pk_u8(b, o) | (pk_u8(b, o + 1) << 8) | (pk_u8(b, o + 2) << 16) | (pk_u8(b, o + 3) << 24);

effect(mmap)
fn pk_put32(b:int, o:int, v:int) -> int =
  let _0 = pk_sb(b, o, v & 255) in
  let _1 = pk_sb(b, o + 1, (v >> 8) & 255) in
  let _2 = pk_sb(b, o + 2, (v >> 16) & 255) in
  let _3 = pk_sb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn pk_put64(b:int, o:int, lo:int, hi:int) -> int =
  (pk_put32(b, o, lo) + pk_put32(b, o + 4, hi)) & 0;

fn pk_shr32(x:int, n:int) -> int =
  n == 0 ? (x & 4294967295) : ((x & 4294967295) >> n) & ((1 << (32 - n)) - 1);

/// Rotate a 64-bit lane (lo, hi) left by n bits; returns low 32-bit word.
fn pk_rotl_lo(lo:int, hi:int, n:int) -> int =
  let a = lo & 4294967295 in
  let c = hi & 4294967295 in
  n == 0 ? a :
  n == 32 ? c :
  n < 32 ? (((a << n) | pk_shr32(c, 32 - n)) & 4294967295) :
  (((c << (n - 32)) | pk_shr32(a, 64 - n)) & 4294967295);

/// Rotate a 64-bit lane (lo, hi) left by n bits; returns high 32-bit word.
fn pk_rotl_hi(lo:int, hi:int, n:int) -> int = pk_rotl_lo(hi, lo, n);

fn pk_rho(x:int, y:int) -> int =
  x == 0 ? (y == 0 ? 0 : y == 1 ? 36 : y == 2 ? 3 : y == 3 ? 41 : 18) :
  x == 1 ? (y == 0 ? 1 : y == 1 ? 44 : y == 2 ? 10 : y == 3 ? 45 : 2) :
  x == 2 ? (y == 0 ? 62 : y == 1 ? 6 : y == 2 ? 43 : y == 3 ? 15 : 61) :
  x == 3 ? (y == 0 ? 28 : y == 1 ? 55 : y == 2 ? 25 : y == 3 ? 21 : 56) :
  (y == 0 ? 27 : y == 1 ? 20 : y == 2 ? 39 : y == 3 ? 8 : 14);

fn pk_pi_lane(x:int, y:int) -> int =
  let nx = y in
  let raw = 2 * x + 3 * y in
  let ny = raw - 5 * (raw >= 20 ? 4 : raw >= 15 ? 3 : raw >= 10 ? 2 : raw >= 5 ? 1 : 0) in
  ny * 5 + nx;

fn pk64_rotl64(x:int, n:int) -> int =
  n == 0 ? x : ((x << n) | ((x >> (64 - n)) & ((1 << n) - 1)));

effect(mmap)
fn pk64_put_u64(b:int, off:int, v:int) -> int = (buf_set_u64(b, off, v) & 0);

effect(mmap)
fn pk_init_rc(b:int) -> int =
  let _0 = pk64_put_u64(b, 440, 1) in
  let _1 = pk64_put_u64(b, 448, 32898) in
  let _2 = pk64_put_u64(b, 456, -9223372036854742902) in
  let _3 = pk64_put_u64(b, 464, -9223372034707259392) in
  let _4 = pk64_put_u64(b, 472, 32907) in
  let _5 = pk64_put_u64(b, 480, 2147483649) in
  let _6 = pk64_put_u64(b, 488, -9223372034707259263) in
  let _7 = pk64_put_u64(b, 496, -9223372036854743031) in
  let _8 = pk64_put_u64(b, 504, 138) in
  let _9 = pk64_put_u64(b, 512, 136) in
  let _10 = pk64_put_u64(b, 520, 2147516425) in
  let _11 = pk64_put_u64(b, 528, 2147483658) in
  let _12 = pk64_put_u64(b, 536, 2147516555) in
  let _13 = pk64_put_u64(b, 544, -9223372036854775669) in
  let _14 = pk64_put_u64(b, 552, -9223372036854742903) in
  let _15 = pk64_put_u64(b, 560, -9223372036854743037) in
  let _16 = pk64_put_u64(b, 568, -9223372036854743038) in
  let _17 = pk64_put_u64(b, 576, -9223372036854775680) in
  let _18 = pk64_put_u64(b, 584, 32778) in
  let _19 = pk64_put_u64(b, 592, -9223372034707292150) in
  let _20 = pk64_put_u64(b, 600, -9223372034707259263) in
  let _21 = pk64_put_u64(b, 608, -9223372036854742912) in
  let _22 = pk64_put_u64(b, 616, 2147483649) in
  let _23 = pk64_put_u64(b, 624, -9223372034707259384) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23) & 0;

effect(mmap)
fn pk_zero_step(acc:int, i:int, ptr:int) -> int =
  let _z = pk_sb(ptr, i, 0) in
  acc + (_z & 0);

effect(mmap)
fn pk_round_rc2(kb:int, rc:int) -> int =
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
  (_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7+_a8+_a9+_a10+_a11+_a12+_a13+_a14+_a15+_a16+_a17+_a18+_a19+_a20+_a21+_a22+_a23+_a24) & 0;

effect(mmap)
fn keccak_f1600(b:int) -> int =
  let a0 = pk_round_rc2(b, 1) in
  let a1 = pk_round_rc2(b + a0, 32898) in
  let a2 = pk_round_rc2(b + a1, -9223372036854742902) in
  let a3 = pk_round_rc2(b + a2, -9223372034707259392) in
  let a4 = pk_round_rc2(b + a3, 32907) in
  let a5 = pk_round_rc2(b + a4, 2147483649) in
  let a6 = pk_round_rc2(b + a5, -9223372034707259263) in
  let a7 = pk_round_rc2(b + a6, -9223372036854743031) in
  let a8 = pk_round_rc2(b + a7, 138) in
  let a9 = pk_round_rc2(b + a8, 136) in
  let a10 = pk_round_rc2(b + a9, 2147516425) in
  let a11 = pk_round_rc2(b + a10, 2147483658) in
  let a12 = pk_round_rc2(b + a11, 2147516555) in
  let a13 = pk_round_rc2(b + a12, -9223372036854775669) in
  let a14 = pk_round_rc2(b + a13, -9223372036854742903) in
  let a15 = pk_round_rc2(b + a14, -9223372036854743037) in
  let a16 = pk_round_rc2(b + a15, -9223372036854743038) in
  let a17 = pk_round_rc2(b + a16, -9223372036854775680) in
  let a18 = pk_round_rc2(b + a17, 32778) in
  let a19 = pk_round_rc2(b + a18, -9223372034707292150) in
  let a20 = pk_round_rc2(b + a19, -9223372034707259263) in
  let a21 = pk_round_rc2(b + a20, -9223372036854742912) in
  let a22 = pk_round_rc2(b + a21, 2147483649) in
  pk_round_rc2(b + a22, -9223372034707259384);

effect(mmap)
fn pk_zero_state_u64(b:int) -> int =
  let _0  = pk64_put_u64(b, 0, 0)   in let _1  = pk64_put_u64(b, 8, 0)   in
  let _2  = pk64_put_u64(b, 16, 0)  in let _3  = pk64_put_u64(b, 24, 0)  in
  let _4  = pk64_put_u64(b, 32, 0)  in let _5  = pk64_put_u64(b, 40, 0)  in
  let _6  = pk64_put_u64(b, 48, 0)  in let _7  = pk64_put_u64(b, 56, 0)  in
  let _8  = pk64_put_u64(b, 64, 0)  in let _9  = pk64_put_u64(b, 72, 0)  in
  let _10 = pk64_put_u64(b, 80, 0)  in let _11 = pk64_put_u64(b, 88, 0)  in
  let _12 = pk64_put_u64(b, 96, 0)  in let _13 = pk64_put_u64(b, 104, 0) in
  let _14 = pk64_put_u64(b, 112, 0) in let _15 = pk64_put_u64(b, 120, 0) in
  let _16 = pk64_put_u64(b, 128, 0) in let _17 = pk64_put_u64(b, 136, 0) in
  let _18 = pk64_put_u64(b, 144, 0) in let _19 = pk64_put_u64(b, 152, 0) in
  let _20 = pk64_put_u64(b, 160, 0) in let _21 = pk64_put_u64(b, 168, 0) in
  let _22 = pk64_put_u64(b, 176, 0) in let _23 = pk64_put_u64(b, 184, 0) in
  let _24 = pk64_put_u64(b, 192, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24) & 0;

effect(mmap)
fn pk_zero_u64_step(acc:int, i:int, ptr:int) -> int =
  acc + pk64_put_u64(ptr, i * 8, 0);

effect(mmap)
fn pk_copy_msg_step(acc:int, i:int, b:int) -> int =
  let _s = pk_sb(b, 640 + i, pk_u8(b, 1096 + i)) in
  acc + (_s & 0);

effect(mmap)
fn pk_xor_u64_step(acc:int, i:int, b:int) -> int =
  let off = i * 8 in
  acc + pk64_put_u64(b, off, buf_u64(b, off) ^ buf_u64(b, 640 + off));

effect(mmap)
fn pk_copy_out_step(acc:int, i:int, b:int) -> int =
  let _s = pk_sb(b, 840 + i, pk_u8(b, i)) in
  acc + (_s & 0);

effect(mmap)
fn pk_copy_out_u64_step(acc:int, i:int, b:int) -> int =
  let off = i * 8 in
  acc + pk64_put_u64(b, 840 + off, buf_u64(b, off));

/// Single-block FIPS 202 sponge (msg len < rate, out len <= rate, rate % 8 == 0).
/// suffix=6 for SHA3-256 (rate=136) / SHA3-512 (rate=72); suffix=31 for SHAKE128 (rate=168) / SHAKE256 (rate=136).
effect(mmap)
fn fips202_one(b:int, mlen:int, rate:int, suffix:int, olen:int) -> int =
  let r8 = rate >> 3 in
  let z0 = pk_zero_state_u64(b) in
  let z1 = iterate(pk_zero_u64_step, r8, z0, b + 640) in
  let cm = iterate(pk_copy_msg_step, mlen, z1, b) in
  let _p0 = pk_sb(b, 640 + mlen, suffix) in
  let _p1 = pk_sb(b, 640 + rate - 1, pk_u8(b, 640 + rate - 1) ^ 128) in
  let x = iterate(pk_xor_u64_step, r8, cm + ((_p0 + _p1) & 0), b) in
  let f = keccak_f1600(b) in
  ((olen & 7) == 0) ?
    iterate(pk_copy_out_u64_step, olen >> 3, x + (f & 0), b) :
    iterate(pk_copy_out_step, olen, x + (f & 0), b);

effect(mmap)
fn pk_eq_step(acc:int, i:int, b:int) -> int =
  acc | (pk_u8(b, 840 + i) ^ pk_u8(b, 968 + i));

