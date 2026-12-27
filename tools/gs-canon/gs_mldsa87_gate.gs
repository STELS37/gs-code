import "gs_pqc_keccak_lib.gs"
// tools/gs-canon/gs_mldsa87_gate.gs — Standalone pure-GS zero-libc FIPS 204
// ML-DSA-87 (Level 5: k=8, l=7, eta=2, tau=60, beta=120, gamma1=2^19,
// gamma2=(q-1)/32, omega=75, q=8380417, n=256) gate.
// Uses native 64-bit Keccak-f[1600] (buf_u64/buf_set_u64) matching gsd_pack_bridge.gs.
// Canonical PQC-Only (0 classic asymmetric crypto). Zero libc, zero recursion, DET=2/2.
//
// Arena layout (262144 B = 256 KiB):
//   0..199         A[0..24] Keccak state (25 x 8 B native u64)
//   240..439       B[0..24] rho+pi scratch
//   440..631       RC[0..23] 24 native 64-bit round constants
//   1024..1055     xi (32 B)
//   1056..1087     msg (31 B)
//   1088..1119     msg_bad (31 B)
//   1120..1151     rho (32 B)
//   1152..1215     rho_p (64 B)
//   1216..1247     key (32 B)
//   1248..1311     tr (64 B)
//   1312..1375     mu (64 B)
//   1376..1439     rho_pp (64 B)
//   1440..1471     rnd (32 B, zero)
//   1472..1535     c_tilde (64 B)
//   1536..1599     exp_ctilde (64 B)
//   1600..1663     seed_tmp (128 B at 1600..1727)
//   1728..1791     c_tilde_p (64 B)
//   1792..2047     ctx slots (u32 LE at 1792..1999)
//   2048..3071     zetas[256] (256 x 4 B)
//   4096..6687     pk (2592 B)
//   7168..9759     pk2 (2592 B, wrong-key test)
//   10240..15135   sk (4896 B)
//   16384..21010   sig (4627 B)
//   21504..26130   sig_bad (4627 B)
//   26624..27647   w1_bytes (1024 B = 8 x 128 B)
//   28672..29695   stream_buf (1024 B for SHAKE128/SHAKE256)
//   30720..31743   stdout
//   32768..40959   poly_s1[7]  (7 x 1024 = 7168 B) -> actually put at 32768..39935
//   40960..49151   poly_s2[8]  (8 x 1024 = 8192 B)
//   49152..57343   poly_t0[8]  (8 x 1024 = 8192 B)
//   57344..65535   poly_t1[8]  (8 x 1024 = 8192 B)
//   65536..72703   poly_y[7]   (7 x 1024 = 7168 B)
//   73728..80895   poly_yh[7]  (7 x 1024 = 7168 B)
//   81920..90111   poly_w[8]   (8 x 1024 = 8192 B)
//   90112..97279   poly_z[7]   (7 x 1024 = 7168 B)
//   98304..106495  poly_r0[8]  (8 x 1024 = 8192 B)
//   106496..114687 poly_ct0[8] (8 x 1024 = 8192 B)
//   114688..115711 poly_c      (1024 B)
//   115712..116735 poly_ch     (1024 B)
//   116736..117759 poly_a      (1024 B)
//   117760..118783 poly_acc    (1024 B)
//   118784..119807 poly_tmp    (1024 B)
//   119808..122879 hint_h[8]   (8 x 256 B = 2048 B)
//   122880..124927 hint_hp[8]  (8 x 256 B = 2048 B)
//   131072..138239 poly_s1h[7] (7 x 1024 = 7168 B)
//   139264..147455 poly_s2h[8] (8 x 1024 = 8192 B)
//   147456..155647 poly_t0h[8] (8 x 1024 = 8192 B)

// Context slots (b + 1792 + idx*4, read/write u32):
//   1792: sp_rate     1796: sp_pos      1800: src_ptr     1804: dst_ptr
//   1808: ntt_len     1812: ntt_start   1816: ntt_k       1820: ntt_zeta
//   1824: poly_ptr    1828: rej_cnt     1832: rej_pos     1836: mat_i
//   1840: mat_j       1844: kappa       1848: sign_done   1852: h_cnt
//   1856: bad_flag    1860: sib_pos     1864: sib_signs_lo 1868: sib_signs_hi
//   1872: h_idx       1876: h_lim       1880: h_first     1884: pk_ptr
//   1888: msg_ptr     1892: msg_len     1896: sig_ptr     1900: sig_len
//   1904: tmp_i

/// Read unsigned byte at offset from buffer ((b:int, o:int) -> int, effect(mmap)).
effect(mmap) fn md_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Write low 8 bits of byte value into buffer at offset ((b:int, o:int, v:int) -> int, effect(mmap)).
effect(mmap) fn md_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// ML-DSA-87 gate helper `md_u64` (md u64) (b:int, o:int) -> int (effect(mmap)).
effect(mmap) fn md_u64(b:int, o:int) -> int = buf_u64(b, o);
/// ML-DSA-87 gate helper `md_put_u64` (md put u64) (b:int, o:int, v:int) -> int (effect(mmap)).
effect(mmap) fn md_put_u64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

/// Read unaligned 32-bit little-endian word from buffer ((b:int, o:int) -> int, effect(mmap)).
effect(mmap) fn md_get32(b:int, o:int) -> int =
  (buf_u64(b, o & -8) >> ((o & 7) << 3)) & 4294967295;

// ---- Native 64-bit Keccak-f[1600] (exact match: gsd_pack_bridge.gs) ----


// ---- Streaming Sponge (SHAKE128 rate=168, SHAKE256 rate=136, suffix=31) ----
/// Iteration step helper `md_zero_q_step` (md zero q step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_put_u64.
effect(mmap) fn md_zero_q_step(acc:int, i:int, b:int) -> int =
  let _z = md_put_u64(b, i * 8, 0) in acc + _z;

/// ML-DSA-87 gate helper `md_sp_reset` (md sp reset) (b:int, rate:int) -> int (effect(mmap)); calls pk_zero_state_u64, pk_put32_u64.
effect(mmap) fn md_sp_reset(b:int, rate:int) -> int =
  let z0 = pk_zero_state_u64(b) in
  let _r = pk_put32_u64(b, 1792, rate) in
  let _p = pk_put32_u64(b, 1796, 0) in
  (z0 + _r + _p) & 0;

/// ML-DSA-87 gate helper `md_sp_abs_byte` (md sp abs byte) (b:int, v:int) -> int (effect(mmap)); calls md_get32, md_sb, md_u8, keccak_f1600.
effect(mmap) fn md_sp_abs_byte(b:int, v:int) -> int =
  let rate = md_get32(b, 1792) in
  let pos = md_get32(b, 1796) in
  let _x = md_sb(b, pos, md_u8(b, pos) ^ (v & 255)) in
  let np = pos + 1 in
  np == rate ? (let _f = keccak_f1600(b) in pk_put32_u64(b, 1796, 0)) : pk_put32_u64(b, 1796, np);

/// Iteration step helper `md_sp_abs_step` (md sp abs step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32, md_sp_abs_byte, md_u8.
effect(mmap) fn md_sp_abs_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) in
  let _a = md_sp_abs_byte(b, md_u8(b, src + i)) in
  acc + (_a & 0);

/// Iteration step helper `md_sp_abs_q_step` (md sp abs q step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_put_u64.
effect(mmap) fn md_sp_abs_q_step(acc:int, i:int, b:int) -> int =
  let src = acc & 262143 in
  let pos = (acc >> 18) & 255 in
  let _x = md_put_u64(b, pos + i * 8, buf_u64(b, pos + i * 8) ^ buf_u64(b, src + i * 8)) in
  acc + _x;

/// Iteration step helper `md87_sp_abs_blk_step` (md87 sp abs blk step) for ML-DSA-87 gate (acc:int, blk:int, b:int) -> int (effect(mmap)); calls keccak_f1600.
effect(mmap) fn md87_sp_abs_blk_step(acc:int, blk:int, b:int) -> int =
  let src = acc & 262143 in
  let words = (acc >> 18) & 31 in
  let off = src + blk * words * 8 in
  let _r = iterate(md_sp_abs_q_step, words, off, b) in
  let _f = keccak_f1600(b) in
  acc + ((_r + _f) & 0);

/// ML-DSA-87 gate helper `sp_abs_slice` (sp abs slice) (b:int, src_off:int, len:int) -> int (effect(mmap)); calls md_get32, pk_put32_u64.
effect(mmap) fn sp_abs_slice(b:int, src_off:int, len:int) -> int =
  let rate = md_get32(b, 1792) in
  let pos = md_get32(b, 1796) in
  (pos == 0 && len >= rate && (rate & 7) == 0) ? (
    let full = len / rate in
    let rem = len - full * rate in
    let _b = iterate(md87_sp_abs_blk_step, full, src_off | ((rate >> 3) << 18), b) in
    let roff = src_off + full * rate in
    let rq = rem >> 3 in
    let _q = rq > 0 ? iterate(md_sp_abs_q_step, rq, roff, b) : 0 in
    let _p = pk_put32_u64(b, 1796, rq * 8) in
    let _s = pk_put32_u64(b, 1800, roff + rq * 8) in
    let rt = rem - rq * 8 in
    let _t = rt > 0 ? iterate(md_sp_abs_step, rt, (_p + _s) & 0, b) : 0 in
    (_b + _q + _p + _s + _t) & 0
  ) : (
    let _s = pk_put32_u64(b, 1800, src_off) in
    ((pos & 7) == 0 && (len & 7) == 0 && pos + len < rate) ?
      (let _r = iterate(md_sp_abs_q_step, len >> 3, src_off | (pos << 18), b) in pk_put32_u64(b, 1796, pos + len) + (_r & 0)) :
      iterate(md_sp_abs_step, len, _s & 0, b)
  );

/// ML-DSA-87 gate helper `sp_fin` (sp fin) (b:int, suffix:int) -> int (effect(mmap)); calls md_get32, md_sb, md_u8, keccak_f1600.
effect(mmap) fn sp_fin(b:int, suffix:int) -> int =
  let rate = md_get32(b, 1792) in
  let pos = md_get32(b, 1796) in
  let _p0 = md_sb(b, pos, md_u8(b, pos) ^ suffix) in
  let _p1 = md_sb(b, rate - 1, md_u8(b, rate - 1) ^ 128) in
  let _f = keccak_f1600(b) in
  let _r = pk_put32_u64(b, 1796, 0) in
  (_p0 + _p1 + _f + _r) & 0;

/// ML-DSA-87 gate helper `sp_sq_byte` (sp sq byte) (b:int) -> int (effect(mmap)); calls md_get32, md_u8, keccak_f1600, pk_put32_u64.
effect(mmap) fn sp_sq_byte(b:int) -> int =
  let rate = md_get32(b, 1792) in
  let pos = md_get32(b, 1796) in
  let v = md_u8(b, pos) in
  let np = pos + 1 in
  let _u = np == rate ? (let _f = keccak_f1600(b) in pk_put32_u64(b, 1796, 0)) : pk_put32_u64(b, 1796, np) in
  (v + (_u & 0)) & 255;

/// Iteration step helper `sp_sq_step` (sp sq step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32, md_sb, sp_sq_byte.
effect(mmap) fn sp_sq_step(acc:int, i:int, b:int) -> int =
  let dst = md_get32(b, 1804) in
  let _s = md_sb(b, dst + i, sp_sq_byte(b)) in
  acc + (_s & 0);

/// Iteration step helper `md_sp_sq_q_step` (md sp sq q step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_put_u64.
effect(mmap) fn md_sp_sq_q_step(acc:int, i:int, b:int) -> int =
  let dst = acc & 262143 in
  let pos = (acc >> 18) & 255 in
  let _x = md_put_u64(b, dst + i * 8, buf_u64(b, pos + i * 8)) in
  acc + _x;

/// Iteration step helper `md_sp_sq_blk_step` (md sp sq blk step) for ML-DSA-87 gate (acc:int, blk:int, b:int) -> int (effect(mmap)); calls keccak_f1600.
effect(mmap) fn md_sp_sq_blk_step(acc:int, blk:int, b:int) -> int =
  let dst = acc & 262143 in
  let words = (acc >> 18) & 31 in
  let off = dst + blk * words * 8 in
  let _r = iterate(md_sp_sq_q_step, words, off, b) in
  let _f = keccak_f1600(b) in
  acc + ((_r + _f) & 0);

/// ML-DSA-87 gate helper `sp_sq_slice` (sp sq slice) (b:int, dst_off:int, len:int) -> int (effect(mmap)); calls md_get32, pk_put32_u64.
effect(mmap) fn sp_sq_slice(b:int, dst_off:int, len:int) -> int =
  let rate = md_get32(b, 1792) in
  let pos = md_get32(b, 1796) in
  (pos == 0 && len >= rate && (rate & 7) == 0) ? (
    let full = len / rate in
    let rem = len - full * rate in
    let _b = iterate(md_sp_sq_blk_step, full, dst_off | ((rate >> 3) << 18), b) in
    let roff = dst_off + full * rate in
    let rq = rem >> 3 in
    let _q = rq > 0 ? iterate(md_sp_sq_q_step, rq, roff, b) : 0 in
    let _p = pk_put32_u64(b, 1796, rq * 8) in
    let _d = pk_put32_u64(b, 1804, roff + rq * 8) in
    let rt = rem - rq * 8 in
    let _t = rt > 0 ? iterate(sp_sq_step, rt, (_p + _d) & 0, b) : 0 in
    (_b + _q + _p + _d + _t) & 0
  ) : (
    let _d = pk_put32_u64(b, 1804, dst_off) in
    ((pos & 7) == 0 && (len & 7) == 0 && pos + len < rate) ?
      (let _r = iterate(md_sp_sq_q_step, len >> 3, dst_off | (pos << 18), b) in pk_put32_u64(b, 1796, pos + len) + (_r & 0)) :
      iterate(sp_sq_step, len, _d & 0, b)
  );

// ---- Byte/u64 helpers ----
/// Iteration step helper `md_copy_q_step` (md copy q step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32, md_put_u64.
effect(mmap) fn md_copy_q_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) in
  let dst = md_get32(b, 1804) in
  acc + md_put_u64(b, dst + i * 8, buf_u64(b, src + i * 8));

/// Iteration step helper `md_copy_step` (md copy step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32, md_sb, md_u8.
effect(mmap) fn md_copy_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) in
  let dst = md_get32(b, 1804) in
  let _s = md_sb(b, dst + i, md_u8(b, src + i)) in
  acc + (_s & 0);

/// ML-DSA-87 gate helper `md87_md_copy` (md87 md copy) (b:int, src:int, dst:int, len:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn md87_md_copy(b:int, src:int, dst:int, len:int) -> int =
  let _0 = pk_put32_u64(b, 1800, src) in
  let _1 = pk_put32_u64(b, 1804, dst) in
  (len & 7) == 0 ? iterate(md_copy_q_step, len >> 3, (_0 + _1) & 0, b) :
  iterate(md_copy_step, len, (_0 + _1) & 0, b);

/// Iteration step helper `md_eq_q_step` (md eq q step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32.
effect(mmap) fn md_eq_q_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) in
  let dst = md_get32(b, 1804) in
  acc | (buf_u64(b, src + i * 8) ^ buf_u64(b, dst + i * 8));

/// Iteration step helper `md87_md_eq_step` (md87 md eq step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32, md_u8.
effect(mmap) fn md87_md_eq_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) in
  let dst = md_get32(b, 1804) in
  acc | (md_u8(b, src + i) ^ md_u8(b, dst + i));

/// ML-DSA-87 gate helper `md_eq` (md eq) (b:int, a_off:int, b_off:int, len:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn md_eq(b:int, a_off:int, b_off:int, len:int) -> int =
  let _0 = pk_put32_u64(b, 1800, a_off) in
  let _1 = pk_put32_u64(b, 1804, b_off) in
  ((len & 7) == 0 ? iterate(md_eq_q_step, len >> 3, (_0 + _1) & 0, b) :
   iterate(md87_md_eq_step, len, (_0 + _1) & 0, b)) == 0 ? 1 : 0;

// ---- Field math mod q = 8380417 ----
/// ML-DSA-87 gate helper `md_mod_q` (md mod q) (x:int) -> int (pure).
fn md_mod_q(x:int) -> int =
  let r = x - (x / 8380417) * 8380417 in
  r < 0 ? r + 8380417 : r;

/// ML-DSA-87 gate helper `mod_pm` (mod pm) (r:int, alpha:int) -> int (pure).
fn mod_pm(r:int, alpha:int) -> int =
  let m = r - (r / alpha) * alpha in
  let m2 = m < 0 ? m + alpha : m in
  m2 > (alpha >> 1) ? m2 - alpha : m2;

/// ML-DSA-87 gate helper `inf_norm_c` (inf norm c) (x:int) -> int (pure); calls md_mod_q.
fn inf_norm_c(x:int) -> int =
  let v = md_mod_q(x) in
  let neg = 8380417 - v in
  v < neg ? v : neg;

/// ML-DSA-87 gate helper `bitrev8` (bitrev8) (x:int) -> int (pure).
fn bitrev8(x:int) -> int =
  ((x & 1) << 7) | ((x & 2) << 5) | ((x & 4) << 3) | ((x & 8) << 1) |
  ((x & 16) >> 1) | ((x & 32) >> 3) | ((x & 64) >> 5) | ((x & 128) >> 7);

/// Iteration step helper `md_pow_mod_step` (md pow mod step) for ML-DSA-87 gate (acc:int, bit:int, exp:int) -> int (pure); calls md_mod_q.
fn md_pow_mod_step(acc:int, bit:int, exp:int) -> int =
  let base = (acc >> 32) & 16777215 in
  let res = acc & 16777215 in
  let nres = ((exp >> bit) & 1) == 1 ? md_mod_q(res * base) : res in
  let nbase = md_mod_q(base * base) in
  (nbase << 32) | nres;

/// ML-DSA-87 gate helper `md_pow_mod_q` (md pow mod q) (base:int, exp:int) -> int (pure); calls md_mod_q.
fn md_pow_mod_q(base:int, exp:int) -> int =
  iterate(md_pow_mod_step, 10, (md_mod_q(base) << 32) | 1, exp) & 16777215;

/// Iteration step helper `md_init_zetas_step` (md init zetas step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls pk_put32_u64, md_pow_mod_q, bitrev8.
effect(mmap) fn md_init_zetas_step(acc:int, i:int, b:int) -> int =
  let _0 = pk_put32_u64(b, 2048 + i * 4, md_pow_mod_q(1753, bitrev8(i))) in
  acc + (_0 & 0);

/// ML-DSA-87 gate helper `md87_md_init_zetas` (md87 md init zetas) (b:int) -> int (effect(mmap)).
effect(mmap) fn md87_md_init_zetas(b:int) -> int =
  iterate(md_init_zetas_step, 256, 0, b);

/// ML-DSA-87 gate helper `pg` (pg) (b:int, poff:int, i:int) -> int (effect(mmap)); calls md_get32.
effect(mmap) fn pg(b:int, poff:int, i:int) -> int = md_get32(b, poff + i * 4);
/// ML-DSA-87 gate helper `ps` (ps) (b:int, poff:int, i:int, v:int) -> int (effect(mmap)); calls pk_put32_u64, md_mod_q.
effect(mmap) fn ps(b:int, poff:int, i:int, v:int) -> int = pk_put32_u64(b, poff + i * 4, md_mod_q(v));

// ---- Fast 3-fold Solinas / branch-free reduction mod q = 8380417 = 2^23 - 2^13 + 1 ----
/// ML-DSA-87 gate helper `md87_sol_q` (md87 sol q) (x:int) -> int (pure).
fn md87_sol_q(x:int) -> int =
  let t1 = x >> 23 in
  let x1 = (x & 8388607) + (t1 << 13) - t1 in
  let t2 = x1 >> 23 in
  let x2 = (x1 & 8388607) + (t2 << 13) - t2 in
  let t3 = x2 >> 23 in
  let x3 = (x2 & 8388607) + (t3 << 13) - t3 in
  x3 >= 8380417 ? x3 - 8380417 : x3;

/// ML-DSA-87 gate helper `sub_q` (sub q) (x:int) -> int (pure).
fn sub_q(x:int) -> int = x >= 8380417 ? x - 8380417 : x;

// ---- NTT / NTT^{-1} (FIPS 204, packed meta + 2x u64 butterflies + Solinas) ----
/// Iteration step helper `md_ntt_bfly2_step` (md ntt bfly2 step) for ML-DSA-87 gate (acc:int, p_off:int, b:int) -> int (effect(mmap)); calls md87_sol_q, sub_q.
effect(mmap) fn md_ntt_bfly2_step(acc:int, p_off:int, b:int) -> int =
  let poff = acc & 262143 in
  let start = (acc >> 18) & 255 in
  let len = (acc >> 26) & 255 in
  let zeta = (acc >> 34) & 8388607 in
  let o0 = poff + (start + p_off * 2) * 4 in
  let o1 = o0 + len * 4 in
  let uw = buf_u64(b, o0) in
  let vw = buf_u64(b, o1) in
  let u0 = uw & 4294967295 in
  let u1 = (uw >> 32) & 4294967295 in
  let t0 = md87_sol_q(zeta * (vw & 4294967295)) in
  let t1 = md87_sol_q(zeta * ((vw >> 32) & 4294967295)) in
  let s0 = sub_q(u0 + t0) in
  let s1 = sub_q(u1 + t1) in
  let d0 = u0 < t0 ? u0 - t0 + 8380417 : u0 - t0 in
  let d1 = u1 < t1 ? u1 - t1 + 8380417 : u1 - t1 in
  let _0 = buf_set_u64(b, o0, s0 | (s1 << 32)) & 0 in
  let _1 = buf_set_u64(b, o1, d0 | (d1 << 32)) & 0 in
  acc + ((_0 + _1) & 0);

/// Iteration step helper `ntt_bfly1_step` (ntt bfly1 step) for ML-DSA-87 gate (acc:int, grp:int, b:int) -> int (effect(mmap)); calls md_get32, md87_sol_q, sub_q.
effect(mmap) fn ntt_bfly1_step(acc:int, grp:int, b:int) -> int =
  let zeta = md_get32(b, 2560 + grp * 4) in
  let o = acc + grp * 8 in
  let w = buf_u64(b, o) in
  let u = w & 4294967295 in
  let t = md87_sol_q(zeta * ((w >> 32) & 4294967295)) in
  let s = sub_q(u + t) in
  let d = u < t ? u - t + 8380417 : u - t in
  let _1 = buf_set_u64(b, o, s | (d << 32)) & 0 in
  acc + _1;

/// Iteration step helper `md87_ntt_grp_step` (md87 ntt grp step) for ML-DSA-87 gate (acc:int, grp:int, b:int) -> int (effect(mmap)); calls md_get32.
effect(mmap) fn md87_ntt_grp_step(acc:int, grp:int, b:int) -> int =
  let poff = acc & 262143 in
  let len = (acc >> 18) & 255 in
  let k0 = (acc >> 26) & 255 in
  let zeta = md_get32(b, 2048 + (k0 + grp) * 4) in
  let meta = poff | ((grp * 2 * len) << 18) | (len << 26) | (zeta << 34) in
  let _r = iterate(md_ntt_bfly2_step, len >> 1, meta, b) in
  acc + (_r & 0);

/// ML-DSA-87 gate helper `md_poly_ntt` (md poly ntt) (b:int, poff:int) -> int (effect(mmap)).
effect(mmap) fn md_poly_ntt(b:int, poff:int) -> int =
  let _0 = iterate(md87_ntt_grp_step, 1,  poff | (128 << 18) | (1  << 26), b) in
  let _1 = iterate(md87_ntt_grp_step, 2,  poff | (64  << 18) | (2  << 26), b) in
  let _2 = iterate(md87_ntt_grp_step, 4,  poff | (32  << 18) | (4  << 26), b) in
  let _3 = iterate(md87_ntt_grp_step, 8,  poff | (16  << 18) | (8  << 26), b) in
  let _4 = iterate(md87_ntt_grp_step, 16, poff | (8   << 18) | (16 << 26), b) in
  let _5 = iterate(md87_ntt_grp_step, 32, poff | (4   << 18) | (32 << 26), b) in
  let _6 = iterate(md87_ntt_grp_step, 64, poff | (2   << 18) | (64 << 26), b) in
  let _7 = iterate(ntt_bfly1_step, 128, poff, b) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

/// Iteration step helper `md_inv_bfly2_step` (md inv bfly2 step) for ML-DSA-87 gate (acc:int, p_off:int, b:int) -> int (effect(mmap)); calls sub_q, md87_sol_q.
effect(mmap) fn md_inv_bfly2_step(acc:int, p_off:int, b:int) -> int =
  let poff = acc & 262143 in
  let start = (acc >> 18) & 255 in
  let len = (acc >> 26) & 255 in
  let zeta = (acc >> 34) & 8388607 in
  let o0 = poff + (start + p_off * 2) * 4 in
  let o1 = o0 + len * 4 in
  let tw = buf_u64(b, o0) in
  let vw = buf_u64(b, o1) in
  let t0 = tw & 4294967295 in
  let t1 = (tw >> 32) & 4294967295 in
  let v0 = vw & 4294967295 in
  let v1 = (vw >> 32) & 4294967295 in
  let s0 = sub_q(t0 + v0) in
  let s1 = sub_q(t1 + v1) in
  let d0 = md87_sol_q(zeta * (t0 < v0 ? t0 - v0 + 8380417 : t0 - v0)) in
  let d1 = md87_sol_q(zeta * (t1 < v1 ? t1 - v1 + 8380417 : t1 - v1)) in
  let _0 = buf_set_u64(b, o0, s0 | (s1 << 32)) & 0 in
  let _1 = buf_set_u64(b, o1, d0 | (d1 << 32)) & 0 in
  acc + ((_0 + _1) & 0);

/// Iteration step helper `inv_bfly1_step` (inv bfly1 step) for ML-DSA-87 gate (acc:int, grp:int, b:int) -> int (effect(mmap)); calls md_get32, sub_q, md87_sol_q.
effect(mmap) fn inv_bfly1_step(acc:int, grp:int, b:int) -> int =
  let zeta = 8380417 - md_get32(b, 3068 - grp * 4) in
  let o = acc + grp * 8 in
  let w = buf_u64(b, o) in
  let t = w & 4294967295 in
  let v = (w >> 32) & 4294967295 in
  let s = sub_q(t + v) in
  let d = md87_sol_q(zeta * (t < v ? t - v + 8380417 : t - v)) in
  let _1 = buf_set_u64(b, o, s | (d << 32)) & 0 in
  acc + _1;

/// Iteration step helper `inv_grp_step` (inv grp step) for ML-DSA-87 gate (acc:int, grp:int, b:int) -> int (effect(mmap)); calls md_get32.
effect(mmap) fn inv_grp_step(acc:int, grp:int, b:int) -> int =
  let poff = acc & 262143 in
  let len = (acc >> 18) & 255 in
  let k0 = (acc >> 26) & 255 in
  let zeta = 8380417 - md_get32(b, 2048 + (k0 - grp) * 4) in
  let meta = poff | ((grp * 2 * len) << 18) | (len << 26) | (zeta << 34) in
  let _r = iterate(md_inv_bfly2_step, len >> 1, meta, b) in
  acc + (_r & 0);

/// Iteration step helper `md_inv_scale_step` (md inv scale step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md87_sol_q.
effect(mmap) fn md_inv_scale_step(acc:int, i:int, b:int) -> int =
  let o = acc + i * 8 in
  let w = buf_u64(b, o) in
  let c0 = md87_sol_q((w & 4294967295) * 8347681) in
  let c1 = md87_sol_q(((w >> 32) & 4294967295) * 8347681) in
  let _0 = buf_set_u64(b, o, c0 | (c1 << 32)) & 0 in
  acc + _0;

/// ML-DSA-87 gate helper `md_poly_inv_ntt` (md poly inv ntt) (b:int, poff:int) -> int (effect(mmap)).
effect(mmap) fn md_poly_inv_ntt(b:int, poff:int) -> int =
  let _0 = iterate(inv_bfly1_step, 128, poff, b) in
  let _1 = iterate(inv_grp_step, 64, poff | (2   << 18) | (127 << 26), b) in
  let _2 = iterate(inv_grp_step, 32, poff | (4   << 18) | (63  << 26), b) in
  let _3 = iterate(inv_grp_step, 16, poff | (8   << 18) | (31  << 26), b) in
  let _4 = iterate(inv_grp_step, 8,  poff | (16  << 18) | (15  << 26), b) in
  let _5 = iterate(inv_grp_step, 4,  poff | (32  << 18) | (7   << 26), b) in
  let _6 = iterate(inv_grp_step, 2,  poff | (64  << 18) | (3   << 26), b) in
  let _7 = iterate(inv_grp_step, 1,  poff | (128 << 18) | (1   << 26), b) in
  iterate(md_inv_scale_step, 128, poff, b) & 0;

/// Iteration step helper `md_poly_zero_step` (md poly zero step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)).
effect(mmap) fn md_poly_zero_step(acc:int, i:int, b:int) -> int =
  let _0 = buf_set_u64(b, acc + i * 8, 0) & 0 in acc + _0;

/// ML-DSA-87 gate helper `md_poly_zero` (md poly zero) (b:int, poff:int) -> int (effect(mmap)).
effect(mmap) fn md_poly_zero(b:int, poff:int) -> int =
  iterate(md_poly_zero_step, 128, poff, b) & 0;

/// ML-DSA-87 gate helper `poly_copy` (poly copy) (b:int, src:int, dst:int) -> int (effect(mmap)); calls md87_md_copy.
effect(mmap) fn poly_copy(b:int, src:int, dst:int) -> int = md87_md_copy(b, src, dst, 1024);

/// Iteration step helper `md_poly_mul_acc_step` (md poly mul acc step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls sub_q, md87_sol_q.
effect(mmap) fn md_poly_mul_acc_step(acc:int, i:int, b:int) -> int =
  let a = acc & 262143 in let c = (acc >> 18) & 262143 in let d = (acc >> 36) & 262143 in
  let o = i * 8 in
  let aw = buf_u64(b, a + o) in
  let cw = buf_u64(b, c + o) in
  let dw = buf_u64(b, d + o) in
  let r0 = sub_q((dw & 4294967295) + md87_sol_q((aw & 4294967295) * (cw & 4294967295))) in
  let r1 = sub_q(((dw >> 32) & 4294967295) + md87_sol_q(((aw >> 32) & 4294967295) * ((cw >> 32) & 4294967295))) in
  let _0 = buf_set_u64(b, d + o, r0 | (r1 << 32)) & 0 in
  acc + _0;

/// ML-DSA-87 gate helper `md_poly_mul_acc` (md poly mul acc) (b:int, a:int, c:int, d:int) -> int (effect(mmap)).
effect(mmap) fn md_poly_mul_acc(b:int, a:int, c:int, d:int) -> int =
  iterate(md_poly_mul_acc_step, 128, a | (c << 18) | (d << 36), b);

/// Iteration step helper `poly_mul_step` (poly mul step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md87_sol_q.
effect(mmap) fn poly_mul_step(acc:int, i:int, b:int) -> int =
  let a = acc & 262143 in let c = (acc >> 18) & 262143 in let d = (acc >> 36) & 262143 in
  let o = i * 8 in
  let aw = buf_u64(b, a + o) in
  let cw = buf_u64(b, c + o) in
  let r0 = md87_sol_q((aw & 4294967295) * (cw & 4294967295)) in
  let r1 = md87_sol_q(((aw >> 32) & 4294967295) * ((cw >> 32) & 4294967295)) in
  let _0 = buf_set_u64(b, d + o, r0 | (r1 << 32)) & 0 in
  acc + _0;

/// ML-DSA-87 gate helper `poly_mul_ntt` (poly mul ntt) (b:int, a:int, c:int, d:int) -> int (effect(mmap)).
effect(mmap) fn poly_mul_ntt(b:int, a:int, c:int, d:int) -> int =
  iterate(poly_mul_step, 128, a | (c << 18) | (d << 36), b);

/// Iteration step helper `md_poly_add_step` (md poly add step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls sub_q.
effect(mmap) fn md_poly_add_step(acc:int, i:int, b:int) -> int =
  let a = acc & 262143 in let d = (acc >> 18) & 262143 in
  let o = i * 8 in
  let aw = buf_u64(b, a + o) in
  let dw = buf_u64(b, d + o) in
  let r0 = sub_q((dw & 4294967295) + (aw & 4294967295)) in
  let r1 = sub_q(((dw >> 32) & 4294967295) + ((aw >> 32) & 4294967295)) in
  let _0 = buf_set_u64(b, d + o, r0 | (r1 << 32)) & 0 in
  acc + _0;

/// ML-DSA-87 gate helper `md_poly_add_to` (md poly add to) (b:int, d:int, a:int) -> int (effect(mmap)).
effect(mmap) fn md_poly_add_to(b:int, d:int, a:int) -> int =
  iterate(md_poly_add_step, 128, a | (d << 18), b);

/// Iteration step helper `md_poly_sub_step` (md poly sub step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32.
effect(mmap) fn md_poly_sub_step(acc:int, i:int, b:int) -> int =
  let a = md_get32(b, 1800) in let d = md_get32(b, 1824) in
  let o = i * 8 in
  let aw = buf_u64(b, a + o) in
  let dw = buf_u64(b, d + o) in
  let d0 = dw & 4294967295 in
  let a0 = aw & 4294967295 in
  let d1 = (dw >> 32) & 4294967295 in
  let a1 = (aw >> 32) & 4294967295 in
  let r0 = d0 < a0 ? d0 - a0 + 8380417 : d0 - a0 in
  let r1 = d1 < a1 ? d1 - a1 + 8380417 : d1 - a1 in
  let _0 = buf_set_u64(b, d + o, r0 | (r1 << 32)) & 0 in
  acc + _0;

/// ML-DSA-87 gate helper `md_poly_sub_from` (md poly sub from) (b:int, d:int, a:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn md_poly_sub_from(b:int, d:int, a:int) -> int =
  let _0 = pk_put32_u64(b, 1800, a) in let _1 = pk_put32_u64(b, 1824, d) in
  iterate(md_poly_sub_step, 128, (_0+_1) & 0, b);

/// Iteration step helper `poly_inf_step` (poly inf step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32, inf_norm_c, pg.
effect(mmap) fn poly_inf_step(acc:int, i:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let v = inf_norm_c(pg(b, poff, i)) in
  v > acc ? v : acc;

/// ML-DSA-87 gate helper `md87_poly_inf_norm` (md87 poly inf norm) (b:int, poff:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn md87_poly_inf_norm(b:int, poff:int) -> int =
  let _p = pk_put32_u64(b, 1824, poff) in iterate(poly_inf_step, 256, 0, b);

// ---- Decompose / Power2Round / HighBits / LowBits / Hints (gamma2=261888) ----
/// ML-DSA-87 gate helper `p2r_r0` (p2r r0) (r:int) -> int (pure); calls mod_pm, md_mod_q.
fn p2r_r0(r:int) -> int = mod_pm(md_mod_q(r), 8192);
/// ML-DSA-87 gate helper `p2r_r1` (p2r r1) (r:int) -> int (pure); calls md_mod_q, p2r_r0.
fn p2r_r1(r:int) -> int = (md_mod_q(r) - p2r_r0(r)) >> 13;

/// ML-DSA-87 gate helper `dec_r1` (dec r1) (r:int) -> int (pure); calls md_mod_q, mod_pm.
fn dec_r1(r:int) -> int =
  let rm = md_mod_q(r) in
  let r0 = mod_pm(rm, 523776) in
  (rm - r0) == 8380416 ? 0 : (rm - r0) / 523776;

/// ML-DSA-87 gate helper `dec_r0` (dec r0) (r:int) -> int (pure); calls md_mod_q, mod_pm.
fn dec_r0(r:int) -> int =
  let rm = md_mod_q(r) in
  let r0 = mod_pm(rm, 523776) in
  (rm - r0) == 8380416 ? r0 - 1 : r0;

/// ML-DSA-87 gate helper `make_hint` (make hint) (z:int, r:int) -> int (pure); calls dec_r1.
fn make_hint(z:int, r:int) -> int =
  dec_r1(r) != dec_r1(r + z) ? 1 : 0;

/// ML-DSA-87 gate helper `use_hint` (use hint) (h:int, r:int) -> int (pure); calls dec_r1, dec_r0.
fn use_hint(h:int, r:int) -> int =
  let r1 = dec_r1(r) in
  let r0 = dec_r0(r) in
  h == 0 ? r1 : (r0 > 0 ? ((r1 + 1) & 15) : ((r1 - 1) & 15));

// ---- RejNTTPoly (SHAKE128(rho || s || r)) ----
/// Iteration step helper `md87_rej_ntt_step` (md87 rej ntt step) for ML-DSA-87 gate (acc:int, tr:int, b:int) -> int (effect(mmap)); calls md_u8, pk_put32_u64.
effect(mmap) fn md87_rej_ntt_step(acc:int, tr:int, b:int) -> int =
  let poff = acc & 262143 in
  let cnt = (acc >> 18) & 511 in
  cnt >= 256 ? acc : (
    let o = 28672 + tr * 3 in
    let v = md_u8(b, o) | (md_u8(b, o + 1) << 8) | ((md_u8(b, o + 2) & 127) << 16) in
    v < 8380417 ? (
      let _w = pk_put32_u64(b, poff + cnt * 4, v) in
      poff | ((cnt + 1) << 18) | (_w & 0)
    ) : acc
  );

/// ML-DSA-87 gate helper `md87_rej_ntt_poly` (md87 rej ntt poly) (b:int, rho_off:int, s_byte:int, r_byte:int, poff:int) -> int (effect(mmap)); calls md_sp_reset, sp_abs_slice, md_sp_abs_byte, sp_fin.
effect(mmap) fn md87_rej_ntt_poly(b:int, rho_off:int, s_byte:int, r_byte:int, poff:int) -> int =
  let _0 = md_sp_reset(b, 168) in
  let _1 = sp_abs_slice(b, rho_off, 32) in
  let _2 = md_sp_abs_byte(b, s_byte) in
  let _3 = md_sp_abs_byte(b, r_byte) in
  let _4 = sp_fin(b, 31) in
  let _5 = sp_sq_slice(b, 28672, 1000) in
  iterate(md87_rej_ntt_step, 333, poff | ((_0+_1+_2+_3+_4+_5) & 0), b) & 0;

// ---- RejBoundedPoly (eta=2, SHAKE256(rho_p || nonce_le16)) ----
/// ML-DSA-87 gate helper `rej_bnd_push_acc` (rej bnd push acc) (b:int, acc:int, z:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn rej_bnd_push_acc(b:int, acc:int, z:int) -> int =
  let cnt = (acc >> 18) & 511 in
  (cnt < 256 && z < 15) ? (
    let poff = acc & 262143 in
    let zm = z >= 10 ? z - 10 : (z >= 5 ? z - 5 : z) in
    let v = zm <= 2 ? 2 - zm : 8380419 - zm in
    let _w = pk_put32_u64(b, poff + cnt * 4, v) in
    poff | ((cnt + 1) << 18) | (_w & 0)
  ) : acc;

/// Iteration step helper `rej_bnd_step` (rej bnd step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_u8, rej_bnd_push_acc.
effect(mmap) fn rej_bnd_step(acc:int, i:int, b:int) -> int =
  let bv = md_u8(b, 28672 + i) in
  let a1 = rej_bnd_push_acc(b, acc, bv & 15) in
  rej_bnd_push_acc(b, a1, bv >> 4);

/// ML-DSA-87 gate helper `md87_rej_bounded_poly` (md87 rej bounded poly) (b:int, rhop_off:int, nonce:int, poff:int) -> int (effect(mmap)); calls md_sp_reset, sp_abs_slice, md_sp_abs_byte, sp_fin.
effect(mmap) fn md87_rej_bounded_poly(b:int, rhop_off:int, nonce:int, poff:int) -> int =
  let _0 = md_sp_reset(b, 136) in
  let _1 = sp_abs_slice(b, rhop_off, 64) in
  let _2 = md_sp_abs_byte(b, nonce & 255) in
  let _3 = md_sp_abs_byte(b, (nonce >> 8) & 255) in
  let _4 = sp_fin(b, 31) in
  let _5 = sp_sq_slice(b, 28672, 512) in
  iterate(rej_bnd_step, 512, poff | ((_0+_1+_2+_3+_4+_5) & 0), b) & 0;

/// ---- BitPack / BitUnpack ----
/// s: 3 bits, offset=2 (8 coeffs -> 3 bytes, 32 groups = 96 B)
effect(mmap) fn pack_s_step(acc:int, i:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let dst = md_get32(b, 1804) + i * 3 in
  let idx = i * 8 in
  let v0 = (2 - (pg(b, poff, idx) <= 2 ? pg(b, poff, idx) : pg(b, poff, idx) - 8380417)) & 7 in
  let v1 = (2 - (pg(b, poff, idx + 1) <= 2 ? pg(b, poff, idx + 1) : pg(b, poff, idx + 1) - 8380417)) & 7 in
  let v2 = (2 - (pg(b, poff, idx + 2) <= 2 ? pg(b, poff, idx + 2) : pg(b, poff, idx + 2) - 8380417)) & 7 in
  let v3 = (2 - (pg(b, poff, idx + 3) <= 2 ? pg(b, poff, idx + 3) : pg(b, poff, idx + 3) - 8380417)) & 7 in
  let v4 = (2 - (pg(b, poff, idx + 4) <= 2 ? pg(b, poff, idx + 4) : pg(b, poff, idx + 4) - 8380417)) & 7 in
  let v5 = (2 - (pg(b, poff, idx + 5) <= 2 ? pg(b, poff, idx + 5) : pg(b, poff, idx + 5) - 8380417)) & 7 in
  let v6 = (2 - (pg(b, poff, idx + 6) <= 2 ? pg(b, poff, idx + 6) : pg(b, poff, idx + 6) - 8380417)) & 7 in
  let v7 = (2 - (pg(b, poff, idx + 7) <= 2 ? pg(b, poff, idx + 7) : pg(b, poff, idx + 7) - 8380417)) & 7 in
  let w = v0 | (v1 << 3) | (v2 << 6) | (v3 << 9) | (v4 << 12) | (v5 << 15) | (v6 << 18) | (v7 << 21) in
  let _0 = md_sb(b, dst, w) in
  let _1 = md_sb(b, dst + 1, w >> 8) in
  let _2 = md_sb(b, dst + 2, w >> 16) in
  acc + ((_0 + _1 + _2) & 0);

/// ML-DSA-87 gate helper `bit_pack_s` (bit pack s) (b:int, poff:int, dst:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn bit_pack_s(b:int, poff:int, dst:int) -> int =
  let _0 = pk_put32_u64(b, 1824, poff) in let _1 = pk_put32_u64(b, 1804, dst) in
  iterate(pack_s_step, 32, (_0+_1) & 0, b);

/// Iteration step helper `unpack_s_step` (unpack s step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32, md_u8, ps.
effect(mmap) fn unpack_s_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) + i * 3 in
  let poff = md_get32(b, 1824) in
  let idx = i * 8 in
  let w = md_u8(b, src) | (md_u8(b, src + 1) << 8) | (md_u8(b, src + 2) << 16) in
  let _0 = ps(b, poff, idx, 2 - (w & 7) + 8380417) in
  let _1 = ps(b, poff, idx + 1, 2 - ((w >> 3) & 7) + 8380417) in
  let _2 = ps(b, poff, idx + 2, 2 - ((w >> 6) & 7) + 8380417) in
  let _3 = ps(b, poff, idx + 3, 2 - ((w >> 9) & 7) + 8380417) in
  let _4 = ps(b, poff, idx + 4, 2 - ((w >> 12) & 7) + 8380417) in
  let _5 = ps(b, poff, idx + 5, 2 - ((w >> 15) & 7) + 8380417) in
  let _6 = ps(b, poff, idx + 6, 2 - ((w >> 18) & 7) + 8380417) in
  let _7 = ps(b, poff, idx + 7, 2 - ((w >> 21) & 7) + 8380417) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

/// ML-DSA-87 gate helper `bit_unpack_s` (bit unpack s) (b:int, src:int, poff:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn bit_unpack_s(b:int, src:int, poff:int) -> int =
  let _0 = pk_put32_u64(b, 1800, src) in let _1 = pk_put32_u64(b, 1824, poff) in
  iterate(unpack_s_step, 32, (_0+_1) & 0, b);

/// t1: 10 bits (4 coeffs -> 5 bytes, 64 groups = 320 B)
effect(mmap) fn pack_t1_step(acc:int, i:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let dst = md_get32(b, 1804) + i * 5 in
  let idx = i * 4 in
  let c0 = pg(b, poff, idx) & 1023 in
  let c1 = pg(b, poff, idx + 1) & 1023 in
  let c2 = pg(b, poff, idx + 2) & 1023 in
  let c3 = pg(b, poff, idx + 3) & 1023 in
  let _0 = md_sb(b, dst, c0) in
  let _1 = md_sb(b, dst + 1, (c0 >> 8) | (c1 << 2)) in
  let _2 = md_sb(b, dst + 2, (c1 >> 6) | (c2 << 4)) in
  let _3 = md_sb(b, dst + 3, (c2 >> 4) | (c3 << 6)) in
  let _4 = md_sb(b, dst + 4, c3 >> 2) in
  acc + ((_0+_1+_2+_3+_4) & 0);

/// ML-DSA-87 gate helper `bit_pack_t1` (bit pack t1) (b:int, poff:int, dst:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn bit_pack_t1(b:int, poff:int, dst:int) -> int =
  let _0 = pk_put32_u64(b, 1824, poff) in let _1 = pk_put32_u64(b, 1804, dst) in
  iterate(pack_t1_step, 64, (_0+_1) & 0, b);

/// Iteration step helper `unpack_t1_step` (unpack t1 step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32, md_u8, ps.
effect(mmap) fn unpack_t1_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) + i * 5 in
  let poff = md_get32(b, 1824) in
  let idx = i * 4 in
  let s0 = md_u8(b, src) in let s1 = md_u8(b, src + 1) in
  let s2 = md_u8(b, src + 2) in let s3 = md_u8(b, src + 3) in let s4 = md_u8(b, src + 4) in
  let _0 = ps(b, poff, idx, (s0 | (s1 << 8)) & 1023) in
  let _1 = ps(b, poff, idx + 1, ((s1 >> 2) | (s2 << 6)) & 1023) in
  let _2 = ps(b, poff, idx + 2, ((s2 >> 4) | (s3 << 4)) & 1023) in
  let _3 = ps(b, poff, idx + 3, ((s3 >> 6) | (s4 << 2)) & 1023) in
  acc + ((_0+_1+_2+_3) & 0);

/// ML-DSA-87 gate helper `bit_unpack_t1` (bit unpack t1) (b:int, src:int, poff:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn bit_unpack_t1(b:int, src:int, poff:int) -> int =
  let _0 = pk_put32_u64(b, 1800, src) in let _1 = pk_put32_u64(b, 1824, poff) in
  iterate(unpack_t1_step, 64, (_0+_1) & 0, b);

/// t0: 13 bits, offset=4096 (8 coeffs -> 13 bytes, 32 groups = 416 B)
fn t0_val(x:int) -> int = 4096 - (x <= 4096 ? x : x - 8380417);

/// Iteration step helper `pack_t0_step` (pack t0 step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32, t0_val, pg, md_sb.
effect(mmap) fn pack_t0_step(acc:int, i:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let dst = md_get32(b, 1804) + i * 13 in
  let idx = i * 8 in
  let c0 = t0_val(pg(b, poff, idx)) & 8191 in
  let c1 = t0_val(pg(b, poff, idx + 1)) & 8191 in
  let c2 = t0_val(pg(b, poff, idx + 2)) & 8191 in
  let c3 = t0_val(pg(b, poff, idx + 3)) & 8191 in
  let c4 = t0_val(pg(b, poff, idx + 4)) & 8191 in
  let c5 = t0_val(pg(b, poff, idx + 5)) & 8191 in
  let c6 = t0_val(pg(b, poff, idx + 6)) & 8191 in
  let c7 = t0_val(pg(b, poff, idx + 7)) & 8191 in
  let _0  = md_sb(b, dst, c0) in
  let _1  = md_sb(b, dst + 1, (c0 >> 8) | (c1 << 5)) in
  let _2  = md_sb(b, dst + 2, c1 >> 3) in
  let _3  = md_sb(b, dst + 3, (c1 >> 11) | (c2 << 2)) in
  let _4  = md_sb(b, dst + 4, (c2 >> 6) | (c3 << 7)) in
  let _5  = md_sb(b, dst + 5, c3 >> 1) in
  let _6  = md_sb(b, dst + 6, (c3 >> 9) | (c4 << 4)) in
  let _7  = md_sb(b, dst + 7, c4 >> 4) in
  let _8  = md_sb(b, dst + 8, (c4 >> 12) | (c5 << 1)) in
  let _9  = md_sb(b, dst + 9, (c5 >> 7) | (c6 << 6)) in
  let _10 = md_sb(b, dst + 10, c6 >> 2) in
  let _11 = md_sb(b, dst + 11, (c6 >> 10) | (c7 << 3)) in
  let _12 = md_sb(b, dst + 12, c7 >> 5) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12) & 0);

/// ML-DSA-87 gate helper `bit_pack_t0` (bit pack t0) (b:int, poff:int, dst:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn bit_pack_t0(b:int, poff:int, dst:int) -> int =
  let _0 = pk_put32_u64(b, 1824, poff) in let _1 = pk_put32_u64(b, 1804, dst) in
  iterate(pack_t0_step, 32, (_0+_1) & 0, b);

/// Iteration step helper `unpack_t0_step` (unpack t0 step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32, md_u8, ps.
effect(mmap) fn unpack_t0_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) + i * 13 in
  let poff = md_get32(b, 1824) in
  let idx = i * 8 in
  let s0 = md_u8(b, src) in let s1 = md_u8(b, src + 1) in let s2 = md_u8(b, src + 2) in
  let s3 = md_u8(b, src + 3) in let s4 = md_u8(b, src + 4) in let s5 = md_u8(b, src + 5) in
  let s6 = md_u8(b, src + 6) in let s7 = md_u8(b, src + 7) in let s8 = md_u8(b, src + 8) in
  let s9 = md_u8(b, src + 9) in let s10 = md_u8(b, src + 10) in let s11 = md_u8(b, src + 11) in
  let s12 = md_u8(b, src + 12) in
  let c0 = (s0 | (s1 << 8)) & 8191 in
  let c1 = ((s1 >> 5) | (s2 << 3) | (s3 << 11)) & 8191 in
  let c2 = ((s3 >> 2) | (s4 << 6)) & 8191 in
  let c3 = ((s4 >> 7) | (s5 << 1) | (s6 << 9)) & 8191 in
  let c4 = ((s6 >> 4) | (s7 << 4) | (s8 << 12)) & 8191 in
  let c5 = ((s8 >> 1) | (s9 << 7)) & 8191 in
  let c6 = ((s9 >> 6) | (s10 << 2) | (s11 << 10)) & 8191 in
  let c7 = ((s11 >> 3) | (s12 << 5)) & 8191 in
  let _0 = ps(b, poff, idx, 4096 - c0 + 8380417) in
  let _1 = ps(b, poff, idx + 1, 4096 - c1 + 8380417) in
  let _2 = ps(b, poff, idx + 2, 4096 - c2 + 8380417) in
  let _3 = ps(b, poff, idx + 3, 4096 - c3 + 8380417) in
  let _4 = ps(b, poff, idx + 4, 4096 - c4 + 8380417) in
  let _5 = ps(b, poff, idx + 5, 4096 - c5 + 8380417) in
  let _6 = ps(b, poff, idx + 6, 4096 - c6 + 8380417) in
  let _7 = ps(b, poff, idx + 7, 4096 - c7 + 8380417) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

/// ML-DSA-87 gate helper `bit_unpack_t0` (bit unpack t0) (b:int, src:int, poff:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn bit_unpack_t0(b:int, src:int, poff:int) -> int =
  let _0 = pk_put32_u64(b, 1800, src) in let _1 = pk_put32_u64(b, 1824, poff) in
  iterate(unpack_t0_step, 32, (_0+_1) & 0, b);

/// z: 20 bits, offset=524288 (2 coeffs -> 5 bytes, 128 groups = 640 B)
fn z_val(x:int) -> int = 524288 - (x <= 524288 ? x : x - 8380417);

/// Iteration step helper `pack_z_step` (pack z step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32, z_val, pg, md_sb.
effect(mmap) fn pack_z_step(acc:int, i:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let dst = md_get32(b, 1804) + i * 5 in
  let idx = i * 2 in
  let c0 = z_val(pg(b, poff, idx)) & 1048575 in
  let c1 = z_val(pg(b, poff, idx + 1)) & 1048575 in
  let _0 = md_sb(b, dst, c0) in
  let _1 = md_sb(b, dst + 1, c0 >> 8) in
  let _2 = md_sb(b, dst + 2, ((c0 >> 16) & 15) | ((c1 & 15) << 4)) in
  let _3 = md_sb(b, dst + 3, c1 >> 4) in
  let _4 = md_sb(b, dst + 4, c1 >> 12) in
  acc + ((_0+_1+_2+_3+_4) & 0);

/// ML-DSA-87 gate helper `bit_pack_z` (bit pack z) (b:int, poff:int, dst:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn bit_pack_z(b:int, poff:int, dst:int) -> int =
  let _0 = pk_put32_u64(b, 1824, poff) in let _1 = pk_put32_u64(b, 1804, dst) in
  iterate(pack_z_step, 128, (_0+_1) & 0, b);

/// Iteration step helper `unpack_z_step` (unpack z step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32, md_u8, ps.
effect(mmap) fn unpack_z_step(acc:int, i:int, b:int) -> int =
  let src = md_get32(b, 1800) + i * 5 in
  let poff = md_get32(b, 1824) in
  let idx = i * 2 in
  let s0 = md_u8(b, src) in let s1 = md_u8(b, src + 1) in let s2 = md_u8(b, src + 2) in
  let s3 = md_u8(b, src + 3) in let s4 = md_u8(b, src + 4) in
  let c0 = s0 | (s1 << 8) | ((s2 & 15) << 16) in
  let c1 = (s2 >> 4) | (s3 << 4) | (s4 << 12) in
  let _0 = ps(b, poff, idx, 524288 - c0 + 8380417) in
  let _1 = ps(b, poff, idx + 1, 524288 - c1 + 8380417) in
  acc + ((_0+_1) & 0);

/// ML-DSA-87 gate helper `bit_unpack_z` (bit unpack z) (b:int, src:int, poff:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn bit_unpack_z(b:int, src:int, poff:int) -> int =
  let _0 = pk_put32_u64(b, 1800, src) in let _1 = pk_put32_u64(b, 1824, poff) in
  iterate(unpack_z_step, 128, (_0+_1) & 0, b);

/// w1: 4 bits (2 coeffs -> 1 byte, 128 groups = 128 B)
effect(mmap) fn pack_w1_hb_step(acc:int, i:int, b:int) -> int =
  let poff = md_get32(b, 1824) in
  let dst = md_get32(b, 1804) + i in
  let c0 = dec_r1(pg(b, poff, i * 2)) & 15 in
  let c1 = dec_r1(pg(b, poff, i * 2 + 1)) & 15 in
  let _0 = md_sb(b, dst, c0 | (c1 << 4)) in acc + (_0 & 0);

/// ML-DSA-87 gate helper `pack_w1_hb` (pack w1 hb) (b:int, poff:int, dst:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn pack_w1_hb(b:int, poff:int, dst:int) -> int =
  let _0 = pk_put32_u64(b, 1824, poff) in let _1 = pk_put32_u64(b, 1804, dst) in
  iterate(pack_w1_hb_step, 128, (_0+_1) & 0, b);

// ---- SampleInBall (tau=60, c_tilde=64 B) ----
/// Iteration step helper `sib_find_j_step` (sib find j step) for ML-DSA-87 gate (acc:int, step:int, b:int) -> int (effect(mmap)); calls md_get32, md_u8, pk_put32_u64.
effect(mmap) fn sib_find_j_step(acc:int, step:int, b:int) -> int =
  acc != 999 ? acc : (
    let pos = md_get32(b, 1860) in
    let j = md_u8(b, 28672 + pos) in
    let _p = pk_put32_u64(b, 1860, pos + 1) in
    let lim = md_get32(b, 1904) in
    j <= lim ? j : 999
  );

/// Iteration step helper `sib_step` (sib step) for ML-DSA-87 gate (acc:int, step:int, b:int) -> int (effect(mmap)); calls pk_put32_u64, md_get32, ps, pg.
effect(mmap) fn sib_step(acc:int, step:int, b:int) -> int =
  let i = 196 + step in
  let _l = pk_put32_u64(b, 1904, i) in
  let j = iterate(sib_find_j_step, 504, 999, b) in
  let sign_bit = (step < 32 ? (md_get32(b, 1864) >> step) : (md_get32(b, 1868) >> (step - 32))) & 1 in
  let _ci = ps(b, 114688, i, pg(b, 114688, j)) in
  let _cj = ps(b, 114688, j, sign_bit == 0 ? 1 : 8380416) in
  acc + ((_l + _ci + _cj) & 0);

/// ML-DSA-87 gate helper `md87_sample_in_ball` (md87 sample in ball) (b:int, ctilde_off:int) -> int (effect(mmap)); calls md_sp_reset, sp_abs_slice, sp_fin, sp_sq_slice.
effect(mmap) fn md87_sample_in_ball(b:int, ctilde_off:int) -> int =
  let _0 = md_sp_reset(b, 136) in
  let _1 = sp_abs_slice(b, ctilde_off, 64) in
  let _2 = sp_fin(b, 31) in
  let _3 = sp_sq_slice(b, 28672, 512) in
  let _4 = pk_put32_u64(b, 1864, md_get32(b, 28672)) in
  let _5 = pk_put32_u64(b, 1868, md_get32(b, 28676)) in
  let _6 = pk_put32_u64(b, 1860, 8) in
  let _z = md_poly_zero(b, 114688) in
  iterate(sib_step, 60, (_0+_1+_2+_3+_4+_5+_6+_z) & 0, b);

// ---- HintBitPack / HintBitUnpack (omega=75, k=8 -> 83 B) ----
/// Iteration step helper `hpack_j_step` (hpack j step) for ML-DSA-87 gate (acc:int, j:int, b:int) -> int (effect(mmap)); calls md_get32, md_u8, md_sb, pk_put32_u64.
effect(mmap) fn hpack_j_step(acc:int, j:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let hv = md_u8(b, 119808 + i * 256 + j) in
  hv != 0 ? (
    let idx = md_get32(b, 1872) in
    let dst = md_get32(b, 1804) in
    let _w = md_sb(b, dst + idx, j) in
    let _c = pk_put32_u64(b, 1872, idx + 1) in
    acc + ((_w + _c) & 0)
  ) : acc;

/// Iteration step helper `hpack_i_step` (hpack i step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls pk_put32_u64, md_get32, md_sb.
effect(mmap) fn hpack_i_step(acc:int, i:int, b:int) -> int =
  let _i = pk_put32_u64(b, 1836, i) in
  let _s = iterate(hpack_j_step, 256, acc + (_i & 0), b) in
  let dst = md_get32(b, 1804) in
  let _w = md_sb(b, dst + 75 + i, md_get32(b, 1872)) in
  _s + (_w & 0);

/// ML-DSA-87 gate helper `hint_bit_pack` (hint bit pack) (b:int, dst:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn hint_bit_pack(b:int, dst:int) -> int =
  let _d = pk_put32_u64(b, 1804, dst) in
  let _idx = pk_put32_u64(b, 1872, 0) in
  let _z = pk_put32_u64(b, 1800, 0) in
  let _clr = iterate(hclr_step, 83, (_d+_idx+_z) & 0, b) in
  iterate(hpack_i_step, 8, _clr & 0, b);

/// Iteration step helper `hclr_step` (hclr step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_sb, md_get32.
effect(mmap) fn hclr_step(acc:int, i:int, b:int) -> int =
  let _w = md_sb(b, md_get32(b, 1804) + i, 0) in acc + (_w & 0);

/// Iteration step helper `hunp_zero_step` (hunp zero step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_sb.
effect(mmap) fn hunp_zero_step(acc:int, i:int, b:int) -> int =
  let _w = md_sb(b, 122880 + i, 0) in acc + (_w & 0);

/// Iteration step helper `hunp_i_step` (hunp i step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32, md_u8, pk_put32_u64.
effect(mmap) fn hunp_i_step(acc:int, i:int, b:int) -> int =
  md_get32(b, 1856) != 0 ? acc : (
    let src = md_get32(b, 1800) in
    let idx = md_get32(b, 1872) in
    let lim = md_u8(b, src + 75 + i) in
    (lim < idx || lim > 75) ? pk_put32_u64(b, 1856, 1) : (
      let _f = pk_put32_u64(b, 1880, idx) in
      let _l = pk_put32_u64(b, 1876, lim) in
      let _i = pk_put32_u64(b, 1836, i) in
      let _s = iterate(hunp_idx_step, 75, acc + ((_f+_l+_i) & 0), b) in
      let _u = pk_put32_u64(b, 1872, lim) in
      _s + (_u & 0)
    )
  );

/// Iteration step helper `hunp_idx_step` (hunp idx step) for ML-DSA-87 gate (acc:int, step:int, b:int) -> int (effect(mmap)); calls md_get32, md_u8, pk_put32_u64, md_sb.
effect(mmap) fn hunp_idx_step(acc:int, step:int, b:int) -> int =
  md_get32(b, 1856) != 0 ? acc : (
    let first = md_get32(b, 1880) in
    let idx = first + step in
    let lim = md_get32(b, 1876) in
    idx >= lim ? acc : (
      let src = md_get32(b, 1800) in
      let v = md_u8(b, src + idx) in
      (idx > first && v <= md_u8(b, src + idx - 1)) ? pk_put32_u64(b, 1856, 1) : (
        let i = md_get32(b, 1836) in
        let _w = md_sb(b, 122880 + i * 256 + v, 1) in
        acc + (_w & 0)
      )
    )
  );

/// Iteration step helper `hunp_tail_step` (hunp tail step) for ML-DSA-87 gate (acc:int, step:int, b:int) -> int (effect(mmap)); calls md_get32, md_u8, pk_put32_u64.
effect(mmap) fn hunp_tail_step(acc:int, step:int, b:int) -> int =
  let idx = md_get32(b, 1872) + step in
  idx >= 75 ? acc : (md_u8(b, md_get32(b, 1800) + idx) != 0 ? pk_put32_u64(b, 1856, 1) : acc);

/// Returns 0 on valid hint, 1 on malformed hint
effect(mmap) fn hint_bit_unpack(b:int, src:int) -> int =
  let _0 = pk_put32_u64(b, 1800, src) in
  let _1 = pk_put32_u64(b, 1872, 0) in
  let _2 = pk_put32_u64(b, 1856, 0) in
  let _z = iterate(hunp_zero_step, 2048, (_0+_1+_2) & 0, b) in
  let _p = iterate(hunp_i_step, 8, _z & 0, b) in
  let _t = iterate(hunp_tail_step, 75, _p & 0, b) in
  md_get32(b, 1856);

// ---- ML-DSA-87 KeyGen_internal(xi_off, pk_dst, sk_dst) ----
/// Iteration step helper `md87_kg_s1_step` (md87 kg s1 step) for ML-DSA-87 gate (acc:int, r:int, b:int) -> int (effect(mmap)); calls md87_rej_bounded_poly, poly_copy, md_poly_ntt.
effect(mmap) fn md87_kg_s1_step(acc:int, r:int, b:int) -> int =
  let _0 = md87_rej_bounded_poly(b, 1152, r, 32768 + r * 1024) in
  let _1 = poly_copy(b, 32768 + r * 1024, 131072 + r * 1024) in
  let _2 = md_poly_ntt(b, 131072 + r * 1024) in
  acc + ((_0+_1+_2) & 0);

/// Iteration step helper `md87_kg_s2_step` (md87 kg s2 step) for ML-DSA-87 gate (acc:int, r:int, b:int) -> int (effect(mmap)); calls md87_rej_bounded_poly.
effect(mmap) fn md87_kg_s2_step(acc:int, r:int, b:int) -> int =
  let _0 = md87_rej_bounded_poly(b, 1152, 7 + r, 40960 + r * 1024) in
  acc + (_0 & 0);

/// Iteration step helper `kg_aj_step` (kg aj step) for ML-DSA-87 gate (acc:int, j:int, b:int) -> int (effect(mmap)); calls md_get32, md87_rej_ntt_poly, md_poly_mul_acc.
effect(mmap) fn kg_aj_step(acc:int, j:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let _a = md87_rej_ntt_poly(b, 1120, j, i, 116736) in
  let _m = md_poly_mul_acc(b, 116736, 131072 + j * 1024, 117760) in
  acc + ((_a+_m) & 0);

/// Iteration step helper `md87_kg_p2r_step` (md87 kg p2r step) for ML-DSA-87 gate (acc:int, c:int, b:int) -> int (effect(mmap)); calls md_get32, pg, ps, p2r_r1.
effect(mmap) fn md87_kg_p2r_step(acc:int, c:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let v = pg(b, 117760, c) in
  let _1 = ps(b, 57344 + i * 1024, c, p2r_r1(v)) in
  let _0 = ps(b, 49152 + i * 1024, c, p2r_r0(v) + 8380417) in
  acc + ((_1+_0) & 0);

/// Iteration step helper `md_kg_row_step` (md kg row step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls pk_put32_u64, md_poly_zero, md_poly_inv_ntt, md_poly_add_to.
effect(mmap) fn md_kg_row_step(acc:int, i:int, b:int) -> int =
  let _i = pk_put32_u64(b, 1836, i) in
  let _z = md_poly_zero(b, 117760) in
  let _s = iterate(kg_aj_step, 7, (_i+_z) & 0, b) in
  let _inv = md_poly_inv_ntt(b, 117760) in
  let _add = md_poly_add_to(b, 117760, 40960 + i * 1024) in
  let _pr = iterate(md87_kg_p2r_step, 256, (_s+_inv+_add) & 0, b) in
  let _pt1 = bit_pack_t1(b, 57344 + i * 1024, md_get32(b, 1884) + 32 + i * 320) in
  acc + ((_pr+_pt1) & 0);

/// Iteration step helper `kg_pack_s1_step` (kg pack s1 step) for ML-DSA-87 gate (acc:int, r:int, b:int) -> int (effect(mmap)); calls bit_pack_s, md_get32.
effect(mmap) fn kg_pack_s1_step(acc:int, r:int, b:int) -> int =
  acc + (bit_pack_s(b, 32768 + r * 1024, md_get32(b, 1908) + 128 + r * 96) & 0);

/// Iteration step helper `kg_pack_s2_step` (kg pack s2 step) for ML-DSA-87 gate (acc:int, r:int, b:int) -> int (effect(mmap)); calls bit_pack_s, md_get32.
effect(mmap) fn kg_pack_s2_step(acc:int, r:int, b:int) -> int =
  acc + (bit_pack_s(b, 40960 + r * 1024, md_get32(b, 1908) + 800 + r * 96) & 0);

/// Iteration step helper `kg_pack_t0_step` (kg pack t0 step) for ML-DSA-87 gate (acc:int, r:int, b:int) -> int (effect(mmap)); calls bit_pack_t0, md_get32.
effect(mmap) fn kg_pack_t0_step(acc:int, r:int, b:int) -> int =
  acc + (bit_pack_t0(b, 49152 + r * 1024, md_get32(b, 1908) + 1568 + r * 416) & 0);

/// ML-DSA-87 gate helper `mldsa87_keygen` (mldsa87 keygen) (b:int, xi_off:int, pk_dst:int, sk_dst:int) -> int (effect(mmap)); calls pk_put32_u64, md_sp_reset, sp_abs_slice, md_sp_abs_byte.
effect(mmap) fn mldsa87_keygen(b:int, xi_off:int, pk_dst:int, sk_dst:int) -> int =
  let _pkp = pk_put32_u64(b, 1884, pk_dst) in
  let _0 = md_sp_reset(b, 136) in
  let _1 = sp_abs_slice(b, xi_off, 32) in
  let _2 = md_sp_abs_byte(b, 8) in
  let _3 = md_sp_abs_byte(b, 7) in
  let _4 = sp_fin(b, 31) in
  let _5 = sp_sq_slice(b, 1600, 128) in
  let _cr = md87_md_copy(b, 1600, 1120, 32) in
  let _crp = md87_md_copy(b, 1632, 1152, 64) in
  let _ck = md87_md_copy(b, 1696, 1216, 32) in
  let _s1 = iterate(md87_kg_s1_step, 7, 0, b) in
  let _s2 = iterate(md87_kg_s2_step, 8, 0, b) in
  let _rows = iterate(md_kg_row_step, 8, 0, b) in
  let _pkr = md87_md_copy(b, 1120, pk_dst, 32) in
  // tr = SHAKE256(pk, 64)
  let _t0 = md_sp_reset(b, 136) in
  let _t1 = sp_abs_slice(b, pk_dst, 2592) in
  let _t2 = sp_fin(b, 31) in
  let _t3 = sp_sq_slice(b, 1248, 64) in
  // sk = rho || key || tr || pack(s1) || pack(s2) || pack(t0)
  let _sk0 = md87_md_copy(b, 1120, sk_dst, 32) in
  let _sk1 = md87_md_copy(b, 1216, sk_dst + 32, 32) in
  let _sk2 = md87_md_copy(b, 1248, sk_dst + 64, 64) in
  let _skp = pk_put32_u64(b, 1908, sk_dst) in
  let _ps1 = iterate(kg_pack_s1_step, 7, 0, b) in
  let _skp2 = 0 in
  let _ps2 = iterate(kg_pack_s2_step, 8, 0, b) in
  let _skp3 = 0 in
  let _pt0 = iterate(kg_pack_t0_step, 8, 0, b) in
  (_pkp+_0+_1+_2+_3+_4+_5+_cr+_crp+_ck+_s1+_s2+_rows+_pkr+_t0+_t1+_t2+_t3+_sk0+_sk1+_sk2+_skp+_ps1+_skp2+_ps2+_skp3+_pt0) & 0;

// ---- ML-DSA-87 Sign_internal(sk_off, msg_off, msg_len, sig_dst) ----
/// Iteration step helper `md87_sg_unp_s1_step` (md87 sg unp s1 step) for ML-DSA-87 gate (acc:int, r:int, b:int) -> int (effect(mmap)); calls md_get32, bit_unpack_s, md_poly_ntt.
effect(mmap) fn md87_sg_unp_s1_step(acc:int, r:int, b:int) -> int =
  let sk = md_get32(b, 1908) in
  let p = 131072 + r * 1024 in
  let _0 = bit_unpack_s(b, sk + 128 + r * 96, p) in
  let _1 = md_poly_ntt(b, p) in acc + ((_0+_1) & 0);

/// Iteration step helper `md87_sg_unp_s2_step` (md87 sg unp s2 step) for ML-DSA-87 gate (acc:int, r:int, b:int) -> int (effect(mmap)); calls md_get32, bit_unpack_s, md_poly_ntt.
effect(mmap) fn md87_sg_unp_s2_step(acc:int, r:int, b:int) -> int =
  let sk = md_get32(b, 1908) in
  let p = 139264 + r * 1024 in
  let _0 = bit_unpack_s(b, sk + 800 + r * 96, p) in
  let _1 = md_poly_ntt(b, p) in acc + ((_0+_1) & 0);

/// Iteration step helper `md87_sg_unp_t0_step` (md87 sg unp t0 step) for ML-DSA-87 gate (acc:int, r:int, b:int) -> int (effect(mmap)); calls md_get32, bit_unpack_t0, md_poly_ntt.
effect(mmap) fn md87_sg_unp_t0_step(acc:int, r:int, b:int) -> int =
  let sk = md_get32(b, 1908) in
  let p = 147456 + r * 1024 in
  let _0 = bit_unpack_t0(b, sk + 1568 + r * 416, p) in
  let _1 = md_poly_ntt(b, p) in acc + ((_0+_1) & 0);

/// Iteration step helper `sg_exp_y_step` (sg exp y step) for ML-DSA-87 gate (acc:int, r:int, b:int) -> int (effect(mmap)); calls md_get32, md_sp_reset, sp_abs_slice, md_sp_abs_byte.
effect(mmap) fn sg_exp_y_step(acc:int, r:int, b:int) -> int =
  let mu_r = md_get32(b, 1844) + r in
  let _0 = md_sp_reset(b, 136) in
  let _1 = sp_abs_slice(b, 1376, 64) in
  let _2 = md_sp_abs_byte(b, mu_r & 255) in
  let _3 = md_sp_abs_byte(b, (mu_r >> 8) & 255) in
  let _4 = sp_fin(b, 31) in
  let _5 = sp_sq_slice(b, 28672, 640) in
  let _6 = bit_unpack_z(b, 28672, 65536 + r * 1024) in
  let _7 = poly_copy(b, 65536 + r * 1024, 73728 + r * 1024) in
  let _8 = md_poly_ntt(b, 73728 + r * 1024) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7+_8) & 0);

/// Iteration step helper `sg_wj_step` (sg wj step) for ML-DSA-87 gate (acc:int, j:int, b:int) -> int (effect(mmap)); calls md_get32, md87_rej_ntt_poly, md_poly_mul_acc.
effect(mmap) fn sg_wj_step(acc:int, j:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let _a = md87_rej_ntt_poly(b, 1120, j, i, 116736) in
  let _m = md_poly_mul_acc(b, 116736, 73728 + j * 1024, 81920 + i * 1024) in
  acc + ((_a+_m) & 0);

/// Iteration step helper `md87_sg_w_row_step` (md87 sg w row step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls pk_put32_u64, md_poly_zero, md_poly_inv_ntt, pack_w1_hb.
effect(mmap) fn md87_sg_w_row_step(acc:int, i:int, b:int) -> int =
  let _i = pk_put32_u64(b, 1836, i) in
  let w_off = 81920 + i * 1024 in
  let _z = md_poly_zero(b, w_off) in
  let _s = iterate(sg_wj_step, 7, (_i+_z) & 0, b) in
  let _inv = md_poly_inv_ntt(b, w_off) in
  let _pw = pack_w1_hb(b, w_off, 26624 + i * 128) in
  acc + ((_s+_inv+_pw) & 0);

/// Iteration step helper `md87_sg_z_step` (md87 sg z step) for ML-DSA-87 gate (acc:int, r:int, b:int) -> int (effect(mmap)); calls poly_mul_ntt, md_poly_inv_ntt, md_poly_add_to, md87_poly_inf_norm.
effect(mmap) fn md87_sg_z_step(acc:int, r:int, b:int) -> int =
  let z_off = 90112 + r * 1024 in
  let _m = poly_mul_ntt(b, 115712, 131072 + r * 1024, z_off) in
  let _inv = md_poly_inv_ntt(b, z_off) in
  let _add = md_poly_add_to(b, z_off, 65536 + r * 1024) in
  let nrm = md87_poly_inf_norm(b, z_off) in
  let _bf = nrm >= 524168 ? pk_put32_u64(b, 1856, 1) : 0 in
  acc + ((_m+_inv+_add+_bf) & 0);

/// Iteration step helper `sg_r0_step` (sg r0 step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls poly_mul_ntt, md_poly_inv_ntt, poly_copy, md_poly_sub_from.
effect(mmap) fn sg_r0_step(acc:int, i:int, b:int) -> int =
  let r0_off = 98304 + i * 1024 in
  let _m = poly_mul_ntt(b, 115712, 139264 + i * 1024, r0_off) in
  let _inv = md_poly_inv_ntt(b, r0_off) in
  let _cp = poly_copy(b, 81920 + i * 1024, 118784) in
  let _sub = md_poly_sub_from(b, 118784, r0_off) in
  let _st = poly_copy(b, 118784, r0_off) in
  let _chk = iterate(sg_r0_chk_step, 256, 0, b) in
  let _bf = _chk != 0 ? pk_put32_u64(b, 1856, 1) : 0 in
  acc + ((_m+_inv+_cp+_sub+_st+_bf) & 0);

/// Iteration step helper `sg_r0_chk_step` (sg r0 chk step) for ML-DSA-87 gate (acc:int, c:int, b:int) -> int (effect(mmap)); calls dec_r0, pg.
effect(mmap) fn sg_r0_chk_step(acc:int, c:int, b:int) -> int =
  let lb = dec_r0(pg(b, 118784, c)) in
  let ab = lb < 0 ? -lb : lb in
  ab >= 261768 ? 1 : acc;

/// Iteration step helper `md87_sg_ct0_step` (md87 sg ct0 step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls poly_mul_ntt, md_poly_inv_ntt, md87_poly_inf_norm, pk_put32_u64.
effect(mmap) fn md87_sg_ct0_step(acc:int, i:int, b:int) -> int =
  let ct0_off = 106496 + i * 1024 in
  let _m = poly_mul_ntt(b, 115712, 147456 + i * 1024, ct0_off) in
  let _inv = md_poly_inv_ntt(b, ct0_off) in
  let _bf = md87_poly_inf_norm(b, ct0_off) >= 261888 ? pk_put32_u64(b, 1856, 1) : 0 in
  acc + ((_m+_inv+_bf) & 0);

/// Iteration step helper `sg_hint_c_step` (sg hint c step) for ML-DSA-87 gate (acc:int, c:int, b:int) -> int (effect(mmap)); calls md_get32, pg, make_hint, md_sb.
effect(mmap) fn sg_hint_c_step(acc:int, c:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let ct0 = pg(b, 106496 + i * 1024, c) in
  let r0 = pg(b, 98304 + i * 1024, c) in
  let hb = make_hint(8380417 - ct0, r0 + ct0) in
  let _w = md_sb(b, 119808 + i * 256 + c, hb) in
  acc + hb + (_w & 0);

/// Iteration step helper `sg_hint_i_step` (sg hint i step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls pk_put32_u64.
effect(mmap) fn sg_hint_i_step(acc:int, i:int, b:int) -> int =
  let _i = pk_put32_u64(b, 1836, i) in
  iterate(sg_hint_c_step, 256, acc + (_i & 0), b);

/// Iteration step helper `sg_pack_z_step` (sg pack z step) for ML-DSA-87 gate (acc:int, r:int, b:int) -> int (effect(mmap)); calls bit_pack_z, md_get32.
effect(mmap) fn sg_pack_z_step(acc:int, r:int, b:int) -> int =
  acc + (bit_pack_z(b, 90112 + r * 1024, md_get32(b, 1896) + 64 + r * 640) & 0);

/// Iteration step helper `sg_loop_step` (sg loop step) for ML-DSA-87 gate (acc:int, iter:int, b:int) -> int (effect(mmap)); calls md_get32, pk_put32_u64, SHAKE256, md_sp_reset.
effect(mmap) fn sg_loop_step(acc:int, iter:int, b:int) -> int =
  md_get32(b, 1848) != 0 ? acc : (
    let _y = iterate(sg_exp_y_step, 7, 0, b) in
    let _k = pk_put32_u64(b, 1844, md_get32(b, 1844) + 7) in
    let _w = iterate(md87_sg_w_row_step, 8, 0, b) in
    // c_tilde = SHAKE256(mu || w1_bytes, 64)
    let _c0 = md_sp_reset(b, 136) in
    let _c1 = sp_abs_slice(b, 1312, 64) in
    let _c2 = sp_abs_slice(b, 26624, 1024) in
    let _c3 = sp_fin(b, 31) in
    let _c4 = sp_sq_slice(b, 1472, 64) in
    let _sb = md87_sample_in_ball(b, 1472) in
    let _ch0 = poly_copy(b, 114688, 115712) in
    let _ch1 = md_poly_ntt(b, 115712) in
    let _bf0 = pk_put32_u64(b, 1856, 0) in
    let _zs = iterate(md87_sg_z_step, 7, 0, b) in
    md_get32(b, 1856) != 0 ? acc : (
      let _r0s = iterate(sg_r0_step, 8, 0, b) in
      md_get32(b, 1856) != 0 ? acc : (
        let _ct0s = iterate(md87_sg_ct0_step, 8, 0, b) in
        md_get32(b, 1856) != 0 ? acc : (
          let hcnt = iterate(sg_hint_i_step, 8, 0, b) in
          hcnt > 75 ? acc : (
            let sig = md_get32(b, 1896) in
            let _sc = md87_md_copy(b, 1472, sig, 64) in
            let _pz = iterate(sg_pack_z_step, 7, 0, b) in
            let _ph = hint_bit_pack(b, sig + 4544) in
            let _dn = pk_put32_u64(b, 1848, 1) in
            acc + ((_sc+_pz+_ph+_dn) & 0)
          )
        )
      )
    )
  );

/// ML-DSA-87 gate helper `mldsa87_sign` (mldsa87 sign) (b:int, sk_off:int, msg_off:int, msg_len:int, sig_dst:int) -> int (effect(mmap)); calls pk_put32_u64, md87_md_copy, SHAKE256, md_sp_reset.
effect(mmap) fn mldsa87_sign(b:int, sk_off:int, msg_off:int, msg_len:int, sig_dst:int) -> int =
  let _sp = pk_put32_u64(b, 1896, sig_dst) in
  let _cr = md87_md_copy(b, sk_off, 1120, 32) in
  let _ck = md87_md_copy(b, sk_off + 32, 1216, 32) in
  let _ct = md87_md_copy(b, sk_off + 64, 1248, 64) in
  let _skp = pk_put32_u64(b, 1908, sk_off) in
  let _u1 = iterate(md87_sg_unp_s1_step, 7, 0, b) in
  let _u2 = iterate(md87_sg_unp_s2_step, 8, 0, b) in
  let _u3 = iterate(md87_sg_unp_t0_step, 8, 0, b) in
  // mu = SHAKE256(tr || msg, 64)
  let _m0 = md_sp_reset(b, 136) in
  let _m1 = sp_abs_slice(b, 1248, 64) in
  let _m2 = sp_abs_slice(b, msg_off, msg_len) in
  let _m3 = sp_fin(b, 31) in
  let _m4 = sp_sq_slice(b, 1312, 64) in
  // rho_pp = SHAKE256(key || rnd(32 zero) || mu, 64)
  let _r0 = md_sp_reset(b, 136) in
  let _r1 = sp_abs_slice(b, 1216, 32) in
  let _r2 = sp_abs_slice(b, 1440, 32) in
  let _r3 = sp_abs_slice(b, 1312, 64) in
  let _r4 = sp_fin(b, 31) in
  let _r5 = sp_sq_slice(b, 1376, 64) in
  let _kp = pk_put32_u64(b, 1844, 0) in
  let _dn = pk_put32_u64(b, 1848, 0) in
  let _lp = iterate(sg_loop_step, 32, 0, b) in
  md_get32(b, 1848) == 1 ? 0 : 91;

// ---- ML-DSA-87 Verify_internal(pk_off, msg_off, msg_len, sig_off, sig_len) -> 1 valid / 0 fail ----
/// Iteration step helper `md87_vf_unp_t1_step` (md87 vf unp t1 step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_get32, bit_unpack_t1.
effect(mmap) fn md87_vf_unp_t1_step(acc:int, i:int, b:int) -> int =
  let pk = md_get32(b, 1884) in
  acc + (bit_unpack_t1(b, pk + 32 + i * 320, 57344 + i * 1024) & 0);

/// Iteration step helper `md87_vf_unp_z_step` (md87 vf unp z step) for ML-DSA-87 gate (acc:int, r:int, b:int) -> int (effect(mmap)); calls md_get32, bit_unpack_z, md87_poly_inf_norm, pk_put32_u64.
effect(mmap) fn md87_vf_unp_z_step(acc:int, r:int, b:int) -> int =
  let sig = md_get32(b, 1896) in
  let p = 90112 + r * 1024 in
  let _0 = bit_unpack_z(b, sig + 64 + r * 640, p) in
  let _bf = md87_poly_inf_norm(b, p) >= 524168 ? pk_put32_u64(b, 1856, 1) : 0 in
  let _nt = md_poly_ntt(b, p) in
  acc + ((_0+_bf+_nt) & 0);

/// Iteration step helper `vf_aj_step` (vf aj step) for ML-DSA-87 gate (acc:int, j:int, b:int) -> int (effect(mmap)); calls md_get32, md87_rej_ntt_poly, md_poly_mul_acc.
effect(mmap) fn vf_aj_step(acc:int, j:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let _a = md87_rej_ntt_poly(b, 1120, j, i, 116736) in
  let _m = md_poly_mul_acc(b, 116736, 90112 + j * 1024, 117760) in
  acc + ((_a+_m) & 0);

/// Iteration step helper `vf_t1sh_step` (vf t1sh step) for ML-DSA-87 gate (acc:int, c:int, b:int) -> int (effect(mmap)); calls md_get32, ps, pg.
effect(mmap) fn vf_t1sh_step(acc:int, c:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let _0 = ps(b, 118784, c, pg(b, 57344 + i * 1024, c) << 13) in
  acc + (_0 & 0);

/// Iteration step helper `vf_uh_step` (vf uh step) for ML-DSA-87 gate (acc:int, c:int, b:int) -> int (effect(mmap)); calls md_get32, use_hint, md_u8, pg.
effect(mmap) fn vf_uh_step(acc:int, c:int, b:int) -> int =
  let i = md_get32(b, 1836) in
  let c0 = use_hint(md_u8(b, 122880 + i * 256 + (c * 2)), pg(b, 117760, c * 2)) & 15 in
  let c1 = use_hint(md_u8(b, 122880 + i * 256 + (c * 2 + 1)), pg(b, 117760, c * 2 + 1)) & 15 in
  let _0 = md_sb(b, 26624 + i * 128 + c, c0 | (c1 << 4)) in
  acc + (_0 & 0);

/// Iteration step helper `md87_vf_row_step` (md87 vf row step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls pk_put32_u64, md_poly_zero, md_poly_ntt, poly_mul_ntt.
effect(mmap) fn md87_vf_row_step(acc:int, i:int, b:int) -> int =
  let _i = pk_put32_u64(b, 1836, i) in
  let _z = md_poly_zero(b, 117760) in
  let _s = iterate(vf_aj_step, 7, (_i+_z) & 0, b) in
  let _sh = iterate(vf_t1sh_step, 256, 0, b) in
  let _nt = md_poly_ntt(b, 118784) in
  let _ct = poly_mul_ntt(b, 115712, 118784, 116736) in
  let _sub = md_poly_sub_from(b, 117760, 116736) in
  let _inv = md_poly_inv_ntt(b, 117760) in
  let _uh = iterate(vf_uh_step, 128, 0, b) in
  acc + ((_s+_sh+_nt+_ct+_sub+_inv+_uh) & 0);

/// ML-DSA-87 gate helper `mldsa87_verify` (mldsa87 verify) (b:int, pk_off:int, msg_off:int, msg_len:int, sig_off:int, sig_len:int) -> int (effect(mmap)); calls pk_put32_u64, hint_bit_unpack, md_get32, md87_md_copy.
effect(mmap) fn mldsa87_verify(b:int, pk_off:int, msg_off:int, msg_len:int, sig_off:int, sig_len:int) -> int =
  sig_len != 4627 ? 0 : (
    let _pkp = pk_put32_u64(b, 1884, pk_off) in
    let _sgp = pk_put32_u64(b, 1896, sig_off) in
    let _bf0 = pk_put32_u64(b, 1856, 0) in
    let hbad = hint_bit_unpack(b, sig_off + 4544) in
    hbad != 0 ? 0 : (
      let _zs = iterate(md87_vf_unp_z_step, 7, 0, b) in
      md_get32(b, 1856) != 0 ? 0 : (
        let _cr = md87_md_copy(b, pk_off, 1120, 32) in
        let _t1 = iterate(md87_vf_unp_t1_step, 8, 0, b) in
        // tr = SHAKE256(pk, 64)
        let _tr0 = md_sp_reset(b, 136) in
        let _tr1 = sp_abs_slice(b, pk_off, 2592) in
        let _tr2 = sp_fin(b, 31) in
        let _tr3 = sp_sq_slice(b, 1248, 64) in
        // mu = SHAKE256(tr || msg, 64)
        let _m0 = md_sp_reset(b, 136) in
        let _m1 = sp_abs_slice(b, 1248, 64) in
        let _m2 = sp_abs_slice(b, msg_off, msg_len) in
        let _m3 = sp_fin(b, 31) in
        let _m4 = sp_sq_slice(b, 1312, 64) in
        let _sb = md87_sample_in_ball(b, sig_off) in
        let _ch0 = poly_copy(b, 114688, 115712) in
        let _ch1 = md_poly_ntt(b, 115712) in
        let _rows = iterate(md87_vf_row_step, 8, 0, b) in
        // c_tilde' = SHAKE256(mu || w1_bytes, 64)
        let _c0 = md_sp_reset(b, 136) in
        let _c1 = sp_abs_slice(b, 1312, 64) in
        let _c2 = sp_abs_slice(b, 26624, 1024) in
        let _c3 = sp_fin(b, 31) in
        let _c4 = sp_sq_slice(b, 1728, 64) in
        md_eq(b, 1728, sig_off, 64)
      )
    )
  );

// ---- Test vectors & entry point ----
/// ML-DSA-87 gate helper `md87_md_e8` (md87 md e8) (b:int, o:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> int (effect(mmap)); calls md_sb.
effect(mmap) fn md87_md_e8(b:int, o:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> int =
  let _0 = md_sb(b, o, v0) in let _1 = md_sb(b, o + 1, v1) in
  let _2 = md_sb(b, o + 2, v2) in let _3 = md_sb(b, o + 3, v3) in
  let _4 = md_sb(b, o + 4, v4) in let _5 = md_sb(b, o + 5, v5) in
  let _6 = md_sb(b, o + 6, v6) in let _7 = md_sb(b, o + 7, v7) in
  o + 8 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

/// Iteration step helper `md_init_xi_step` (md init xi step) for ML-DSA-87 gate (acc:int, i:int, b:int) -> int (effect(mmap)); calls md_sb.
effect(mmap) fn md_init_xi_step(acc:int, i:int, b:int) -> int =
  let _0 = md_sb(b, 1024 + i, (i * 19 + 33) & 255) in acc + (_0 & 0);

/// ML-DSA-87 gate helper `md_init_msgs` (md init msgs) (b:int) -> int (effect(mmap)); calls md87_md_e8, md87_md_copy, md_sb.
effect(mmap) fn md_init_msgs(b:int) -> int =
  // "GS-CODE-PQC-ONLY-MLDSA87-LEVEL5" (31 bytes)
  let o = md87_md_e8(b, 1056, 71, 83, 45, 67, 79, 68, 69, 45) in
  let o = md87_md_e8(b, o,    80, 81, 67, 45, 79, 78, 76, 89) in
  let o = md87_md_e8(b, o,    45, 77, 76, 68, 83, 65, 56, 55) in
  let o = md87_md_e8(b, o,    45, 76, 69, 86, 69, 76, 53, 0) in
  let _c = md87_md_copy(b, 1056, 1088, 31) in
  let _b = md_sb(b, 1088 + 30, 52) in // "LEVEL4"
  // Expected CTILDE = f9cb6f1abf6e5b027b253a151c0233e0f80592f2ee22aba0be705d7e79748f237102a2c879688711a5877cfcd2b74adeba4324438ff152f2b558610a46147c4f
  let e = md87_md_e8(b, 1536, 249, 203, 111, 26, 191, 110, 91, 2) in
  let e = md87_md_e8(b, e,    123, 37, 58, 21, 28, 2, 51, 224) in
  let e = md87_md_e8(b, e,    248, 5, 146, 242, 238, 34, 171, 160) in
  let e = md87_md_e8(b, e,    190, 112, 93, 126, 121, 116, 143, 35) in
  let e = md87_md_e8(b, e,    113, 2, 162, 200, 121, 104, 135, 17) in
  let e = md87_md_e8(b, e,    165, 135, 124, 252, 210, 183, 74, 222) in
  let e = md87_md_e8(b, e,    186, 67, 36, 67, 143, 241, 82, 242) in
  let _e = md87_md_e8(b, e,   181, 88, 97, 10, 70, 20, 124, 79) in
  (o+_c+_b+_e) & 0;

/// ML-DSA-87 gate helper `md_emit_pass` (md emit pass) (b:int) -> int (effect(mmap, write)); calls md87_md_e8, sys_write.
effect(mmap, write) fn md_emit_pass(b:int) -> int =
  let o = md87_md_e8(b, 30720, 77, 76, 68, 83, 65, 56, 55, 95) in // MLDSA87_
  let o = md87_md_e8(b, o,     70, 73, 80, 83, 50, 48, 52, 61) in // FIPS204=
  let o = md87_md_e8(b, o,     80, 65, 83, 83, 32, 68, 69, 84) in // PASS DET
  let o = md87_md_e8(b, o,     95, 86, 69, 67, 61, 49, 32, 78) in // _VEC=1 N
  let o = md87_md_e8(b, o,     69, 71, 61, 52, 47, 52, 10, 0) in  // EG=4/4\n
  sys_write(1, b + 30720, 39);

/// ML-DSA-87 gate helper `md_run_all` (md run all) (b:int) -> int (effect(mmap, write)); calls pk_init_rc, md87_md_init_zetas, md_init_msgs, mldsa87_keygen.
effect(mmap, write) fn md_run_all(b:int) -> int =
  let _rc = pk_init_rc(b) in
  let _zt = md87_md_init_zetas(b) in
  let _xi = iterate(md_init_xi_step, 32, 0, b) in
  let _ms = md_init_msgs(b) in
  // 1) KeyGen
  let _kg = mldsa87_keygen(b, 1024, 4096, 10240) in
  // 2) Sign
  let sr = mldsa87_sign(b, 10240, 1056, 31, 16384) in
  // 3) Check exact CTILDE match
  let ok_ct = md_eq(b, 16384, 1536, 64) in
  // 4) Verify valid
  let ok_vf = mldsa87_verify(b, 4096, 1056, 31, 16384, 4627) in
  // 5) Neg 1: tampered message
  let n1 = mldsa87_verify(b, 4096, 1088, 31, 16384, 4627) == 0 ? 1 : 0 in
  // 6) Neg 2: tampered sig
  let _cp = md87_md_copy(b, 16384, 21504, 4627) in
  let _fl = md_sb(b, 21504, md_u8(b, 21504) ^ 1) in
  let n2 = mldsa87_verify(b, 4096, 1056, 31, 21504, 4627) == 0 ? 1 : 0 in
  // 7) Neg 3: wrong pk
  let _xi2 = md_sb(b, 1024, md_u8(b, 1024) + 1) in
  let _kg2 = mldsa87_keygen(b, 1024, 7168, 21504) in
  let n3 = mldsa87_verify(b, 7168, 1056, 31, 16384, 4627) == 0 ? 1 : 0 in
  // 8) Neg 4: truncated sig
  let n4 = mldsa87_verify(b, 4096, 1056, 31, 16384, 4626) == 0 ? 1 : 0 in
  let sum = (sr == 0 ? 1 : 0) + ok_ct + ok_vf + n1 + n2 + n3 + n4 in
  sum == 7 ? (let _w = md_emit_pass(b) in 0) : (
    sr != 0 ? 11 :
    ok_ct == 0 ? 12 :
    ok_vf == 0 ? 13 :
    n1 == 0 ? 14 :
    n2 == 0 ? 15 :
    n3 == 0 ? 16 :
    17
  );

// ---- Clean sys_exit-free library API (for direct import by on-wire consumers) ----
/// ML-DSA-87 gate helper `md_api_init` (md api init) (b:int) -> int (effect(mmap)); calls pk_init_rc, md87_md_init_zetas.
effect(mmap) fn md_api_init(b:int) -> int =
  (pk_init_rc(b) + md87_md_init_zetas(b)) & 0;

/// ML-DSA-87 gate CLI entry point dispatching flags and returning 0 on pass (effect(mmap, write, exit_group)); calls sys_mmap_rw, sys_exit, md_run_all.
effect(mmap, write, exit_group) fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(262144) in
  b <= 0 ? sys_exit(90) : sys_exit(md_run_all(b));
