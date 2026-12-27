import "gs_pqc_keccak_lib.gs"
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

/// Read unsigned byte at offset from buffer ((b:int, o:int) -> int, effect(mmap)).
effect(mmap) fn km_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Write low 8 bits of byte value into buffer at offset ((b:int, o:int, v:int) -> int, effect(mmap)).
effect(mmap) fn km_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Read 16-bit integer from buffer at byte offset ((b:int, o:int) -> int, effect(mmap)).
effect(mmap) fn km_get16(b:int, o:int) -> int =
  let r = o & 7 in
  r <= 6 ? ((buf_u64(b, o & -8) >> (r << 3)) & 65535) :
  ((km_u8(b, o)) | (km_u8(b, o + 1) << 8));

/// Write 16-bit integer into buffer at byte offset ((b:int, o:int, v:int) -> int, effect(mmap)).
effect(mmap) fn km_put16(b:int, o:int, v:int) -> int =
  let r = o & 7 in
  r <= 6 ? (
    let a = o & -8 in
    let sh = r << 3 in
    let mask = 65535 << sh in
    buf_set_u64(b, a, (buf_u64(b, a) & (mask ^ -1)) | ((v & 65535) << sh)) & 0
  ) : (
    let _0 = km_sb(b, o, v & 255) in
    let _1 = km_sb(b, o + 1, (v >> 8) & 255) in
    (_0 + _1) & 0
  );

/// Read unaligned 32-bit little-endian word from buffer ((b:int, o:int) -> int, effect(mmap)).
effect(mmap) fn km_get32(b:int, o:int) -> int =
  (buf_u64(b, o & -8) >> ((o & 7) << 3)) & 4294967295;

/// Write 64-bit integer into buffer at byte offset ((b:int, o:int, lo:int, hi:int) -> int, effect(mmap)).
effect(mmap) fn km_put64(b:int, o:int, lo:int, hi:int) -> int =
  (pk_put32_u64(b, o, lo) + pk_put32_u64(b, o + 4, hi)) & 0;


/// Iteration step helper `km_zero_step` (km zero step) for ML-KEM-1024 gate (acc:int, i:int, ptr:int) -> int (effect(mmap)); calls km_sb.
effect(mmap) fn km_zero_step(acc:int, i:int, ptr:int) -> int =
  let _z = km_sb(ptr, i, 0) in
  acc + (_z & 0);


// ---- Streaming FIPS 202 Sponge ----
/// ML-KEM-1024 gate helper `mk_sp_reset` (mk sp reset) (b:int, rate:int) -> int (effect(mmap)); calls pk_zero_state_u64, pk_put32_u64.
effect(mmap) fn mk_sp_reset(b:int, rate:int) -> int =
  let z0 = pk_zero_state_u64(b) in
  let _r = pk_put32_u64(b, 1360, rate) in
  let _p = pk_put32_u64(b, 1364, 0) in
  (z0 + _r + _p) & 0;

/// ML-KEM-1024 gate helper `mk_sp_absorb_byte` (mk sp absorb byte) (b:int, v:int) -> int (effect(mmap)); calls km_get32, km_sb, km_u8, keccak_f1600.
effect(mmap) fn mk_sp_absorb_byte(b:int, v:int) -> int =
  let rate = km_get32(b, 1360) in
  let pos = km_get32(b, 1364) in
  let _x = km_sb(b, pos, km_u8(b, pos) ^ (v & 255)) in
  let np = pos + 1 in
  np == rate ? (let _f = keccak_f1600(b) in pk_put32_u64(b, 1364, 0)) : pk_put32_u64(b, 1364, np);

/// Iteration step helper `mk_sp_absorb_step` (mk sp absorb step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls km_get32, mk_sp_absorb_byte, km_u8.
effect(mmap) fn mk_sp_absorb_step(acc:int, i:int, b:int) -> int =
  let src = km_get32(b, 1368) in
  let _a = mk_sp_absorb_byte(b, km_u8(b, src + i)) in
  acc + (_a & 0);

/// Iteration step helper `km_xor_blk72_step` (km xor blk72 step) for ML-KEM-1024 gate (acc:int, blk:int, b:int) -> int (effect(mmap)); calls km_get32, pk64_put_u64, keccak_f1600.
effect(mmap) fn km_xor_blk72_step(acc:int, blk:int, b:int) -> int =
  let src = b + km_get32(b, 1368) + blk * 72 in
  let _0 = pk64_put_u64(b, 0,  buf_u64(b, 0)  ^ buf_u64(src, 0)) in
  let _1 = pk64_put_u64(b, 8,  buf_u64(b, 8)  ^ buf_u64(src, 8)) in
  let _2 = pk64_put_u64(b, 16, buf_u64(b, 16) ^ buf_u64(src, 16)) in
  let _3 = pk64_put_u64(b, 24, buf_u64(b, 24) ^ buf_u64(src, 24)) in
  let _4 = pk64_put_u64(b, 32, buf_u64(b, 32) ^ buf_u64(src, 32)) in
  let _5 = pk64_put_u64(b, 40, buf_u64(b, 40) ^ buf_u64(src, 40)) in
  let _6 = pk64_put_u64(b, 48, buf_u64(b, 48) ^ buf_u64(src, 48)) in
  let _7 = pk64_put_u64(b, 56, buf_u64(b, 56) ^ buf_u64(src, 56)) in
  let _8 = pk64_put_u64(b, 64, buf_u64(b, 64) ^ buf_u64(src, 64)) in
  let _f = keccak_f1600(b + ((_0+_1+_2+_3+_4+_5+_6+_7+_8) & 0)) in
  acc + (_f & 0);

/// Iteration step helper `km_xor_blk136_step` (km xor blk136 step) for ML-KEM-1024 gate (acc:int, blk:int, b:int) -> int (effect(mmap)); calls km_get32, pk64_put_u64.
effect(mmap) fn km_xor_blk136_step(acc:int, blk:int, b:int) -> int =
  let src = b + km_get32(b, 1368) + blk * 136 in
  let _0  = pk64_put_u64(b, 0,   buf_u64(b, 0)   ^ buf_u64(src, 0)) in
  let _1  = pk64_put_u64(b, 8,   buf_u64(b, 8)   ^ buf_u64(src, 8)) in
  let _2  = pk64_put_u64(b, 16,  buf_u64(b, 16)  ^ buf_u64(src, 16)) in
  let _3  = pk64_put_u64(b, 24,  buf_u64(b, 24)  ^ buf_u64(src, 24)) in
  let _4  = pk64_put_u64(b, 32,  buf_u64(b, 32)  ^ buf_u64(src, 32)) in
  let _5  = pk64_put_u64(b, 40,  buf_u64(b, 40)  ^ buf_u64(src, 40)) in
  let _6  = pk64_put_u64(b, 48,  buf_u64(b, 48)  ^ buf_u64(src, 48)) in
  let _7  = pk64_put_u64(b, 56,  buf_u64(b, 56)  ^ buf_u64(src, 56)) in
  let _8  = pk64_put_u64(b, 64,  buf_u64(b, 64)  ^ buf_u64(src, 64)) in
  let _9  = pk64_put_u64(b, 72,  buf_u64(b, 72)  ^ buf_u64(src, 72)) in
  let _10 = pk64_put_u64(b, 80,  buf_u64(b, 80)  ^ buf_u64(src, 80)) in
  let _11 = pk64_put_u64(b, 88,  buf_u64(b, 88)  ^ buf_u64(src, 88)) in
  let _12 = pk64_put_u64(b, 96,  buf_u64(b, 96)  ^ buf_u64(src, 96)) in
  let _13 = pk64_put_u64(b, 104, buf_u64(b, 104) ^ buf_u64(src, 104)) in
  let _14 = pk64_put_u64(b, 112, buf_u64(b, 112) ^ buf_u64(src, 112)) in
  let _15 = pk64_put_u64(b, 120, buf_u64(b, 120) ^ buf_u64(src, 120)) in
  let _16 = pk64_put_u64(b, 128, buf_u64(b, 128) ^ buf_u64(src, 128)) in
  let _f = keccak_f1600(b + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16) & 0)) in
  acc + (_f & 0);

/// Iteration step helper `mk_sp_abs_q_step` (mk sp abs q step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls pk64_put_u64.
effect(mmap) fn mk_sp_abs_q_step(acc:int, i:int, b:int) -> int =
  let src = acc & 131071 in
  let pos = (acc >> 17) & 255 in
  let _x = pk64_put_u64(b, pos + i * 8, buf_u64(b, pos + i * 8) ^ buf_u64(b, src + i * 8)) in
  acc + _x;

/// ML-KEM-1024 gate helper `sp_absorb_slice` (sp absorb slice) (b:int, src_off:int, len:int) -> int (effect(mmap)); calls km_get32, pk_put32_u64.
effect(mmap) fn sp_absorb_slice(b:int, src_off:int, len:int) -> int =
  let rate = km_get32(b, 1360) in
  let pos = km_get32(b, 1364) in
  ((pos & 7) == 0 && (len & 7) == 0 && pos + len < rate) ? (
    let _r = iterate(mk_sp_abs_q_step, len >> 3, src_off | (pos << 17), b) in
    pk_put32_u64(b, 1364, pos + len) + (_r & 0)
  ) : (
    let _s = pk_put32_u64(b, 1368, src_off) in
    (pos == 0 && len >= 72 && rate == 72) ? (
      let full = len / 72 in
      let rem = len - full * 72 in
      let _bf = iterate(km_xor_blk72_step, full, _s & 0, b) in
      let _s2 = pk_put32_u64(b, 1368, src_off + full * 72) in
      rem > 0 ? iterate(mk_sp_absorb_step, rem, (_bf + _s2) & 0, b) : ((_bf + _s2) & 0)
    ) : (pos == 0 && len >= 136 && rate == 136) ? (
      let full = len / 136 in
      let rem = len - full * 136 in
      let _bf = iterate(km_xor_blk136_step, full, _s & 0, b) in
      let _s2 = pk_put32_u64(b, 1368, src_off + full * 136) in
      rem > 0 ? iterate(mk_sp_absorb_step, rem, (_bf + _s2) & 0, b) : ((_bf + _s2) & 0)
    ) : iterate(mk_sp_absorb_step, len, _s & 0, b)
  );

/// ML-KEM-1024 gate helper `mk_sp_finalize` (mk sp finalize) (b:int, suffix:int) -> int (effect(mmap)); calls km_get32, km_sb, km_u8, keccak_f1600.
effect(mmap) fn mk_sp_finalize(b:int, suffix:int) -> int =
  let rate = km_get32(b, 1360) in
  let pos = km_get32(b, 1364) in
  let _p0 = km_sb(b, pos, km_u8(b, pos) ^ suffix) in
  let _p1 = km_sb(b, rate - 1, km_u8(b, rate - 1) ^ 128) in
  let _f = keccak_f1600(b) in
  let _r = pk_put32_u64(b, 1364, 0) in
  (_p0 + _p1 + _f + _r) & 0;

/// ML-KEM-1024 gate helper `sp_squeeze_byte` (sp squeeze byte) (b:int) -> int (effect(mmap)); calls km_get32, km_u8, keccak_f1600, pk_put32_u64.
effect(mmap) fn sp_squeeze_byte(b:int) -> int =
  let rate = km_get32(b, 1360) in
  let pos = km_get32(b, 1364) in
  let v = km_u8(b, pos) in
  let np = pos + 1 in
  let _u = np == rate ? (let _f = keccak_f1600(b) in pk_put32_u64(b, 1364, 0)) : pk_put32_u64(b, 1364, np) in
  (v + (_u & 0)) & 255;

/// Iteration step helper `mk_sp_squeeze_step` (mk sp squeeze step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls km_get32, km_sb, sp_squeeze_byte.
effect(mmap) fn mk_sp_squeeze_step(acc:int, i:int, b:int) -> int =
  let dst = km_get32(b, 1372) in
  let _s = km_sb(b, dst + i, sp_squeeze_byte(b)) in
  acc + (_s & 0);

/// Iteration step helper `mk_sp_sq_q_step` (mk sp sq q step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls pk64_put_u64.
effect(mmap) fn mk_sp_sq_q_step(acc:int, i:int, b:int) -> int =
  let dst = acc & 131071 in
  let pos = (acc >> 17) & 255 in
  let _x = pk64_put_u64(b, dst + i * 8, buf_u64(b, pos + i * 8)) in
  acc + _x;

/// Iteration step helper `mk_sp_sq_blk_step` (mk sp sq blk step) for ML-KEM-1024 gate (acc:int, blk:int, b:int) -> int (effect(mmap)); calls keccak_f1600.
effect(mmap) fn mk_sp_sq_blk_step(acc:int, blk:int, b:int) -> int =
  let dst = acc & 131071 in
  let words = (acc >> 17) & 31 in
  let off = dst + blk * words * 8 in
  let _r = iterate(mk_sp_sq_q_step, words, off, b) in
  let _f = keccak_f1600(b) in
  acc + ((_r + _f) & 0);

/// ML-KEM-1024 gate helper `sp_squeeze_slice` (sp squeeze slice) (b:int, dst_off:int, len:int) -> int (effect(mmap)); calls km_get32, pk_put32_u64.
effect(mmap) fn sp_squeeze_slice(b:int, dst_off:int, len:int) -> int =
  let rate = km_get32(b, 1360) in
  let pos = km_get32(b, 1364) in
  (pos == 0 && len >= rate && (rate & 7) == 0) ? (
    let full = len / rate in
    let rem = len - full * rate in
    let _b = iterate(mk_sp_sq_blk_step, full, dst_off | ((rate >> 3) << 17), b) in
    let roff = dst_off + full * rate in
    let rq = rem >> 3 in
    let _q = rq > 0 ? iterate(mk_sp_sq_q_step, rq, roff, b) : 0 in
    let _p = pk_put32_u64(b, 1364, rq * 8) in
    let _d = pk_put32_u64(b, 1372, roff + rq * 8) in
    let rt = rem - rq * 8 in
    let _t = rt > 0 ? iterate(mk_sp_squeeze_step, rt, (_p + _d) & 0, b) : 0 in
    (_b + _q + _p + _d + _t) & 0
  ) : (
    ((pos & 7) == 0 && (len & 7) == 0 && pos + len < rate) ? (
      let _r = iterate(mk_sp_sq_q_step, len >> 3, dst_off | (pos << 17), b) in
      pk_put32_u64(b, 1364, pos + len) + (_r & 0)
    ) : (
      let _d = pk_put32_u64(b, 1372, dst_off) in
      iterate(mk_sp_squeeze_step, len, _d & 0, b)
    )
  );

/// SHA3-256(src_off[0..len]) -> dst_off[0..32]
effect(mmap) fn sha3_256_slice(b:int, src_off:int, len:int, dst_off:int) -> int =
  let _0 = mk_sp_reset(b, 136) in
  let _1 = sp_absorb_slice(b, src_off, len) in
  let _2 = mk_sp_finalize(b, 6) in
  sp_squeeze_slice(b, dst_off, 32);

/// SHA3-512(src_off[0..len]) -> dst_off[0..64]
effect(mmap) fn sha3_512_slice(b:int, src_off:int, len:int, dst_off:int) -> int =
  let _0 = mk_sp_reset(b, 72) in
  let _1 = sp_absorb_slice(b, src_off, len) in
  let _2 = mk_sp_finalize(b, 6) in
  sp_squeeze_slice(b, dst_off, 64);

/// SHA3-512(a[0..len_a] || b[0..len_b]) -> dst_off[0..64]
effect(mmap) fn sha3_512_two(b:int, a_off:int, a_len:int, b_off:int, b_len:int, dst_off:int) -> int =
  let _0 = mk_sp_reset(b, 72) in
  let _1 = sp_absorb_slice(b, a_off, a_len) in
  let _2 = sp_absorb_slice(b, b_off, b_len) in
  let _3 = mk_sp_finalize(b, 6) in
  sp_squeeze_slice(b, dst_off, 64);

/// SHAKE256(a[0..a_len] || b[0..b_len]) -> dst_off[0..32]
effect(mmap) fn shake256_two_32(b:int, a_off:int, a_len:int, b_off:int, b_len:int, dst_off:int) -> int =
  let _0 = mk_sp_reset(b, 136) in
  let _1 = sp_absorb_slice(b, a_off, a_len) in
  let _2 = sp_absorb_slice(b, b_off, b_len) in
  let _3 = mk_sp_finalize(b, 31) in
  sp_squeeze_slice(b, dst_off, 32);

// ---- Helper byte copy / eq / mod q=3329 ----
/// Iteration step helper `km_copy_step` (km copy step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls km_get32, km_sb, km_u8.
effect(mmap) fn km_copy_step(acc:int, i:int, b:int) -> int =
  let src = km_get32(b, 1368) in
  let dst = km_get32(b, 1372) in
  let _s = km_sb(b, dst + i, km_u8(b, src + i)) in
  acc + (_s & 0);

/// ML-KEM-1024 gate helper `km_copy` (km copy) (b:int, src_off:int, dst_off:int, len:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn km_copy(b:int, src_off:int, dst_off:int, len:int) -> int =
  let _s = pk_put32_u64(b, 1368, src_off) in
  let _d = pk_put32_u64(b, 1372, dst_off) in
  iterate(km_copy_step, len, (_s + _d) & 0, b);

/// Iteration step helper `km_eq_step` (km eq step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls km_get32, km_u8.
effect(mmap) fn km_eq_step(acc:int, i:int, b:int) -> int =
  let src = km_get32(b, 1368) in
  let dst = km_get32(b, 1372) in
  acc | (km_u8(b, src + i) ^ km_u8(b, dst + i));

/// ML-KEM-1024 gate helper `km_eq` (km eq) (b:int, a_off:int, b_off:int, len:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn km_eq(b:int, a_off:int, b_off:int, len:int) -> int =
  let _s = pk_put32_u64(b, 1368, a_off) in
  let _d = pk_put32_u64(b, 1372, b_off) in
  iterate(km_eq_step, len, 0, b) == 0 ? 1 : 0;

/// ML-KEM-1024 gate helper `mk_mod_q` (mk mod q) (x:int) -> int (pure).
fn mk_mod_q(x:int) -> int =
  let r = x - (x / 3329) * 3329 in
  r < 0 ? r + 3329 : r;

/// ML-KEM-1024 gate helper `bitrev7` (bitrev7) (x:int) -> int (pure).
fn bitrev7(x:int) -> int =
  ((x & 1) << 6) | ((x & 2) << 4) | ((x & 4) << 2) | (x & 8) | ((x & 16) >> 2) | ((x & 32) >> 4) | ((x & 64) >> 6);

/// Iteration step helper `mk_pow_mod_step` (mk pow mod step) for ML-KEM-1024 gate (acc:int, bit:int, exp:int) -> int (pure); calls mk_mod_q.
fn mk_pow_mod_step(acc:int, bit:int, exp:int) -> int =
  let base = (acc >> 16) & 65535 in
  let res = acc & 65535 in
  let nres = ((exp >> bit) & 1) == 1 ? mk_mod_q(res * base) : res in
  let nbase = mk_mod_q(base * base) in
  (nbase << 16) | nres;

/// ML-KEM-1024 gate helper `mk_pow_mod_q` (mk pow mod q) (base:int, exp:int) -> int (pure); calls mk_mod_q.
fn mk_pow_mod_q(base:int, exp:int) -> int =
  iterate(mk_pow_mod_step, 10, (mk_mod_q(base) << 16) | 1, exp) & 65535;

/// Iteration step helper `km_init_zetas_step` (km init zetas step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls bitrev7, mk_pow_mod_q, pk_put32_u64.
effect(mmap) fn km_init_zetas_step(acc:int, i:int, b:int) -> int =
  let br = bitrev7(i) in
  let z = mk_pow_mod_q(17, br) in
  let g = mk_pow_mod_q(17, 2 * br + 1) in
  let _0 = pk_put32_u64(b, 1600 + i * 4, z) in
  let _1 = pk_put32_u64(b, 2112 + i * 4, g) in
  acc + ((_0 + _1) & 0);

/// ML-KEM-1024 gate helper `km_init_zetas` (km init zetas) (b:int) -> int (effect(mmap)).
effect(mmap) fn km_init_zetas(b:int) -> int =
  iterate(km_init_zetas_step, 128, 0, b);

/// ML-KEM-1024 gate helper `poly_get` (poly get) (b:int, poff:int, idx:int) -> int (effect(mmap)); calls km_get16.
effect(mmap) fn poly_get(b:int, poff:int, idx:int) -> int = km_get16(b, poff + idx * 2);

/// ML-KEM-1024 gate helper `poly_set` (poly set) (b:int, poff:int, idx:int, val:int) -> int (effect(mmap)); calls km_put16, mk_mod_q.
effect(mmap) fn poly_set(b:int, poff:int, idx:int, val:int) -> int = km_put16(b, poff + idx * 2, mk_mod_q(val));

// ---- Fast Barrett / branch-free reduction mod q = 3329 ----
/// ML-KEM-1024 gate helper `barrett_km` (barrett km) (x:int) -> int (pure).
fn barrett_km(x:int) -> int =
  let r = x - ((x * 20159) >> 26) * 3329 in
  r < 0 ? r + 3329 : r;

/// ML-KEM-1024 gate helper `sub_q_km` (sub q km) (x:int) -> int (pure).
fn sub_q_km(x:int) -> int = x >= 3329 ? x - 3329 : x;

// ---- NTT (FIPS 203 Algorithm 9, packed meta + 2x u64 butterflies) ----
/// Iteration step helper `mk_ntt_bfly2_step` (mk ntt bfly2 step) for ML-KEM-1024 gate (acc:int, p_off:int, b:int) -> int (effect(mmap)); calls barrett_km, sub_q_km.
effect(mmap) fn mk_ntt_bfly2_step(acc:int, p_off:int, b:int) -> int =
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

/// Iteration step helper `ntt_bfly4_step` (ntt bfly4 step) for ML-KEM-1024 gate (acc:int, p_off:int, b:int) -> int (effect(mmap)); calls barrett_km, sub_q_km.
effect(mmap) fn ntt_bfly4_step(acc:int, p_off:int, b:int) -> int =
  let poff = acc & 131071 in
  let start = (acc >> 17) & 255 in
  let len = (acc >> 25) & 255 in
  let zeta = (acc >> 33) & 4095 in
  let o0 = poff + (start + p_off * 4) * 2 in
  let o1 = o0 + len * 2 in
  let uw = buf_u64(b, o0) in
  let vw = buf_u64(b, o1) in
  let u0 = uw & 65535 in
  let u1 = (uw >> 16) & 65535 in
  let u2 = (uw >> 32) & 65535 in
  let u3 = (uw >> 48) & 65535 in
  let t0 = barrett_km(zeta * (vw & 65535)) in
  let t1 = barrett_km(zeta * ((vw >> 16) & 65535)) in
  let t2 = barrett_km(zeta * ((vw >> 32) & 65535)) in
  let t3 = barrett_km(zeta * ((vw >> 48) & 65535)) in
  let s0 = sub_q_km(u0 + t0) in
  let s1 = sub_q_km(u1 + t1) in
  let s2 = sub_q_km(u2 + t2) in
  let s3 = sub_q_km(u3 + t3) in
  let d0 = u0 < t0 ? u0 - t0 + 3329 : u0 - t0 in
  let d1 = u1 < t1 ? u1 - t1 + 3329 : u1 - t1 in
  let d2 = u2 < t2 ? u2 - t2 + 3329 : u2 - t2 in
  let d3 = u3 < t3 ? u3 - t3 + 3329 : u3 - t3 in
  let _0 = buf_set_u64(b, o0, s0 | (s1 << 16) | (s2 << 32) | (s3 << 48)) & 0 in
  let _1 = buf_set_u64(b, o1, d0 | (d1 << 16) | (d2 << 32) | (d3 << 48)) & 0 in
  acc + ((_0 + _1) & 0);

/// Iteration step helper `ntt_start_step` (ntt start step) for ML-KEM-1024 gate (acc:int, grp:int, b:int) -> int (effect(mmap)); calls km_get32.
effect(mmap) fn ntt_start_step(acc:int, grp:int, b:int) -> int =
  let poff = acc & 131071 in
  let len = (acc >> 17) & 255 in
  let k0 = (acc >> 25) & 255 in
  let zeta = km_get32(b, 1600 + (k0 + grp) * 4) in
  let meta = poff | ((grp * 2 * len) << 17) | (len << 25) | (zeta << 33) in
  let _r = len >= 4 ? iterate(ntt_bfly4_step, len >> 2, meta, b) : iterate(mk_ntt_bfly2_step, len >> 1, meta, b) in
  acc + (_r & 0);

/// ML-KEM-1024 gate helper `mk_poly_ntt` (mk poly ntt) (b:int, poff:int) -> int (effect(mmap)).
effect(mmap) fn mk_poly_ntt(b:int, poff:int) -> int =
  let _0 = iterate(ntt_start_step, 1,  poff | (128 << 17) | (1  << 25), b) in
  let _1 = iterate(ntt_start_step, 2,  poff | (64  << 17) | (2  << 25), b) in
  let _2 = iterate(ntt_start_step, 4,  poff | (32  << 17) | (4  << 25), b) in
  let _3 = iterate(ntt_start_step, 8,  poff | (16  << 17) | (8  << 25), b) in
  let _4 = iterate(ntt_start_step, 16, poff | (8   << 17) | (16 << 25), b) in
  let _5 = iterate(ntt_start_step, 32, poff | (4   << 17) | (32 << 25), b) in
  let _6 = iterate(ntt_start_step, 64, poff | (2   << 17) | (64 << 25), b) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0;

// ---- NTT^{-1} (FIPS 203 Algorithm 10, packed meta + 2x u64 butterflies) ----
/// Iteration step helper `mk_inv_bfly2_step` (mk inv bfly2 step) for ML-KEM-1024 gate (acc:int, p_off:int, b:int) -> int (effect(mmap)); calls sub_q_km, barrett_km.
effect(mmap) fn mk_inv_bfly2_step(acc:int, p_off:int, b:int) -> int =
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

/// Iteration step helper `inv_bfly4_step` (inv bfly4 step) for ML-KEM-1024 gate (acc:int, p_off:int, b:int) -> int (effect(mmap)); calls sub_q_km.
effect(mmap) fn inv_bfly4_step(acc:int, p_off:int, b:int) -> int =
  let poff = acc & 131071 in
  let start = (acc >> 17) & 255 in
  let len = (acc >> 25) & 255 in
  let zeta = (acc >> 33) & 4095 in
  let o0 = poff + (start + p_off * 4) * 2 in
  let o1 = o0 + len * 2 in
  let tw = buf_u64(b, o0) in
  let vw = buf_u64(b, o1) in
  let t0 = tw & 65535 in
  let t1 = (tw >> 16) & 65535 in
  let t2 = (tw >> 32) & 65535 in
  let t3 = (tw >> 48) & 65535 in
  let v0 = vw & 65535 in
  let v1 = (vw >> 16) & 65535 in
  let v2 = (vw >> 32) & 65535 in
  let v3 = (vw >> 48) & 65535 in
  let s0 = sub_q_km(t0 + v0) in
  let s1 = sub_q_km(t1 + v1) in
  let s2 = sub_q_km(t2 + v2) in
  let s3 = sub_q_km(t3 + v3) in
  let d0 = barrett_km(zeta * (v0 < t0 ? v0 - t0 + 3329 : v0 - t0)) in
  let d1 = barrett_km(zeta * (v1 < t1 ? v1 - t1 + 3329 : v1 - t1)) in
  let d2 = barrett_km(zeta * (v2 < t2 ? v2 - t2 + 3329 : v2 - t2)) in
  let d3 = barrett_km(zeta * (v3 < t3 ? v3 - t3 + 3329 : v3 - t3)) in
  let _0 = buf_set_u64(b, o0, s0 | (s1 << 16) | (s2 << 32) | (s3 << 48)) & 0 in
  let _1 = buf_set_u64(b, o1, d0 | (d1 << 16) | (d2 << 32) | (d3 << 48)) & 0 in
  acc + ((_0 + _1) & 0);

/// Iteration step helper `inv_start_step` (inv start step) for ML-KEM-1024 gate (acc:int, grp:int, b:int) -> int (effect(mmap)); calls km_get32.
effect(mmap) fn inv_start_step(acc:int, grp:int, b:int) -> int =
  let poff = acc & 131071 in
  let len = (acc >> 17) & 255 in
  let k0 = (acc >> 25) & 255 in
  let zeta = km_get32(b, 1600 + (k0 - grp) * 4) in
  let meta = poff | ((grp * 2 * len) << 17) | (len << 25) | (zeta << 33) in
  let _r = len >= 4 ? iterate(inv_bfly4_step, len >> 2, meta, b) : iterate(mk_inv_bfly2_step, len >> 1, meta, b) in
  acc + (_r & 0);

/// Iteration step helper `mk_inv_scale_step` (mk inv scale step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls barrett_km.
effect(mmap) fn mk_inv_scale_step(acc:int, i:int, b:int) -> int =
  let o = acc + i * 8 in
  let w = buf_u64(b, o) in
  let c0 = barrett_km((w & 65535) * 3303) in
  let c1 = barrett_km(((w >> 16) & 65535) * 3303) in
  let c2 = barrett_km(((w >> 32) & 65535) * 3303) in
  let c3 = barrett_km(((w >> 48) & 65535) * 3303) in
  let _0 = buf_set_u64(b, o, c0 | (c1 << 16) | (c2 << 32) | (c3 << 48)) & 0 in
  acc + _0;

/// ML-KEM-1024 gate helper `mk_poly_inv_ntt` (mk poly inv ntt) (b:int, poff:int) -> int (effect(mmap)).
effect(mmap) fn mk_poly_inv_ntt(b:int, poff:int) -> int =
  let _0 = iterate(inv_start_step, 64, poff | (2   << 17) | (127 << 25), b) in
  let _1 = iterate(inv_start_step, 32, poff | (4   << 17) | (63  << 25), b) in
  let _2 = iterate(inv_start_step, 16, poff | (8   << 17) | (31  << 25), b) in
  let _3 = iterate(inv_start_step, 8,  poff | (16  << 17) | (15  << 25), b) in
  let _4 = iterate(inv_start_step, 4,  poff | (32  << 17) | (7   << 25), b) in
  let _5 = iterate(inv_start_step, 2,  poff | (64  << 17) | (3   << 25), b) in
  let _6 = iterate(inv_start_step, 1,  poff | (128 << 17) | (1   << 25), b) in
  iterate(mk_inv_scale_step, 64, poff, b) & 0;

// ---- MultiplyNTTs accumulate: dst_poly += a_poly * b_poly (in NTT domain) ----
/// Iteration step helper `mk_poly_zero_step` (mk poly zero step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)).
effect(mmap) fn mk_poly_zero_step(acc:int, i:int, b:int) -> int =
  let _0 = buf_set_u64(b, acc + i * 8, 0) & 0 in
  acc + _0;

/// ML-KEM-1024 gate helper `mk_poly_zero` (mk poly zero) (b:int, poff:int) -> int (effect(mmap)).
effect(mmap) fn mk_poly_zero(b:int, poff:int) -> int =
  iterate(mk_poly_zero_step, 64, poff, b) & 0;

/// Iteration step helper `mk_poly_mul_acc_step` (mk poly mul acc step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls km_get32.
effect(mmap) fn mk_poly_mul_acc_step(acc:int, i:int, b:int) -> int =
  let a_off = acc & 131071 in
  let b_off = (acc >> 17) & 131071 in
  let d_off = (acc >> 34) & 131071 in
  let o = i * 8 in
  let aw = buf_u64(b, a_off + o) in
  let bw = buf_u64(b, b_off + o) in
  let dw = buf_u64(b, d_off + o) in
  let a0 = aw & 65535 in
  let a1 = (aw >> 16) & 65535 in
  let a2 = (aw >> 32) & 65535 in
  let a3 = (aw >> 48) & 65535 in
  let b0 = bw & 65535 in
  let b1 = (bw >> 16) & 65535 in
  let b2 = (bw >> 32) & 65535 in
  let b3 = (bw >> 48) & 65535 in
  let g0 = km_get32(b, 2112 + o) in
  let g1 = km_get32(b, 2116 + o) in
  let c0 = barrett_km(a0 * b0 + barrett_km(a1 * b1) * g0) in
  let c1 = barrett_km(a0 * b1 + a1 * b0) in
  let c2 = barrett_km(a2 * b2 + barrett_km(a3 * b3) * g1) in
  let c3 = barrett_km(a2 * b3 + a3 * b2) in
  let r0 = sub_q_km((dw & 65535) + c0) in
  let r1 = sub_q_km(((dw >> 16) & 65535) + c1) in
  let r2 = sub_q_km(((dw >> 32) & 65535) + c2) in
  let r3 = sub_q_km(((dw >> 48) & 65535) + c3) in
  let _0 = buf_set_u64(b, d_off + o, r0 | (r1 << 16) | (r2 << 32) | (r3 << 48)) & 0 in
  acc + _0;

/// ML-KEM-1024 gate helper `mk_poly_mul_acc` (mk poly mul acc) (b:int, a_off:int, b_off:int, d_off:int) -> int (effect(mmap)).
effect(mmap) fn mk_poly_mul_acc(b:int, a_off:int, b_off:int, d_off:int) -> int =
  iterate(mk_poly_mul_acc_step, 64, a_off | (b_off << 17) | (d_off << 34), b);

/// Iteration step helper `mk_poly_add_step` (mk poly add step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls sub_q_km.
effect(mmap) fn mk_poly_add_step(acc:int, i:int, b:int) -> int =
  let a_off = acc & 131071 in
  let d_off = (acc >> 17) & 131071 in
  let o = i * 8 in
  let aw = buf_u64(b, a_off + o) in
  let dw = buf_u64(b, d_off + o) in
  let r0 = sub_q_km((dw & 65535) + (aw & 65535)) in
  let r1 = sub_q_km(((dw >> 16) & 65535) + ((aw >> 16) & 65535)) in
  let r2 = sub_q_km(((dw >> 32) & 65535) + ((aw >> 32) & 65535)) in
  let r3 = sub_q_km(((dw >> 48) & 65535) + ((aw >> 48) & 65535)) in
  let _0 = buf_set_u64(b, d_off + o, r0 | (r1 << 16) | (r2 << 32) | (r3 << 48)) & 0 in
  acc + _0;

/// ML-KEM-1024 gate helper `mk_poly_add_to` (mk poly add to) (b:int, d_off:int, a_off:int) -> int (effect(mmap)).
effect(mmap) fn mk_poly_add_to(b:int, d_off:int, a_off:int) -> int =
  iterate(mk_poly_add_step, 64, a_off | (d_off << 17), b);

/// Iteration step helper `mk_poly_sub_step` (mk poly sub step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls sub_q_km.
effect(mmap) fn mk_poly_sub_step(acc:int, i:int, b:int) -> int =
  let a_off = acc & 131071 in
  let d_off = (acc >> 17) & 131071 in
  let o = i * 8 in
  let aw = buf_u64(b, a_off + o) in
  let dw = buf_u64(b, d_off + o) in
  let r0 = sub_q_km((dw & 65535) - (aw & 65535) + 3329) in
  let r1 = sub_q_km(((dw >> 16) & 65535) - ((aw >> 16) & 65535) + 3329) in
  let r2 = sub_q_km(((dw >> 32) & 65535) - ((aw >> 32) & 65535) + 3329) in
  let r3 = sub_q_km(((dw >> 48) & 65535) - ((aw >> 48) & 65535) + 3329) in
  let _0 = buf_set_u64(b, d_off + o, r0 | (r1 << 16) | (r2 << 32) | (r3 << 48)) & 0 in
  acc + _0;

/// ML-KEM-1024 gate helper `mk_poly_sub_from` (mk poly sub from) (b:int, d_off:int, a_off:int) -> int (effect(mmap)).
effect(mmap) fn mk_poly_sub_from(b:int, d_off:int, a_off:int) -> int =
  iterate(mk_poly_sub_step, 64, a_off | (d_off << 17), b);

// ---- SampleNTT (FIPS 203 Algorithm 7) ----
/// Iteration step helper `sample_ntt_blk_step` (sample ntt blk step) for ML-KEM-1024 gate (acc:int, tr:int, b:int) -> int (effect(mmap)); calls km_u8, km_put16.
effect(mmap) fn sample_ntt_blk_step(acc:int, tr:int, b:int) -> int =
  let cnt = (acc >> 17) & 511 in
  cnt >= 256 ? acc : (
    let poff = acc & 131071 in
    let o = 29184 + tr * 3 in
    let b0 = km_u8(b, o) in
    let b1 = km_u8(b, o + 1) in
    let b2 = km_u8(b, o + 2) in
    let d1 = b0 | ((b1 & 15) << 8) in
    let d2 = (b1 >> 4) | (b2 << 4) in
    let c1 = d1 < 3329 ? (let _w = km_put16(b, poff + cnt * 2, d1) in 1) : 0 in
    let cnt2 = cnt + c1 in
    let c2 = (cnt2 < 256 && d2 < 3329) ? (let _w = km_put16(b, poff + cnt2 * 2, d2) in 1) : 0 in
    poff | ((cnt2 + c2) << 17)
  );

/// ML-KEM-1024 gate helper `sample_ntt_outer` (sample ntt outer) (acc:int, blk:int, b:int) -> int (effect(mmap)); calls sp_squeeze_slice.
effect(mmap) fn sample_ntt_outer(acc:int, blk:int, b:int) -> int =
  let cnt = (acc >> 17) & 511 in
  cnt >= 256 ? acc : (
    let _sq = sp_squeeze_slice(b, 29184, 168) in
    iterate(sample_ntt_blk_step, 56, acc + (_sq & 0), b)
  );

/// ML-KEM-1024 gate helper `sample_ntt` (sample ntt) (b:int, rho_off:int, j_byte:int, i_byte:int, poff:int) -> int (effect(mmap)); calls mk_sp_reset, sp_absorb_slice, mk_sp_absorb_byte, mk_sp_finalize.
effect(mmap) fn sample_ntt(b:int, rho_off:int, j_byte:int, i_byte:int, poff:int) -> int =
  let _0 = mk_sp_reset(b, 168) in
  let _1 = sp_absorb_slice(b, rho_off, 32) in
  let _2 = mk_sp_absorb_byte(b, j_byte) in
  let _3 = mk_sp_absorb_byte(b, i_byte) in
  let _4 = mk_sp_finalize(b, 31) in
  iterate(sample_ntt_outer, 6, poff | ((_0 + _1 + _2 + _3 + _4) & 0), b) & 0;

// ---- SamplePolyCBD_2 (FIPS 203 Algorithm 8, eta=2) ----
/// Iteration step helper `cbd2_step` (cbd2 step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls km_u8, km_put16.
effect(mmap) fn cbd2_step(acc:int, i:int, b:int) -> int =
  let bv = km_u8(b, 28672 + i) in
  let t0 = bv & 15 in
  let d0 = (t0 & 1) + ((t0 >> 1) & 1) - ((t0 >> 2) & 1) - ((t0 >> 3) & 1) in
  let v0 = d0 < 0 ? d0 + 3329 : d0 in
  let t1 = (bv >> 4) & 15 in
  let d1 = (t1 & 1) + ((t1 >> 1) & 1) - ((t1 >> 2) & 1) - ((t1 >> 3) & 1) in
  let v1 = d1 < 0 ? d1 + 3329 : d1 in
  let o = acc + i * 4 in
  let _w0 = km_put16(b, o, v0) in
  let _w1 = km_put16(b, o + 2, v1) in
  acc + ((_w0 + _w1) & 0);

/// ML-KEM-1024 gate helper `sample_cbd2` (sample cbd2) (b:int, sigma_off:int, n_byte:int, poff:int) -> int (effect(mmap)); calls mk_sp_reset, sp_absorb_slice, mk_sp_absorb_byte, mk_sp_finalize.
effect(mmap) fn sample_cbd2(b:int, sigma_off:int, n_byte:int, poff:int) -> int =
  let _0 = mk_sp_reset(b, 136) in
  let _1 = sp_absorb_slice(b, sigma_off, 32) in
  let _2 = mk_sp_absorb_byte(b, n_byte) in
  let _3 = mk_sp_finalize(b, 31) in
  let _4 = sp_squeeze_slice(b, 28672, 128) in
  iterate(cbd2_step, 128, poff + ((_0 + _1 + _2 + _3 + _4) & 0), b) & 0;

// ---- ByteEncode / ByteDecode for d in {1, 5, 11, 12} ----
/// Iteration step helper `enc12_step` (enc12 step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls km_get32, poly_get, km_sb.
effect(mmap) fn enc12_step(acc:int, i:int, b:int) -> int =
  let poff = km_get32(b, 1392) in
  let dst = km_get32(b, 1372) + i * 3 in
  let t0 = poly_get(b, poff, i * 2) in
  let t1 = poly_get(b, poff, i * 2 + 1) in
  let _0 = km_sb(b, dst, t0 & 255) in
  let _1 = km_sb(b, dst + 1, ((t0 >> 8) & 15) | ((t1 & 15) << 4)) in
  let _2 = km_sb(b, dst + 2, (t1 >> 4) & 255) in
  acc + ((_0 + _1 + _2) & 0);

/// ML-KEM-1024 gate helper `poly_encode12` (poly encode12) (b:int, poff:int, dst_off:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn poly_encode12(b:int, poff:int, dst_off:int) -> int =
  let _0 = pk_put32_u64(b, 1392, poff) in
  let _1 = pk_put32_u64(b, 1372, dst_off) in
  iterate(enc12_step, 128, (_0 + _1) & 0, b);

/// Iteration step helper `dec12_step` (dec12 step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls km_get32, km_u8, pk_put32_u64, poly_set.
effect(mmap) fn dec12_step(acc:int, i:int, b:int) -> int =
  let src = km_get32(b, 1368) + i * 3 in
  let poff = km_get32(b, 1392) in
  let b0 = km_u8(b, src) in
  let b1 = km_u8(b, src + 1) in
  let b2 = km_u8(b, src + 2) in
  let t0 = b0 | ((b1 & 15) << 8) in
  let t1 = (b1 >> 4) | (b2 << 4) in
  let _bad = (t0 >= 3329 || t1 >= 3329) ? pk_put32_u64(b, 1428, 1) : 0 in
  let _0 = poly_set(b, poff, i * 2, t0) in
  let _1 = poly_set(b, poff, i * 2 + 1, t1) in
  acc + ((_bad + _0 + _1) & 0);

/// ML-KEM-1024 gate helper `poly_decode12_check` (poly decode12 check) (b:int, src_off:int, poff:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn poly_decode12_check(b:int, src_off:int, poff:int) -> int =
  let _0 = pk_put32_u64(b, 1368, src_off) in
  let _1 = pk_put32_u64(b, 1392, poff) in
  iterate(dec12_step, 128, (_0 + _1) & 0, b);

/// ML-KEM-1024 gate helper `compress_d` (compress d) (x:int, d:int) -> int (pure); calls mk_mod_q.
fn compress_d(x:int, d:int) -> int =
  (((mk_mod_q(x) << d) + 1664) / 3329) & ((1 << d) - 1);

/// ML-KEM-1024 gate helper `decompress_d` (decompress d) (y:int, d:int) -> int (pure).
fn decompress_d(y:int, d:int) -> int =
  (y * 3329 + (1 << (d - 1))) >> d;

/// Compress & pack 8 coeffs of d=11 bits -> 11 bytes (32 groups = 256 coeffs = 352 bytes)
effect(mmap) fn enc11_step(acc:int, i:int, b:int) -> int =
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

/// ML-KEM-1024 gate helper `poly_compress11` (poly compress11) (b:int, poff:int, dst_off:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn poly_compress11(b:int, poff:int, dst_off:int) -> int =
  let _0 = pk_put32_u64(b, 1392, poff) in
  let _1 = pk_put32_u64(b, 1372, dst_off) in
  iterate(enc11_step, 32, (_0 + _1) & 0, b);

/// Iteration step helper `dec11_step` (dec11 step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls km_get32, km_u8.
effect(mmap) fn dec11_step(acc:int, i:int, b:int) -> int =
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

/// ML-KEM-1024 gate helper `poly_decompress11` (poly decompress11) (b:int, src_off:int, poff:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn poly_decompress11(b:int, src_off:int, poff:int) -> int =
  let _0 = pk_put32_u64(b, 1368, src_off) in
  let _1 = pk_put32_u64(b, 1392, poff) in
  iterate(dec11_step, 32, (_0 + _1) & 0, b);

/// Compress & pack 8 coeffs of d=5 bits -> 5 bytes (32 groups = 256 coeffs = 160 bytes)
effect(mmap) fn enc5_step(acc:int, i:int, b:int) -> int =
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

/// ML-KEM-1024 gate helper `poly_compress5` (poly compress5) (b:int, poff:int, dst_off:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn poly_compress5(b:int, poff:int, dst_off:int) -> int =
  let _0 = pk_put32_u64(b, 1392, poff) in
  let _1 = pk_put32_u64(b, 1372, dst_off) in
  iterate(enc5_step, 32, (_0 + _1) & 0, b);

/// Iteration step helper `dec5_step` (dec5 step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls km_get32, km_u8, poly_set, decompress_d.
effect(mmap) fn dec5_step(acc:int, i:int, b:int) -> int =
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

/// ML-KEM-1024 gate helper `poly_decompress5` (poly decompress5) (b:int, src_off:int, poff:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn poly_decompress5(b:int, src_off:int, poff:int) -> int =
  let _0 = pk_put32_u64(b, 1368, src_off) in
  let _1 = pk_put32_u64(b, 1392, poff) in
  iterate(dec5_step, 32, (_0 + _1) & 0, b);

/// d=1 message encode/decode (32 bytes <-> 256 coeffs in {0, 1665})
effect(mmap) fn msg_to_poly_step(acc:int, i:int, b:int) -> int =
  let src = km_get32(b, 1368) in
  let poff = km_get32(b, 1392) in
  let bit = (km_u8(b, src + (i >> 3)) >> (i & 7)) & 1 in
  let _0 = poly_set(b, poff, i, bit == 1 ? 1665 : 0) in
  acc + (_0 & 0);

/// ML-KEM-1024 gate helper `msg_to_poly` (msg to poly) (b:int, src_off:int, poff:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn msg_to_poly(b:int, src_off:int, poff:int) -> int =
  let _0 = pk_put32_u64(b, 1368, src_off) in
  let _1 = pk_put32_u64(b, 1392, poff) in
  iterate(msg_to_poly_step, 256, (_0 + _1) & 0, b);

/// Iteration step helper `poly_to_msg_step` (poly to msg step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls km_get32, compress_d, poly_get, km_sb.
effect(mmap) fn poly_to_msg_step(acc:int, i:int, b:int) -> int =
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

/// ML-KEM-1024 gate helper `poly_to_msg` (poly to msg) (b:int, poff:int, dst_off:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn poly_to_msg(b:int, poff:int, dst_off:int) -> int =
  let _0 = pk_put32_u64(b, 1392, poff) in
  let _1 = pk_put32_u64(b, 1372, dst_off) in
  iterate(poly_to_msg_step, 32, (_0 + _1) & 0, b);

// ---- ML-KEM-1024 KeyGen_internal (FIPS 203 Alg 13 + Alg 16) ----
/// Iteration step helper `kg_sample_j_step` (kg sample j step) for ML-KEM-1024 gate (acc:int, j:int, b:int) -> int (effect(mmap)); calls km_get32, sample_ntt, mk_poly_mul_acc.
effect(mmap) fn kg_sample_j_step(acc:int, j:int, b:int) -> int =
  let i = km_get32(b, 1408) in
  let _a = sample_ntt(b, 936, j, i, 24576) in
  let _m = mk_poly_mul_acc(b, 24576, 18432 + j * 512, 16384 + i * 512) in
  acc + ((_a + _m) & 0);

/// Iteration step helper `mk_kg_row_step` (mk kg row step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls pk_put32_u64, mk_poly_zero, mk_poly_add_to, poly_encode12.
effect(mmap) fn mk_kg_row_step(acc:int, i:int, b:int) -> int =
  let _i = pk_put32_u64(b, 1408, i) in
  let t_off = 16384 + i * 512 in
  let _z = mk_poly_zero(b, t_off) in
  let _s = iterate(kg_sample_j_step, 4, (_i + _z) & 0, b) in
  let _e = mk_poly_add_to(b, t_off, 20480 + i * 512) in
  let _enc_t = poly_encode12(b, t_off, 4096 + i * 384) in
  let _enc_s = poly_encode12(b, 18432 + i * 512, 6144 + i * 384) in
  acc + ((_s + _e + _enc_t + _enc_s) & 0);

/// ML-KEM-1024 gate helper `mlkem1024_keygen` (mlkem1024 keygen) (b:int) -> int (effect(mmap)); calls mk_sp_reset, sp_absorb_slice, mk_sp_absorb_byte, mk_sp_finalize.
effect(mmap) fn mlkem1024_keygen(b:int) -> int =
  let _g0 = mk_sp_reset(b, 72) in
  let _g1 = sp_absorb_slice(b, 840, 32) in
  let _g2 = mk_sp_absorb_byte(b, 4) in
  let _g3 = mk_sp_finalize(b, 6) in
  let _g4 = sp_squeeze_slice(b, 1032, 64) in
  let _cr = km_copy(b, 1032, 936, 32) in
  let _cs = km_copy(b, 1064, 968, 32) in
  // sample s[0..3] and NTT
  let _s0 = sample_cbd2(b, 968, 0, 18432) in let _ns0 = mk_poly_ntt(b, 18432) in
  let _s1 = sample_cbd2(b, 968, 1, 18944) in let _ns1 = mk_poly_ntt(b, 18944) in
  let _s2 = sample_cbd2(b, 968, 2, 19456) in let _ns2 = mk_poly_ntt(b, 19456) in
  let _s3 = sample_cbd2(b, 968, 3, 19968) in let _ns3 = mk_poly_ntt(b, 19968) in
  // sample e[0..3] and NTT
  let _e0 = sample_cbd2(b, 968, 4, 20480) in let _ne0 = mk_poly_ntt(b, 20480) in
  let _e1 = sample_cbd2(b, 968, 5, 20992) in let _ne1 = mk_poly_ntt(b, 20992) in
  let _e2 = sample_cbd2(b, 968, 6, 21504) in let _ne2 = mk_poly_ntt(b, 21504) in
  let _e3 = sample_cbd2(b, 968, 7, 22016) in let _ne3 = mk_poly_ntt(b, 22016) in
  let _rows = iterate(mk_kg_row_step, 4, 0, b) in
  // ek[1536..1567] = rho
  let _ek_rho = km_copy(b, 936, 4096 + 1536, 32) in
  // H(ek) -> 1000
  let _h = sha3_256_slice(b, 4096, 1568, 1000) in
  // dk = dk_pke(1536) || ek(1568) || H(ek)(32) || z(32)
  let _dk_ek = km_copy(b, 4096, 6144 + 1536, 1568) in
  let _dk_h = km_copy(b, 1000, 6144 + 3104, 32) in
  let _dk_z = km_copy(b, 872, 6144 + 3136, 32) in
  (_g0 + _g1 + _g2 + _g3 + _g4 + _cr + _cs + _s0 + _ns0 + _s1 + _ns1 + _s2 + _ns2 + _s3 + _ns3 + _e0 + _ne0 + _e1 + _ne1 + _e2 + _ne2 + _e3 + _ne3 + _rows + _ek_rho + _h + _dk_ek + _dk_h + _dk_z) & 0;

/// ---- K-PKE.Encrypt(ek_off, msg_off, r_off, ct_dst_off) ----
/// Stores rho at 936 (from ek_off + 1536), returns 0 on valid ek or 43 if coeff >= 3329
effect(mmap) fn enc_u_j_step(acc:int, j:int, b:int) -> int =
  let i = km_get32(b, 1408) in
  // A^T[i][j] = A[j][i] -> sample_ntt(rho, i, j)
  let _a = sample_ntt(b, 936, i, j, 24576) in
  let _m = mk_poly_mul_acc(b, 24576, 18432 + j * 512, 22528 + i * 512) in
  acc + ((_a + _m) & 0);

/// Iteration step helper `enc_u_row_step` (enc u row step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls pk_put32_u64, mk_poly_zero, mk_poly_inv_ntt, mk_poly_add_to.
effect(mmap) fn enc_u_row_step(acc:int, i:int, b:int) -> int =
  let _i = pk_put32_u64(b, 1408, i) in
  let u_off = 22528 + i * 512 in
  let _z = mk_poly_zero(b, u_off) in
  let _s = iterate(enc_u_j_step, 4, (_i + _z) & 0, b) in
  let _inv = mk_poly_inv_ntt(b, u_off) in
  let _add = mk_poly_add_to(b, u_off, 20480 + i * 512) in
  let ct_dst = km_get32(b, 1436) in
  let _pk = poly_compress11(b, u_off, ct_dst + i * 352) in
  acc + ((_s + _inv + _add + _pk) & 0);

/// ML-KEM-1024 gate helper `kpke_encrypt` (kpke encrypt) (b:int, ek_off:int, msg_off:int, r_off:int, ct_dst:int) -> int (effect(mmap)); calls pk_put32_u64, poly_decode12_check, km_get32, km_copy.
effect(mmap) fn kpke_encrypt(b:int, ek_off:int, msg_off:int, r_off:int, ct_dst:int) -> int =
  let _be = pk_put32_u64(b, 1428, 0) in
  let _cd = pk_put32_u64(b, 1436, ct_dst) in
  let _d0 = poly_decode12_check(b, ek_off, 16384) in
  let _d1 = poly_decode12_check(b, ek_off + 384, 16896) in
  let _d2 = poly_decode12_check(b, ek_off + 768, 17408) in
  let _d3 = poly_decode12_check(b, ek_off + 1152, 17920) in
  km_get32(b, 1428) != 0 ? 43 : (
    let _cr = km_copy(b, ek_off + 1536, 936, 32) in
    // r[0..3] in 18432..20479 (NTT)
    let _r0 = sample_cbd2(b, r_off, 0, 18432) in let _nr0 = mk_poly_ntt(b, 18432) in
    let _r1 = sample_cbd2(b, r_off, 1, 18944) in let _nr1 = mk_poly_ntt(b, 18944) in
    let _r2 = sample_cbd2(b, r_off, 2, 19456) in let _nr2 = mk_poly_ntt(b, 19456) in
    let _r3 = sample_cbd2(b, r_off, 3, 19968) in let _nr3 = mk_poly_ntt(b, 19968) in
    // e1[0..3] in 20480..22527 (normal)
    let _e0 = sample_cbd2(b, r_off, 4, 20480) in
    let _e1 = sample_cbd2(b, r_off, 5, 20992) in
    let _e2 = sample_cbd2(b, r_off, 6, 21504) in
    let _e3 = sample_cbd2(b, r_off, 7, 22016) in
    // e2 in 26112
    let _e2p = sample_cbd2(b, r_off, 8, 26112) in
    let _u = iterate(enc_u_row_step, 4, 0, b) in
    // v = inv_ntt(t_hat^T * r_hat) + e2 + Decompress_1(m)
    let _zv = mk_poly_zero(b, 25600) in
    let _v0 = mk_poly_mul_acc(b, 16384, 18432, 25600) in
    let _v1 = mk_poly_mul_acc(b, 16896, 18944, 25600) in
    let _v2 = mk_poly_mul_acc(b, 17408, 19456, 25600) in
    let _v3 = mk_poly_mul_acc(b, 17920, 19968, 25600) in
    let _vi = mk_poly_inv_ntt(b, 25600) in
    let _ve = mk_poly_add_to(b, 25600, 26112) in
    let _mp = msg_to_poly(b, msg_off, 26624) in
    let _vm = mk_poly_add_to(b, 25600, 26624) in
    let _cv = poly_compress5(b, 25600, ct_dst + 1408) in
    (_be + _cd + _d0 + _d1 + _d2 + _d3 + _cr + _r0 + _nr0 + _r1 + _nr1 + _r2 + _nr2 + _r3 + _nr3 + _e0 + _e1 + _e2 + _e3 + _e2p + _u + _zv + _v0 + _v1 + _v2 + _v3 + _vi + _ve + _mp + _vm + _cv) & 0
  );

// ---- ML-KEM-1024 Encaps_internal(ek_off=4096, m_off=904, ct_dst=10240, ss_dst=1160) ----
/// ML-KEM-1024 gate helper `mlkem1024_encaps` (mlkem1024 encaps) (b:int, ek_off:int, m_off:int, ct_dst:int, ss_dst:int) -> int (effect(mmap)); calls sha3_256_slice, sha3_512_two, kpke_encrypt, km_copy.
effect(mmap) fn mlkem1024_encaps(b:int, ek_off:int, m_off:int, ct_dst:int, ss_dst:int) -> int =
  let _h = sha3_256_slice(b, ek_off, 1568, 1000) in
  let _g = sha3_512_two(b, m_off, 32, 1000, 32, 1032) in
  let rc = kpke_encrypt(b, ek_off, m_off, 1064, ct_dst) in
  rc != 0 ? rc : (let _c = km_copy(b, 1032, ss_dst, 32) in (_h + _g + _c) & 0);

// ---- ML-KEM-1024 Decaps_internal(dk_off=6144, ct_off, ct_len, ss_dst) ----
/// ML-KEM-1024 gate helper `mlkem1024_decaps` (mlkem1024 decaps) (b:int, dk_off:int, ct_off:int, ct_len:int, ss_dst:int) -> int (effect(mmap)); calls poly_decode12_check, poly_decompress11, mk_poly_ntt, poly_decompress5.
effect(mmap) fn mlkem1024_decaps(b:int, dk_off:int, ct_off:int, ct_len:int, ss_dst:int) -> int =
  ct_len != 1568 ? 42 : (
    // K-PKE.Decrypt: s_hat in 18432..20479, u in 22528..24575, v in 25600
    let _s0 = poly_decode12_check(b, dk_off, 18432) in
    let _s1 = poly_decode12_check(b, dk_off + 384, 18944) in
    let _s2 = poly_decode12_check(b, dk_off + 768, 19456) in
    let _s3 = poly_decode12_check(b, dk_off + 1152, 19968) in
    let _u0 = poly_decompress11(b, ct_off, 22528) in let _nu0 = mk_poly_ntt(b, 22528) in
    let _u1 = poly_decompress11(b, ct_off + 352, 23040) in let _nu1 = mk_poly_ntt(b, 23040) in
    let _u2 = poly_decompress11(b, ct_off + 704, 23552) in let _nu2 = mk_poly_ntt(b, 23552) in
    let _u3 = poly_decompress11(b, ct_off + 1056, 24064) in let _nu3 = mk_poly_ntt(b, 24064) in
    let _v = poly_decompress5(b, ct_off + 1408, 25600) in
    let _zw = mk_poly_zero(b, 25088) in
    let _w0 = mk_poly_mul_acc(b, 18432, 22528, 25088) in
    let _w1 = mk_poly_mul_acc(b, 18944, 23040, 25088) in
    let _w2 = mk_poly_mul_acc(b, 19456, 23552, 25088) in
    let _w3 = mk_poly_mul_acc(b, 19968, 24064, 25088) in
    let _wi = mk_poly_inv_ntt(b, 25088) in
    let _ws = mk_poly_sub_from(b, 25600, 25088) in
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

/// Fixed decaps keeping m' at 1352-? Wait: put m' at 27136 (safe scratch)
effect(mmap) fn mlkem1024_decaps_ok(b:int, dk_off:int, ct_off:int, ct_len:int, ss_dst:int) -> int =
  ct_len != 1568 ? 42 : (
    let _s0 = poly_decode12_check(b, dk_off, 18432) in
    let _s1 = poly_decode12_check(b, dk_off + 384, 18944) in
    let _s2 = poly_decode12_check(b, dk_off + 768, 19456) in
    let _s3 = poly_decode12_check(b, dk_off + 1152, 19968) in
    let _u0 = poly_decompress11(b, ct_off, 22528) in let _nu0 = mk_poly_ntt(b, 22528) in
    let _u1 = poly_decompress11(b, ct_off + 352, 23040) in let _nu1 = mk_poly_ntt(b, 23040) in
    let _u2 = poly_decompress11(b, ct_off + 704, 23552) in let _nu2 = mk_poly_ntt(b, 23552) in
    let _u3 = poly_decompress11(b, ct_off + 1056, 24064) in let _nu3 = mk_poly_ntt(b, 24064) in
    let _v = poly_decompress5(b, ct_off + 1408, 25600) in
    let _zw = mk_poly_zero(b, 25088) in
    let _w0 = mk_poly_mul_acc(b, 18432, 22528, 25088) in
    let _w1 = mk_poly_mul_acc(b, 18944, 23040, 25088) in
    let _w2 = mk_poly_mul_acc(b, 19456, 23552, 25088) in
    let _w3 = mk_poly_mul_acc(b, 19968, 24064, 25088) in
    let _wi = mk_poly_inv_ntt(b, 25088) in
    let _ws = mk_poly_sub_from(b, 25600, 25088) in
    let _mp = poly_to_msg(b, 25600, 27136) in
    let _g = sha3_512_two(b, 27136, 32, dk_off + 3104, 32, 1096) in
    let _j = shake256_two_32(b, dk_off + 3136, 32, ct_off, 1568, 1256) in
    let _re = kpke_encrypt(b, dk_off + 1536, 27136, 1128, 12288) in
    let same = km_eq(b, ct_off, 12288, 1568) in
    let _sel = km_copy(b, same == 1 ? 1096 : 1256, ss_dst, 32) in
    (_s0 + _s1 + _s2 + _s3 + _u0 + _nu0 + _u1 + _nu1 + _u2 + _nu2 + _u3 + _nu3 + _v + _zw + _w0 + _w1 + _w2 + _w3 + _wi + _ws + _mp + _g + _j + _re + _sel) & 0
  );

// ---- Deterministic test inputs & expected FIPS 203 Level 5 vectors ----
/// Iteration step helper `km_init_inputs_step` (km init inputs step) for ML-KEM-1024 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls km_sb.
effect(mmap) fn km_init_inputs_step(acc:int, i:int, b:int) -> int =
  let _0 = km_sb(b, 840 + i, (i * 17 + 17) & 255) in
  let _1 = km_sb(b, 872 + i, (i * 31 + 85) & 255) in
  let _2 = km_sb(b, 904 + i, (i * 23 + 153) & 255) in
  acc + ((_0 + _1 + _2) & 0);

/// ML-KEM-1024 gate helper `km_e8` (km e8) (b:int, o:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> int (effect(mmap)); calls km_sb.
effect(mmap) fn km_e8(b:int, o:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> int =
  let _0 = km_sb(b, o, v0) in let _1 = km_sb(b, o + 1, v1) in
  let _2 = km_sb(b, o + 2, v2) in let _3 = km_sb(b, o + 3, v3) in
  let _4 = km_sb(b, o + 4, v4) in let _5 = km_sb(b, o + 5, v5) in
  let _6 = km_sb(b, o + 6, v6) in let _7 = km_sb(b, o + 7, v7) in
  o + 8 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

/// SS     = 5eaf210e443eef4fadd9d6f6203cc39e193edad39ebaca19dea434fd394290ea
/// SS_REJ = d7171c0a0a67efb419a8bfffa48c435c5b607f1fce4768649d6310f09e65b105
effect(mmap) fn km_init_expected(b:int) -> int =
  let o = km_e8(b, 1288, 94, 175, 33, 14, 68, 62, 239, 79) in
  let o = km_e8(b, o,    173, 217, 214, 246, 32, 60, 195, 158) in
  let o = km_e8(b, o,    25, 62, 218, 211, 158, 186, 202, 25) in
  let _u1 = km_e8(b, o,    222, 164, 52, 253, 57, 66, 144, 234) in
  let r = km_e8(b, 1320, 215, 23, 28, 10, 10, 103, 239, 180) in
  let r = km_e8(b, r,    25, 168, 191, 255, 164, 140, 67, 92) in
  let r = km_e8(b, r,    91, 96, 127, 31, 206, 71, 104, 100) in
  let _u2 = km_e8(b, r,    157, 99, 16, 240, 158, 101, 177, 5) in
  0;

/// ML-KEM-1024 gate helper `km_emit_pass` (km emit pass) (b:int) -> int (effect(mmap, write)); calls km_e8, sys_write.
effect(mmap, write) fn km_emit_pass(b:int) -> int =
  let o = km_e8(b, 30720, 77, 76, 75, 69, 77, 49, 48, 50) in // MLKEM102
  let o = km_e8(b, o,     52, 95, 70, 73, 80, 83, 50, 48) in // 4_FIPS20
  let o = km_e8(b, o,     51, 61, 80, 65, 83, 83, 32, 68) in // 3=PASS D
  let o = km_e8(b, o,     69, 84, 95, 86, 69, 67, 61, 49) in // ET_VEC=1
  let o = km_e8(b, o,     32, 82, 69, 74, 61, 49, 32, 78) in //  REJ=1 N
  let o = km_e8(b, o,     69, 71, 61, 50, 47, 50, 10, 0) in  // EG=2/2\n
  sys_write(1, b + 30720, 47);

/// ML-KEM-1024 gate helper `km_run_all` (km run all) (b:int) -> int (effect(mmap, write)); calls pk_init_rc, km_init_zetas, km_init_expected, mlkem1024_keygen.
effect(mmap, write) fn km_run_all(b:int) -> int =
  let _rc = pk_init_rc(b) in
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

// ---- Clean sys_exit-free library API (for direct import by on-wire consumers) ----
/// ML-KEM-1024 gate helper `mk_api_init` (mk api init) (b:int) -> int (effect(mmap)); calls pk_init_rc, km_init_zetas.
effect(mmap) fn mk_api_init(b:int) -> int =
  (pk_init_rc(b) + km_init_zetas(b)) & 0;

/// ML-KEM-1024 gate helper `mlkem1024_keygen_into` (mlkem1024 keygen into) (b:int, d_off:int, z_off:int, ek_dst:int, dk_dst:int) -> int (effect(mmap)); calls km_copy, mlkem1024_keygen.
effect(mmap) fn mlkem1024_keygen_into(b:int, d_off:int, z_off:int, ek_dst:int, dk_dst:int) -> int =
  let _cd = d_off == 840 ? 0 : km_copy(b, d_off, 840, 32) in
  let _cz = z_off == 872 ? 0 : km_copy(b, z_off, 872, 32) in
  let _kg = mlkem1024_keygen(b) in
  let _ce = ek_dst == 4096 ? 0 : km_copy(b, 4096, ek_dst, 1568) in
  let _ck = dk_dst == 6144 ? 0 : km_copy(b, 6144, dk_dst, 3168) in
  (_cd + _cz + _kg + _ce + _ck) & 0;

/// ML-KEM-1024 gate helper `mk_api_encaps` (mk api encaps) (b:int, ek_off:int, m_off:int, ct_dst:int, ss_dst:int) -> int (effect(mmap)); calls mlkem1024_encaps.
effect(mmap) fn mk_api_encaps(b:int, ek_off:int, m_off:int, ct_dst:int, ss_dst:int) -> int =
  mlkem1024_encaps(b, ek_off, m_off, ct_dst, ss_dst);

/// ML-KEM-1024 gate helper `mk_api_decaps` (mk api decaps) (b:int, dk_off:int, ct_off:int, ct_len:int, ss_dst:int) -> int (effect(mmap)); calls mlkem1024_decaps_ok.
effect(mmap) fn mk_api_decaps(b:int, dk_off:int, ct_off:int, ct_len:int, ss_dst:int) -> int =
  mlkem1024_decaps_ok(b, dk_off, ct_off, ct_len, ss_dst);

/// ML-KEM-1024 gate CLI entry point dispatching flags and returning 0 on pass (effect(mmap, write, exit_group)); calls sys_mmap_rw, sys_exit, km_run_all.
effect(mmap, write, exit_group) fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(131072) in
  b <= 0 ? sys_exit(90) : sys_exit(km_run_all(b));
