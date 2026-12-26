// tools/gs-canon/gs_mlkem1024_gate.gs — Standalone pure-GS zero-libc FIPS 203
// ML-KEM-1024 (Level 5: k=4, eta1=2, eta2=2, du=11, dv=5, q=3329, n=256) gate.
// Canonical PQC-Only foundation (0 classic asymmetric crypto).
// Portable 2x32-bit (lo, hi) Keccak-f[1600] matching tools/gs-canon/gs_pqc_fips202.gs.
// Zero libc, zero recursion (bounded iterate), DET=2/2, single 128 KiB arena page.
//
// Arena layout (bytes):
//   0..199       A[0..24]        Keccak state (25 lanes x 8 B, LE lo/hi u32)
//   200..239     C[0..4]         theta column parity
//   240..439     B[0..24]        rho+pi scratch state
//   440..631     RC[0..23]       24 Keccak round constants
//   640..839     block           streaming Keccak block buffer (max rate 168 B)
//   840..871     d               32 B seed d
//   872..903     z               32 B seed z
//   904..935     m               32 B message m
//   936..967     rho             32 B public matrix seed
//   968..999     sigma           32 B noise seed
//   1000..1031   h_ek            32 B SHA3-256(ek)
//   1032..1095   g_out           64 B SHA3-512 output
//   1096..1159   k_r             64 B (K || r) / (K' || r')
//   1160..1191   ss_enc          32 B encaps shared secret
//   1192..1223   ss_dec          32 B decaps shared secret (valid ct)
//   1224..1255   ss_rej          32 B decaps shared secret (tampered ct)
//   1256..1287   tmp_k           32 B J(z || ct) scratch
//   1288..1319   exp_ss          32 B expected FIPS 203 SS
//   1320..1351   exp_rej         32 B expected FIPS 203 SS_REJ
//   1360..1599   ctx slots       integer scratch slots (s_u32 helper)
//   1600..2111   zetas[128]      128 x 4 B (17^bitrev7(i) mod 3329)
//   2112..2623   gammas[128]     128 x 4 B (17^(2*bitrev7(i)+1) mod 3329)
//   4096..5663   ek              1568 B encapsulation key
//   6144..9311   dk              3168 B decapsulation key
//   10240..11807 ct              1568 B ciphertext
//   12288..13855 ct2             1568 B re-encrypted ciphertext
//   14336..15903 ct_bad          1568 B tampered ciphertext (ct[0] ^= 1)
//   16384..18431 t_hat[4]        4 x 512 B (256 x u16 LE coeffs)
//   18432..20479 s_hat[4]        4 x 512 B
//   20480..22527 e_hat[4]        4 x 512 B (reused for e1)
//   22528..24575 u_vec[4]        4 x 512 B
//   24576..25087 poly_a          512 B
//   25088..25599 poly_b          512 B
//   25600..26111 poly_v          512 B
//   26112..26623 poly_e2         512 B
//   26624..27135 poly_m          512 B
//   28672..29183 cbd_buf         128 B SHAKE256 PRF output
//   29184..29695 xof_out         168 B SHAKE128 XOF block
//   30720..31231 stdout          status line

// Context slot offsets (4-byte u32 LE at b + off)
//   1360: sp_rate    1364: sp_pos     1368: src_ptr    1372: dst_ptr
//   1376: ntt_len    1380: ntt_start  1384: ntt_k      1388: ntt_zeta
//   1392: poly_ptr   1396: prf_n      1400: xof_pos    1404: xof_cnt
//   1408: mat_i      1412: mat_j      1416: vec_idx    1420: s_flag
//   1424: xof_sq_pos 1428: bad_ek     1432: tmp_val    1436: cur_src_off

effect(mmap) fn km_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn km_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn km_get16(b:int, o:int) -> int =
  buf_u64(b, o) & 65535;

effect(mmap)
fn km_put16(b:int, o:int, v:int) -> int =
  buf_set_u64(b, o, (buf_u64(b, o) & -65536) | (v & 65535)) & 0;

effect(mmap)
fn km_get32(b:int, o:int) -> int =
  buf_u64(b, o) & 4294967295;

effect(mmap)
fn km_put32(b:int, o:int, v:int) -> int =
  buf_set_u64(b, o, (buf_u64(b, o) & -4294967296) | (v & 4294967295)) & 0;

effect(mmap)
fn km_put64(b:int, o:int, lo:int, hi:int) -> int =
  (km_put32(b, o, lo) + km_put32(b, o + 4, hi)) & 0;

fn km_shr32(x:int, n:int) -> int =
  n == 0 ? (x & 4294967295) : ((x & 4294967295) >> n) & ((1 << (32 - n)) - 1);

fn km_rotl_lo(lo:int, hi:int, n:int) -> int =
  let a = lo & 4294967295 in
  let c = hi & 4294967295 in
  n == 0 ? a :
  n == 32 ? c :
  n < 32 ? (((a << n) | km_shr32(c, 32 - n)) & 4294967295) :
  (((c << (n - 32)) | km_shr32(a, 64 - n)) & 4294967295);

fn km_rotl_hi(lo:int, hi:int, n:int) -> int = km_rotl_lo(hi, lo, n);

fn km_rho(x:int, y:int) -> int =
  x == 0 ? (y == 0 ? 0 : y == 1 ? 36 : y == 2 ? 3 : y == 3 ? 41 : 18) :
  x == 1 ? (y == 0 ? 1 : y == 1 ? 44 : y == 2 ? 10 : y == 3 ? 45 : 2) :
  x == 2 ? (y == 0 ? 62 : y == 1 ? 6 : y == 2 ? 43 : y == 3 ? 15 : 61) :
  x == 3 ? (y == 0 ? 28 : y == 1 ? 55 : y == 2 ? 25 : y == 3 ? 21 : 56) :
  (y == 0 ? 27 : y == 1 ? 20 : y == 2 ? 39 : y == 3 ? 8 : 14);

fn km_pi_lane(x:int, y:int) -> int =
  let nx = y in
  let raw = 2 * x + 3 * y in
  let ny = raw - 5 * (raw >= 20 ? 4 : raw >= 15 ? 3 : raw >= 10 ? 2 : raw >= 5 ? 1 : 0) in
  ny * 5 + nx;

fn km64_rotl64(x:int, n:int) -> int =
  n == 0 ? x : ((x << n) | ((x >> (64 - n)) & ((1 << n) - 1)));

effect(mmap)
fn km64_put_u64(b:int, off:int, v:int) -> int = (buf_set_u64(b, off, v) & 0);

effect(mmap)
fn km_init_rc(b:int) -> int =
  let _0 = km64_put_u64(b, 440, 1) in
  let _1 = km64_put_u64(b, 448, 32898) in
  let _2 = km64_put_u64(b, 456, -9223372036854742902) in
  let _3 = km64_put_u64(b, 464, -9223372034707259392) in
  let _4 = km64_put_u64(b, 472, 32907) in
  let _5 = km64_put_u64(b, 480, 2147483649) in
  let _6 = km64_put_u64(b, 488, -9223372034707259263) in
  let _7 = km64_put_u64(b, 496, -9223372036854743031) in
  let _8 = km64_put_u64(b, 504, 138) in
  let _9 = km64_put_u64(b, 512, 136) in
  let _10 = km64_put_u64(b, 520, 2147516425) in
  let _11 = km64_put_u64(b, 528, 2147483658) in
  let _12 = km64_put_u64(b, 536, 2147516555) in
  let _13 = km64_put_u64(b, 544, -9223372036854775669) in
  let _14 = km64_put_u64(b, 552, -9223372036854742903) in
  let _15 = km64_put_u64(b, 560, -9223372036854743037) in
  let _16 = km64_put_u64(b, 568, -9223372036854743038) in
  let _17 = km64_put_u64(b, 576, -9223372036854775680) in
  let _18 = km64_put_u64(b, 584, 32778) in
  let _19 = km64_put_u64(b, 592, -9223372034707292150) in
  let _20 = km64_put_u64(b, 600, -9223372034707259263) in
  let _21 = km64_put_u64(b, 608, -9223372036854742912) in
  let _22 = km64_put_u64(b, 616, 2147483649) in
  let _23 = km64_put_u64(b, 624, -9223372034707259384) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23) & 0;

effect(mmap)
fn km_zero_step(acc:int, i:int, ptr:int) -> int =
  let _z = km_sb(ptr, i, 0) in
  acc + (_z & 0);

effect(mmap)
fn km_round_step(acc:int, r:int, b:int) -> int =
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

effect(mmap)
fn km_round_4x(acc:int, r4:int, b:int) -> int =
  let r0 = r4 * 4 in
  let a1 = km_round_step(acc, r0, b) in
  let a2 = km_round_step(a1, r0 + 1, b) in
  let a3 = km_round_step(a2, r0 + 2, b) in
  km_round_step(a3, r0 + 3, b);

effect(mmap)
fn keccak_f1600(b:int) -> int = iterate(km_round_4x, 6, 0, b);

// ---- Streaming FIPS 202 Sponge ----
effect(mmap)
fn sp_reset(b:int, rate:int) -> int =
  let z0 = iterate(km_zero_step, 200, 0, b) in
  let _r = km_put32(b, 1360, rate) in
  let _p = km_put32(b, 1364, 0) in
  (z0 + _r + _p) & 0;

effect(mmap)
fn sp_absorb_byte(b:int, v:int) -> int =
  let rate = km_get32(b, 1360) in
  let pos = km_get32(b, 1364) in
  let _x = km_sb(b, pos, km_u8(b, pos) ^ (v & 255)) in
  let np = pos + 1 in
  np == rate ? (let _f = keccak_f1600(b) in km_put32(b, 1364, 0)) : km_put32(b, 1364, np);

effect(mmap)
fn sp_absorb_step(acc:int, i:int, b:int) -> int =
  let src = km_get32(b, 1368) in
  let _a = sp_absorb_byte(b, km_u8(b, src + i)) in
  acc + (_a & 0);

effect(mmap)
fn km_xor_blk72_step(acc:int, blk:int, b:int) -> int =
  let src = b + km_get32(b, 1368) + blk * 72 in
  let _0 = km64_put_u64(b, 0,  buf_u64(b, 0)  ^ buf_u64(src, 0)) in
  let _1 = km64_put_u64(b, 8,  buf_u64(b, 8)  ^ buf_u64(src, 8)) in
  let _2 = km64_put_u64(b, 16, buf_u64(b, 16) ^ buf_u64(src, 16)) in
  let _3 = km64_put_u64(b, 24, buf_u64(b, 24) ^ buf_u64(src, 24)) in
  let _4 = km64_put_u64(b, 32, buf_u64(b, 32) ^ buf_u64(src, 32)) in
  let _5 = km64_put_u64(b, 40, buf_u64(b, 40) ^ buf_u64(src, 40)) in
  let _6 = km64_put_u64(b, 48, buf_u64(b, 48) ^ buf_u64(src, 48)) in
  let _7 = km64_put_u64(b, 56, buf_u64(b, 56) ^ buf_u64(src, 56)) in
  let _8 = km64_put_u64(b, 64, buf_u64(b, 64) ^ buf_u64(src, 64)) in
  let _f = keccak_f1600(b + ((_0+_1+_2+_3+_4+_5+_6+_7+_8) & 0)) in
  acc + (_f & 0);

effect(mmap)
fn km_xor_blk136_step(acc:int, blk:int, b:int) -> int =
  let src = b + km_get32(b, 1368) + blk * 136 in
  let _0  = km64_put_u64(b, 0,   buf_u64(b, 0)   ^ buf_u64(src, 0)) in
  let _1  = km64_put_u64(b, 8,   buf_u64(b, 8)   ^ buf_u64(src, 8)) in
  let _2  = km64_put_u64(b, 16,  buf_u64(b, 16)  ^ buf_u64(src, 16)) in
  let _3  = km64_put_u64(b, 24,  buf_u64(b, 24)  ^ buf_u64(src, 24)) in
  let _4  = km64_put_u64(b, 32,  buf_u64(b, 32)  ^ buf_u64(src, 32)) in
  let _5  = km64_put_u64(b, 40,  buf_u64(b, 40)  ^ buf_u64(src, 40)) in
  let _6  = km64_put_u64(b, 48,  buf_u64(b, 48)  ^ buf_u64(src, 48)) in
  let _7  = km64_put_u64(b, 56,  buf_u64(b, 56)  ^ buf_u64(src, 56)) in
  let _8  = km64_put_u64(b, 64,  buf_u64(b, 64)  ^ buf_u64(src, 64)) in
  let _9  = km64_put_u64(b, 72,  buf_u64(b, 72)  ^ buf_u64(src, 72)) in
  let _10 = km64_put_u64(b, 80,  buf_u64(b, 80)  ^ buf_u64(src, 80)) in
  let _11 = km64_put_u64(b, 88,  buf_u64(b, 88)  ^ buf_u64(src, 88)) in
  let _12 = km64_put_u64(b, 96,  buf_u64(b, 96)  ^ buf_u64(src, 96)) in
  let _13 = km64_put_u64(b, 104, buf_u64(b, 104) ^ buf_u64(src, 104)) in
  let _14 = km64_put_u64(b, 112, buf_u64(b, 112) ^ buf_u64(src, 112)) in
  let _15 = km64_put_u64(b, 120, buf_u64(b, 120) ^ buf_u64(src, 120)) in
  let _16 = km64_put_u64(b, 128, buf_u64(b, 128) ^ buf_u64(src, 128)) in
  let _f = keccak_f1600(b + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16) & 0)) in
  acc + (_f & 0);

effect(mmap)
fn sp_absorb_slice(b:int, src_off:int, len:int) -> int =
  let rate = km_get32(b, 1360) in
  let pos = km_get32(b, 1364) in
  let _s = km_put32(b, 1368, src_off) in
  (pos == 0 && len >= 72 && rate == 72) ? (
    let full = len / 72 in
    let rem = len - full * 72 in
    let _bf = iterate(km_xor_blk72_step, full, _s & 0, b) in
    let _s2 = km_put32(b, 1368, src_off + full * 72) in
    rem > 0 ? iterate(sp_absorb_step, rem, (_bf + _s2) & 0, b) : ((_bf + _s2) & 0)
  ) : (pos == 0 && len >= 136 && rate == 136) ? (
    let full = len / 136 in
    let rem = len - full * 136 in
    let _bf = iterate(km_xor_blk136_step, full, _s & 0, b) in
    let _s2 = km_put32(b, 1368, src_off + full * 136) in
    rem > 0 ? iterate(sp_absorb_step, rem, (_bf + _s2) & 0, b) : ((_bf + _s2) & 0)
  ) : iterate(sp_absorb_step, len, _s & 0, b);

effect(mmap)
fn sp_finalize(b:int, suffix:int) -> int =
  let rate = km_get32(b, 1360) in
  let pos = km_get32(b, 1364) in
  let _p0 = km_sb(b, pos, km_u8(b, pos) ^ suffix) in
  let _p1 = km_sb(b, rate - 1, km_u8(b, rate - 1) ^ 128) in
  let _f = keccak_f1600(b) in
  let _r = km_put32(b, 1364, 0) in
  (_p0 + _p1 + _f + _r) & 0;

effect(mmap)
fn sp_squeeze_byte(b:int) -> int =
  let rate = km_get32(b, 1360) in
  let pos = km_get32(b, 1364) in
  let v = km_u8(b, pos) in
  let np = pos + 1 in
  let _u = np == rate ? (let _f = keccak_f1600(b) in km_put32(b, 1364, 0)) : km_put32(b, 1364, np) in
  (v + (_u & 0)) & 255;

effect(mmap)
fn sp_squeeze_step(acc:int, i:int, b:int) -> int =
  let dst = km_get32(b, 1372) in
  let _s = km_sb(b, dst + i, sp_squeeze_byte(b)) in
  acc + (_s & 0);

effect(mmap)
fn sp_squeeze_slice(b:int, dst_off:int, len:int) -> int =
  let _d = km_put32(b, 1372, dst_off) in
  iterate(sp_squeeze_step, len, _d & 0, b);

// SHA3-256(src_off[0..len]) -> dst_off[0..32]
effect(mmap)
fn sha3_256_slice(b:int, src_off:int, len:int, dst_off:int) -> int =
  let _0 = sp_reset(b, 136) in
  let _1 = sp_absorb_slice(b, src_off, len) in
  let _2 = sp_finalize(b, 6) in
  sp_squeeze_slice(b, dst_off, 32);

// SHA3-512(src_off[0..len]) -> dst_off[0..64]
effect(mmap)
fn sha3_512_slice(b:int, src_off:int, len:int, dst_off:int) -> int =
  let _0 = sp_reset(b, 72) in
  let _1 = sp_absorb_slice(b, src_off, len) in
  let _2 = sp_finalize(b, 6) in
  sp_squeeze_slice(b, dst_off, 64);

// SHA3-512(a[0..len_a] || b[0..len_b]) -> dst_off[0..64]
effect(mmap)
fn sha3_512_two(b:int, a_off:int, a_len:int, b_off:int, b_len:int, dst_off:int) -> int =
  let _0 = sp_reset(b, 72) in
  let _1 = sp_absorb_slice(b, a_off, a_len) in
  let _2 = sp_absorb_slice(b, b_off, b_len) in
  let _3 = sp_finalize(b, 6) in
  sp_squeeze_slice(b, dst_off, 64);

// SHAKE256(a[0..a_len] || b[0..b_len]) -> dst_off[0..32]
effect(mmap)
fn shake256_two_32(b:int, a_off:int, a_len:int, b_off:int, b_len:int, dst_off:int) -> int =
  let _0 = sp_reset(b, 136) in
  let _1 = sp_absorb_slice(b, a_off, a_len) in
  let _2 = sp_absorb_slice(b, b_off, b_len) in
  let _3 = sp_finalize(b, 31) in
  sp_squeeze_slice(b, dst_off, 32);

// ---- Helper byte copy / eq / mod q=3329 ----
effect(mmap)
fn km_copy_step(acc:int, i:int, b:int) -> int =
  let src = km_get32(b, 1368) in
  let dst = km_get32(b, 1372) in
  let _s = km_sb(b, dst + i, km_u8(b, src + i)) in
  acc + (_s & 0);

effect(mmap)
fn km_copy(b:int, src_off:int, dst_off:int, len:int) -> int =
  let _s = km_put32(b, 1368, src_off) in
  let _d = km_put32(b, 1372, dst_off) in
  iterate(km_copy_step, len, (_s + _d) & 0, b);

effect(mmap)
fn km_eq_step(acc:int, i:int, b:int) -> int =
  let src = km_get32(b, 1368) in
  let dst = km_get32(b, 1372) in
  acc | (km_u8(b, src + i) ^ km_u8(b, dst + i));

effect(mmap)
fn km_eq(b:int, a_off:int, b_off:int, len:int) -> int =
  let _s = km_put32(b, 1368, a_off) in
  let _d = km_put32(b, 1372, b_off) in
  iterate(km_eq_step, len, 0, b) == 0 ? 1 : 0;

fn mod_q(x:int) -> int =
  let r = x - (x / 3329) * 3329 in
  r < 0 ? r + 3329 : r;

fn bitrev7(x:int) -> int =
  ((x & 1) << 6) | ((x & 2) << 4) | ((x & 4) << 2) | (x & 8) | ((x & 16) >> 2) | ((x & 32) >> 4) | ((x & 64) >> 6);

fn pow_mod_step(acc:int, bit:int, exp:int) -> int =
  let base = (acc >> 16) & 65535 in
  let res = acc & 65535 in
  let nres = ((exp >> bit) & 1) == 1 ? mod_q(res * base) : res in
  let nbase = mod_q(base * base) in
  (nbase << 16) | nres;

fn pow_mod_q(base:int, exp:int) -> int =
  iterate(pow_mod_step, 10, (mod_q(base) << 16) | 1, exp) & 65535;

effect(mmap)
fn km_init_zetas_step(acc:int, i:int, b:int) -> int =
  let br = bitrev7(i) in
  let z = pow_mod_q(17, br) in
  let g = pow_mod_q(17, 2 * br + 1) in
  let _0 = km_put32(b, 1600 + i * 4, z) in
  let _1 = km_put32(b, 2112 + i * 4, g) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn km_init_zetas(b:int) -> int =
  iterate(km_init_zetas_step, 128, 0, b);

effect(mmap)
fn poly_get(b:int, poff:int, idx:int) -> int = km_get16(b, poff + idx * 2);

effect(mmap)
fn poly_set(b:int, poff:int, idx:int, val:int) -> int = km_put16(b, poff + idx * 2, mod_q(val));

// ---- Fast Barrett / branch-free reduction mod q = 3329 ----
fn barrett_km(x:int) -> int =
  let r = x - ((x * 20159) >> 26) * 3329 in
  r >= 3329 ? r - 3329 : (r < 0 ? r + 3329 : r);

fn sub_q_km(x:int) -> int = x >= 3329 ? x - 3329 : x;

// ---- NTT (FIPS 203 Algorithm 9, packed meta + 2x u64 butterflies) ----
effect(mmap)
fn ntt_bfly2_step(acc:int, p_off:int, b:int) -> int =
  let poff = acc & 131071 in
  let start = (acc >> 17) & 255 in
  let len = (acc >> 25) & 255 in
  let zeta = (acc >> 33) & 4095 in
  let o0 = poff + (start + p_off * 2) * 2 in
  let o1 = o0 + len * 2 in
  let uw = buf_u64(b, o0) in
  let vw = buf_u64(b, o1) in
  let u0 = uw & 65535 in
  let u1 = (uw >> 16) & 65535 in
  let t0 = barrett_km(zeta * (vw & 65535)) in
  let t1 = barrett_km(zeta * ((vw >> 16) & 65535)) in
  let s0 = sub_q_km(u0 + t0) in
  let s1 = sub_q_km(u1 + t1) in
  let d0 = u0 < t0 ? u0 - t0 + 3329 : u0 - t0 in
  let d1 = u1 < t1 ? u1 - t1 + 3329 : u1 - t1 in
  let _0 = buf_set_u64(b, o0, (uw & -4294967296) | s0 | (s1 << 16)) & 0 in
  let _1 = buf_set_u64(b, o1, (vw & -4294967296) | d0 | (d1 << 16)) & 0 in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn ntt_start_step(acc:int, grp:int, b:int) -> int =
  let poff = km_get32(b, 1392) in
  let len = km_get32(b, 1376) in
  let start = grp * 2 * len in
  let k = km_get32(b, 1384) in
  let zeta = km_get32(b, 1600 + k * 4) in
  let _2 = km_put32(b, 1384, k + 1) in
  let meta = poff | (start << 17) | (len << 25) | (zeta << 33) in
  let _r = iterate(ntt_bfly2_step, len >> 1, meta, b) in
  acc + ((_2 + _r) & 0);

effect(mmap)
fn ntt_stage(b:int, len:int, groups:int) -> int =
  let _l = km_put32(b, 1376, len) in
  iterate(ntt_start_step, groups, _l & 0, b);

effect(mmap)
fn poly_ntt(b:int, poff:int) -> int =
  let _p = km_put32(b, 1392, poff) in
  let _k = km_put32(b, 1384, 1) in
  let _0 = ntt_stage(b, 128, 1) in
  let _1 = ntt_stage(b, 64, 2) in
  let _2 = ntt_stage(b, 32, 4) in
  let _3 = ntt_stage(b, 16, 8) in
  let _4 = ntt_stage(b, 8, 16) in
  let _5 = ntt_stage(b, 4, 32) in
  let _6 = ntt_stage(b, 2, 64) in
  (_p + _k + _0 + _1 + _2 + _3 + _4 + _5 + _6) & 0;

// ---- NTT^{-1} (FIPS 203 Algorithm 10, packed meta + 2x u64 butterflies) ----
effect(mmap)
fn inv_bfly2_step(acc:int, p_off:int, b:int) -> int =
  let poff = acc & 131071 in
  let start = (acc >> 17) & 255 in
  let len = (acc >> 25) & 255 in
  let zeta = (acc >> 33) & 4095 in
  let o0 = poff + (start + p_off * 2) * 2 in
  let o1 = o0 + len * 2 in
  let tw = buf_u64(b, o0) in
  let vw = buf_u64(b, o1) in
  let t0 = tw & 65535 in
  let t1 = (tw >> 16) & 65535 in
  let v0 = vw & 65535 in
  let v1 = (vw >> 16) & 65535 in
  let s0 = sub_q_km(t0 + v0) in
  let s1 = sub_q_km(t1 + v1) in
  let d0 = barrett_km(zeta * (v0 < t0 ? v0 - t0 + 3329 : v0 - t0)) in
  let d1 = barrett_km(zeta * (v1 < t1 ? v1 - t1 + 3329 : v1 - t1)) in
  let _0 = buf_set_u64(b, o0, (tw & -4294967296) | s0 | (s1 << 16)) & 0 in
  let _1 = buf_set_u64(b, o1, (vw & -4294967296) | d0 | (d1 << 16)) & 0 in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn inv_start_step(acc:int, grp:int, b:int) -> int =
  let poff = km_get32(b, 1392) in
  let len = km_get32(b, 1376) in
  let start = grp * 2 * len in
  let k = km_get32(b, 1384) in
  let zeta = km_get32(b, 1600 + k * 4) in
  let _2 = km_put32(b, 1384, k - 1) in
  let meta = poff | (start << 17) | (len << 25) | (zeta << 33) in
  let _r = iterate(inv_bfly2_step, len >> 1, meta, b) in
  acc + ((_2 + _r) & 0);

effect(mmap)
fn inv_stage(b:int, len:int, groups:int) -> int =
  let _l = km_put32(b, 1376, len) in
  iterate(inv_start_step, groups, _l & 0, b);

effect(mmap)
fn inv_scale_step(acc:int, i:int, b:int) -> int =
  let o = acc + i * 8 in
  let w = buf_u64(b, o) in
  let c0 = barrett_km((w & 65535) * 3303) in
  let c1 = barrett_km(((w >> 16) & 65535) * 3303) in
  let c2 = barrett_km(((w >> 32) & 65535) * 3303) in
  let c3 = barrett_km(((w >> 48) & 65535) * 3303) in
  let _0 = buf_set_u64(b, o, c0 | (c1 << 16) | (c2 << 32) | (c3 << 48)) & 0 in
  acc + _0;

effect(mmap)
fn poly_inv_ntt(b:int, poff:int) -> int =
  let _p = km_put32(b, 1392, poff) in
  let _k = km_put32(b, 1384, 127) in
  let _0 = inv_stage(b, 2, 64) in
  let _1 = inv_stage(b, 4, 32) in
  let _2 = inv_stage(b, 8, 16) in
  let _3 = inv_stage(b, 16, 8) in
  let _4 = inv_stage(b, 32, 4) in
  let _5 = inv_stage(b, 64, 2) in
  let _6 = inv_stage(b, 128, 1) in
  iterate(inv_scale_step, 64, poff, b) & 0;

// ---- MultiplyNTTs accumulate: dst_poly += a_poly * b_poly (in NTT domain) ----
effect(mmap)
fn poly_zero_step(acc:int, i:int, b:int) -> int =
  let _0 = buf_set_u64(b, acc + i * 8, 0) & 0 in
  acc + _0;

effect(mmap)
fn poly_zero(b:int, poff:int) -> int =
  iterate(poly_zero_step, 64, poff, b) & 0;

effect(mmap)
fn poly_mul_acc_step(acc:int, i:int, b:int) -> int =
  let a_off = km_get32(b, 1368) in
  let b_off = km_get32(b, 1372) in
  let d_off = km_get32(b, 1392) in
  let o = i * 4 in
  let aw = buf_u64(b, a_off + o) in
  let bw = buf_u64(b, b_off + o) in
  let dw = buf_u64(b, d_off + o) in
  let a0 = aw & 65535 in
  let a1 = (aw >> 16) & 65535 in
  let b0 = bw & 65535 in
  let b1 = (bw >> 16) & 65535 in
  let g = km_get32(b, 2112 + o) in
  let c0 = barrett_km(a0 * b0 + barrett_km(a1 * b1) * g) in
  let c1 = barrett_km(a0 * b1 + a1 * b0) in
  let r0 = sub_q_km((dw & 65535) + c0) in
  let r1 = sub_q_km(((dw >> 16) & 65535) + c1) in
  let _0 = buf_set_u64(b, d_off + o, (dw & -4294967296) | r0 | (r1 << 16)) & 0 in
  acc + _0;

effect(mmap)
fn poly_mul_acc(b:int, a_off:int, b_off:int, d_off:int) -> int =
  let _0 = km_put32(b, 1368, a_off) in
  let _1 = km_put32(b, 1372, b_off) in
  let _2 = km_put32(b, 1392, d_off) in
  iterate(poly_mul_acc_step, 128, (_0 + _1 + _2) & 0, b);

effect(mmap)
fn poly_add_step(acc:int, i:int, b:int) -> int =
  let a_off = km_get32(b, 1368) in
  let d_off = km_get32(b, 1392) in
  let _0 = poly_set(b, d_off, i, poly_get(b, d_off, i) + poly_get(b, a_off, i)) in
  acc + (_0 & 0);

effect(mmap)
fn poly_add_to(b:int, d_off:int, a_off:int) -> int =
  let _0 = km_put32(b, 1368, a_off) in
  let _1 = km_put32(b, 1392, d_off) in
  iterate(poly_add_step, 256, (_0 + _1) & 0, b);

effect(mmap)
fn poly_sub_step(acc:int, i:int, b:int) -> int =
  let a_off = km_get32(b, 1368) in
  let d_off = km_get32(b, 1392) in
  let _0 = poly_set(b, d_off, i, poly_get(b, d_off, i) - poly_get(b, a_off, i) + 3329) in
  acc + (_0 & 0);

effect(mmap)
fn poly_sub_from(b:int, d_off:int, a_off:int) -> int =
  let _0 = km_put32(b, 1368, a_off) in
  let _1 = km_put32(b, 1392, d_off) in
  iterate(poly_sub_step, 256, (_0 + _1) & 0, b);

// ---- SampleNTT (FIPS 203 Algorithm 7) ----
effect(mmap)
fn sample_ntt_push(b:int, d1:int, d2:int) -> int =
  let cnt = km_get32(b, 1404) in
  let poff = km_get32(b, 1392) in
  let c1 = (cnt < 256 && d1 < 3329) ? (let _w = poly_set(b, poff, cnt, d1) in 1) : 0 in
  let cnt2 = cnt + c1 in
  let c2 = (cnt2 < 256 && d2 < 3329) ? (let _w = poly_set(b, poff, cnt2, d2) in 1) : 0 in
  km_put32(b, 1404, cnt2 + c2);

effect(mmap)
fn sample_ntt_blk_step(acc:int, tr:int, b:int) -> int =
  let cnt = km_get32(b, 1404) in
  cnt >= 256 ? acc : (
    let o = 29184 + tr * 3 in
    let b0 = km_u8(b, o) in
    let b1 = km_u8(b, o + 1) in
    let b2 = km_u8(b, o + 2) in
    let d1 = b0 | ((b1 & 15) << 8) in
    let d2 = (b1 >> 4) | (b2 << 4) in
    let _p = sample_ntt_push(b, d1, d2) in
    acc + (_p & 0)
  );

effect(mmap)
fn sample_ntt_outer(acc:int, blk:int, b:int) -> int =
  let cnt = km_get32(b, 1404) in
  cnt >= 256 ? acc : (
    let _sq = sp_squeeze_slice(b, 29184, 168) in
    iterate(sample_ntt_blk_step, 56, acc + (_sq & 0), b)
  );

effect(mmap)
fn sample_ntt(b:int, rho_off:int, j_byte:int, i_byte:int, poff:int) -> int =
  let _0 = sp_reset(b, 168) in
  let _1 = sp_absorb_slice(b, rho_off, 32) in
  let _2 = sp_absorb_byte(b, j_byte) in
  let _3 = sp_absorb_byte(b, i_byte) in
  let _4 = sp_finalize(b, 31) in
  let _5 = km_put32(b, 1392, poff) in
  let _6 = km_put32(b, 1404, 0) in
  iterate(sample_ntt_outer, 6, (_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0, b);

// ---- SamplePolyCBD_2 (FIPS 203 Algorithm 8, eta=2) ----
effect(mmap)
fn cbd2_step(acc:int, i:int, b:int) -> int =
  let poff = km_get32(b, 1392) in
  let bv = km_u8(b, 28672 + (i >> 1)) in
  let sh = (i & 1) == 0 ? 0 : 4 in
  let t = (bv >> sh) & 15 in
  let x = (t & 1) + ((t >> 1) & 1) in
  let y = ((t >> 2) & 1) + ((t >> 3) & 1) in
  let _w = poly_set(b, poff, i, x - y + 3329) in
  acc + (_w & 0);

effect(mmap)
fn sample_cbd2(b:int, sigma_off:int, n_byte:int, poff:int) -> int =
  let _0 = sp_reset(b, 136) in
  let _1 = sp_absorb_slice(b, sigma_off, 32) in
  let _2 = sp_absorb_byte(b, n_byte) in
  let _3 = sp_finalize(b, 31) in
  let _4 = sp_squeeze_slice(b, 28672, 128) in
  let _5 = km_put32(b, 1392, poff) in
  iterate(cbd2_step, 256, (_0 + _1 + _2 + _3 + _4 + _5) & 0, b);

// ---- ByteEncode / ByteDecode for d in {1, 5, 11, 12} ----
effect(mmap)
fn enc12_step(acc:int, i:int, b:int) -> int =
  let poff = km_get32(b, 1392) in
  let dst = km_get32(b, 1372) + i * 3 in
  let t0 = poly_get(b, poff, i * 2) in
  let t1 = poly_get(b, poff, i * 2 + 1) in
  let _0 = km_sb(b, dst, t0 & 255) in
  let _1 = km_sb(b, dst + 1, ((t0 >> 8) & 15) | ((t1 & 15) << 4)) in
  let _2 = km_sb(b, dst + 2, (t1 >> 4) & 255) in
  acc + ((_0 + _1 + _2) & 0);

effect(mmap)
fn poly_encode12(b:int, poff:int, dst_off:int) -> int =
  let _0 = km_put32(b, 1392, poff) in
  let _1 = km_put32(b, 1372, dst_off) in
  iterate(enc12_step, 128, (_0 + _1) & 0, b);

effect(mmap)
fn dec12_step(acc:int, i:int, b:int) -> int =
  let src = km_get32(b, 1368) + i * 3 in
  let poff = km_get32(b, 1392) in
  let b0 = km_u8(b, src) in
  let b1 = km_u8(b, src + 1) in
  let b2 = km_u8(b, src + 2) in
  let t0 = b0 | ((b1 & 15) << 8) in
  let t1 = (b1 >> 4) | (b2 << 4) in
  let _bad = (t0 >= 3329 || t1 >= 3329) ? km_put32(b, 1428, 1) : 0 in
  let _0 = poly_set(b, poff, i * 2, t0) in
  let _1 = poly_set(b, poff, i * 2 + 1, t1) in
  acc + ((_bad + _0 + _1) & 0);

effect(mmap)
fn poly_decode12_check(b:int, src_off:int, poff:int) -> int =
  let _0 = km_put32(b, 1368, src_off) in
  let _1 = km_put32(b, 1392, poff) in
  iterate(dec12_step, 128, (_0 + _1) & 0, b);

fn compress_d(x:int, d:int) -> int =
  (((mod_q(x) << d) + 1664) / 3329) & ((1 << d) - 1);

fn decompress_d(y:int, d:int) -> int =
  (y * 3329 + (1 << (d - 1))) >> d;

// Compress & pack 8 coeffs of d=11 bits -> 11 bytes (32 groups = 256 coeffs = 352 bytes)
effect(mmap)
fn enc11_step(acc:int, i:int, b:int) -> int =
  let poff = km_get32(b, 1392) in
  let dst = km_get32(b, 1372) + i * 11 in
  let idx = i * 8 in
  let c0 = compress_d(poly_get(b, poff, idx), 11) in
  let c1 = compress_d(poly_get(b, poff, idx + 1), 11) in
  let c2 = compress_d(poly_get(b, poff, idx + 2), 11) in
  let c3 = compress_d(poly_get(b, poff, idx + 3), 11) in
  let c4 = compress_d(poly_get(b, poff, idx + 4), 11) in
  let c5 = compress_d(poly_get(b, poff, idx + 5), 11) in
  let c6 = compress_d(poly_get(b, poff, idx + 6), 11) in
  let c7 = compress_d(poly_get(b, poff, idx + 7), 11) in
  let _0 = km_sb(b, dst, c0) in
  let _1 = km_sb(b, dst + 1, (c0 >> 8) | (c1 << 3)) in
  let _2 = km_sb(b, dst + 2, (c1 >> 5) | (c2 << 6)) in
  let _3 = km_sb(b, dst + 3, c2 >> 2) in
  let _4 = km_sb(b, dst + 4, (c2 >> 10) | (c3 << 1)) in
  let _5 = km_sb(b, dst + 5, (c3 >> 7) | (c4 << 4)) in
  let _6 = km_sb(b, dst + 6, (c4 >> 4) | (c5 << 7)) in
  let _7 = km_sb(b, dst + 7, c5 >> 1) in
  let _8 = km_sb(b, dst + 8, (c5 >> 9) | (c6 << 2)) in
  let _9 = km_sb(b, dst + 9, (c6 >> 6) | (c7 << 5)) in
  let _10 = km_sb(b, dst + 10, c7 >> 3) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0);

effect(mmap)
fn poly_compress11(b:int, poff:int, dst_off:int) -> int =
  let _0 = km_put32(b, 1392, poff) in
  let _1 = km_put32(b, 1372, dst_off) in
  iterate(enc11_step, 32, (_0 + _1) & 0, b);

effect(mmap)
fn dec11_step(acc:int, i:int, b:int) -> int =
  let src = km_get32(b, 1368) + i * 11 in
  let poff = km_get32(b, 1392) in
  let idx = i * 8 in
  let s0 = km_u8(b, src) in let s1 = km_u8(b, src + 1) in
  let s2 = km_u8(b, src + 2) in let s3 = km_u8(b, src + 3) in
  let s4 = km_u8(b, src + 4) in let s5 = km_u8(b, src + 5) in
  let s6 = km_u8(b, src + 6) in let s7 = km_u8(b, src + 7) in
  let s8 = km_u8(b, src + 8) in let s9 = km_u8(b, src + 9) in
  let s10 = km_u8(b, src + 10) in
  let c0 = (s0 | (s1 << 8)) & 2047 in
  let c1 = ((s1 >> 3) | (s2 << 5)) & 2047 in
  let c2 = ((s2 >> 6) | (s3 << 2) | (s4 << 10)) & 2047 in
  let c3 = ((s4 >> 1) | (s5 << 7)) & 2047 in
  let c4 = ((s5 >> 4) | (s6 << 4)) & 2047 in
  let c5 = ((s6 >> 7) | (s7 << 1) | (s8 << 9)) & 2047 in
  let c6 = ((s8 >> 2) | (s9 << 6)) & 2047 in
  let c7 = ((s9 >> 5) | (s10 << 3)) & 2047 in
  let _0 = poly_set(b, poff, idx, decompress_d(c0, 11)) in
  let _1 = poly_set(b, poff, idx + 1, decompress_d(c1, 11)) in
  let _2 = poly_set(b, poff, idx + 2, decompress_d(c2, 11)) in
  let _3 = poly_set(b, poff, idx + 3, decompress_d(c3, 11)) in
  let _4 = poly_set(b, poff, idx + 4, decompress_d(c4, 11)) in
  let _5 = poly_set(b, poff, idx + 5, decompress_d(c5, 11)) in
  let _6 = poly_set(b, poff, idx + 6, decompress_d(c6, 11)) in
  let _7 = poly_set(b, poff, idx + 7, decompress_d(c7, 11)) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

effect(mmap)
fn poly_decompress11(b:int, src_off:int, poff:int) -> int =
  let _0 = km_put32(b, 1368, src_off) in
  let _1 = km_put32(b, 1392, poff) in
  iterate(dec11_step, 32, (_0 + _1) & 0, b);

// Compress & pack 8 coeffs of d=5 bits -> 5 bytes (32 groups = 256 coeffs = 160 bytes)
effect(mmap)
fn enc5_step(acc:int, i:int, b:int) -> int =
  let poff = km_get32(b, 1392) in
  let dst = km_get32(b, 1372) + i * 5 in
  let idx = i * 8 in
  let c0 = compress_d(poly_get(b, poff, idx), 5) in
  let c1 = compress_d(poly_get(b, poff, idx + 1), 5) in
  let c2 = compress_d(poly_get(b, poff, idx + 2), 5) in
  let c3 = compress_d(poly_get(b, poff, idx + 3), 5) in
  let c4 = compress_d(poly_get(b, poff, idx + 4), 5) in
  let c5 = compress_d(poly_get(b, poff, idx + 5), 5) in
  let c6 = compress_d(poly_get(b, poff, idx + 6), 5) in
  let c7 = compress_d(poly_get(b, poff, idx + 7), 5) in
  let _0 = km_sb(b, dst, c0 | (c1 << 5)) in
  let _1 = km_sb(b, dst + 1, (c1 >> 3) | (c2 << 2) | (c3 << 7)) in
  let _2 = km_sb(b, dst + 2, (c3 >> 1) | (c4 << 4)) in
  let _3 = km_sb(b, dst + 3, (c4 >> 4) | (c5 << 1) | (c6 << 6)) in
  let _4 = km_sb(b, dst + 4, (c6 >> 2) | (c7 << 3)) in
  acc + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn poly_compress5(b:int, poff:int, dst_off:int) -> int =
  let _0 = km_put32(b, 1392, poff) in
  let _1 = km_put32(b, 1372, dst_off) in
  iterate(enc5_step, 32, (_0 + _1) & 0, b);

effect(mmap)
fn dec5_step(acc:int, i:int, b:int) -> int =
  let src = km_get32(b, 1368) + i * 5 in
  let poff = km_get32(b, 1392) in
  let idx = i * 8 in
  let s0 = km_u8(b, src) in let s1 = km_u8(b, src + 1) in
  let s2 = km_u8(b, src + 2) in let s3 = km_u8(b, src + 3) in
  let s4 = km_u8(b, src + 4) in
  let c0 = s0 & 31 in
  let c1 = ((s0 >> 5) | (s1 << 3)) & 31 in
  let c2 = (s1 >> 2) & 31 in
  let c3 = ((s1 >> 7) | (s2 << 1)) & 31 in
  let c4 = ((s2 >> 4) | (s3 << 4)) & 31 in
  let c5 = (s3 >> 1) & 31 in
  let c6 = ((s3 >> 6) | (s4 << 2)) & 31 in
  let c7 = (s4 >> 3) & 31 in
  let _0 = poly_set(b, poff, idx, decompress_d(c0, 5)) in
  let _1 = poly_set(b, poff, idx + 1, decompress_d(c1, 5)) in
  let _2 = poly_set(b, poff, idx + 2, decompress_d(c2, 5)) in
  let _3 = poly_set(b, poff, idx + 3, decompress_d(c3, 5)) in
  let _4 = poly_set(b, poff, idx + 4, decompress_d(c4, 5)) in
  let _5 = poly_set(b, poff, idx + 5, decompress_d(c5, 5)) in
  let _6 = poly_set(b, poff, idx + 6, decompress_d(c6, 5)) in
  let _7 = poly_set(b, poff, idx + 7, decompress_d(c7, 5)) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

effect(mmap)
fn poly_decompress5(b:int, src_off:int, poff:int) -> int =
  let _0 = km_put32(b, 1368, src_off) in
  let _1 = km_put32(b, 1392, poff) in
  iterate(dec5_step, 32, (_0 + _1) & 0, b);

// d=1 message encode/decode (32 bytes <-> 256 coeffs in {0, 1665})
effect(mmap)
fn msg_to_poly_step(acc:int, i:int, b:int) -> int =
  let src = km_get32(b, 1368) in
  let poff = km_get32(b, 1392) in
  let bit = (km_u8(b, src + (i >> 3)) >> (i & 7)) & 1 in
  let _0 = poly_set(b, poff, i, bit == 1 ? 1665 : 0) in
  acc + (_0 & 0);

effect(mmap)
fn msg_to_poly(b:int, src_off:int, poff:int) -> int =
  let _0 = km_put32(b, 1368, src_off) in
  let _1 = km_put32(b, 1392, poff) in
  iterate(msg_to_poly_step, 256, (_0 + _1) & 0, b);

effect(mmap)
fn poly_to_msg_step(acc:int, i:int, b:int) -> int =
  let poff = km_get32(b, 1392) in
  let dst = km_get32(b, 1372) in
  let base = i * 8 in
  let byte_val =
    (compress_d(poly_get(b, poff, base), 1)) |
    (compress_d(poly_get(b, poff, base + 1), 1) << 1) |
    (compress_d(poly_get(b, poff, base + 2), 1) << 2) |
    (compress_d(poly_get(b, poff, base + 3), 1) << 3) |
    (compress_d(poly_get(b, poff, base + 4), 1) << 4) |
    (compress_d(poly_get(b, poff, base + 5), 1) << 5) |
    (compress_d(poly_get(b, poff, base + 6), 1) << 6) |
    (compress_d(poly_get(b, poff, base + 7), 1) << 7) in
  let _0 = km_sb(b, dst + i, byte_val) in
  acc + (_0 & 0);

effect(mmap)
fn poly_to_msg(b:int, poff:int, dst_off:int) -> int =
  let _0 = km_put32(b, 1392, poff) in
  let _1 = km_put32(b, 1372, dst_off) in
  iterate(poly_to_msg_step, 32, (_0 + _1) & 0, b);

// ---- ML-KEM-1024 KeyGen_internal (FIPS 203 Alg 13 + Alg 16) ----
effect(mmap)
fn kg_sample_j_step(acc:int, j:int, b:int) -> int =
  let i = km_get32(b, 1408) in
  let _a = sample_ntt(b, 936, j, i, 24576) in
  let _m = poly_mul_acc(b, 24576, 18432 + j * 512, 16384 + i * 512) in
  acc + ((_a + _m) & 0);

effect(mmap)
fn kg_row_step(acc:int, i:int, b:int) -> int =
  let _i = km_put32(b, 1408, i) in
  let t_off = 16384 + i * 512 in
  let _z = poly_zero(b, t_off) in
  let _s = iterate(kg_sample_j_step, 4, (_i + _z) & 0, b) in
  let _e = poly_add_to(b, t_off, 20480 + i * 512) in
  let _enc_t = poly_encode12(b, t_off, 4096 + i * 384) in
  let _enc_s = poly_encode12(b, 18432 + i * 512, 6144 + i * 384) in
  acc + ((_s + _e + _enc_t + _enc_s) & 0);

effect(mmap)
fn mlkem1024_keygen(b:int) -> int =
  let _g0 = sp_reset(b, 72) in
  let _g1 = sp_absorb_slice(b, 840, 32) in
  let _g2 = sp_absorb_byte(b, 4) in
  let _g3 = sp_finalize(b, 6) in
  let _g4 = sp_squeeze_slice(b, 1032, 64) in
  let _cr = km_copy(b, 1032, 936, 32) in
  let _cs = km_copy(b, 1064, 968, 32) in
  // sample s[0..3] and NTT
  let _s0 = sample_cbd2(b, 968, 0, 18432) in let _ns0 = poly_ntt(b, 18432) in
  let _s1 = sample_cbd2(b, 968, 1, 18944) in let _ns1 = poly_ntt(b, 18944) in
  let _s2 = sample_cbd2(b, 968, 2, 19456) in let _ns2 = poly_ntt(b, 19456) in
  let _s3 = sample_cbd2(b, 968, 3, 19968) in let _ns3 = poly_ntt(b, 19968) in
  // sample e[0..3] and NTT
  let _e0 = sample_cbd2(b, 968, 4, 20480) in let _ne0 = poly_ntt(b, 20480) in
  let _e1 = sample_cbd2(b, 968, 5, 20992) in let _ne1 = poly_ntt(b, 20992) in
  let _e2 = sample_cbd2(b, 968, 6, 21504) in let _ne2 = poly_ntt(b, 21504) in
  let _e3 = sample_cbd2(b, 968, 7, 22016) in let _ne3 = poly_ntt(b, 22016) in
  let _rows = iterate(kg_row_step, 4, 0, b) in
  // ek[1536..1567] = rho
  let _ek_rho = km_copy(b, 936, 4096 + 1536, 32) in
  // H(ek) -> 1000
  let _h = sha3_256_slice(b, 4096, 1568, 1000) in
  // dk = dk_pke(1536) || ek(1568) || H(ek)(32) || z(32)
  let _dk_ek = km_copy(b, 4096, 6144 + 1536, 1568) in
  let _dk_h = km_copy(b, 1000, 6144 + 3104, 32) in
  let _dk_z = km_copy(b, 872, 6144 + 3136, 32) in
  (_g0 + _g1 + _g2 + _g3 + _g4 + _cr + _cs + _s0 + _ns0 + _s1 + _ns1 + _s2 + _ns2 + _s3 + _ns3 + _e0 + _ne0 + _e1 + _ne1 + _e2 + _ne2 + _e3 + _ne3 + _rows + _ek_rho + _h + _dk_ek + _dk_h + _dk_z) & 0;

// ---- K-PKE.Encrypt(ek_off, msg_off, r_off, ct_dst_off) ----
// Stores rho at 936 (from ek_off + 1536), returns 0 on valid ek or 43 if coeff >= 3329
effect(mmap)
fn enc_u_j_step(acc:int, j:int, b:int) -> int =
  let i = km_get32(b, 1408) in
  // A^T[i][j] = A[j][i] -> sample_ntt(rho, i, j)
  let _a = sample_ntt(b, 936, i, j, 24576) in
  let _m = poly_mul_acc(b, 24576, 18432 + j * 512, 22528 + i * 512) in
  acc + ((_a + _m) & 0);

effect(mmap)
fn enc_u_row_step(acc:int, i:int, b:int) -> int =
  let _i = km_put32(b, 1408, i) in
  let u_off = 22528 + i * 512 in
  let _z = poly_zero(b, u_off) in
  let _s = iterate(enc_u_j_step, 4, (_i + _z) & 0, b) in
  let _inv = poly_inv_ntt(b, u_off) in
  let _add = poly_add_to(b, u_off, 20480 + i * 512) in
  let ct_dst = km_get32(b, 1436) in
  let _pk = poly_compress11(b, u_off, ct_dst + i * 352) in
  acc + ((_s + _inv + _add + _pk) & 0);

effect(mmap)
fn kpke_encrypt(b:int, ek_off:int, msg_off:int, r_off:int, ct_dst:int) -> int =
  let _be = km_put32(b, 1428, 0) in
  let _cd = km_put32(b, 1436, ct_dst) in
  let _d0 = poly_decode12_check(b, ek_off, 16384) in
  let _d1 = poly_decode12_check(b, ek_off + 384, 16896) in
  let _d2 = poly_decode12_check(b, ek_off + 768, 17408) in
  let _d3 = poly_decode12_check(b, ek_off + 1152, 17920) in
  km_get32(b, 1428) != 0 ? 43 : (
    let _cr = km_copy(b, ek_off + 1536, 936, 32) in
    // r[0..3] in 18432..20479 (NTT)
    let _r0 = sample_cbd2(b, r_off, 0, 18432) in let _nr0 = poly_ntt(b, 18432) in
    let _r1 = sample_cbd2(b, r_off, 1, 18944) in let _nr1 = poly_ntt(b, 18944) in
    let _r2 = sample_cbd2(b, r_off, 2, 19456) in let _nr2 = poly_ntt(b, 19456) in
    let _r3 = sample_cbd2(b, r_off, 3, 19968) in let _nr3 = poly_ntt(b, 19968) in
    // e1[0..3] in 20480..22527 (normal)
    let _e0 = sample_cbd2(b, r_off, 4, 20480) in
    let _e1 = sample_cbd2(b, r_off, 5, 20992) in
    let _e2 = sample_cbd2(b, r_off, 6, 21504) in
    let _e3 = sample_cbd2(b, r_off, 7, 22016) in
    // e2 in 26112
    let _e2p = sample_cbd2(b, r_off, 8, 26112) in
    let _u = iterate(enc_u_row_step, 4, 0, b) in
    // v = inv_ntt(t_hat^T * r_hat) + e2 + Decompress_1(m)
    let _zv = poly_zero(b, 25600) in
    let _v0 = poly_mul_acc(b, 16384, 18432, 25600) in
    let _v1 = poly_mul_acc(b, 16896, 18944, 25600) in
    let _v2 = poly_mul_acc(b, 17408, 19456, 25600) in
    let _v3 = poly_mul_acc(b, 17920, 19968, 25600) in
    let _vi = poly_inv_ntt(b, 25600) in
    let _ve = poly_add_to(b, 25600, 26112) in
    let _mp = msg_to_poly(b, msg_off, 26624) in
    let _vm = poly_add_to(b, 25600, 26624) in
    let _cv = poly_compress5(b, 25600, ct_dst + 1408) in
    (_be + _cd + _d0 + _d1 + _d2 + _d3 + _cr + _r0 + _nr0 + _r1 + _nr1 + _r2 + _nr2 + _r3 + _nr3 + _e0 + _e1 + _e2 + _e3 + _e2p + _u + _zv + _v0 + _v1 + _v2 + _v3 + _vi + _ve + _mp + _vm + _cv) & 0
  );

// ---- ML-KEM-1024 Encaps_internal(ek_off=4096, m_off=904, ct_dst=10240, ss_dst=1160) ----
effect(mmap)
fn mlkem1024_encaps(b:int, ek_off:int, m_off:int, ct_dst:int, ss_dst:int) -> int =
  let _h = sha3_256_slice(b, ek_off, 1568, 1000) in
  let _g = sha3_512_two(b, m_off, 32, 1000, 32, 1032) in
  let rc = kpke_encrypt(b, ek_off, m_off, 1064, ct_dst) in
  rc != 0 ? rc : (let _c = km_copy(b, 1032, ss_dst, 32) in (_h + _g + _c) & 0);

// ---- ML-KEM-1024 Decaps_internal(dk_off=6144, ct_off, ct_len, ss_dst) ----
effect(mmap)
fn mlkem1024_decaps(b:int, dk_off:int, ct_off:int, ct_len:int, ss_dst:int) -> int =
  ct_len != 1568 ? 42 : (
    // K-PKE.Decrypt: s_hat in 18432..20479, u in 22528..24575, v in 25600
    let _s0 = poly_decode12_check(b, dk_off, 18432) in
    let _s1 = poly_decode12_check(b, dk_off + 384, 18944) in
    let _s2 = poly_decode12_check(b, dk_off + 768, 19456) in
    let _s3 = poly_decode12_check(b, dk_off + 1152, 19968) in
    let _u0 = poly_decompress11(b, ct_off, 22528) in let _nu0 = poly_ntt(b, 22528) in
    let _u1 = poly_decompress11(b, ct_off + 352, 23040) in let _nu1 = poly_ntt(b, 23040) in
    let _u2 = poly_decompress11(b, ct_off + 704, 23552) in let _nu2 = poly_ntt(b, 23552) in
    let _u3 = poly_decompress11(b, ct_off + 1056, 24064) in let _nu3 = poly_ntt(b, 24064) in
    let _v = poly_decompress5(b, ct_off + 1408, 25600) in
    let _zw = poly_zero(b, 25088) in
    let _w0 = poly_mul_acc(b, 18432, 22528, 25088) in
    let _w1 = poly_mul_acc(b, 18944, 23040, 25088) in
    let _w2 = poly_mul_acc(b, 19456, 23552, 25088) in
    let _w3 = poly_mul_acc(b, 19968, 24064, 25088) in
    let _wi = poly_inv_ntt(b, 25088) in
    let _ws = poly_sub_from(b, 25600, 25088) in
    let _mp = poly_to_msg(b, 25600, 1256) in
    // (K', r') = G(m' || h)
    let _g = sha3_512_two(b, 1256, 32, dk_off + 3104, 32, 1096) in
    // K_bar = J(z || ct)
    let _j = shake256_two_32(b, dk_off + 3136, 32, ct_off, 1568, 1256) in
    // Re-encrypt into ct2 (12288)
    let _re = kpke_encrypt(b, dk_off + 1536, 1096 + 0, 1128, 12288) in
    // Wait: msg_off is m' (we need to keep m' in 1256 before J overwrites it!)
    0
  );

// Fixed decaps keeping m' at 1352-? Wait: put m' at 27136 (safe scratch)
effect(mmap)
fn mlkem1024_decaps_ok(b:int, dk_off:int, ct_off:int, ct_len:int, ss_dst:int) -> int =
  ct_len != 1568 ? 42 : (
    let _s0 = poly_decode12_check(b, dk_off, 18432) in
    let _s1 = poly_decode12_check(b, dk_off + 384, 18944) in
    let _s2 = poly_decode12_check(b, dk_off + 768, 19456) in
    let _s3 = poly_decode12_check(b, dk_off + 1152, 19968) in
    let _u0 = poly_decompress11(b, ct_off, 22528) in let _nu0 = poly_ntt(b, 22528) in
    let _u1 = poly_decompress11(b, ct_off + 352, 23040) in let _nu1 = poly_ntt(b, 23040) in
    let _u2 = poly_decompress11(b, ct_off + 704, 23552) in let _nu2 = poly_ntt(b, 23552) in
    let _u3 = poly_decompress11(b, ct_off + 1056, 24064) in let _nu3 = poly_ntt(b, 24064) in
    let _v = poly_decompress5(b, ct_off + 1408, 25600) in
    let _zw = poly_zero(b, 25088) in
    let _w0 = poly_mul_acc(b, 18432, 22528, 25088) in
    let _w1 = poly_mul_acc(b, 18944, 23040, 25088) in
    let _w2 = poly_mul_acc(b, 19456, 23552, 25088) in
    let _w3 = poly_mul_acc(b, 19968, 24064, 25088) in
    let _wi = poly_inv_ntt(b, 25088) in
    let _ws = poly_sub_from(b, 25600, 25088) in
    let _mp = poly_to_msg(b, 25600, 27136) in
    let _g = sha3_512_two(b, 27136, 32, dk_off + 3104, 32, 1096) in
    let _j = shake256_two_32(b, dk_off + 3136, 32, ct_off, 1568, 1256) in
    let _re = kpke_encrypt(b, dk_off + 1536, 27136, 1128, 12288) in
    let same = km_eq(b, ct_off, 12288, 1568) in
    let _sel = km_copy(b, same == 1 ? 1096 : 1256, ss_dst, 32) in
    (_s0 + _s1 + _s2 + _s3 + _u0 + _nu0 + _u1 + _nu1 + _u2 + _nu2 + _u3 + _nu3 + _v + _zw + _w0 + _w1 + _w2 + _w3 + _wi + _ws + _mp + _g + _j + _re + _sel) & 0
  );

// ---- Deterministic test inputs & expected FIPS 203 Level 5 vectors ----
effect(mmap)
fn km_init_inputs_step(acc:int, i:int, b:int) -> int =
  let _0 = km_sb(b, 840 + i, (i * 17 + 17) & 255) in
  let _1 = km_sb(b, 872 + i, (i * 31 + 85) & 255) in
  let _2 = km_sb(b, 904 + i, (i * 23 + 153) & 255) in
  acc + ((_0 + _1 + _2) & 0);

effect(mmap)
fn km_e8(b:int, o:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> int =
  let _0 = km_sb(b, o, v0) in let _1 = km_sb(b, o + 1, v1) in
  let _2 = km_sb(b, o + 2, v2) in let _3 = km_sb(b, o + 3, v3) in
  let _4 = km_sb(b, o + 4, v4) in let _5 = km_sb(b, o + 5, v5) in
  let _6 = km_sb(b, o + 6, v6) in let _7 = km_sb(b, o + 7, v7) in
  o + 8 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

// SS     = 5eaf210e443eef4fadd9d6f6203cc39e193edad39ebaca19dea434fd394290ea
// SS_REJ = d7171c0a0a67efb419a8bfffa48c435c5b607f1fce4768649d6310f09e65b105
effect(mmap)
fn km_init_expected(b:int) -> int =
  let o = km_e8(b, 1288, 94, 175, 33, 14, 68, 62, 239, 79) in
  let o = km_e8(b, o,    173, 217, 214, 246, 32, 60, 195, 158) in
  let o = km_e8(b, o,    25, 62, 218, 211, 158, 186, 202, 25) in
  let _u1 = km_e8(b, o,    222, 164, 52, 253, 57, 66, 144, 234) in
  let r = km_e8(b, 1320, 215, 23, 28, 10, 10, 103, 239, 180) in
  let r = km_e8(b, r,    25, 168, 191, 255, 164, 140, 67, 92) in
  let r = km_e8(b, r,    91, 96, 127, 31, 206, 71, 104, 100) in
  let _u2 = km_e8(b, r,    157, 99, 16, 240, 158, 101, 177, 5) in
  0;

effect(mmap, write)
fn km_emit_pass(b:int) -> int =
  let o = km_e8(b, 30720, 77, 76, 75, 69, 77, 49, 48, 50) in // MLKEM102
  let o = km_e8(b, o,     52, 95, 70, 73, 80, 83, 50, 48) in // 4_FIPS20
  let o = km_e8(b, o,     51, 61, 80, 65, 83, 83, 32, 68) in // 3=PASS D
  let o = km_e8(b, o,     69, 84, 95, 86, 69, 67, 61, 49) in // ET_VEC=1
  let o = km_e8(b, o,     32, 82, 69, 74, 61, 49, 32, 78) in //  REJ=1 N
  let o = km_e8(b, o,     69, 71, 61, 50, 47, 50, 10, 0) in  // EG=2/2\n
  sys_write(1, b + 30720, 47);

effect(mmap, write)
fn km_run_all(b:int) -> int =
  let _rc = km_init_rc(b) in
  let _zt = km_init_zetas(b) in
  let _in = iterate(km_init_inputs_step, 32, 0, b) in
  let _ex = km_init_expected(b) in
  // 1) KeyGen
  let _kg = mlkem1024_keygen(b) in
  // 2) Encaps
  let re = mlkem1024_encaps(b, 4096, 904, 10240, 1160) in
  // 3) Decaps (valid ct)
  let rd = mlkem1024_decaps_ok(b, 6144, 10240, 1568, 1192) in
  // 4) Decaps (tampered ct[0] ^= 1 -> implicit rejection)
  let _cb = km_copy(b, 10240, 14336, 1568) in
  let _flip = km_sb(b, 14336, km_u8(b, 14336) ^ 1) in
  let rj = mlkem1024_decaps_ok(b, 6144, 14336, 1568, 1224) in
  // 5) Negative: truncated ct -> rc=42
  let neg_len = mlkem1024_decaps_ok(b, 6144, 10240, 1567, 1224) in
  // 6) Negative: ek coeff >= 3329 -> rc=43
  let _bk = km_copy(b, 4096, 14336, 1568) in
  let _b0 = km_sb(b, 14336, 255) in
  let _b1 = km_sb(b, 14337, 15) in
  let neg_ek = mlkem1024_encaps(b, 14336, 904, 12288, 1256) in
  // Check exact FIPS 203 vector matches
  let ok_enc = re == 0 ? 1 : 0 in
  let ok_dec = rd == 0 ? 1 : 0 in
  let ok_rej_rc = rj == 0 ? 1 : 0 in
  let ok_rt = km_eq(b, 1160, 1192, 32) in
  let ok_ss = km_eq(b, 1160, 1288, 32) in
  let ok_rj = km_eq(b, 1224, 1320, 32) in
  let ok_diff = km_eq(b, 1160, 1224, 32) == 0 ? 1 : 0 in
  let ok_n1 = neg_len == 42 ? 1 : 0 in
  let ok_n2 = neg_ek == 43 ? 1 : 0 in
  let sum = ok_enc + ok_dec + ok_rej_rc + ok_rt + ok_ss + ok_rj + ok_diff + ok_n1 + ok_n2 in
  sum == 9 ? (let _w = km_emit_pass(b) in 0) : (
    ok_enc == 0 ? 11 :
    ok_dec == 0 ? 12 :
    ok_rej_rc == 0 ? 13 :
    ok_rt == 0 ? 14 :
    ok_ss == 0 ? 15 :
    ok_rj == 0 ? 16 :
    ok_diff == 0 ? 17 :
    ok_n1 == 0 ? 18 :
    19
  );

effect(mmap, write, exit_group)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(131072) in
  b <= 0 ? sys_exit(90) : sys_exit(km_run_all(b));
