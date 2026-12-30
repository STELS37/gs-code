import "tools/gs-canon/gs_pqc_mldsa_common.gs";
import "tools/gs-canon/gs_pqc_keccak_lib.gs";
// tools/gs-canon/gs_pqc_mldsa.gs — Standalone pure-GS zero-libc FIPS 204
// (ML-DSA-65 / ML-DSA-87) KeyGen / Sign / Verify verifier.
// Canonical PQC-Only rule (AGENTS.md Rule 6, 2026-12-26).
// Reuses Keccak-f[1600] 2x32-bit lane permutation & round constants from
// tools/gs-canon/gs_pqc_fips202.gs (src/selfhost/keccak.gs) and FIPS 204
// ring math (Q=8380417, zeta=1753, N_INV=8347681) from src/selfhost/mldsa-polynomial.gs.
// Zero libc, zero recursion (bounded iterate), DET=2/2, single 256 KiB arena.

// Control register helpers (base 1024)

// Modular arithmetic over Q = 8380417 (exact signed-64 / 32-bit-safe helpers)


// ---- Keccak-f[1600] (exact match: tools/gs-canon/gs_pqc_fips202.gs) ----





/// [gs_pqc_mldsa] md64 rotl64 (x, n) -> int.
fn md64_rotl64(x:int, n:int) -> int =
  n == 0 ? x : ((x << n) | ((x >> (64 - n)) & ((1 << n) - 1)));

/// [gs_pqc_mldsa] md64 put u64 (b, off, v) -> int [effect: mmap].
effect(mmap) fn md64_put_u64(b:int, off:int, v:int) -> int = (buf_set_u64(b, off, v) & 0);

/// [gs_pqc_mldsa] mld md init rc (b) -> int [effect: mmap].
effect(mmap) fn mld_md_init_rc(b:int) -> int =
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

/// [gs_pqc_mldsa] mld md round step (acc, r, kb) -> int.
effect(mmap) fn mld_md_round_step(acc:int, r:int, kb:int) -> int =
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

/// [gs_pqc_mldsa] md round 4x (acc, r4, b) -> int [effect: mmap].
effect(mmap) fn md_round_4x(acc:int, r4:int, b:int) -> int =
  let r = r4 * 4 in
  let a0 = mld_md_round_step(acc, r, b) in
  let a1 = mld_md_round_step(a0, r + 1, b) in
  let a2 = mld_md_round_step(a1, r + 2, b) in
  mld_md_round_step(a2, r + 3, b);

// Streaming sponge using control regs:
// 12=sp_rate, 13=sp_pos, 14=sp_src, 15=sp_dst, 16=sp_len, 17=sp_suffix












// ---- ZETAS[0..255] initialization (zeta = 1753 mod 8380417, bitrev8) ----




// ---- Polynomial arithmetic (each poly is 256 x 4B = 1024 B LE, u64 paired + Solinas) ----










// NTT forward (Cooley-Tukey, 8 stages, packed meta + 2x u64 butterflies)





// NTT inverse (Gentleman-Sande, 8 stages, packed meta + 2x u64 butterflies + N_INV=8347681)






// ---- Rounding / Decomposition / Hints (gamma2 = 261888 for ML-DSA-65/87) ----






// ---- Bit packing / unpacking (LSB-first, arbitrary bit width) ----
// ctrl: 35=pack_bits, 36=pack_bound, 37=pack_src, 38=pack_dst


// mode: 0=raw unsigned, 1=eta-center, 2=4096-center, 3=524288-center




// ---- Samplers ----
// ctrl: 25=rej_count, 26=rej_idx, 27=rej_done





// SampleInBall(c_tilde) -> poly_c at 22528
// ctrl: 44=sign_lo, 45=sign_hi, 46=ball_i, 47=ball_done



// ---- Parameter setup ----

// ---- ExpandA (k x l matrix at 114688) ----



// ---- KeyGen_internal (xi at 3072 -> pk at 6144, sk at 9216) ----






// ---- Sign_internal (sk at 9216, rnd at 3104, msg_p[5] at 3136 -> sig at 14336) ----





















/// [gs_pqc_mldsa] mld mldsa sign (b) -> int.
effect(mmap) fn mld_mldsa_sign(b:int) -> int =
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








/// [gs_pqc_mldsa] mld mldsa verify (b) -> int.
effect(mmap) fn mld_mldsa_verify(b:int) -> int =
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
/// [gs_pqc_mldsa] md sha3 256 (b, src, len, dst) -> int [effect: mmap].
effect(mmap) fn md_sha3_256(b:int, src:int, len:int, dst:int) -> int =
  let _0 = sp_init(b, 136, 6) in
  let _1 = sp_absorb(b, src, len) in
  let _2 = sp_finalize(b) in
  let _3 = sp_squeeze(b, dst, 32) in
  (_0 + _1 + _2 + _3) & 0;

/// [gs_pqc_mldsa] md e8 (b, o, v0, v1, ...) -> int [effect: mmap].
effect(mmap) fn md_e8(b:int, o:int, lo4:int, hi4:int) -> int =
  let v0 = lo4 & 255 in let v1 = (lo4 >> 8) & 255 in let v2 = (lo4 >> 16) & 255 in let v3 = (lo4 >> 24) & 255 in
  let v4 = hi4 & 255 in let v5 = (hi4 >> 8) & 255 in let v6 = (hi4 >> 16) & 255 in let v7 = (hi4 >> 24) & 255 in
  let _0 = md_sb(b, o, v0) in let _1 = md_sb(b, o + 1, v1) in
  let _2 = md_sb(b, o + 2, v2) in let _3 = md_sb(b, o + 3, v3) in
  let _4 = md_sb(b, o + 4, v4) in let _5 = md_sb(b, o + 5, v5) in
  let _6 = md_sb(b, o + 6, v6) in let _7 = md_sb(b, o + 7, v7) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// [gs_pqc_mldsa] md eq step (acc, i, b) -> int [effect: mmap].
effect(mmap) fn md_eq_step(acc:int, i:int, b:int) -> int =
  acc | (md_u8(b, 3712 + i) ^ md_u8(b, 3776 + i));

/// [gs_pqc_mldsa] md check sha3 (b, src, len) -> int [effect: mmap].
effect(mmap) fn md_check_sha3(b:int, src:int, len:int) -> int =
  let _h = md_sha3_256(b, src, len, 3712) in
  iterate(md_eq_step, 32, _h & 0, b) == 0 ? 1 : 0;

/// [gs_pqc_mldsa] md init msg (b) -> int [effect: mmap].
effect(mmap) fn md_init_msg(b:int) -> int =
  let _z0 = iterate(md_zero_step, 32, 0, b + 3072) in
  let _z1 = iterate(md_zero_step, 32, 0, b + 3104) in
  let _m0 = md_sb(b, 3136, 0) in
  let _m1 = md_sb(b, 3137, 0) in
  let _m2 = md_sb(b, 3138, 97) in
  let _m3 = md_sb(b, 3139, 98) in
  let _m4 = md_sb(b, 3140, 99) in
  (_z0 + _z1 + _m0 + _m1 + _m2 + _m3 + _m4) & 0;

// ML-DSA-65 expected SHA3-256(pk), SHA3-256(sig) for xi=0, rnd=0, M="abc"
/// [gs_pqc_mldsa] md exp 65 pk (b) -> int [effect: mmap].
effect(mmap) fn md_exp_65_pk(b:int) -> int =
  (md_e8(b, 3776, 4179323056, 4268245084) +
   md_e8(b, 3784, 2570099379, 2435435739) +
   md_e8(b, 3792, 2641873928, 1830415806) +
   md_e8(b, 3800, 2007555819, 2855750151)) & 0;

/// [gs_pqc_mldsa] md exp 65 sig (b) -> int [effect: mmap].
effect(mmap) fn md_exp_65_sig(b:int) -> int =
  (md_e8(b, 3776, 2276673249, 2584012516) +
   md_e8(b, 3784, 1928399436, 1677386624) +
   md_e8(b, 3792, 930693219, 3824376417) +
   md_e8(b, 3800, 4166301387, 799534990)) & 0;

// ML-DSA-87 expected SHA3-256(pk), SHA3-256(sig) for xi=0, rnd=0, M="abc"
/// [gs_pqc_mldsa] md exp 87 pk (b) -> int [effect: mmap].
effect(mmap) fn md_exp_87_pk(b:int) -> int =
  (md_e8(b, 3776, 1134724476, 2515012435) +
   md_e8(b, 3784, 3409368992, 329742749) +
   md_e8(b, 3792, 2158814555, 3939902626) +
   md_e8(b, 3800, 3692810377, 3754783047)) & 0;

/// [gs_pqc_mldsa] md exp 87 sig (b) -> int [effect: mmap].
effect(mmap) fn md_exp_87_sig(b:int) -> int =
  (md_e8(b, 3776, 2534346008, 2660124006) +
   md_e8(b, 3784, 1258987365, 338767140) +
   md_e8(b, 3792, 3750337421, 726633353) +
   md_e8(b, 3800, 3070264490, 3754954949)) & 0;

/// [gs_pqc_mldsa] md run set (b, pset) -> int [effect: mmap].
effect(mmap) fn md_run_set(b:int, pset:int) -> int =
  let _p = md_set_params(b, pset) in
  let _m = md_init_msg(b) in
  let _kg = mldsa_keygen(b) in
  let _ek = pset == 65 ? md_exp_65_pk(b) : md_exp_87_pk(b) in
  let pk_ok = md_check_sha3(b, 6144, md_rc(b, 9)) in
  let _sg = mld_mldsa_sign(b) in
  let _es = pset == 65 ? md_exp_65_sig(b) : md_exp_87_sig(b) in
  let sig_ok = md_check_sha3(b, 14336, md_rc(b, 11)) in
  let v_ok = mld_mldsa_verify(b) in
  // Negative test 1: flip 1 bit in signature
  let _fs = md_sb(b, 14336, md_u8(b, 14336) ^ 1) in
  let bad_s = mld_mldsa_verify(b) == 0 ? 1 : 0 in
  let _rs = md_sb(b, 14336, md_u8(b, 14336) ^ 1) in
  // Negative test 2: flip 1 bit in message
  let _fm = md_sb(b, 3138, md_u8(b, 3138) ^ 1) in
  let bad_m = mld_mldsa_verify(b) == 0 ? 1 : 0 in
  let _rm = md_sb(b, 3138, md_u8(b, 3138) ^ 1) in
  (pk_ok & sig_ok & v_ok) + bad_s + bad_m;

/// [gs_pqc_mldsa] md emit report (b, pass) -> int [effect: mmap, write].
effect(mmap, write) fn md_emit_report(b:int, pass:int) -> int =
  let o = 174080 in
  let _0 = md_e8(b, o, 1396984909, (((65) & 255) | (((95) & 255) << 8) | (((pass == 6 ? 80 : 70) & 255) << 16) | (((65) & 255) << 24))) in
  let _1 = md_e8(b, o + 8, (((pass == 6 ? 83 : 73) & 255) | (((pass == 6 ? 83 : 76) & 255) << 8) | (((32) & 255) << 16) | (((48 + pass) & 255) << 24)), 669231) in
  let _w = sys_write(1, b + o, 15) in
  (_0 + _1 + _w) & 0;

/// [gs_pqc_mldsa] main (argc_dummy) -> int [effect: mmap, write, exit_group].
effect(mmap, write, exit_group) fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(262144) in
  let _rc = mld_md_init_rc(b) in
  let _zt = md_init_zetas(b) in
  let p65 = md_run_set(b, 65) in
  let p87 = md_run_set(b, 87) in
  let pass = p65 + p87 + (argc_dummy & 0) in
  let _em = md_emit_report(b, pass) in
  pass == 6 ? 0 : 10;
