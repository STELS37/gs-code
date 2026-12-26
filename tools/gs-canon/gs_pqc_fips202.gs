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

effect(mmap)
fn pk_init_rc(b:int) -> int =
  let _0 = pk_put64(b, 440, 1, 0) in
  let _1 = pk_put64(b, 448, 32898, 0) in
  let _2 = pk_put64(b, 456, 32906, 2147483648) in
  let _3 = pk_put64(b, 464, 2147516416, 2147483648) in
  let _4 = pk_put64(b, 472, 32907, 0) in
  let _5 = pk_put64(b, 480, 2147483649, 0) in
  let _6 = pk_put64(b, 488, 2147516545, 2147483648) in
  let _7 = pk_put64(b, 496, 32777, 2147483648) in
  let _8 = pk_put64(b, 504, 138, 0) in
  let _9 = pk_put64(b, 512, 136, 0) in
  let _10 = pk_put64(b, 520, 2147516425, 0) in
  let _11 = pk_put64(b, 528, 2147483658, 0) in
  let _12 = pk_put64(b, 536, 2147516555, 0) in
  let _13 = pk_put64(b, 544, 139, 2147483648) in
  let _14 = pk_put64(b, 552, 32905, 2147483648) in
  let _15 = pk_put64(b, 560, 32771, 2147483648) in
  let _16 = pk_put64(b, 568, 32770, 2147483648) in
  let _17 = pk_put64(b, 576, 128, 2147483648) in
  let _18 = pk_put64(b, 584, 32778, 0) in
  let _19 = pk_put64(b, 592, 2147483658, 2147483648) in
  let _20 = pk_put64(b, 600, 2147516545, 2147483648) in
  let _21 = pk_put64(b, 608, 32896, 2147483648) in
  let _22 = pk_put64(b, 616, 2147483649, 0) in
  let _23 = pk_put64(b, 624, 2147516424, 2147483648) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23) & 0;

effect(mmap)
fn pk_zero_step(acc:int, i:int, ptr:int) -> int =
  let _z = pk_sb(ptr, i, 0) in
  acc + (_z & 0);

effect(mmap)
fn pk_theta_step(acc:int, x:int, b:int) -> int =
  let o = x * 8 in
  let lo = pk_get32(b, o) ^ pk_get32(b, o + 40) ^ pk_get32(b, o + 80) ^ pk_get32(b, o + 120) ^ pk_get32(b, o + 160) in
  let hi = pk_get32(b, o + 4) ^ pk_get32(b, o + 44) ^ pk_get32(b, o + 84) ^ pk_get32(b, o + 124) ^ pk_get32(b, o + 164) in
  let _p = pk_put64(b, 200 + o, lo, hi) in
  acc + (_p & 0);

effect(mmap)
fn pk_rhopi_lane(b:int, x:int, y:int, dlo:int, dhi:int) -> int =
  let src = (y * 5 + x) * 8 in
  let alo = pk_get32(b, src) ^ dlo in
  let ahi = pk_get32(b, src + 4) ^ dhi in
  let sh = pk_rho(x, y) in
  let dst = 240 + pk_pi_lane(x, y) * 8 in
  pk_put64(b, dst, pk_rotl_lo(alo, ahi, sh), pk_rotl_hi(alo, ahi, sh));

effect(mmap)
fn pk_rhopi_col_step(acc:int, x:int, b:int) -> int =
  let px = x == 0 ? 4 : x - 1 in
  let nx = x == 4 ? 0 : x + 1 in
  let plo = pk_get32(b, 200 + px * 8) in
  let phi = pk_get32(b, 204 + px * 8) in
  let nlo = pk_get32(b, 200 + nx * 8) in
  let nhi = pk_get32(b, 204 + nx * 8) in
  let dlo = plo ^ pk_rotl_lo(nlo, nhi, 1) in
  let dhi = phi ^ pk_rotl_hi(nlo, nhi, 1) in
  let _0 = pk_rhopi_lane(b, x, 0, dlo, dhi) in
  let _1 = pk_rhopi_lane(b, x, 1, dlo, dhi) in
  let _2 = pk_rhopi_lane(b, x, 2, dlo, dhi) in
  let _3 = pk_rhopi_lane(b, x, 3, dlo, dhi) in
  let _4 = pk_rhopi_lane(b, x, 4, dlo, dhi) in
  acc + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn pk_chi_lane(b:int, r:int, x:int) -> int =
  let x1 = x == 4 ? 0 : x + 1 in
  let x2 = x >= 3 ? x - 3 : x + 2 in
  let ia = 240 + (r + x) * 8 in
  let ib = 240 + (r + x1) * 8 in
  let ic = 240 + (r + x2) * 8 in
  let lo = pk_get32(b, ia) ^ ((pk_get32(b, ib) ^ 4294967295) & pk_get32(b, ic)) in
  let hi = pk_get32(b, ia + 4) ^ ((pk_get32(b, ib + 4) ^ 4294967295) & pk_get32(b, ic + 4)) in
  pk_put64(b, (r + x) * 8, lo, hi);

effect(mmap)
fn pk_chi_step(acc:int, y:int, b:int) -> int =
  let r = y * 5 in
  let _0 = pk_chi_lane(b, r, 0) in
  let _1 = pk_chi_lane(b, r, 1) in
  let _2 = pk_chi_lane(b, r, 2) in
  let _3 = pk_chi_lane(b, r, 3) in
  let _4 = pk_chi_lane(b, r, 4) in
  acc + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn pk_round_step(acc:int, r:int, b:int) -> int =
  let a1 = iterate(pk_theta_step, 5, acc, b) in
  let a2 = iterate(pk_rhopi_col_step, 5, a1, b) in
  let a3 = iterate(pk_chi_step, 5, a2, b) in
  let rc_o = 440 + r * 8 in
  let _i = pk_put64(b, 0, pk_get32(b, 0) ^ pk_get32(b, rc_o), pk_get32(b, 4) ^ pk_get32(b, rc_o + 4)) in
  a3 + (_i & 0);

/// Execute the 24-round Keccak-f[1600] permutation on arena state A[0..199].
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
