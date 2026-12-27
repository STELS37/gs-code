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

/// [gs_pqc_keccak_lib] pk u8 (b, o) -> int [effect: mmap].
effect(mmap) fn pk_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// [gs_pqc_keccak_lib] pk sb (b, o, v) -> int [effect: mmap].
effect(mmap) fn pk_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// [gs_pqc_keccak_lib] pk get32 (b, o) -> int [effect: mmap].
effect(mmap) fn pk_get32(b:int, o:int) -> int = pk_u8(b, o) | (pk_u8(b, o + 1) << 8) | (pk_u8(b, o + 2) << 16) | (pk_u8(b, o + 3) << 24);

/// [gs_pqc_keccak_lib] pk put32 u64 (b, o, v) -> int [effect: mmap].
effect(mmap) fn pk_put32_u64(b:int, o:int, v:int) -> int =
  let a = o & -8 in
  let sh = (o & 7) << 3 in
  let mask = 4294967295 << sh in
  buf_set_u64(b, a, (buf_u64(b, a) & (mask ^ -1)) | ((v & 4294967295) << sh)) & 0;

/// [gs_pqc_keccak_lib] pk put32 (b, o, v) -> int [effect: mmap].
effect(mmap) fn pk_put32(b:int, o:int, v:int) -> int =
  let _0 = pk_sb(b, o, v & 255) in
  let _1 = pk_sb(b, o + 1, (v >> 8) & 255) in
  let _2 = pk_sb(b, o + 2, (v >> 16) & 255) in
  let _3 = pk_sb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

/// [gs_pqc_keccak_lib] pk put64 (b, o, lo, hi) -> int [effect: mmap].
effect(mmap) fn pk_put64(b:int, o:int, lo:int, hi:int) -> int = (pk_put32(b, o, lo) + pk_put32(b, o + 4, hi)) & 0;

/// [gs_pqc_keccak_lib] pk shr32 (x, n) -> int.
fn pk_shr32(x:int, n:int) -> int = n == 0 ? (x & 4294967295) : ((x & 4294967295) >> n) & ((1 << (32 - n)) - 1);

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

/// [gs_pqc_keccak_lib] pk rho (x, y) -> int.
fn pk_rho(x:int, y:int) -> int =
  x == 0 ? (y == 0 ? 0 : y == 1 ? 36 : y == 2 ? 3 : y == 3 ? 41 : 18) :
  x == 1 ? (y == 0 ? 1 : y == 1 ? 44 : y == 2 ? 10 : y == 3 ? 45 : 2) :
  x == 2 ? (y == 0 ? 62 : y == 1 ? 6 : y == 2 ? 43 : y == 3 ? 15 : 61) :
  x == 3 ? (y == 0 ? 28 : y == 1 ? 55 : y == 2 ? 25 : y == 3 ? 21 : 56) :
  (y == 0 ? 27 : y == 1 ? 20 : y == 2 ? 39 : y == 3 ? 8 : 14);

/// [gs_pqc_keccak_lib] pk pi lane (x, y) -> int.
fn pk_pi_lane(x:int, y:int) -> int =
  let nx = y in
  let raw = 2 * x + 3 * y in
  let ny = raw - 5 * (raw >= 20 ? 4 : raw >= 15 ? 3 : raw >= 10 ? 2 : raw >= 5 ? 1 : 0) in
  ny * 5 + nx;

/// [gs_pqc_keccak_lib] pk64 rotl64 (x, n) -> int.
fn pk64_rotl64(x:int, n:int) -> int = n == 0 ? x : ((x << n) | ((x >> (64 - n)) & ((1 << n) - 1)));

/// [gs_pqc_keccak_lib] pk64 put u64 (b, off, v) -> int [effect: mmap].
effect(mmap) fn pk64_put_u64(b:int, off:int, v:int) -> int = (buf_set_u64(b, off, v) & 0);

/// [gs_pqc_keccak_lib] pk init rc (b) -> int [effect: mmap].
effect(mmap) fn pk_init_rc(b:int) -> int =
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

/// [gs_pqc_keccak_lib] pk zero step (acc, i, ptr) -> int [effect: mmap].
effect(mmap) fn pk_zero_step(acc:int, i:int, ptr:int) -> int =
  let _z = pk_sb(ptr, i, 0) in
  acc + (_z & 0);

/// [gs_pqc_keccak_lib] pk round 4x (kb, rc0, rc1, rc2, ...) -> int [effect: mmap].
effect(mmap) fn pk_round_4x(kb:int, rc0:int, rc1:int, rc2:int, rc3:int) -> int =
  let r0_0 = buf_u64(kb, 0) in
  let r0_1 = buf_u64(kb, 8) in
  let r0_2 = buf_u64(kb, 16) in
  let r0_3 = buf_u64(kb, 24) in
  let r0_4 = buf_u64(kb, 32) in
  let r0_5 = buf_u64(kb, 40) in
  let r0_6 = buf_u64(kb, 48) in
  let r0_7 = buf_u64(kb, 56) in
  let r0_8 = buf_u64(kb, 64) in
  let r0_9 = buf_u64(kb, 72) in
  let r0_10 = buf_u64(kb, 80) in
  let r0_11 = buf_u64(kb, 88) in
  let r0_12 = buf_u64(kb, 96) in
  let r0_13 = buf_u64(kb, 104) in
  let r0_14 = buf_u64(kb, 112) in
  let r0_15 = buf_u64(kb, 120) in
  let r0_16 = buf_u64(kb, 128) in
  let r0_17 = buf_u64(kb, 136) in
  let r0_18 = buf_u64(kb, 144) in
  let r0_19 = buf_u64(kb, 152) in
  let r0_20 = buf_u64(kb, 160) in
  let r0_21 = buf_u64(kb, 168) in
  let r0_22 = buf_u64(kb, 176) in
  let r0_23 = buf_u64(kb, 184) in
  let r0_24 = buf_u64(kb, 192) in
  let c0_0 = r0_0 ^ r0_5 ^ r0_10 ^ r0_15 ^ r0_20 in
  let c0_1 = r0_1 ^ r0_6 ^ r0_11 ^ r0_16 ^ r0_21 in
  let c0_2 = r0_2 ^ r0_7 ^ r0_12 ^ r0_17 ^ r0_22 in
  let c0_3 = r0_3 ^ r0_8 ^ r0_13 ^ r0_18 ^ r0_23 in
  let c0_4 = r0_4 ^ r0_9 ^ r0_14 ^ r0_19 ^ r0_24 in
  let d0_0 = c0_4 ^ ((c0_1 << 1) | ((c0_1 >> 63) & 1)) in
  let d0_1 = c0_0 ^ ((c0_2 << 1) | ((c0_2 >> 63) & 1)) in
  let d0_2 = c0_1 ^ ((c0_3 << 1) | ((c0_3 >> 63) & 1)) in
  let d0_3 = c0_2 ^ ((c0_4 << 1) | ((c0_4 >> 63) & 1)) in
  let d0_4 = c0_3 ^ ((c0_0 << 1) | ((c0_0 >> 63) & 1)) in
  let t0_0_0 = r0_0 ^ d0_0 in
  let p0_0_1 = r0_6 ^ d0_1 in let t0_0_1 = ((p0_0_1 << 44) | ((p0_0_1 >> 20) & 17592186044415)) in
  let p0_0_2 = r0_12 ^ d0_2 in let t0_0_2 = ((p0_0_2 << 43) | ((p0_0_2 >> 21) & 8796093022207)) in
  let p0_0_3 = r0_18 ^ d0_3 in let t0_0_3 = ((p0_0_3 << 21) | ((p0_0_3 >> 43) & 2097151)) in
  let p0_0_4 = r0_24 ^ d0_4 in let t0_0_4 = ((p0_0_4 << 14) | ((p0_0_4 >> 50) & 16383)) in
  let r1_0 = t0_0_0 ^ ((t0_0_1 ^ -1) & t0_0_2) ^ rc0 in
  let r1_1 = t0_0_1 ^ ((t0_0_2 ^ -1) & t0_0_3) in
  let r1_2 = t0_0_2 ^ ((t0_0_3 ^ -1) & t0_0_4) in
  let r1_3 = t0_0_3 ^ ((t0_0_4 ^ -1) & t0_0_0) in
  let r1_4 = t0_0_4 ^ ((t0_0_0 ^ -1) & t0_0_1) in
  let p0_1_0 = r0_3 ^ d0_3 in let t0_1_0 = ((p0_1_0 << 28) | ((p0_1_0 >> 36) & 268435455)) in
  let p0_1_1 = r0_9 ^ d0_4 in let t0_1_1 = ((p0_1_1 << 20) | ((p0_1_1 >> 44) & 1048575)) in
  let p0_1_2 = r0_10 ^ d0_0 in let t0_1_2 = ((p0_1_2 << 3) | ((p0_1_2 >> 61) & 7)) in
  let p0_1_3 = r0_16 ^ d0_1 in let t0_1_3 = ((p0_1_3 << 45) | ((p0_1_3 >> 19) & 35184372088831)) in
  let p0_1_4 = r0_22 ^ d0_2 in let t0_1_4 = ((p0_1_4 << 61) | ((p0_1_4 >> 3) & 2305843009213693951)) in
  let r1_5 = t0_1_0 ^ ((t0_1_1 ^ -1) & t0_1_2) in
  let r1_6 = t0_1_1 ^ ((t0_1_2 ^ -1) & t0_1_3) in
  let r1_7 = t0_1_2 ^ ((t0_1_3 ^ -1) & t0_1_4) in
  let r1_8 = t0_1_3 ^ ((t0_1_4 ^ -1) & t0_1_0) in
  let r1_9 = t0_1_4 ^ ((t0_1_0 ^ -1) & t0_1_1) in
  let p0_2_0 = r0_1 ^ d0_1 in let t0_2_0 = ((p0_2_0 << 1) | ((p0_2_0 >> 63) & 1)) in
  let p0_2_1 = r0_7 ^ d0_2 in let t0_2_1 = ((p0_2_1 << 6) | ((p0_2_1 >> 58) & 63)) in
  let p0_2_2 = r0_13 ^ d0_3 in let t0_2_2 = ((p0_2_2 << 25) | ((p0_2_2 >> 39) & 33554431)) in
  let p0_2_3 = r0_19 ^ d0_4 in let t0_2_3 = ((p0_2_3 << 8) | ((p0_2_3 >> 56) & 255)) in
  let p0_2_4 = r0_20 ^ d0_0 in let t0_2_4 = ((p0_2_4 << 18) | ((p0_2_4 >> 46) & 262143)) in
  let r1_10 = t0_2_0 ^ ((t0_2_1 ^ -1) & t0_2_2) in
  let r1_11 = t0_2_1 ^ ((t0_2_2 ^ -1) & t0_2_3) in
  let r1_12 = t0_2_2 ^ ((t0_2_3 ^ -1) & t0_2_4) in
  let r1_13 = t0_2_3 ^ ((t0_2_4 ^ -1) & t0_2_0) in
  let r1_14 = t0_2_4 ^ ((t0_2_0 ^ -1) & t0_2_1) in
  let p0_3_0 = r0_4 ^ d0_4 in let t0_3_0 = ((p0_3_0 << 27) | ((p0_3_0 >> 37) & 134217727)) in
  let p0_3_1 = r0_5 ^ d0_0 in let t0_3_1 = ((p0_3_1 << 36) | ((p0_3_1 >> 28) & 68719476735)) in
  let p0_3_2 = r0_11 ^ d0_1 in let t0_3_2 = ((p0_3_2 << 10) | ((p0_3_2 >> 54) & 1023)) in
  let p0_3_3 = r0_17 ^ d0_2 in let t0_3_3 = ((p0_3_3 << 15) | ((p0_3_3 >> 49) & 32767)) in
  let p0_3_4 = r0_23 ^ d0_3 in let t0_3_4 = ((p0_3_4 << 56) | ((p0_3_4 >> 8) & 72057594037927935)) in
  let r1_15 = t0_3_0 ^ ((t0_3_1 ^ -1) & t0_3_2) in
  let r1_16 = t0_3_1 ^ ((t0_3_2 ^ -1) & t0_3_3) in
  let r1_17 = t0_3_2 ^ ((t0_3_3 ^ -1) & t0_3_4) in
  let r1_18 = t0_3_3 ^ ((t0_3_4 ^ -1) & t0_3_0) in
  let r1_19 = t0_3_4 ^ ((t0_3_0 ^ -1) & t0_3_1) in
  let p0_4_0 = r0_2 ^ d0_2 in let t0_4_0 = ((p0_4_0 << 62) | ((p0_4_0 >> 2) & 4611686018427387903)) in
  let p0_4_1 = r0_8 ^ d0_3 in let t0_4_1 = ((p0_4_1 << 55) | ((p0_4_1 >> 9) & 36028797018963967)) in
  let p0_4_2 = r0_14 ^ d0_4 in let t0_4_2 = ((p0_4_2 << 39) | ((p0_4_2 >> 25) & 549755813887)) in
  let p0_4_3 = r0_15 ^ d0_0 in let t0_4_3 = ((p0_4_3 << 41) | ((p0_4_3 >> 23) & 2199023255551)) in
  let p0_4_4 = r0_21 ^ d0_1 in let t0_4_4 = ((p0_4_4 << 2) | ((p0_4_4 >> 62) & 3)) in
  let r1_20 = t0_4_0 ^ ((t0_4_1 ^ -1) & t0_4_2) in
  let r1_21 = t0_4_1 ^ ((t0_4_2 ^ -1) & t0_4_3) in
  let r1_22 = t0_4_2 ^ ((t0_4_3 ^ -1) & t0_4_4) in
  let r1_23 = t0_4_3 ^ ((t0_4_4 ^ -1) & t0_4_0) in
  let r1_24 = t0_4_4 ^ ((t0_4_0 ^ -1) & t0_4_1) in
  let c1_0 = r1_0 ^ r1_5 ^ r1_10 ^ r1_15 ^ r1_20 in
  let c1_1 = r1_1 ^ r1_6 ^ r1_11 ^ r1_16 ^ r1_21 in
  let c1_2 = r1_2 ^ r1_7 ^ r1_12 ^ r1_17 ^ r1_22 in
  let c1_3 = r1_3 ^ r1_8 ^ r1_13 ^ r1_18 ^ r1_23 in
  let c1_4 = r1_4 ^ r1_9 ^ r1_14 ^ r1_19 ^ r1_24 in
  let d1_0 = c1_4 ^ ((c1_1 << 1) | ((c1_1 >> 63) & 1)) in
  let d1_1 = c1_0 ^ ((c1_2 << 1) | ((c1_2 >> 63) & 1)) in
  let d1_2 = c1_1 ^ ((c1_3 << 1) | ((c1_3 >> 63) & 1)) in
  let d1_3 = c1_2 ^ ((c1_4 << 1) | ((c1_4 >> 63) & 1)) in
  let d1_4 = c1_3 ^ ((c1_0 << 1) | ((c1_0 >> 63) & 1)) in
  let t1_0_0 = r1_0 ^ d1_0 in
  let p1_0_1 = r1_6 ^ d1_1 in let t1_0_1 = ((p1_0_1 << 44) | ((p1_0_1 >> 20) & 17592186044415)) in
  let p1_0_2 = r1_12 ^ d1_2 in let t1_0_2 = ((p1_0_2 << 43) | ((p1_0_2 >> 21) & 8796093022207)) in
  let p1_0_3 = r1_18 ^ d1_3 in let t1_0_3 = ((p1_0_3 << 21) | ((p1_0_3 >> 43) & 2097151)) in
  let p1_0_4 = r1_24 ^ d1_4 in let t1_0_4 = ((p1_0_4 << 14) | ((p1_0_4 >> 50) & 16383)) in
  let r2_0 = t1_0_0 ^ ((t1_0_1 ^ -1) & t1_0_2) ^ rc1 in
  let r2_1 = t1_0_1 ^ ((t1_0_2 ^ -1) & t1_0_3) in
  let r2_2 = t1_0_2 ^ ((t1_0_3 ^ -1) & t1_0_4) in
  let r2_3 = t1_0_3 ^ ((t1_0_4 ^ -1) & t1_0_0) in
  let r2_4 = t1_0_4 ^ ((t1_0_0 ^ -1) & t1_0_1) in
  let p1_1_0 = r1_3 ^ d1_3 in let t1_1_0 = ((p1_1_0 << 28) | ((p1_1_0 >> 36) & 268435455)) in
  let p1_1_1 = r1_9 ^ d1_4 in let t1_1_1 = ((p1_1_1 << 20) | ((p1_1_1 >> 44) & 1048575)) in
  let p1_1_2 = r1_10 ^ d1_0 in let t1_1_2 = ((p1_1_2 << 3) | ((p1_1_2 >> 61) & 7)) in
  let p1_1_3 = r1_16 ^ d1_1 in let t1_1_3 = ((p1_1_3 << 45) | ((p1_1_3 >> 19) & 35184372088831)) in
  let p1_1_4 = r1_22 ^ d1_2 in let t1_1_4 = ((p1_1_4 << 61) | ((p1_1_4 >> 3) & 2305843009213693951)) in
  let r2_5 = t1_1_0 ^ ((t1_1_1 ^ -1) & t1_1_2) in
  let r2_6 = t1_1_1 ^ ((t1_1_2 ^ -1) & t1_1_3) in
  let r2_7 = t1_1_2 ^ ((t1_1_3 ^ -1) & t1_1_4) in
  let r2_8 = t1_1_3 ^ ((t1_1_4 ^ -1) & t1_1_0) in
  let r2_9 = t1_1_4 ^ ((t1_1_0 ^ -1) & t1_1_1) in
  let p1_2_0 = r1_1 ^ d1_1 in let t1_2_0 = ((p1_2_0 << 1) | ((p1_2_0 >> 63) & 1)) in
  let p1_2_1 = r1_7 ^ d1_2 in let t1_2_1 = ((p1_2_1 << 6) | ((p1_2_1 >> 58) & 63)) in
  let p1_2_2 = r1_13 ^ d1_3 in let t1_2_2 = ((p1_2_2 << 25) | ((p1_2_2 >> 39) & 33554431)) in
  let p1_2_3 = r1_19 ^ d1_4 in let t1_2_3 = ((p1_2_3 << 8) | ((p1_2_3 >> 56) & 255)) in
  let p1_2_4 = r1_20 ^ d1_0 in let t1_2_4 = ((p1_2_4 << 18) | ((p1_2_4 >> 46) & 262143)) in
  let r2_10 = t1_2_0 ^ ((t1_2_1 ^ -1) & t1_2_2) in
  let r2_11 = t1_2_1 ^ ((t1_2_2 ^ -1) & t1_2_3) in
  let r2_12 = t1_2_2 ^ ((t1_2_3 ^ -1) & t1_2_4) in
  let r2_13 = t1_2_3 ^ ((t1_2_4 ^ -1) & t1_2_0) in
  let r2_14 = t1_2_4 ^ ((t1_2_0 ^ -1) & t1_2_1) in
  let p1_3_0 = r1_4 ^ d1_4 in let t1_3_0 = ((p1_3_0 << 27) | ((p1_3_0 >> 37) & 134217727)) in
  let p1_3_1 = r1_5 ^ d1_0 in let t1_3_1 = ((p1_3_1 << 36) | ((p1_3_1 >> 28) & 68719476735)) in
  let p1_3_2 = r1_11 ^ d1_1 in let t1_3_2 = ((p1_3_2 << 10) | ((p1_3_2 >> 54) & 1023)) in
  let p1_3_3 = r1_17 ^ d1_2 in let t1_3_3 = ((p1_3_3 << 15) | ((p1_3_3 >> 49) & 32767)) in
  let p1_3_4 = r1_23 ^ d1_3 in let t1_3_4 = ((p1_3_4 << 56) | ((p1_3_4 >> 8) & 72057594037927935)) in
  let r2_15 = t1_3_0 ^ ((t1_3_1 ^ -1) & t1_3_2) in
  let r2_16 = t1_3_1 ^ ((t1_3_2 ^ -1) & t1_3_3) in
  let r2_17 = t1_3_2 ^ ((t1_3_3 ^ -1) & t1_3_4) in
  let r2_18 = t1_3_3 ^ ((t1_3_4 ^ -1) & t1_3_0) in
  let r2_19 = t1_3_4 ^ ((t1_3_0 ^ -1) & t1_3_1) in
  let p1_4_0 = r1_2 ^ d1_2 in let t1_4_0 = ((p1_4_0 << 62) | ((p1_4_0 >> 2) & 4611686018427387903)) in
  let p1_4_1 = r1_8 ^ d1_3 in let t1_4_1 = ((p1_4_1 << 55) | ((p1_4_1 >> 9) & 36028797018963967)) in
  let p1_4_2 = r1_14 ^ d1_4 in let t1_4_2 = ((p1_4_2 << 39) | ((p1_4_2 >> 25) & 549755813887)) in
  let p1_4_3 = r1_15 ^ d1_0 in let t1_4_3 = ((p1_4_3 << 41) | ((p1_4_3 >> 23) & 2199023255551)) in
  let p1_4_4 = r1_21 ^ d1_1 in let t1_4_4 = ((p1_4_4 << 2) | ((p1_4_4 >> 62) & 3)) in
  let r2_20 = t1_4_0 ^ ((t1_4_1 ^ -1) & t1_4_2) in
  let r2_21 = t1_4_1 ^ ((t1_4_2 ^ -1) & t1_4_3) in
  let r2_22 = t1_4_2 ^ ((t1_4_3 ^ -1) & t1_4_4) in
  let r2_23 = t1_4_3 ^ ((t1_4_4 ^ -1) & t1_4_0) in
  let r2_24 = t1_4_4 ^ ((t1_4_0 ^ -1) & t1_4_1) in
  let c2_0 = r2_0 ^ r2_5 ^ r2_10 ^ r2_15 ^ r2_20 in
  let c2_1 = r2_1 ^ r2_6 ^ r2_11 ^ r2_16 ^ r2_21 in
  let c2_2 = r2_2 ^ r2_7 ^ r2_12 ^ r2_17 ^ r2_22 in
  let c2_3 = r2_3 ^ r2_8 ^ r2_13 ^ r2_18 ^ r2_23 in
  let c2_4 = r2_4 ^ r2_9 ^ r2_14 ^ r2_19 ^ r2_24 in
  let d2_0 = c2_4 ^ ((c2_1 << 1) | ((c2_1 >> 63) & 1)) in
  let d2_1 = c2_0 ^ ((c2_2 << 1) | ((c2_2 >> 63) & 1)) in
  let d2_2 = c2_1 ^ ((c2_3 << 1) | ((c2_3 >> 63) & 1)) in
  let d2_3 = c2_2 ^ ((c2_4 << 1) | ((c2_4 >> 63) & 1)) in
  let d2_4 = c2_3 ^ ((c2_0 << 1) | ((c2_0 >> 63) & 1)) in
  let t2_0_0 = r2_0 ^ d2_0 in
  let p2_0_1 = r2_6 ^ d2_1 in let t2_0_1 = ((p2_0_1 << 44) | ((p2_0_1 >> 20) & 17592186044415)) in
  let p2_0_2 = r2_12 ^ d2_2 in let t2_0_2 = ((p2_0_2 << 43) | ((p2_0_2 >> 21) & 8796093022207)) in
  let p2_0_3 = r2_18 ^ d2_3 in let t2_0_3 = ((p2_0_3 << 21) | ((p2_0_3 >> 43) & 2097151)) in
  let p2_0_4 = r2_24 ^ d2_4 in let t2_0_4 = ((p2_0_4 << 14) | ((p2_0_4 >> 50) & 16383)) in
  let r3_0 = t2_0_0 ^ ((t2_0_1 ^ -1) & t2_0_2) ^ rc2 in
  let r3_1 = t2_0_1 ^ ((t2_0_2 ^ -1) & t2_0_3) in
  let r3_2 = t2_0_2 ^ ((t2_0_3 ^ -1) & t2_0_4) in
  let r3_3 = t2_0_3 ^ ((t2_0_4 ^ -1) & t2_0_0) in
  let r3_4 = t2_0_4 ^ ((t2_0_0 ^ -1) & t2_0_1) in
  let p2_1_0 = r2_3 ^ d2_3 in let t2_1_0 = ((p2_1_0 << 28) | ((p2_1_0 >> 36) & 268435455)) in
  let p2_1_1 = r2_9 ^ d2_4 in let t2_1_1 = ((p2_1_1 << 20) | ((p2_1_1 >> 44) & 1048575)) in
  let p2_1_2 = r2_10 ^ d2_0 in let t2_1_2 = ((p2_1_2 << 3) | ((p2_1_2 >> 61) & 7)) in
  let p2_1_3 = r2_16 ^ d2_1 in let t2_1_3 = ((p2_1_3 << 45) | ((p2_1_3 >> 19) & 35184372088831)) in
  let p2_1_4 = r2_22 ^ d2_2 in let t2_1_4 = ((p2_1_4 << 61) | ((p2_1_4 >> 3) & 2305843009213693951)) in
  let r3_5 = t2_1_0 ^ ((t2_1_1 ^ -1) & t2_1_2) in
  let r3_6 = t2_1_1 ^ ((t2_1_2 ^ -1) & t2_1_3) in
  let r3_7 = t2_1_2 ^ ((t2_1_3 ^ -1) & t2_1_4) in
  let r3_8 = t2_1_3 ^ ((t2_1_4 ^ -1) & t2_1_0) in
  let r3_9 = t2_1_4 ^ ((t2_1_0 ^ -1) & t2_1_1) in
  let p2_2_0 = r2_1 ^ d2_1 in let t2_2_0 = ((p2_2_0 << 1) | ((p2_2_0 >> 63) & 1)) in
  let p2_2_1 = r2_7 ^ d2_2 in let t2_2_1 = ((p2_2_1 << 6) | ((p2_2_1 >> 58) & 63)) in
  let p2_2_2 = r2_13 ^ d2_3 in let t2_2_2 = ((p2_2_2 << 25) | ((p2_2_2 >> 39) & 33554431)) in
  let p2_2_3 = r2_19 ^ d2_4 in let t2_2_3 = ((p2_2_3 << 8) | ((p2_2_3 >> 56) & 255)) in
  let p2_2_4 = r2_20 ^ d2_0 in let t2_2_4 = ((p2_2_4 << 18) | ((p2_2_4 >> 46) & 262143)) in
  let r3_10 = t2_2_0 ^ ((t2_2_1 ^ -1) & t2_2_2) in
  let r3_11 = t2_2_1 ^ ((t2_2_2 ^ -1) & t2_2_3) in
  let r3_12 = t2_2_2 ^ ((t2_2_3 ^ -1) & t2_2_4) in
  let r3_13 = t2_2_3 ^ ((t2_2_4 ^ -1) & t2_2_0) in
  let r3_14 = t2_2_4 ^ ((t2_2_0 ^ -1) & t2_2_1) in
  let p2_3_0 = r2_4 ^ d2_4 in let t2_3_0 = ((p2_3_0 << 27) | ((p2_3_0 >> 37) & 134217727)) in
  let p2_3_1 = r2_5 ^ d2_0 in let t2_3_1 = ((p2_3_1 << 36) | ((p2_3_1 >> 28) & 68719476735)) in
  let p2_3_2 = r2_11 ^ d2_1 in let t2_3_2 = ((p2_3_2 << 10) | ((p2_3_2 >> 54) & 1023)) in
  let p2_3_3 = r2_17 ^ d2_2 in let t2_3_3 = ((p2_3_3 << 15) | ((p2_3_3 >> 49) & 32767)) in
  let p2_3_4 = r2_23 ^ d2_3 in let t2_3_4 = ((p2_3_4 << 56) | ((p2_3_4 >> 8) & 72057594037927935)) in
  let r3_15 = t2_3_0 ^ ((t2_3_1 ^ -1) & t2_3_2) in
  let r3_16 = t2_3_1 ^ ((t2_3_2 ^ -1) & t2_3_3) in
  let r3_17 = t2_3_2 ^ ((t2_3_3 ^ -1) & t2_3_4) in
  let r3_18 = t2_3_3 ^ ((t2_3_4 ^ -1) & t2_3_0) in
  let r3_19 = t2_3_4 ^ ((t2_3_0 ^ -1) & t2_3_1) in
  let p2_4_0 = r2_2 ^ d2_2 in let t2_4_0 = ((p2_4_0 << 62) | ((p2_4_0 >> 2) & 4611686018427387903)) in
  let p2_4_1 = r2_8 ^ d2_3 in let t2_4_1 = ((p2_4_1 << 55) | ((p2_4_1 >> 9) & 36028797018963967)) in
  let p2_4_2 = r2_14 ^ d2_4 in let t2_4_2 = ((p2_4_2 << 39) | ((p2_4_2 >> 25) & 549755813887)) in
  let p2_4_3 = r2_15 ^ d2_0 in let t2_4_3 = ((p2_4_3 << 41) | ((p2_4_3 >> 23) & 2199023255551)) in
  let p2_4_4 = r2_21 ^ d2_1 in let t2_4_4 = ((p2_4_4 << 2) | ((p2_4_4 >> 62) & 3)) in
  let r3_20 = t2_4_0 ^ ((t2_4_1 ^ -1) & t2_4_2) in
  let r3_21 = t2_4_1 ^ ((t2_4_2 ^ -1) & t2_4_3) in
  let r3_22 = t2_4_2 ^ ((t2_4_3 ^ -1) & t2_4_4) in
  let r3_23 = t2_4_3 ^ ((t2_4_4 ^ -1) & t2_4_0) in
  let r3_24 = t2_4_4 ^ ((t2_4_0 ^ -1) & t2_4_1) in
  let c3_0 = r3_0 ^ r3_5 ^ r3_10 ^ r3_15 ^ r3_20 in
  let c3_1 = r3_1 ^ r3_6 ^ r3_11 ^ r3_16 ^ r3_21 in
  let c3_2 = r3_2 ^ r3_7 ^ r3_12 ^ r3_17 ^ r3_22 in
  let c3_3 = r3_3 ^ r3_8 ^ r3_13 ^ r3_18 ^ r3_23 in
  let c3_4 = r3_4 ^ r3_9 ^ r3_14 ^ r3_19 ^ r3_24 in
  let d3_0 = c3_4 ^ ((c3_1 << 1) | ((c3_1 >> 63) & 1)) in
  let d3_1 = c3_0 ^ ((c3_2 << 1) | ((c3_2 >> 63) & 1)) in
  let d3_2 = c3_1 ^ ((c3_3 << 1) | ((c3_3 >> 63) & 1)) in
  let d3_3 = c3_2 ^ ((c3_4 << 1) | ((c3_4 >> 63) & 1)) in
  let d3_4 = c3_3 ^ ((c3_0 << 1) | ((c3_0 >> 63) & 1)) in
  let t3_0_0 = r3_0 ^ d3_0 in
  let p3_0_1 = r3_6 ^ d3_1 in let t3_0_1 = ((p3_0_1 << 44) | ((p3_0_1 >> 20) & 17592186044415)) in
  let p3_0_2 = r3_12 ^ d3_2 in let t3_0_2 = ((p3_0_2 << 43) | ((p3_0_2 >> 21) & 8796093022207)) in
  let p3_0_3 = r3_18 ^ d3_3 in let t3_0_3 = ((p3_0_3 << 21) | ((p3_0_3 >> 43) & 2097151)) in
  let p3_0_4 = r3_24 ^ d3_4 in let t3_0_4 = ((p3_0_4 << 14) | ((p3_0_4 >> 50) & 16383)) in
  let _a0 = buf_set_u64(kb, 0, t3_0_0 ^ ((t3_0_1 ^ -1) & t3_0_2) ^ rc3) in
  let _a1 = buf_set_u64(kb, 8, t3_0_1 ^ ((t3_0_2 ^ -1) & t3_0_3)) in
  let _a2 = buf_set_u64(kb, 16, t3_0_2 ^ ((t3_0_3 ^ -1) & t3_0_4)) in
  let _a3 = buf_set_u64(kb, 24, t3_0_3 ^ ((t3_0_4 ^ -1) & t3_0_0)) in
  let _a4 = buf_set_u64(kb, 32, t3_0_4 ^ ((t3_0_0 ^ -1) & t3_0_1)) in
  let p3_1_0 = r3_3 ^ d3_3 in let t3_1_0 = ((p3_1_0 << 28) | ((p3_1_0 >> 36) & 268435455)) in
  let p3_1_1 = r3_9 ^ d3_4 in let t3_1_1 = ((p3_1_1 << 20) | ((p3_1_1 >> 44) & 1048575)) in
  let p3_1_2 = r3_10 ^ d3_0 in let t3_1_2 = ((p3_1_2 << 3) | ((p3_1_2 >> 61) & 7)) in
  let p3_1_3 = r3_16 ^ d3_1 in let t3_1_3 = ((p3_1_3 << 45) | ((p3_1_3 >> 19) & 35184372088831)) in
  let p3_1_4 = r3_22 ^ d3_2 in let t3_1_4 = ((p3_1_4 << 61) | ((p3_1_4 >> 3) & 2305843009213693951)) in
  let _a5 = buf_set_u64(kb, 40, t3_1_0 ^ ((t3_1_1 ^ -1) & t3_1_2)) in
  let _a6 = buf_set_u64(kb, 48, t3_1_1 ^ ((t3_1_2 ^ -1) & t3_1_3)) in
  let _a7 = buf_set_u64(kb, 56, t3_1_2 ^ ((t3_1_3 ^ -1) & t3_1_4)) in
  let _a8 = buf_set_u64(kb, 64, t3_1_3 ^ ((t3_1_4 ^ -1) & t3_1_0)) in
  let _a9 = buf_set_u64(kb, 72, t3_1_4 ^ ((t3_1_0 ^ -1) & t3_1_1)) in
  let p3_2_0 = r3_1 ^ d3_1 in let t3_2_0 = ((p3_2_0 << 1) | ((p3_2_0 >> 63) & 1)) in
  let p3_2_1 = r3_7 ^ d3_2 in let t3_2_1 = ((p3_2_1 << 6) | ((p3_2_1 >> 58) & 63)) in
  let p3_2_2 = r3_13 ^ d3_3 in let t3_2_2 = ((p3_2_2 << 25) | ((p3_2_2 >> 39) & 33554431)) in
  let p3_2_3 = r3_19 ^ d3_4 in let t3_2_3 = ((p3_2_3 << 8) | ((p3_2_3 >> 56) & 255)) in
  let p3_2_4 = r3_20 ^ d3_0 in let t3_2_4 = ((p3_2_4 << 18) | ((p3_2_4 >> 46) & 262143)) in
  let _a10 = buf_set_u64(kb, 80, t3_2_0 ^ ((t3_2_1 ^ -1) & t3_2_2)) in
  let _a11 = buf_set_u64(kb, 88, t3_2_1 ^ ((t3_2_2 ^ -1) & t3_2_3)) in
  let _a12 = buf_set_u64(kb, 96, t3_2_2 ^ ((t3_2_3 ^ -1) & t3_2_4)) in
  let _a13 = buf_set_u64(kb, 104, t3_2_3 ^ ((t3_2_4 ^ -1) & t3_2_0)) in
  let _a14 = buf_set_u64(kb, 112, t3_2_4 ^ ((t3_2_0 ^ -1) & t3_2_1)) in
  let p3_3_0 = r3_4 ^ d3_4 in let t3_3_0 = ((p3_3_0 << 27) | ((p3_3_0 >> 37) & 134217727)) in
  let p3_3_1 = r3_5 ^ d3_0 in let t3_3_1 = ((p3_3_1 << 36) | ((p3_3_1 >> 28) & 68719476735)) in
  let p3_3_2 = r3_11 ^ d3_1 in let t3_3_2 = ((p3_3_2 << 10) | ((p3_3_2 >> 54) & 1023)) in
  let p3_3_3 = r3_17 ^ d3_2 in let t3_3_3 = ((p3_3_3 << 15) | ((p3_3_3 >> 49) & 32767)) in
  let p3_3_4 = r3_23 ^ d3_3 in let t3_3_4 = ((p3_3_4 << 56) | ((p3_3_4 >> 8) & 72057594037927935)) in
  let _a15 = buf_set_u64(kb, 120, t3_3_0 ^ ((t3_3_1 ^ -1) & t3_3_2)) in
  let _a16 = buf_set_u64(kb, 128, t3_3_1 ^ ((t3_3_2 ^ -1) & t3_3_3)) in
  let _a17 = buf_set_u64(kb, 136, t3_3_2 ^ ((t3_3_3 ^ -1) & t3_3_4)) in
  let _a18 = buf_set_u64(kb, 144, t3_3_3 ^ ((t3_3_4 ^ -1) & t3_3_0)) in
  let _a19 = buf_set_u64(kb, 152, t3_3_4 ^ ((t3_3_0 ^ -1) & t3_3_1)) in
  let p3_4_0 = r3_2 ^ d3_2 in let t3_4_0 = ((p3_4_0 << 62) | ((p3_4_0 >> 2) & 4611686018427387903)) in
  let p3_4_1 = r3_8 ^ d3_3 in let t3_4_1 = ((p3_4_1 << 55) | ((p3_4_1 >> 9) & 36028797018963967)) in
  let p3_4_2 = r3_14 ^ d3_4 in let t3_4_2 = ((p3_4_2 << 39) | ((p3_4_2 >> 25) & 549755813887)) in
  let p3_4_3 = r3_15 ^ d3_0 in let t3_4_3 = ((p3_4_3 << 41) | ((p3_4_3 >> 23) & 2199023255551)) in
  let p3_4_4 = r3_21 ^ d3_1 in let t3_4_4 = ((p3_4_4 << 2) | ((p3_4_4 >> 62) & 3)) in
  let _a20 = buf_set_u64(kb, 160, t3_4_0 ^ ((t3_4_1 ^ -1) & t3_4_2)) in
  let _a21 = buf_set_u64(kb, 168, t3_4_1 ^ ((t3_4_2 ^ -1) & t3_4_3)) in
  let _a22 = buf_set_u64(kb, 176, t3_4_2 ^ ((t3_4_3 ^ -1) & t3_4_4)) in
  let _a23 = buf_set_u64(kb, 184, t3_4_3 ^ ((t3_4_4 ^ -1) & t3_4_0)) in
  let _a24 = buf_set_u64(kb, 192, t3_4_4 ^ ((t3_4_0 ^ -1) & t3_4_1)) in
  (_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7+_a8+_a9+_a10+_a11+_a12+_a13+_a14+_a15+_a16+_a17+_a18+_a19+_a20+_a21+_a22+_a23+_a24) & 0;

/// [gs_pqc_keccak_lib] keccak f1600 (b) -> int [effect: mmap].
effect(mmap) fn keccak_f1600(b:int) -> int =
  let a0 = pk_round_4x(b, 1, 32898, -9223372036854742902, -9223372034707259392) in
  let a1 = pk_round_4x(b + a0, 32907, 2147483649, -9223372034707259263, -9223372036854743031) in
  let a2 = pk_round_4x(b + a1, 138, 136, 2147516425, 2147483658) in
  let a3 = pk_round_4x(b + a2, 2147516555, -9223372036854775669, -9223372036854742903, -9223372036854743037) in
  let a4 = pk_round_4x(b + a3, -9223372036854743038, -9223372036854775680, 32778, -9223372034707292150) in
  pk_round_4x(b + a4, -9223372034707259263, -9223372036854742912, 2147483649, -9223372034707259384);

/// [gs_pqc_keccak_lib] pk zero state u64 (b) -> int [effect: mmap].
effect(mmap) fn pk_zero_state_u64(b:int) -> int =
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

/// [gs_pqc_keccak_lib] pk zero u64 step (acc, i, ptr) -> int [effect: mmap].
effect(mmap) fn pk_zero_u64_step(acc:int, i:int, ptr:int) -> int = acc + pk64_put_u64(ptr, i * 8, 0);

/// [gs_pqc_keccak_lib] pk copy msg step (acc, i, b) -> int [effect: mmap].
effect(mmap) fn pk_copy_msg_step(acc:int, i:int, b:int) -> int =
  let _s = pk_sb(b, 640 + i, pk_u8(b, 1096 + i)) in
  acc + (_s & 0);

/// [gs_pqc_keccak_lib] pk xor u64 step (acc, i, b) -> int [effect: mmap].
effect(mmap) fn pk_xor_u64_step(acc:int, i:int, b:int) -> int =
  let off = i * 8 in
  acc + pk64_put_u64(b, off, buf_u64(b, off) ^ buf_u64(b, 640 + off));

/// [gs_pqc_keccak_lib] pk copy out step (acc, i, b) -> int [effect: mmap].
effect(mmap) fn pk_copy_out_step(acc:int, i:int, b:int) -> int =
  let _s = pk_sb(b, 840 + i, pk_u8(b, i)) in
  acc + (_s & 0);

/// [gs_pqc_keccak_lib] pk copy out u64 step (acc, i, b) -> int [effect: mmap].
effect(mmap) fn pk_copy_out_u64_step(acc:int, i:int, b:int) -> int =
  let off = i * 8 in
  acc + pk64_put_u64(b, 840 + off, buf_u64(b, off));

/// Single-block FIPS 202 sponge (msg len < rate, out len <= rate, rate % 8 == 0).
/// suffix=6 for SHA3-256 (rate=136) / SHA3-512 (rate=72); suffix=31 for SHAKE128 (rate=168) / SHAKE256 (rate=136).
effect(mmap) fn fips202_one(b:int, mlen:int, rate:int, suffix:int, olen:int) -> int =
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

/// [gs_pqc_keccak_lib] pk eq step (acc, i, b) -> int [effect: mmap].
effect(mmap) fn pk_eq_step(acc:int, i:int, b:int) -> int = acc | (pk_u8(b, 840 + i) ^ pk_u8(b, 968 + i));

