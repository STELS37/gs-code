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
fn pk_round_step(acc:int, r:int, kb:int) -> int =
  // Theta: C[x] = A[x,0] ^ A[x,1] ^ A[x,2] ^ A[x,3] ^ A[x,4]
  let c0 = buf_u64(kb, 0) ^ buf_u64(kb, 40) ^ buf_u64(kb, 80) ^ buf_u64(kb, 120) ^ buf_u64(kb, 160) in
  let c1 = buf_u64(kb, 8) ^ buf_u64(kb, 48) ^ buf_u64(kb, 88) ^ buf_u64(kb, 128) ^ buf_u64(kb, 168) in
  let c2 = buf_u64(kb, 16) ^ buf_u64(kb, 56) ^ buf_u64(kb, 96) ^ buf_u64(kb, 136) ^ buf_u64(kb, 176) in
  let c3 = buf_u64(kb, 24) ^ buf_u64(kb, 64) ^ buf_u64(kb, 104) ^ buf_u64(kb, 144) ^ buf_u64(kb, 184) in
  let c4 = buf_u64(kb, 32) ^ buf_u64(kb, 72) ^ buf_u64(kb, 112) ^ buf_u64(kb, 152) ^ buf_u64(kb, 192) in
  let d0 = c4 ^ pk64_rotl64(c1, 1) in
  let d1 = c0 ^ pk64_rotl64(c2, 1) in
  let d2 = c1 ^ pk64_rotl64(c3, 1) in
  let d3 = c2 ^ pk64_rotl64(c4, 1) in
  let d4 = c3 ^ pk64_rotl64(c0, 1) in
  // Rho + Pi -> B at kb+240
  let _b0  = pk64_put_u64(kb, 240, buf_u64(kb, 0) ^ d0) in
  let _b1  = pk64_put_u64(kb, 320, pk64_rotl64(buf_u64(kb, 8) ^ d1, 1)) in
  let _b2  = pk64_put_u64(kb, 400, pk64_rotl64(buf_u64(kb, 16) ^ d2, 62)) in
  let _b3  = pk64_put_u64(kb, 280, pk64_rotl64(buf_u64(kb, 24) ^ d3, 28)) in
  let _b4  = pk64_put_u64(kb, 360, pk64_rotl64(buf_u64(kb, 32) ^ d4, 27)) in
  let _b5  = pk64_put_u64(kb, 368, pk64_rotl64(buf_u64(kb, 40) ^ d0, 36)) in
  let _b6  = pk64_put_u64(kb, 248, pk64_rotl64(buf_u64(kb, 48) ^ d1, 44)) in
  let _b7  = pk64_put_u64(kb, 328, pk64_rotl64(buf_u64(kb, 56) ^ d2, 6)) in
  let _b8  = pk64_put_u64(kb, 408, pk64_rotl64(buf_u64(kb, 64) ^ d3, 55)) in
  let _b9  = pk64_put_u64(kb, 288, pk64_rotl64(buf_u64(kb, 72) ^ d4, 20)) in
  let _b10 = pk64_put_u64(kb, 296, pk64_rotl64(buf_u64(kb, 80) ^ d0, 3)) in
  let _b11 = pk64_put_u64(kb, 376, pk64_rotl64(buf_u64(kb, 88) ^ d1, 10)) in
  let _b12 = pk64_put_u64(kb, 256, pk64_rotl64(buf_u64(kb, 96) ^ d2, 43)) in
  let _b13 = pk64_put_u64(kb, 336, pk64_rotl64(buf_u64(kb, 104) ^ d3, 25)) in
  let _b14 = pk64_put_u64(kb, 416, pk64_rotl64(buf_u64(kb, 112) ^ d4, 39)) in
  let _b15 = pk64_put_u64(kb, 424, pk64_rotl64(buf_u64(kb, 120) ^ d0, 41)) in
  let _b16 = pk64_put_u64(kb, 304, pk64_rotl64(buf_u64(kb, 128) ^ d1, 45)) in
  let _b17 = pk64_put_u64(kb, 384, pk64_rotl64(buf_u64(kb, 136) ^ d2, 15)) in
  let _b18 = pk64_put_u64(kb, 264, pk64_rotl64(buf_u64(kb, 144) ^ d3, 21)) in
  let _b19 = pk64_put_u64(kb, 344, pk64_rotl64(buf_u64(kb, 152) ^ d4, 8)) in
  let _b20 = pk64_put_u64(kb, 352, pk64_rotl64(buf_u64(kb, 160) ^ d0, 18)) in
  let _b21 = pk64_put_u64(kb, 432, pk64_rotl64(buf_u64(kb, 168) ^ d1, 2)) in
  let _b22 = pk64_put_u64(kb, 312, pk64_rotl64(buf_u64(kb, 176) ^ d2, 61)) in
  let _b23 = pk64_put_u64(kb, 392, pk64_rotl64(buf_u64(kb, 184) ^ d3, 56)) in
  let _b24 = pk64_put_u64(kb, 272, pk64_rotl64(buf_u64(kb, 192) ^ d4, 14)) in
  let z0 = (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24) & 0 in
  let kb2 = kb + z0 in
  // Chi + Iota -> A at kb2
  let t0 = buf_u64(kb2, 240) in let t1 = buf_u64(kb2, 248) in let t2 = buf_u64(kb2, 256) in let t3 = buf_u64(kb2, 264) in let t4 = buf_u64(kb2, 272) in
  let _a0 = pk64_put_u64(kb2, 0,  t0 ^ ((t1 ^ -1) & t2) ^ buf_u64(kb2, 440 + r * 8)) in
  let _a1 = pk64_put_u64(kb2, 8,  t1 ^ ((t2 ^ -1) & t3)) in
  let _a2 = pk64_put_u64(kb2, 16, t2 ^ ((t3 ^ -1) & t4)) in
  let _a3 = pk64_put_u64(kb2, 24, t3 ^ ((t4 ^ -1) & t0)) in
  let _a4 = pk64_put_u64(kb2, 32, t4 ^ ((t0 ^ -1) & t1)) in
  let u0 = buf_u64(kb2, 280) in let u1 = buf_u64(kb2, 288) in let u2 = buf_u64(kb2, 296) in let u3 = buf_u64(kb2, 304) in let u4 = buf_u64(kb2, 312) in
  let _a5 = pk64_put_u64(kb2, 40, u0 ^ ((u1 ^ -1) & u2)) in
  let _a6 = pk64_put_u64(kb2, 48, u1 ^ ((u2 ^ -1) & u3)) in
  let _a7 = pk64_put_u64(kb2, 56, u2 ^ ((u3 ^ -1) & u4)) in
  let _a8 = pk64_put_u64(kb2, 64, u3 ^ ((u4 ^ -1) & u0)) in
  let _a9 = pk64_put_u64(kb2, 72, u4 ^ ((u0 ^ -1) & u1)) in
  let v0 = buf_u64(kb2, 320) in let v1 = buf_u64(kb2, 328) in let v2 = buf_u64(kb2, 336) in let v3 = buf_u64(kb2, 344) in let v4 = buf_u64(kb2, 352) in
  let _a10 = pk64_put_u64(kb2, 80,  v0 ^ ((v1 ^ -1) & v2)) in
  let _a11 = pk64_put_u64(kb2, 88,  v1 ^ ((v2 ^ -1) & v3)) in
  let _a12 = pk64_put_u64(kb2, 96,  v2 ^ ((v3 ^ -1) & v4)) in
  let _a13 = pk64_put_u64(kb2, 104, v3 ^ ((v4 ^ -1) & v0)) in
  let _a14 = pk64_put_u64(kb2, 112, v4 ^ ((v0 ^ -1) & v1)) in
  let w0 = buf_u64(kb2, 360) in let w1 = buf_u64(kb2, 368) in let w2 = buf_u64(kb2, 376) in let w3 = buf_u64(kb2, 384) in let w4 = buf_u64(kb2, 392) in
  let _a15 = pk64_put_u64(kb2, 120, w0 ^ ((w1 ^ -1) & w2)) in
  let _a16 = pk64_put_u64(kb2, 128, w1 ^ ((w2 ^ -1) & w3)) in
  let _a17 = pk64_put_u64(kb2, 136, w2 ^ ((w3 ^ -1) & w4)) in
  let _a18 = pk64_put_u64(kb2, 144, w3 ^ ((w4 ^ -1) & w0)) in
  let _a19 = pk64_put_u64(kb2, 152, w4 ^ ((w0 ^ -1) & w1)) in
  let y0 = buf_u64(kb2, 400) in let y1 = buf_u64(kb2, 408) in let y2 = buf_u64(kb2, 416) in let y3 = buf_u64(kb2, 424) in let y4 = buf_u64(kb2, 432) in
  let _a20 = pk64_put_u64(kb2, 160, y0 ^ ((y1 ^ -1) & y2)) in
  let _a21 = pk64_put_u64(kb2, 168, y1 ^ ((y2 ^ -1) & y3)) in
  let _a22 = pk64_put_u64(kb2, 176, y2 ^ ((y3 ^ -1) & y4)) in
  let _a23 = pk64_put_u64(kb2, 184, y3 ^ ((y4 ^ -1) & y0)) in
  let _a24 = pk64_put_u64(kb2, 192, y4 ^ ((y0 ^ -1) & y1)) in
  acc + ((_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7+_a8+_a9+_a10+_a11+_a12+_a13+_a14+_a15+_a16+_a17+_a18+_a19+_a20+_a21+_a22+_a23+_a24) & 0);

effect(mmap)
fn keccak_f1600(b:int) -> int = iterate(pk_round_step, 24, 0, b);

effect(mmap)
fn pk_copy_msg_step(acc:int, i:int, b:int) -> int =
  let _s = pk_sb(b, 640 + i, pk_u8(b, 1096 + i)) in
  acc + (_s & 0);

effect(mmap)
fn pk_xor_block_step(acc:int, i:int, b:int) -> int =
  let _s = pk_sb(b, i, pk_u8(b, i) ^ pk_u8(b, 640 + i)) in
  acc + (_s & 0);

effect(mmap)
fn pk_copy_out_step(acc:int, i:int, b:int) -> int =
  let _s = pk_sb(b, 840 + i, pk_u8(b, i)) in
  acc + (_s & 0);

/// Single-block FIPS 202 sponge (msg len < rate, out len <= rate).
/// suffix=6 for SHA3-256 (rate=136) / SHA3-512 (rate=72); suffix=31 for SHAKE128 (rate=168) / SHAKE256 (rate=136).
effect(mmap)
fn fips202_one(b:int, mlen:int, rate:int, suffix:int, olen:int) -> int =
  let z0 = iterate(pk_zero_step, 200, 0, b) in
  let z1 = iterate(pk_zero_step, rate, z0, b + 640) in
  let cm = iterate(pk_copy_msg_step, mlen, z1, b) in
  let _p0 = pk_sb(b, 640 + mlen, suffix) in
  let _p1 = pk_sb(b, 640 + rate - 1, pk_u8(b, 640 + rate - 1) ^ 128) in
  let x = iterate(pk_xor_block_step, rate, cm + ((_p0 + _p1) & 0), b) in
  let f = keccak_f1600(b) in
  iterate(pk_copy_out_step, olen, x + (f & 0), b);

effect(mmap)
fn pk_eq_step(acc:int, i:int, b:int) -> int =
  acc | (pk_u8(b, 840 + i) ^ pk_u8(b, 968 + i));

effect(mmap)
fn pk_e8(b:int, o:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> int =
  let _0 = pk_sb(b, o + 0, v0) in
  let _1 = pk_sb(b, o + 1, v1) in
  let _2 = pk_sb(b, o + 2, v2) in
  let _3 = pk_sb(b, o + 3, v3) in
  let _4 = pk_sb(b, o + 4, v4) in
  let _5 = pk_sb(b, o + 5, v5) in
  let _6 = pk_sb(b, o + 6, v6) in
  let _7 = pk_sb(b, o + 7, v7) in
  o + 8 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

effect(mmap)
fn pk_set_abc(b:int) -> int =
  let _0 = pk_sb(b, 1096, 97) in
  let _1 = pk_sb(b, 1097, 98) in
  let _2 = pk_sb(b, 1098, 99) in
  (_0 + _1 + _2) & 0;

/// NIST vector 1: SHA3-256("") = a7ffc6f8...80f8434a
effect(mmap)
fn vec_sha3_256_empty(b:int) -> int =
  let _h = fips202_one(b, 0, 136, 6, 32) in
  let o = pk_e8(b, 968, 167, 255, 198, 248, 191, 30, 215, 102) in
  let o = pk_e8(b, o, 81, 193, 71, 86, 160, 97, 214, 98) in
  let o = pk_e8(b, o, 245, 128, 255, 77, 228, 59, 73, 250) in
  let o = pk_e8(b, o, 130, 216, 10, 75, 128, 248, 67, 74) in
  iterate(pk_eq_step, 32, (_h + o) & 0, b) == 0 ? 1 : 0;

/// NIST vector 2: SHA3-256("abc") = 3a985da7...11431532
effect(mmap)
fn vec_sha3_256_abc(b:int) -> int =
  let _m = pk_set_abc(b) in
  let _h = fips202_one(b, 3, 136, 6, 32) in
  let o = pk_e8(b, 968, 58, 152, 93, 167, 79, 226, 37, 178) in
  let o = pk_e8(b, o, 4, 92, 23, 45, 107, 211, 144, 189) in
  let o = pk_e8(b, o, 133, 95, 8, 110, 62, 157, 82, 91) in
  let o = pk_e8(b, o, 70, 191, 226, 69, 17, 67, 21, 50) in
  iterate(pk_eq_step, 32, (_m + _h + o) & 0, b) == 0 ? 1 : 0;

/// NIST vector 3: SHA3-512("") = a69f73cc...281dcd26
effect(mmap)
fn vec_sha3_512_empty(b:int) -> int =
  let _h = fips202_one(b, 0, 72, 6, 64) in
  let o = pk_e8(b, 968, 166, 159, 115, 204, 162, 58, 154, 197) in
  let o = pk_e8(b, o, 200, 181, 103, 220, 24, 90, 117, 110) in
  let o = pk_e8(b, o, 151, 201, 130, 22, 79, 226, 88, 89) in
  let o = pk_e8(b, o, 224, 209, 220, 193, 71, 92, 128, 166) in
  let o = pk_e8(b, o, 21, 178, 18, 58, 241, 245, 249, 76) in
  let o = pk_e8(b, o, 17, 227, 233, 64, 44, 58, 197, 88) in
  let o = pk_e8(b, o, 245, 0, 25, 157, 149, 182, 211, 227) in
  let o = pk_e8(b, o, 1, 117, 133, 134, 40, 29, 205, 38) in
  iterate(pk_eq_step, 64, (_h + o) & 0, b) == 0 ? 1 : 0;

/// NIST vector 4: SHAKE128("", 32) = 7f9c2ba4...fa66ef26
effect(mmap)
fn vec_shake128_empty(b:int) -> int =
  let _h = fips202_one(b, 0, 168, 31, 32) in
  let o = pk_e8(b, 968, 127, 156, 43, 164, 232, 143, 130, 125) in
  let o = pk_e8(b, o, 97, 96, 69, 80, 118, 5, 133, 62) in
  let o = pk_e8(b, o, 215, 59, 128, 147, 246, 239, 188, 136) in
  let o = pk_e8(b, o, 235, 26, 110, 172, 250, 102, 239, 38) in
  iterate(pk_eq_step, 32, (_h + o) & 0, b) == 0 ? 1 : 0;

/// NIST vector 5: SHAKE128("abc", 32) = 5881092d...940f2cc8
effect(mmap)
fn vec_shake128_abc(b:int) -> int =
  let _m = pk_set_abc(b) in
  let _h = fips202_one(b, 3, 168, 31, 32) in
  let o = pk_e8(b, 968, 88, 129, 9, 45, 216, 24, 191, 92) in
  let o = pk_e8(b, o, 248, 163, 221, 183, 147, 251, 203, 167) in
  let o = pk_e8(b, o, 64, 151, 213, 197, 38, 166, 211, 95) in
  let o = pk_e8(b, o, 151, 184, 51, 81, 148, 15, 44, 200) in
  iterate(pk_eq_step, 32, (_m + _h + o) & 0, b) == 0 ? 1 : 0;

/// NIST vector 6: SHAKE256("", 64) = 46b9dd2b...b3b7c4be
effect(mmap)
fn vec_shake256_empty(b:int) -> int =
  let _h = fips202_one(b, 0, 136, 31, 64) in
  let o = pk_e8(b, 968, 70, 185, 221, 43, 11, 168, 141, 19) in
  let o = pk_e8(b, o, 35, 59, 63, 235, 116, 62, 235, 36) in
  let o = pk_e8(b, o, 63, 205, 82, 234, 98, 184, 27, 130) in
  let o = pk_e8(b, o, 181, 12, 39, 100, 110, 213, 118, 47) in
  let o = pk_e8(b, o, 215, 93, 196, 221, 216, 192, 242, 0) in
  let o = pk_e8(b, o, 203, 5, 1, 157, 103, 181, 146, 246) in
  let o = pk_e8(b, o, 252, 130, 28, 73, 71, 154, 180, 134) in
  let o = pk_e8(b, o, 64, 41, 46, 172, 179, 183, 196, 190) in
  iterate(pk_eq_step, 64, (_h + o) & 0, b) == 0 ? 1 : 0;

/// NIST vector 7: SHAKE256("abc", 64) = 48336660...01e751e4
effect(mmap)
fn vec_shake256_abc(b:int) -> int =
  let _m = pk_set_abc(b) in
  let _h = fips202_one(b, 3, 136, 31, 64) in
  let o = pk_e8(b, 968, 72, 51, 102, 96, 19, 96, 168, 119) in
  let o = pk_e8(b, o, 28, 104, 99, 8, 12, 196, 17, 77) in
  let o = pk_e8(b, o, 141, 180, 69, 48, 248, 241, 225, 238) in
  let o = pk_e8(b, o, 79, 148, 234, 55, 231, 139, 87, 57) in
  let o = pk_e8(b, o, 213, 161, 91, 239, 24, 106, 83, 134) in
  let o = pk_e8(b, o, 199, 87, 68, 192, 82, 126, 31, 170) in
  let o = pk_e8(b, o, 159, 135, 38, 228, 98, 161, 42, 79) in
  let o = pk_e8(b, o, 235, 6, 189, 136, 1, 231, 81, 228) in
  iterate(pk_eq_step, 64, (_m + _h + o) & 0, b) == 0 ? 1 : 0;

effect(mmap, write)
fn pk_emit_status(b:int, pass:int) -> int =
  let o = pk_e8(b, 1200, 70, 73, 80, 83, 50, 48, 50, 95) in
  let o = pk_e8(b, o, pass == 7 ? 80 : 70, pass == 7 ? 65 : 65, pass == 7 ? 83 : 73, pass == 7 ? 83 : 76, 32, 48 + pass, 47, 55) in
  let _nl = pk_sb(b, o, 10) in
  let _w = sys_write(1, b + 1200, 17) in
  (_nl + _w) & 0;

effect(mmap, write)
fn pk_run_all(b:int) -> int =
  let _rc = pk_init_rc(b) in
  let p1 = vec_sha3_256_empty(b) in
  let p2 = vec_sha3_256_abc(b) in
  let p3 = vec_sha3_512_empty(b) in
  let p4 = vec_shake128_empty(b) in
  let p5 = vec_shake128_abc(b) in
  let p6 = vec_shake256_empty(b) in
  let p7 = vec_shake256_abc(b) in
  let total = p1 + p2 + p3 + p4 + p5 + p6 + p7 + (_rc & 0) in
  let _out = pk_emit_status(b, total) in
  total == 7 ? 0 : (10 + total);

/// Entry point: runs all 7 official NIST FIPS 202 vectors, returns 0 iff 7/7 pass.
effect(mmap, write, exit_group)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(4096) in
  b <= 0 ? sys_exit(90) : sys_exit(pk_run_all(b));
