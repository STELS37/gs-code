// Module: tools/gs-atlas/gs_fed_transport.gs
// Role: Standalone pure-GS zero-libc content-addressed bundle transport helper (TCP, zero SSH keys).
// Returns: Exit code 0 on verified transfer/resume; fail-closed RC=1 on bad token or 1-byte tamper.
// Effects: Single 1 MiB anonymous sys_mmap_rw arena; streams AEAD-framed chunks over TCP (FD_DELTA=0).
// Safety: RFC 8439 ChaCha20-Poly1305 AEAD, per-chunk SHA-256 + whole-bundle digest, ephemeral token auth.
// Invariants: DET=2/2 zero-libc ELF64 (zero brk), fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
// tools/gs-atlas/gs_fed_transport.gs
// DE3-FED-TRANSPORT-225400 (salt 225400..225409)
// Standalone pure-GS zero-libc content-addressed bundle transport helper.
// Transfers binary archives/bundles over TCP with zero SSH keys using:
//   - RFC 8439 ChaCha20-Poly1305 AEAD framing (5-byte clear header as AAD)
//   - Chunked streaming with per-chunk SHA-256 verification + whole-bundle digest pinning
//   - Resume support (resume from chunk index after partial transfer)
//   - One-time ephemeral pairing token auth (fail-closed RC=1 on bad token or 1-byte tamper)
// Single 1 MiB anonymous sys_mmap_rw arena, zero libc, zero brk, FD_DELTA=0.

import "std/sha256.gs"

// Module: GS-SSH-REPL-PQC (FIPS 203 ML-KEM-768 + SHAKE256 Hybrid Combiner)
// Salt block: 225980..225989
// Embedded inside gs_fed_transport 4 MiB arena at offset 2621440 (1 MiB slice).
//
// Arena layout (1,048,576 bytes):
//   0..199       : Keccak-f[1600] state A[0..24] (25 x u64)
//   256..455     : Keccak scratch B[0..24] (25 x u64)
//   512..551     : Keccak theta C[0..4] (5 x u64)
//   576..615     : Keccak theta D[0..4] (5 x u64)
//   640..831     : Keccak round constants RC[0..23] (24 x u64)
//   832..1031    : Keccak rotation offsets rot[0..24] (25 x u64)
//   1040..1239   : Keccak pi lane indices pi[0..24] (25 x u64)
//   1248..1447   : Keccak rate block buffer (200 B)
//   1536..2559   : ML-KEM zetas[0..127] (128 x u64)
//   2560..3583   : ML-KEM gamma[0..127] (128 x u64)
//   4096..6143   : poly0 (256 x i64)
//   6144..8191   : poly1 (256 x i64)
//   8192..10239  : poly2 (256 x i64)
//   10240..12287 : poly3 (256 x i64)
//   12288..14335 : poly4 (256 x i64)
//   14336..16383 : poly5 (256 x i64)
//   16384..22527 : s_hat[3] (3 x 2048 B)
//   22528..28671 : e_hat[3] (3 x 2048 B)
//   28672..34815 : t_hat[3] (3 x 2048 B)
//   34816..40959 : r_hat[3] (3 x 2048 B)
//   40960..47103 : u_vec[3] (3 x 2048 B)
//   47104..53247 : a_row[3] (3 x 2048 B)
//   53248..59391 : acc_vec[3] (3 x 2048 B)
//   59392..61439 : v_poly (2048 B)
//   61440..63487 : m_poly (2048 B)
//   63488..65535 : e2_poly (2048 B)
//   65536..67583 : dk_pke (1152 B)
//   67584..69631 : ek (1184 B)
//   69632..73727 : dk (2400 B)
//   73728..75775 : ct (1088 B)
//   75776..77823 : ct_re (1088 B)
//   77824..77855 : ss (32 B)
//   77856..77887 : ss_re (32 B)
//   77888..77919 : seed_d (32 B)
//   77920..77951 : seed_z (32 B)
//   77952..77983 : rho (32 B)
//   77984..78015 : sigma (32 B)
//   78016..78047 : msg_m (32 B)
//   78048..78079 : h_ek (32 B)
//   78080..78143 : g_out (64 B)
//   78144..78175 : h_ct (32 B)
//   78176..78207 : rej_k (32 B)
//   78208..78271 : prf_in (34 B)
//   78272..78335 : xof_in (34 B)
//   78336..78463 : prf_out (128 B)
//   78592..78975 : hash_in (384 B)
//   79000..80199 : j_in (1120 B: z[32] || ct[1088])
//   81920..81951 : classical_ss (32 B)
//   81952..81983 : pq_ss (32 B)
//   81984..82015 : transcript_h (32 B)
//   82016..82111 : hybrid_out (96 B: master[32] || c2s[32] || s2c[32])
//   82112..82239 : hybrid_in (122 B: domain[26] || classical[32] || pq[32] || transcript[32])
//   86016..86031 : clock_gettime timespec (16 B)
//   86032..86159 : scratch u64 vars
//   90112..94719 : CLI path buffers (9 x 512 B)
//   94720..95231 : CLI arg buffer (512 B)
//   95232..95359 : CLI config flags (128 B)
//   98304..102399: file IO scratch (4096 B)
//   106496..110591: stdout format buffer (4096 B)
//   131072..139263: selftest scratch (8192 B)

/// Read one unsigned byte at offset o from arena buffer b.
effect(mmap)
fn pq_gb(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Write one masked unsigned byte v at offset o in arena buffer b.
effect(mmap)
fn pq_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Read one 64-bit word at offset o from arena buffer b.
effect(mmap)
fn pq_g64(b:int, o:int) -> int = buf_u64(b, o);

/// Write one 64-bit word v at offset o in arena buffer b with & 0 masking.
effect(mmap)
fn pq_s64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

/// Compute 64-bit left rotation of x by r bits (0 <= r < 64) using unsigned right shift mask.
fn pq_rotl64(x:int, r:int) -> int =
  r == 0 ? x : ((x << r) | ((x >> (64 - r)) & ((1 << r) - 1)));

/// Branchless constant-time select: returns a if cond==1, b if cond==0.
fn pq_ct_sel(cond:int, a:int, b:int) -> int =
  let m = 0 - (cond & 1) in
  b ^ ((a ^ b) & m);

/// Accumulate XOR difference of one byte pair for constant-time equality.
effect(mmap)
fn pq_ct_eq_step(diff:int, i:int, b:int, oa:int, ob:int) -> int =
  diff | (pq_gb(b, oa + i) ^ pq_gb(b, ob + i));

/// Return 1 if b[oa..oa+n] equals b[ob..ob+n] in constant time, else 0.
effect(mmap)
fn pq_ct_eq(b:int, oa:int, ob:int, n:int) -> int =
  let d = iterate(pq_ct_eq_step, n, 0, b, oa, ob) in
  (((d | (0 - d)) >> 63) & 1) ^ 1;

/// Branchlessly reduce x in [0..6657] to [0..3328] modulo q=3329.
fn pq_csubq(x:int) -> int =
  let t = x - 3329 in
  t + ((t >> 63) & 3329);

/// Reduce any signed integer x to canonical [0..3328] modulo q=3329.
fn pq_modq(x:int) -> int =
  let r = x % 3329 in
  r < 0 ? (r + 3329) : r;

/// Multiply two values modulo q=3329 returning canonical [0..3328].
fn pq_mulmod(x:int, y:int) -> int =
  pq_modq(x * y);

/// Perform one square-and-multiply step for modular exponentiation mod 3329.
fn pq_powmod_step(st:int, i:int) -> int =
  let base = st & 65535 in
  let exp = (st >> 16) & 65535 in
  let res = (st >> 32) & 65535 in
  let nres = (exp & 1) == 1 ? pq_mulmod(res, base) : res in
  let nbase = pq_mulmod(base, base) in
  let nexp = exp >> 1 in
  nbase | (nexp << 16) | (nres << 32);

/// Compute base^exp modulo 3329 using fixed 16-iteration square-and-multiply.
fn pq_powmod(base:int, exp:int) -> int =
  let init = pq_modq(base) | ((exp & 65535) << 16) | (1 << 32) in
  let fin = iterate(pq_powmod_step, 16, init) in
  (fin >> 32) & 65535;

/// Reverse the lowest 7 bits of x (0..127).
fn pq_bitrev7(x:int) -> int =
  ((x & 1) << 6) | (((x >> 1) & 1) << 5) | (((x >> 2) & 1) << 4) |
  (((x >> 3) & 1) << 3) | (((x >> 4) & 1) << 2) | (((x >> 5) & 1) << 1) |
  ((x >> 6) & 1);

/// Copy one byte from b[src+i] to b[dst+i].
effect(mmap)
fn pq_copy_step(acc:int, i:int, b:int, dst:int, src:int) -> int =
  acc + pq_sb(b, dst + i, pq_gb(b, src + i));

/// Copy n bytes inside arena from src to dst.
effect(mmap)
fn pq_copy(b:int, dst:int, src:int, n:int) -> int =
  iterate(pq_copy_step, n, 0, b, dst, src);

/// Zero one byte at b[dst+i].
effect(mmap)
fn pq_zero_step(acc:int, i:int, b:int, dst:int) -> int =
  acc + pq_sb(b, dst + i, 0);

/// Zero n bytes inside arena starting at dst.
effect(mmap)
fn pq_zero(b:int, dst:int, n:int) -> int =
  iterate(pq_zero_step, n, 0, b, dst);

/// Compute one Keccak round constant step for initializing RC[0..23].
effect(mmap)
fn pq_init_rc(b:int) -> int =
  let _0  = pq_s64(b, 640 + 0,   1) in
  let _1  = pq_s64(b, 640 + 8,   32898) in
  let _2  = pq_s64(b, 640 + 16,  (0 - 9223372036854775808) | 32906) in
  let _3  = pq_s64(b, 640 + 24,  (0 - 9223372036854775808) | 2147516416) in
  let _4  = pq_s64(b, 640 + 32,  32907) in
  let _5  = pq_s64(b, 640 + 40,  2147483649) in
  let _6  = pq_s64(b, 640 + 48,  (0 - 9223372036854775808) | 2147516545) in
  let _7  = pq_s64(b, 640 + 56,  (0 - 9223372036854775808) | 32777) in
  let _8  = pq_s64(b, 640 + 64,  138) in
  let _9  = pq_s64(b, 640 + 72,  136) in
  let _10 = pq_s64(b, 640 + 80,  2147516425) in
  let _11 = pq_s64(b, 640 + 88,  2147483658) in
  let _12 = pq_s64(b, 640 + 96,  2147516555) in
  let _13 = pq_s64(b, 640 + 104, (0 - 9223372036854775808) | 139) in
  let _14 = pq_s64(b, 640 + 112, (0 - 9223372036854775808) | 32905) in
  let _15 = pq_s64(b, 640 + 120, (0 - 9223372036854775808) | 32771) in
  let _16 = pq_s64(b, 640 + 128, (0 - 9223372036854775808) | 32770) in
  let _17 = pq_s64(b, 640 + 136, (0 - 9223372036854775808) | 128) in
  let _18 = pq_s64(b, 640 + 144, 32778) in
  let _19 = pq_s64(b, 640 + 152, (0 - 9223372036854775808) | 2147483658) in
  let _20 = pq_s64(b, 640 + 160, (0 - 9223372036854775808) | 2147516545) in
  let _21 = pq_s64(b, 640 + 168, (0 - 9223372036854775808) | 32896) in
  let _22 = pq_s64(b, 640 + 176, 2147483649) in
  let _23 = pq_s64(b, 640 + 184, (0 - 9223372036854775808) | 2147516424) in
  b;

/// Initialize Keccak rotation offsets rot[0..24] and pi indices pi[0..24].
effect(mmap)
fn pq_init_rotpi(b:int) -> int =
  let _r0  = pq_s64(b, 832 + 0,   0) in
  let _r1  = pq_s64(b, 832 + 8,   1) in
  let _r2  = pq_s64(b, 832 + 16,  62) in
  let _r3  = pq_s64(b, 832 + 24,  28) in
  let _r4  = pq_s64(b, 832 + 32,  27) in
  let _r5  = pq_s64(b, 832 + 40,  36) in
  let _r6  = pq_s64(b, 832 + 48,  44) in
  let _r7  = pq_s64(b, 832 + 56,  6) in
  let _r8  = pq_s64(b, 832 + 64,  55) in
  let _r9  = pq_s64(b, 832 + 72,  20) in
  let _r10 = pq_s64(b, 832 + 80,  3) in
  let _r11 = pq_s64(b, 832 + 88,  10) in
  let _r12 = pq_s64(b, 832 + 96,  43) in
  let _r13 = pq_s64(b, 832 + 104, 25) in
  let _r14 = pq_s64(b, 832 + 112, 39) in
  let _r15 = pq_s64(b, 832 + 120, 41) in
  let _r16 = pq_s64(b, 832 + 128, 45) in
  let _r17 = pq_s64(b, 832 + 136, 15) in
  let _r18 = pq_s64(b, 832 + 144, 21) in
  let _r19 = pq_s64(b, 832 + 152, 8) in
  let _r20 = pq_s64(b, 832 + 160, 18) in
  let _r21 = pq_s64(b, 832 + 168, 2) in
  let _r22 = pq_s64(b, 832 + 176, 61) in
  let _r23 = pq_s64(b, 832 + 184, 56) in
  let _r24 = pq_s64(b, 832 + 192, 14) in
  let _p0  = pq_s64(b, 1040 + 0,   0) in
  let _p1  = pq_s64(b, 1040 + 8,   10) in
  let _p2  = pq_s64(b, 1040 + 16,  20) in
  let _p3  = pq_s64(b, 1040 + 24,  5) in
  let _p4  = pq_s64(b, 1040 + 32,  15) in
  let _p5  = pq_s64(b, 1040 + 40,  16) in
  let _p6  = pq_s64(b, 1040 + 48,  1) in
  let _p7  = pq_s64(b, 1040 + 56,  11) in
  let _p8  = pq_s64(b, 1040 + 64,  21) in
  let _p9  = pq_s64(b, 1040 + 72,  6) in
  let _p10 = pq_s64(b, 1040 + 80,  7) in
  let _p11 = pq_s64(b, 1040 + 88,  17) in
  let _p12 = pq_s64(b, 1040 + 96,  2) in
  let _p13 = pq_s64(b, 1040 + 104, 12) in
  let _p14 = pq_s64(b, 1040 + 112, 22) in
  let _p15 = pq_s64(b, 1040 + 120, 23) in
  let _p16 = pq_s64(b, 1040 + 128, 8) in
  let _p17 = pq_s64(b, 1040 + 136, 18) in
  let _p18 = pq_s64(b, 1040 + 144, 3) in
  let _p19 = pq_s64(b, 1040 + 152, 13) in
  let _p20 = pq_s64(b, 1040 + 160, 14) in
  let _p21 = pq_s64(b, 1040 + 168, 24) in
  let _p22 = pq_s64(b, 1040 + 176, 9) in
  let _p23 = pq_s64(b, 1040 + 184, 19) in
  let _p24 = pq_s64(b, 1040 + 192, 4) in
  b;

/// Populate one entry of zetas[i] and gamma[i] modulo q=3329.
effect(mmap)
fn pq_init_zeta_step(b:int, i:int) -> int =
  let br = pq_bitrev7(i) in
  let _z = pq_s64(b, 1536 + i * 8, pq_powmod(17, br)) in
  let _g = pq_s64(b, 2560 + i * 8, pq_powmod(17, 2 * br + 1)) in
  b;

/// Initialize Keccak constants and FIPS 203 NTT zetas/gamma tables.
effect(mmap)
fn pq_init_tables(b:int) -> int =
  let b1 = pq_init_rc(b) in
  let b2 = pq_init_rotpi(b1) in
  iterate(pq_init_zeta_step, 128, b2);

/// Compute Keccak theta parity column C[x].
effect(mmap)
fn pq_k_theta_c_step(b:int, x:int) -> int =
  let v = pq_g64(b, x * 8) ^ pq_g64(b, (x + 5) * 8) ^ pq_g64(b, (x + 10) * 8) ^
          pq_g64(b, (x + 15) * 8) ^ pq_g64(b, (x + 20) * 8) in
  let _s = pq_s64(b, 512 + x * 8, v) in
  b;

/// Compute Keccak theta D[x] word from parity columns.
effect(mmap)
fn pq_k_theta_d_step(b:int, x:int) -> int =
  let c0 = pq_g64(b, 512 + ((x + 4) % 5) * 8) in
  let c1 = pq_g64(b, 512 + ((x + 1) % 5) * 8) in
  let _s = pq_s64(b, 576 + x * 8, c0 ^ pq_rotl64(c1, 1)) in
  b;

/// Apply Keccak theta, rho, and pi to lane i into scratch B[pi[i]].
effect(mmap)
fn pq_k_rhopi_step(b:int, i:int) -> int =
  let x = i % 5 in
  let v = pq_g64(b, i * 8) ^ pq_g64(b, 576 + x * 8) in
  let r = pq_g64(b, 832 + i * 8) in
  let p = pq_g64(b, 1040 + i * 8) in
  let _s = pq_s64(b, 256 + p * 8, pq_rotl64(v, r)) in
  b;

/// Apply Keccak chi row transform for row y into state A.
effect(mmap)
fn pq_k_chi_step(b:int, y:int) -> int =
  let o = y * 5 in
  let b0 = pq_g64(b, 256 + (o + 0) * 8) in
  let b1 = pq_g64(b, 256 + (o + 1) * 8) in
  let b2 = pq_g64(b, 256 + (o + 2) * 8) in
  let b3 = pq_g64(b, 256 + (o + 3) * 8) in
  let b4 = pq_g64(b, 256 + (o + 4) * 8) in
  let _0 = pq_s64(b, (o + 0) * 8, b0 ^ ((b1 ^ (0 - 1)) & b2)) in
  let _1 = pq_s64(b, (o + 1) * 8, b1 ^ ((b2 ^ (0 - 1)) & b3)) in
  let _2 = pq_s64(b, (o + 2) * 8, b2 ^ ((b3 ^ (0 - 1)) & b4)) in
  let _3 = pq_s64(b, (o + 3) * 8, b3 ^ ((b4 ^ (0 - 1)) & b0)) in
  let _4 = pq_s64(b, (o + 4) * 8, b4 ^ ((b0 ^ (0 - 1)) & b1)) in
  b;

/// Execute one Keccak-f[1600] round r.
effect(mmap)
fn pq_k_round_step(b:int, r:int) -> int =
  let b1 = iterate(pq_k_theta_c_step, 5, b) in
  let b2 = iterate(pq_k_theta_d_step, 5, b1) in
  let b3 = iterate(pq_k_rhopi_step, 25, b2) in
  let b4 = iterate(pq_k_chi_step, 5, b3) in
  let _i = pq_s64(b4, 0, pq_g64(b4, 0) ^ pq_g64(b4, 640 + r * 8)) in
  b4;

/// Run full 24-round Keccak-f[1600] permutation on arena state A[0..24].
effect(mmap)
fn pq_keccak_f(b:int) -> int =
  iterate(pq_k_round_step, 24, b);

/// XOR one byte of input into Keccak state byte i.
effect(mmap)
fn pq_xor_state_step(acc:int, i:int, b:int, off:int) -> int =
  acc + pq_sb(b, i, pq_gb(b, i) ^ pq_gb(b, off + i));

/// Absorb one full rate-sized block into Keccak state and permute.
effect(mmap)
fn pq_absorb_blk_step(b:int, blk:int, base:int, rate:int) -> int =
  let _x = iterate(pq_xor_state_step, rate, 0, b, base + blk * rate) in
  pq_keccak_f(b);

/// Squeeze one byte from Keccak state byte i into destination buffer.
effect(mmap)
fn pq_sqz_byte_step(acc:int, i:int, b:int, dst:int) -> int =
  acc + pq_sb(b, dst + i, pq_gb(b, i));

/// Absorb b[in_off..in_off+in_len] with domain byte ds and rate, ready to squeeze.
effect(mmap)
fn pq_sponge_absorb(b:int, in_off:int, in_len:int, rate:int, ds:int) -> int =
  let _z = pq_zero(b, 0, 200) in
  let nblk = in_len / rate in
  let b1 = iterate(pq_absorb_blk_step, nblk, b, in_off, rate) in
  let rem = in_len - nblk * rate in
  let _zp = pq_zero(b1, 1248, 200) in
  let _cp = pq_copy(b1, 1248, in_off + nblk * rate, rem) in
  let _d1 = pq_sb(b1, 1248 + rem, ds) in
  let _d2 = pq_sb(b1, 1248 + rate - 1, pq_gb(b1, 1248 + rate - 1) | 128) in
  let _x = iterate(pq_xor_state_step, rate, 0, b1, 1248) in
  pq_keccak_f(b1);

/// Squeeze one full rate chunk into out_off at block index blk.
effect(mmap)
fn pq_sqz_blk_step(b:int, blk:int, out_off:int, rate:int) -> int =
  let _c = iterate(pq_sqz_byte_step, rate, 0, b, out_off + blk * rate) in
  pq_keccak_f(b);

/// Squeeze out_len bytes from absorbed Keccak sponge into b[out_off..out_off+out_len].
effect(mmap)
fn pq_sponge_squeeze(b:int, out_off:int, out_len:int, rate:int) -> int =
  let nblk = out_len / rate in
  let b1 = iterate(pq_sqz_blk_step, nblk, b, out_off, rate) in
  let rem = out_len - nblk * rate in
  let _c = rem > 0 ? iterate(pq_sqz_byte_step, rem, 0, b1, out_off + nblk * rate) : 0 in
  b1;

/// Compute FIPS 202 SHA3-256 digest (32 B) of b[in_off..in_off+in_len].
effect(mmap)
fn pq_sha3_256(b:int, in_off:int, in_len:int, out_off:int) -> int =
  let b1 = pq_sponge_absorb(b, in_off, in_len, 136, 6) in
  pq_sponge_squeeze(b1, out_off, 32, 136);

/// Compute FIPS 202 SHA3-512 digest (64 B) of b[in_off..in_off+in_len].
effect(mmap)
fn pq_sha3_512(b:int, in_off:int, in_len:int, out_off:int) -> int =
  let b1 = pq_sponge_absorb(b, in_off, in_len, 72, 6) in
  pq_sponge_squeeze(b1, out_off, 64, 72);

/// Compute FIPS 202 SHAKE128 XOF output of out_len bytes.
effect(mmap)
fn pq_shake128(b:int, in_off:int, in_len:int, out_off:int, out_len:int) -> int =
  let b1 = pq_sponge_absorb(b, in_off, in_len, 168, 31) in
  pq_sponge_squeeze(b1, out_off, out_len, 168);

/// Compute FIPS 202 SHAKE256 XOF output of out_len bytes.
effect(mmap)
fn pq_shake256(b:int, in_off:int, in_len:int, out_off:int, out_len:int) -> int =
  let b1 = pq_sponge_absorb(b, in_off, in_len, 136, 31) in
  pq_sponge_squeeze(b1, out_off, out_len, 136);

/// Copy one polynomial (256 x i64 = 2048 B) from src to dst.
effect(mmap)
fn pq_poly_copy_step(acc:int, i:int, b:int, dst:int, src:int) -> int =
  acc + pq_s64(b, dst + i * 8, pq_g64(b, src + i * 8));

/// Copy polynomial from arena offset src to dst.
effect(mmap)
fn pq_poly_copy(b:int, dst:int, src:int) -> int =
  iterate(pq_poly_copy_step, 256, 0, b, dst, src);

/// Add one coefficient pair modulo q=3329.
effect(mmap)
fn pq_poly_add_step(acc:int, i:int, b:int, dst_pa_pk:int, pb:int) -> int =
  let dst = (dst_pa_pk >> 32) & 4294967295 in
  let pa = dst_pa_pk & 4294967295 in
  let v = pq_csubq(pq_modq(pq_g64(b, pa + i * 8)) + pq_modq(pq_g64(b, pb + i * 8))) in
  acc + pq_s64(b, dst + i * 8, v);

/// Compute dst = pa + pb mod q=3329 over 256 coefficients.
effect(mmap)
fn pq_poly_add(b:int, dst:int, pa:int, pb:int) -> int =
  iterate(pq_poly_add_step, 256, 0, b, (dst << 32) | (pa & 4294967295), pb);

/// Subtract one coefficient pair modulo q=3329.
effect(mmap)
fn pq_poly_sub_step(acc:int, i:int, b:int, dst_pa_pk:int, pb:int) -> int =
  let dst = (dst_pa_pk >> 32) & 4294967295 in
  let pa = dst_pa_pk & 4294967295 in
  let v = pq_modq(pq_g64(b, pa + i * 8) - pq_g64(b, pb + i * 8)) in
  acc + pq_s64(b, dst + i * 8, v);

/// Compute dst = pa - pb mod q=3329 over 256 coefficients.
effect(mmap)
fn pq_poly_sub(b:int, dst:int, pa:int, pb:int) -> int =
  iterate(pq_poly_sub_step, 256, 0, b, (dst << 32) | (pa & 4294967295), pb);

/// Canonicalize one polynomial coefficient to [0..3328].
effect(mmap)
fn pq_poly_canon_step(acc:int, i:int, b:int, p:int) -> int =
  acc + pq_s64(b, p + i * 8, pq_modq(pq_g64(b, p + i * 8)));

/// Canonicalize all 256 coefficients of polynomial p into [0..3328].
effect(mmap)
fn pq_poly_canon(b:int, p:int) -> int =
  iterate(pq_poly_canon_step, 256, 0, b, p);

/// Zero one polynomial coefficient.
effect(mmap)
fn pq_poly_zero_step(acc:int, i:int, b:int, p:int) -> int =
  acc + pq_s64(b, p + i * 8, 0);

/// Zero all 256 coefficients of polynomial p.
effect(mmap)
fn pq_poly_zero(b:int, p:int) -> int =
  iterate(pq_poly_zero_step, 256, 0, b, p);

/// Execute one Cooley-Tukey NTT butterfly inside layer len.
effect(mmap)
fn pq_ntt_bf_step(b:int, j:int, p_start_pk:int, len_zeta_pk:int) -> int =
  let p = (p_start_pk >> 32) & 4294967295 in
  let start = p_start_pk & 4294967295 in
  let len = (len_zeta_pk >> 32) & 4294967295 in
  let zeta = len_zeta_pk & 4294967295 in
  let idx0 = p + (start + j) * 8 in
  let idx1 = p + (start + j + len) * 8 in
  let u = pq_g64(b, idx0) in
  let t = pq_mulmod(zeta, pq_g64(b, idx1)) in
  let _0 = pq_s64(b, idx0, pq_csubq(pq_modq(u) + t)) in
  let _1 = pq_s64(b, idx1, pq_modq(u - t)) in
  b;

/// Process one NTT group of size 2*len at layer len with k-index base k0.
effect(mmap)
fn pq_ntt_grp_step(b:int, g:int, p:int, len:int, k0:int) -> int =
  let start = g * (2 * len) in
  let zeta = pq_g64(b, 1536 + (k0 + g) * 8) in
  iterate(pq_ntt_bf_step, len, b, (p << 32) | (start & 4294967295), (len << 32) | (zeta & 4294967295));

/// Compute FIPS 203 forward NTT in-place on polynomial p (256 x i64).
effect(mmap)
fn pq_ntt(b:int, p:int) -> int =
  let b1 = iterate(pq_ntt_grp_step, 1,  b, p, 128, 1) in
  let b2 = iterate(pq_ntt_grp_step, 2,  b1, p, 64, 2) in
  let b3 = iterate(pq_ntt_grp_step, 4,  b2, p, 32, 4) in
  let b4 = iterate(pq_ntt_grp_step, 8,  b3, p, 16, 8) in
  let b5 = iterate(pq_ntt_grp_step, 16, b4, p, 8,  16) in
  let b6 = iterate(pq_ntt_grp_step, 32, b5, p, 4,  32) in
  iterate(pq_ntt_grp_step, 64, b6, p, 2, 64);

/// Execute one Gentleman-Sande inverse NTT butterfly inside layer len.
effect(mmap)
fn pq_intt_bf_step(b:int, j:int, p_start_pk:int, len_zeta_pk:int) -> int =
  let p = (p_start_pk >> 32) & 4294967295 in
  let start = p_start_pk & 4294967295 in
  let len = (len_zeta_pk >> 32) & 4294967295 in
  let zeta = len_zeta_pk & 4294967295 in
  let idx0 = p + (start + j) * 8 in
  let idx1 = p + (start + j + len) * 8 in
  let t = pq_g64(b, idx0) in
  let v = pq_g64(b, idx1) in
  let _0 = pq_s64(b, idx0, pq_csubq(pq_modq(t) + pq_modq(v))) in
  let _1 = pq_s64(b, idx1, pq_mulmod(zeta, v - t)) in
  b;

/// Process one inverse NTT group of size 2*len using zeta from z_last - g.
effect(mmap)
fn pq_intt_grp_step(b:int, g:int, p:int, len:int, z_last:int) -> int =
  let start = g * (2 * len) in
  let zeta = pq_g64(b, 1536 + (z_last - g) * 8) in
  iterate(pq_intt_bf_step, len, b, (p << 32) | (start & 4294967295), (len << 32) | (zeta & 4294967295));

/// Scale one inverse NTT coefficient by 128^-1 mod 3329 = 3303.
effect(mmap)
fn pq_intt_scale_step(acc:int, i:int, b:int, p:int) -> int =
  acc + pq_s64(b, p + i * 8, pq_mulmod(pq_g64(b, p + i * 8), 3303));

/// Compute FIPS 203 inverse NTT in-place on polynomial p (256 x i64).
effect(mmap)
fn pq_invntt(b:int, p:int) -> int =
  let b1 = iterate(pq_intt_grp_step, 64, b, p, 2,   127) in
  let b2 = iterate(pq_intt_grp_step, 32, b1, p, 4,  63) in
  let b3 = iterate(pq_intt_grp_step, 16, b2, p, 8,  31) in
  let b4 = iterate(pq_intt_grp_step, 8,  b3, p, 16, 15) in
  let b5 = iterate(pq_intt_grp_step, 4,  b4, p, 32, 7) in
  let b6 = iterate(pq_intt_grp_step, 2,  b5, p, 64, 3) in
  let b7 = iterate(pq_intt_grp_step, 1,  b6, p, 128, 1) in
  let _s = iterate(pq_intt_scale_step, 256, 0, b7, p) in
  b7;

/// Multiply one degree-1 NTT pair (2i, 2i+1) mod (X^2 - gamma[i]).
effect(mmap)
fn pq_basemul_step(acc:int, i:int, b:int, dst_pa_pk:int, pb:int) -> int =
  let dst = (dst_pa_pk >> 32) & 4294967295 in
  let pa = dst_pa_pk & 4294967295 in
  let o = i * 2 * 8 in
  let a0 = pq_g64(b, pa + o) in
  let a1 = pq_g64(b, pa + o + 8) in
  let b0 = pq_g64(b, pb + o) in
  let b1 = pq_g64(b, pb + o + 8) in
  let gm = pq_g64(b, 2560 + i * 8) in
  let c0 = pq_modq(a0 * b0 + pq_mulmod(a1 * b1, gm)) in
  let c1 = pq_modq(a0 * b1 + a1 * b0) in
  let _0 = pq_s64(b, dst + o, c0) in
  let _1 = pq_s64(b, dst + o + 8, c1) in
  acc;

/// Compute pointwise NTT multiplication dst = pa * pb in Z_q[X]/(X^256+1).
effect(mmap)
fn pq_poly_basemul(b:int, dst:int, pa:int, pb:int) -> int =
  iterate(pq_basemul_step, 128, 0, b, (dst << 32) | (pa & 4294967295), pb);

/// Absorb rho[32] || j || i and squeeze 168-byte SHAKE128 block for SampleNTT.
effect(mmap)
fn pq_sntt_try_step(b:int, s:int, p:int) -> int =
  let cnt = pq_g64(b, 86032) in
  cnt >= 256 ? b : (
    let o = 1248 + s * 3 in
    let d0 = pq_gb(b, o) in
    let d1 = pq_gb(b, o + 1) in
    let d2 = pq_gb(b, o + 2) in
    let v1 = d0 | ((d1 & 15) << 8) in
    let v2 = (d1 >> 4) | (d2 << 4) in
    let c1 = v1 < 3329 && cnt < 256 ? (
      let _w = pq_s64(b, p + cnt * 8, v1) in
      cnt + 1
    ) : cnt in
    let c2 = v2 < 3329 && c1 < 256 ? (
      let _w = pq_s64(b, p + c1 * 8, v2) in
      c1 + 1
    ) : c1 in
    let _u = pq_s64(b, 86032, c2) in
    b
  );

/// Run one SHAKE128 squeeze block (56 triples = 168 bytes) for SampleNTT.
effect(mmap)
fn pq_sntt_blk_step(b:int, blk:int, p:int) -> int =
  let cnt = pq_g64(b, 86032) in
  cnt >= 256 ? b : (
    let _c = iterate(pq_sqz_byte_step, 168, 0, b, 1248) in
    let b1 = pq_keccak_f(b) in
    iterate(pq_sntt_try_step, 56, b1, p)
  );

/// Sample NTT polynomial A_hat[i][j] from SHAKE128(rho || j || i) per FIPS 203.
effect(mmap)
fn pq_sample_ntt(b:int, rho_off:int, j_idx:int, i_idx:int, out_p:int) -> int =
  let _cp = pq_copy(b, 78272, rho_off, 32) in
  let _sj = pq_sb(b, 78272 + 32, j_idx) in
  let _si = pq_sb(b, 78272 + 33, i_idx) in
  let _sc = pq_s64(b, 86032, 0) in
  let b1 = pq_sponge_absorb(b, 78272, 34, 168, 31) in
  iterate(pq_sntt_blk_step, 8, b1, out_p);

/// Decode one byte of PRF output into 2 CBD(eta=2) coefficients mod q=3329.
effect(mmap)
fn pq_cbd2_step(acc:int, i:int, b:int, out_p:int) -> int =
  let bt = pq_gb(b, 78336 + i) in
  let a0 = (bt & 1) + ((bt >> 1) & 1) in
  let b0 = ((bt >> 2) & 1) + ((bt >> 3) & 1) in
  let a1 = ((bt >> 4) & 1) + ((bt >> 5) & 1) in
  let b1 = ((bt >> 6) & 1) + ((bt >> 7) & 1) in
  let _0 = pq_s64(b, out_p + (i * 2) * 8, pq_modq(a0 - b0)) in
  let _1 = pq_s64(b, out_p + (i * 2 + 1) * 8, pq_modq(a1 - b1)) in
  acc;

/// Sample polynomial via centered binomial distribution eta=2 from SHAKE256(sigma || n).
effect(mmap)
fn pq_sample_cbd2(b:int, sigma_off:int, nonce:int, out_p:int) -> int =
  let _cp = pq_copy(b, 78208, sigma_off, 32) in
  let _sn = pq_sb(b, 78208 + 32, nonce) in
  let b1 = pq_shake256(b, 78208, 33, 78336, 128) in
  let _d = iterate(pq_cbd2_step, 128, 0, b1, out_p) in
  b1;

/// Pack two 12-bit polynomial coefficients into 3 bytes (ByteEncode_12).
effect(mmap)
fn pq_enc12_step(acc:int, i:int, b:int, out_off:int, p:int) -> int =
  let c0 = pq_modq(pq_g64(b, p + (i * 2) * 8)) in
  let c1 = pq_modq(pq_g64(b, p + (i * 2 + 1) * 8)) in
  let o = out_off + i * 3 in
  let _0 = pq_sb(b, o, c0 & 255) in
  let _1 = pq_sb(b, o + 1, ((c0 >> 8) & 15) | ((c1 & 15) << 4)) in
  let _2 = pq_sb(b, o + 2, (c1 >> 4) & 255) in
  acc;

/// Encode polynomial p (256 coeffs) into 384 bytes via ByteEncode_12.
effect(mmap)
fn pq_encode12(b:int, out_off:int, p:int) -> int =
  iterate(pq_enc12_step, 128, 0, b, out_off, p);

/// Unpack 3 bytes into two 12-bit coefficients and count any non-canonical >= 3329.
effect(mmap)
fn pq_dec12_step(bad:int, i:int, b:int, p:int, in_off:int) -> int =
  let o = in_off + i * 3 in
  let b0 = pq_gb(b, o) in
  let b1 = pq_gb(b, o + 1) in
  let b2 = pq_gb(b, o + 2) in
  let c0 = b0 | ((b1 & 15) << 8) in
  let c1 = (b1 >> 4) | (b2 << 4) in
  let _0 = pq_s64(b, p + (i * 2) * 8, c0) in
  let _1 = pq_s64(b, p + (i * 2 + 1) * 8, c1) in
  bad + (c0 >= 3329 ? 1 : 0) + (c1 >= 3329 ? 1 : 0);

/// Decode 384 bytes into polynomial p via ByteDecode_12; returns count of coeffs >= 3329.
effect(mmap)
fn pq_decode12(b:int, p:int, in_off:int) -> int =
  iterate(pq_dec12_step, 128, 0, b, p, in_off);

/// Compress one coefficient x mod 3329 to d bits per FIPS 203.
fn pq_comp_d(x:int, d:int) -> int =
  let cx = pq_modq(x) in
  let num = (cx << d) + 1664 in
  (num / 3329) & ((1 << d) - 1);

/// Decompress one d-bit value y back to Z_q per FIPS 203.
fn pq_decomp_d(y:int, d:int) -> int =
  let half = d > 0 ? (1 << (d - 1)) : 0 in
  ((y * 3329) + half) >> d;

/// Encode 8 compressed 1-bit coefficients into 1 byte (ByteEncode_1).
effect(mmap)
fn pq_enc1_step(acc:int, i:int, b:int, out_off:int, p:int) -> int =
  let o = i * 8 in
  let bt = pq_comp_d(pq_g64(b, p + (o + 0) * 8), 1) |
           (pq_comp_d(pq_g64(b, p + (o + 1) * 8), 1) << 1) |
           (pq_comp_d(pq_g64(b, p + (o + 2) * 8), 1) << 2) |
           (pq_comp_d(pq_g64(b, p + (o + 3) * 8), 1) << 3) |
           (pq_comp_d(pq_g64(b, p + (o + 4) * 8), 1) << 4) |
           (pq_comp_d(pq_g64(b, p + (o + 5) * 8), 1) << 5) |
           (pq_comp_d(pq_g64(b, p + (o + 6) * 8), 1) << 6) |
           (pq_comp_d(pq_g64(b, p + (o + 7) * 8), 1) << 7) in
  acc + pq_sb(b, out_off + i, bt);

/// Encode message polynomial p into 32 bytes (Compress_1 + ByteEncode_1).
effect(mmap)
fn pq_encode_msg(b:int, out_off:int, p:int) -> int =
  iterate(pq_enc1_step, 32, 0, b, out_off, p);

/// Decode 1 byte into 8 decompressed message coefficients (ByteDecode_1 + Decompress_1).
effect(mmap)
fn pq_dec1_step(acc:int, i:int, b:int, p:int, in_off:int) -> int =
  let bt = pq_gb(b, in_off + i) in
  let o = i * 8 in
  let _0 = pq_s64(b, p + (o + 0) * 8, ((bt >> 0) & 1) * 1665) in
  let _1 = pq_s64(b, p + (o + 1) * 8, ((bt >> 1) & 1) * 1665) in
  let _2 = pq_s64(b, p + (o + 2) * 8, ((bt >> 2) & 1) * 1665) in
  let _3 = pq_s64(b, p + (o + 3) * 8, ((bt >> 3) & 1) * 1665) in
  let _4 = pq_s64(b, p + (o + 4) * 8, ((bt >> 4) & 1) * 1665) in
  let _5 = pq_s64(b, p + (o + 5) * 8, ((bt >> 5) & 1) * 1665) in
  let _6 = pq_s64(b, p + (o + 6) * 8, ((bt >> 6) & 1) * 1665) in
  let _7 = pq_s64(b, p + (o + 7) * 8, ((bt >> 7) & 1) * 1665) in
  acc;

/// Decode 32-byte message into polynomial p (0 or 1665 per coeff).
effect(mmap)
fn pq_decode_msg(b:int, p:int, in_off:int) -> int =
  iterate(pq_dec1_step, 32, 0, b, p, in_off);

/// Compress & encode 2 coefficients at d=4 into 1 byte.
effect(mmap)
fn pq_enc4_step(acc:int, i:int, b:int, out_off:int, p:int) -> int =
  let c0 = pq_comp_d(pq_g64(b, p + (i * 2) * 8), 4) in
  let c1 = pq_comp_d(pq_g64(b, p + (i * 2 + 1) * 8), 4) in
  acc + pq_sb(b, out_off + i, c0 | (c1 << 4));

/// Compress & encode polynomial v (d_v=4) into 128 bytes.
effect(mmap)
fn pq_encode_v4(b:int, out_off:int, p:int) -> int =
  iterate(pq_enc4_step, 128, 0, b, out_off, p);

/// Decode & decompress 1 byte into 2 coefficients (d_v=4).
effect(mmap)
fn pq_dec4_step(acc:int, i:int, b:int, p:int, in_off:int) -> int =
  let bt = pq_gb(b, in_off + i) in
  let _0 = pq_s64(b, p + (i * 2) * 8, pq_decomp_d(bt & 15, 4)) in
  let _1 = pq_s64(b, p + (i * 2 + 1) * 8, pq_decomp_d((bt >> 4) & 15, 4)) in
  acc;

/// Decode & decompress 128 bytes into polynomial v (d_v=4).
effect(mmap)
fn pq_decode_v4(b:int, p:int, in_off:int) -> int =
  iterate(pq_dec4_step, 128, 0, b, p, in_off);

/// Compress & encode 4 coefficients at d=10 into 5 bytes.
effect(mmap)
fn pq_enc10_step(acc:int, i:int, b:int, out_off:int, p:int) -> int =
  let c0 = pq_comp_d(pq_g64(b, p + (i * 4 + 0) * 8), 10) in
  let c1 = pq_comp_d(pq_g64(b, p + (i * 4 + 1) * 8), 10) in
  let c2 = pq_comp_d(pq_g64(b, p + (i * 4 + 2) * 8), 10) in
  let c3 = pq_comp_d(pq_g64(b, p + (i * 4 + 3) * 8), 10) in
  let o = out_off + i * 5 in
  let _0 = pq_sb(b, o + 0, c0 & 255) in
  let _1 = pq_sb(b, o + 1, ((c0 >> 8) & 3) | ((c1 & 63) << 2)) in
  let _2 = pq_sb(b, o + 2, ((c1 >> 6) & 15) | ((c2 & 15) << 4)) in
  let _3 = pq_sb(b, o + 3, ((c2 >> 4) & 63) | ((c3 & 3) << 6)) in
  let _4 = pq_sb(b, o + 4, (c3 >> 2) & 255) in
  acc;

/// Compress & encode polynomial u_i (d_u=10) into 320 bytes.
effect(mmap)
fn pq_encode_u10(b:int, out_off:int, p:int) -> int =
  iterate(pq_enc10_step, 64, 0, b, out_off, p);

/// Decode & decompress 5 bytes into 4 coefficients (d_u=10).
effect(mmap)
fn pq_dec10_step(acc:int, i:int, b:int, p:int, in_off:int) -> int =
  let o = in_off + i * 5 in
  let b0 = pq_gb(b, o + 0) in
  let b1 = pq_gb(b, o + 1) in
  let b2 = pq_gb(b, o + 2) in
  let b3 = pq_gb(b, o + 3) in
  let b4 = pq_gb(b, o + 4) in
  let c0 = b0 | ((b1 & 3) << 8) in
  let c1 = (b1 >> 2) | ((b2 & 15) << 6) in
  let c2 = (b2 >> 4) | ((b3 & 63) << 4) in
  let c3 = (b3 >> 6) | (b4 << 2) in
  let _0 = pq_s64(b, p + (i * 4 + 0) * 8, pq_decomp_d(c0, 10)) in
  let _1 = pq_s64(b, p + (i * 4 + 1) * 8, pq_decomp_d(c1, 10)) in
  let _2 = pq_s64(b, p + (i * 4 + 2) * 8, pq_decomp_d(c2, 10)) in
  let _3 = pq_s64(b, p + (i * 4 + 3) * 8, pq_decomp_d(c3, 10)) in
  acc;

/// Decode & decompress 320 bytes into polynomial u_i (d_u=10).
effect(mmap)
fn pq_decode_u10(b:int, p:int, in_off:int) -> int =
  iterate(pq_dec10_step, 64, 0, b, p, in_off);

/// Accumulate dot product of row i of A_hat (or A_hat^T if tr=1) with vec v_off.
effect(mmap)
fn pq_matvec_j_step(b:int, j:int, row_rho_pk:int, v_out_pk:int, tr:int) -> int =
  let row_i = (row_rho_pk >> 32) & 4294967295 in
  let rho_off = row_rho_pk & 4294967295 in
  let v_off = (v_out_pk >> 32) & 4294967295 in
  let out_p = v_out_pk & 4294967295 in
  let aj = tr == 0 ? j : row_i in
  let ai = tr == 0 ? row_i : j in
  let b1 = pq_sample_ntt(b, rho_off, aj, ai, 4096) in
  let _m = pq_poly_basemul(b1, 6144, 4096, v_off + j * 2048) in
  let _a = pq_poly_add(b1, out_p, out_p, 6144) in
  b1;

/// Compute inner product out_p = sum_j A_hat[row_i][j] * v[j] (transposed if tr=1).
effect(mmap)
fn pq_matvec_row(b:int, row_i:int, rho_off:int, v_off:int, out_p:int, tr:int) -> int =
  let _z = pq_poly_zero(b, out_p) in
  iterate(pq_matvec_j_step, 3, b, (row_i << 32) | (rho_off & 4294967295), (v_off << 32) | (out_p & 4294967295), tr);

/// Generate one K-PKE secret/error polynomial pair component and NTT it.
effect(mmap)
fn pq_kg_poly_step(b:int, i:int) -> int =
  let b1 = pq_sample_cbd2(b, 77984, i, 16384 + i * 2048) in
  let b2 = pq_ntt(b1, 16384 + i * 2048) in
  let b3 = pq_sample_cbd2(b2, 77984, 3 + i, 22528 + i * 2048) in
  pq_ntt(b3, 22528 + i * 2048);

/// Compute one row of t_hat = A_hat * s_hat + e_hat and encode ek/dk_pke slices.
effect(mmap)
fn pq_kg_row_step(b:int, i:int) -> int =
  let tp = 28672 + i * 2048 in
  let b1 = pq_matvec_row(b, i, 77952, 16384, tp, 0) in
  let _a = pq_poly_add(b1, tp, tp, 22528 + i * 2048) in
  let _ek = pq_encode12(b1, 67584 + i * 384, tp) in
  let _dk = pq_encode12(b1, 65536 + i * 384, 16384 + i * 2048) in
  b1;

/// Execute FIPS 203 ML-KEM-768 KeyGen from seed_d (77888) and seed_z (77920).
/// Outputs ek[1184] at 67584 and dk[2400] at 69632.
effect(mmap)
fn pq_mlkem_keygen(b:int) -> int =
  let _d = pq_copy(b, 78592, 77888, 32) in
  let _k = pq_sb(b, 78592 + 32, 3) in
  let b1 = pq_sha3_512(b, 78592, 33, 78080) in
  let _r = pq_copy(b1, 77952, 78080, 32) in
  let _s = pq_copy(b1, 77984, 78080 + 32, 32) in
  let b2 = iterate(pq_kg_poly_step, 3, b1) in
  let b3 = iterate(pq_kg_row_step, 3, b2) in
  let _er = pq_copy(b3, 67584 + 1152, 77952, 32) in
  let b4 = pq_sha3_256(b3, 67584, 1184, 78048) in
  let _d0 = pq_copy(b4, 69632, 65536, 1152) in
  let _d1 = pq_copy(b4, 69632 + 1152, 67584, 1184) in
  let _d2 = pq_copy(b4, 69632 + 2336, 78048, 32) in
  let _d3 = pq_copy(b4, 69632 + 2368, 77920, 32) in
  b4;

/// Sample one K-PKE encryption randomness polynomial r_hat[i] and e1[i].
effect(mmap)
fn pq_enc_r_step(b:int, i:int) -> int =
  let b1 = pq_sample_cbd2(b, 78080 + 32, i, 34816 + i * 2048) in
  pq_ntt(b1, 34816 + i * 2048);

/// Compute one component u[i] = INTT((A_hat^T * r_hat)[i]) + e1[i] and encode u10.
effect(mmap)
fn pq_enc_u_step(b:int, i:int, ct_off:int) -> int =
  let up = 40960 + i * 2048 in
  let b1 = pq_matvec_row(b, i, 77952, 34816, up, 1) in
  let b2 = pq_invntt(b1, up) in
  let b3 = pq_sample_cbd2(b2, 78080 + 32, 3 + i, 8192) in
  let _a = pq_poly_add(b3, up, up, 8192) in
  let _e = pq_encode_u10(b3, ct_off + i * 320, up) in
  b3;

/// Accumulate t_hat[i] * r_hat[i] into v_poly (59392).
effect(mmap)
fn pq_enc_v_step(b:int, i:int) -> int =
  let _m = pq_poly_basemul(b, 6144, 28672 + i * 2048, 34816 + i * 2048) in
  let _a = pq_poly_add(b, 59392, 59392, 6144) in
  b;

/// Decode ek[0..1151] into t_hat[3] returning total non-canonical coeffs (>= 3329).
effect(mmap)
fn pq_dec_ek_step(bad:int, i:int, b:int, ek_off:int) -> int =
  bad + pq_decode12(b, 28672 + i * 2048, ek_off + i * 384);

/// Execute K-PKE.Encrypt into ct_off using ek at ek_off, msg_m (78016), rand r (78080+32).
/// Returns 0 on success, 1 if ek fails canonical modulus check.
effect(mmap)
fn pq_kpke_encrypt(b:int, ek_off:int, ct_off:int) -> int =
  let bad = iterate(pq_dec_ek_step, 3, 0, b, ek_off) in
  bad != 0 ? 1 : (
    let _rho = pq_copy(b, 77952, ek_off + 1152, 32) in
    let b1 = iterate(pq_enc_r_step, 3, b) in
    let b2 = iterate(pq_enc_u_step, 3, b1, ct_off) in
    let _zv = pq_poly_zero(b2, 59392) in
    let b3 = iterate(pq_enc_v_step, 3, b2) in
    let b4 = pq_invntt(b3, 59392) in
    let b5 = pq_sample_cbd2(b4, 78080 + 32, 6, 63488) in
    let _dm = pq_decode_msg(b5, 61440, 78016) in
    let _a1 = pq_poly_add(b5, 59392, 59392, 63488) in
    let _a2 = pq_poly_add(b5, 59392, 59392, 61440) in
    let _ev = pq_encode_v4(b5, ct_off + 960, 59392) in
    0
  );

/// Execute FIPS 203 ML-KEM-768 Encaps from ek (67584) and randomness msg_m (78016).
/// Outputs ct[1088] at 73728 and ss[32] at 77824. Returns 0 on success, 1 if invalid ek.
effect(mmap)
fn pq_mlkem_encaps(b:int) -> int =
  let b1 = pq_sha3_256(b, 67584, 1184, 78048) in
  let _m = pq_copy(b1, 78592, 78016, 32) in
  let _h = pq_copy(b1, 78592 + 32, 78048, 32) in
  let b2 = pq_sha3_512(b1, 78592, 64, 78080) in
  let rc = pq_kpke_encrypt(b2, 67584, 73728) in
  rc != 0 ? 1 : (
    let _ss = pq_copy(b2, 77824, 78080, 32) in
    0
  );

/// Decode dk_pke[i], u_vec[i], NTT u_vec[i], and accumulate s_hat[i] * NTT(u[i]) into v_poly.
effect(mmap)
fn pq_dec_sdot_step(b:int, i:int, ct_off:int) -> int =
  let _ds = pq_decode12(b, 16384 + i * 2048, 69632 + i * 384) in
  let _du = pq_decode_u10(b, 40960 + i * 2048, ct_off + i * 320) in
  let b1 = pq_ntt(b, 40960 + i * 2048) in
  let _m = pq_poly_basemul(b1, 6144, 16384 + i * 2048, 40960 + i * 2048) in
  let _a = pq_poly_add(b1, 59392, 59392, 6144) in
  b1;

/// Branchlessly select one byte of ss (77824) between K' (78080) and J(z||ct) (78176).
effect(mmap)
fn pq_dec_sel_step(acc:int, i:int, b:int, ok:int) -> int =
  let k_good = pq_gb(b, 78080 + i) in
  let k_rej = pq_gb(b, 78176 + i) in
  acc + pq_sb(b, 77824 + i, pq_ct_sel(ok, k_good, k_rej));

/// Execute FIPS 203 ML-KEM-768 Decaps from dk (69632) and ct (73728).
/// Fails closed (returns 1) if stored H(ek) mismatches actual H(dk.ek) or ek invalid.
/// Uses constant-time implicit rejection on ciphertext mismatch (returns 0 with J(z||ct)).
effect(mmap)
fn pq_mlkem_decaps(b:int) -> int =
  let b0 = pq_sha3_256(b, 69632 + 1152, 1184, 78048) in
  let h_ok = pq_ct_eq(b0, 78048, 69632 + 2336, 32) in
  h_ok != 1 ? 1 : (
    let _zv = pq_poly_zero(b0, 59392) in
    let b1 = iterate(pq_dec_sdot_step, 3, b0, 73728) in
    let b2 = pq_invntt(b1, 59392) in
    let _dv = pq_decode_v4(b2, 10240, 73728 + 960) in
    let _sub = pq_poly_sub(b2, 12288, 10240, 59392) in
    let _em = pq_encode_msg(b2, 78016, 12288) in
    let _gm = pq_copy(b2, 78592, 78016, 32) in
    let _gh = pq_copy(b2, 78592 + 32, 69632 + 2336, 32) in
    let b3 = pq_sha3_512(b2, 78592, 64, 78080) in
    let _jz = pq_copy(b3, 79000, 69632 + 2368, 32) in
    let _jc = pq_copy(b3, 79000 + 32, 73728, 1088) in
    let b4 = pq_shake256(b3, 79000, 1120, 78176, 32) in
    let erc = pq_kpke_encrypt(b4, 69632 + 1152, 75776) in
    erc != 0 ? 1 : (
      let eq = pq_ct_eq(b4, 73728, 75776, 1088) in
      let _sel = iterate(pq_dec_sel_step, 32, 0, b4, eq) in
      0
    )
  );

/// Write fixed 26-byte domain label "GS-SSH-REPL-PQC-HYBRID-v1\0" to dst.
effect(mmap)
fn pq_write_domain(b:int, dst:int) -> int =
  let _0  = pq_sb(b, dst + 0,  71) in  let _1  = pq_sb(b, dst + 1,  83) in
  let _2  = pq_sb(b, dst + 2,  45) in  let _3  = pq_sb(b, dst + 3,  83) in
  let _4  = pq_sb(b, dst + 4,  83) in  let _5  = pq_sb(b, dst + 5,  72) in
  let _6  = pq_sb(b, dst + 6,  45) in  let _7  = pq_sb(b, dst + 7,  82) in
  let _8  = pq_sb(b, dst + 8,  69) in  let _9  = pq_sb(b, dst + 9,  80) in
  let _10 = pq_sb(b, dst + 10, 76) in  let _11 = pq_sb(b, dst + 11, 45) in
  let _12 = pq_sb(b, dst + 12, 80) in  let _13 = pq_sb(b, dst + 13, 81) in
  let _14 = pq_sb(b, dst + 14, 67) in  let _15 = pq_sb(b, dst + 15, 45) in
  let _16 = pq_sb(b, dst + 16, 72) in  let _17 = pq_sb(b, dst + 17, 89) in
  let _18 = pq_sb(b, dst + 18, 66) in  let _19 = pq_sb(b, dst + 19, 82) in
  let _20 = pq_sb(b, dst + 20, 73) in  let _21 = pq_sb(b, dst + 21, 68) in
  let _22 = pq_sb(b, dst + 22, 45) in  let _23 = pq_sb(b, dst + 23, 118) in
  let _24 = pq_sb(b, dst + 24, 49) in  let _25 = pq_sb(b, dst + 25, 0) in
  b;

/// Derive 96-byte hybrid session key block (master[32] || k_c2s[32] || k_s2c[32])
/// via domain-separated SHAKE256(domain || classical_ss || pq_ss || transcript_h).
effect(mmap)
fn pq_hybrid_combine(b:int) -> int =
  let b1 = pq_write_domain(b, 82112) in
  let _c = pq_copy(b1, 82112 + 26, 81920, 32) in
  let _p = pq_copy(b1, 82112 + 58, 81952, 32) in
  let _t = pq_copy(b1, 82112 + 90, 81984, 32) in
  pq_shake256(b1, 82112, 122, 82016, 96);


/// Read 64-bit little-endian integer from arena at byte offset.
effect(mmap) fn x25_u64(a:int, off:int) -> int = buf_u64(a, off);
/// Write 64-bit little-endian integer to arena at byte offset.
effect(mmap) fn x25_s64(a:int, off:int, v:int) -> int = buf_set_u64(a, off, v) & 0;

/// Return SHA-256 state offset in arena.
fn t13p_off_h() -> int = 4096;
/// Return SHA-256 working vector offset in arena.
fn t13p_off_v() -> int = 4160;
/// Return SHA-256 message schedule offset in arena.
fn t13p_off_w() -> int = 4224;
/// Return SHA-256 block buffer offset in arena.
fn t13p_off_blk() -> int = 4608;
/// Return SHA-256 digest temp offset in arena.
fn t13p_off_dig() -> int = 4864;
/// Return sockaddr_in scratch offset in arena.
fn t13p_off_sa() -> int = 13632;
/// Return pollfd scratch offset in arena.
fn t13p_off_pfd() -> int = 13696;
/// Return iterate parameter scratch offset in arena.
fn t13p_off_io() -> int = 24576;
/// Return ChaCha20 state offset in arena.
fn t13p_off_c2_st() -> int = 70000;
/// Return ChaCha20 working state offset in arena.
fn t13p_off_c2_wk() -> int = 70128;
/// Return ChaCha20 keystream offset in arena.
fn t13p_off_c2_ks() -> int = 70256;
/// Return Poly1305 r-limb offset in arena.
fn t13p_off_p13_r() -> int = 70512;
/// Return Poly1305 h-limb offset in arena.
fn t13p_off_p13_h() -> int = 70640;
/// Return Poly1305 pad offset in arena.
fn t13p_off_p13_pad() -> int = 70768;
/// Return Poly1305 block scratch offset in arena.
fn t13p_off_p13_blk() -> int = 70896;
/// Return Poly1305 computed tag offset in arena.
fn t13p_off_p13_tag() -> int = 71024;
/// Return Poly1305 lengths block offset in arena.
fn t13p_off_p13_len() -> int = 71152;

/// Read unsigned byte from TLS arena at offset.
effect(mmap) fn t13p_gb(a:int, off:int) -> int = buf_byte(a, off) & 255;
/// Write unsigned byte into TLS arena at offset.
effect(mmap) fn t13p_sb(a:int, off:int, v:int) -> int = buf_set_byte(a, off, v & 255);

/// Read 32-bit big-endian integer from TLS arena.
effect(mmap) fn t13p_be32_get(a:int, off:int) -> int =
  u32((t13p_gb(a, off) << 24) | (t13p_gb(a, off + 1) << 16) | (t13p_gb(a, off + 2) << 8) | t13p_gb(a, off + 3));

/// Write 32-bit big-endian integer into TLS arena.
effect(mmap) fn t13p_be32_set(a:int, off:int, v:int) -> int =
  let x = u32(v) in
  let _0 = t13p_sb(a, off, u32_shr(x, 24)) in
  let _1 = t13p_sb(a, off + 1, u32_shr(x, 16)) in
  let _2 = t13p_sb(a, off + 2, u32_shr(x, 8)) in
  t13p_sb(a, off + 3, x);

/// Read 16-bit big-endian integer from TLS arena.
effect(mmap) fn t13p_be16_get(a:int, off:int) -> int =
  (t13p_gb(a, off) << 8) | t13p_gb(a, off + 1);

/// Write 16-bit big-endian integer into TLS arena.
effect(mmap) fn t13p_be16_set(a:int, off:int, v:int) -> int =
  let _0 = t13p_sb(a, off, (v >> 8) & 255) in
  t13p_sb(a, off + 1, v & 255);

/// Read 24-bit big-endian integer from TLS arena.
effect(mmap) fn t13p_be24_get(a:int, off:int) -> int =
  (t13p_gb(a, off) << 16) | (t13p_gb(a, off + 1) << 8) | t13p_gb(a, off + 2);

/// Write 24-bit big-endian integer into TLS arena.
effect(mmap) fn t13p_be24_set(a:int, off:int, v:int) -> int =
  let _0 = t13p_sb(a, off, (v >> 16) & 255) in
  let _1 = t13p_sb(a, off + 1, (v >> 8) & 255) in
  t13p_sb(a, off + 2, v & 255);

/// Read 32-bit little-endian integer from TLS arena.
effect(mmap) fn t13p_le32_get(a:int, off:int) -> int =
  u32(t13p_gb(a, off) | (t13p_gb(a, off + 1) << 8) | (t13p_gb(a, off + 2) << 16) | (t13p_gb(a, off + 3) << 24));

/// Write 32-bit little-endian integer into TLS arena.
effect(mmap) fn t13p_le32_set(a:int, off:int, v:int) -> int =
  let x = u32(v) in
  let _0 = t13p_sb(a, off, x) in
  let _1 = t13p_sb(a, off + 1, u32_shr(x, 8)) in
  let _2 = t13p_sb(a, off + 2, u32_shr(x, 16)) in
  t13p_sb(a, off + 3, u32_shr(x, 24));

/// Write 64-bit little-endian integer into TLS arena.
effect(mmap) fn t13p_le64_set(a:int, off:int, v:int) -> int =
  let _0 = t13p_le32_set(a, off, v) in
  t13p_le32_set(a, off + 4, v >> 32);

/// Read 64-bit integer from TLS arena.
effect(mmap) fn t13p_i64_get(a:int, off:int) -> int = x25_u64(a, off);
/// Write 64-bit integer into TLS arena.
effect(mmap) fn t13p_i64_set(a:int, off:int, v:int) -> int = x25_s64(a, off, v);


/// Zero one byte in TLS arena range.
effect(mmap) fn t13p_zero_step(acc:int, i:int, a:int, off:int) -> int =
  t13p_sb(a, off + i, 0) + (acc & 0);

/// Zero n bytes in TLS arena starting at offset.
effect(mmap) fn t13p_zero(a:int, off:int, n:int) -> int =
  n <= 0 ? 0 : iterate(t13p_zero_step, n, 0, a, off);

/// Copy one byte within TLS arena.
effect(mmap) fn t13p_copy_step(acc:int, i:int, a:int, dst:int, src:int) -> int =
  t13p_sb(a, dst + i, t13p_gb(a, src + i)) + (acc & 0);

/// Copy n bytes within TLS arena from src to dst.
effect(mmap) fn t13p_copy(a:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(t13p_copy_step, n, 0, a, dst, src);

/// Accumulate XOR difference for one byte in constant-time compare.
effect(mmap) fn t13p_ct_eq_step(acc:int, i:int, a:int, x:int, y:int) -> int =
  acc | (t13p_gb(a, x + i) ^ t13p_gb(a, y + i));

/// Constant-time equality check over n bytes in TLS arena.
effect(mmap) fn t13p_ct_eq(a:int, x:int, y:int, n:int) -> int =
  n <= 0 ? 1 : (iterate(t13p_ct_eq_step, n, 0, a, x, y) == 0 ? 1 : 0);

/// Accumulate OR for one byte in constant-time zero check.
effect(mmap) fn t13p_all_zero_step(acc:int, i:int, a:int, off:int) -> int =
  acc | t13p_gb(a, off + i);

/// Constant-time check whether n bytes in TLS arena are zero.
effect(mmap) fn t13p_is_all_zero(a:int, off:int, n:int) -> int =
  iterate(t13p_all_zero_step, n, 0, a, off) == 0 ? 1 : 0;


/// Initialize SHA-256 hash state words (FIPS 180-4 IV).
effect(mmap) fn t13p_sha256_init_h(a:int) -> int =
  let _0 = t13p_be32_set(a, t13p_off_h() + 0, 1779033703) in
  let _1 = t13p_be32_set(a, t13p_off_h() + 4, 3144134277) in
  let _2 = t13p_be32_set(a, t13p_off_h() + 8, 1013904242) in
  let _3 = t13p_be32_set(a, t13p_off_h() + 12, 2773480762) in
  let _4 = t13p_be32_set(a, t13p_off_h() + 16, 1359893119) in
  let _5 = t13p_be32_set(a, t13p_off_h() + 20, 2600822924) in
  let _6 = t13p_be32_set(a, t13p_off_h() + 24, 528734635) in
  t13p_be32_set(a, t13p_off_h() + 28, 1541459225);

/// Load one big-endian message word into SHA-256 schedule W[0..15].
effect(mmap) fn t13p_sha_load_w0(acc:int, i:int, a:int, blk:int) -> int =
  t13p_be32_set(a, t13p_off_w() + i * 4, t13p_be32_get(a, blk + i * 4)) + (acc & 0);

/// Expand one SHA-256 message schedule word W[16..63].
effect(mmap) fn t13p_sha_expand_w(acc:int, j:int, a:int) -> int =
  let i = j + 16 in
  let w15 = t13p_be32_get(a, t13p_off_w() + (i - 15) * 4) in
  let w2 = t13p_be32_get(a, t13p_off_w() + (i - 2) * 4) in
  let w16 = t13p_be32_get(a, t13p_off_w() + (i - 16) * 4) in
  let w7 = t13p_be32_get(a, t13p_off_w() + (i - 7) * 4) in
  let wi = u32_add(u32_add(w16, std_sha256_small0(w15)), u32_add(w7, std_sha256_small1(w2))) in
  t13p_be32_set(a, t13p_off_w() + i * 4, wi) + (acc & 0);

/// Execute one SHA-256 compression round.
effect(mmap) fn t13p_sha_round(acc:int, i:int, a:int) -> int =
  let va = t13p_be32_get(a, t13p_off_v() + 0) in
  let vb = t13p_be32_get(a, t13p_off_v() + 4) in
  let vc = t13p_be32_get(a, t13p_off_v() + 8) in
  let vd = t13p_be32_get(a, t13p_off_v() + 12) in
  let ve = t13p_be32_get(a, t13p_off_v() + 16) in
  let vf = t13p_be32_get(a, t13p_off_v() + 20) in
  let vg = t13p_be32_get(a, t13p_off_v() + 24) in
  let vh = t13p_be32_get(a, t13p_off_v() + 28) in
  let s1 = std_sha256_big1(ve) in
  let ch = u32_xor(u32_and(ve, vf), u32_and(u32_xor(ve, 4294967295), vg)) in
  let ki = u32(std_sha256_k(i)) in
  let wi = t13p_be32_get(a, t13p_off_w() + i * 4) in
  let t1 = u32_add(u32_add(u32_add(vh, s1), ch), u32_add(ki, wi)) in
  let s0 = std_sha256_big0(va) in
  let maj = u32_xor(u32_xor(u32_and(va, vb), u32_and(va, vc)), u32_and(vb, vc)) in
  let t2 = u32_add(s0, maj) in
  let _0 = t13p_be32_set(a, t13p_off_v() + 28, vg) in
  let _1 = t13p_be32_set(a, t13p_off_v() + 24, vf) in
  let _2 = t13p_be32_set(a, t13p_off_v() + 20, ve) in
  let _3 = t13p_be32_set(a, t13p_off_v() + 16, u32_add(vd, t1)) in
  let _4 = t13p_be32_set(a, t13p_off_v() + 12, vc) in
  let _5 = t13p_be32_set(a, t13p_off_v() + 8, vb) in
  let _6 = t13p_be32_set(a, t13p_off_v() + 4, va) in
  t13p_be32_set(a, t13p_off_v() + 0, u32_add(t1, t2)) + (acc & 0);

/// Add SHA-256 working variables back into state word.
effect(mmap) fn t13p_sha_add_h(acc:int, i:int, a:int) -> int =
  let hv = t13p_be32_get(a, t13p_off_h() + i * 4) in
  let vv = t13p_be32_get(a, t13p_off_v() + i * 4) in
  t13p_be32_set(a, t13p_off_h() + i * 4, u32_add(hv, vv)) + (acc & 0);

/// Run full 64-round SHA-256 block compression.
effect(mmap) fn t13p_sha_compress(a:int, blk:int) -> int =
  let _0 = iterate(t13p_sha_load_w0, 16, 0, a, blk) in
  let _1 = iterate(t13p_sha_expand_w, 48, 0, a) in
  let _2 = t13p_copy(a, t13p_off_v(), t13p_off_h(), 32) in
  let _3 = iterate(t13p_sha_round, 64, 0, a) in
  iterate(t13p_sha_add_h, 8, 0, a);

/// Process one 64-byte message block in SHA-256.
effect(mmap) fn t13p_sha_blk_step(acc:int, b:int, a:int, msg_off:int) -> int =
  t13p_sha_compress(a, msg_off + b * 64) + (acc & 0);

/// Compute FIPS 180-4 SHA-256 digest over arena byte range.
effect(mmap) fn t13p_sha256(a:int, msg_off:int, msg_len:int, out_off:int) -> int =
  let _init = t13p_sha256_init_h(a) in
  let full_blks = msg_len / 64 in
  let rem = msg_len - full_blks * 64 in
  let _fb = full_blks > 0 ? iterate(t13p_sha_blk_step, full_blks, 0, a, msg_off) : 0 in
  let _z0 = t13p_zero(a, t13p_off_blk(), 128) in
  let _cp = t13p_copy(a, t13p_off_blk(), msg_off + full_blks * 64, rem) in
  let _p = t13p_sb(a, t13p_off_blk() + rem, 128) in
  let bit_len = msg_len * 8 in
  let pad_blks = rem < 56 ? 1 : 2 in
  let len_off = pad_blks == 1 ? 56 : 120 in
  let _lb0 = t13p_be32_set(a, t13p_off_blk() + len_off, bit_len >> 32) in
  let _lb1 = t13p_be32_set(a, t13p_off_blk() + len_off + 4, bit_len) in
  let _c0 = t13p_sha_compress(a, t13p_off_blk()) in
  let _c1 = pad_blks == 2 ? t13p_sha_compress(a, t13p_off_blk() + 64) : 0 in
  t13p_copy(a, out_off, t13p_off_h(), 32);


// ---- Pure-GS RFC 8439 ChaCha20 ----
/// Rotate 32-bit unsigned word left by n bits.
fn t13p_rotl32(x:int, n:int) -> int =
  let u = u32(x) in
  u32((u << n) | u32_shr(u, 32 - n));

/// Execute one RFC 8439 ChaCha20 quarter-round on state words.
effect(mmap) fn t13p_c2_qr(a:int, ai:int, bi:int, ci:int, di:int) -> int =
  let w = t13p_off_c2_wk() in
  let va = t13p_le32_get(a, w + ai * 4) in
  let vb = t13p_le32_get(a, w + bi * 4) in
  let vc = t13p_le32_get(a, w + ci * 4) in
  let vd = t13p_le32_get(a, w + di * 4) in
  let va1 = u32_add(va, vb) in
  let vd1 = t13p_rotl32(u32_xor(vd, va1), 16) in
  let vc1 = u32_add(vc, vd1) in
  let vb1 = t13p_rotl32(u32_xor(vb, vc1), 12) in
  let va2 = u32_add(va1, vb1) in
  let vd2 = t13p_rotl32(u32_xor(vd1, va2), 8) in
  let vc2 = u32_add(vc1, vd2) in
  let vb2 = t13p_rotl32(u32_xor(vb1, vc2), 7) in
  let _0 = t13p_le32_set(a, w + ai * 4, va2) in
  let _1 = t13p_le32_set(a, w + bi * 4, vb2) in
  let _2 = t13p_le32_set(a, w + ci * 4, vc2) in
  t13p_le32_set(a, w + di * 4, vd2);

/// Execute one ChaCha20 column+diagonal double round using u64 word loads/stores and local state words.
effect(mmap) fn t13p_c2_dround(acc:int, r:int, a:int) -> int =
  let w = 70128 in
  let m = 4294967295 in
  let q0 = buf_u64(a, w + 0) in let q1 = buf_u64(a, w + 8) in
  let q2 = buf_u64(a, w + 16) in let q3 = buf_u64(a, w + 24) in
  let q4 = buf_u64(a, w + 32) in let q5 = buf_u64(a, w + 40) in
  let q6 = buf_u64(a, w + 48) in let q7 = buf_u64(a, w + 56) in
  let v0 = q0 & m in let v1 = (q0 >> 32) & m in
  let v2 = q1 & m in let v3 = (q1 >> 32) & m in
  let v4 = q2 & m in let v5 = (q2 >> 32) & m in
  let v6 = q3 & m in let v7 = (q3 >> 32) & m in
  let v8 = q4 & m in let v9 = (q4 >> 32) & m in
  let v10 = q5 & m in let v11 = (q5 >> 32) & m in
  let v12 = q6 & m in let v13 = (q6 >> 32) & m in
  let v14 = q7 & m in let v15 = (q7 >> 32) & m in
  // col 0: 0,4,8,12
  let a0 = (v0 + v4) & m in let t = v12 ^ a0 in let d0 = ((t << 16) | (t >> 16)) & m in
  let c0 = (v8 + d0) & m in let t = v4 ^ c0 in let b0 = ((t << 12) | (t >> 20)) & m in
  let a0 = (a0 + b0) & m in let t = d0 ^ a0 in let d0 = ((t << 8) | (t >> 24)) & m in
  let c0 = (c0 + d0) & m in let t = b0 ^ c0 in let b0 = ((t << 7) | (t >> 25)) & m in
  // col 1: 1,5,9,13
  let a1 = (v1 + v5) & m in let t = v13 ^ a1 in let d1 = ((t << 16) | (t >> 16)) & m in
  let c1 = (v9 + d1) & m in let t = v5 ^ c1 in let b1 = ((t << 12) | (t >> 20)) & m in
  let a1 = (a1 + b1) & m in let t = d1 ^ a1 in let d1 = ((t << 8) | (t >> 24)) & m in
  let c1 = (c1 + d1) & m in let t = b1 ^ c1 in let b1 = ((t << 7) | (t >> 25)) & m in
  // col 2: 2,6,10,14
  let a2 = (v2 + v6) & m in let t = v14 ^ a2 in let d2 = ((t << 16) | (t >> 16)) & m in
  let c2 = (v10 + d2) & m in let t = v6 ^ c2 in let b2 = ((t << 12) | (t >> 20)) & m in
  let a2 = (a2 + b2) & m in let t = d2 ^ a2 in let d2 = ((t << 8) | (t >> 24)) & m in
  let c2 = (c2 + d2) & m in let t = b2 ^ c2 in let b2 = ((t << 7) | (t >> 25)) & m in
  // col 3: 3,7,11,15
  let a3 = (v3 + v7) & m in let t = v15 ^ a3 in let d3 = ((t << 16) | (t >> 16)) & m in
  let c3 = (v11 + d3) & m in let t = v7 ^ c3 in let b3 = ((t << 12) | (t >> 20)) & m in
  let a3 = (a3 + b3) & m in let t = d3 ^ a3 in let d3 = ((t << 8) | (t >> 24)) & m in
  let c3 = (c3 + d3) & m in let t = b3 ^ c3 in let b3 = ((t << 7) | (t >> 25)) & m in
  // diag 0: a0,b1,c2,d3
  let x0 = (a0 + b1) & m in let t = d3 ^ x0 in let w3 = ((t << 16) | (t >> 16)) & m in
  let z2 = (c2 + w3) & m in let t = b1 ^ z2 in let y1 = ((t << 12) | (t >> 20)) & m in
  let x0 = (x0 + y1) & m in let t = w3 ^ x0 in let w3 = ((t << 8) | (t >> 24)) & m in
  let z2 = (z2 + w3) & m in let t = y1 ^ z2 in let y1 = ((t << 7) | (t >> 25)) & m in
  // diag 1: a1,b2,c3,d0
  let x1 = (a1 + b2) & m in let t = d0 ^ x1 in let w0 = ((t << 16) | (t >> 16)) & m in
  let z3 = (c3 + w0) & m in let t = b2 ^ z3 in let y2 = ((t << 12) | (t >> 20)) & m in
  let x1 = (x1 + y2) & m in let t = w0 ^ x1 in let w0 = ((t << 8) | (t >> 24)) & m in
  let z3 = (z3 + w0) & m in let t = y2 ^ z3 in let y2 = ((t << 7) | (t >> 25)) & m in
  // diag 2: a2,b3,c0,d1
  let x2 = (a2 + b3) & m in let t = d1 ^ x2 in let w1 = ((t << 16) | (t >> 16)) & m in
  let z0 = (c0 + w1) & m in let t = b3 ^ z0 in let y3 = ((t << 12) | (t >> 20)) & m in
  let x2 = (x2 + y3) & m in let t = w1 ^ x2 in let w1 = ((t << 8) | (t >> 24)) & m in
  let z0 = (z0 + w1) & m in let t = y3 ^ z0 in let y3 = ((t << 7) | (t >> 25)) & m in
  // diag 3: a3,b0,c1,d2
  let x3 = (a3 + b0) & m in let t = d2 ^ x3 in let w2 = ((t << 16) | (t >> 16)) & m in
  let z1 = (c1 + w2) & m in let t = b0 ^ z1 in let y0 = ((t << 12) | (t >> 20)) & m in
  let x3 = (x3 + y0) & m in let t = w2 ^ x3 in let w2 = ((t << 8) | (t >> 24)) & m in
  let z1 = (z1 + w2) & m in let t = y0 ^ z1 in let y0 = ((t << 7) | (t >> 25)) & m in
  let _0 = buf_set_u64(a, w + 0, x0 | (x1 << 32)) & 0 in
  let _1 = buf_set_u64(a, w + 8, x2 | (x3 << 32)) & 0 in
  let _2 = buf_set_u64(a, w + 16, y0 | (y1 << 32)) & 0 in
  let _3 = buf_set_u64(a, w + 24, y2 | (y3 << 32)) & 0 in
  let _4 = buf_set_u64(a, w + 32, z0 | (z1 << 32)) & 0 in
  let _5 = buf_set_u64(a, w + 40, z2 | (z3 << 32)) & 0 in
  let _6 = buf_set_u64(a, w + 48, w0 | (w1 << 32)) & 0 in
  let _7 = buf_set_u64(a, w + 56, w2 | (w3 << 32)) & 0 in
  acc;

/// Execute two consecutive ChaCha20 double rounds (4 rounds) keeping state words in locals.
effect(mmap) fn t13p_c2_dround2(acc:int, r:int, a:int) -> int =
  let w = 70128 in
  let m = 4294967295 in
  let q0 = buf_u64(a, w + 0) in let q1 = buf_u64(a, w + 8) in
  let q2 = buf_u64(a, w + 16) in let q3 = buf_u64(a, w + 24) in
  let q4 = buf_u64(a, w + 32) in let q5 = buf_u64(a, w + 40) in
  let q6 = buf_u64(a, w + 48) in let q7 = buf_u64(a, w + 56) in
  let v0 = q0 & m in let v1 = (q0 >> 32) & m in
  let v2 = q1 & m in let v3 = (q1 >> 32) & m in
  let v4 = q2 & m in let v5 = (q2 >> 32) & m in
  let v6 = q3 & m in let v7 = (q3 >> 32) & m in
  let v8 = q4 & m in let v9 = (q4 >> 32) & m in
  let v10 = q5 & m in let v11 = (q5 >> 32) & m in
  let v12 = q6 & m in let v13 = (q6 >> 32) & m in
  let v14 = q7 & m in let v15 = (q7 >> 32) & m in
  // dr 1 col
  let a0 = (v0 + v4) & m in let t = v12 ^ a0 in let d0 = ((t << 16) | (t >> 16)) & m in
  let c0 = (v8 + d0) & m in let t = v4 ^ c0 in let b0 = ((t << 12) | (t >> 20)) & m in
  let a0 = (a0 + b0) & m in let t = d0 ^ a0 in let d0 = ((t << 8) | (t >> 24)) & m in
  let c0 = (c0 + d0) & m in let t = b0 ^ c0 in let b0 = ((t << 7) | (t >> 25)) & m in
  let a1 = (v1 + v5) & m in let t = v13 ^ a1 in let d1 = ((t << 16) | (t >> 16)) & m in
  let c1 = (v9 + d1) & m in let t = v5 ^ c1 in let b1 = ((t << 12) | (t >> 20)) & m in
  let a1 = (a1 + b1) & m in let t = d1 ^ a1 in let d1 = ((t << 8) | (t >> 24)) & m in
  let c1 = (c1 + d1) & m in let t = b1 ^ c1 in let b1 = ((t << 7) | (t >> 25)) & m in
  let a2 = (v2 + v6) & m in let t = v14 ^ a2 in let d2 = ((t << 16) | (t >> 16)) & m in
  let c2 = (v10 + d2) & m in let t = v6 ^ c2 in let b2 = ((t << 12) | (t >> 20)) & m in
  let a2 = (a2 + b2) & m in let t = d2 ^ a2 in let d2 = ((t << 8) | (t >> 24)) & m in
  let c2 = (c2 + d2) & m in let t = b2 ^ c2 in let b2 = ((t << 7) | (t >> 25)) & m in
  let a3 = (v3 + v7) & m in let t = v15 ^ a3 in let d3 = ((t << 16) | (t >> 16)) & m in
  let c3 = (v11 + d3) & m in let t = v7 ^ c3 in let b3 = ((t << 12) | (t >> 20)) & m in
  let a3 = (a3 + b3) & m in let t = d3 ^ a3 in let d3 = ((t << 8) | (t >> 24)) & m in
  let c3 = (c3 + d3) & m in let t = b3 ^ c3 in let b3 = ((t << 7) | (t >> 25)) & m in
  // dr 1 diag
  let x0 = (a0 + b1) & m in let t = d3 ^ x0 in let w3 = ((t << 16) | (t >> 16)) & m in
  let z2 = (c2 + w3) & m in let t = b1 ^ z2 in let y1 = ((t << 12) | (t >> 20)) & m in
  let x0 = (x0 + y1) & m in let t = w3 ^ x0 in let w3 = ((t << 8) | (t >> 24)) & m in
  let z2 = (z2 + w3) & m in let t = y1 ^ z2 in let y1 = ((t << 7) | (t >> 25)) & m in
  let x1 = (a1 + b2) & m in let t = d0 ^ x1 in let w0 = ((t << 16) | (t >> 16)) & m in
  let z3 = (c3 + w0) & m in let t = b2 ^ z3 in let y2 = ((t << 12) | (t >> 20)) & m in
  let x1 = (x1 + y2) & m in let t = w0 ^ x1 in let w0 = ((t << 8) | (t >> 24)) & m in
  let z3 = (z3 + w0) & m in let t = y2 ^ z3 in let y2 = ((t << 7) | (t >> 25)) & m in
  let x2 = (a2 + b3) & m in let t = d1 ^ x2 in let w1 = ((t << 16) | (t >> 16)) & m in
  let z0 = (c0 + w1) & m in let t = b3 ^ z0 in let y3 = ((t << 12) | (t >> 20)) & m in
  let x2 = (x2 + y3) & m in let t = w1 ^ x2 in let w1 = ((t << 8) | (t >> 24)) & m in
  let z0 = (z0 + w1) & m in let t = y3 ^ z0 in let y3 = ((t << 7) | (t >> 25)) & m in
  let x3 = (a3 + b0) & m in let t = d2 ^ x3 in let w2 = ((t << 16) | (t >> 16)) & m in
  let z1 = (c1 + w2) & m in let t = b0 ^ z1 in let y0 = ((t << 12) | (t >> 20)) & m in
  let x3 = (x3 + y0) & m in let t = w2 ^ x3 in let w2 = ((t << 8) | (t >> 24)) & m in
  let z1 = (z1 + w2) & m in let t = y0 ^ z1 in let y0 = ((t << 7) | (t >> 25)) & m in
  // dr 2 col: x0..x3, y0..y3, z0..z3, w0..w3
  let a0 = (x0 + y0) & m in let t = w0 ^ a0 in let d0 = ((t << 16) | (t >> 16)) & m in
  let c0 = (z0 + d0) & m in let t = y0 ^ c0 in let b0 = ((t << 12) | (t >> 20)) & m in
  let a0 = (a0 + b0) & m in let t = d0 ^ a0 in let d0 = ((t << 8) | (t >> 24)) & m in
  let c0 = (c0 + d0) & m in let t = b0 ^ c0 in let b0 = ((t << 7) | (t >> 25)) & m in
  let a1 = (x1 + y1) & m in let t = w1 ^ a1 in let d1 = ((t << 16) | (t >> 16)) & m in
  let c1 = (z1 + d1) & m in let t = y1 ^ c1 in let b1 = ((t << 12) | (t >> 20)) & m in
  let a1 = (a1 + b1) & m in let t = d1 ^ a1 in let d1 = ((t << 8) | (t >> 24)) & m in
  let c1 = (c1 + d1) & m in let t = b1 ^ c1 in let b1 = ((t << 7) | (t >> 25)) & m in
  let a2 = (x2 + y2) & m in let t = w2 ^ a2 in let d2 = ((t << 16) | (t >> 16)) & m in
  let c2 = (z2 + d2) & m in let t = y2 ^ c2 in let b2 = ((t << 12) | (t >> 20)) & m in
  let a2 = (a2 + b2) & m in let t = d2 ^ a2 in let d2 = ((t << 8) | (t >> 24)) & m in
  let c2 = (c2 + d2) & m in let t = b2 ^ c2 in let b2 = ((t << 7) | (t >> 25)) & m in
  let a3 = (x3 + y3) & m in let t = w3 ^ a3 in let d3 = ((t << 16) | (t >> 16)) & m in
  let c3 = (z3 + d3) & m in let t = y3 ^ c3 in let b3 = ((t << 12) | (t >> 20)) & m in
  let a3 = (a3 + b3) & m in let t = d3 ^ a3 in let d3 = ((t << 8) | (t >> 24)) & m in
  let c3 = (c3 + d3) & m in let t = b3 ^ c3 in let b3 = ((t << 7) | (t >> 25)) & m in
  // dr 2 diag
  let x0 = (a0 + b1) & m in let t = d3 ^ x0 in let w3 = ((t << 16) | (t >> 16)) & m in
  let z2 = (c2 + w3) & m in let t = b1 ^ z2 in let y1 = ((t << 12) | (t >> 20)) & m in
  let x0 = (x0 + y1) & m in let t = w3 ^ x0 in let w3 = ((t << 8) | (t >> 24)) & m in
  let z2 = (z2 + w3) & m in let t = y1 ^ z2 in let y1 = ((t << 7) | (t >> 25)) & m in
  let x1 = (a1 + b2) & m in let t = d0 ^ x1 in let w0 = ((t << 16) | (t >> 16)) & m in
  let z3 = (c3 + w0) & m in let t = b2 ^ z3 in let y2 = ((t << 12) | (t >> 20)) & m in
  let x1 = (x1 + y2) & m in let t = w0 ^ x1 in let w0 = ((t << 8) | (t >> 24)) & m in
  let z3 = (z3 + w0) & m in let t = y2 ^ z3 in let y2 = ((t << 7) | (t >> 25)) & m in
  let x2 = (a2 + b3) & m in let t = d1 ^ x2 in let w1 = ((t << 16) | (t >> 16)) & m in
  let z0 = (c0 + w1) & m in let t = b3 ^ z0 in let y3 = ((t << 12) | (t >> 20)) & m in
  let x2 = (x2 + y3) & m in let t = w1 ^ x2 in let w1 = ((t << 8) | (t >> 24)) & m in
  let z0 = (z0 + w1) & m in let t = y3 ^ z0 in let y3 = ((t << 7) | (t >> 25)) & m in
  let x3 = (a3 + b0) & m in let t = d2 ^ x3 in let w2 = ((t << 16) | (t >> 16)) & m in
  let z1 = (c1 + w2) & m in let t = b0 ^ z1 in let y0 = ((t << 12) | (t >> 20)) & m in
  let x3 = (x3 + y0) & m in let t = w2 ^ x3 in let w2 = ((t << 8) | (t >> 24)) & m in
  let z1 = (z1 + w2) & m in let t = y0 ^ z1 in let y0 = ((t << 7) | (t >> 25)) & m in
  let _0 = buf_set_u64(a, w + 0, x0 | (x1 << 32)) & 0 in
  let _1 = buf_set_u64(a, w + 8, x2 | (x3 << 32)) & 0 in
  let _2 = buf_set_u64(a, w + 16, y0 | (y1 << 32)) & 0 in
  let _3 = buf_set_u64(a, w + 24, y2 | (y3 << 32)) & 0 in
  let _4 = buf_set_u64(a, w + 32, z0 | (z1 << 32)) & 0 in
  let _5 = buf_set_u64(a, w + 40, z2 | (z3 << 32)) & 0 in
  let _6 = buf_set_u64(a, w + 48, w0 | (w1 << 32)) & 0 in
  let _7 = buf_set_u64(a, w + 56, w2 | (w3 << 32)) & 0 in
  acc;

/// Add initial ChaCha20 state word into working state.
effect(mmap) fn t13p_c2_add_st(acc:int, i:int, a:int) -> int =
  let s = t13p_le32_get(a, t13p_off_c2_st() + i * 4) in
  let w = t13p_le32_get(a, t13p_off_c2_wk() + i * 4) in
  t13p_le32_set(a, t13p_off_c2_ks() + i * 4, u32_add(s, w)) + (acc & 0);

/// Generate one 64-byte RFC 8439 ChaCha20 keystream block with u64 state staging and fused add-back.
effect(mmap) fn t13p_chacha20_block(a:int, key_off:int, ctr:int, nonce_off:int) -> int =
  let st = 70000 in
  let wk = 70128 in
  let ks = 70256 in
  let m = 4294967295 in
  let _c01 = buf_set_u64(a, st + 0, 1634760805 | (857760878 << 32)) & 0 in
  let _c23 = buf_set_u64(a, st + 8, 2036477234 | (1797285236 << 32)) & 0 in
  let _k0 = buf_set_u64(a, st + 16, buf_u64(a, key_off + 0)) & 0 in
  let _k1 = buf_set_u64(a, st + 24, buf_u64(a, key_off + 8)) & 0 in
  let _k2 = buf_set_u64(a, st + 32, buf_u64(a, key_off + 16)) & 0 in
  let _k3 = buf_set_u64(a, st + 40, buf_u64(a, key_off + 24)) & 0 in
  let n0 = buf_u64(a, nonce_off + 0) & m in
  let _ct = buf_set_u64(a, st + 48, (ctr & m) | (n0 << 32)) & 0 in
  let _n1 = buf_set_u64(a, st + 56, buf_u64(a, nonce_off + 4)) & 0 in
  let _w0 = buf_set_u64(a, wk + 0, buf_u64(a, st + 0)) & 0 in
  let _w1 = buf_set_u64(a, wk + 8, buf_u64(a, st + 8)) & 0 in
  let _w2 = buf_set_u64(a, wk + 16, buf_u64(a, st + 16)) & 0 in
  let _w3 = buf_set_u64(a, wk + 24, buf_u64(a, st + 24)) & 0 in
  let _w4 = buf_set_u64(a, wk + 32, buf_u64(a, st + 32)) & 0 in
  let _w5 = buf_set_u64(a, wk + 40, buf_u64(a, st + 40)) & 0 in
  let _w6 = buf_set_u64(a, wk + 48, buf_u64(a, st + 48)) & 0 in
  let _w7 = buf_set_u64(a, wk + 56, buf_u64(a, st + 56)) & 0 in
  let _dr = t13p_c2_dround2(t13p_c2_dround2(t13p_c2_dround2(t13p_c2_dround2(t13p_c2_dround2(0, 0, a), 1, a), 2, a), 3, a), 4, a) in
  let s0 = buf_u64(a, st + 0) in let u0 = buf_u64(a, wk + 0) in
  let _a0 = buf_set_u64(a, ks + 0, ((s0 + u0) & m) | ((((s0 >> 32) + (u0 >> 32)) & m) << 32)) & 0 in
  let s1 = buf_u64(a, st + 8) in let u1 = buf_u64(a, wk + 8) in
  let _a1 = buf_set_u64(a, ks + 8, ((s1 + u1) & m) | ((((s1 >> 32) + (u1 >> 32)) & m) << 32)) & 0 in
  let s2 = buf_u64(a, st + 16) in let u2 = buf_u64(a, wk + 16) in
  let _a2 = buf_set_u64(a, ks + 16, ((s2 + u2) & m) | ((((s2 >> 32) + (u2 >> 32)) & m) << 32)) & 0 in
  let s3 = buf_u64(a, st + 24) in let u3 = buf_u64(a, wk + 24) in
  let _a3 = buf_set_u64(a, ks + 24, ((s3 + u3) & m) | ((((s3 >> 32) + (u3 >> 32)) & m) << 32)) & 0 in
  let s4 = buf_u64(a, st + 32) in let u4 = buf_u64(a, wk + 32) in
  let _a4 = buf_set_u64(a, ks + 32, ((s4 + u4) & m) | ((((s4 >> 32) + (u4 >> 32)) & m) << 32)) & 0 in
  let s5 = buf_u64(a, st + 40) in let u5 = buf_u64(a, wk + 40) in
  let _a5 = buf_set_u64(a, ks + 40, ((s5 + u5) & m) | ((((s5 >> 32) + (u5 >> 32)) & m) << 32)) & 0 in
  let s6 = buf_u64(a, st + 48) in let u6 = buf_u64(a, wk + 48) in
  let _a6 = buf_set_u64(a, ks + 48, ((s6 + u6) & m) | ((((s6 >> 32) + (u6 >> 32)) & m) << 32)) & 0 in
  let s7 = buf_u64(a, st + 56) in let u7 = buf_u64(a, wk + 56) in
  buf_set_u64(a, ks + 56, ((s7 + u7) & m) | ((((s7 >> 32) + (u7 >> 32)) & m) << 32)) & 0;

/// XOR one plaintext/ciphertext byte with ChaCha20 keystream.
effect(mmap) fn t13p_c2_xor_byte(acc:int, i:int, a:int, in_b:int, out_b:int) -> int =
  t13p_sb(a, out_b + i, t13p_gb(a, in_b + i) ^ t13p_gb(a, t13p_off_c2_ks() + i)) + (acc & 0);

// Params passed via t13p_off_io() slots: [0]=key_off, [8]=ctr0, [16]=nonce_off, [24]=in_off, [32]=mlen, [40]=out_off
/// Process one 64-byte block with pre-staged ChaCha20 state and fused add-back+XOR.
effect(mmap) fn t13p_c2_xor_blk(acc:int, b:int, a:int) -> int =
  let io = 24576 in
  let st = 70000 in
  let wk = 70128 in
  let ks = 70256 in
  let m = 4294967295 in
  let ctr0 = buf_u64(a, io + 8) in
  let in_off = buf_u64(a, io + 24) in
  let mlen = buf_u64(a, io + 32) in
  let out_off = buf_u64(a, io + 40) in
  let pos = b * 64 in
  let rem = mlen - pos in
  let n = rem > 64 ? 64 : rem in
  let s0 = buf_u64(a, st + 0) in
  let s1 = buf_u64(a, st + 8) in
  let s2 = buf_u64(a, st + 16) in
  let s3 = buf_u64(a, st + 24) in
  let s4 = buf_u64(a, st + 32) in
  let s5 = buf_u64(a, st + 40) in
  let s6 = ((ctr0 + b) & m) | (buf_u64(a, st + 48) & (m << 32)) in
  let s7 = buf_u64(a, st + 56) in
  let _w0 = buf_set_u64(a, wk + 0, s0) & 0 in
  let _w1 = buf_set_u64(a, wk + 8, s1) & 0 in
  let _w2 = buf_set_u64(a, wk + 16, s2) & 0 in
  let _w3 = buf_set_u64(a, wk + 24, s3) & 0 in
  let _w4 = buf_set_u64(a, wk + 32, s4) & 0 in
  let _w5 = buf_set_u64(a, wk + 40, s5) & 0 in
  let _w6 = buf_set_u64(a, wk + 48, s6) & 0 in
  let _w7 = buf_set_u64(a, wk + 56, s7) & 0 in
  let _dr = t13p_c2_dround2(t13p_c2_dround2(t13p_c2_dround2(t13p_c2_dround2(t13p_c2_dround2(0, 0, a), 1, a), 2, a), 3, a), 4, a) in
  let ib = in_off + pos in
  let ob = out_off + pos in
  let u0 = buf_u64(a, wk + 0) in
  let u1 = buf_u64(a, wk + 8) in
  let u2 = buf_u64(a, wk + 16) in
  let u3 = buf_u64(a, wk + 24) in
  let u4 = buf_u64(a, wk + 32) in
  let u5 = buf_u64(a, wk + 40) in
  let u6 = buf_u64(a, wk + 48) in
  let u7 = buf_u64(a, wk + 56) in
  let k0 = ((s0 + u0) & m) | ((((s0 >> 32) + (u0 >> 32)) & m) << 32) in
  let k1 = ((s1 + u1) & m) | ((((s1 >> 32) + (u1 >> 32)) & m) << 32) in
  let k2 = ((s2 + u2) & m) | ((((s2 >> 32) + (u2 >> 32)) & m) << 32) in
  let k3 = ((s3 + u3) & m) | ((((s3 >> 32) + (u3 >> 32)) & m) << 32) in
  let k4 = ((s4 + u4) & m) | ((((s4 >> 32) + (u4 >> 32)) & m) << 32) in
  let k5 = ((s5 + u5) & m) | ((((s5 >> 32) + (u5 >> 32)) & m) << 32) in
  let k6 = ((s6 + u6) & m) | ((((s6 >> 32) + (u6 >> 32)) & m) << 32) in
  let k7 = ((s7 + u7) & m) | ((((s7 >> 32) + (u7 >> 32)) & m) << 32) in
  n == 64 ? (
    let _x0 = buf_set_u64(a, ob + 0, buf_u64(a, ib + 0) ^ k0) & 0 in
    let _x1 = buf_set_u64(a, ob + 8, buf_u64(a, ib + 8) ^ k1) & 0 in
    let _x2 = buf_set_u64(a, ob + 16, buf_u64(a, ib + 16) ^ k2) & 0 in
    let _x3 = buf_set_u64(a, ob + 24, buf_u64(a, ib + 24) ^ k3) & 0 in
    let _x4 = buf_set_u64(a, ob + 32, buf_u64(a, ib + 32) ^ k4) & 0 in
    let _x5 = buf_set_u64(a, ob + 40, buf_u64(a, ib + 40) ^ k5) & 0 in
    let _x6 = buf_set_u64(a, ob + 48, buf_u64(a, ib + 48) ^ k6) & 0 in
    buf_set_u64(a, ob + 56, buf_u64(a, ib + 56) ^ k7) & 0 + (acc & 0)
  ) : (
    let _a0 = buf_set_u64(a, ks + 0, k0) & 0 in
    let _a1 = buf_set_u64(a, ks + 8, k1) & 0 in
    let _a2 = buf_set_u64(a, ks + 16, k2) & 0 in
    let _a3 = buf_set_u64(a, ks + 24, k3) & 0 in
    let _a4 = buf_set_u64(a, ks + 32, k4) & 0 in
    let _a5 = buf_set_u64(a, ks + 40, k5) & 0 in
    let _a6 = buf_set_u64(a, ks + 48, k6) & 0 in
    let _a7 = buf_set_u64(a, ks + 56, k7) & 0 in
    iterate(t13p_c2_xor_byte, n, 0, a, ib, ob) + (acc & 0)
  );

/// Encrypt or decrypt buffer using RFC 8439 ChaCha20 with state pre-staged once per message.
effect(mmap) fn t13p_chacha20_xor(a:int, key_off:int, ctr0:int, nonce_off:int, in_off:int, mlen:int) -> int =
  let out_off = buf_u64(a, 4193280) in
  let io = 24576 in
  let st = 70000 in
  let m = 4294967295 in
  let _0 = buf_set_u64(a, io + 0, key_off) & 0 in
  let _1 = buf_set_u64(a, io + 8, ctr0) & 0 in
  let _2 = buf_set_u64(a, io + 16, nonce_off) & 0 in
  let _3 = buf_set_u64(a, io + 24, in_off) & 0 in
  let _4 = buf_set_u64(a, io + 32, mlen) & 0 in
  let _5 = buf_set_u64(a, io + 40, out_off) & 0 in
  let _c01 = buf_set_u64(a, st + 0, 1634760805 | (857760878 << 32)) & 0 in
  let _c23 = buf_set_u64(a, st + 8, 2036477234 | (1797285236 << 32)) & 0 in
  let _k0 = buf_set_u64(a, st + 16, buf_u64(a, key_off + 0)) & 0 in
  let _k1 = buf_set_u64(a, st + 24, buf_u64(a, key_off + 8)) & 0 in
  let _k2 = buf_set_u64(a, st + 32, buf_u64(a, key_off + 16)) & 0 in
  let _k3 = buf_set_u64(a, st + 40, buf_u64(a, key_off + 24)) & 0 in
  let n0 = buf_u64(a, nonce_off + 0) & m in
  let _ct = buf_set_u64(a, st + 48, (ctr0 & m) | (n0 << 32)) & 0 in
  let _n1 = buf_set_u64(a, st + 56, buf_u64(a, nonce_off + 4)) & 0 in
  let nblk = (mlen + 63) / 64 in
  nblk <= 0 ? 0 : iterate(t13p_c2_xor_blk, nblk, 0, a);

// ---- Pure-GS RFC 8439 Poly1305 (5x26-bit limbs, exact i64 math) ----
/// Initialize RFC 8439 Poly1305 clamped key r and accumulator.
effect(mmap) fn t13p_p1305_init(a:int, otk_off:int) -> int =
  let o0 = buf_u64(a, otk_off + 0) in
  let o1 = buf_u64(a, otk_off + 8) in
  let t0 = o0 & 268435455 in
  let t1 = (o0 >> 32) & 268435452 in
  let t2 = o1 & 268435452 in
  let t3 = (o1 >> 32) & 268435452 in
  let r = 70512 in
  let r0v = t0 & 67108863 in
  let r1v = ((t0 >> 26) | (t1 << 6)) & 67108863 in
  let r2v = ((t1 >> 20) | (t2 << 12)) & 67108863 in
  let r3v = ((t2 >> 14) | (t3 << 18)) & 67108863 in
  let r4v = (t3 >> 8) & 67108863 in
  let _r0 = buf_set_u64(a, r + 0, r0v) & 0 in
  let _r1 = buf_set_u64(a, r + 8, r1v) & 0 in
  let _r2 = buf_set_u64(a, r + 16, r2v) & 0 in
  let _r3 = buf_set_u64(a, r + 24, r3v) & 0 in
  let _r4 = buf_set_u64(a, r + 32, r4v) & 0 in
  let _q1 = buf_set_u64(a, r + 40, r1v * 5) & 0 in
  let _q2 = buf_set_u64(a, r + 48, r2v * 5) & 0 in
  let _q3 = buf_set_u64(a, r + 56, r3v * 5) & 0 in
  let _q4 = buf_set_u64(a, r + 64, r4v * 5) & 0 in
  let h = 70640 in
  let _h0 = buf_set_u64(a, h + 0, 0) & 0 in
  let _h1 = buf_set_u64(a, h + 8, 0) & 0 in
  let _h2 = buf_set_u64(a, h + 16, 0) & 0 in
  let _h3 = buf_set_u64(a, h + 24, 0) & 0 in
  let _h4 = buf_set_u64(a, h + 32, 0) & 0 in
  let s = 70768 in
  let o2 = buf_u64(a, otk_off + 16) in
  let o3 = buf_u64(a, otk_off + 24) in
  let _s0 = buf_set_u64(a, s + 0, o2 & 4294967295) & 0 in
  let _s1 = buf_set_u64(a, s + 8, (o2 >> 32) & 4294967295) & 0 in
  let _s2 = buf_set_u64(a, s + 16, o3 & 4294967295) & 0 in
  buf_set_u64(a, s + 24, (o3 >> 32) & 4294967295) & 0;

/// Process one 16-byte block in Poly1305 mod 2^130-5.
effect(mmap) fn t13p_p1305_block(a:int, blk_off:int, hib:int) -> int =
  let ml = buf_u64(a, blk_off + 0) in
  let mh = buf_u64(a, blk_off + 8) in
  let m0 = ml & 4294967295 in
  let m1 = (ml >> 32) & 4294967295 in
  let m2 = mh & 4294967295 in
  let m3 = (mh >> 32) & 4294967295 in
  let h = 70640 in
  let h0 = buf_u64(a, h + 0) + (m0 & 67108863) in
  let h1 = buf_u64(a, h + 8) + (((m0 >> 26) | (m1 << 6)) & 67108863) in
  let h2 = buf_u64(a, h + 16) + (((m1 >> 20) | (m2 << 12)) & 67108863) in
  let h3 = buf_u64(a, h + 24) + (((m2 >> 14) | (m3 << 18)) & 67108863) in
  let h4 = buf_u64(a, h + 32) + ((m3 >> 8) & 67108863) + hib in
  let r = 70512 in
  let r0 = buf_u64(a, r + 0) in
  let r1 = buf_u64(a, r + 8) in
  let r2 = buf_u64(a, r + 16) in
  let r3 = buf_u64(a, r + 24) in
  let r4 = buf_u64(a, r + 32) in
  let s1 = buf_u64(a, r + 40) in
  let s2 = buf_u64(a, r + 48) in
  let s3 = buf_u64(a, r + 56) in
  let s4 = buf_u64(a, r + 64) in
  let d0 = h0 * r0 + h1 * s4 + h2 * s3 + h3 * s2 + h4 * s1 in
  let d1 = h0 * r1 + h1 * r0 + h2 * s4 + h3 * s3 + h4 * s2 in
  let d2 = h0 * r2 + h1 * r1 + h2 * r0 + h3 * s4 + h4 * s3 in
  let d3 = h0 * r3 + h1 * r2 + h2 * r1 + h3 * r0 + h4 * s4 in
  let d4 = h0 * r4 + h1 * r3 + h2 * r2 + h3 * r1 + h4 * r0 in
  let c0 = d0 >> 26 in let e0 = d0 & 67108863 in
  let x1 = d1 + c0 in let c1 = x1 >> 26 in let e1 = x1 & 67108863 in
  let x2 = d2 + c1 in let c2 = x2 >> 26 in let e2 = x2 & 67108863 in
  let x3 = d3 + c2 in let c3 = x3 >> 26 in let e3 = x3 & 67108863 in
  let x4 = d4 + c3 in let c4 = x4 >> 26 in let e4 = x4 & 67108863 in
  let y0 = e0 + c4 * 5 in let c5 = y0 >> 26 in let f0 = y0 & 67108863 in
  let f1 = e1 + c5 in
  let _0 = buf_set_u64(a, h + 0, f0) & 0 in
  let _1 = buf_set_u64(a, h + 8, f1) & 0 in
  let _2 = buf_set_u64(a, h + 16, e2) & 0 in
  let _3 = buf_set_u64(a, h + 24, e3) & 0 in
  buf_set_u64(a, h + 32, e4) & 0;

/// Feed one 16-byte chunk during Poly1305 padded update.
effect(mmap) fn t13p_p1305_step(acc:int, b:int, a:int, off:int) -> int =
  t13p_p1305_block(a, off + b * 16, 16777216) + (acc & 0);

/// Feed four consecutive 16-byte chunks (64 bytes) keeping h0..h4, r0..r4, and s1..s4 in locals.
effect(mmap) fn t13p_p1305_step4(acc:int, b:int, a:int, off:int) -> int =
  let base = off + b * 64 in
  let h = 70640 in
  let r = 70512 in
  let r0 = buf_u64(a, r + 0) in
  let r1 = buf_u64(a, r + 8) in
  let r2 = buf_u64(a, r + 16) in
  let r3 = buf_u64(a, r + 24) in
  let r4 = buf_u64(a, r + 32) in
  let s1 = buf_u64(a, r + 40) in
  let s2 = buf_u64(a, r + 48) in
  let s3 = buf_u64(a, r + 56) in
  let s4 = buf_u64(a, r + 64) in
  let h0 = buf_u64(a, h + 0) in
  let h1 = buf_u64(a, h + 8) in
  let h2 = buf_u64(a, h + 16) in
  let h3 = buf_u64(a, h + 24) in
  let h4 = buf_u64(a, h + 32) in
  let m32 = 4294967295 in
  let m26 = 67108863 in
  // blk 0
  let ml = buf_u64(a, base + 0) in let mh = buf_u64(a, base + 8) in
  let m0 = ml & m32 in let m1 = (ml >> 32) & m32 in let m2 = mh & m32 in let m3 = (mh >> 32) & m32 in
  let h0 = h0 + (m0 & m26) in
  let h1 = h1 + (((m0 >> 26) | (m1 << 6)) & m26) in
  let h2 = h2 + (((m1 >> 20) | (m2 << 12)) & m26) in
  let h3 = h3 + (((m2 >> 14) | (m3 << 18)) & m26) in
  let h4 = h4 + ((m3 >> 8) & m26) + 16777216 in
  let d0 = h0 * r0 + h1 * s4 + h2 * s3 + h3 * s2 + h4 * s1 in
  let d1 = h0 * r1 + h1 * r0 + h2 * s4 + h3 * s3 + h4 * s2 in
  let d2 = h0 * r2 + h1 * r1 + h2 * r0 + h3 * s4 + h4 * s3 in
  let d3 = h0 * r3 + h1 * r2 + h2 * r1 + h3 * r0 + h4 * s4 in
  let d4 = h0 * r4 + h1 * r3 + h2 * r2 + h3 * r1 + h4 * r0 in
  let c = d0 >> 26 in let h0 = d0 & m26 in
  let x = d1 + c in let c = x >> 26 in let h1 = x & m26 in
  let x = d2 + c in let c = x >> 26 in let h2 = x & m26 in
  let x = d3 + c in let c = x >> 26 in let h3 = x & m26 in
  let x = d4 + c in let c = x >> 26 in let h4 = x & m26 in
  let x = h0 + c * 5 in let h0 = x & m26 in let h1 = h1 + (x >> 26) in
  // blk 1
  let ml = buf_u64(a, base + 16) in let mh = buf_u64(a, base + 24) in
  let m0 = ml & m32 in let m1 = (ml >> 32) & m32 in let m2 = mh & m32 in let m3 = (mh >> 32) & m32 in
  let h0 = h0 + (m0 & m26) in
  let h1 = h1 + (((m0 >> 26) | (m1 << 6)) & m26) in
  let h2 = h2 + (((m1 >> 20) | (m2 << 12)) & m26) in
  let h3 = h3 + (((m2 >> 14) | (m3 << 18)) & m26) in
  let h4 = h4 + ((m3 >> 8) & m26) + 16777216 in
  let d0 = h0 * r0 + h1 * s4 + h2 * s3 + h3 * s2 + h4 * s1 in
  let d1 = h0 * r1 + h1 * r0 + h2 * s4 + h3 * s3 + h4 * s2 in
  let d2 = h0 * r2 + h1 * r1 + h2 * r0 + h3 * s4 + h4 * s3 in
  let d3 = h0 * r3 + h1 * r2 + h2 * r1 + h3 * r0 + h4 * s4 in
  let d4 = h0 * r4 + h1 * r3 + h2 * r2 + h3 * r1 + h4 * r0 in
  let c = d0 >> 26 in let h0 = d0 & m26 in
  let x = d1 + c in let c = x >> 26 in let h1 = x & m26 in
  let x = d2 + c in let c = x >> 26 in let h2 = x & m26 in
  let x = d3 + c in let c = x >> 26 in let h3 = x & m26 in
  let x = d4 + c in let c = x >> 26 in let h4 = x & m26 in
  let x = h0 + c * 5 in let h0 = x & m26 in let h1 = h1 + (x >> 26) in
  // blk 2
  let ml = buf_u64(a, base + 32) in let mh = buf_u64(a, base + 40) in
  let m0 = ml & m32 in let m1 = (ml >> 32) & m32 in let m2 = mh & m32 in let m3 = (mh >> 32) & m32 in
  let h0 = h0 + (m0 & m26) in
  let h1 = h1 + (((m0 >> 26) | (m1 << 6)) & m26) in
  let h2 = h2 + (((m1 >> 20) | (m2 << 12)) & m26) in
  let h3 = h3 + (((m2 >> 14) | (m3 << 18)) & m26) in
  let h4 = h4 + ((m3 >> 8) & m26) + 16777216 in
  let d0 = h0 * r0 + h1 * s4 + h2 * s3 + h3 * s2 + h4 * s1 in
  let d1 = h0 * r1 + h1 * r0 + h2 * s4 + h3 * s3 + h4 * s2 in
  let d2 = h0 * r2 + h1 * r1 + h2 * r0 + h3 * s4 + h4 * s3 in
  let d3 = h0 * r3 + h1 * r2 + h2 * r1 + h3 * r0 + h4 * s4 in
  let d4 = h0 * r4 + h1 * r3 + h2 * r2 + h3 * r1 + h4 * r0 in
  let c = d0 >> 26 in let h0 = d0 & m26 in
  let x = d1 + c in let c = x >> 26 in let h1 = x & m26 in
  let x = d2 + c in let c = x >> 26 in let h2 = x & m26 in
  let x = d3 + c in let c = x >> 26 in let h3 = x & m26 in
  let x = d4 + c in let c = x >> 26 in let h4 = x & m26 in
  let x = h0 + c * 5 in let h0 = x & m26 in let h1 = h1 + (x >> 26) in
  // blk 3
  let ml = buf_u64(a, base + 48) in let mh = buf_u64(a, base + 56) in
  let m0 = ml & m32 in let m1 = (ml >> 32) & m32 in let m2 = mh & m32 in let m3 = (mh >> 32) & m32 in
  let h0 = h0 + (m0 & m26) in
  let h1 = h1 + (((m0 >> 26) | (m1 << 6)) & m26) in
  let h2 = h2 + (((m1 >> 20) | (m2 << 12)) & m26) in
  let h3 = h3 + (((m2 >> 14) | (m3 << 18)) & m26) in
  let h4 = h4 + ((m3 >> 8) & m26) + 16777216 in
  let d0 = h0 * r0 + h1 * s4 + h2 * s3 + h3 * s2 + h4 * s1 in
  let d1 = h0 * r1 + h1 * r0 + h2 * s4 + h3 * s3 + h4 * s2 in
  let d2 = h0 * r2 + h1 * r1 + h2 * r0 + h3 * s4 + h4 * s3 in
  let d3 = h0 * r3 + h1 * r2 + h2 * r1 + h3 * r0 + h4 * s4 in
  let d4 = h0 * r4 + h1 * r3 + h2 * r2 + h3 * r1 + h4 * r0 in
  let c = d0 >> 26 in let h0 = d0 & m26 in
  let x = d1 + c in let c = x >> 26 in let h1 = x & m26 in
  let x = d2 + c in let c = x >> 26 in let h2 = x & m26 in
  let x = d3 + c in let c = x >> 26 in let h3 = x & m26 in
  let x = d4 + c in let c = x >> 26 in let h4 = x & m26 in
  let x = h0 + c * 5 in let h0 = x & m26 in let h1 = h1 + (x >> 26) in
  let _0 = buf_set_u64(a, h + 0, h0) & 0 in
  let _1 = buf_set_u64(a, h + 8, h1) & 0 in
  let _2 = buf_set_u64(a, h + 16, h2) & 0 in
  let _3 = buf_set_u64(a, h + 24, h3) & 0 in
  buf_set_u64(a, h + 32, h4) & 0 + (acc & 0);

/// Feed buffer padded with zeros to 16-byte boundary into Poly1305 using 64-byte unrolled loop.
effect(mmap) fn t13p_p1305_feed_padded16(a:int, off:int, mlen:int) -> int =
  let full4 = mlen / 64 in
  let _f4 = full4 > 0 ? iterate(t13p_p1305_step4, full4, 0, a, off) : 0 in
  let off1 = off + full4 * 64 in
  let rem1 = mlen - full4 * 64 in
  let full = rem1 / 16 in
  let rem = rem1 - full * 16 in
  let _f = full > 0 ? iterate(t13p_p1305_step, full, 0, a, off1) : 0 in
  rem == 0 ? 0 : (
    let src = off1 + full * 16 in
    let _z0 = buf_set_u64(a, 70896, 0) & 0 in
    let _z1 = buf_set_u64(a, 70904, 0) & 0 in
    let _c =
      rem == 5 ? buf_set_u64(a, 70896, buf_u64(a, src) & 1099511627775) & 0 :
      rem == 1 ? t13p_sb(a, 70896, t13p_gb(a, src)) :
      t13p_copy(a, 70896, src, rem) in
    t13p_p1305_block(a, 70896, 16777216)
  );

/// Finalize Poly1305 accumulator and emit 16-byte MAC tag.
effect(mmap) fn t13p_p1305_finish(a:int, tag_off:int) -> int =
  let h = 70640 in
  let h0 = buf_u64(a, h + 0) in
  let h1 = buf_u64(a, h + 8) in
  let h2 = buf_u64(a, h + 16) in
  let h3 = buf_u64(a, h + 24) in
  let h4 = buf_u64(a, h + 32) in
  let c1 = h1 >> 26 in let hh1 = h1 & 67108863 in
  let hh2 = h2 + c1 in let c2 = hh2 >> 26 in let hh2m = hh2 & 67108863 in
  let hh3 = h3 + c2 in let c3 = hh3 >> 26 in let hh3m = hh3 & 67108863 in
  let hh4 = h4 + c3 in let c4 = hh4 >> 26 in let hh4m = hh4 & 67108863 in
  let hh0 = h0 + c4 * 5 in let c0 = hh0 >> 26 in let hh0m = hh0 & 67108863 in
  let f1 = hh1 + c0 in
  let g0 = hh0m + 5 in let gc0 = g0 >> 26 in let gg0 = g0 & 67108863 in
  let g1 = f1 + gc0 in let gc1 = g1 >> 26 in let gg1 = g1 & 67108863 in
  let g2 = hh2m + gc1 in let gc2 = g2 >> 26 in let gg2 = g2 & 67108863 in
  let g3 = hh3m + gc2 in let gc3 = g3 >> 26 in let gg3 = g3 & 67108863 in
  let g4 = hh4m + gc3 - 67108864 in
  let use_g = g4 >= 0 ? 1 : 0 in
  let u0 = use_g == 1 ? gg0 : hh0m in
  let u1 = use_g == 1 ? gg1 : f1 in
  let u2 = use_g == 1 ? gg2 : hh2m in
  let u3 = use_g == 1 ? gg3 : hh3m in
  let u4 = use_g == 1 ? (g4 & 67108863) : hh4m in
  let w0 = u32(u0 | (u1 << 26)) in
  let w1 = u32((u1 >> 6) | (u2 << 20)) in
  let w2 = u32((u2 >> 12) | (u3 << 14)) in
  let w3 = u32((u3 >> 18) | (u4 << 8)) in
  let s = 70768 in
  let f0 = w0 + buf_u64(a, s + 0) in
  let k0 = f0 >> 32 in
  let f1s = w1 + buf_u64(a, s + 8) + k0 in
  let k1 = f1s >> 32 in
  let f2s = w2 + buf_u64(a, s + 16) + k1 in
  let k2 = f2s >> 32 in
  let f3s = w3 + buf_u64(a, s + 24) + k2 in
  let _t01 = buf_set_u64(a, tag_off + 0, (f0 & 4294967295) | ((f1s & 4294967295) << 32)) & 0 in
  buf_set_u64(a, tag_off + 8, (f2s & 4294967295) | ((f3s & 4294967295) << 32)) & 0;

/// Compute Poly1305 AEAD tag over AAD, ciphertext, and lengths.
effect(mmap) fn t13p_aead_mac(a:int, key_off:int, nonce_off:int, aad_off:int, aad_len:int, ct_off:int) -> int =
  let ct_len = buf_u64(a, 4193288) in
  let tag_off = buf_u64(a, 4193296) in
  let _otk_blk = t13p_chacha20_block(a, key_off, 0, nonce_off) in
  let _init = t13p_p1305_init(a, 70256) in
  let _fa = t13p_p1305_feed_padded16(a, aad_off, aad_len) in
  let _fc = t13p_p1305_feed_padded16(a, ct_off, ct_len) in
  let _l0 = buf_set_u64(a, 71152, aad_len) & 0 in
  let _l1 = buf_set_u64(a, 71160, ct_len) & 0 in
  let _fl = t13p_p1305_block(a, 71152, 16777216) in
  t13p_p1305_finish(a, tag_off);

/// Seal plaintext with RFC 8439 ChaCha20-Poly1305 AEAD.
effect(mmap) fn t13p_aead_seal(a:int, key_off:int, nonce_off:int, aad_off:int, aad_len:int, pt_off:int) -> int =
  let pt_len = buf_u64(a, 4193304) in
  let out_off = buf_u64(a, 4193312) in
  let _enc = (let _sp_4193280 = buf_set_u64(a, 4193280, out_off) & 0 in t13p_chacha20_xor(a, key_off, 1, nonce_off, pt_off, pt_len)) in
  (let _sp_4193288 = buf_set_u64(a, 4193288, pt_len) & 0 in let _sp_4193296 = buf_set_u64(a, 4193296, out_off + pt_len) & 0 in t13p_aead_mac(a, key_off, nonce_off, aad_off, aad_len, out_off));

/// Authenticate and open ciphertext with ChaCha20-Poly1305 AEAD.
effect(mmap) fn t13p_aead_open(a:int, key_off:int, nonce_off:int, aad_off:int, aad_len:int, ct_tag_off:int) -> int =
  let ct_tag_len = buf_u64(a, 4193320) in
  let out_off = buf_u64(a, 4193328) in
  ct_tag_len < 16 ? (0 - 1) : (
    let ct_len = ct_tag_len - 16 in
    let _mac = (let _sp_4193288 = buf_set_u64(a, 4193288, ct_len) & 0 in let _sp_4193296 = buf_set_u64(a, 4193296, 71024) & 0 in t13p_aead_mac(a, key_off, nonce_off, aad_off, aad_len, ct_tag_off)) in
    let t_off = ct_tag_off + ct_len in
    let diff = (buf_u64(a, 71024) ^ buf_u64(a, t_off)) | (buf_u64(a, 71032) ^ buf_u64(a, t_off + 8)) in
    diff != 0 ? (
      let _z = t13p_zero(a, out_off, ct_len) in
      (0 - 1)
    ) : (
      let _dec = (let _sp_4193280 = buf_set_u64(a, 4193280, out_off) & 0 in t13p_chacha20_xor(a, key_off, 1, nonce_off, ct_tag_off, ct_len)) in
      0
    )
  );


/// Populate IPv4 sockaddr_in for 127.0.0.1 and given port.
effect(mmap) fn t13p_set_sockaddr_loopback(a:int, port:int) -> int =
  let sa = t13p_off_sa() in
  let _z = t13p_zero(a, sa, 16) in
  let _0 = t13p_sb(a, sa + 0, 2) in
  let _1 = t13p_sb(a, sa + 1, 0) in
  let _2 = t13p_sb(a, sa + 2, (port >> 8) & 255) in
  let _3 = t13p_sb(a, sa + 3, port & 255) in
  let _4 = t13p_sb(a, sa + 4, 127) in
  let _5 = t13p_sb(a, sa + 5, 0) in
  let _6 = t13p_sb(a, sa + 6, 0) in
  t13p_sb(a, sa + 7, 1);

/// Poll a file descriptor for readiness events with timeout.
effect(mmap) fn t13p_poll_fd(a:int, fd:int, events:int, timeout_ms:int) -> int =
  let p = t13p_off_pfd() in
  let _0 = t13p_le32_set(a, p + 0, fd) in
  let _1 = t13p_sb(a, p + 4, events & 255) in
  let _2 = t13p_sb(a, p + 5, (events >> 8) & 255) in
  let _3 = t13p_sb(a, p + 6, 0) in
  let _4 = t13p_sb(a, p + 7, 0) in
  sys_poll(a + p, 1, timeout_ms);

/// Open non-blocking TCP socket and connect to 127.0.0.1:port.
effect(mmap, net) fn t13p_nb_connect_loopback(a:int, port:int) -> int =
  let fd = sys_socket(2, 526337, 0) in
  fd < 0 ? fd : (
    let _sa = t13p_set_sockaddr_loopback(a, port) in
    let rc = sys_connect(fd, a + t13p_off_sa(), 16) in
    rc == 0 ? fd : (
      rc != (0 - 115) ? (
        let _cl = sys_close(fd) in
        (0 - 1)
      ) : (
        let pr = t13p_poll_fd(a, fd, 4, 5000) in
        pr <= 0 ? (
          let _cl = sys_close(fd) in
          (0 - 2)
        ) : (
          let rc2 = sys_connect(fd, a + t13p_off_sa(), 16) in
          (rc2 == 0 || rc2 == (0 - 106)) ? fd : (
            let _cl = sys_close(fd) in
            (0 - 3)
          )
        )
      )
    )
  );

// Params passed via t13p_off_io()+64: [64]=fd, [72]=off, [80]=total
/// Attempt one non-blocking write chunk with poll wait.
effect(mmap) fn t13p_nb_write_step(sent:int, i:int, a:int) -> int =
  let io = t13p_off_io() in
  let fd = buf_u64(a, io + 64) in
  let off = buf_u64(a, io + 72) in
  let total = buf_u64(a, io + 80) in
  sent < 0 || sent >= total ? sent : (
    let n = sys_write(fd, a + off + sent, total - sent) in
    n > 0 ? sent + n : (
      (n == (0 - 11) || n == (0 - 4)) ? (
        let pr = t13p_poll_fd(a, fd, 4, 5000) in
        pr <= 0 ? (0 - 10) : sent
      ) : (0 - 11)
    )
  );

/// Write exact byte count to non-blocking socket with polling.
effect(mmap) fn t13p_nb_write_all(a:int, fd:int, off:int, total:int) -> int =
  let io = t13p_off_io() in
  let _0 = buf_set_u64(a, io + 64, fd) & 0 in
  let _1 = buf_set_u64(a, io + 72, off) & 0 in
  let _2 = buf_set_u64(a, io + 80, total) & 0 in
  let r = iterate(t13p_nb_write_step, 128, 0, a) in
  r == total ? 0 : (0 - 1);

/// Attempt one non-blocking read chunk with poll wait (direct buf_u64, zero redundant EAGAIN retry).
effect(mmap, read) fn t13p_nb_read_step(got:int, i:int, a:int) -> int =
  let io = t13p_off_io() in
  let fd = buf_u64(a, io + 64) in
  let off = buf_u64(a, io + 72) in
  let total = buf_u64(a, io + 80) in
  got < 0 || got >= total ? got : (
    let n = sys_read(fd, a + off + got, total - got) in
    n > 0 ? got + n : (
      n == 0 ? (0 - 20) : (
        (n == (0 - 11) || n == (0 - 4)) ? (
          let pr = t13p_poll_fd(a, fd, 1, 5000) in
          pr <= 0 ? (0 - 21) : got
        ) : (0 - 22)
      )
    )
  );

/// Read exact byte count from non-blocking socket with polling.
effect(mmap) fn t13p_nb_read_exact(a:int, fd:int, off:int, total:int) -> int =
  let io = t13p_off_io() in
  let _0 = buf_set_u64(a, io + 64, fd) & 0 in
  let _1 = buf_set_u64(a, io + 72, off) & 0 in
  let _2 = buf_set_u64(a, io + 80, total) & 0 in
  let r = iterate(t13p_nb_read_step, 256, 0, a) in
  r == total ? 0 : (0 - 1);



// ---- Content-Addressed AEAD Bundle Transport (fdt_*) ----
/// Return arena offset for sender bundle buffer (64 KiB max).
fn fdt_off_tx_bundle() -> int = 393216;
/// Return arena offset for receiver bundle buffer (64 KiB max).
fn fdt_off_rx_bundle() -> int = 458752;
/// Return arena offset for sender ephemeral pairing token (32 B).
fn fdt_off_tx_tok() -> int = 524288;
/// Return arena offset for receiver ephemeral pairing token (32 B).
fn fdt_off_rx_tok() -> int = 524352;
/// Return arena offset for sender session AEAD key (32 B).
fn fdt_off_tx_key() -> int = 524416;
/// Return arena offset for receiver session AEAD key (32 B).
fn fdt_off_rx_key() -> int = 524480;
/// Return arena offset for sender bundle SHA-256 digest (32 B).
fn fdt_off_tx_dig() -> int = 528384;
/// Return arena offset for receiver bundle SHA-256 digest (32 B).
fn fdt_off_rx_dig() -> int = 528448;
/// Return arena offset for per-chunk SHA-256 expected digest (32 B).
fn fdt_off_chk_exp() -> int = 528512;
/// Return arena offset for per-chunk SHA-256 computed digest (32 B).
fn fdt_off_chk_got() -> int = 528576;
/// Return arena offset for frame nonce (12 B).
fn fdt_off_nonce() -> int = 528640;
/// Return arena offset for KDF input buffer (38 B).
fn fdt_off_kdf() -> int = 528704;
/// Return arena offset for plaintext frame buffer (8 KiB).
fn fdt_off_pt() -> int = 532480;
/// Return arena offset for ciphertext/wire frame buffer (128 KiB).
fn fdt_off_ct() -> int = 1179648;
/// Return arena offset for stdout formatting buffer (4 KiB).
fn fdt_off_out() -> int = 548864;
/// Return arena offset for getsockname scratch sockaddr_in (16 B) and socklen (4 B).
fn fdt_off_lsa() -> int = 552960;

/// Write one byte to stdout buffer and return updated cursor.
effect(mmap) fn fdt_ob_b(a:int, p:int, c:int) -> int =
  let _w = t13p_sb(a, fdt_off_out() + p, c) in p + 1;

/// Write newline byte to stdout buffer and flush to fd 1.
effect(mmap) fn fdt_ob_flush(a:int, p:int) -> int =
  let _w = sys_write(1, a + fdt_off_out(), p) in 0;

/// Write ASCII literal "FDT_SELFTEST_OK\n" to stdout.
effect(mmap) fn fdt_print_ok(a:int) -> int =
  let p = fdt_ob_b(a, 0, 70) in
  let p = fdt_ob_b(a, p, 68) in
  let p = fdt_ob_b(a, p, 84) in
  let p = fdt_ob_b(a, p, 95) in
  let p = fdt_ob_b(a, p, 83) in
  let p = fdt_ob_b(a, p, 69) in
  let p = fdt_ob_b(a, p, 76) in
  let p = fdt_ob_b(a, p, 70) in
  let p = fdt_ob_b(a, p, 84) in
  let p = fdt_ob_b(a, p, 69) in
  let p = fdt_ob_b(a, p, 83) in
  let p = fdt_ob_b(a, p, 84) in
  let p = fdt_ob_b(a, p, 95) in
  let p = fdt_ob_b(a, p, 79) in
  let p = fdt_ob_b(a, p, 75) in
  let p = fdt_ob_b(a, p, 32) in
  let p = fdt_ob_b(a, p, 102) in
  let p = fdt_ob_b(a, p, 117) in
  let p = fdt_ob_b(a, p, 108) in
  let p = fdt_ob_b(a, p, 108) in
  let p = fdt_ob_b(a, p, 61) in
  let p = fdt_ob_b(a, p, 80) in
  let p = fdt_ob_b(a, p, 65) in
  let p = fdt_ob_b(a, p, 83) in
  let p = fdt_ob_b(a, p, 83) in
  let p = fdt_ob_b(a, p, 32) in
  let p = fdt_ob_b(a, p, 114) in
  let p = fdt_ob_b(a, p, 101) in
  let p = fdt_ob_b(a, p, 115) in
  let p = fdt_ob_b(a, p, 117) in
  let p = fdt_ob_b(a, p, 109) in
  let p = fdt_ob_b(a, p, 101) in
  let p = fdt_ob_b(a, p, 61) in
  let p = fdt_ob_b(a, p, 80) in
  let p = fdt_ob_b(a, p, 65) in
  let p = fdt_ob_b(a, p, 83) in
  let p = fdt_ob_b(a, p, 83) in
  let p = fdt_ob_b(a, p, 32) in
  let p = fdt_ob_b(a, p, 98) in
  let p = fdt_ob_b(a, p, 97) in
  let p = fdt_ob_b(a, p, 100) in
  let p = fdt_ob_b(a, p, 95) in
  let p = fdt_ob_b(a, p, 116) in
  let p = fdt_ob_b(a, p, 111) in
  let p = fdt_ob_b(a, p, 107) in
  let p = fdt_ob_b(a, p, 95) in
  let p = fdt_ob_b(a, p, 114) in
  let p = fdt_ob_b(a, p, 99) in
  let p = fdt_ob_b(a, p, 61) in
  let p = fdt_ob_b(a, p, 49) in
  let p = fdt_ob_b(a, p, 32) in
  let p = fdt_ob_b(a, p, 116) in
  let p = fdt_ob_b(a, p, 97) in
  let p = fdt_ob_b(a, p, 109) in
  let p = fdt_ob_b(a, p, 112) in
  let p = fdt_ob_b(a, p, 101) in
  let p = fdt_ob_b(a, p, 114) in
  let p = fdt_ob_b(a, p, 95) in
  let p = fdt_ob_b(a, p, 114) in
  let p = fdt_ob_b(a, p, 99) in
  let p = fdt_ob_b(a, p, 61) in
  let p = fdt_ob_b(a, p, 49) in
  let p = fdt_ob_b(a, p, 10) in
  fdt_ob_flush(a, p);

/// Write ASCII literal "FDT_SELFTEST_FAIL\n" to stdout.
effect(mmap) fn fdt_print_fail(a:int, code:int) -> int =
  let p = fdt_ob_b(a, 0, 70) in
  let p = fdt_ob_b(a, p, 68) in
  let p = fdt_ob_b(a, p, 84) in
  let p = fdt_ob_b(a, p, 95) in
  let p = fdt_ob_b(a, p, 70) in
  let p = fdt_ob_b(a, p, 65) in
  let p = fdt_ob_b(a, p, 73) in
  let p = fdt_ob_b(a, p, 76) in
  let p = fdt_ob_b(a, p, 61) in
  let p = fdt_ob_b(a, p, 48 + (code % 10)) in
  let p = fdt_ob_b(a, p, 10) in
  fdt_ob_flush(a, p);

/// Derive 32-byte session AEAD key from ephemeral pairing token via SHA-256("GSFDT1" || tok).
effect(mmap) fn fdt_derive_key(a:int, tok_off:int, key_off:int) -> int =
  let k = fdt_off_kdf() in
  let _0 = t13p_sb(a, k + 0, 71) in
  let _1 = t13p_sb(a, k + 1, 83) in
  let _2 = t13p_sb(a, k + 2, 70) in
  let _3 = t13p_sb(a, k + 3, 68) in
  let _4 = t13p_sb(a, k + 4, 84) in
  let _5 = t13p_sb(a, k + 5, 49) in
  let _c = t13p_copy(a, k + 6, tok_off, 32) in
  t13p_sha256(a, k, 38, key_off);

/// Construct 12-byte RFC 8439 nonce from direction byte and frame sequence number.
effect(mmap) fn fdt_make_nonce(a:int, dir:int, seq:int, out_off:int) -> int =
  let _z = t13p_zero(a, out_off, 12) in
  let _d = t13p_sb(a, out_off + 0, dir) in
  let _s = t13p_be32_set(a, out_off + 8, seq) in
  0;

/// Write explicit FDT_ERR=FRAME_LEN diagnostic to stderr.
effect(mmap) fn fdt_err_frame_len() -> int =
  let _w = sys_write(2, "ERR_FDT=FRAME_LEN\n", 18) in 0;

/// Return maximum AEAD frame plaintext length (uint16 wire max 65535 B).
fn fdt_max_pt() -> int = 65535;

/// Encrypt and send one framed AEAD message (5-byte clear AAD header + ciphertext + 16-byte tag).
effect(mmap) fn fdt_send_frame(a:int, fd:int, key_off:int, dir:int, seq:int, ftype:int) -> int =
  let pt_off = buf_u64(a, 4193336) in
  let pt_len = buf_u64(a, 4193344) in
  let tamper_byte = buf_u64(a, 4193352) in
  (pt_len < 0 || pt_len > fdt_max_pt()) ? (let _e = fdt_err_frame_len() in (0 - 5)) : (
    let ct = fdt_off_ct() in
    let _h0 = t13p_sb(a, ct + 0, 1) in
    let _h1 = t13p_sb(a, ct + 1, ftype) in
    let _h2 = t13p_be16_set(a, ct + 2, pt_len) in
    let _h4 = t13p_sb(a, ct + 4, seq & 255) in
    let _nn = fdt_make_nonce(a, dir, seq, fdt_off_nonce()) in
    let _sl = (let _sp_4193304 = buf_set_u64(a, 4193304, pt_len) & 0 in let _sp_4193312 = buf_set_u64(a, 4193312, ct + 5) & 0 in t13p_aead_seal(a, key_off, fdt_off_nonce(), ct, 5, pt_off)) in
    let _tp = tamper_byte != 0 ? t13p_sb(a, ct + 5, t13p_gb(a, ct + 5) ^ 1) : 0 in
    t13p_nb_write_all(a, fd, ct, 5 + pt_len + 16)
  );

/// Receive, authenticate, and decrypt one framed AEAD message; returns plaintext length or negative error.
effect(mmap) fn fdt_recv_frame(a:int, fd:int, key_off:int, dir:int, seq:int, expect_ftype:int) -> int =
  let pt_off = buf_u64(a, 4193360) in
  let ct = fdt_off_ct() in
  let r0 = t13p_nb_read_exact(a, fd, ct, 5) in
  r0 != 0 ? (0 - 1) : (
    let ver = t13p_gb(a, ct + 0) in
    let ftype = t13p_gb(a, ct + 1) in
    let pt_len = t13p_be16_get(a, ct + 2) in
    let seq_lo = t13p_gb(a, ct + 4) in
    (pt_len < 0 || pt_len > fdt_max_pt()) ? (let _e = fdt_err_frame_len() in (0 - 2)) : (
      (ver != 1 || ftype != expect_ftype || seq_lo != (seq & 255)) ? (0 - 2) : (
        let r1 = t13p_nb_read_exact(a, fd, ct + 5, pt_len + 16) in
        r1 != 0 ? (0 - 3) : (
          let _nn = fdt_make_nonce(a, dir, seq, fdt_off_nonce()) in
          let orc = (let _sp_4193320 = buf_set_u64(a, 4193320, pt_len + 16) & 0 in let _sp_4193328 = buf_set_u64(a, 4193328, pt_off) & 0 in t13p_aead_open(a, key_off, fdt_off_nonce(), ct, 5, ct + 5)) in
          orc != 0 ? (0 - 4) : pt_len
        )
      )
    )
  );

/// Fill one byte of deterministic pseudo-random test payload or pairing token.
effect(mmap) fn fdt_fill_step(acc:int, i:int, a:int, off:int, seed:int) -> int =
  let v = ((i * 131 + seed * 37) ^ ((i >> 3) * 17)) & 255 in
  t13p_sb(a, off + i, v) + (acc & 0);

/// Fill n bytes starting at arena offset with deterministic test pattern.
effect(mmap) fn fdt_fill_pattern(a:int, off:int, n:int, seed:int) -> int =
  n <= 0 ? 0 : iterate(fdt_fill_step, n, 0, a, off, seed);

/// Create non-blocking loopback TCP listening socket bound to ephemeral port 0; returns fd.
effect(mmap, net) fn fdt_listen_ephemeral(a:int) -> int =
  let lfd = sys_socket(2, 2049, 0) in
  lfd < 0 ? (0 - 1) : (
    let _sa = t13p_set_sockaddr_loopback(a, 0) in
    let brc = sys_bind(lfd, a + t13p_off_sa(), 16) in
    brc != 0 ? (let _cl = sys_close(lfd) in (0 - 2)) : (
      let lrc = sys_listen(lfd, 8) in
      lrc != 0 ? (let _cl = sys_close(lfd) in (0 - 3)) : lfd
    )
  );

/// Read assigned ephemeral TCP port from bound listening socket fd.
effect(mmap, net) fn fdt_get_bound_port(a:int, lfd:int) -> int =
  let lsa = fdt_off_lsa() in
  let _l0 = buf_set_u64(a, lsa + 16, 16) & 0 in
  let rc = sys_getsockname(lfd, a + lsa, a + lsa + 16) in
  rc != 0 ? (0 - 1) : t13p_be16_get(a, lsa + 2);

/// Accept one client connection on non-blocking listening socket fd with polling.
effect(mmap, net) fn fdt_accept_one(a:int, lfd:int) -> int =
  let pr = t13p_poll_fd(a, lfd, 1, 5000) in
  pr <= 0 ? (0 - 1) : sys_accept4(lfd, 0, 0, 2048);

/// Server-side receive of one chunk stream starting at start_idx, verifying per-chunk SHA-256 and whole-bundle digest.
effect(mmap) fn fdt_srv_recv_chunk_step(acc:int, i:int, a:int) -> int =
  let cfd = buf_u64(a, 4190208) in
  let start_idx = buf_u64(a, 4190216) in
  let total_len = buf_u64(a, 4190224) in
  let chunk_sz = buf_u64(a, 4190232) in
  acc < 0 ? acc : (
    let idx = start_idx + i in
    let seq = 2 + i in
    let pt = fdt_off_pt() in
    let rlen = (let _sp_4193360 = buf_set_u64(a, 4193360, pt) & 0 in fdt_recv_frame(a, cfd, fdt_off_rx_key(), 1, seq, 3)) in
    rlen < 40 ? (0 - 1) : (
      let got_idx = t13p_be32_get(a, pt + 0) in
      let clen = t13p_be32_get(a, pt + 4) in
      let rem = total_len - idx * chunk_sz in
      let exp_clen = rem < chunk_sz ? rem : chunk_sz in
      (got_idx != idx || clen != exp_clen || rlen != (40 + clen)) ? (0 - 2) : (
        let _sd = t13p_sha256(a, pt + 40, clen, fdt_off_chk_got()) in
        let ok = t13p_ct_eq(a, pt + 8, fdt_off_chk_got(), 32) in
        ok != 1 ? (0 - 3) : (
          let _cp = t13p_copy(a, fdt_off_rx_bundle() + idx * chunk_sz, pt + 40, clen) in
          0
        )
      )
    )
  );

/// Run server side of one content-addressed AEAD bundle transfer; returns 0 on verified match, 1 on fail-closed reject.
effect(mmap, net) fn fdt_srv_handle(a:int, lfd:int, total_len:int, chunk_sz:int) -> int =
  let cfd = fdt_accept_one(a, lfd) in
  cfd < 0 ? 1 : (
    let pt = fdt_off_pt() in
    let hlen = (let _sp_4193360 = buf_set_u64(a, 4193360, pt) & 0 in fdt_recv_frame(a, cfd, fdt_off_rx_key(), 1, 0, 1)) in
    hlen != 52 ? (let _cl = sys_close(cfd) in 1) : (
      let mg = t13p_be32_get(a, pt + 0) in
      let tlen = t13p_be32_get(a, pt + 4) in
      let csz = t13p_be32_get(a, pt + 8) in
      let nchk = t13p_be32_get(a, pt + 12) in
      let rfrom = t13p_be32_get(a, pt + 48) in
      (mg != 1178883121 || tlen != total_len || csz != chunk_sz || rfrom < 0 || rfrom > nchk) ? (let _cl = sys_close(cfd) in 1) : (
        let _cp = t13p_copy(a, fdt_off_rx_dig(), pt + 16, 32) in
        let _ar = t13p_be32_set(a, pt + 0, rfrom) in
        let src = (let _sp_4193336 = buf_set_u64(a, 4193336, pt) & 0 in let _sp_4193344 = buf_set_u64(a, 4193344, 4) & 0 in let _sp_4193352 = buf_set_u64(a, 4193352, 0) & 0 in fdt_send_frame(a, cfd, fdt_off_rx_key(), 2, 0, 2)) in
        src != 0 ? (let _cl = sys_close(cfd) in 1) : (
          let left = nchk - rfrom in
          let _x0 = buf_set_u64(a, 4190208, cfd) in
          let _x1 = buf_set_u64(a, 4190216, rfrom) in
          let _x2 = buf_set_u64(a, 4190224, total_len) in
          let _x3 = buf_set_u64(a, 4190232, chunk_sz) in
          let crc = left <= 0 ? 0 : iterate(fdt_srv_recv_chunk_step, left, 0, a) in
          crc != 0 ? (let _cl = sys_close(cfd) in 1) : (
            let flen = (let _sp_4193360 = buf_set_u64(a, 4193360, pt) & 0 in fdt_recv_frame(a, cfd, fdt_off_rx_key(), 1, 2 + left, 4)) in
            flen != 32 ? (let _cl = sys_close(cfd) in 1) : (
              let fin_ok = t13p_ct_eq(a, pt, fdt_off_rx_dig(), 32) in
              let _bd = t13p_sha256(a, fdt_off_rx_bundle(), total_len, fdt_off_chk_got()) in
              let b_ok = t13p_ct_eq(a, fdt_off_rx_dig(), fdt_off_chk_got(), 32) in
              (fin_ok != 1 || b_ok != 1) ? (let _cl = sys_close(cfd) in 1) : (
                let _o0 = t13p_be32_set(a, pt + 0, 0) in
                let _o1 = t13p_be32_set(a, pt + 4, total_len) in
                let _sc = (let _sp_4193336 = buf_set_u64(a, 4193336, pt) & 0 in let _sp_4193344 = buf_set_u64(a, 4193344, 8) & 0 in let _sp_4193352 = buf_set_u64(a, 4193352, 0) & 0 in fdt_send_frame(a, cfd, fdt_off_rx_key(), 2, 1, 5)) in
                let _cl = sys_close(cfd) in
                0
              )
            )
          )
        )
      )
    )
  );

/// Client-side send of one chunk with SHA-256 digest and optional 1-byte tamper injection.
effect(mmap) fn fdt_cli_send_chunk_step(acc:int, i:int, a:int) -> int =
  let cfd = buf_u64(a, 4190208) in
  let start_idx = buf_u64(a, 4190216) in
  let total_len = buf_u64(a, 4190224) in
  let chunk_sz = buf_u64(a, 4190232) in
  let tamper_idx = buf_u64(a, 4190240) in
  acc != 0 ? acc : (
    let idx = start_idx + i in
    let off = idx * chunk_sz in
    let rem = total_len - off in
    let clen = rem < chunk_sz ? rem : chunk_sz in
    let pt = fdt_off_pt() in
    let _0 = t13p_be32_set(a, pt + 0, idx) in
    let _1 = t13p_be32_set(a, pt + 4, clen) in
    let _2 = t13p_sha256(a, fdt_off_tx_bundle() + off, clen, pt + 8) in
    let _3 = t13p_copy(a, pt + 40, fdt_off_tx_bundle() + off, clen) in
    let tp = idx == tamper_idx ? 1 : 0 in
    (let _sp_4193336 = buf_set_u64(a, 4193336, pt) & 0 in let _sp_4193344 = buf_set_u64(a, 4193344, 40 + clen) & 0 in let _sp_4193352 = buf_set_u64(a, 4193352, tp) & 0 in fdt_send_frame(a, cfd, fdt_off_tx_key(), 1, 2 + i, 3))
  );

/// Run client side of one content-addressed AEAD bundle transfer; returns 0 on verified server ACK, 1 on failure.
effect(mmap, net) fn fdt_cli_send(a:int, port:int, total_len:int, chunk_sz:int, nchk:int, resume_from:int) -> int =
  let tamper_idx = buf_u64(a, 4193368) in
  let cfd = t13p_nb_connect_loopback(a, port) in
  cfd < 0 ? 1 : (
    let pt = fdt_off_pt() in
    let _m = t13p_be32_set(a, pt + 0, 1178883121) in
    let _t = t13p_be32_set(a, pt + 4, total_len) in
    let _c = t13p_be32_set(a, pt + 8, chunk_sz) in
    let _n = t13p_be32_set(a, pt + 12, nchk) in
    let _d = t13p_copy(a, pt + 16, fdt_off_tx_dig(), 32) in
    let _r = t13p_be32_set(a, pt + 48, resume_from) in
    let hs = (let _sp_4193336 = buf_set_u64(a, 4193336, pt) & 0 in let _sp_4193344 = buf_set_u64(a, 4193344, 52) & 0 in let _sp_4193352 = buf_set_u64(a, 4193352, 0) & 0 in fdt_send_frame(a, cfd, fdt_off_tx_key(), 1, 0, 1)) in
    hs != 0 ? (let _cl = sys_close(cfd) in 1) : (
      let alen = (let _sp_4193360 = buf_set_u64(a, 4193360, pt) & 0 in fdt_recv_frame(a, cfd, fdt_off_tx_key(), 2, 0, 2)) in
      alen != 4 ? (let _cl = sys_close(cfd) in 1) : (
        let acc_from = t13p_be32_get(a, pt + 0) in
        let left = nchk - acc_from in
        let _x0 = buf_set_u64(a, 4190208, cfd) in
        let _x1 = buf_set_u64(a, 4190216, acc_from) in
        let _x2 = buf_set_u64(a, 4190224, total_len) in
        let _x3 = buf_set_u64(a, 4190232, chunk_sz) in
        let _x4 = buf_set_u64(a, 4190240, tamper_idx) in
        let src = left <= 0 ? 0 : iterate(fdt_cli_send_chunk_step, left, 0, a) in
        src != 0 ? (let _cl = sys_close(cfd) in 1) : (
          let _fc = t13p_copy(a, pt, fdt_off_tx_dig(), 32) in
          let fsc = (let _sp_4193336 = buf_set_u64(a, 4193336, pt) & 0 in let _sp_4193344 = buf_set_u64(a, 4193344, 32) & 0 in let _sp_4193352 = buf_set_u64(a, 4193352, 0) & 0 in fdt_send_frame(a, cfd, fdt_off_tx_key(), 1, 2 + left, 4)) in
          fsc != 0 ? (let _cl = sys_close(cfd) in 1) : (
            let olen = (let _sp_4193360 = buf_set_u64(a, 4193360, pt) & 0 in fdt_recv_frame(a, cfd, fdt_off_tx_key(), 2, 1, 5)) in
            let _cl = sys_close(cfd) in
            (olen == 8 && t13p_be32_get(a, pt + 0) == 0 && t13p_be32_get(a, pt + 4) == total_len) ? 0 : 1
          )
        )
      )
    )
  );

/// Execute one forked TCP loopback transfer test; returns server exit status (0=OK, 1=reject).
effect(mmap, net, exec) fn fdt_run_case(a:int, total_len:int, chunk_sz:int, nchk:int, resume_from:int, bad_tok:int) -> int =
  let tamper_idx = buf_u64(a, 4193376) in
  let _tok0 = fdt_fill_pattern(a, fdt_off_rx_tok(), 32, 91) in
  let _tok1 = fdt_fill_pattern(a, fdt_off_tx_tok(), 32, 91) in
  let _flip = bad_tok != 0 ? t13p_sb(a, fdt_off_tx_tok(), t13p_gb(a, fdt_off_tx_tok()) ^ 1) : 0 in
  let _rk = fdt_derive_key(a, fdt_off_rx_tok(), fdt_off_rx_key()) in
  let _tk = fdt_derive_key(a, fdt_off_tx_tok(), fdt_off_tx_key()) in
  let _zr = t13p_zero(a, fdt_off_rx_bundle(), total_len) in
  let _pr = resume_from > 0 ? t13p_copy(a, fdt_off_rx_bundle(), fdt_off_tx_bundle(), resume_from * chunk_sz) : 0 in
  let lfd = fdt_listen_ephemeral(a) in
  lfd < 0 ? 1 : (
    let port = fdt_get_bound_port(a, lfd) in
    port <= 0 ? (let _cl = sys_close(lfd) in 1) : (
      let pid = sys_fork() in
      pid == 0 ? (
        let _cl = sys_close(lfd) in
        let crc = (let _sp_4193368 = buf_set_u64(a, 4193368, tamper_idx) & 0 in fdt_cli_send(a, port, total_len, chunk_sz, nchk, resume_from)) in
        sys_exit(crc)
      ) : (
        let src = fdt_srv_handle(a, lfd, total_len, chunk_sz) in
        let _cl = sys_close(lfd) in
        let _w = sys_wait4(pid, 0, 0, 0) in
        src
      )
    )
  );

/// Run 4-case TCP loopback selftest: full transfer, partial resume, wrong token reject, and 1-byte tamper reject.
effect(mmap, net) fn fdt_selftest(a:int) -> int =
  let total_len = 10000 in
  let chunk_sz = 1024 in
  let nchk = 10 in
  let _pl = fdt_fill_pattern(a, fdt_off_tx_bundle(), total_len, 42) in
  let _dg = t13p_sha256(a, fdt_off_tx_bundle(), total_len, fdt_off_tx_dig()) in
  let r_full = (let _sp_4193376 = buf_set_u64(a, 4193376, 0 - 1) & 0 in fdt_run_case(a, total_len, chunk_sz, nchk, 0, 0)) in
  r_full != 0 ? (let _p = fdt_print_fail(a, 1) in 1) : (
    let r_res = (let _sp_4193376 = buf_set_u64(a, 4193376, 0 - 1) & 0 in fdt_run_case(a, total_len, chunk_sz, nchk, 4, 0)) in
    r_res != 0 ? (let _p = fdt_print_fail(a, 2) in 1) : (
      let r_tok = (let _sp_4193376 = buf_set_u64(a, 4193376, 0 - 1) & 0 in fdt_run_case(a, total_len, chunk_sz, nchk, 0, 1)) in
      r_tok != 1 ? (let _p = fdt_print_fail(a, 3) in 1) : (
        let r_tmp = (let _sp_4193376 = buf_set_u64(a, 4193376, 2) & 0 in fdt_run_case(a, total_len, chunk_sz, nchk, 0, 0)) in
        r_tmp != 1 ? (let _p = fdt_print_fail(a, 4) in 1) : (
          let r_pqc = fdt_pqc_selftest(a) in
          r_pqc != 0 ? (let _p = fdt_print_fail(a, 5) in 1) : (
            let _w = sys_write(1, "FDT_SELFTEST_OK full=PASS resume=PASS bad_tok_rc=1 tamper_rc=1 pqc_hs=PASS pqc_ct_tamper_rc=1 pqc_tok_rc=1 pqc_ek_rc=1\n", 119) in
            0
          )
        )
      )
    )
  );

/// Return arena offset for CLI plaintext frame buffer (128 KiB).
fn fdt_off_cli_pt() -> int = 1048576;
/// Return arena offset for CLI streaming file I/O buffer (128 KiB).
fn fdt_off_cli_io() -> int = 1310720;
/// Return arena offset for sys_fstat struct stat buffer (256 B).
fn fdt_off_stat() -> int = 1441792;
/// Return maximum supported CLI file size in bytes (2 GiB - 1).
fn fdt_cli_max_file() -> int = 2147483647;
/// Return maximum supported chunk payload size in bytes (65472 B; +40 B hdr <= 65535).
fn fdt_cli_max_chunk() -> int = 65472;
/// Write explicit FDT_ERR=FILE_TOO_LARGE diagnostic to stderr.
effect(mmap) fn fdt_err_file_too_large() -> int =
  let _w = sys_write(2, "ERR_FDT=FILE_TOO_LARGE\n", 23) in 0;
/// Write explicit FDT_ERR=CHUNK_SIZE diagnostic to stderr.
effect(mmap) fn fdt_err_chunk_size() -> int =
  let _w = sys_write(2, "ERR_FDT=CHUNK_SIZE\n", 19) in 0;
/// Write explicit FDT_ERR=HASH_MISMATCH diagnostic to stderr.
effect(mmap) fn fdt_err_hash_mismatch() -> int =
  let _w = sys_write(2, "ERR_FDT=HASH_MISMATCH\n", 22) in 0;
/// Write explicit FDT_ERR=OPEN_FAIL diagnostic to stderr.
effect(mmap) fn fdt_err_open_fail() -> int =
  let _w = sys_write(2, "ERR_FDT=OPEN_FAIL\n", 18) in 0;
/// Write explicit FDT_ERR=READ_FAIL diagnostic to stderr.
effect(mmap) fn fdt_err_read_fail() -> int =
  let _w = sys_write(2, "ERR_FDT=READ_FAIL\n", 18) in 0;
/// Write explicit FDT_ERR=WRITE_FAIL diagnostic to stderr.
effect(mmap) fn fdt_err_write_fail() -> int =
  let _w = sys_write(2, "ERR_FDT=WRITE_FAIL\n", 19) in 0;
/// Return arena offset for --file path C-string buffer (512 B).
fn fdt_off_path_file() -> int = 2097152;
/// Return arena offset for --out path C-string buffer (512 B).
fn fdt_off_path_out() -> int = 2097664;
/// Return arena offset for --token-file path C-string buffer (512 B).
fn fdt_off_path_tok() -> int = 2098176;
/// Return arena offset for temporary <out>.part path C-string buffer (520 B).
fn fdt_off_path_part() -> int = 2098688;
/// Return arena offset for CLI configuration struct (64 B).
fn fdt_off_cli_cfg() -> int = 2099208;
/// Return arena offset for raw pairing token read buffer (64 B).
fn fdt_off_cli_tok() -> int = 2099328;
/// Return arena offset for derived CLI session AEAD key (64 B).
fn fdt_off_cli_key() -> int = 2099392;
/// Return arena offset for CLI whole-bundle SHA-256 digest (64 B).
fn fdt_off_cli_dig() -> int = 2099456;
/// Return arena offset for CLI lowercase hex formatting buffer (128 B).
fn fdt_off_cli_hex() -> int = 2099520;
/// Return arena offset for CLI temporary argv scratch buffer (512 B).
fn fdt_off_cli_arg() -> int = 2099712;


// ============================================================================
// GS-SSH-REPLACEMENT PQC Hybrid Handshake (--pqc-handshake, protocol version 2)
// Integrates verified FIPS 203 ML-KEM-768 + SHAKE256 Hybrid KDF Combiner
// (from tools/gs-atlas/gs_fed_pqc.gs, 4662c81f...) inside the existing single
// 4 MiB sys_mmap_rw arena (offset 2621440..3678208, zero extra mmap calls).
// ============================================================================

/// Return arena offset for embedded 1 MiB ML-KEM-768 workspace (disjoint from CLI buffers).
fn fdt_off_pqc_base() -> int = 2621440;
/// Return arena offset for PQC handshake transcript buffer (up to 4096 B).
fn fdt_off_pqc_tr() -> int = 3670016;
/// Return arena offset for PQC handshake transcript SHA-256 digest (32 B).
fn fdt_off_pqc_th() -> int = 3674112;
/// Return arena offset for PQC client ephemeral public key ek (1184 B).
fn fdt_off_pqc_pk() -> int = 3674144;
/// Return arena offset for PQC server ephemeral ciphertext ct (1088 B).
fn fdt_off_pqc_ct() -> int = 3675360;
/// Return arena offset for PQC client nonce (32 B).
fn fdt_off_pqc_cns() -> int = 3676480;
/// Return arena offset for PQC server nonce (32 B).
fn fdt_off_pqc_sns() -> int = 3676512;
/// Return arena offset for PQC handshake 5-byte frame header scratch (16 B).
fn fdt_off_pqc_hdr() -> int = 3676544;
/// Return arena offset for PQC derived 96-byte key block (master[32] || k_c2s[32] || k_s2c[32]).
fn fdt_off_pqc_kdf() -> int = 3676576;
/// Return arena offset for PQC key confirmation tag scratch (64 B).
fn fdt_off_pqc_tag() -> int = 3676704;
/// Return arena offset for PQC misc scratch buffer (256 B).
fn fdt_off_pqc_tmp() -> int = 3676768;
/// Return arena offset for PQC active client->server AEAD key (32 B).
fn fdt_off_cli_k_c2s() -> int = 3677024;
/// Return arena offset for PQC active server->client AEAD key (32 B).
fn fdt_off_cli_k_s2c() -> int = 3677056;
/// Return arena offset for SIGPIPE struct sigaction buffer (32 B).
fn fdt_off_cli_sigact() -> int = 3677120;
/// Return arena offset for socket SO_RCVTIMEO/SO_SNDTIMEO struct timeval (16 B).
fn fdt_off_cli_timeo() -> int = 3677152;

/// Read exactly n fresh entropy bytes from /dev/urandom into arena offset dst_off; returns 0 on success.
effect(mmap, fs_ro) fn fdt_pqc_rand_bytes(a:int, dst_off:int, n:int) -> int =
  let fd = sys_openat(0 - 100, "/dev/urandom", 0, 0) in
  fd < 0 ? (0 - 1) : (
    let r = sys_read(fd, a + dst_off, n) in
    let _cl = sys_close(fd) in
    r == n ? 0 : (0 - 1)
  );

/// Send one version-2 PQC handshake frame (5-byte clear header [2, ftype, len_hi, len_lo, seq] + payload).
effect(mmap) fn fdt_pqc_tx_frame(a:int, fd:int, ftype:int, seq:int, payload_off:int, payload_len:int) -> int =
  let h = fdt_off_pqc_hdr() in
  let _0 = t13p_sb(a, h + 0, 2) in
  let _1 = t13p_sb(a, h + 1, ftype) in
  let _2 = t13p_be16_set(a, h + 2, payload_len) in
  let _4 = t13p_sb(a, h + 4, seq & 255) in
  let r0 = t13p_nb_write_all(a, fd, h, 5) in
  r0 != 0 ? (0 - 1) : t13p_nb_write_all(a, fd, payload_off, payload_len);

/// Receive one version-2 PQC handshake frame expecting exact ftype, seq, and payload length.
effect(mmap) fn fdt_pqc_rx_frame(a:int, fd:int, expect_ftype:int, expect_seq:int, expect_len:int, out_off:int) -> int =
  let h = fdt_off_pqc_hdr() in
  let r0 = t13p_nb_read_exact(a, fd, h, 5) in
  r0 != 0 ? (0 - 1) : (
    let ver = t13p_gb(a, h + 0) in
    let ftype = t13p_gb(a, h + 1) in
    let plen = t13p_be16_get(a, h + 2) in
    let seq_lo = t13p_gb(a, h + 4) in
    (ver != 2 || ftype != expect_ftype || plen != expect_len || seq_lo != (expect_seq & 255)) ? (0 - 2) : (
      t13p_nb_read_exact(a, fd, out_off, expect_len)
    )
  );

/// Build canonical PQC handshake transcript T = "GSPQ2" || cnonce[32] || snonce[32] || ek[1184] || ct[1088] and hash with SHA-256.
effect(mmap) fn fdt_pqc_transcript_hash(a:int, cns_off:int, sns_off:int, ek_off:int, ct_off:int, th_off:int) -> int =
  let tr = fdt_off_pqc_tr() in
  let _0 = t13p_sb(a, tr + 0, 71) in
  let _1 = t13p_sb(a, tr + 1, 83) in
  let _2 = t13p_sb(a, tr + 2, 80) in
  let _3 = t13p_sb(a, tr + 3, 81) in
  let _4 = t13p_sb(a, tr + 4, 50) in
  let _c = t13p_copy(a, tr + 5, cns_off, 32) in
  let _s = t13p_copy(a, tr + 37, sns_off, 32) in
  let _e = t13p_copy(a, tr + 69, ek_off, 1184) in
  let _k = t13p_copy(a, tr + 1253, ct_off, 1088) in
  t13p_sha256(a, tr, 2341, th_off);

/// Compute 32-byte key confirmation tag SHA-256("GSPQ2-xC" || master[32] || th[32]); role=0 server, role=1 client.
effect(mmap) fn fdt_pqc_confirm_tag(a:int, role:int, master_off:int, th_off:int, out_off:int) -> int =
  let t = fdt_off_pqc_tmp() in
  let _0 = t13p_sb(a, t + 0, 71) in
  let _1 = t13p_sb(a, t + 1, 83) in
  let _2 = t13p_sb(a, t + 2, 80) in
  let _3 = t13p_sb(a, t + 3, 81) in
  let _4 = t13p_sb(a, t + 4, 50) in
  let _5 = t13p_sb(a, t + 5, 45) in
  let _6 = t13p_sb(a, t + 6, role == 0 ? 83 : 67) in
  let _7 = t13p_sb(a, t + 7, 67) in
  let _m = t13p_copy(a, t + 8, master_off, 32) in
  let _h = t13p_copy(a, t + 40, th_off, 32) in
  t13p_sha256(a, t, 72, out_off);

/// Derive hybrid 96-byte key block from classical_ss (32B), pq_ss (32B), and transcript hash th (32B).
effect(mmap) fn fdt_pqc_derive_session(a:int, classical_off:int, pq_ss_off:int, th_off:int, kdf_out_off:int) -> int =
  let b = a + fdt_off_pqc_base() in
  let _c = t13p_copy(a, fdt_off_pqc_base() + 81920, classical_off, 32) in
  let _p = t13p_copy(a, fdt_off_pqc_base() + 81952, pq_ss_off, 32) in
  let _t = t13p_copy(a, fdt_off_pqc_base() + 81984, th_off, 32) in
  let b1 = pq_hybrid_combine(pq_init_tables(b)) in
  let _o = t13p_copy(a, kdf_out_off, fdt_off_pqc_base() + 82016, 96) in
  (b1 & 0);

/// Run ephemeral client-side ML-KEM-768 hybrid handshake over cfd using classical_off (32B) and installing k_c2s/k_s2c.
effect(mmap, fs_ro) fn fdt_pqc_client_handshake(a:int, cfd:int, classical_off:int, k_c2s_out:int, k_s2c_out:int) -> int =
  let b = a + fdt_off_pqc_base() in
  let r_kg = fdt_pqc_rand_bytes(a, fdt_off_pqc_base() + 77888, 64) in
  let r_cn = fdt_pqc_rand_bytes(a, fdt_off_pqc_cns(), 32) in
  (r_kg != 0 || r_cn != 0) ? (0 - 1) : (
    let _b1 = pq_mlkem_keygen(pq_init_tables(b)) in
    let _cp_cn = t13p_copy(a, fdt_off_pqc_tr(), fdt_off_pqc_cns(), 32) in
    let _cp_ek = t13p_copy(a, fdt_off_pqc_pk(), fdt_off_pqc_base() + 67584, 1184) in
    let _cp_m1 = t13p_copy(a, fdt_off_pqc_tr() + 32, fdt_off_pqc_pk(), 1184) in
    let tx1 = fdt_pqc_tx_frame(a, cfd, 16, 0, fdt_off_pqc_tr(), 1216) in
    tx1 != 0 ? (0 - 2) : (
      let rx2 = fdt_pqc_rx_frame(a, cfd, 17, 0, 1152, fdt_off_pqc_tr()) in
      rx2 != 0 ? (0 - 3) : (
        let _sn = t13p_copy(a, fdt_off_pqc_sns(), fdt_off_pqc_tr(), 32) in
        let _ct = t13p_copy(a, fdt_off_pqc_ct(), fdt_off_pqc_tr() + 32, 1088) in
        let _sc = t13p_copy(a, fdt_off_pqc_tag(), fdt_off_pqc_tr() + 1120, 32) in
        let _dc_ct = t13p_copy(a, fdt_off_pqc_base() + 73728, fdt_off_pqc_ct(), 1088) in
        let drc = pq_mlkem_decaps(pq_init_tables(b)) in
        drc != 0 ? (0 - 4) : (
          let _th = fdt_pqc_transcript_hash(a, fdt_off_pqc_cns(), fdt_off_pqc_sns(), fdt_off_pqc_pk(), fdt_off_pqc_ct(), fdt_off_pqc_th()) in
          let _dk = fdt_pqc_derive_session(a, classical_off, fdt_off_pqc_base() + 77824, fdt_off_pqc_th(), fdt_off_pqc_kdf()) in
          let _es = fdt_pqc_confirm_tag(a, 0, fdt_off_pqc_kdf(), fdt_off_pqc_th(), fdt_off_pqc_tag() + 32) in
          let ok = t13p_ct_eq(a, fdt_off_pqc_tag(), fdt_off_pqc_tag() + 32, 32) in
          ok != 1 ? (0 - 5) : (
            let _cc = fdt_pqc_confirm_tag(a, 1, fdt_off_pqc_kdf(), fdt_off_pqc_th(), fdt_off_pqc_tag()) in
            let tx3 = fdt_pqc_tx_frame(a, cfd, 18, 1, fdt_off_pqc_tag(), 32) in
            tx3 != 0 ? (0 - 6) : (
              let _k1 = t13p_copy(a, k_c2s_out, fdt_off_pqc_kdf() + 32, 32) in
              let _k2 = t13p_copy(a, k_s2c_out, fdt_off_pqc_kdf() + 64, 32) in
              0
            )
          )
        )
      )
    )
  );

/// Run ephemeral server-side ML-KEM-768 hybrid handshake over cfd using classical_off (32B) and installing k_c2s/k_s2c.
effect(mmap, fs_ro) fn fdt_pqc_server_handshake(a:int, cfd:int, classical_off:int, k_c2s_out:int, k_s2c_out:int) -> int =
  let b = a + fdt_off_pqc_base() in
  let rx1 = fdt_pqc_rx_frame(a, cfd, 16, 0, 1216, fdt_off_pqc_tr()) in
  rx1 != 0 ? (0 - 1) : (
    let _cn = t13p_copy(a, fdt_off_pqc_cns(), fdt_off_pqc_tr(), 32) in
    let _pk = t13p_copy(a, fdt_off_pqc_pk(), fdt_off_pqc_tr() + 32, 1184) in
    let r_en = fdt_pqc_rand_bytes(a, fdt_off_pqc_base() + 78016, 32) in
    let r_sn = fdt_pqc_rand_bytes(a, fdt_off_pqc_sns(), 32) in
    (r_en != 0 || r_sn != 0) ? (0 - 2) : (
      let _ek_in = t13p_copy(a, fdt_off_pqc_base() + 67584, fdt_off_pqc_pk(), 1184) in
      let erc = pq_mlkem_encaps(pq_init_tables(b)) in
      erc != 0 ? (0 - 3) : (
        let _ct = t13p_copy(a, fdt_off_pqc_ct(), fdt_off_pqc_base() + 73728, 1088) in
        let _th = fdt_pqc_transcript_hash(a, fdt_off_pqc_cns(), fdt_off_pqc_sns(), fdt_off_pqc_pk(), fdt_off_pqc_ct(), fdt_off_pqc_th()) in
        let _dk = fdt_pqc_derive_session(a, classical_off, fdt_off_pqc_base() + 77824, fdt_off_pqc_th(), fdt_off_pqc_kdf()) in
        let _sc = fdt_pqc_confirm_tag(a, 0, fdt_off_pqc_kdf(), fdt_off_pqc_th(), fdt_off_pqc_tag()) in
        let _m0 = t13p_copy(a, fdt_off_pqc_tr(), fdt_off_pqc_sns(), 32) in
        let _m1 = t13p_copy(a, fdt_off_pqc_tr() + 32, fdt_off_pqc_ct(), 1088) in
        let _m2 = t13p_copy(a, fdt_off_pqc_tr() + 1120, fdt_off_pqc_tag(), 32) in
        let tx2 = fdt_pqc_tx_frame(a, cfd, 17, 0, fdt_off_pqc_tr(), 1152) in
        tx2 != 0 ? (0 - 4) : (
          let rx3 = fdt_pqc_rx_frame(a, cfd, 18, 1, 32, fdt_off_pqc_tag()) in
          rx3 != 0 ? (0 - 5) : (
            let _ec = fdt_pqc_confirm_tag(a, 1, fdt_off_pqc_kdf(), fdt_off_pqc_th(), fdt_off_pqc_tag() + 32) in
            let ok = t13p_ct_eq(a, fdt_off_pqc_tag(), fdt_off_pqc_tag() + 32, 32) in
            ok != 1 ? (0 - 6) : (
              let _k1 = t13p_copy(a, k_c2s_out, fdt_off_pqc_kdf() + 32, 32) in
              let _k2 = t13p_copy(a, k_s2c_out, fdt_off_pqc_kdf() + 64, 32) in
              0
            )
          )
        )
      )
    )
  );

/// Helper to verify one server-vs-client confirmation tag check after deriving session keys from given classical token and ct.
effect(mmap) fn fdt_pqc_st_check_tag(a:int, tok_off:int, expect_match:int) -> int =
  let b = a + fdt_off_pqc_base() in
  let drc = pq_mlkem_decaps(pq_init_tables(b)) in
  let _dk = fdt_pqc_derive_session(a, tok_off, fdt_off_pqc_base() + 77824, fdt_off_pqc_th(), fdt_off_pqc_kdf()) in
  let _ec = fdt_pqc_confirm_tag(a, 0, fdt_off_pqc_kdf(), fdt_off_pqc_th(), fdt_off_pqc_tag() + 32) in
  let eq = t13p_ct_eq(a, fdt_off_pqc_tag(), fdt_off_pqc_tag() + 32, 32) in
  (drc == 0 && eq == expect_match) ? 1 : 0;

/// Helper to initialize deterministic ML-KEM-768 keypair, encapsulate, build transcript, and compute server confirm tag.
effect(mmap) fn fdt_pqc_st_setup(a:int) -> int =
  let b = a + fdt_off_pqc_base() in
  let _skg = fdt_fill_pattern(a, fdt_off_pqc_base() + 77888, 64, 17) in
  let _cns = fdt_fill_pattern(a, fdt_off_pqc_cns(), 32, 23) in
  let _sns = fdt_fill_pattern(a, fdt_off_pqc_sns(), 32, 29) in
  let _tok = fdt_fill_pattern(a, fdt_off_cli_tok(), 32, 31) in
  let _btk = fdt_fill_pattern(a, fdt_off_cli_tok() + 32, 32, 99) in
  let _b1 = pq_mlkem_keygen(pq_init_tables(b)) in
  let _pk = t13p_copy(a, fdt_off_pqc_pk(), fdt_off_pqc_base() + 67584, 1184) in
  let _sen = fdt_fill_pattern(a, fdt_off_pqc_base() + 78016, 32, 41) in
  pq_mlkem_encaps(pq_init_tables(b));

/// In-memory deterministic PQC hybrid handshake selftest: roundtrip, distinct directional keys, 1-bit ct tamper reject, bad token reject, bad ek reject.
effect(mmap) fn fdt_pqc_selftest(a:int) -> int =
  let b = a + fdt_off_pqc_base() in
  let erc = fdt_pqc_st_setup(a) in
  erc != 0 ? 1 : (
    let _ct = t13p_copy(a, fdt_off_pqc_ct(), fdt_off_pqc_base() + 73728, 1088) in
    let _th = fdt_pqc_transcript_hash(a, fdt_off_pqc_cns(), fdt_off_pqc_sns(), fdt_off_pqc_pk(), fdt_off_pqc_ct(), fdt_off_pqc_th()) in
    let _dk_s = fdt_pqc_derive_session(a, fdt_off_cli_tok(), fdt_off_pqc_base() + 77824, fdt_off_pqc_th(), fdt_off_pqc_kdf()) in
    let _sc = fdt_pqc_confirm_tag(a, 0, fdt_off_pqc_kdf(), fdt_off_pqc_th(), fdt_off_pqc_tag()) in
    let distinct_dir = t13p_ct_eq(a, fdt_off_pqc_kdf() + 32, fdt_off_pqc_kdf() + 64, 32) == 0 ? 1 : 0 in
    let _dc_ct = t13p_copy(a, fdt_off_pqc_base() + 73728, fdt_off_pqc_ct(), 1088) in
    let ok_rt = fdt_pqc_st_check_tag(a, fdt_off_cli_tok(), 1) in
    let ok_bt = fdt_pqc_st_check_tag(a, fdt_off_cli_tok() + 32, 0) in
    let _flip = t13p_sb(a, fdt_off_pqc_base() + 73728 + 100, t13p_gb(a, fdt_off_pqc_base() + 73728 + 100) ^ 1) in
    let ok_tp = fdt_pqc_st_check_tag(a, fdt_off_cli_tok(), 0) in
    let _bad0 = t13p_sb(a, fdt_off_pqc_base() + 67584 + 0, 255) in
    let _bad1 = t13p_sb(a, fdt_off_pqc_base() + 67584 + 1, 15) in
    let ok_ek = pq_mlkem_encaps(pq_init_tables(b)) != 0 ? 1 : 0 in
    (distinct_dir == 1 && ok_rt == 1 && ok_bt == 1 && ok_tp == 1 && ok_ek == 1) ? 0 : 1
  );

/// Return non-zero if byte b is an ASCII decimal digit.
fn fdt_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

/// Copy one byte of a NUL-terminated C string at ptr into arena offset dst.
effect(mmap) fn fdt_copy_cstr_step(acc:int, i:int, a:int, dst:int, src_ptr:int) -> int =
  acc != 0 ? acc : (
    let c = buf_byte(src_ptr, i) & 255 in
    let _w = t13p_sb(a, dst + i, c) in
    c == 0 ? (i + 1) : 0
  );

/// Copy NUL-terminated C string at src_ptr into arena offset dst (max n bytes); returns length excluding NUL or negative on overflow.
effect(mmap) fn fdt_copy_cstr(a:int, dst:int, src_ptr:int, maxn:int) -> int =
  let r = iterate(fdt_copy_cstr_step, maxn, 0, a, dst, src_ptr) in
  let _z = t13p_sb(a, dst + maxn - 1, 0) in
  r == 0 ? (0 - 1) : (r - 1);

/// Compare one byte of a C string at arena offset off against a literal C string pointer.
effect(mmap) fn fdt_cstr_eq_step(acc:int, i:int, a:int, off:int, lit:int) -> int =
  acc != 0 ? acc : (
    let c0 = t13p_gb(a, off + i) in
    let c1 = buf_byte(lit, i) & 255 in
    c0 != c1 ? (0 - 1) : (c0 == 0 ? 1 : 0)
  );

/// Return 1 if NUL-terminated string at arena offset off equals literal C string lit.
effect(mmap) fn fdt_cstr_eq(a:int, off:int, lit:int, maxn:int) -> int =
  let r = iterate(fdt_cstr_eq_step, maxn, 0, a, off, lit) in
  r == 1 ? 1 : 0;

/// Compute length of NUL-terminated string at arena offset off up to maxn.
effect(mmap) fn fdt_cstr_len_step(acc:int, i:int, a:int, off:int) -> int =
  acc != 0 ? acc : (t13p_gb(a, off + i) == 0 ? (i + 1) : 0);

/// Return byte length of NUL-terminated string at arena offset off (max maxn).
effect(mmap) fn fdt_cstr_len(a:int, off:int, maxn:int) -> int =
  let r = iterate(fdt_cstr_len_step, maxn, 0, a, off) in
  r == 0 ? maxn : (r - 1);

/// Copy NUL-terminated path at src_off and append ".part" into dst_off.
effect(mmap) fn fdt_make_part_path(a:int, dst_off:int, src_off:int) -> int =
  let n = fdt_cstr_len(a, src_off, 500) in
  n <= 0 ? (0 - 1) : (
    let _cp = t13p_copy(a, dst_off, src_off, n) in
    let _0 = t13p_sb(a, dst_off + n + 0, 46) in
    let _1 = t13p_sb(a, dst_off + n + 1, 112) in
    let _2 = t13p_sb(a, dst_off + n + 2, 97) in
    let _3 = t13p_sb(a, dst_off + n + 3, 114) in
    let _4 = t13p_sb(a, dst_off + n + 4, 116) in
    let _5 = t13p_sb(a, dst_off + n + 5, 0) in
    0
  );

/// Parse one decimal digit into accumulator for non-negative integer parsing.
effect(mmap) fn fdt_parse_int_step(acc:int, i:int, a:int, off:int, n:int) -> int =
  acc < 0 ? acc : (
    i >= n ? acc : (
      let c = t13p_gb(a, off + i) in
      fdt_is_digit(c) == 0 ? (0 - 1) : (acc * 10 + (c - 48))
    )
  );

/// Parse decimal non-negative integer from NUL-terminated string at arena offset off; returns -1 on error.
effect(mmap) fn fdt_parse_int(a:int, off:int) -> int =
  let n = fdt_cstr_len(a, off, 16) in
  (n <= 0 || n > 10) ? (0 - 1) : iterate(fdt_parse_int_step, n, 0, a, off, n);

/// Parse dotted-quad IPv4 string at arena offset off into packed uint32; returns -1 on error.
effect(mmap) fn fdt_parse_ipv4_step(acc:int, i:int, a:int, off:int, n:int) -> int =
  acc < 0 ? acc : (
    let ip = acc & 4294967295 in
    let cur = (acc >> 32) & 1023 in
    let dots = (acc >> 42) & 15 in
    let hasd = (acc >> 46) & 1 in
    let c = t13p_gb(a, off + i) in
    c == 46 ? (
      (hasd == 0 || cur > 255 || dots >= 3) ? (0 - 1) : (
        let nip = (ip << 8) | cur in
        let nd = dots + 1 in
        nip | (nd << 42)
      )
    ) : (
      fdt_is_digit(c) == 0 ? (0 - 1) : (
        let ncur = cur * 10 + (c - 48) in
        ncur > 255 ? (0 - 1) : (ip | (ncur << 32) | (dots << 42) | (1 << 46))
      )
    )
  );

/// Parse dotted-quad IPv4 address at arena offset off into host-order uint32; returns -1 on invalid input.
effect(mmap) fn fdt_parse_ipv4(a:int, off:int) -> int =
  let n = fdt_cstr_len(a, off, 32) in
  (n < 7 || n > 15) ? (0 - 1) : (
    let s = iterate(fdt_parse_ipv4_step, n, 0, a, off, n) in
    s < 0 ? (0 - 1) : (
      let ip = s & 4294967295 in
      let cur = (s >> 32) & 1023 in
      let dots = (s >> 42) & 15 in
      let hasd = (s >> 46) & 1 in
      (dots != 3 || hasd == 0 || cur > 255) ? (0 - 1) : ((ip << 8) | cur)
    )
  );

/// Populate sockaddr_in at t13p_off_sa() for given host-order IPv4 address and TCP port.
effect(mmap) fn fdt_set_sockaddr_ipv4(a:int, ip_host:int, port:int) -> int =
  let sa = t13p_off_sa() in
  let _z = t13p_zero(a, sa, 16) in
  let _0 = t13p_sb(a, sa + 0, 2) in
  let _1 = t13p_sb(a, sa + 1, 0) in
  let _2 = t13p_sb(a, sa + 2, (port >> 8) & 255) in
  let _3 = t13p_sb(a, sa + 3, port & 255) in
  let _4 = t13p_sb(a, sa + 4, (ip_host >> 24) & 255) in
  let _5 = t13p_sb(a, sa + 5, (ip_host >> 16) & 255) in
  let _6 = t13p_sb(a, sa + 6, (ip_host >> 8) & 255) in
  t13p_sb(a, sa + 7, ip_host & 255);

/// Non-blocking TCP connect to host-order IPv4 address and port with poll wait; returns fd or negative error.
effect(mmap, net) fn fdt_nb_connect_ipv4(a:int, ip_host:int, port:int) -> int =
  let fd = sys_socket(2, 526337, 0) in
  fd < 0 ? fd : (
    let _sa = fdt_set_sockaddr_ipv4(a, ip_host, port) in
    let rc = sys_connect(fd, a + t13p_off_sa(), 16) in
    rc == 0 ? fd : (
      rc != (0 - 115) ? (
        let _cl = sys_close(fd) in
        (0 - 1)
      ) : (
        let pr = t13p_poll_fd(a, fd, 4, 10000) in
        pr <= 0 ? (
          let _cl = sys_close(fd) in
          (0 - 2)
        ) : (
          let rc2 = sys_connect(fd, a + t13p_off_sa(), 16) in
          (rc2 == 0 || rc2 == (0 - 106)) ? fd : (
            let _cl = sys_close(fd) in
            (0 - 3)
          )
        )
      )
    )
  );

/// Create non-blocking TCP listening socket with SO_REUSEADDR bound to ip_host:port; returns fd or negative error.
effect(mmap, net) fn fdt_listen_ipv4(a:int, ip_host:int, port:int) -> int =
  let lfd = sys_socket(2, 2049, 0) in
  lfd < 0 ? (0 - 1) : (
    let _o = t13p_le32_set(a, fdt_off_lsa(), 1) in
    let _so = sys_setsockopt(lfd, 1, 2, a + fdt_off_lsa(), 4) in
    let _sa = fdt_set_sockaddr_ipv4(a, ip_host, port) in
    let brc = sys_bind(lfd, a + t13p_off_sa(), 16) in
    brc != 0 ? (let _cl = sys_close(lfd) in (0 - 2)) : (
      let lrc = sys_listen(lfd, 8) in
      lrc != 0 ? (let _cl = sys_close(lfd) in (0 - 3)) : lfd
    )
  );

/// Accept one incoming TCP connection with 30-second poll timeout; returns fd or negative error.
effect(mmap, net) fn fdt_accept_cli(a:int, lfd:int) -> int =
  let pr = t13p_poll_fd(a, lfd, 1, 30000) in
  pr <= 0 ? (0 - 1) : sys_accept4(lfd, 0, 0, 2048);

/// One read loop iteration draining fd into arena buffer dst_off up to maxn bytes.
effect(mmap) fn fdt_read_all_step(acc:int, i:int, a:int, fd:int, dst_max_pk:int) -> int =
  let dst_off = (dst_max_pk >> 32) & 4294967295 in
  let maxn = dst_max_pk & 4294967295 in
  acc < 0 ? acc : (
    let done = (acc >> 32) & 1 in
    done != 0 ? acc : (
      let got = acc & 4294967295 in
      let rem = maxn - got in
      rem <= 0 ? (got | (1 << 32)) : (
        let r = sys_read(fd, a + dst_off + got, rem) in
        r == 0 ? (got | (1 << 32)) : (
          r < 0 ? (0 - 1) : (got + r)
        )
      )
    )
  );

/// Read file at arena path path_off into dst_off (max maxn bytes) using O_RDONLY|O_NOFOLLOW|O_CLOEXEC; returns byte count or negative on error.
effect(mmap, fs_ro) fn fdt_read_file_buf(a:int, path_off:int, dst_off:int, maxn:int) -> int =
  let fd = sys_openat(0 - 100, a + path_off, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let st = iterate(fdt_read_all_step, 1024, 0, a, fd, (dst_off << 32) | ((maxn + 1) & 4294967295)) in
    let _cl = sys_close(fd) in
    st < 0 ? (0 - 2) : (
      let got = st & 4294967295 in
      got > maxn ? (0 - 3) : got
    )
  );

/// Return numeric value (0..15) for ASCII hex digit byte c, or -1 if invalid.
fn fdt_hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (c >= 65 && c <= 70) ? (c - 55) : (0 - 1);

/// Decode 64 ASCII hex bytes at hex_off into 32 raw bytes at out_off; returns -1 on invalid hex.
effect(mmap) fn fdt_decode_hex32_step(acc:int, i:int, a:int, hex_off:int, out_off:int) -> int =
  acc < 0 ? acc : (
    let hi = fdt_hex_val(t13p_gb(a, hex_off + i * 2)) in
    let lo = fdt_hex_val(t13p_gb(a, hex_off + i * 2 + 1)) in
    (hi < 0 || lo < 0) ? (0 - 1) : (
      let _w = t13p_sb(a, out_off + i, (hi << 4) | lo) in
      0
    )
  );

/// Load pairing token file (raw 32-byte key or 64-char ASCII hex with optional LF/CRLF) and derive 32-byte CLI session AEAD key; returns 0 on success.
effect(mmap, fs_ro) fn fdt_load_cli_key(a:int) -> int =
  let hx = fdt_off_cli_hex() in
  let n = fdt_read_file_buf(a, fdt_off_path_tok(), hx, 66) in
  n == 32 ? (
    let _cp = t13p_copy(a, fdt_off_cli_tok(), hx, 32) in
    let _zh = t13p_zero(a, hx, 68) in
    let _dk = fdt_derive_key(a, fdt_off_cli_tok(), fdt_off_cli_key()) in
    0
  ) : (
    let hlen =
      n == 64 ? 64 :
      (n == 65 && t13p_gb(a, hx + 64) == 10) ? 64 :
      (n == 66 && t13p_gb(a, hx + 64) == 13 && t13p_gb(a, hx + 65) == 10) ? 64 : 0
    in
    hlen != 64 ? (
      let _zh = t13p_zero(a, hx, 68) in
      1
    ) : (
      let drc = iterate(fdt_decode_hex32_step, 32, 0, a, hx, fdt_off_cli_tok()) in
      let _zh = t13p_zero(a, hx, 68) in
      drc < 0 ? 1 : (
        let _dk = fdt_derive_key(a, fdt_off_cli_tok(), fdt_off_cli_key()) in
        0
      )
    )
  );

/// Write one hex nibble (0..15) as lowercase ASCII into arena offset out_off.
effect(mmap) fn fdt_hex_nib(a:int, out_off:int, v:int) -> int =
  t13p_sb(a, out_off, v < 10 ? (48 + v) : (87 + v));

/// Encode 32-byte digest at dig_off as 64 lowercase ASCII hex bytes at hex_off.
effect(mmap) fn fdt_hex32_step(acc:int, i:int, a:int, dig_off:int, hex_off:int) -> int =
  let b = t13p_gb(a, dig_off + i) in
  let _0 = fdt_hex_nib(a, hex_off + i * 2, (b >> 4) & 15) in
  let _1 = fdt_hex_nib(a, hex_off + i * 2 + 1, b & 15) in
  acc & 0;

/// Append non-negative integer v as ASCII decimal into stdout buffer starting at cursor p.
effect(mmap) fn fdt_ob_u_step(acc:int, i:int, a:int, base:int) -> int =
  let v = acc & 4294967295 in
  let len = (acc >> 32) & 255 in
  let started = (acc >> 40) & 1 in
  (v == 0 && started != 0) ? acc : (
    let q = v / 10 in
    let r = v - q * 10 in
    let _w = t13p_sb(a, base + len, 48 + r) in
    q | ((len + 1) << 32) | (1 << 40)
  );

/// Append decimal integer v to stdout buffer at cursor p and return updated cursor.
effect(mmap) fn fdt_ob_rev_step(acc:int, i:int, a:int, p_tmp_pk:int, n:int) -> int =
  let p = (p_tmp_pk >> 32) & 4294967295 in
  let tmp = p_tmp_pk & 4294967295 in
  let c = t13p_gb(a, tmp + n - 1 - i) in
  let _w = t13p_sb(a, fdt_off_out() + p + i, c) in
  acc & 0;

/// Format unsigned decimal integer v into stdout buffer at cursor p and return updated cursor.
effect(mmap) fn fdt_ob_u(a:int, p:int, v:int) -> int =
  v == 0 ? fdt_ob_b(a, p, 48) : (
    let tmp = fdt_off_cli_hex() + 80 in
    let st = iterate(fdt_ob_u_step, 12, v, a, tmp) in
    let n = (st >> 32) & 255 in
    let _rv = iterate(fdt_ob_rev_step, n, 0, a, (p << 32) | (tmp & 4294967295), n) in
    p + n
  );

/// Print FDT_RECV_OK summary line with bytes, resume index, and 64-hex SHA-256 digest to stdout.
effect(mmap) fn fdt_print_recv_ok(a:int, total_len:int, rfrom:int, dig_off:int) -> int =
  let _h = iterate(fdt_hex32_step, 32, 0, a, dig_off, fdt_off_cli_hex()) in
  let _w0 = sys_write(1, "FDT_RECV_OK bytes=", 18) in
  let p = fdt_ob_u(a, 0, total_len) in
  let _w1 = sys_write(1, a + fdt_off_out(), p) in
  let _w2 = sys_write(1, " resume=", 8) in
  let p2 = fdt_ob_u(a, 0, rfrom) in
  let _w3 = sys_write(1, a + fdt_off_out(), p2) in
  let _w4 = sys_write(1, " sha256=", 8) in
  let _w5 = sys_write(1, a + fdt_off_cli_hex(), 64) in
  let _w6 = sys_write(1, "
", 1) in
  0;

/// Print FDT_SEND_OK summary line with bytes and resume index to stdout.
effect(mmap) fn fdt_print_send_ok(a:int, total_len:int, rfrom:int) -> int =
  let _w0 = sys_write(1, "FDT_SEND_OK bytes=", 18) in
  let p = fdt_ob_u(a, 0, total_len) in
  let _w1 = sys_write(1, a + fdt_off_out(), p) in
  let _w2 = sys_write(1, " resume=", 8) in
  let p2 = fdt_ob_u(a, 0, rfrom) in
  let _w3 = sys_write(1, a + fdt_off_out(), p2) in
  let _w4 = sys_write(1, "
", 1) in
  0;

/// Write all n bytes from arena offset off to fd starting at 64-bit file offset at a+4190256 via sys_pwrite64.
effect(mmap, fs_rw) fn fdt_pwrite_all_step(acc:int, i:int, a:int, fd_off_pk:int, n:int) -> int =
  let fd = (fd_off_pk >> 32) & 4294967295 in
  let off = fd_off_pk & 4294967295 in
  let foff = buf_u64(a, 4190256) in
  acc < 0 ? acc : (
    acc >= n ? acc : (
      let w = sys_pwrite64(fd, a + off + acc, n - acc, foff + acc) in
      w <= 0 ? (0 - 1) : (acc + w)
    )
  );

/// Write exact n bytes to fd at file offset foff; returns 0 on success, -1 on failure.
effect(mmap, fs_rw) fn fdt_pwrite_all(a:int, fd:int, off:int, n:int, foff:int) -> int =
  n <= 0 ? 0 : (
    let _xf = buf_set_u64(a, 4190256, foff) in
    let r = iterate(fdt_pwrite_all_step, 1024, 0, a, (fd << 32) | (off & 4294967295), n) in
    r == n ? 0 : (0 - 1)
  );

/// Read exact n bytes from fd at 64-bit file offset at a+4190256 into arena offset dst_off via sys_pread64.
effect(mmap, fs_ro) fn fdt_pread_all_step(acc:int, i:int, a:int, fd_dst_pk:int, n:int) -> int =
  let fd = (fd_dst_pk >> 32) & 4294967295 in
  let dst_off = fd_dst_pk & 4294967295 in
  let foff = buf_u64(a, 4190256) in
  acc < 0 ? acc : (
    acc >= n ? acc : (
      let r = sys_pread64(fd, a + dst_off + acc, n - acc, foff + acc) in
      r <= 0 ? (0 - 1) : (acc + r)
    )
  );

/// Read exact n bytes from fd at file offset foff into arena offset dst_off; returns 0 on success, -1 on failure.
effect(mmap, fs_ro) fn fdt_pread_all(a:int, fd:int, dst_off:int, n:int, foff:int) -> int =
  n <= 0 ? 0 : (
    let _xf = buf_set_u64(a, 4190256, foff) in
    let r = iterate(fdt_pread_all_step, 1024, 0, a, (fd << 32) | (dst_off & 4294967295), n) in
    r == n ? 0 : (0 - 1)
  );

/// Return regular file byte size for open fd via sys_fstat, or negative on error.
effect(mmap, fs_ro) fn fdt_fd_size(a:int, fd:int) -> int =
  let fs = sys_fstat(fd, a + fdt_off_stat()) in
  fs < 0 ? (0 - 1) : buf_u64(a, fdt_off_stat() + 48);

/// Compress one full 64 KiB aligned window from fd during streaming SHA-256.
effect(mmap, fs_ro) fn fdt_sha_file_win_step(acc:int, w:int, a:int, fd:int) -> int =
  acc < 0 ? acc : (
    let io = fdt_off_cli_io() in
    let pr = fdt_pread_all(a, fd, io, 65536, w * 65536) in
    pr != 0 ? (0 - 1) : (
      let _fb = iterate(t13p_sha_blk_step, 1024, 0, a, io) in
      0
    )
  );

/// Compute FIPS 180-4 SHA-256 digest of open file fd of length total_len using bounded 64 KiB streaming reads.
effect(mmap, fs_ro) fn fdt_sha256_file(a:int, fd:int, total_len:int, out_off:int) -> int =
  let _init = t13p_sha256_init_h(a) in
  let full_wins = total_len / 65536 in
  let tail_off = full_wins * 65536 in
  let tail_len = total_len - tail_off in
  let wrc = full_wins > 0 ? iterate(fdt_sha_file_win_step, full_wins, 0, a, fd) : 0 in
  wrc != 0 ? (0 - 1) : (
    let io = fdt_off_cli_io() in
    let trc = tail_len > 0 ? fdt_pread_all(a, fd, io, tail_len, tail_off) : 0 in
    trc != 0 ? (0 - 1) : (
      let full_blks = tail_len / 64 in
      let rem = tail_len - full_blks * 64 in
      let _fb = full_blks > 0 ? iterate(t13p_sha_blk_step, full_blks, 0, a, io) : 0 in
      let _z0 = t13p_zero(a, t13p_off_blk(), 128) in
      let _cp = rem > 0 ? t13p_copy(a, t13p_off_blk(), io + full_blks * 64, rem) : 0 in
      let _p = t13p_sb(a, t13p_off_blk() + rem, 128) in
      let bit_len = total_len * 8 in
      let pad_blks = rem < 56 ? 1 : 2 in
      let len_off = pad_blks == 1 ? 56 : 120 in
      let _lb0 = t13p_be32_set(a, t13p_off_blk() + len_off, bit_len >> 32) in
      let _lb1 = t13p_be32_set(a, t13p_off_blk() + len_off + 4, bit_len) in
      let _c0 = t13p_sha_compress(a, t13p_off_blk()) in
      let _c1 = pad_blks == 2 ? t13p_sha_compress(a, t13p_off_blk() + 64) : 0 in
      let _out = t13p_copy(a, out_off, t13p_off_h(), 32) in
      0
    )
  );

/// CLI server-side receive of one chunk, verifying per-chunk SHA-256 and streaming verified bytes to <out>.part.
effect(mmap, fs_rw) fn fdt_srv_cli_chunk_step(acc:int, i:int, a:int) -> int =
  let cfd = buf_u64(a, 4190208) in
  let pfd = buf_u64(a, 4190216) in
  let start_idx = buf_u64(a, 4190224) in
  let total_len = buf_u64(a, 4190232) in
  let chunk_sz = buf_u64(a, 4190240) in
  acc < 0 ? acc : (
    let idx = start_idx + i in
    let seq = 2 + i in
    let pt = fdt_off_cli_pt() in
    let k_c2s = buf_u64(a, fdt_off_cli_cfg() + 56) == 1 ? fdt_off_cli_k_c2s() : fdt_off_cli_key() in
    let rlen = (let _sp_4193360 = buf_set_u64(a, 4193360, pt) & 0 in fdt_recv_frame(a, cfd, k_c2s, 1, seq, 3)) in
    rlen < 40 ? (0 - 1) : (
      let got_idx = t13p_be32_get(a, pt + 0) in
      let clen = t13p_be32_get(a, pt + 4) in
      let off = idx * chunk_sz in
      let rem = total_len - off in
      let exp_clen = rem < chunk_sz ? rem : chunk_sz in
      (got_idx != idx || clen != exp_clen || rlen != (40 + clen)) ? (0 - 2) : (
        let _sd = t13p_sha256(a, pt + 40, clen, fdt_off_chk_got()) in
        let ok = t13p_ct_eq(a, pt + 8, fdt_off_chk_got(), 32) in
        ok != 1 ? (let _e = fdt_err_hash_mismatch() in (0 - 3)) : (
          let pw = fdt_pwrite_all(a, pfd, pt + 40, clen, off) in
          pw != 0 ? (let _e = fdt_err_write_fail() in (0 - 4)) : 0
        )
      )
    )
  );

/// Install SIG_IGN for SIGPIPE (signal 13) so abrupt client disconnects return EPIPE instead of exiting.
effect(mmap) fn fdt_ignore_sigpipe(a:int) -> int =
  let act = fdt_off_cli_sigact() in
  let _0 = t13p_le64_set(a, act + 0, 1) in
  let _1 = t13p_le64_set(a, act + 8, 0) in
  let _2 = t13p_le64_set(a, act + 16, 0) in
  let _3 = t13p_le64_set(a, act + 24, 0) in
  let _z = (_0 + _1 + _2 + _3) & 0 in
  sys_rt_sigaction(13, a + act + _z, 0, 8);

/// Handle one accepted client connection: optional ML-KEM-768 PQC handshake, resume, verify chunks & SHA-256, fsync, chmod 0600, atomic rename, always closing cfd.
effect(mmap, fs_ro, fs_rw, net) fn fdt_srv_handle_conn(a:int, cfd:int) -> int =
  let tv = fdt_off_cli_timeo() in
  let _t0 = t13p_le64_set(a, tv + 0, 30) in
  let _t1 = t13p_le64_set(a, tv + 8, 0) in
  let _rto = sys_setsockopt(cfd, 1, 20, a + tv + ((_t0 + _t1) & 0), 16) in
  let _sto = sys_setsockopt(cfd, 1, 21, a + tv + (_rto & 0), 16) in
  let cfg = fdt_off_cli_cfg() + (_sto & 0) in
  let pqc = buf_u64(a, cfg + 56) in
  let k_c2s = pqc == 1 ? fdt_off_cli_k_c2s() : fdt_off_cli_key() in
  let k_s2c = pqc == 1 ? fdt_off_cli_k_s2c() : fdt_off_cli_key() in
  let hrc = pqc == 1 ? fdt_pqc_server_handshake(a, cfd, fdt_off_cli_key(), k_c2s, k_s2c) : 0 in
  hrc != 0 ? (let _cl = sys_close(cfd) in 1) : (
    let pt = fdt_off_cli_pt() in
    let hlen = (let _sp_4193360 = buf_set_u64(a, 4193360, pt) & 0 in fdt_recv_frame(a, cfd, k_c2s, 1, 0, 1)) in
    hlen != 52 ? (let _cl = sys_close(cfd) in 1) : (
      let mg = t13p_be32_get(a, pt + 0) in
      let tlen = t13p_be32_get(a, pt + 4) in
      let csz = t13p_be32_get(a, pt + 8) in
      let nchk = t13p_be32_get(a, pt + 12) in
      let exp_nchk = tlen == 0 ? 0 : (tlen + csz - 1) / csz in
      (tlen < 0 || tlen > fdt_cli_max_file()) ? (let _e = fdt_err_file_too_large() in let _cl = sys_close(cfd) in 1) :
      (csz < 1 || csz > fdt_cli_max_chunk()) ? (let _e = fdt_err_chunk_size() in let _cl = sys_close(cfd) in 1) :
      (mg != 1178883121 || nchk != exp_nchk) ? (let _cl = sys_close(cfd) in 1) : (
        let _cp = t13p_copy(a, fdt_off_cli_dig(), pt + 16, 32) in
        let pfd = sys_openat(0 - 100, a + fdt_off_path_part(), 655426, 384) in
        pfd < 0 ? (let _e = fdt_err_open_fail() in let _cl = sys_close(cfd) in 1) : (
          let pg = fdt_fd_size(a, pfd) in
          let full_chk = pg > 0 ? (pg / csz) : 0 in
          let rfrom = full_chk > nchk ? 0 : full_chk in
          let rbytes = rfrom * csz in
          let _tr = sys_ftruncate(pfd, rbytes) in
          let _ar = t13p_be32_set(a, pt + 0, rfrom) in
          let src = (let _sp_4193336 = buf_set_u64(a, 4193336, pt) & 0 in let _sp_4193344 = buf_set_u64(a, 4193344, 4) & 0 in let _sp_4193352 = buf_set_u64(a, 4193352, 0) & 0 in fdt_send_frame(a, cfd, k_s2c, 2, 0, 2)) in
          src != 0 ? (let _c0 = sys_close(pfd) in let _c1 = sys_close(cfd) in 1) : (
            let left = nchk - rfrom in
            let _x0 = buf_set_u64(a, 4190208, cfd) in
            let _x1 = buf_set_u64(a, 4190216, pfd) in
            let _x2 = buf_set_u64(a, 4190224, rfrom) in
            let _x3 = buf_set_u64(a, 4190232, tlen) in
            let _x4 = buf_set_u64(a, 4190240, csz) in
            let crc = left <= 0 ? 0 : iterate(fdt_srv_cli_chunk_step, left, 0, a) in
            crc != 0 ? (let _fs = sys_fsync(pfd) in let _c0 = sys_close(pfd) in let _c1 = sys_close(cfd) in 1) : (
              let flen = (let _sp_4193360 = buf_set_u64(a, 4193360, pt) & 0 in fdt_recv_frame(a, cfd, k_c2s, 1, 2 + left, 4)) in
              flen != 32 ? (let _c0 = sys_close(pfd) in let _c1 = sys_close(cfd) in 1) : (
                let fin_ok = t13p_ct_eq(a, pt, fdt_off_cli_dig(), 32) in
                let hrc2 = fdt_sha256_file(a, pfd, tlen, fdt_off_chk_got()) in
                let b_ok = hrc2 == 0 ? t13p_ct_eq(a, fdt_off_cli_dig(), fdt_off_chk_got(), 32) : 0 in
                (fin_ok != 1 || b_ok != 1) ? (let _c0 = sys_close(pfd) in let _c1 = sys_close(cfd) in 1) : (
                  let _fs = sys_fsync(pfd) in
                  let _fm = sys_fchmod(pfd, 384) in
                  let _c0 = sys_close(pfd) in
                  let rn = sys_rename(a + fdt_off_path_part(), a + fdt_off_path_out()) in
                  rn != 0 ? (let _c1 = sys_close(cfd) in 1) : (
                    let _o0 = t13p_be32_set(a, pt + 0, 0) in
                    let _o1 = t13p_be32_set(a, pt + 4, tlen) in
                    let _sc = (let _sp_4193336 = buf_set_u64(a, 4193336, pt) & 0 in let _sp_4193344 = buf_set_u64(a, 4193344, 8) & 0 in let _sp_4193352 = buf_set_u64(a, 4193352, 0) & 0 in fdt_send_frame(a, cfd, k_s2c, 2, 1, 5)) in
                    let _c1 = sys_close(cfd) in
                    let _pr = fdt_print_recv_ok(a, tlen, rfrom, fdt_off_cli_dig()) in
                    0
                  )
                )
              )
            )
          )
        )
      )
    )
  );

/// Accept and handle one incoming connection on lfd; returns 0=ok, 1=reject/error, 2=accept_timeout.
effect(mmap, fs_ro, fs_rw, net) fn fdt_srv_handle_one(a:int, lfd:int) -> int =
  let cfd = fdt_accept_cli(a, lfd) in
  cfd < 0 ? 2 : fdt_srv_handle_conn(a, cfd);

/// Execute one accept-and-handle step in persistent --serve loop; ignores idle timeouts and per-connection errors.
effect(mmap, fs_ro, fs_rw, net) fn fdt_serve_step(acc:int, i:int, a:int, lfd:int, max_conns:int) -> int =
  (max_conns > 0 && acc >= max_conns) ? acc : (
    let rc = fdt_srv_handle_one(a, lfd) in
    rc == 2 ? acc : (acc + 1)
  );

/// Outer infinite-horizon batch step for persistent --serve loop with O(1) stack.
effect(mmap, fs_ro, fs_rw, net) fn fdt_serve_outer_step(acc:int, i:int, a:int, lfd:int) -> int =
  acc + iterate(fdt_serve_step, 1000000, 0, a, lfd, 0);

/// Run persistent multi-connection accept loop until max_conns handled (if > 0) or SIGTERM/SIGINT.
effect(mmap, fs_ro, fs_rw, net) fn fdt_serve_loop(a:int, lfd:int, max_conns:int) -> int =
  let _sp = fdt_ignore_sigpipe(a) in
  max_conns > 0 ? (
    let done = iterate(fdt_serve_step, max_conns * 4 + 16, 0, a, lfd, max_conns) in
    done >= max_conns ? 0 : 1
  ) : (
    let _inf = iterate(fdt_serve_outer_step, 1000000, 0, a, lfd) in
    0
  );

/// Shared listener setup for --listen (persistent=0, single-shot) and --serve (persistent=1, multi-connection loop).
effect(mmap, fs_ro, fs_rw, net) fn fdt_cmd_listen_mode(a:int, persistent:int) -> int =
  let cfg = fdt_off_cli_cfg() in
  let port = buf_u64(a, cfg + 8) in
  let ip = buf_u64(a, cfg + 64) in
  let has_out = buf_u64(a, cfg + 40) in
  let has_tok = buf_u64(a, cfg + 48) in
  let max_conns = buf_u64(a, cfg + 72) in
  (port <= 0 || port > 65535 || has_out == 0 || has_tok == 0) ? 1 : (
    let krc = fdt_load_cli_key(a) in
    krc != 0 ? 1 : (
      let prc = fdt_make_part_path(a, fdt_off_path_part(), fdt_off_path_out()) in
      prc != 0 ? 1 : (
        let lfd = fdt_listen_ipv4(a, ip, port) in
        lfd < 0 ? 1 : (
          persistent == 1 ? (
            let src = fdt_serve_loop(a, lfd, max_conns) in
            let _cl_l = sys_close(lfd) in
            src
          ) : (
            let cfd = fdt_accept_cli(a, lfd) in
            let _cl_l = sys_close(lfd) in
            cfd < 0 ? 1 : fdt_srv_handle_conn(a, cfd)
          )
        )
      )
    )
  );

/// CLI server command (--listen): single-shot accept listener (backward compatibility).
effect(mmap, fs_ro, fs_rw, net) fn fdt_cmd_listen(a:int) -> int = fdt_cmd_listen_mode(a, 0);

/// CLI server command (--serve): persistent multi-connection accept loop until SIGTERM/SIGINT or --max-conns.
effect(mmap, fs_ro, fs_rw, net) fn fdt_cmd_serve(a:int) -> int = fdt_cmd_listen_mode(a, 1);

/// CLI client-side send of one streamed chunk from fd via sys_pread64 with per-chunk SHA-256.
effect(mmap, fs_ro) fn fdt_cli_file_chunk_step(acc:int, i:int, a:int) -> int =
  let fd = buf_u64(a, 4190208) in
  let cfd = buf_u64(a, 4190216) in
  let start_idx = buf_u64(a, 4190224) in
  let total_len = buf_u64(a, 4190232) in
  let chunk_sz = buf_u64(a, 4190240) in
  acc != 0 ? acc : (
    let idx = start_idx + i in
    let off = idx * chunk_sz in
    let rem = total_len - off in
    let clen = rem < chunk_sz ? rem : chunk_sz in
    let pt = fdt_off_cli_pt() in
    let pr = fdt_pread_all(a, fd, pt + 40, clen, off) in
    pr != 0 ? (let _e = fdt_err_read_fail() in (0 - 1)) : (
      let _0 = t13p_be32_set(a, pt + 0, idx) in
      let _1 = t13p_be32_set(a, pt + 4, clen) in
      let _2 = t13p_sha256(a, pt + 40, clen, pt + 8) in
      let k_c2s = buf_u64(a, fdt_off_cli_cfg() + 56) == 1 ? fdt_off_cli_k_c2s() : fdt_off_cli_key() in
      (let _sp_4193336 = buf_set_u64(a, 4193336, pt) & 0 in let _sp_4193344 = buf_set_u64(a, 4193344, 40 + clen) & 0 in let _sp_4193352 = buf_set_u64(a, 4193352, 0) & 0 in fdt_send_frame(a, cfd, k_c2s, 1, 2 + i, 3))
    )
  );

/// CLI client command (--send): stream --file, compute SHA-256, connect to --host:--port, send remaining chunks, wait for verified FT_OK.
effect(mmap, fs_ro, net) fn fdt_cmd_send(a:int) -> int =
  let cfg = fdt_off_cli_cfg() in
  let port = buf_u64(a, cfg + 8) in
  let ip = buf_u64(a, cfg + 16) in
  let csz = buf_u64(a, cfg + 24) in
  let has_file = buf_u64(a, cfg + 32) in
  let has_tok = buf_u64(a, cfg + 48) in
  (csz < 1 || csz > fdt_cli_max_chunk()) ? (let _e = fdt_err_chunk_size() in 1) :
  (port <= 0 || port > 65535 || has_file == 0 || has_tok == 0) ? 1 : (
    let krc = fdt_load_cli_key(a) in
    krc != 0 ? 1 : (
      let ffd = sys_openat(0 - 100, a + fdt_off_path_file(), 655360, 0) in
      ffd < 0 ? (let _e = fdt_err_open_fail() in 1) : (
        let tlen = fdt_fd_size(a, ffd) in
        tlen < 0 ? (let _e = fdt_err_read_fail() in let _cf = sys_close(ffd) in 1) :
        tlen > fdt_cli_max_file() ? (let _e = fdt_err_file_too_large() in let _cf = sys_close(ffd) in 1) : (
          let nchk = tlen == 0 ? 0 : (tlen + csz - 1) / csz in
          let hrc = fdt_sha256_file(a, ffd, tlen, fdt_off_cli_dig()) in
          hrc != 0 ? (let _e = fdt_err_read_fail() in let _cf = sys_close(ffd) in 1) : (
            let cfd = fdt_nb_connect_ipv4(a, ip, port) in
            cfd < 0 ? (let _cf = sys_close(ffd) in 1) : (
              let pqc = buf_u64(a, cfg + 56) in
              let k_c2s = pqc == 1 ? fdt_off_cli_k_c2s() : fdt_off_cli_key() in
              let k_s2c = pqc == 1 ? fdt_off_cli_k_s2c() : fdt_off_cli_key() in
              let hrc2 = pqc == 1 ? fdt_pqc_client_handshake(a, cfd, fdt_off_cli_key(), k_c2s, k_s2c) : 0 in
              hrc2 != 0 ? (let _cl = sys_close(cfd) in let _cf = sys_close(ffd) in 1) : (
                let pt = fdt_off_cli_pt() in
                let _m = t13p_be32_set(a, pt + 0, 1178883121) in
                let _t = t13p_be32_set(a, pt + 4, tlen) in
                let _c = t13p_be32_set(a, pt + 8, csz) in
                let _n = t13p_be32_set(a, pt + 12, nchk) in
                let _d = t13p_copy(a, pt + 16, fdt_off_cli_dig(), 32) in
                let _r = t13p_be32_set(a, pt + 48, 0) in
                let hs = (let _sp_4193336 = buf_set_u64(a, 4193336, pt) & 0 in let _sp_4193344 = buf_set_u64(a, 4193344, 52) & 0 in let _sp_4193352 = buf_set_u64(a, 4193352, 0) & 0 in fdt_send_frame(a, cfd, k_c2s, 1, 0, 1)) in
                hs != 0 ? (let _cl = sys_close(cfd) in let _cf = sys_close(ffd) in 1) : (
                  let alen = (let _sp_4193360 = buf_set_u64(a, 4193360, pt) & 0 in fdt_recv_frame(a, cfd, k_s2c, 2, 0, 2)) in
                  alen != 4 ? (let _cl = sys_close(cfd) in let _cf = sys_close(ffd) in 1) : (
                    let rfrom = t13p_be32_get(a, pt + 0) in
                    (rfrom < 0 || rfrom > nchk) ? (let _cl = sys_close(cfd) in let _cf = sys_close(ffd) in 1) : (
                      let left = nchk - rfrom in
                      let _x0 = buf_set_u64(a, 4190208, ffd) in
                      let _x1 = buf_set_u64(a, 4190216, cfd) in
                      let _x2 = buf_set_u64(a, 4190224, rfrom) in
                      let _x3 = buf_set_u64(a, 4190232, tlen) in
                      let _x4 = buf_set_u64(a, 4190240, csz) in
                      let src = left <= 0 ? 0 : iterate(fdt_cli_file_chunk_step, left, 0, a) in
                      let _cf = sys_close(ffd) in
                      src != 0 ? (let _cl = sys_close(cfd) in 1) : (
                        let _fc = t13p_copy(a, pt, fdt_off_cli_dig(), 32) in
                        let fsc = (let _sp_4193336 = buf_set_u64(a, 4193336, pt) & 0 in let _sp_4193344 = buf_set_u64(a, 4193344, 32) & 0 in let _sp_4193352 = buf_set_u64(a, 4193352, 0) & 0 in fdt_send_frame(a, cfd, k_c2s, 1, 2 + left, 4)) in
                        fsc != 0 ? (let _cl = sys_close(cfd) in 1) : (
                          let olen = (let _sp_4193360 = buf_set_u64(a, 4193360, pt) & 0 in fdt_recv_frame(a, cfd, k_s2c, 2, 1, 5)) in
                          let _cl = sys_close(cfd) in
                          (olen == 8 && t13p_be32_get(a, pt + 0) == 0 && t13p_be32_get(a, pt + 4) == tlen) ? (
                            let _pr = fdt_print_send_ok(a, tlen, rfrom) in
                            0
                          ) : 1
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

/// Parse one argv token step into fdt_off_cli_cfg() and path buffers.
effect(mmap) fn fdt_parse_args_step(acc:int, i:int, a:int, argc:int) -> int =
  let cfg = fdt_off_cli_cfg() in
  acc < 0 ? acc : (
    acc > 0 ? (acc - 1) : (
      let idx = 1 + i in
      idx >= argc ? 0 : (
        let alen = fdt_copy_cstr(a, fdt_off_cli_arg(), cli_argv_ptr(idx), 500) in
        alen < 0 ? (0 - 1) : (
          fdt_cstr_eq(a, fdt_off_cli_arg(), "--selftest", 16) == 1 ? (
            let _m = buf_set_u64(a, cfg + 0, 1) & 0 in 0
          ) : fdt_cstr_eq(a, fdt_off_cli_arg(), "--listen", 16) == 1 ? (
            let _m = buf_set_u64(a, cfg + 0, 2) & 0 in 0
          ) : fdt_cstr_eq(a, fdt_off_cli_arg(), "--serve", 16) == 1 ? (
            let _m = buf_set_u64(a, cfg + 0, 4) & 0 in 0
          ) : fdt_cstr_eq(a, fdt_off_cli_arg(), "--max-conns", 16) == 1 ? (
            (idx + 1 >= argc) ? (0 - 1) : (
              let r = fdt_copy_cstr(a, fdt_off_cli_arg(), cli_argv_ptr(idx + 1), 32) in
              let mv = fdt_parse_int(a, fdt_off_cli_arg()) in
              (r <= 0 || mv < 1) ? (0 - 1) : (let _mc = buf_set_u64(a, cfg + 72, mv) & 0 in 1)
            )
          ) : fdt_cstr_eq(a, fdt_off_cli_arg(), "--send", 16) == 1 ? (
            let _m = buf_set_u64(a, cfg + 0, 3) & 0 in 0
          ) : fdt_cstr_eq(a, fdt_off_cli_arg(), "--pqc-handshake", 20) == 1 ? (
            let _m = buf_set_u64(a, cfg + 56, 1) & 0 in 0
          ) : fdt_cstr_eq(a, fdt_off_cli_arg(), "--file", 16) == 1 ? (
            (idx + 1 >= argc) ? (0 - 1) : (
              let r = fdt_copy_cstr(a, fdt_off_path_file(), cli_argv_ptr(idx + 1), 500) in
              r <= 0 ? (0 - 1) : (let _h = buf_set_u64(a, cfg + 32, 1) & 0 in 1)
            )
          ) : fdt_cstr_eq(a, fdt_off_cli_arg(), "--out", 16) == 1 ? (
            (idx + 1 >= argc) ? (0 - 1) : (
              let r = fdt_copy_cstr(a, fdt_off_path_out(), cli_argv_ptr(idx + 1), 500) in
              r <= 0 ? (0 - 1) : (let _h = buf_set_u64(a, cfg + 40, 1) & 0 in 1)
            )
          ) : fdt_cstr_eq(a, fdt_off_cli_arg(), "--token-file", 16) == 1 ? (
            (idx + 1 >= argc) ? (0 - 1) : (
              let r = fdt_copy_cstr(a, fdt_off_path_tok(), cli_argv_ptr(idx + 1), 500) in
              r <= 0 ? (0 - 1) : (let _h = buf_set_u64(a, cfg + 48, 1) & 0 in 1)
            )
          ) : fdt_cstr_eq(a, fdt_off_cli_arg(), "--port", 16) == 1 ? (
            (idx + 1 >= argc) ? (0 - 1) : (
              let r = fdt_copy_cstr(a, fdt_off_cli_arg(), cli_argv_ptr(idx + 1), 32) in
              let pv = fdt_parse_int(a, fdt_off_cli_arg()) in
              (r <= 0 || pv <= 0 || pv > 65535) ? (0 - 1) : (let _p = buf_set_u64(a, cfg + 8, pv) & 0 in 1)
            )
          ) : fdt_cstr_eq(a, fdt_off_cli_arg(), "--host", 16) == 1 ? (
            (idx + 1 >= argc) ? (0 - 1) : (
              let r = fdt_copy_cstr(a, fdt_off_cli_arg(), cli_argv_ptr(idx + 1), 32) in
              let ipv = fdt_parse_ipv4(a, fdt_off_cli_arg()) in
              (r <= 0 || ipv < 0) ? (0 - 1) : (let _ip = buf_set_u64(a, cfg + 16, ipv) & 0 in 1)
            )
          ) : fdt_cstr_eq(a, fdt_off_cli_arg(), "--bind", 16) == 1 ? (
            (idx + 1 >= argc) ? (0 - 1) : (
              let r = fdt_copy_cstr(a, fdt_off_cli_arg(), cli_argv_ptr(idx + 1), 32) in
              let ipv = fdt_parse_ipv4(a, fdt_off_cli_arg()) in
              (r <= 0 || ipv < 0) ? (0 - 1) : (let _ip = buf_set_u64(a, cfg + 64, ipv) & 0 in 1)
            )
          ) : fdt_cstr_eq(a, fdt_off_cli_arg(), "--chunk-size", 16) == 1 ? (
            (idx + 1 >= argc) ? (0 - 1) : (
              let r = fdt_copy_cstr(a, fdt_off_cli_arg(), cli_argv_ptr(idx + 1), 32) in
              let cv = fdt_parse_int(a, fdt_off_cli_arg()) in
              (r <= 0 || cv < 1 || cv > fdt_cli_max_chunk()) ? (let _e = fdt_err_chunk_size() in (0 - 1)) : (let _c = buf_set_u64(a, cfg + 24, cv) & 0 in 1)
            )
          ) : (0 - 1)
        )
      )
    )
  );

/// Entry point: allocate single 4 MiB anonymous mmap arena and dispatch --selftest, --listen, --serve, or --send.
effect(mmap, fs_ro, fs_rw, net) fn main() -> int =
  let a = sys_mmap_rw(4194304) in
  a < 0 ? 1 : (
    let ac = cli_argc() in
    ac < 2 ? fdt_selftest(a) : (
      let cfg = fdt_off_cli_cfg() in
      let _0 = buf_set_u64(a, cfg + 0, 0) & 0 in
      let _1 = buf_set_u64(a, cfg + 8, 0) & 0 in
      let _2 = buf_set_u64(a, cfg + 16, 2130706433) & 0 in
      let _3 = buf_set_u64(a, cfg + 24, 32768) & 0 in
      let _4 = buf_set_u64(a, cfg + 32, 0) & 0 in
      let _5 = buf_set_u64(a, cfg + 40, 0) & 0 in
      let _6 = buf_set_u64(a, cfg + 48, 0) & 0 in
      let _7 = buf_set_u64(a, cfg + 56, 0) & 0 in
      let _8 = buf_set_u64(a, cfg + 64, 2130706433) & 0 in
      let _9 = buf_set_u64(a, cfg + 72, 0) & 0 in
      let prc = iterate(fdt_parse_args_step, ac - 1, 0, a, ac) in
      prc < 0 ? (
        let _u = sys_write(2, "Usage: gs_fed_transport [--selftest | --listen|--serve --out <p> --token-file <t> --port <n> [--bind <ip>] [--max-conns <n>] [--pqc-handshake] | --send --file <p> --token-file <t> --port <n> [--host <ip>] [--chunk-size <n>] [--pqc-handshake]]\n", 243) in
        1
      ) : (
        let mode = buf_u64(a, cfg + 0) in
        mode == 1 ? fdt_selftest(a) :
        mode == 2 ? fdt_cmd_listen(a) :
        mode == 4 ? fdt_cmd_serve(a) :
        mode == 3 ? fdt_cmd_send(a) : (
          let _u = sys_write(2, "Usage: gs_fed_transport [--selftest | --listen|--serve --out <p> --token-file <t> --port <n> [--bind <ip>] [--max-conns <n>] [--pqc-handshake] | --send --file <p> --token-file <t> --port <n> [--host <ip>] [--chunk-size <n>] [--pqc-handshake]]\n", 243) in
          1
        )
      )
    )
  );
