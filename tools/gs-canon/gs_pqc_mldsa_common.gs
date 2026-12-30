// Module: tools/gs-canon/gs_pqc_mldsa_common.gs
// Role: Shared FIPS 204 (ML-DSA-65 / ML-DSA-87) primitives for gs_pqc_mldsa and gsd_pack_bridge.
// Returns: Deterministic status word or structured exit code (0 on success, non-zero fail-closed).
// Effects: Bounded pure-GS zero-libc operations; explicit caller-owned buffers only.
// Safety: Zero behavior/ABI changes; comment-only header, zero libc, fail-closed bounds.
// Invariants: fn params <= 6; iterate() nargs <= 6; deterministic W^X-compatible pure GS.

// tools/gs-canon/gs_pqc_mldsa_common.gs
// Shared FIPS 204 (ML-DSA-65 / ML-DSA-87) primitives for gs_pqc_mldsa and gsd_pack_bridge.

/// gs_pqc_mldsa_common: md u8 [effect(mmap)] (b, o) -> int = buf_byte(b, o) & 255;.
effect(mmap) fn md_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// gs_pqc_mldsa_common: md sb [effect(mmap)] (b, o, v) -> int = buf_set_byte(b, o, v & 255);.
effect(mmap) fn md_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// gs_pqc_mldsa_common: md g32 (b, o) -> int = (buf_u64(b, o & -8) >> ((o & 7) << 3)) & 4294967295;.
fn md_g32(b:int, o:int) -> int = (buf_u64(b, o & -8) >> ((o & 7) << 3)) & 4294967295;

/// gs_pqc_mldsa_common: md p32 (b, o, v) -> int =.
fn md_p32(b:int, o:int, v:int) -> int =
  let a = o & -8 in let sh = (o & 7) << 3 in let mask = 4294967295 << sh in
  buf_set_u64(b, a, (buf_u64(b, a) & (mask ^ -1)) | ((v & 4294967295) << sh)) & 0;

/// gs_pqc_mldsa_common: md p64 (b, o, lo, hi) -> int = (md_p32(b, o, lo) + md_p32(b, o + 4, hi)) & 0;.
fn md_p64(b:int, o:int, lo:int, hi:int) -> int = (md_p32(b, o, lo) + md_p32(b, o + 4, hi)) & 0;

/// gs_pqc_mldsa_common: md rc [effect(mmap)] (b, idx) -> int = md_g32(b, 1024 + idx * 4);.
effect(mmap) fn md_rc(b:int, idx:int) -> int = md_g32(b, 1024 + idx * 4);

/// gs_pqc_mldsa_common: md wc [effect(mmap)] (b, idx, v) -> int = md_p32(b, 1024 + idx * 4, v);.
effect(mmap) fn md_wc(b:int, idx:int, v:int) -> int = md_p32(b, 1024 + idx * 4, v);

/// gs_pqc_mldsa_common: md q -> int = 8380417;.
fn md_q() -> int = 8380417;

/// gs_pqc_mldsa_common: md q add (a, c) -> int = let s = a + c in s >= 8380417 ? s - 8380417 : s;.
fn md_q_add(a:int, c:int) -> int = let s = a + c in s >= 8380417 ? s - 8380417 : s;

/// gs_pqc_mldsa_common: md q sub (a, c) -> int = let s = a - c in s < 0 ? s + 8380417 : s;.
fn md_q_sub(a:int, c:int) -> int = let s = a - c in s < 0 ? s + 8380417 : s;

/// gs_pqc_mldsa_common: md q mod (x) -> int = let r = x % 8380417 in r < 0 ? r + 8380417 : r;.
fn md_q_mod(x:int) -> int = let r = x % 8380417 in r < 0 ? r + 8380417 : r;

/// gs_pqc_mldsa_common: sol q (x) -> int =.
fn sol_q(x:int) -> int =
  let t1 = x >> 23 in let x1 = (x & 8388607) + (t1 << 13) - t1 in let t2 = x1 >> 23 in let x2 = (x1 & 8388607) + (t2 << 13) - t2 in let t3 = x2 >> 23 in let x3 = (x2 & 8388607) + (t3 << 13) - t3 in
  x3 >= 8380417 ? x3 - 8380417 : x3;

/// gs_pqc_mldsa_common: md q mul (a, c) -> int = sol_q(a * c);.
fn md_q_mul(a:int, c:int) -> int = sol_q(a * c);

/// gs_pqc_mldsa_common: md center (a) -> int = a > 4190208 ? a - 8380417 : a;.
fn md_center(a:int) -> int = a > 4190208 ? a - 8380417 : a;

/// gs_pqc_mldsa_common: md abs c (a) -> int = a > 4190208 ? 8380417 - a : a;.
fn md_abs_c(a:int) -> int = a > 4190208 ? 8380417 - a : a;

/// gs_pqc_mldsa_common: md iabs (a) -> int = a < 0 ? 0 - a : a;.
fn md_iabs(a:int) -> int = a < 0 ? 0 - a : a;

/// gs_pqc_mldsa_common: md shr32 (x, n) -> int = n == 0 ? (x & 4294967295) : ((x & 4294967295) >> n) & ((1 << (32 - n)) - 1);.
fn md_shr32(x:int, n:int) -> int = n == 0 ? (x & 4294967295) : ((x & 4294967295) >> n) & ((1 << (32 - n)) - 1);

/// gs_pqc_mldsa_common: md rotl lo (lo, hi, n) -> int =.
fn md_rotl_lo(lo:int, hi:int, n:int) -> int =
  let a = lo & 4294967295 in let c = hi & 4294967295 in
  n == 0 ? a :
  n == 32 ? c :
  n < 32 ? (((a << n) | md_shr32(c, 32 - n)) & 4294967295) :
  (((c << (n - 32)) | md_shr32(a, 64 - n)) & 4294967295);

/// gs_pqc_mldsa_common: md rotl hi (lo, hi, n) -> int = md_rotl_lo(hi, lo, n);.
fn md_rotl_hi(lo:int, hi:int, n:int) -> int = md_rotl_lo(hi, lo, n);

/// gs_pqc_mldsa_common: md rho (x, y) -> int =.
fn md_rho(x:int, y:int) -> int =
  x == 0 ? (y == 0 ? 0 : y == 1 ? 36 : y == 2 ? 3 : y == 3 ? 41 : 18) :
  x == 1 ? (y == 0 ? 1 : y == 1 ? 44 : y == 2 ? 10 : y == 3 ? 45 : 2) :
  x == 2 ? (y == 0 ? 62 : y == 1 ? 6 : y == 2 ? 43 : y == 3 ? 15 : 61) :
  x == 3 ? (y == 0 ? 28 : y == 1 ? 55 : y == 2 ? 25 : y == 3 ? 21 : 56) :
  (y == 0 ? 27 : y == 1 ? 20 : y == 2 ? 39 : y == 3 ? 8 : 14);

/// gs_pqc_mldsa_common: md pi lane (x, y) -> int =.
fn md_pi_lane(x:int, y:int) -> int =
  let raw = 2 * x + 3 * y in let ny = raw - 5 * (raw >= 20 ? 4 : raw >= 15 ? 3 : raw >= 10 ? 2 : raw >= 5 ? 1 : 0) in
  ny * 5 + y;

/// gs_pqc_mldsa_common: md zero step (acc, i, ptr) -> int =.
fn md_zero_step(acc:int, i:int, ptr:int) -> int =
  let _z = md_sb(ptr, i, 0) in
  acc + (_z & 0);

/// gs_pqc_mldsa_common: sp zero200 step (acc, w, b) -> int = acc + (buf_set_u64(b, w * 8, 0) & 0);.
fn sp_zero200_step(acc:int, w:int, b:int) -> int = acc + (buf_set_u64(b, w * 8, 0) & 0);

/// gs_pqc_mldsa_common: sp init (b, rate, suffix) -> int =.
fn sp_init(b:int, rate:int, suffix:int) -> int =
  let z = iterate(sp_zero200_step, 25, 0, b) in let _0 = md_wc(b, 12, rate) in let _1 = md_wc(b, 13, 0) in let _2 = md_wc(b, 17, suffix) in
  z + ((_0 + _1 + _2) & 0);

/// gs_pqc_mldsa_common: sp absorb byte (b, v) -> int =.
fn sp_absorb_byte(b:int, v:int) -> int =
  let rate = md_rc(b, 12) in let pos = md_rc(b, 13) in let _x = md_sb(b, pos, md_u8(b, pos) ^ (v & 255)) in let npos = pos + 1 in
  npos == rate ?
    (let _f = keccak_f1600(b) in let _w = md_wc(b, 13, 0) in (_x + _f + _w) & 0) :
    (md_wc(b, 13, npos) & 0);

/// gs_pqc_mldsa_common: sp absorb step (acc, i, b) -> int =.
fn sp_absorb_step(acc:int, i:int, b:int) -> int =
  let src = md_rc(b, 14) in let _a = sp_absorb_byte(b, md_u8(b, src + i)) in
  acc + (_a & 0);

/// gs_pqc_mldsa_common: sp xor u64 step (acc, w, b, src) -> int =.
fn sp_xor_u64_step(acc:int, w:int, b:int, src:int) -> int =
  let o = w * 8 in
  acc + (buf_set_u64(b, o, buf_u64(b, o) ^ buf_u64(b, src + o)) & 0);

/// gs_pqc_mldsa_common: sp abs blk step (acc, blk, b, src, ...) -> int =.
fn sp_abs_blk_step(acc:int, blk:int, b:int, src:int, rate:int) -> int =
  let _x = iterate(sp_xor_u64_step, rate >> 3, acc, b, src + blk * rate) in let _f = keccak_f1600(b + (_x & 0)) in
  acc + ((_x + _f) & 0);

/// gs_pqc_mldsa_common: sp absorb (b, src, len) -> int =.
fn sp_absorb(b:int, src:int, len:int) -> int =
  let rate = md_rc(b, 12) in let pos = md_rc(b, 13) in
  (pos == 0 && len >= rate && (rate & 7) == 0) ? (
    let nblk = len / rate in let done = nblk * rate in let _b = iterate(sp_abs_blk_step, nblk, 0, b, src, rate) in let rem = len - done in
    rem == 0 ? (_b & 0) : (
      let _0 = md_wc(b + (_b & 0), 14, src + done) in
      iterate(sp_absorb_step, rem, _0 & 0, b)
    )
  ) : (
    let _0 = md_wc(b, 14, src) in
    iterate(sp_absorb_step, len, _0 & 0, b)
  );

/// gs_pqc_mldsa_common: sp finalize (b) -> int =.
fn sp_finalize(b:int) -> int =
  let rate = md_rc(b, 12) in let pos = md_rc(b, 13) in let suf = md_rc(b, 17) in let _0 = md_sb(b, pos, md_u8(b, pos) ^ suf) in let _1 = md_sb(b, rate - 1, md_u8(b, rate - 1) ^ 128) in let _2 = keccak_f1600(b) in
  let _3 = md_wc(b, 13, 0) in
  (_0 + _1 + _2 + _3) & 0;

/// gs_pqc_mldsa_common: sp squeeze step (acc, i, b) -> int =.
fn sp_squeeze_step(acc:int, i:int, b:int) -> int =
  let rate = md_rc(b, 12) in let pos = md_rc(b, 13) in let dst = md_rc(b, 15) in let _s = md_sb(b, dst + i, md_u8(b, pos)) in let npos = pos + 1 in
  let _u = npos == rate ? (keccak_f1600(b) + md_wc(b, 13, 0)) : md_wc(b, 13, npos) in
  acc + ((_s + _u) & 0);

/// gs_pqc_mldsa_common: sp copy u64 step (acc, w, b, dst) -> int =.
fn sp_copy_u64_step(acc:int, w:int, b:int, dst:int) -> int =
  let o = w * 8 in
  acc + (buf_set_u64(b, dst + o, buf_u64(b, o)) & 0);

/// gs_pqc_mldsa_common: sp sq blk step (acc, blk, b, dst, ...) -> int =.
fn sp_sq_blk_step(acc:int, blk:int, b:int, dst:int, rate:int) -> int =
  let _c = iterate(sp_copy_u64_step, rate >> 3, acc, b, dst + blk * rate) in let _f = keccak_f1600(b + (_c & 0)) in
  acc + ((_c + _f) & 0);

/// gs_pqc_mldsa_common: sp squeeze (b, dst, olen) -> int =.
fn sp_squeeze(b:int, dst:int, olen:int) -> int =
  let rate = md_rc(b, 12) in let pos = md_rc(b, 13) in
  (pos == 0 && olen >= rate && (rate & 7) == 0) ? (
    let nblk = olen / rate in let done = nblk * rate in let _b = iterate(sp_sq_blk_step, nblk, 0, b, dst, rate) in let rem = olen - done in
    rem == 0 ? (_b & 0) : (
      let _0 = md_wc(b + (_b & 0), 15, dst + done) in
      iterate(sp_squeeze_step, rem, _0 & 0, b)
    )
  ) : (
    let _0 = md_wc(b, 15, dst) in
    iterate(sp_squeeze_step, olen, _0 & 0, b)
  );

/// gs_pqc_mldsa_common: sp copy step (acc, i, b) -> int =.
fn sp_copy_step(acc:int, i:int, b:int) -> int =
  let _s = md_sb(b, md_rc(b, 15) + i, md_u8(b, md_rc(b, 14) + i)) in
  acc + (_s & 0);

/// gs_pqc_mldsa_common: md copy (b, dst, src, len) -> int =.
fn md_copy(b:int, dst:int, src:int, len:int) -> int =
  let _0 = md_wc(b, 14, src) in let _1 = md_wc(b, 15, dst) in
  iterate(sp_copy_step, len, (_0 + _1) & 0, b);

/// gs_pqc_mldsa_common: md bitrev8 (x) -> int =.
fn md_bitrev8(x:int) -> int =
  ((x & 1) << 7) | ((x & 2) << 5) | ((x & 4) << 3) | ((x & 8) << 1) |
  ((x & 16) >> 1) | ((x & 32) >> 3) | ((x & 64) >> 5) | ((x & 128) >> 7);

/// gs_pqc_mldsa_common: md pow q (base, e) -> int =.
fn md_pow_q(base:int, e:int) -> int =
  let b0 = base % 8380417 in let r0 = (e & 1) != 0 ? b0 : 1 in let b1 = (b0 * b0) % 8380417 in let r1 = (e & 2) != 0 ? (r0 * b1) % 8380417 : r0 in let b2 = (b1 * b1) % 8380417 in
  let r2 = (e & 4) != 0 ? (r1 * b2) % 8380417 : r1 in let b3 = (b2 * b2) % 8380417 in let r3 = (e & 8) != 0 ? (r2 * b3) % 8380417 : r2 in let b4 = (b3 * b3) % 8380417 in let r4 = (e & 16) != 0 ? (r3 * b4) % 8380417 : r3 in
  let b5 = (b4 * b4) % 8380417 in let r5 = (e & 32) != 0 ? (r4 * b5) % 8380417 : r4 in let b6 = (b5 * b5) % 8380417 in let r6 = (e & 64) != 0 ? (r5 * b6) % 8380417 : r5 in let b7 = (b6 * b6) % 8380417 in
  (e & 128) != 0 ? (r6 * b7) % 8380417 : r6;

/// gs_pqc_mldsa_common: md init zeta step (acc, i, b) -> int =.
fn md_init_zeta_step(acc:int, i:int, b:int) -> int =
  let _p = md_p32(b, 2048 + i * 4, md_pow_q(1753, md_bitrev8(i))) in
  acc + (_p & 0);

/// gs_pqc_mldsa_common: md init zetas (b) -> int = iterate(md_init_zeta_step, 256, 0, b);.
fn md_init_zetas(b:int) -> int = iterate(md_init_zeta_step, 256, 0, b);

/// gs_pqc_mldsa_common: poly zero step (acc, i, b) -> int =.
fn poly_zero_step(acc:int, i:int, b:int) -> int =
  let _p = buf_set_u64(b, acc + i * 8, 0) & 0 in
  acc + _p;

/// gs_pqc_mldsa_common: poly zero (b, dst) -> int = iterate(poly_zero_step, 128, dst, b) & 0;.
fn poly_zero(b:int, dst:int) -> int = iterate(poly_zero_step, 128, dst, b) & 0;

/// gs_pqc_mldsa_common: poly add step (acc, i, b) -> int =.
fn poly_add_step(acc:int, i:int, b:int) -> int =
  let pa = md_rc(b, 18) in let pb = md_rc(b, 19) in let pc = md_rc(b, 20) in let o = i * 8 in let aw = buf_u64(b, pa + o) in let bw = buf_u64(b, pb + o) in let r0 = md_q_add(aw & 4294967295, bw & 4294967295) in
  let r1 = md_q_add((aw >> 32) & 4294967295, (bw >> 32) & 4294967295) in let _p = buf_set_u64(b, pc + o, r0 | (r1 << 32)) & 0 in
  acc + _p;

/// gs_pqc_mldsa_common: poly add (b, dst, pa, pb) -> int =.
fn poly_add(b:int, dst:int, pa:int, pb:int) -> int =
  let _0 = md_wc(b, 18, pa) in let _1 = md_wc(b, 19, pb) in let _2 = md_wc(b, 20, dst) in
  iterate(poly_add_step, 128, (_0 + _1 + _2) & 0, b);

/// gs_pqc_mldsa_common: poly sub step (acc, i, b) -> int =.
fn poly_sub_step(acc:int, i:int, b:int) -> int =
  let pa = md_rc(b, 18) in let pb = md_rc(b, 19) in let pc = md_rc(b, 20) in let o = i * 8 in let aw = buf_u64(b, pa + o) in let bw = buf_u64(b, pb + o) in let r0 = md_q_sub(aw & 4294967295, bw & 4294967295) in
  let r1 = md_q_sub((aw >> 32) & 4294967295, (bw >> 32) & 4294967295) in let _p = buf_set_u64(b, pc + o, r0 | (r1 << 32)) & 0 in
  acc + _p;

/// gs_pqc_mldsa_common: poly sub (b, dst, pa, pb) -> int =.
fn poly_sub(b:int, dst:int, pa:int, pb:int) -> int =
  let _0 = md_wc(b, 18, pa) in let _1 = md_wc(b, 19, pb) in let _2 = md_wc(b, 20, dst) in
  iterate(poly_sub_step, 128, (_0 + _1 + _2) & 0, b);

/// gs_pqc_mldsa_common: poly ntt mul acc step (acc, i, b) -> int =.
fn poly_ntt_mul_acc_step(acc:int, i:int, b:int) -> int =
  let pa = md_rc(b, 18) in let pb = md_rc(b, 19) in let pc = md_rc(b, 20) in let o = i * 8 in let aw = buf_u64(b, pa + o) in let bw = buf_u64(b, pb + o) in let cw = buf_u64(b, pc + o) in
  let r0 = md_q_add(cw & 4294967295, sol_q((aw & 4294967295) * (bw & 4294967295))) in let r1 = md_q_add((cw >> 32) & 4294967295, sol_q(((aw >> 32) & 4294967295) * ((bw >> 32) & 4294967295))) in
  let _p = buf_set_u64(b, pc + o, r0 | (r1 << 32)) & 0 in
  acc + _p;

/// gs_pqc_mldsa_common: poly ntt mul acc (b, dst, pa, pb) -> int =.
fn poly_ntt_mul_acc(b:int, dst:int, pa:int, pb:int) -> int =
  let _0 = md_wc(b, 18, pa) in let _1 = md_wc(b, 19, pb) in let _2 = md_wc(b, 20, dst) in
  iterate(poly_ntt_mul_acc_step, 128, (_0 + _1 + _2) & 0, b);

/// gs_pqc_mldsa_common: poly ntt mul step (acc, i, b) -> int =.
fn poly_ntt_mul_step(acc:int, i:int, b:int) -> int =
  let pa = md_rc(b, 18) in let pb = md_rc(b, 19) in let pc = md_rc(b, 20) in let o = i * 8 in let aw = buf_u64(b, pa + o) in let bw = buf_u64(b, pb + o) in let r0 = sol_q((aw & 4294967295) * (bw & 4294967295)) in
  let r1 = sol_q(((aw >> 32) & 4294967295) * ((bw >> 32) & 4294967295)) in let _p = buf_set_u64(b, pc + o, r0 | (r1 << 32)) & 0 in
  acc + _p;

/// gs_pqc_mldsa_common: poly ntt mul (b, dst, pa, pb) -> int =.
fn poly_ntt_mul(b:int, dst:int, pa:int, pb:int) -> int =
  let _0 = md_wc(b, 18, pa) in let _1 = md_wc(b, 19, pb) in let _2 = md_wc(b, 20, dst) in
  iterate(poly_ntt_mul_step, 128, (_0 + _1 + _2) & 0, b);

/// gs_pqc_mldsa_common: ntt bf2 step (acc, p_off, b) -> int =.
fn ntt_bf2_step(acc:int, p_off:int, b:int) -> int =
  let pa = acc & 262143 in let start = (acc >> 18) & 255 in let width = (acc >> 26) & 255 in let z = (acc >> 34) & 8388607 in let o0 = pa + (start + p_off * 2) * 4 in let o1 = o0 + width * 4 in let uw = buf_u64(b, o0) in
  let vw = buf_u64(b, o1) in let u0 = uw & 4294967295 in let u1 = (uw >> 32) & 4294967295 in let t0 = sol_q(z * (vw & 4294967295)) in let t1 = sol_q(z * ((vw >> 32) & 4294967295)) in
  let _0 = buf_set_u64(b, o0, md_q_add(u0, t0) | (md_q_add(u1, t1) << 32)) & 0 in let _1 = buf_set_u64(b, o1, md_q_sub(u0, t0) | (md_q_sub(u1, t1) << 32)) & 0 in
  acc + ((_0 + _1) & 0);

/// gs_pqc_mldsa_common: ntt grp step (acc, grp, b) -> int =.
fn ntt_grp_step(acc:int, grp:int, b:int) -> int =
  let pa = md_rc(b, 18) in let stage = md_rc(b, 21) in let width = 128 >> stage in let z = md_g32(b, 2048 + ((1 << stage) + grp) * 4) in let meta = pa | ((2 * width * grp) << 18) | (width << 26) | (z << 34) in
  let _r = iterate(ntt_bf2_step, width >> 1, meta, b) in
  acc + (_r & 0);

/// gs_pqc_mldsa_common: ntt stage step (acc, stage, b) -> int =.
fn ntt_stage_step(acc:int, stage:int, b:int) -> int =
  let _w = md_wc(b, 21, stage) in
  iterate(ntt_grp_step, 1 << stage, acc + (_w & 0), b);

/// gs_pqc_mldsa_common: ntt bf1 step (acc, grp, b) -> int =.
fn ntt_bf1_step(acc:int, grp:int, b:int) -> int =
  let pa = acc in let z = md_g32(b, 2048 + (128 + grp) * 4) in let o = pa + grp * 8 in let w = buf_u64(b, o) in let u = w & 4294967295 in let t = sol_q(z * ((w >> 32) & 4294967295)) in
  let _0 = buf_set_u64(b, o, md_q_add(u, t) | (md_q_sub(u, t) << 32)) & 0 in
  acc + _0;

/// gs_pqc_mldsa_common: poly ntt (b, dst, src) -> int =.
fn poly_ntt(b:int, dst:int, src:int) -> int =
  let _c = dst == src ? 0 : md_copy(b, dst, src, 1024) in let _0 = md_wc(b, 18, dst) in let _1 = iterate(ntt_stage_step, 7, (_c + _0) & 0, b) in
  iterate(ntt_bf1_step, 128, dst, b) & 0;

/// gs_pqc_mldsa_common: intt bf1 step (acc, grp, b) -> int =.
fn intt_bf1_step(acc:int, grp:int, b:int) -> int =
  let pa = acc in let z = md_g32(b, 2048 + (255 - grp) * 4) in let o = pa + grp * 8 in let w = buf_u64(b, o) in let u = w & 4294967295 in let v = (w >> 32) & 4294967295 in
  let _0 = buf_set_u64(b, o, md_q_add(u, v) | (sol_q(z * md_q_sub(v, u)) << 32)) & 0 in
  acc + _0;

/// gs_pqc_mldsa_common: intt bf2 step (acc, p_off, b) -> int =.
fn intt_bf2_step(acc:int, p_off:int, b:int) -> int =
  let pa = acc & 262143 in let start = (acc >> 18) & 255 in let width = (acc >> 26) & 255 in let z = (acc >> 34) & 8388607 in let o0 = pa + (start + p_off * 2) * 4 in let o1 = o0 + width * 4 in let uw = buf_u64(b, o0) in
  let vw = buf_u64(b, o1) in let u0 = uw & 4294967295 in let u1 = (uw >> 32) & 4294967295 in let v0 = vw & 4294967295 in let v1 = (vw >> 32) & 4294967295 in let d0 = sol_q(z * md_q_sub(v0, u0)) in
  let d1 = sol_q(z * md_q_sub(v1, u1)) in let _0 = buf_set_u64(b, o0, md_q_add(u0, v0) | (md_q_add(u1, v1) << 32)) & 0 in let _1 = buf_set_u64(b, o1, d0 | (d1 << 32)) & 0 in
  acc + ((_0 + _1) & 0);

/// gs_pqc_mldsa_common: intt grp step (acc, grp, b) -> int =.
fn intt_grp_step(acc:int, grp:int, b:int) -> int =
  let pa = md_rc(b, 18) in let stage = md_rc(b, 21) in let width = 1 << stage in let zi = (256 >> stage) - 1 - grp in let z = md_g32(b, 2048 + zi * 4) in
  let meta = pa | ((2 * width * grp) << 18) | (width << 26) | (z << 34) in let _r = iterate(intt_bf2_step, width >> 1, meta, b) in
  acc + (_r & 0);

/// gs_pqc_mldsa_common: intt stage step (acc, s, b) -> int =.
fn intt_stage_step(acc:int, s:int, b:int) -> int =
  let _w = md_wc(b, 21, s + 1) in
  iterate(intt_grp_step, 64 >> s, acc + (_w & 0), b);

/// gs_pqc_mldsa_common: intt scale step (acc, i, b) -> int =.
fn intt_scale_step(acc:int, i:int, b:int) -> int =
  let o = acc + i * 8 in let w = buf_u64(b, o) in let c0 = sol_q((w & 4294967295) * 8347681) in let c1 = sol_q(((w >> 32) & 4294967295) * 8347681) in let _p = buf_set_u64(b, o, c0 | (c1 << 32)) & 0 in
  acc + _p;

/// gs_pqc_mldsa_common: poly intt (b, dst, src) -> int =.
fn poly_intt(b:int, dst:int, src:int) -> int =
  let _c = dst == src ? 0 : md_copy(b, dst, src, 1024) in let _0 = md_wc(b, 18, dst) in let _1 = iterate(intt_bf1_step, 128, dst, b) in let _2 = iterate(intt_stage_step, 7, (_c + _0 + _1) & 0, b) in
  iterate(intt_scale_step, 128, dst, b) & 0;

/// gs_pqc_mldsa_common: md p2r r0 (r) -> int =.
fn md_p2r_r0(r:int) -> int =
  let t = r & 8191 in
  t > 4096 ? t - 8192 : t;

/// gs_pqc_mldsa_common: md p2r r1 (r) -> int = (r - md_p2r_r0(r)) >> 13;.
fn md_p2r_r1(r:int) -> int = (r - md_p2r_r0(r)) >> 13;

/// gs_pqc_mldsa_common: md decomp r0 (r) -> int =.
fn md_decomp_r0(r:int) -> int =
  let a = 523776 in let r0 = r % a in let s0 = r0 > 261888 ? r0 - a : r0 in
  (r - s0) == 8380416 ? (s0 - 1) : s0;

/// gs_pqc_mldsa_common: md decomp r1 (r) -> int =.
fn md_decomp_r1(r:int) -> int =
  let a = 523776 in let r0 = r % a in let s0 = r0 > 261888 ? r0 - a : r0 in
  (r - s0) == 8380416 ? 0 : (r - s0) / a;

/// gs_pqc_mldsa_common: md make hint (z, r) -> int = md_decomp_r1(r) != md_decomp_r1(md_q_add(r, z)) ? 1 : 0;.
fn md_make_hint(z:int, r:int) -> int = md_decomp_r1(r) != md_decomp_r1(md_q_add(r, z)) ? 1 : 0;

/// gs_pqc_mldsa_common: md use hint (h, r) -> int =.
fn md_use_hint(h:int, r:int) -> int =
  let r1 = md_decomp_r1(r) in let r0 = md_decomp_r0(r) in
  h == 0 ? r1 :
  r0 > 0 ? (r1 == 15 ? 0 : r1 + 1) :
  (r1 == 0 ? 15 : r1 - 1);

/// gs_pqc_mldsa_common: md put bits step (acc, bi, b) -> int =.
fn md_put_bits_step(acc:int, bi:int, b:int) -> int =
  let val = md_rc(b, 41) in let dst = md_rc(b, 38) in let bpos = md_rc(b, 40) + bi in let boff = dst + (bpos >> 3) in let bsh = bpos & 7 in let bit = (val >> bi) & 1 in
  let _s = bit != 0 ? md_sb(b, boff, md_u8(b, boff) | (1 << bsh)) : 0 in
  acc + (_s & 0);

/// gs_pqc_mldsa_common: md pack coeff step (acc, i, b) -> int =.
fn md_pack_coeff_step(acc:int, i:int, b:int) -> int =
  let bits = md_rc(b, 35) in let src = md_rc(b, 37) in let mode = md_rc(b, 36) in let c = md_g32(b, src + i * 4) in
  let v = mode == 0 ? c :
          mode == 1 ? (md_rc(b, 3) - md_center(c)) :
          mode == 2 ? (4096 - md_center(c)) :
          (524288 - md_center(c)) in
  let _0 = md_wc(b, 40, i * bits) in let _1 = md_wc(b, 41, v) in
  iterate(md_put_bits_step, bits, acc + ((_0 + _1) & 0), b);

/// gs_pqc_mldsa_common: md bitpack (b, dst, src, bits, ...) -> int =.
fn md_bitpack(b:int, dst:int, src:int, bits:int, mode:int) -> int =
  let nbytes = bits * 32 in let z = iterate(md_zero_step, nbytes, 0, b + dst) in let _0 = md_wc(b, 35, bits) in let _1 = md_wc(b, 36, mode) in let _2 = md_wc(b, 37, src) in let _3 = md_wc(b, 38, dst) in
  iterate(md_pack_coeff_step, 256, z + ((_0 + _1 + _2 + _3) & 0), b);

/// gs_pqc_mldsa_common: md get bits step (acc, bi, b) -> int =.
fn md_get_bits_step(acc:int, bi:int, b:int) -> int =
  let src = md_rc(b, 37) in let bpos = md_rc(b, 40) + bi in let bit = (md_u8(b, src + (bpos >> 3)) >> (bpos & 7)) & 1 in
  acc | (bit << bi);

/// gs_pqc_mldsa_common: md unpack coeff step (acc, i, b) -> int =.
fn md_unpack_coeff_step(acc:int, i:int, b:int) -> int =
  let bits = md_rc(b, 35) in let mode = md_rc(b, 36) in let dst = md_rc(b, 38) in let _0 = md_wc(b, 40, i * bits) in let raw = iterate(md_get_bits_step, bits, _0 & 0, b) in
  let v = mode == 0 ? raw :
          mode == 1 ? md_q_mod(md_rc(b, 3) - raw) :
          mode == 2 ? md_q_mod(4096 - raw) :
          md_q_mod(524288 - raw) in
  let _p = md_p32(b, dst + i * 4, v) in
  acc + (_p & 0);

/// gs_pqc_mldsa_common: md bitunpack (b, dst, src, bits, ...) -> int =.
fn md_bitunpack(b:int, dst:int, src:int, bits:int, mode:int) -> int =
  let _0 = md_wc(b, 35, bits) in let _1 = md_wc(b, 36, mode) in let _2 = md_wc(b, 37, src) in let _3 = md_wc(b, 38, dst) in
  iterate(md_unpack_coeff_step, 256, (_0 + _1 + _2 + _3) & 0, b);

/// gs_pqc_mldsa_common: rej ntt step (acc, _step, b) -> int =.
fn rej_ntt_step(acc:int, _step:int, b:int) -> int =
  let cnt = md_rc(b, 25) in
  cnt >= 256 ? acc :
  (let idx = md_rc(b, 26) in
   let val = md_u8(b, 172032 + idx) | (md_u8(b, 172032 + idx + 1) << 8) | ((md_u8(b, 172032 + idx + 2) & 127) << 16) in let _ni = md_wc(b, 26, idx + 3) in
   val < 8380417 ?
     (let _p = md_p32(b, md_rc(b, 20) + cnt * 4, val) in
      let _nc = md_wc(b, 25, cnt + 1) in
      acc + ((_ni + _p + _nc) & 0)) :
     (acc + (_ni & 0)));

/// gs_pqc_mldsa_common: rej ntt poly (b, dst, rho_off, j, ...) -> int =.
fn rej_ntt_poly(b:int, dst:int, rho_off:int, j:int, row:int) -> int =
  let _0 = sp_init(b, 168, 31) in let _1 = sp_absorb(b, rho_off, 32) in let _2 = sp_absorb_byte(b, j) in let _3 = sp_absorb_byte(b, row) in let _4 = sp_finalize(b) in let _5 = sp_squeeze(b, 172032, 1024) in
  let _6 = md_wc(b, 20, dst) in let _7 = md_wc(b, 25, 0) in let _8 = md_wc(b, 26, 0) in
  iterate(rej_ntt_step, 340, (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0, b);

/// gs_pqc_mldsa_common: rej try nib (b, nib) -> int =.
fn rej_try_nib(b:int, nib:int) -> int =
  let cnt = md_rc(b, 25) in let eta = md_rc(b, 3) in
  cnt >= 256 ? 0 :
  eta == 4 ?
    (nib < 9 ?
      (let _p = md_p32(b, md_rc(b, 20) + cnt * 4, md_q_mod(4 - nib)) in
       let _c = md_wc(b, 25, cnt + 1) in (_p + _c) & 0) : 0) :
    (nib < 15 ?
      (let _p = md_p32(b, md_rc(b, 20) + cnt * 4, md_q_mod(2 - (nib % 5))) in
       let _c = md_wc(b, 25, cnt + 1) in (_p + _c) & 0) : 0);

/// gs_pqc_mldsa_common: rej bounded step (acc, _step, b) -> int =.
fn rej_bounded_step(acc:int, _step:int, b:int) -> int =
  let cnt = md_rc(b, 25) in
  cnt >= 256 ? acc :
  (let idx = md_rc(b, 26) in
   let z = md_u8(b, 172032 + idx) in let _ni = md_wc(b, 26, idx + 1) in let _a = rej_try_nib(b, z & 15) in let _c = rej_try_nib(b, z >> 4) in
   acc + ((_ni + _a + _c) & 0));

/// gs_pqc_mldsa_common: rej bounded poly (b, dst, seed_off, nonce) -> int =.
fn rej_bounded_poly(b:int, dst:int, seed_off:int, nonce:int) -> int =
  let _0 = sp_init(b, 136, 31) in let _1 = sp_absorb(b, seed_off, 64) in let _2 = sp_absorb_byte(b, nonce & 255) in let _3 = sp_absorb_byte(b, (nonce >> 8) & 255) in let _4 = sp_finalize(b) in
  let _5 = sp_squeeze(b, 172032, 1024) in let _6 = md_wc(b, 20, dst) in let _7 = md_wc(b, 25, 0) in let _8 = md_wc(b, 26, 0) in
  iterate(rej_bounded_step, 1024, (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0, b);

/// gs_pqc_mldsa_common: ball inner step (acc, _s, b) -> int =.
fn ball_inner_step(acc:int, _s:int, b:int) -> int =
  md_rc(b, 47) != 0 ? acc :
  (let idx = md_rc(b, 26) in
   let j = md_u8(b, 172032 + idx) in let _ni = md_wc(b, 26, idx + 1) in let i = md_rc(b, 46) in
   j <= i ?
     (let _j = md_wc(b, 29, j) in let _d = md_wc(b, 47, 1) in acc + ((_ni + _j + _d) & 0)) :
     (acc + (_ni & 0)));

/// gs_pqc_mldsa_common: ball outer step (acc, step, b) -> int =.
fn ball_outer_step(acc:int, step:int, b:int) -> int =
  let tau = md_rc(b, 4) in let i = 256 - tau + step in let _0 = md_wc(b, 46, i) in let _1 = md_wc(b, 47, 0) in let _2 = iterate(ball_inner_step, 64, (_0 + _1) & 0, b) in let j = md_rc(b, 29) in
  let _3 = md_p32(b, 22528 + i * 4, md_g32(b, 22528 + j * 4)) in let sbit = md_rc(b, 44) & 1 in let _4 = md_p32(b, 22528 + j * 4, sbit == 0 ? 1 : 8380416) in
  let nlo = md_shr32(md_rc(b, 44), 1) | ((md_rc(b, 45) & 1) << 31) in let nhi = md_shr32(md_rc(b, 45), 1) in let _5 = md_wc(b, 44, nlo) in let _6 = md_wc(b, 45, nhi) in
  acc + ((_2 + _3 + _4 + _5 + _6) & 0);

/// gs_pqc_mldsa_common: sample in ball (b, c_tilde_off) -> int =.
fn sample_in_ball(b:int, c_tilde_off:int) -> int =
  let tau = md_rc(b, 4) in let c_len = md_rc(b, 7) in let _0 = poly_zero(b, 22528) in let _1 = sp_init(b, 136, 31) in let _2 = sp_absorb(b, c_tilde_off, c_len) in let _3 = sp_finalize(b) in
  let _4 = sp_squeeze(b, 172032, 512) in let _5 = md_wc(b, 44, md_g32(b, 172032)) in let _6 = md_wc(b, 45, md_g32(b, 172036)) in let _7 = md_wc(b, 26, 8) in
  iterate(ball_outer_step, tau, (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0, b);

/// gs_pqc_mldsa_common: md set params (b, pset) -> int =.
fn md_set_params(b:int, pset:int) -> int =
  let is87 = pset == 87 ? 1 : 0 in let k = is87 != 0 ? 8 : 6 in let l = is87 != 0 ? 7 : 5 in let eta = is87 != 0 ? 2 : 4 in let tau = is87 != 0 ? 60 : 49 in let eb = is87 != 0 ? 3 : 4 in let omega = is87 != 0 ? 75 : 55 in
  let clen = is87 != 0 ? 64 : 48 in let _0 = md_wc(b, 0, pset) in let _1 = md_wc(b, 1, k) in let _2 = md_wc(b, 2, l) in let _3 = md_wc(b, 3, eta) in let _4 = md_wc(b, 4, tau) in let _5 = md_wc(b, 5, eta * tau) in
  let _6 = md_wc(b, 6, omega) in let _7 = md_wc(b, 7, clen) in let _8 = md_wc(b, 8, eb) in let _9 = md_wc(b, 9, 32 + 320 * k) in let _10 = md_wc(b, 10, 128 + 32 * eb * (l + k) + 416 * k) in
  let _11 = md_wc(b, 11, clen + 640 * l + omega + k) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

/// gs_pqc_mldsa_common: exp a col step (acc, j, b) -> int =.
fn exp_a_col_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in let l = md_rc(b, 2) in let dst = 114688 + (row * l + j) * 1024 in let _r = rej_ntt_poly(b, dst, 3168, j, row) in
  acc + (_r & 0);

/// gs_pqc_mldsa_common: exp a row step (acc, row, b) -> int =.
fn exp_a_row_step(acc:int, row:int, b:int) -> int =
  let l = md_rc(b, 2) in let _w = md_wc(b, 28, row) in
  iterate(exp_a_col_step, l, acc + (_w & 0), b);

/// gs_pqc_mldsa_common: expand a (b) -> int = iterate(exp_a_row_step, md_rc(b, 1), 0, b);.
fn expand_a(b:int) -> int = iterate(exp_a_row_step, md_rc(b, 1), 0, b);

/// gs_pqc_mldsa_common: kg s1 step (acc, r, b) -> int =.
fn kg_s1_step(acc:int, r:int, b:int) -> int =
  let dst = 24576 + r * 1024 in let _0 = rej_bounded_poly(b, dst, 3200, r) in let _1 = md_bitpack(b, 9216 + 128 + r * 32 * md_rc(b, 8), dst, md_rc(b, 8), 1) in let _2 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1 + _2) & 0);

/// gs_pqc_mldsa_common: kg s2 step (acc, r, b) -> int =.
fn kg_s2_step(acc:int, r:int, b:int) -> int =
  let l = md_rc(b, 2) in let dst = 32768 + r * 1024 in let _0 = rej_bounded_poly(b, dst, 3200, l + r) in let _1 = md_bitpack(b, 9216 + 128 + (l + r) * 32 * md_rc(b, 8), dst, md_rc(b, 8), 1) in
  acc + ((_0 + _1) & 0);

/// gs_pqc_mldsa_common: kg dot step (acc, j, b) -> int =.
fn kg_dot_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in let l = md_rc(b, 2) in let _m = poly_ntt_mul_acc(b, 20480, 114688 + (row * l + j) * 1024, 24576 + j * 1024) in
  acc + (_m & 0);

/// gs_pqc_mldsa_common: kg p2r step (acc, j, b) -> int =.
fn kg_p2r_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in let c = md_g32(b, 40960 + row * 1024 + j * 4) in let _1 = md_p32(b, 57344 + row * 1024 + j * 4, md_p2r_r1(c)) in let _0 = md_p32(b, 49152 + row * 1024 + j * 4, md_q_mod(md_p2r_r0(c))) in
  acc + ((_0 + _1) & 0);

/// gs_pqc_mldsa_common: kg t row step (acc, row, b) -> int =.
fn kg_t_row_step(acc:int, row:int, b:int) -> int =
  let k = md_rc(b, 1) in let l = md_rc(b, 2) in let eb = md_rc(b, 8) in let _0 = md_wc(b, 28, row) in let _1 = poly_zero(b, 20480) in let _2 = iterate(kg_dot_step, l, 0, b) in let _3 = poly_intt(b, 20480, 20480) in
  let _4 = poly_add(b, 40960 + row * 1024, 20480, 32768 + row * 1024) in let _5 = iterate(kg_p2r_step, 256, 0, b) in let _6 = md_bitpack(b, 6144 + 32 + row * 320, 57344 + row * 1024, 10, 0) in
  let _7 = md_bitpack(b, 9216 + 128 + (l + k) * 32 * eb + row * 416, 49152 + row * 1024, 13, 2) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

/// gs_pqc_mldsa_common: mldsa keygen (b) -> int =.
fn mldsa_keygen(b:int) -> int =
  let k = md_rc(b, 1) in let l = md_rc(b, 2) in let _0 = sp_init(b, 136, 31) in let _1 = sp_absorb(b, 3072, 32) in let _2 = sp_absorb_byte(b, k) in let _3 = sp_absorb_byte(b, l) in let _4 = sp_finalize(b) in
  let _5 = sp_squeeze(b, 3168, 128) in let _6 = expand_a(b) in let _7 = iterate(kg_s1_step, l, 0, b) in let _8 = iterate(kg_s2_step, k, 0, b) in let _9 = iterate(kg_t_row_step, k, 0, b) in
  let _10 = md_copy(b, 6144, 3168, 32) in let _11 = md_copy(b, 9216, 3168, 32) in let _12 = md_copy(b, 9248, 3264, 32) in let _13 = sp_init(b, 136, 31) in let _14 = sp_absorb(b, 6144, md_rc(b, 9)) in
  let _15 = sp_finalize(b) in let _16 = sp_squeeze(b, 9280, 64) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16) & 0;

/// gs_pqc_mldsa_common: sg unp s1 step (acc, r, b) -> int =.
fn sg_unp_s1_step(acc:int, r:int, b:int) -> int =
  let eb = md_rc(b, 8) in let dst = 24576 + r * 1024 in let _0 = md_bitunpack(b, dst, 9216 + 128 + r * 32 * eb, eb, 1) in let _1 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1) & 0);

/// gs_pqc_mldsa_common: sg unp s2 step (acc, r, b) -> int =.
fn sg_unp_s2_step(acc:int, r:int, b:int) -> int =
  let l = md_rc(b, 2) in let eb = md_rc(b, 8) in let dst = 32768 + r * 1024 in let _0 = md_bitunpack(b, dst, 9216 + 128 + (l + r) * 32 * eb, eb, 1) in let _1 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1) & 0);

/// gs_pqc_mldsa_common: sg unp t0 step (acc, r, b) -> int =.
fn sg_unp_t0_step(acc:int, r:int, b:int) -> int =
  let l = md_rc(b, 2) in let k = md_rc(b, 1) in let eb = md_rc(b, 8) in let dst = 49152 + r * 1024 in let _0 = md_bitunpack(b, dst, 9216 + 128 + (l + k) * 32 * eb + r * 416, 13, 2) in let _1 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1) & 0);

/// gs_pqc_mldsa_common: sg mask step (acc, r, b) -> int =.
fn sg_mask_step(acc:int, r:int, b:int) -> int =
  let nonce = md_rc(b, 30) + r in let _0 = sp_init(b, 136, 31) in let _1 = sp_absorb(b, 3424, 64) in let _2 = sp_absorb_byte(b, nonce & 255) in let _3 = sp_absorb_byte(b, (nonce >> 8) & 255) in let _4 = sp_finalize(b) in
  let _5 = sp_squeeze(b, 172032, 640) in let _6 = md_bitunpack(b, 65536 + r * 1024, 172032, 20, 3) in let _7 = poly_ntt(b, 40960 + r * 1024, 65536 + r * 1024) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

/// gs_pqc_mldsa_common: sg w dot step (acc, j, b) -> int =.
fn sg_w_dot_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in let l = md_rc(b, 2) in let _m = poly_ntt_mul_acc(b, 20480, 114688 + (row * l + j) * 1024, 40960 + j * 1024) in
  acc + (_m & 0);

/// gs_pqc_mldsa_common: sg w1 pack step (acc, j, b) -> int =.
fn sg_w1_pack_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in let _p = md_p32(b, 21504 + j * 4, md_decomp_r1(md_g32(b, 73728 + row * 1024 + j * 4))) in
  acc + (_p & 0);

/// gs_pqc_mldsa_common: sg w row step (acc, row, b) -> int =.
fn sg_w_row_step(acc:int, row:int, b:int) -> int =
  let l = md_rc(b, 2) in let _0 = md_wc(b, 28, row) in let _1 = poly_zero(b, 20480) in let _2 = iterate(sg_w_dot_step, l, 0, b) in let _3 = poly_intt(b, 73728 + row * 1024, 20480) in
  let _4 = iterate(sg_w1_pack_step, 256, 0, b) in let _5 = md_bitpack(b, 4096 + row * 128, 21504, 4, 0) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

/// gs_pqc_mldsa_common: poly norm step (acc, j, b) -> int =.
fn poly_norm_step(acc:int, j:int, b:int) -> int =
  let v = md_abs_c(md_g32(b, md_rc(b, 18) + j * 4)) in
  v > acc ? v : acc;

/// gs_pqc_mldsa_common: poly inf norm (b, pa) -> int =.
fn poly_inf_norm(b:int, pa:int) -> int =
  let _0 = md_wc(b, 18, pa) in
  iterate(poly_norm_step, 256, _0 & 0, b);

/// gs_pqc_mldsa_common: sg z step (acc, r, b) -> int =.
fn sg_z_step(acc:int, r:int, b:int) -> int =
  let _0 = poly_ntt_mul(b, 20480, 22528, 24576 + r * 1024) in let _1 = poly_intt(b, 20480, 20480) in let _2 = poly_add(b, 81920 + r * 1024, 65536 + r * 1024, 20480) in let n = poly_inf_norm(b, 81920 + r * 1024) in
  let mx = md_rc(b, 33) in let _3 = n > mx ? md_wc(b, 33, n) : 0 in
  acc + ((_0 + _1 + _2 + _3) & 0);

/// gs_pqc_mldsa_common: sg r0 norm step (acc, j, b) -> int =.
fn sg_r0_norm_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in let diff = md_q_sub(md_g32(b, 73728 + row * 1024 + j * 4), md_g32(b, 98304 + row * 1024 + j * 4)) in let v = md_iabs(md_decomp_r0(diff)) in
  v > acc ? v : acc;

/// gs_pqc_mldsa_common: sg cs2 step (acc, r, b) -> int =.
fn sg_cs2_step(acc:int, r:int, b:int) -> int =
  let _0 = md_wc(b, 28, r) in let _1 = poly_ntt_mul(b, 20480, 22528, 32768 + r * 1024) in let _2 = poly_intt(b, 98304 + r * 1024, 20480) in let n = iterate(sg_r0_norm_step, 256, 0, b) in let mx = md_rc(b, 33) in
  let _3 = n > mx ? md_wc(b, 33, n) : 0 in
  acc + ((_0 + _1 + _2 + _3) & 0);

/// gs_pqc_mldsa_common: sg ct0 step (acc, r, b) -> int =.
fn sg_ct0_step(acc:int, r:int, b:int) -> int =
  let _0 = poly_ntt_mul(b, 20480, 22528, 49152 + r * 1024) in let _1 = poly_intt(b, 106496 + r * 1024, 20480) in let n = poly_inf_norm(b, 106496 + r * 1024) in let mx = md_rc(b, 33) in
  let _2 = n > mx ? md_wc(b, 33, n) : 0 in
  acc + ((_0 + _1 + _2) & 0);

/// gs_pqc_mldsa_common: sg hint coeff step (acc, j, b) -> int =.
fn sg_hint_coeff_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in let o = row * 1024 + j * 4 in let ct0 = md_g32(b, 106496 + o) in let neg_ct0 = ct0 == 0 ? 0 : 8380417 - ct0 in let rr = md_q_add(md_q_sub(md_g32(b, 73728 + o), md_g32(b, 98304 + o)), ct0) in
  let h = md_make_hint(neg_ct0, rr) in let _p = md_p32(b, 90112 + o, h) in
  acc + h + (_p & 0);

/// gs_pqc_mldsa_common: sg hint row step (acc, r, b) -> int =.
fn sg_hint_row_step(acc:int, r:int, b:int) -> int =
  let _w = md_wc(b, 28, r) in
  iterate(sg_hint_coeff_step, 256, acc + (_w & 0), b);

/// gs_pqc_mldsa_common: sg enc z step (acc, r, b) -> int =.
fn sg_enc_z_step(acc:int, r:int, b:int) -> int =
  let clen = md_rc(b, 7) in let _p = md_bitpack(b, 14336 + clen + r * 640, 81920 + r * 1024, 20, 3) in
  acc + (_p & 0);

/// gs_pqc_mldsa_common: sg enc h coeff step (acc, j, b) -> int =.
fn sg_enc_h_coeff_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in let h = md_g32(b, 90112 + row * 1024 + j * 4) in let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in let idx = md_rc(b, 34) in
  h != 0 ?
    (let _s = md_sb(b, hbase + idx, j) in let _w = md_wc(b, 34, idx + 1) in acc + ((_s + _w) & 0)) :
    acc;

/// gs_pqc_mldsa_common: sg enc h row step (acc, r, b) -> int =.
fn sg_enc_h_row_step(acc:int, r:int, b:int) -> int =
  let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in let _w = md_wc(b, 28, r) in let _a = iterate(sg_enc_h_coeff_step, 256, _w & 0, b) in let _s = md_sb(b, hbase + md_rc(b, 6) + r, md_rc(b, 34)) in
  acc + ((_a + _s) & 0);

/// gs_pqc_mldsa_common: sg encode sig (b) -> int =.
fn sg_encode_sig(b:int) -> int =
  let k = md_rc(b, 1) in let l = md_rc(b, 2) in let omega = md_rc(b, 6) in let clen = md_rc(b, 7) in let hbase = 14336 + clen + 640 * l in let _0 = md_copy(b, 14336, 3488, clen) in
  let _1 = iterate(sg_enc_z_step, l, 0, b) in let _2 = iterate(md_zero_step, omega + k, 0, b + hbase) in let _3 = md_wc(b, 34, 0) in let _4 = iterate(sg_enc_h_row_step, k, 0, b) in
  (_0 + _1 + _2 + _3 + _4) & 0;

/// gs_pqc_mldsa_common: sg attempt body (b) -> int =.
fn sg_attempt_body(b:int) -> int =
  let k = md_rc(b, 1) in let l = md_rc(b, 2) in let beta = md_rc(b, 5) in let omega = md_rc(b, 6) in let clen = md_rc(b, 7) in let _0 = iterate(sg_mask_step, l, 0, b) in let _1 = md_wc(b, 30, md_rc(b, 30) + l) in
  let _2 = iterate(sg_w_row_step, k, 0, b) in let _3 = sp_init(b, 136, 31) in let _4 = sp_absorb(b, 3360, 64) in let _5 = sp_absorb(b, 4096, k * 128) in let _6 = sp_finalize(b) in let _7 = sp_squeeze(b, 3488, clen) in
  let _8 = sample_in_ball(b, 3488) in let _9 = poly_ntt(b, 22528, 22528) in let _nz = md_wc(b, 33, 0) in let _10 = iterate(sg_z_step, l, 0, b) in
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

/// gs_pqc_mldsa_common: sg try step (acc, _it, b) -> int = md_rc(b, 31) != 0 ? acc : (acc + (sg_attempt_body(b) & 0));.
fn sg_try_step(acc:int, _it:int, b:int) -> int = md_rc(b, 31) != 0 ? acc : (acc + (sg_attempt_body(b) & 0));

/// gs_pqc_mldsa_common: vf unp t1 step (acc, r, b) -> int =.
fn vf_unp_t1_step(acc:int, r:int, b:int) -> int =
  let _0 = md_bitunpack(b, 57344 + r * 1024, 6144 + 32 + r * 320, 10, 0) in
  acc + (_0 & 0);

/// gs_pqc_mldsa_common: vf unp z step (acc, r, b) -> int =.
fn vf_unp_z_step(acc:int, r:int, b:int) -> int =
  let clen = md_rc(b, 7) in let dst = 81920 + r * 1024 in let _0 = md_bitunpack(b, dst, 14336 + clen + r * 640, 20, 3) in let n = poly_inf_norm(b, dst) in let mx = md_rc(b, 33) in let _1 = n > mx ? md_wc(b, 33, n) : 0 in
  let _2 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1 + _2) & 0);

/// gs_pqc_mldsa_common: vf h set step (acc, p, b) -> int =.
fn vf_h_set_step(acc:int, p:int, b:int) -> int =
  let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in let idx = md_rc(b, 34) + p in let prev = p > 0 ? md_u8(b, hbase + idx - 1) : -1 in let cur = md_u8(b, hbase + idx) in
  cur <= prev ? md_wc(b, 32, 0) :
  (let _p = md_p32(b, 90112 + md_rc(b, 28) * 1024 + cur * 4, 1) in acc + (_p & 0));

/// gs_pqc_mldsa_common: vf dec h row step (acc, r, b) -> int =.
fn vf_dec_h_row_step(acc:int, r:int, b:int) -> int =
  let omega = md_rc(b, 6) in let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in let _z = poly_zero(b, 90112 + r * 1024) in let idx = md_rc(b, 34) in let limit = md_u8(b, hbase + omega + r) in
  limit < idx || limit > omega ? md_wc(b, 32, 0) :
  (let _0 = md_wc(b, 28, r) in
   let _1 = iterate(vf_h_set_step, limit - idx, 0, b) in let _2 = md_wc(b, 34, limit) in
   acc + ((_z + _0 + _1 + _2) & 0));

/// gs_pqc_mldsa_common: vf h tail step (acc, p, b) -> int =.
fn vf_h_tail_step(acc:int, p:int, b:int) -> int =
  let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in let idx = md_rc(b, 34) + p in
  md_u8(b, hbase + idx) != 0 ? md_wc(b, 32, 0) : acc;

/// gs_pqc_mldsa_common: vf az dot step (acc, j, b) -> int =.
fn vf_az_dot_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in let l = md_rc(b, 2) in let _m = poly_ntt_mul_acc(b, 20480, 114688 + (row * l + j) * 1024, 81920 + j * 1024) in
  acc + (_m & 0);

/// gs_pqc_mldsa_common: vf t1 shift step (acc, j, b) -> int =.
fn vf_t1_shift_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in let _p = md_p32(b, 21504 + j * 4, md_g32(b, 57344 + row * 1024 + j * 4) << 13) in
  acc + (_p & 0);

/// gs_pqc_mldsa_common: vf use hint step (acc, j, b) -> int =.
fn vf_use_hint_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in let h = md_g32(b, 90112 + row * 1024 + j * 4) in let wp = md_g32(b, 20480 + j * 4) in let _p = md_p32(b, 21504 + j * 4, md_use_hint(h, wp)) in
  acc + (_p & 0);

/// gs_pqc_mldsa_common: vf row step (acc, row, b) -> int =.
fn vf_row_step(acc:int, row:int, b:int) -> int =
  let l = md_rc(b, 2) in let _0 = md_wc(b, 28, row) in let _1 = poly_zero(b, 20480) in let _2 = iterate(vf_az_dot_step, l, 0, b) in let _3 = iterate(vf_t1_shift_step, 256, 0, b) in let _4 = poly_ntt(b, 21504, 21504) in
  let _5 = poly_ntt_mul(b, 21504, 22528, 21504) in let _6 = poly_sub(b, 20480, 20480, 21504) in let _7 = poly_intt(b, 20480, 20480) in let _8 = iterate(vf_use_hint_step, 256, 0, b) in
  let _9 = md_bitpack(b, 4096 + row * 128, 21504, 4, 0) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

/// gs_pqc_mldsa_common: vf cmp c step (acc, i, b) -> int = acc | (md_u8(b, 14336 + i) ^ md_u8(b, 3552 + i));.
fn vf_cmp_c_step(acc:int, i:int, b:int) -> int = acc | (md_u8(b, 14336 + i) ^ md_u8(b, 3552 + i));

