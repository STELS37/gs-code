// tools/gs-canon/gs_pqc_mldsa.gs — Standalone pure-GS zero-libc FIPS 204
// (ML-DSA-65 / ML-DSA-87) KeyGen / Sign / Verify verifier.
// Canonical PQC-Only rule (AGENTS.md Rule 6, 2026-12-26).
// Reuses Keccak-f[1600] 2x32-bit lane permutation & round constants from
// tools/gs-canon/gs_pqc_fips202.gs (src/selfhost/keccak.gs) and FIPS 204
// ring math (Q=8380417, zeta=1753, N_INV=8347681) from src/selfhost/mldsa-polynomial.gs.
// Zero libc, zero recursion (bounded iterate), DET=2/2, single 256 KiB arena.

effect(mmap) fn md_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn md_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn md_g32(b:int, o:int) -> int =
  buf_u64(b, o) & 4294967295;

effect(mmap)
fn md_p32(b:int, o:int, v:int) -> int =
  buf_set_u64(b, o, (buf_u64(b, o) & -4294967296) | (v & 4294967295)) & 0;

effect(mmap)
fn md_p64(b:int, o:int, lo:int, hi:int) -> int =
  (md_p32(b, o, lo) + md_p32(b, o + 4, hi)) & 0;

// Control register helpers (base 1024)
effect(mmap) fn md_rc(b:int, idx:int) -> int = md_g32(b, 1024 + idx * 4);
effect(mmap) fn md_wc(b:int, idx:int, v:int) -> int = md_p32(b, 1024 + idx * 4, v);

// Modular arithmetic over Q = 8380417 (exact signed-64 / 32-bit-safe helpers)
fn md_q() -> int = 8380417;
fn md_q_add(a:int, c:int) -> int = let s = a + c in s >= 8380417 ? s - 8380417 : s;
fn md_q_sub(a:int, c:int) -> int = let s = a - c in s < 0 ? s + 8380417 : s;
fn md_q_mod(x:int) -> int = let r = x % 8380417 in r < 0 ? r + 8380417 : r;
fn sol_q(x:int) -> int =
  let t1 = x >> 23 in
  let x1 = (x & 8388607) + (t1 << 13) - t1 in
  let t2 = x1 >> 23 in
  let x2 = (x1 & 8388607) + (t2 << 13) - t2 in
  let t3 = x2 >> 23 in
  let x3 = (x2 & 8388607) + (t3 << 13) - t3 in
  let x4 = x3 >= 8380417 ? x3 - 8380417 : (x3 < 0 ? x3 + 8380417 : x3) in
  x4 >= 8380417 ? x4 - 8380417 : (x4 < 0 ? x4 + 8380417 : x4);

fn md_q_mul(a:int, c:int) -> int = sol_q(a * c);
fn md_center(a:int) -> int = a > 4190208 ? a - 8380417 : a;
fn md_abs_c(a:int) -> int = a > 4190208 ? 8380417 - a : a;
fn md_iabs(a:int) -> int = a < 0 ? 0 - a : a;

// ---- Keccak-f[1600] (exact match: tools/gs-canon/gs_pqc_fips202.gs) ----
fn md_shr32(x:int, n:int) -> int =
  n == 0 ? (x & 4294967295) : ((x & 4294967295) >> n) & ((1 << (32 - n)) - 1);

fn md_rotl_lo(lo:int, hi:int, n:int) -> int =
  let a = lo & 4294967295 in
  let c = hi & 4294967295 in
  n == 0 ? a :
  n == 32 ? c :
  n < 32 ? (((a << n) | md_shr32(c, 32 - n)) & 4294967295) :
  (((c << (n - 32)) | md_shr32(a, 64 - n)) & 4294967295);

fn md_rotl_hi(lo:int, hi:int, n:int) -> int = md_rotl_lo(hi, lo, n);

fn md_rho(x:int, y:int) -> int =
  x == 0 ? (y == 0 ? 0 : y == 1 ? 36 : y == 2 ? 3 : y == 3 ? 41 : 18) :
  x == 1 ? (y == 0 ? 1 : y == 1 ? 44 : y == 2 ? 10 : y == 3 ? 45 : 2) :
  x == 2 ? (y == 0 ? 62 : y == 1 ? 6 : y == 2 ? 43 : y == 3 ? 15 : 61) :
  x == 3 ? (y == 0 ? 28 : y == 1 ? 55 : y == 2 ? 25 : y == 3 ? 21 : 56) :
  (y == 0 ? 27 : y == 1 ? 20 : y == 2 ? 39 : y == 3 ? 8 : 14);

fn md_pi_lane(x:int, y:int) -> int =
  let raw = 2 * x + 3 * y in
  let ny = raw - 5 * (raw >= 20 ? 4 : raw >= 15 ? 3 : raw >= 10 ? 2 : raw >= 5 ? 1 : 0) in
  ny * 5 + y;

fn md64_rotl64(x:int, n:int) -> int =
  n == 0 ? x : ((x << n) | ((x >> (64 - n)) & ((1 << n) - 1)));

effect(mmap)
fn md64_put_u64(b:int, off:int, v:int) -> int = (buf_set_u64(b, off, v) & 0);

effect(mmap)
fn md_init_rc(b:int) -> int =
  let _0 = md64_put_u64(b, 440, 1) in
  let _1 = md64_put_u64(b, 448, 32898) in
  let _2 = md64_put_u64(b, 456, -9223372036854742902) in
  let _3 = md64_put_u64(b, 464, -9223372034707259392) in
  let _4 = md64_put_u64(b, 472, 32907) in
  let _5 = md64_put_u64(b, 480, 2147483649) in
  let _6 = md64_put_u64(b, 488, -9223372034707259263) in
  let _7 = md64_put_u64(b, 496, -9223372036854743031) in
  let _8 = md64_put_u64(b, 504, 138) in
  let _9 = md64_put_u64(b, 512, 136) in
  let _10 = md64_put_u64(b, 520, 2147516425) in
  let _11 = md64_put_u64(b, 528, 2147483658) in
  let _12 = md64_put_u64(b, 536, 2147516555) in
  let _13 = md64_put_u64(b, 544, -9223372036854775669) in
  let _14 = md64_put_u64(b, 552, -9223372036854742903) in
  let _15 = md64_put_u64(b, 560, -9223372036854743037) in
  let _16 = md64_put_u64(b, 568, -9223372036854743038) in
  let _17 = md64_put_u64(b, 576, -9223372036854775680) in
  let _18 = md64_put_u64(b, 584, 32778) in
  let _19 = md64_put_u64(b, 592, -9223372034707292150) in
  let _20 = md64_put_u64(b, 600, -9223372034707259263) in
  let _21 = md64_put_u64(b, 608, -9223372036854742912) in
  let _22 = md64_put_u64(b, 616, 2147483649) in
  let _23 = md64_put_u64(b, 624, -9223372034707259384) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23) & 0;

effect(mmap)
fn md_zero_step(acc:int, i:int, ptr:int) -> int =
  let _z = md_sb(ptr, i, 0) in
  acc + (_z & 0);

effect(mmap)
fn md_round_step(acc:int, r:int, kb:int) -> int =
  // Theta: C[x] = A[x,0] ^ A[x,1] ^ A[x,2] ^ A[x,3] ^ A[x,4]
  let c0 = buf_u64(kb, 0) ^ buf_u64(kb, 40) ^ buf_u64(kb, 80) ^ buf_u64(kb, 120) ^ buf_u64(kb, 160) in
  let c1 = buf_u64(kb, 8) ^ buf_u64(kb, 48) ^ buf_u64(kb, 88) ^ buf_u64(kb, 128) ^ buf_u64(kb, 168) in
  let c2 = buf_u64(kb, 16) ^ buf_u64(kb, 56) ^ buf_u64(kb, 96) ^ buf_u64(kb, 136) ^ buf_u64(kb, 176) in
  let c3 = buf_u64(kb, 24) ^ buf_u64(kb, 64) ^ buf_u64(kb, 104) ^ buf_u64(kb, 144) ^ buf_u64(kb, 184) in
  let c4 = buf_u64(kb, 32) ^ buf_u64(kb, 72) ^ buf_u64(kb, 112) ^ buf_u64(kb, 152) ^ buf_u64(kb, 192) in
  let d0 = c4 ^ md64_rotl64(c1, 1) in
  let d1 = c0 ^ md64_rotl64(c2, 1) in
  let d2 = c1 ^ md64_rotl64(c3, 1) in
  let d3 = c2 ^ md64_rotl64(c4, 1) in
  let d4 = c3 ^ md64_rotl64(c0, 1) in
  // Rho + Pi -> B at kb+240
  let _b0  = md64_put_u64(kb, 240, buf_u64(kb, 0) ^ d0) in
  let _b1  = md64_put_u64(kb, 320, md64_rotl64(buf_u64(kb, 8) ^ d1, 1)) in
  let _b2  = md64_put_u64(kb, 400, md64_rotl64(buf_u64(kb, 16) ^ d2, 62)) in
  let _b3  = md64_put_u64(kb, 280, md64_rotl64(buf_u64(kb, 24) ^ d3, 28)) in
  let _b4  = md64_put_u64(kb, 360, md64_rotl64(buf_u64(kb, 32) ^ d4, 27)) in
  let _b5  = md64_put_u64(kb, 368, md64_rotl64(buf_u64(kb, 40) ^ d0, 36)) in
  let _b6  = md64_put_u64(kb, 248, md64_rotl64(buf_u64(kb, 48) ^ d1, 44)) in
  let _b7  = md64_put_u64(kb, 328, md64_rotl64(buf_u64(kb, 56) ^ d2, 6)) in
  let _b8  = md64_put_u64(kb, 408, md64_rotl64(buf_u64(kb, 64) ^ d3, 55)) in
  let _b9  = md64_put_u64(kb, 288, md64_rotl64(buf_u64(kb, 72) ^ d4, 20)) in
  let _b10 = md64_put_u64(kb, 296, md64_rotl64(buf_u64(kb, 80) ^ d0, 3)) in
  let _b11 = md64_put_u64(kb, 376, md64_rotl64(buf_u64(kb, 88) ^ d1, 10)) in
  let _b12 = md64_put_u64(kb, 256, md64_rotl64(buf_u64(kb, 96) ^ d2, 43)) in
  let _b13 = md64_put_u64(kb, 336, md64_rotl64(buf_u64(kb, 104) ^ d3, 25)) in
  let _b14 = md64_put_u64(kb, 416, md64_rotl64(buf_u64(kb, 112) ^ d4, 39)) in
  let _b15 = md64_put_u64(kb, 424, md64_rotl64(buf_u64(kb, 120) ^ d0, 41)) in
  let _b16 = md64_put_u64(kb, 304, md64_rotl64(buf_u64(kb, 128) ^ d1, 45)) in
  let _b17 = md64_put_u64(kb, 384, md64_rotl64(buf_u64(kb, 136) ^ d2, 15)) in
  let _b18 = md64_put_u64(kb, 264, md64_rotl64(buf_u64(kb, 144) ^ d3, 21)) in
  let _b19 = md64_put_u64(kb, 344, md64_rotl64(buf_u64(kb, 152) ^ d4, 8)) in
  let _b20 = md64_put_u64(kb, 352, md64_rotl64(buf_u64(kb, 160) ^ d0, 18)) in
  let _b21 = md64_put_u64(kb, 432, md64_rotl64(buf_u64(kb, 168) ^ d1, 2)) in
  let _b22 = md64_put_u64(kb, 312, md64_rotl64(buf_u64(kb, 176) ^ d2, 61)) in
  let _b23 = md64_put_u64(kb, 392, md64_rotl64(buf_u64(kb, 184) ^ d3, 56)) in
  let _b24 = md64_put_u64(kb, 272, md64_rotl64(buf_u64(kb, 192) ^ d4, 14)) in
  let z0 = (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24) & 0 in
  let kb2 = kb + z0 in
  // Chi + Iota -> A at kb2
  let t0 = buf_u64(kb2, 240) in let t1 = buf_u64(kb2, 248) in let t2 = buf_u64(kb2, 256) in let t3 = buf_u64(kb2, 264) in let t4 = buf_u64(kb2, 272) in
  let _a0 = md64_put_u64(kb2, 0,  t0 ^ ((t1 ^ -1) & t2) ^ buf_u64(kb2, 440 + r * 8)) in
  let _a1 = md64_put_u64(kb2, 8,  t1 ^ ((t2 ^ -1) & t3)) in
  let _a2 = md64_put_u64(kb2, 16, t2 ^ ((t3 ^ -1) & t4)) in
  let _a3 = md64_put_u64(kb2, 24, t3 ^ ((t4 ^ -1) & t0)) in
  let _a4 = md64_put_u64(kb2, 32, t4 ^ ((t0 ^ -1) & t1)) in
  let u0 = buf_u64(kb2, 280) in let u1 = buf_u64(kb2, 288) in let u2 = buf_u64(kb2, 296) in let u3 = buf_u64(kb2, 304) in let u4 = buf_u64(kb2, 312) in
  let _a5 = md64_put_u64(kb2, 40, u0 ^ ((u1 ^ -1) & u2)) in
  let _a6 = md64_put_u64(kb2, 48, u1 ^ ((u2 ^ -1) & u3)) in
  let _a7 = md64_put_u64(kb2, 56, u2 ^ ((u3 ^ -1) & u4)) in
  let _a8 = md64_put_u64(kb2, 64, u3 ^ ((u4 ^ -1) & u0)) in
  let _a9 = md64_put_u64(kb2, 72, u4 ^ ((u0 ^ -1) & u1)) in
  let v0 = buf_u64(kb2, 320) in let v1 = buf_u64(kb2, 328) in let v2 = buf_u64(kb2, 336) in let v3 = buf_u64(kb2, 344) in let v4 = buf_u64(kb2, 352) in
  let _a10 = md64_put_u64(kb2, 80,  v0 ^ ((v1 ^ -1) & v2)) in
  let _a11 = md64_put_u64(kb2, 88,  v1 ^ ((v2 ^ -1) & v3)) in
  let _a12 = md64_put_u64(kb2, 96,  v2 ^ ((v3 ^ -1) & v4)) in
  let _a13 = md64_put_u64(kb2, 104, v3 ^ ((v4 ^ -1) & v0)) in
  let _a14 = md64_put_u64(kb2, 112, v4 ^ ((v0 ^ -1) & v1)) in
  let w0 = buf_u64(kb2, 360) in let w1 = buf_u64(kb2, 368) in let w2 = buf_u64(kb2, 376) in let w3 = buf_u64(kb2, 384) in let w4 = buf_u64(kb2, 392) in
  let _a15 = md64_put_u64(kb2, 120, w0 ^ ((w1 ^ -1) & w2)) in
  let _a16 = md64_put_u64(kb2, 128, w1 ^ ((w2 ^ -1) & w3)) in
  let _a17 = md64_put_u64(kb2, 136, w2 ^ ((w3 ^ -1) & w4)) in
  let _a18 = md64_put_u64(kb2, 144, w3 ^ ((w4 ^ -1) & w0)) in
  let _a19 = md64_put_u64(kb2, 152, w4 ^ ((w0 ^ -1) & w1)) in
  let y0 = buf_u64(kb2, 400) in let y1 = buf_u64(kb2, 408) in let y2 = buf_u64(kb2, 416) in let y3 = buf_u64(kb2, 424) in let y4 = buf_u64(kb2, 432) in
  let _a20 = md64_put_u64(kb2, 160, y0 ^ ((y1 ^ -1) & y2)) in
  let _a21 = md64_put_u64(kb2, 168, y1 ^ ((y2 ^ -1) & y3)) in
  let _a22 = md64_put_u64(kb2, 176, y2 ^ ((y3 ^ -1) & y4)) in
  let _a23 = md64_put_u64(kb2, 184, y3 ^ ((y4 ^ -1) & y0)) in
  let _a24 = md64_put_u64(kb2, 192, y4 ^ ((y0 ^ -1) & y1)) in
  acc + ((_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7+_a8+_a9+_a10+_a11+_a12+_a13+_a14+_a15+_a16+_a17+_a18+_a19+_a20+_a21+_a22+_a23+_a24) & 0);

effect(mmap)
fn md_round_4x(acc:int, r4:int, b:int) -> int =
  let r = r4 * 4 in
  let a0 = md_round_step(acc, r, b) in
  let a1 = md_round_step(a0, r + 1, b) in
  let a2 = md_round_step(a1, r + 2, b) in
  md_round_step(a2, r + 3, b);

effect(mmap)
fn keccak_f1600(b:int) -> int = iterate(md_round_4x, 6, 0, b);

// Streaming sponge using control regs:
// 12=sp_rate, 13=sp_pos, 14=sp_src, 15=sp_dst, 16=sp_len, 17=sp_suffix
effect(mmap)
fn sp_zero200_step(acc:int, w:int, b:int) -> int =
  acc + (buf_set_u64(b, w * 8, 0) & 0);

effect(mmap)
fn sp_init(b:int, rate:int, suffix:int) -> int =
  let z = iterate(sp_zero200_step, 25, 0, b) in
  let _0 = md_wc(b, 12, rate) in
  let _1 = md_wc(b, 13, 0) in
  let _2 = md_wc(b, 17, suffix) in
  z + ((_0 + _1 + _2) & 0);

effect(mmap)
fn sp_absorb_byte(b:int, v:int) -> int =
  let rate = md_rc(b, 12) in
  let pos = md_rc(b, 13) in
  let _x = md_sb(b, pos, md_u8(b, pos) ^ (v & 255)) in
  let npos = pos + 1 in
  npos == rate ?
    (let _f = keccak_f1600(b) in let _w = md_wc(b, 13, 0) in (_x + _f + _w) & 0) :
    (md_wc(b, 13, npos) & 0);

effect(mmap)
fn sp_absorb_step(acc:int, i:int, b:int) -> int =
  let src = md_rc(b, 14) in
  let _a = sp_absorb_byte(b, md_u8(b, src + i)) in
  acc + (_a & 0);

effect(mmap)
fn sp_xor_u64_step(acc:int, w:int, b:int, src:int) -> int =
  let o = w * 8 in
  acc + (buf_set_u64(b, o, buf_u64(b, o) ^ buf_u64(b, src + o)) & 0);

effect(mmap)
fn sp_abs_blk_step(acc:int, blk:int, b:int, src:int, rate:int) -> int =
  let _x = iterate(sp_xor_u64_step, rate >> 3, acc, b, src + blk * rate) in
  let _f = keccak_f1600(b + (_x & 0)) in
  acc + ((_x + _f) & 0);

effect(mmap)
fn sp_absorb(b:int, src:int, len:int) -> int =
  let rate = md_rc(b, 12) in
  let pos = md_rc(b, 13) in
  (pos == 0 && len >= rate && (rate & 7) == 0) ? (
    let nblk = len / rate in
    let done = nblk * rate in
    let _b = iterate(sp_abs_blk_step, nblk, 0, b, src, rate) in
    let rem = len - done in
    rem == 0 ? (_b & 0) : (
      let _0 = md_wc(b + (_b & 0), 14, src + done) in
      iterate(sp_absorb_step, rem, _0 & 0, b)
    )
  ) : (
    let _0 = md_wc(b, 14, src) in
    iterate(sp_absorb_step, len, _0 & 0, b)
  );

effect(mmap)
fn sp_finalize(b:int) -> int =
  let rate = md_rc(b, 12) in
  let pos = md_rc(b, 13) in
  let suf = md_rc(b, 17) in
  let _0 = md_sb(b, pos, md_u8(b, pos) ^ suf) in
  let _1 = md_sb(b, rate - 1, md_u8(b, rate - 1) ^ 128) in
  let _2 = keccak_f1600(b) in
  let _3 = md_wc(b, 13, 0) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn sp_squeeze_step(acc:int, i:int, b:int) -> int =
  let rate = md_rc(b, 12) in
  let pos = md_rc(b, 13) in
  let dst = md_rc(b, 15) in
  let _s = md_sb(b, dst + i, md_u8(b, pos)) in
  let npos = pos + 1 in
  let _u = npos == rate ? (keccak_f1600(b) + md_wc(b, 13, 0)) : md_wc(b, 13, npos) in
  acc + ((_s + _u) & 0);

effect(mmap)
fn sp_copy_u64_step(acc:int, w:int, b:int, dst:int) -> int =
  let o = w * 8 in
  acc + (buf_set_u64(b, dst + o, buf_u64(b, o)) & 0);

effect(mmap)
fn sp_sq_blk_step(acc:int, blk:int, b:int, dst:int, rate:int) -> int =
  let _c = iterate(sp_copy_u64_step, rate >> 3, acc, b, dst + blk * rate) in
  let _f = keccak_f1600(b + (_c & 0)) in
  acc + ((_c + _f) & 0);

effect(mmap)
fn sp_squeeze(b:int, dst:int, olen:int) -> int =
  let rate = md_rc(b, 12) in
  let pos = md_rc(b, 13) in
  (pos == 0 && olen >= rate && (rate & 7) == 0) ? (
    let nblk = olen / rate in
    let done = nblk * rate in
    let _b = iterate(sp_sq_blk_step, nblk, 0, b, dst, rate) in
    let rem = olen - done in
    rem == 0 ? (_b & 0) : (
      let _0 = md_wc(b + (_b & 0), 15, dst + done) in
      iterate(sp_squeeze_step, rem, _0 & 0, b)
    )
  ) : (
    let _0 = md_wc(b, 15, dst) in
    iterate(sp_squeeze_step, olen, _0 & 0, b)
  );

effect(mmap)
fn sp_copy_step(acc:int, i:int, b:int) -> int =
  let _s = md_sb(b, md_rc(b, 15) + i, md_u8(b, md_rc(b, 14) + i)) in
  acc + (_s & 0);

effect(mmap)
fn md_copy(b:int, dst:int, src:int, len:int) -> int =
  let _0 = md_wc(b, 14, src) in
  let _1 = md_wc(b, 15, dst) in
  iterate(sp_copy_step, len, (_0 + _1) & 0, b);

// ---- ZETAS[0..255] initialization (zeta = 1753 mod 8380417, bitrev8) ----
fn md_bitrev8(x:int) -> int =
  ((x & 1) << 7) | ((x & 2) << 5) | ((x & 4) << 3) | ((x & 8) << 1) |
  ((x & 16) >> 1) | ((x & 32) >> 3) | ((x & 64) >> 5) | ((x & 128) >> 7);

fn md_pow_q(base:int, e:int) -> int =
  let b0 = base % 8380417 in
  let r0 = (e & 1) != 0 ? b0 : 1 in
  let b1 = (b0 * b0) % 8380417 in
  let r1 = (e & 2) != 0 ? (r0 * b1) % 8380417 : r0 in
  let b2 = (b1 * b1) % 8380417 in
  let r2 = (e & 4) != 0 ? (r1 * b2) % 8380417 : r1 in
  let b3 = (b2 * b2) % 8380417 in
  let r3 = (e & 8) != 0 ? (r2 * b3) % 8380417 : r2 in
  let b4 = (b3 * b3) % 8380417 in
  let r4 = (e & 16) != 0 ? (r3 * b4) % 8380417 : r3 in
  let b5 = (b4 * b4) % 8380417 in
  let r5 = (e & 32) != 0 ? (r4 * b5) % 8380417 : r4 in
  let b6 = (b5 * b5) % 8380417 in
  let r6 = (e & 64) != 0 ? (r5 * b6) % 8380417 : r5 in
  let b7 = (b6 * b6) % 8380417 in
  (e & 128) != 0 ? (r6 * b7) % 8380417 : r6;

effect(mmap)
fn md_init_zeta_step(acc:int, i:int, b:int) -> int =
  let _p = md_p32(b, 2048 + i * 4, md_pow_q(1753, md_bitrev8(i))) in
  acc + (_p & 0);

effect(mmap)
fn md_init_zetas(b:int) -> int = iterate(md_init_zeta_step, 256, 0, b);

// ---- Polynomial arithmetic (each poly is 256 x 4B = 1024 B LE, u64 paired + Solinas) ----
effect(mmap)
fn poly_zero_step(acc:int, i:int, b:int) -> int =
  let _p = buf_set_u64(b, acc + i * 8, 0) & 0 in
  acc + _p;

effect(mmap)
fn poly_zero(b:int, dst:int) -> int =
  iterate(poly_zero_step, 128, dst, b) & 0;

effect(mmap)
fn poly_add_step(acc:int, i:int, b:int) -> int =
  let pa = md_rc(b, 18) in
  let pb = md_rc(b, 19) in
  let pc = md_rc(b, 20) in
  let o = i * 8 in
  let aw = buf_u64(b, pa + o) in
  let bw = buf_u64(b, pb + o) in
  let r0 = md_q_add(aw & 4294967295, bw & 4294967295) in
  let r1 = md_q_add((aw >> 32) & 4294967295, (bw >> 32) & 4294967295) in
  let _p = buf_set_u64(b, pc + o, r0 | (r1 << 32)) & 0 in
  acc + _p;

effect(mmap)
fn poly_add(b:int, dst:int, pa:int, pb:int) -> int =
  let _0 = md_wc(b, 18, pa) in
  let _1 = md_wc(b, 19, pb) in
  let _2 = md_wc(b, 20, dst) in
  iterate(poly_add_step, 128, (_0 + _1 + _2) & 0, b);

effect(mmap)
fn poly_sub_step(acc:int, i:int, b:int) -> int =
  let pa = md_rc(b, 18) in
  let pb = md_rc(b, 19) in
  let pc = md_rc(b, 20) in
  let o = i * 8 in
  let aw = buf_u64(b, pa + o) in
  let bw = buf_u64(b, pb + o) in
  let r0 = md_q_sub(aw & 4294967295, bw & 4294967295) in
  let r1 = md_q_sub((aw >> 32) & 4294967295, (bw >> 32) & 4294967295) in
  let _p = buf_set_u64(b, pc + o, r0 | (r1 << 32)) & 0 in
  acc + _p;

effect(mmap)
fn poly_sub(b:int, dst:int, pa:int, pb:int) -> int =
  let _0 = md_wc(b, 18, pa) in
  let _1 = md_wc(b, 19, pb) in
  let _2 = md_wc(b, 20, dst) in
  iterate(poly_sub_step, 128, (_0 + _1 + _2) & 0, b);

effect(mmap)
fn poly_ntt_mul_acc_step(acc:int, i:int, b:int) -> int =
  let pa = md_rc(b, 18) in
  let pb = md_rc(b, 19) in
  let pc = md_rc(b, 20) in
  let o = i * 8 in
  let aw = buf_u64(b, pa + o) in
  let bw = buf_u64(b, pb + o) in
  let cw = buf_u64(b, pc + o) in
  let r0 = md_q_add(cw & 4294967295, sol_q((aw & 4294967295) * (bw & 4294967295))) in
  let r1 = md_q_add((cw >> 32) & 4294967295, sol_q(((aw >> 32) & 4294967295) * ((bw >> 32) & 4294967295))) in
  let _p = buf_set_u64(b, pc + o, r0 | (r1 << 32)) & 0 in
  acc + _p;

effect(mmap)
fn poly_ntt_mul_acc(b:int, dst:int, pa:int, pb:int) -> int =
  let _0 = md_wc(b, 18, pa) in
  let _1 = md_wc(b, 19, pb) in
  let _2 = md_wc(b, 20, dst) in
  iterate(poly_ntt_mul_acc_step, 128, (_0 + _1 + _2) & 0, b);

effect(mmap)
fn poly_ntt_mul_step(acc:int, i:int, b:int) -> int =
  let pa = md_rc(b, 18) in
  let pb = md_rc(b, 19) in
  let pc = md_rc(b, 20) in
  let o = i * 8 in
  let aw = buf_u64(b, pa + o) in
  let bw = buf_u64(b, pb + o) in
  let r0 = sol_q((aw & 4294967295) * (bw & 4294967295)) in
  let r1 = sol_q(((aw >> 32) & 4294967295) * ((bw >> 32) & 4294967295)) in
  let _p = buf_set_u64(b, pc + o, r0 | (r1 << 32)) & 0 in
  acc + _p;

effect(mmap)
fn poly_ntt_mul(b:int, dst:int, pa:int, pb:int) -> int =
  let _0 = md_wc(b, 18, pa) in
  let _1 = md_wc(b, 19, pb) in
  let _2 = md_wc(b, 20, dst) in
  iterate(poly_ntt_mul_step, 128, (_0 + _1 + _2) & 0, b);

// NTT forward (Cooley-Tukey, 8 stages, packed meta + 2x u64 butterflies)
effect(mmap)
fn ntt_bf2_step(acc:int, p_off:int, b:int) -> int =
  let pa = acc & 262143 in
  let start = (acc >> 18) & 255 in
  let width = (acc >> 26) & 255 in
  let z = (acc >> 34) & 8388607 in
  let o0 = pa + (start + p_off * 2) * 4 in
  let o1 = o0 + width * 4 in
  let uw = buf_u64(b, o0) in
  let vw = buf_u64(b, o1) in
  let u0 = uw & 4294967295 in
  let u1 = (uw >> 32) & 4294967295 in
  let t0 = sol_q(z * (vw & 4294967295)) in
  let t1 = sol_q(z * ((vw >> 32) & 4294967295)) in
  let _0 = buf_set_u64(b, o0, md_q_add(u0, t0) | (md_q_add(u1, t1) << 32)) & 0 in
  let _1 = buf_set_u64(b, o1, md_q_sub(u0, t0) | (md_q_sub(u1, t1) << 32)) & 0 in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn ntt_grp_step(acc:int, grp:int, b:int) -> int =
  let pa = md_rc(b, 18) in
  let stage = md_rc(b, 21) in
  let width = 128 >> stage in
  let z = md_g32(b, 2048 + ((1 << stage) + grp) * 4) in
  let meta = pa | ((2 * width * grp) << 18) | (width << 26) | (z << 34) in
  let _r = iterate(ntt_bf2_step, width >> 1, meta, b) in
  acc + (_r & 0);

effect(mmap)
fn ntt_stage_step(acc:int, stage:int, b:int) -> int =
  let _w = md_wc(b, 21, stage) in
  iterate(ntt_grp_step, 1 << stage, acc + (_w & 0), b);

effect(mmap)
fn ntt_bf1_step(acc:int, grp:int, b:int) -> int =
  let pa = acc in
  let z = md_g32(b, 2048 + (128 + grp) * 4) in
  let o = pa + grp * 8 in
  let w = buf_u64(b, o) in
  let u = w & 4294967295 in
  let t = sol_q(z * ((w >> 32) & 4294967295)) in
  let _0 = buf_set_u64(b, o, md_q_add(u, t) | (md_q_sub(u, t) << 32)) & 0 in
  acc + _0;

effect(mmap)
fn poly_ntt(b:int, dst:int, src:int) -> int =
  let _c = dst == src ? 0 : md_copy(b, dst, src, 1024) in
  let _0 = md_wc(b, 18, dst) in
  let _1 = iterate(ntt_stage_step, 7, (_c + _0) & 0, b) in
  iterate(ntt_bf1_step, 128, dst, b) & 0;

// NTT inverse (Gentleman-Sande, 8 stages, packed meta + 2x u64 butterflies + N_INV=8347681)
effect(mmap)
fn intt_bf1_step(acc:int, grp:int, b:int) -> int =
  let pa = acc in
  let z = md_g32(b, 2048 + (255 - grp) * 4) in
  let o = pa + grp * 8 in
  let w = buf_u64(b, o) in
  let u = w & 4294967295 in
  let v = (w >> 32) & 4294967295 in
  let _0 = buf_set_u64(b, o, md_q_add(u, v) | (sol_q(z * md_q_sub(v, u)) << 32)) & 0 in
  acc + _0;

effect(mmap)
fn intt_bf2_step(acc:int, p_off:int, b:int) -> int =
  let pa = acc & 262143 in
  let start = (acc >> 18) & 255 in
  let width = (acc >> 26) & 255 in
  let z = (acc >> 34) & 8388607 in
  let o0 = pa + (start + p_off * 2) * 4 in
  let o1 = o0 + width * 4 in
  let uw = buf_u64(b, o0) in
  let vw = buf_u64(b, o1) in
  let u0 = uw & 4294967295 in
  let u1 = (uw >> 32) & 4294967295 in
  let v0 = vw & 4294967295 in
  let v1 = (vw >> 32) & 4294967295 in
  let d0 = sol_q(z * md_q_sub(v0, u0)) in
  let d1 = sol_q(z * md_q_sub(v1, u1)) in
  let _0 = buf_set_u64(b, o0, md_q_add(u0, v0) | (md_q_add(u1, v1) << 32)) & 0 in
  let _1 = buf_set_u64(b, o1, d0 | (d1 << 32)) & 0 in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn intt_grp_step(acc:int, grp:int, b:int) -> int =
  let pa = md_rc(b, 18) in
  let stage = md_rc(b, 21) in
  let width = 1 << stage in
  let zi = (256 >> stage) - 1 - grp in
  let z = md_g32(b, 2048 + zi * 4) in
  let meta = pa | ((2 * width * grp) << 18) | (width << 26) | (z << 34) in
  let _r = iterate(intt_bf2_step, width >> 1, meta, b) in
  acc + (_r & 0);

effect(mmap)
fn intt_stage_step(acc:int, s:int, b:int) -> int =
  let _w = md_wc(b, 21, s + 1) in
  iterate(intt_grp_step, 64 >> s, acc + (_w & 0), b);

effect(mmap)
fn intt_scale_step(acc:int, i:int, b:int) -> int =
  let o = acc + i * 8 in
  let w = buf_u64(b, o) in
  let c0 = sol_q((w & 4294967295) * 8347681) in
  let c1 = sol_q(((w >> 32) & 4294967295) * 8347681) in
  let _p = buf_set_u64(b, o, c0 | (c1 << 32)) & 0 in
  acc + _p;

effect(mmap)
fn poly_intt(b:int, dst:int, src:int) -> int =
  let _c = dst == src ? 0 : md_copy(b, dst, src, 1024) in
  let _0 = md_wc(b, 18, dst) in
  let _1 = iterate(intt_bf1_step, 128, dst, b) in
  let _2 = iterate(intt_stage_step, 7, (_c + _0 + _1) & 0, b) in
  iterate(intt_scale_step, 128, dst, b) & 0;

// ---- Rounding / Decomposition / Hints (gamma2 = 261888 for ML-DSA-65/87) ----
fn md_p2r_r0(r:int) -> int =
  let t = r & 8191 in
  t > 4096 ? t - 8192 : t;

fn md_p2r_r1(r:int) -> int = (r - md_p2r_r0(r)) >> 13;

fn md_decomp_r0(r:int) -> int =
  let a = 523776 in
  let r0 = r % a in
  let s0 = r0 > 261888 ? r0 - a : r0 in
  (r - s0) == 8380416 ? (s0 - 1) : s0;

fn md_decomp_r1(r:int) -> int =
  let a = 523776 in
  let r0 = r % a in
  let s0 = r0 > 261888 ? r0 - a : r0 in
  (r - s0) == 8380416 ? 0 : (r - s0) / a;

fn md_make_hint(z:int, r:int) -> int =
  md_decomp_r1(r) != md_decomp_r1(md_q_add(r, z)) ? 1 : 0;

fn md_use_hint(h:int, r:int) -> int =
  let r1 = md_decomp_r1(r) in
  let r0 = md_decomp_r0(r) in
  h == 0 ? r1 :
  r0 > 0 ? (r1 == 15 ? 0 : r1 + 1) :
  (r1 == 0 ? 15 : r1 - 1);

// ---- Bit packing / unpacking (LSB-first, arbitrary bit width) ----
// ctrl: 35=pack_bits, 36=pack_bound, 37=pack_src, 38=pack_dst
effect(mmap)
fn md_put_bits_step(acc:int, bi:int, b:int) -> int =
  let val = md_rc(b, 41) in
  let dst = md_rc(b, 38) in
  let bpos = md_rc(b, 40) + bi in
  let boff = dst + (bpos >> 3) in
  let bsh = bpos & 7 in
  let bit = (val >> bi) & 1 in
  let _s = bit != 0 ? md_sb(b, boff, md_u8(b, boff) | (1 << bsh)) : 0 in
  acc + (_s & 0);

effect(mmap)
fn md_pack_coeff_step(acc:int, i:int, b:int) -> int =
  let bits = md_rc(b, 35) in
  let src = md_rc(b, 37) in
  let mode = md_rc(b, 36) in
  let c = md_g32(b, src + i * 4) in
  let v = mode == 0 ? c :
          mode == 1 ? (md_rc(b, 3) - md_center(c)) :
          mode == 2 ? (4096 - md_center(c)) :
          (524288 - md_center(c)) in
  let _0 = md_wc(b, 40, i * bits) in
  let _1 = md_wc(b, 41, v) in
  iterate(md_put_bits_step, bits, acc + ((_0 + _1) & 0), b);

// mode: 0=raw unsigned, 1=eta-center, 2=4096-center, 3=524288-center
effect(mmap)
fn md_bitpack(b:int, dst:int, src:int, bits:int, mode:int) -> int =
  let nbytes = bits * 32 in
  let z = iterate(md_zero_step, nbytes, 0, b + dst) in
  let _0 = md_wc(b, 35, bits) in
  let _1 = md_wc(b, 36, mode) in
  let _2 = md_wc(b, 37, src) in
  let _3 = md_wc(b, 38, dst) in
  iterate(md_pack_coeff_step, 256, z + ((_0 + _1 + _2 + _3) & 0), b);

effect(mmap)
fn md_get_bits_step(acc:int, bi:int, b:int) -> int =
  let src = md_rc(b, 37) in
  let bpos = md_rc(b, 40) + bi in
  let bit = (md_u8(b, src + (bpos >> 3)) >> (bpos & 7)) & 1 in
  acc | (bit << bi);

effect(mmap)
fn md_unpack_coeff_step(acc:int, i:int, b:int) -> int =
  let bits = md_rc(b, 35) in
  let mode = md_rc(b, 36) in
  let dst = md_rc(b, 38) in
  let _0 = md_wc(b, 40, i * bits) in
  let raw = iterate(md_get_bits_step, bits, _0 & 0, b) in
  let v = mode == 0 ? raw :
          mode == 1 ? md_q_mod(md_rc(b, 3) - raw) :
          mode == 2 ? md_q_mod(4096 - raw) :
          md_q_mod(524288 - raw) in
  let _p = md_p32(b, dst + i * 4, v) in
  acc + (_p & 0);

effect(mmap)
fn md_bitunpack(b:int, dst:int, src:int, bits:int, mode:int) -> int =
  let _0 = md_wc(b, 35, bits) in
  let _1 = md_wc(b, 36, mode) in
  let _2 = md_wc(b, 37, src) in
  let _3 = md_wc(b, 38, dst) in
  iterate(md_unpack_coeff_step, 256, (_0 + _1 + _2 + _3) & 0, b);

// ---- Samplers ----
// ctrl: 25=rej_count, 26=rej_idx, 27=rej_done
effect(mmap)
fn rej_ntt_step(acc:int, _step:int, b:int) -> int =
  let cnt = md_rc(b, 25) in
  cnt >= 256 ? acc :
  (let idx = md_rc(b, 26) in
   let val = md_u8(b, 172032 + idx) | (md_u8(b, 172032 + idx + 1) << 8) | ((md_u8(b, 172032 + idx + 2) & 127) << 16) in
   let _ni = md_wc(b, 26, idx + 3) in
   val < 8380417 ?
     (let _p = md_p32(b, md_rc(b, 20) + cnt * 4, val) in
      let _nc = md_wc(b, 25, cnt + 1) in
      acc + ((_ni + _p + _nc) & 0)) :
     (acc + (_ni & 0)));

effect(mmap)
fn rej_ntt_poly(b:int, dst:int, rho_off:int, j:int, row:int) -> int =
  let _0 = sp_init(b, 168, 31) in
  let _1 = sp_absorb(b, rho_off, 32) in
  let _2 = sp_absorb_byte(b, j) in
  let _3 = sp_absorb_byte(b, row) in
  let _4 = sp_finalize(b) in
  let _5 = sp_squeeze(b, 172032, 1024) in
  let _6 = md_wc(b, 20, dst) in
  let _7 = md_wc(b, 25, 0) in
  let _8 = md_wc(b, 26, 0) in
  iterate(rej_ntt_step, 340, (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0, b);

effect(mmap)
fn rej_try_nib(b:int, nib:int) -> int =
  let cnt = md_rc(b, 25) in
  let eta = md_rc(b, 3) in
  cnt >= 256 ? 0 :
  eta == 4 ?
    (nib < 9 ?
      (let _p = md_p32(b, md_rc(b, 20) + cnt * 4, md_q_mod(4 - nib)) in
       let _c = md_wc(b, 25, cnt + 1) in (_p + _c) & 0) : 0) :
    (nib < 15 ?
      (let _p = md_p32(b, md_rc(b, 20) + cnt * 4, md_q_mod(2 - (nib % 5))) in
       let _c = md_wc(b, 25, cnt + 1) in (_p + _c) & 0) : 0);

effect(mmap)
fn rej_bounded_step(acc:int, _step:int, b:int) -> int =
  let cnt = md_rc(b, 25) in
  cnt >= 256 ? acc :
  (let idx = md_rc(b, 26) in
   let z = md_u8(b, 172032 + idx) in
   let _ni = md_wc(b, 26, idx + 1) in
   let _a = rej_try_nib(b, z & 15) in
   let _c = rej_try_nib(b, z >> 4) in
   acc + ((_ni + _a + _c) & 0));

effect(mmap)
fn rej_bounded_poly(b:int, dst:int, seed_off:int, nonce:int) -> int =
  let _0 = sp_init(b, 136, 31) in
  let _1 = sp_absorb(b, seed_off, 64) in
  let _2 = sp_absorb_byte(b, nonce & 255) in
  let _3 = sp_absorb_byte(b, (nonce >> 8) & 255) in
  let _4 = sp_finalize(b) in
  let _5 = sp_squeeze(b, 172032, 1024) in
  let _6 = md_wc(b, 20, dst) in
  let _7 = md_wc(b, 25, 0) in
  let _8 = md_wc(b, 26, 0) in
  iterate(rej_bounded_step, 1024, (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0, b);

// SampleInBall(c_tilde) -> poly_c at 22528
// ctrl: 44=sign_lo, 45=sign_hi, 46=ball_i, 47=ball_done
effect(mmap)
fn ball_inner_step(acc:int, _s:int, b:int) -> int =
  md_rc(b, 47) != 0 ? acc :
  (let idx = md_rc(b, 26) in
   let j = md_u8(b, 172032 + idx) in
   let _ni = md_wc(b, 26, idx + 1) in
   let i = md_rc(b, 46) in
   j <= i ?
     (let _j = md_wc(b, 29, j) in let _d = md_wc(b, 47, 1) in acc + ((_ni + _j + _d) & 0)) :
     (acc + (_ni & 0)));

effect(mmap)
fn ball_outer_step(acc:int, step:int, b:int) -> int =
  let tau = md_rc(b, 4) in
  let i = 256 - tau + step in
  let _0 = md_wc(b, 46, i) in
  let _1 = md_wc(b, 47, 0) in
  let _2 = iterate(ball_inner_step, 64, (_0 + _1) & 0, b) in
  let j = md_rc(b, 29) in
  let _3 = md_p32(b, 22528 + i * 4, md_g32(b, 22528 + j * 4)) in
  let sbit = md_rc(b, 44) & 1 in
  let _4 = md_p32(b, 22528 + j * 4, sbit == 0 ? 1 : 8380416) in
  let nlo = md_shr32(md_rc(b, 44), 1) | ((md_rc(b, 45) & 1) << 31) in
  let nhi = md_shr32(md_rc(b, 45), 1) in
  let _5 = md_wc(b, 44, nlo) in
  let _6 = md_wc(b, 45, nhi) in
  acc + ((_2 + _3 + _4 + _5 + _6) & 0);

effect(mmap)
fn sample_in_ball(b:int, c_tilde_off:int) -> int =
  let tau = md_rc(b, 4) in
  let c_len = md_rc(b, 7) in
  let _0 = poly_zero(b, 22528) in
  let _1 = sp_init(b, 136, 31) in
  let _2 = sp_absorb(b, c_tilde_off, c_len) in
  let _3 = sp_finalize(b) in
  let _4 = sp_squeeze(b, 172032, 512) in
  let _5 = md_wc(b, 44, md_g32(b, 172032)) in
  let _6 = md_wc(b, 45, md_g32(b, 172036)) in
  let _7 = md_wc(b, 26, 8) in
  iterate(ball_outer_step, tau, (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0, b);

// ---- Parameter setup ----
effect(mmap)
fn md_set_params(b:int, pset:int) -> int =
  let is87 = pset == 87 ? 1 : 0 in
  let k = is87 != 0 ? 8 : 6 in
  let l = is87 != 0 ? 7 : 5 in
  let eta = is87 != 0 ? 2 : 4 in
  let tau = is87 != 0 ? 60 : 49 in
  let eb = is87 != 0 ? 3 : 4 in
  let omega = is87 != 0 ? 75 : 55 in
  let clen = is87 != 0 ? 64 : 48 in
  let _0 = md_wc(b, 0, pset) in
  let _1 = md_wc(b, 1, k) in
  let _2 = md_wc(b, 2, l) in
  let _3 = md_wc(b, 3, eta) in
  let _4 = md_wc(b, 4, tau) in
  let _5 = md_wc(b, 5, eta * tau) in
  let _6 = md_wc(b, 6, omega) in
  let _7 = md_wc(b, 7, clen) in
  let _8 = md_wc(b, 8, eb) in
  let _9 = md_wc(b, 9, 32 + 320 * k) in
  let _10 = md_wc(b, 10, 128 + 32 * eb * (l + k) + 416 * k) in
  let _11 = md_wc(b, 11, clen + 640 * l + omega + k) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

// ---- ExpandA (k x l matrix at 114688) ----
effect(mmap)
fn exp_a_col_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let l = md_rc(b, 2) in
  let dst = 114688 + (row * l + j) * 1024 in
  let _r = rej_ntt_poly(b, dst, 3168, j, row) in
  acc + (_r & 0);

effect(mmap)
fn exp_a_row_step(acc:int, row:int, b:int) -> int =
  let l = md_rc(b, 2) in
  let _w = md_wc(b, 28, row) in
  iterate(exp_a_col_step, l, acc + (_w & 0), b);

effect(mmap)
fn expand_a(b:int) -> int = iterate(exp_a_row_step, md_rc(b, 1), 0, b);

// ---- KeyGen_internal (xi at 3072 -> pk at 6144, sk at 9216) ----
effect(mmap)
fn kg_s1_step(acc:int, r:int, b:int) -> int =
  let dst = 24576 + r * 1024 in
  let _0 = rej_bounded_poly(b, dst, 3200, r) in
  let _1 = md_bitpack(b, 9216 + 128 + r * 32 * md_rc(b, 8), dst, md_rc(b, 8), 1) in
  let _2 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1 + _2) & 0);

effect(mmap)
fn kg_s2_step(acc:int, r:int, b:int) -> int =
  let l = md_rc(b, 2) in
  let dst = 32768 + r * 1024 in
  let _0 = rej_bounded_poly(b, dst, 3200, l + r) in
  let _1 = md_bitpack(b, 9216 + 128 + (l + r) * 32 * md_rc(b, 8), dst, md_rc(b, 8), 1) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn kg_dot_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let l = md_rc(b, 2) in
  let _m = poly_ntt_mul_acc(b, 20480, 114688 + (row * l + j) * 1024, 24576 + j * 1024) in
  acc + (_m & 0);

effect(mmap)
fn kg_p2r_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let c = md_g32(b, 40960 + row * 1024 + j * 4) in
  let _1 = md_p32(b, 57344 + row * 1024 + j * 4, md_p2r_r1(c)) in
  let _0 = md_p32(b, 49152 + row * 1024 + j * 4, md_q_mod(md_p2r_r0(c))) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn kg_t_row_step(acc:int, row:int, b:int) -> int =
  let k = md_rc(b, 1) in
  let l = md_rc(b, 2) in
  let eb = md_rc(b, 8) in
  let _0 = md_wc(b, 28, row) in
  let _1 = poly_zero(b, 20480) in
  let _2 = iterate(kg_dot_step, l, 0, b) in
  let _3 = poly_intt(b, 20480, 20480) in
  let _4 = poly_add(b, 40960 + row * 1024, 20480, 32768 + row * 1024) in
  let _5 = iterate(kg_p2r_step, 256, 0, b) in
  let _6 = md_bitpack(b, 6144 + 32 + row * 320, 57344 + row * 1024, 10, 0) in
  let _7 = md_bitpack(b, 9216 + 128 + (l + k) * 32 * eb + row * 416, 49152 + row * 1024, 13, 2) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

effect(mmap)
fn mldsa_keygen(b:int) -> int =
  let k = md_rc(b, 1) in
  let l = md_rc(b, 2) in
  let _0 = sp_init(b, 136, 31) in
  let _1 = sp_absorb(b, 3072, 32) in
  let _2 = sp_absorb_byte(b, k) in
  let _3 = sp_absorb_byte(b, l) in
  let _4 = sp_finalize(b) in
  let _5 = sp_squeeze(b, 3168, 128) in
  let _6 = expand_a(b) in
  let _7 = iterate(kg_s1_step, l, 0, b) in
  let _8 = iterate(kg_s2_step, k, 0, b) in
  let _9 = iterate(kg_t_row_step, k, 0, b) in
  let _10 = md_copy(b, 6144, 3168, 32) in
  let _11 = md_copy(b, 9216, 3168, 32) in
  let _12 = md_copy(b, 9248, 3264, 32) in
  let _13 = sp_init(b, 136, 31) in
  let _14 = sp_absorb(b, 6144, md_rc(b, 9)) in
  let _15 = sp_finalize(b) in
  let _16 = sp_squeeze(b, 9280, 64) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16) & 0;

// ---- Sign_internal (sk at 9216, rnd at 3104, msg_p[5] at 3136 -> sig at 14336) ----
effect(mmap)
fn sg_unp_s1_step(acc:int, r:int, b:int) -> int =
  let eb = md_rc(b, 8) in
  let dst = 24576 + r * 1024 in
  let _0 = md_bitunpack(b, dst, 9216 + 128 + r * 32 * eb, eb, 1) in
  let _1 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn sg_unp_s2_step(acc:int, r:int, b:int) -> int =
  let l = md_rc(b, 2) in
  let eb = md_rc(b, 8) in
  let dst = 32768 + r * 1024 in
  let _0 = md_bitunpack(b, dst, 9216 + 128 + (l + r) * 32 * eb, eb, 1) in
  let _1 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn sg_unp_t0_step(acc:int, r:int, b:int) -> int =
  let l = md_rc(b, 2) in
  let k = md_rc(b, 1) in
  let eb = md_rc(b, 8) in
  let dst = 49152 + r * 1024 in
  let _0 = md_bitunpack(b, dst, 9216 + 128 + (l + k) * 32 * eb + r * 416, 13, 2) in
  let _1 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn sg_mask_step(acc:int, r:int, b:int) -> int =
  let nonce = md_rc(b, 30) + r in
  let _0 = sp_init(b, 136, 31) in
  let _1 = sp_absorb(b, 3424, 64) in
  let _2 = sp_absorb_byte(b, nonce & 255) in
  let _3 = sp_absorb_byte(b, (nonce >> 8) & 255) in
  let _4 = sp_finalize(b) in
  let _5 = sp_squeeze(b, 172032, 640) in
  let _6 = md_bitunpack(b, 65536 + r * 1024, 172032, 20, 3) in
  let _7 = poly_ntt(b, 40960 + r * 1024, 65536 + r * 1024) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

effect(mmap)
fn sg_w_dot_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let l = md_rc(b, 2) in
  let _m = poly_ntt_mul_acc(b, 20480, 114688 + (row * l + j) * 1024, 40960 + j * 1024) in
  acc + (_m & 0);

effect(mmap)
fn sg_w1_pack_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let _p = md_p32(b, 21504 + j * 4, md_decomp_r1(md_g32(b, 73728 + row * 1024 + j * 4))) in
  acc + (_p & 0);

effect(mmap)
fn sg_w_row_step(acc:int, row:int, b:int) -> int =
  let l = md_rc(b, 2) in
  let _0 = md_wc(b, 28, row) in
  let _1 = poly_zero(b, 20480) in
  let _2 = iterate(sg_w_dot_step, l, 0, b) in
  let _3 = poly_intt(b, 73728 + row * 1024, 20480) in
  let _4 = iterate(sg_w1_pack_step, 256, 0, b) in
  let _5 = md_bitpack(b, 4096 + row * 128, 21504, 4, 0) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

effect(mmap)
fn poly_norm_step(acc:int, j:int, b:int) -> int =
  let v = md_abs_c(md_g32(b, md_rc(b, 18) + j * 4)) in
  v > acc ? v : acc;

effect(mmap)
fn poly_inf_norm(b:int, pa:int) -> int =
  let _0 = md_wc(b, 18, pa) in
  iterate(poly_norm_step, 256, _0 & 0, b);

effect(mmap)
fn sg_z_step(acc:int, r:int, b:int) -> int =
  let _0 = poly_ntt_mul(b, 20480, 22528, 24576 + r * 1024) in
  let _1 = poly_intt(b, 20480, 20480) in
  let _2 = poly_add(b, 81920 + r * 1024, 65536 + r * 1024, 20480) in
  let n = poly_inf_norm(b, 81920 + r * 1024) in
  let mx = md_rc(b, 33) in
  let _3 = n > mx ? md_wc(b, 33, n) : 0 in
  acc + ((_0 + _1 + _2 + _3) & 0);

effect(mmap)
fn sg_r0_norm_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let diff = md_q_sub(md_g32(b, 73728 + row * 1024 + j * 4), md_g32(b, 98304 + row * 1024 + j * 4)) in
  let v = md_iabs(md_decomp_r0(diff)) in
  v > acc ? v : acc;

effect(mmap)
fn sg_cs2_step(acc:int, r:int, b:int) -> int =
  let _0 = md_wc(b, 28, r) in
  let _1 = poly_ntt_mul(b, 20480, 22528, 32768 + r * 1024) in
  let _2 = poly_intt(b, 98304 + r * 1024, 20480) in
  let n = iterate(sg_r0_norm_step, 256, 0, b) in
  let mx = md_rc(b, 33) in
  let _3 = n > mx ? md_wc(b, 33, n) : 0 in
  acc + ((_0 + _1 + _2 + _3) & 0);

effect(mmap)
fn sg_ct0_step(acc:int, r:int, b:int) -> int =
  let _0 = poly_ntt_mul(b, 20480, 22528, 49152 + r * 1024) in
  let _1 = poly_intt(b, 106496 + r * 1024, 20480) in
  let n = poly_inf_norm(b, 106496 + r * 1024) in
  let mx = md_rc(b, 33) in
  let _2 = n > mx ? md_wc(b, 33, n) : 0 in
  acc + ((_0 + _1 + _2) & 0);

effect(mmap)
fn sg_hint_coeff_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let o = row * 1024 + j * 4 in
  let ct0 = md_g32(b, 106496 + o) in
  let neg_ct0 = ct0 == 0 ? 0 : 8380417 - ct0 in
  let rr = md_q_add(md_q_sub(md_g32(b, 73728 + o), md_g32(b, 98304 + o)), ct0) in
  let h = md_make_hint(neg_ct0, rr) in
  let _p = md_p32(b, 90112 + o, h) in
  acc + h + (_p & 0);

effect(mmap)
fn sg_hint_row_step(acc:int, r:int, b:int) -> int =
  let _w = md_wc(b, 28, r) in
  iterate(sg_hint_coeff_step, 256, acc + (_w & 0), b);

effect(mmap)
fn sg_enc_z_step(acc:int, r:int, b:int) -> int =
  let clen = md_rc(b, 7) in
  let _p = md_bitpack(b, 14336 + clen + r * 640, 81920 + r * 1024, 20, 3) in
  acc + (_p & 0);

effect(mmap)
fn sg_enc_h_coeff_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let h = md_g32(b, 90112 + row * 1024 + j * 4) in
  let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in
  let idx = md_rc(b, 34) in
  h != 0 ?
    (let _s = md_sb(b, hbase + idx, j) in let _w = md_wc(b, 34, idx + 1) in acc + ((_s + _w) & 0)) :
    acc;

effect(mmap)
fn sg_enc_h_row_step(acc:int, r:int, b:int) -> int =
  let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in
  let _w = md_wc(b, 28, r) in
  let _a = iterate(sg_enc_h_coeff_step, 256, _w & 0, b) in
  let _s = md_sb(b, hbase + md_rc(b, 6) + r, md_rc(b, 34)) in
  acc + ((_a + _s) & 0);

effect(mmap)
fn sg_encode_sig(b:int) -> int =
  let k = md_rc(b, 1) in
  let l = md_rc(b, 2) in
  let omega = md_rc(b, 6) in
  let clen = md_rc(b, 7) in
  let hbase = 14336 + clen + 640 * l in
  let _0 = md_copy(b, 14336, 3488, clen) in
  let _1 = iterate(sg_enc_z_step, l, 0, b) in
  let _2 = iterate(md_zero_step, omega + k, 0, b + hbase) in
  let _3 = md_wc(b, 34, 0) in
  let _4 = iterate(sg_enc_h_row_step, k, 0, b) in
  (_0 + _1 + _2 + _3 + _4) & 0;

effect(mmap)
fn sg_attempt_body(b:int) -> int =
  let k = md_rc(b, 1) in
  let l = md_rc(b, 2) in
  let beta = md_rc(b, 5) in
  let omega = md_rc(b, 6) in
  let clen = md_rc(b, 7) in
  let _0 = iterate(sg_mask_step, l, 0, b) in
  let _1 = md_wc(b, 30, md_rc(b, 30) + l) in
  let _2 = iterate(sg_w_row_step, k, 0, b) in
  let _3 = sp_init(b, 136, 31) in
  let _4 = sp_absorb(b, 3360, 64) in
  let _5 = sp_absorb(b, 4096, k * 128) in
  let _6 = sp_finalize(b) in
  let _7 = sp_squeeze(b, 3488, clen) in
  let _8 = sample_in_ball(b, 3488) in
  let _9 = poly_ntt(b, 22528, 22528) in
  let _nz = md_wc(b, 33, 0) in
  let _10 = iterate(sg_z_step, l, 0, b) in
  md_rc(b, 33) >= 524288 - beta ? 0 :
  (let _nr = md_wc(b, 33, 0) in
   let _11 = iterate(sg_cs2_step, k, 0, b) in
   md_rc(b, 33) >= 261888 - beta ? 0 :
   (let _nc = md_wc(b, 33, 0) in
    let _12 = iterate(sg_ct0_step, k, 0, b) in
    md_rc(b, 33) >= 261888 ? 0 :
    (let hsum = iterate(sg_hint_row_step, k, 0, b) in
     hsum > omega ? 0 :
     (let _es = sg_encode_sig(b) in
      let _ok = md_wc(b, 31, 1) in
      (_es + _ok) & 0))));

effect(mmap)
fn sg_try_step(acc:int, _it:int, b:int) -> int =
  md_rc(b, 31) != 0 ? acc : (acc + (sg_attempt_body(b) & 0));

effect(mmap)
fn mldsa_sign(b:int) -> int =
  let k = md_rc(b, 1) in
  let l = md_rc(b, 2) in
  let _0 = md_copy(b, 3168, 9216, 32) in
  let _1 = md_copy(b, 3264, 9248, 32) in
  let _2 = md_copy(b, 3296, 9280, 64) in
  let _3 = iterate(sg_unp_s1_step, l, 0, b) in
  let _4 = iterate(sg_unp_s2_step, k, 0, b) in
  let _5 = iterate(sg_unp_t0_step, k, 0, b) in
  let _6 = expand_a(b) in
  let _7 = sp_init(b, 136, 31) in
  let _8 = sp_absorb(b, 3296, 64) in
  let _9 = sp_absorb(b, 3136, 5) in
  let _10 = sp_finalize(b) in
  let _11 = sp_squeeze(b, 3360, 64) in
  let _12 = sp_init(b, 136, 31) in
  let _13 = sp_absorb(b, 3264, 32) in
  let _14 = sp_absorb(b, 3104, 32) in
  let _15 = sp_absorb(b, 3360, 64) in
  let _16 = sp_finalize(b) in
  let _17 = sp_squeeze(b, 3424, 64) in
  let _18 = md_wc(b, 30, 0) in
  let _19 = md_wc(b, 31, 0) in
  iterate(sg_try_step, 64, 0, b);

// ---- Verify_internal (pk at 6144, msg_p[5] at 3136, sig at 14336) ----
effect(mmap)
fn vf_unp_t1_step(acc:int, r:int, b:int) -> int =
  let _0 = md_bitunpack(b, 57344 + r * 1024, 6144 + 32 + r * 320, 10, 0) in
  acc + (_0 & 0);

effect(mmap)
fn vf_unp_z_step(acc:int, r:int, b:int) -> int =
  let clen = md_rc(b, 7) in
  let dst = 81920 + r * 1024 in
  let _0 = md_bitunpack(b, dst, 14336 + clen + r * 640, 20, 3) in
  let n = poly_inf_norm(b, dst) in
  let mx = md_rc(b, 33) in
  let _1 = n > mx ? md_wc(b, 33, n) : 0 in
  let _2 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1 + _2) & 0);

effect(mmap)
fn vf_h_set_step(acc:int, p:int, b:int) -> int =
  let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in
  let idx = md_rc(b, 34) + p in
  let prev = p > 0 ? md_u8(b, hbase + idx - 1) : -1 in
  let cur = md_u8(b, hbase + idx) in
  cur <= prev ? md_wc(b, 32, 0) :
  (let _p = md_p32(b, 90112 + md_rc(b, 28) * 1024 + cur * 4, 1) in acc + (_p & 0));

effect(mmap)
fn vf_dec_h_row_step(acc:int, r:int, b:int) -> int =
  let omega = md_rc(b, 6) in
  let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in
  let _z = poly_zero(b, 90112 + r * 1024) in
  let idx = md_rc(b, 34) in
  let limit = md_u8(b, hbase + omega + r) in
  limit < idx || limit > omega ? md_wc(b, 32, 0) :
  (let _0 = md_wc(b, 28, r) in
   let _1 = iterate(vf_h_set_step, limit - idx, 0, b) in
   let _2 = md_wc(b, 34, limit) in
   acc + ((_z + _0 + _1 + _2) & 0));

effect(mmap)
fn vf_h_tail_step(acc:int, p:int, b:int) -> int =
  let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in
  let idx = md_rc(b, 34) + p in
  md_u8(b, hbase + idx) != 0 ? md_wc(b, 32, 0) : acc;

effect(mmap)
fn vf_az_dot_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let l = md_rc(b, 2) in
  let _m = poly_ntt_mul_acc(b, 20480, 114688 + (row * l + j) * 1024, 81920 + j * 1024) in
  acc + (_m & 0);

effect(mmap)
fn vf_t1_shift_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let _p = md_p32(b, 21504 + j * 4, md_g32(b, 57344 + row * 1024 + j * 4) << 13) in
  acc + (_p & 0);

effect(mmap)
fn vf_use_hint_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let h = md_g32(b, 90112 + row * 1024 + j * 4) in
  let wp = md_g32(b, 20480 + j * 4) in
  let _p = md_p32(b, 21504 + j * 4, md_use_hint(h, wp)) in
  acc + (_p & 0);

effect(mmap)
fn vf_row_step(acc:int, row:int, b:int) -> int =
  let l = md_rc(b, 2) in
  let _0 = md_wc(b, 28, row) in
  let _1 = poly_zero(b, 20480) in
  let _2 = iterate(vf_az_dot_step, l, 0, b) in
  let _3 = iterate(vf_t1_shift_step, 256, 0, b) in
  let _4 = poly_ntt(b, 21504, 21504) in
  let _5 = poly_ntt_mul(b, 21504, 22528, 21504) in
  let _6 = poly_sub(b, 20480, 20480, 21504) in
  let _7 = poly_intt(b, 20480, 20480) in
  let _8 = iterate(vf_use_hint_step, 256, 0, b) in
  let _9 = md_bitpack(b, 4096 + row * 128, 21504, 4, 0) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

effect(mmap)
fn vf_cmp_c_step(acc:int, i:int, b:int) -> int =
  acc | (md_u8(b, 14336 + i) ^ md_u8(b, 3552 + i));

effect(mmap)
fn mldsa_verify(b:int) -> int =
  let k = md_rc(b, 1) in
  let l = md_rc(b, 2) in
  let beta = md_rc(b, 5) in
  let omega = md_rc(b, 6) in
  let clen = md_rc(b, 7) in
  let _0 = md_copy(b, 3168, 6144, 32) in
  let _1 = iterate(vf_unp_t1_step, k, 0, b) in
  let _nz = md_wc(b, 33, 0) in
  let _2 = iterate(vf_unp_z_step, l, 0, b) in
  md_rc(b, 33) >= 524288 - beta ? 0 :
  (let _h0 = md_wc(b, 32, 1) in
   let _h1 = md_wc(b, 34, 0) in
   let _3 = iterate(vf_dec_h_row_step, k, 0, b) in
   let _4 = iterate(vf_h_tail_step, omega - md_rc(b, 34), 0, b) in
   md_rc(b, 32) == 0 ? 0 :
   (let _5 = expand_a(b) in
    let _6 = sp_init(b, 136, 31) in
    let _7 = sp_absorb(b, 6144, md_rc(b, 9)) in
    let _8 = sp_finalize(b) in
    let _9 = sp_squeeze(b, 3296, 64) in
    let _10 = sp_init(b, 136, 31) in
    let _11 = sp_absorb(b, 3296, 64) in
    let _12 = sp_absorb(b, 3136, 5) in
    let _13 = sp_finalize(b) in
    let _14 = sp_squeeze(b, 3360, 64) in
    let _15 = sample_in_ball(b, 14336) in
    let _16 = poly_ntt(b, 22528, 22528) in
    let _17 = iterate(vf_row_step, k, 0, b) in
    let _18 = sp_init(b, 136, 31) in
    let _19 = sp_absorb(b, 3360, 64) in
    let _20 = sp_absorb(b, 4096, k * 128) in
    let _21 = sp_finalize(b) in
    let _22 = sp_squeeze(b, 3552, clen) in
    let diff = iterate(vf_cmp_c_step, clen, 0, b) in
    diff == 0 ? 1 : 0));

// ---- SHA3-256 helper & expected vector comparison ----
effect(mmap)
fn md_sha3_256(b:int, src:int, len:int, dst:int) -> int =
  let _0 = sp_init(b, 136, 6) in
  let _1 = sp_absorb(b, src, len) in
  let _2 = sp_finalize(b) in
  let _3 = sp_squeeze(b, dst, 32) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn md_e8(b:int, o:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> int =
  let _0 = md_sb(b, o, v0) in let _1 = md_sb(b, o + 1, v1) in
  let _2 = md_sb(b, o + 2, v2) in let _3 = md_sb(b, o + 3, v3) in
  let _4 = md_sb(b, o + 4, v4) in let _5 = md_sb(b, o + 5, v5) in
  let _6 = md_sb(b, o + 6, v6) in let _7 = md_sb(b, o + 7, v7) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap)
fn md_eq_step(acc:int, i:int, b:int) -> int =
  acc | (md_u8(b, 3712 + i) ^ md_u8(b, 3776 + i));

effect(mmap)
fn md_check_sha3(b:int, src:int, len:int) -> int =
  let _h = md_sha3_256(b, src, len, 3712) in
  iterate(md_eq_step, 32, _h & 0, b) == 0 ? 1 : 0;

effect(mmap)
fn md_init_msg(b:int) -> int =
  let _z0 = iterate(md_zero_step, 32, 0, b + 3072) in
  let _z1 = iterate(md_zero_step, 32, 0, b + 3104) in
  let _m0 = md_sb(b, 3136, 0) in
  let _m1 = md_sb(b, 3137, 0) in
  let _m2 = md_sb(b, 3138, 97) in
  let _m3 = md_sb(b, 3139, 98) in
  let _m4 = md_sb(b, 3140, 99) in
  (_z0 + _z1 + _m0 + _m1 + _m2 + _m3 + _m4) & 0;

// ML-DSA-65 expected SHA3-256(pk), SHA3-256(sig) for xi=0, rnd=0, M="abc"
effect(mmap)
fn md_exp_65_pk(b:int) -> int =
  (md_e8(b, 3776, 176, 104, 27, 249, 92, 64, 104, 254) +
   md_e8(b, 3784, 179, 154, 48, 153, 219, 204, 41, 145) +
   md_e8(b, 3792, 8, 204, 119, 157, 190, 237, 25, 109) +
   md_e8(b, 3800, 235, 222, 168, 119, 7, 74, 55, 170)) & 0;

effect(mmap)
fn md_exp_65_sig(b:int) -> int =
  (md_e8(b, 3776, 225, 70, 179, 135, 228, 230, 4, 154) +
   md_e8(b, 3784, 76, 10, 241, 114, 128, 227, 250, 99) +
   md_e8(b, 3792, 99, 64, 121, 55, 97, 90, 243, 227) +
   md_e8(b, 3800, 203, 182, 84, 248, 142, 239, 167, 47)) & 0;

// ML-DSA-87 expected SHA3-256(pk), SHA3-256(sig) for xi=0, rnd=0, M="abc"
effect(mmap)
fn md_exp_87_pk(b:int) -> int =
  (md_e8(b, 3776, 124, 133, 162, 67, 83, 11, 232, 149) +
   md_e8(b, 3784, 160, 215, 54, 203, 157, 121, 167, 19) +
   md_e8(b, 3792, 91, 229, 172, 128, 162, 36, 214, 234) +
   md_e8(b, 3800, 137, 208, 27, 220, 71, 113, 205, 223)) & 0;

effect(mmap)
fn md_exp_87_sig(b:int) -> int =
  (md_e8(b, 3776, 24, 13, 15, 151, 102, 69, 142, 158) +
   md_e8(b, 3784, 101, 159, 10, 75, 36, 45, 49, 20) +
   md_e8(b, 3792, 141, 155, 137, 223, 137, 139, 79, 43) +
   md_e8(b, 3800, 170, 132, 0, 183, 197, 16, 208, 223)) & 0;

effect(mmap)
fn md_run_set(b:int, pset:int) -> int =
  let _p = md_set_params(b, pset) in
  let _m = md_init_msg(b) in
  let _kg = mldsa_keygen(b) in
  let _ek = pset == 65 ? md_exp_65_pk(b) : md_exp_87_pk(b) in
  let pk_ok = md_check_sha3(b, 6144, md_rc(b, 9)) in
  let _sg = mldsa_sign(b) in
  let _es = pset == 65 ? md_exp_65_sig(b) : md_exp_87_sig(b) in
  let sig_ok = md_check_sha3(b, 14336, md_rc(b, 11)) in
  let v_ok = mldsa_verify(b) in
  // Negative test 1: flip 1 bit in signature
  let _fs = md_sb(b, 14336, md_u8(b, 14336) ^ 1) in
  let bad_s = mldsa_verify(b) == 0 ? 1 : 0 in
  let _rs = md_sb(b, 14336, md_u8(b, 14336) ^ 1) in
  // Negative test 2: flip 1 bit in message
  let _fm = md_sb(b, 3138, md_u8(b, 3138) ^ 1) in
  let bad_m = mldsa_verify(b) == 0 ? 1 : 0 in
  let _rm = md_sb(b, 3138, md_u8(b, 3138) ^ 1) in
  (pk_ok & sig_ok & v_ok) + bad_s + bad_m;

effect(mmap, write)
fn md_emit_report(b:int, pass:int) -> int =
  let o = 174080 in
  let _0 = md_e8(b, o, 77, 76, 68, 83, 65, 95, pass == 6 ? 80 : 70, 65) in
  let _1 = md_e8(b, o + 8, pass == 6 ? 83 : 73, pass == 6 ? 83 : 76, 32, 48 + pass, 47, 54, 10, 0) in
  let _w = sys_write(1, b + o, 15) in
  (_0 + _1 + _w) & 0;

effect(mmap, write, exit_group)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(262144) in
  let _rc = md_init_rc(b) in
  let _zt = md_init_zetas(b) in
  let p65 = md_run_set(b, 65) in
  let p87 = md_run_set(b, 87) in
  let pass = p65 + p87 + (argc_dummy & 0) in
  let _em = md_emit_report(b, pass) in
  pass == 6 ? 0 : 10;
