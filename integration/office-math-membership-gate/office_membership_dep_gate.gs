// Office-wide Row-Level Membership, Dependency DAG, Revision, Atomicity,
// Multi-Batch Migration Conservation & Cross-Currency Rounding Gate (MP-2d).
// Pure-GS, zero-libc, deterministic ELF64 (--scalars 12 --scalar-result).
//
// Modes:
//   0 = self-test (returns 0 on pass, 10 on fail)
//   1 = verify 4-row fixed batch
//   2 = compute 31-bit composite cross-module tag for 4-row fixed batch
//   3 = stream_hash_step(acc_hash=r0, row=r1, row_idx=r2, salt=r3)
//   4 = stream_row_check(row=r0, row_idx=r1, exp_idx=r2, src_ok=r3)
//   5 = stream_finalize(acc_h=r0, exp_h=r1, acc_tot=r2, decl_tot=r3,
//                       acc_cnt=decl_total, exp_cnt=exp_row_h,
//                       cur_unit, order_cfg, rev_atom, src_mask, expect_tag)
//   6 = stream_emit_tag(acc_h=r0, acc_tot=r1, acc_cnt=r2,
//                       cur_unit, order_cfg, rev_atom, src_mask)
//   7 = migration_conservation(cnt_a=r0, cnt_b=r1, sum_a=r2, sum_b=r3,
//                              exp_cnt=decl_total, exp_sum=exp_row_h,
//                              src_rev=cur_unit, dst_rev=order_cfg,
//                              h_src=rev_atom, h_dst=src_mask, fx_flag=expect_tag)
//   8 = fx_rounding_check(src_minor=r0, dst_minor=r1, rate_milli=r2, is_v2=r3,
//                         src_curr=decl_total, dst_curr=exp_row_h)
//
// Return codes:
//   0  = OFFICE_MATH_PASS
//   10 = ERR_SELFTEST_FAIL
//   11 = ERR_INVALID_MODE
//   21 = ERR_ROW_TOTAL_MISMATCH
//   22 = ERR_ROW_MEMBERSHIP_SWAP
//   23 = ERR_ROW_SOURCE_ID_TAMPER
//   24 = ERR_ROW_NEGATIVE_OR_OVERFLOW
//   25 = ERR_ROW_COUNT_MISMATCH
//   26 = ERR_ROW_SEQUENCE_GAP
//   31 = ERR_CURRENCY_MISMATCH
//   32 = ERR_UNIT_MISMATCH
//   33 = ERR_TAX_RATE_DRIFT
//   34 = ERR_ORDER_PREREQ_MISSING
//   35 = ERR_ORDER_FORBIDDEN_EDGE
//   36 = ERR_ORDER_DUPLICATE_STEP
//   37 = ERR_UNKNOWN_DEPENDENCY
//   41 = ERR_STALE_CONTEXT_REV
//   42 = ERR_FUTURE_CONTEXT_REV
//   43 = ERR_PARTIAL_WRITE_WAL
//   44 = ERR_PARTIAL_WRITE_AUDIT
//   45 = ERR_MISSING_LOCK_OR_PHASE
//   46 = ERR_CROSS_MODULE_TAG_MISMATCH
//   51 = ERR_MIGRATION_REV_STEP
//   52 = ERR_MIGRATION_COUNT_CONSERVE
//   53 = ERR_MIGRATION_SUM_CONSERVE
//   54 = ERR_MIGRATION_DIGEST_DRIFT
//   55 = ERR_FX_UNKNOWN_CURRENCY
//   56 = ERR_FX_INVALID_RATE
//   57 = ERR_FX_ROUNDING_DRIFT

/// Implements om m31 (1 arg) -> int.
fn om_m31(x:int) -> int
  = x & 2147483647;

/// Implements om abs (1 arg) -> int.
fn om_abs(x:int) -> int
  = (x < 0) ? (0 - x) : x;

/// Implements om mix (3 args) -> int.
fn om_mix(acc:int, v:int, k:int) -> int
  = om_m31((acc * 16777619) ^ (om_m31(v) + k));

/// Implements om amt (1 arg) -> int.
fn om_amt(r:int) -> int = r & 16383;
/// Implements om rid (1 arg) -> int.
fn om_rid(r:int) -> int = (r >> 14) & 63;
/// Implements om src (1 arg) -> int.
fn om_src(r:int) -> int = (r >> 20) & 1023;

/// Implements om row (3 args) -> int.
fn om_row(amt:int, rid:int, src:int) -> int
  = amt | (rid << 14) | (src << 20);

/// Computes om row hash one (3 args) -> int.
fn om_row_hash_one(acc:int, r:int, salt:int) -> int
  = om_mix(om_mix(om_mix(acc, om_amt(r), salt), om_rid(r), salt + 7), om_src(r), salt + 13);

/// Computes om rows digest (4 args) -> int.
fn om_rows_digest(r0:int, r1:int, r2:int, r3:int) -> int
  = om_row_hash_one(
      om_row_hash_one(
        om_row_hash_one(
          om_row_hash_one(216613626, r0, 11),
          r1, 31),
        r2, 53),
      r3, 97);

/// Implements om rows valid bounds (4 args) -> int.
fn om_rows_valid_bounds(r0:int, r1:int, r2:int, r3:int) -> int
  = (r0 < 0 || r1 < 0 || r2 < 0 || r3 < 0 ||
     om_amt(r0) <= 0 || om_amt(r1) <= 0 || om_amt(r2) <= 0 || om_amt(r3) <= 0 ||
     om_amt(r0) > 10000 || om_amt(r1) > 10000 || om_amt(r2) > 10000 || om_amt(r3) > 10000 ||
     om_rid(r0) == 0 || om_rid(r1) == 0 || om_rid(r2) == 0 || om_rid(r3) == 0 ||
     om_rid(r0) == om_rid(r1) || om_rid(r0) == om_rid(r2) || om_rid(r0) == om_rid(r3) ||
     om_rid(r1) == om_rid(r2) || om_rid(r1) == om_rid(r3) || om_rid(r2) == om_rid(r3)) ? 0 : 1;

/// Verifies om check rows (7 args) -> int.
fn om_check_rows(r0:int, r1:int, r2:int, r3:int, decl_total:int, exp_row_h:int, src_mask:int) -> int
  = (om_rows_valid_bounds(r0, r1, r2, r3) == 0) ? 24 :
    ((src_mask != 15 || om_src(r0) == 0 || om_src(r1) == 0 || om_src(r2) == 0 || om_src(r3) == 0) ? 23 :
    (((om_amt(r0) + om_amt(r1) + om_amt(r2) + om_amt(r3)) != decl_total) ? 21 :
    ((om_rows_digest(r0, r1, r2, r3) != exp_row_h) ? 22 : 0)));

/// Verifies om check units (1 arg) -> int.
fn om_check_units(cur_unit:int) -> int
  = (((cur_unit & 7) != ((cur_unit >> 3) & 7)) || (((cur_unit >> 28) & 1) != 0) || (cur_unit & 7) == 0) ? 31 :
    ((((cur_unit >> 6) & 7) != ((cur_unit >> 9) & 7) || ((cur_unit >> 6) & 7) == 0) ? 32 :
    ((((cur_unit >> 12) & 255) != ((cur_unit >> 20) & 255)) ? 33 : 0));

/// Verifies om check order (1 arg) -> int.
fn om_check_order(order_cfg:int) -> int
  = (((order_cfg >> 26) & 1) != 0) ? 37 :
    ((((order_cfg >> 24) & 1) != 0) ? 35 :
    ((((order_cfg >> 25) & 1) != 0) ? 36 :
    (((order_cfg & 255) & (((order_cfg >> 16) & 255) ^ 255)) != 0 || ((order_cfg >> 8) & 255) == 0) ? 34 : 0));

/// Verifies om check rev atom (1 arg) -> int.
fn om_check_rev_atom(rev_atom:int) -> int
  = ((((rev_atom >> 8) & 255) < (rev_atom & 255)) ? 41 :
    ((((rev_atom >> 8) & 255) > (rev_atom & 255)) ? 42 :
    ((((rev_atom >> 19) & 1) == 0 && (((rev_atom >> 20) & 1) != 0 || ((rev_atom >> 21) & 1) != 0)) ? 43 :
    ((((rev_atom >> 19) & 1) == 0 || ((rev_atom >> 20) & 1) == 0 || ((rev_atom >> 21) & 1) == 0) ? 44 :
    ((((rev_atom >> 16) & 7) != 2 || ((rev_atom >> 22) & 1) == 0) ? 45 : 0)))));

/// Implements om composite tag (8 args) -> int.
fn om_composite_tag(r0:int, r1:int, r2:int, r3:int, cur_unit:int, order_cfg:int, rev_atom:int, src_mask:int) -> int
  = om_mix(
      om_mix(
        om_mix(
          om_mix(
            om_mix(om_rows_digest(r0, r1, r2, r3), cur_unit, 131),
            order_cfg, 163),
          rev_atom, 197),
        src_mask, 223),
      om_amt(r0) + om_amt(r1) + om_amt(r2) + om_amt(r3), 251);

/// Verifies om check common (3 args) -> int.
fn om_check_common(cur_unit:int, order_cfg:int, rev_atom:int) -> int
  = (let c_uni = om_check_units(cur_unit) in
     (c_uni != 0) ? c_uni :
     (let c_ord = om_check_order(order_cfg) in
      (c_ord != 0) ? c_ord : om_check_rev_atom(rev_atom)));

/// Verifies om verify (11 args) -> int.
fn om_verify(r0:int, r1:int, r2:int, r3:int, decl_total:int, exp_row_h:int, cur_unit:int, order_cfg:int, rev_atom:int, src_mask:int, expect_tag:int) -> int
  = (let c_row = om_check_rows(r0, r1, r2, r3, decl_total, exp_row_h, src_mask) in
     (c_row != 0) ? c_row :
     (let c_com = om_check_common(cur_unit, order_cfg, rev_atom) in
      (c_com != 0) ? c_com :
      ((expect_tag != om_composite_tag(r0, r1, r2, r3, cur_unit, order_cfg, rev_atom, src_mask)) ? 46 : 0)));

/// Computes om stream hash step (4 args) -> int.
fn om_stream_hash_step(acc:int, row:int, row_idx:int, salt:int) -> int
  = om_mix(om_row_hash_one(acc, row, 11 + (row_idx & 1023) + (salt & 127)), row_idx, 97);

/// Verifies om stream row check (4 args) -> int.
fn om_stream_row_check(row:int, row_idx:int, exp_idx:int, src_ok:int) -> int
  = (row < 0 || om_amt(row) <= 0 || om_amt(row) > 10000 || om_rid(row) == 0) ? 24 :
    ((src_ok == 0 || om_src(row) == 0) ? 23 :
    ((row_idx != exp_idx) ? 26 : 0));

/// Implements om stream tag (7 args) -> int.
fn om_stream_tag(acc_h:int, acc_tot:int, acc_cnt:int, cur_unit:int, order_cfg:int, rev_atom:int, src_mask:int) -> int
  = om_mix(
      om_mix(
        om_mix(
          om_mix(
            om_mix(om_m31(acc_h), cur_unit, 131),
            order_cfg, 163),
          rev_atom, 197),
        src_mask, 223),
      om_mix(acc_tot, acc_cnt, 251), 277);

/// Implements om stream finalize (11 args) -> int.
fn om_stream_finalize(acc_h:int, exp_h:int, acc_tot:int, decl_tot:int, acc_cnt:int, exp_cnt:int, cur_unit:int, order_cfg:int, rev_atom:int, src_mask:int, expect_tag:int) -> int
  = (acc_cnt <= 0 || acc_cnt != exp_cnt) ? 25 :
    ((src_mask != 15) ? 23 :
    ((acc_tot != decl_tot) ? 21 :
    ((om_m31(acc_h) != om_m31(exp_h)) ? 22 :
    (let c_com = om_check_common(cur_unit, order_cfg, rev_atom) in
     (c_com != 0) ? c_com :
     ((expect_tag != om_stream_tag(acc_h, acc_tot, acc_cnt, cur_unit, order_cfg, rev_atom, src_mask)) ? 46 : 0)))));

/// Implements om migration conserve (11 args) -> int.
fn om_migration_conserve(cnt_a:int, cnt_b:int, sum_a:int, sum_b:int, exp_cnt:int, exp_sum:int, src_rev:int, dst_rev:int, h_src:int, h_dst:int, fx_flag:int) -> int
  = (src_rev <= 0 || dst_rev != (src_rev + 1)) ? 51 :
    ((cnt_a < 0 || cnt_b < 0 || exp_cnt <= 0 || (cnt_a + cnt_b) != exp_cnt) ? 52 :
    ((sum_a < 0 || sum_b < 0 || (sum_a + sum_b) != exp_sum) ? 53 :
    ((fx_flag == 0 && om_m31(h_src) != om_m31(h_dst)) ? 54 : 0)));

/// Verifies om fx rounding check (6 args) -> int.
fn om_fx_rounding_check(src_minor:int, dst_minor:int, rate_milli:int, is_v2:int, src_curr:int, dst_curr:int) -> int
  = (src_curr < 1 || src_curr > 3 || dst_curr < 1 || dst_curr > 3) ? 55 :
    ((rate_milli <= 0 || (src_curr == dst_curr && rate_milli != 1000)) ? 56 :
    (let exp_dst = (src_minor * rate_milli + 500) / 1000 in
     let tol = (is_v2 != 0) ? 1 : 0 in
     (om_abs(dst_minor - exp_dst) > tol) ? 57 : 0));

/// Implements om st case (9 args) -> int.
fn om_st_case(r0:int, r1:int, total:int, exp_h:int, cu:int, oc:int, ra:int, sm:int, tag:int) -> int
  = om_verify(r0, r1, om_row(300, 3, 303), om_row(400, 4, 404), total, exp_h, cu, oc, ra, sm, tag);

/// Implements om selftest fixed (no args) -> int.
fn om_selftest_fixed() -> int
  = (let r0 = om_row(100, 1, 101) in
     let r1 = om_row(200, 2, 202) in
     let r2 = om_row(300, 3, 303) in
     let r3 = om_row(400, 4, 404) in
     let h_ok = om_rows_digest(r0, r1, r2, r3) in
     let cu_ok = 1 | (1 << 3) | (1 << 6) | (1 << 9) | (20 << 12) | (20 << 20) in
     let oc_ok = 15 | (16 << 8) | (15 << 16) in
     let oc_unk = oc_ok | (1 << 26) in
     let ra_ok = 8 | (8 << 8) | (2 << 16) | (1 << 19) | (1 << 20) | (1 << 21) | (1 << 22) in
     let t_ok = om_composite_tag(r0, r1, r2, r3, cu_ok, oc_ok, ra_ok, 15) in
     let r0_swap = om_row(150, 1, 101) in
     let r1_swap = om_row(150, 2, 202) in
     (om_st_case(r0, r1, 1000, h_ok, cu_ok, oc_ok, ra_ok, 15, t_ok) != 0) ? 10 :
     ((om_st_case(r0_swap, r1_swap, 1000, h_ok, cu_ok, oc_ok, ra_ok, 15, t_ok) != 22) ? 10 :
     ((om_st_case(r0, r1, 1000, h_ok, cu_ok, oc_unk, ra_ok, 15, t_ok) != 37) ? 10 :
     ((om_st_case(r0, r1, 1000, h_ok, cu_ok, oc_ok, ra_ok, 14, t_ok) != 23) ? 10 : 0))));

/// Implements om selftest stream (no args) -> int.
fn om_selftest_stream() -> int
  = (let cu_ok = 1 | (1 << 3) | (1 << 6) | (1 << 9) | (20 << 12) | (20 << 20) in
     let oc_ok = 15 | (16 << 8) | (15 << 16) in
     let ra_ok = 8 | (8 << 8) | (2 << 16) | (1 << 19) | (1 << 20) | (1 << 21) | (1 << 22) in
     let h0 = om_stream_hash_step(216613626, om_row(100, 1, 101), 0, 17) in
     let h1 = om_stream_hash_step(h0, om_row(200, 2, 202), 1, 17) in
     let st = om_stream_tag(h1, 300, 2, cu_ok, oc_ok, ra_ok, 15) in
     (om_stream_row_check(om_row(100, 1, 101), 0, 0, 1) != 0) ? 10 :
     ((om_stream_row_check(om_row(100, 1, 101), 2, 1, 1) != 26) ? 10 :
     ((om_stream_finalize(h1, h1, 300, 300, 2, 2, cu_ok, oc_ok, ra_ok, 15, st) != 0) ? 10 :
     ((om_stream_finalize(h1, h1, 300, 300, 1, 2, cu_ok, oc_ok, ra_ok, 15, st) != 25) ? 10 : 0))));

/// Implements om selftest mp2d (no args) -> int.
fn om_selftest_mp2d() -> int
  = ((om_migration_conserve(1024, 1024, 500000, 503715, 2048, 1003715, 7, 8, 12345, 12345, 0) != 0) ? 10 :
     ((om_migration_conserve(1024, 1023, 500000, 503715, 2048, 1003715, 7, 8, 12345, 12345, 0) != 52) ? 10 :
     ((om_fx_rounding_check(10000, 101, 10, 1, 1, 2) != 0) ? 10 :
     ((om_fx_rounding_check(10000, 102, 10, 1, 1, 2) != 57) ? 10 :
     ((om_fx_rounding_check(10000, 101, 10, 0, 1, 2) != 57) ? 10 : 0)))));

/// Implements om adv nonce prev (1 arg) -> int.
fn om_adv_nonce_prev(p:int) -> int = (p >> 15) & 32767;
/// Implements om adv nonce cur (1 arg) -> int.
fn om_adv_nonce_cur(p:int) -> int = p & 32767;

/// Implements om adversarial guard (11 args) -> int.
fn om_adversarial_guard(batch_a_seq:int, batch_b_seq:int, batch_a_end:int, batch_b_start:int, rate_epoch:int, tx_epoch:int, sum_a:int, sum_b:int, mode_tag:int, exp_mode_tag:int, nonce_pair:int) -> int
  = (batch_a_seq <= 0 || batch_b_seq != (batch_a_seq + 1) || batch_a_end < 0 || batch_b_start != (batch_a_end + 1)) ? 58 :
    ((rate_epoch <= 0 || tx_epoch <= 0 || rate_epoch != tx_epoch) ? 59 :
    ((sum_a < 0 || sum_b < 0 || sum_a > 1073741823 || sum_b > 1073741823 || (sum_a + sum_b) > 1073741823) ? 60 :
    ((mode_tag < 1 || mode_tag > 9 || mode_tag != exp_mode_tag || om_adv_nonce_cur(nonce_pair) <= om_adv_nonce_prev(nonce_pair)) ? 61 : 0)));

/// Implements om selftest mp2e (no args) -> int.
fn om_selftest_mp2e() -> int
  = ((om_adversarial_guard(1, 2, 1023, 1024, 8, 8, 500000, 503715, 7, 7, (10 << 15) | 11) != 0) ? 10 :
     ((om_adversarial_guard(2, 1, 1023, 1024, 8, 8, 500000, 503715, 7, 7, (10 << 15) | 11) != 58) ? 10 :
     ((om_adversarial_guard(1, 2, 1023, 1024, 7, 8, 500000, 503715, 7, 7, (10 << 15) | 11) != 59) ? 10 :
     ((om_adversarial_guard(1, 2, 1023, 1024, 8, 8, 1073741820, 100, 7, 7, (10 << 15) | 11) != 60) ? 10 :
     ((om_adversarial_guard(1, 2, 1023, 1024, 8, 8, 500000, 503715, 8, 7, (10 << 15) | 11) != 61) ? 10 :
     ((om_adversarial_guard(1, 2, 1023, 1024, 8, 8, 500000, 503715, 7, 7, (11 << 15) | 11) != 61) ? 10 : 0))))));

/// Executes om fx tri step (2 args) -> int.
fn om_fx_tri_step(amt:int, rate_milli:int) -> int
  = (amt * rate_milli + 500) / 1000;

/// Implements om mp2f guard (11 args) -> int.
fn om_mp2f_guard(r_ru:int, r_ue:int, r_er:int, ep_ru:int, ep_ue:int, ep_er:int, max_drift_bps:int, nonce_prev:int, nonce_cur:int, sum_delta:int, digest_delta:int) -> int
  = (r_ru <= 0 || r_ue <= 0 || r_er <= 0 || ep_ru <= 0 || ep_ue <= 0 || ep_er <= 0 || ep_ru != ep_ue || ep_ue != ep_er || max_drift_bps < 0 || max_drift_bps > 500) ? 62 :
    ((om_abs(om_fx_tri_step(om_fx_tri_step(om_fx_tri_step(10000, r_ru), r_ue), r_er) - 10000) > max_drift_bps) ? 62 :
    ((nonce_prev < 0 || nonce_cur < 0 || nonce_prev > 32767 || nonce_cur > 32767 || nonce_cur <= nonce_prev) ? 63 :
    ((sum_delta != 0 || digest_delta != 0) ? 64 : 0)));

/// Implements om selftest mp2f (no args) -> int.
fn om_selftest_mp2f() -> int
  = ((om_mp2f_guard(10, 920, 108696, 8, 8, 8, 10, 10, 11, 0, 0) != 0) ? 10 :
     ((om_mp2f_guard(10, 920, 112000, 8, 8, 8, 10, 10, 11, 0, 0) != 62) ? 10 :
     ((om_mp2f_guard(10, 920, 108696, 7, 8, 8, 10, 10, 11, 0, 0) != 62) ? 10 :
     ((om_mp2f_guard(10, 920, 108696, 8, 8, 8, 10, 32767, 32767, 0, 0) != 63) ? 10 :
     ((om_mp2f_guard(10, 920, 108696, 8, 8, 8, 10, 32767, 0, 0, 0) != 63) ? 10 :
     ((om_mp2f_guard(10, 920, 108696, 8, 8, 8, 10, 10, 11, 1, 0) != 64) ? 10 :
     ((om_mp2f_guard(10, 920, 108696, 8, 8, 8, 10, 10, 11, 0, 7) != 64) ? 10 : 0)))))));

/// Implements om signed round milli (2 args) -> int.
fn om_signed_round_milli(mag:int, rate_milli:int) -> int
  = (mag * rate_milli + 500) / 1000;

/// Computes om mp2g receipt hash (2 args) -> int.
fn om_mp2g_receipt_hash(prev_h:int, cur_seq:int) -> int
  = om_mix(prev_h, cur_seq, 313);

/// Implements om mp2g guard (11 args) -> int.
fn om_mp2g_guard(src_mag:int, rate_milli:int, dst_mag:int, flags:int, fx_b1:int, fx_b2:int, fx_exp:int, prev_seq:int, cur_seq:int, prev_h:int, link_h:int) -> int
  = (src_mag < 0 || src_mag > 1073741823 || dst_mag < 0 || rate_milli <= 0 || rate_milli > 1000000 || flags < 0 || flags > 3 || fx_b1 < 0 || fx_b2 < 0 || fx_b1 > 1073741823 || fx_b2 > 1073741823 || (fx_b1 + fx_b2) != fx_exp) ? 65 :
    ((om_abs(dst_mag - om_signed_round_milli(src_mag, rate_milli)) > (flags & 1)) ? 65 :
    ((prev_seq < 0 || cur_seq != (prev_seq + 1)) ? 66 :
    ((prev_h < 0 || link_h < 0 || link_h != om_mp2g_receipt_hash(prev_h, cur_seq)) ? 67 : 0)));

/// Implements om selftest mp2g (no args) -> int.
fn om_selftest_mp2g() -> int
  = (let lh = om_mp2g_receipt_hash(12345, 2) in
     (om_mp2g_guard(1050, 10, 11, 2, 500, 600, 1100, 1, 2, 12345, lh) != 0) ? 10 :
     ((om_mp2g_guard(1050, 10, 10, 2, 500, 600, 1100, 1, 2, 12345, lh) != 65) ? 10 :
     ((om_mp2g_guard(1000, 10, 10, 0, 500, 600, 1101, 1, 2, 12345, lh) != 65) ? 10 :
     ((om_mp2g_guard(1000, 10, 10, 0, 500, 600, 1100, 2, 2, 12345, lh) != 66) ? 10 :
     ((om_mp2g_guard(1000, 10, 10, 0, 500, 600, 1100, 1, 3, 12345, lh) != 66) ? 10 :
     ((om_mp2g_guard(1000, 10, 10, 0, 500, 600, 1100, 1, 2, 12345, lh + 1) != 67) ? 10 : 0))))));

/// Implements om fee expected (2 args) -> int.
fn om_fee_expected(gross:int, fee_bps:int) -> int
  = (gross * fee_bps + 5000) / 10000;

/// Implements om mp2h guard (11 args) -> int.
fn om_mp2h_guard(gross:int, fee_bps:int, fee_paid:int, net_amt:int, curr:int, prev_ep:int, cur_ep:int, prev_n:int, cur_n:int, h_a:int, h_b:int) -> int
  = (gross <= 0 || gross > 1073741823 || fee_bps < 0 || fee_bps > 2000 || curr < 1 || curr > 3 || fee_paid != om_fee_expected(gross, fee_bps) || net_amt < 0 || net_amt != (gross - fee_paid)) ? 68 :
    ((prev_ep <= 0 || cur_ep < prev_ep || (cur_ep == prev_ep && cur_n <= prev_n) || (cur_ep > prev_ep && cur_n <= 0)) ? 69 :
    ((h_a <= 0 || h_b <= 0 || h_a == h_b) ? 70 : 0));

/// Implements om selftest mp2h (no args) -> int.
fn om_selftest_mp2h() -> int
  = ((om_mp2h_guard(10000, 250, 250, 9750, 1, 7, 8, 99, 1, 11111, 22222) != 0) ? 10 :
     ((om_mp2h_guard(10000, 250, 249, 9751, 1, 7, 8, 99, 1, 11111, 22222) != 68) ? 10 :
     ((om_mp2h_guard(10000, 250, 250, 9750, 1, 8, 7, 99, 1, 11111, 22222) != 69) ? 10 :
     ((om_mp2h_guard(10000, 250, 250, 9750, 1, 8, 8, 50, 50, 11111, 22222) != 69) ? 10 :
     ((om_mp2h_guard(10000, 250, 250, 9750, 1, 7, 8, 99, 1, 11111, 11111) != 70) ? 10 : 0)))));

/// Implements om mp2i guard (11 args) -> int.
fn om_mp2i_guard(auth_t:int, target_t:int, rcpt_t:int, batch_t:int, drift_abs:int, max_drift:int, conserve_delta:int, conf_rev:int, tgt_rev:int, nonce_t:int, ep_conf:int) -> int
  = (auth_t <= 0 || target_t <= 0 || rcpt_t <= 0 || batch_t <= 0 || nonce_t <= 0 || auth_t != target_t || rcpt_t != target_t || batch_t != target_t || nonce_t != target_t) ? 71 :
    ((drift_abs < 0 || max_drift < 0 || max_drift > 2 || drift_abs > max_drift || conserve_delta != 0) ? 72 :
    ((conf_rev <= 0 || tgt_rev <= 0 || tgt_rev < conf_rev || (ep_conf != 0 && conf_rev >= 9 && tgt_rev < 9)) ? 73 : 0));

/// Implements om selftest mp2i (no args) -> int.
fn om_selftest_mp2i() -> int
  = ((om_mp2i_guard(101, 101, 101, 101, 0, 1, 0, 9, 9, 101, 1) != 0) ? 10 :
     ((om_mp2i_guard(101, 102, 101, 101, 0, 1, 0, 9, 9, 101, 1) != 71) ? 10 :
     ((om_mp2i_guard(101, 101, 101, 101, 3, 2, 0, 9, 9, 101, 1) != 72) ? 10 :
     ((om_mp2i_guard(101, 101, 101, 101, 0, 1, 1, 9, 9, 101, 1) != 72) ? 10 :
     ((om_mp2i_guard(101, 101, 101, 101, 0, 1, 0, 9, 8, 101, 1) != 73) ? 10 : 0)))));

/// Implements om mp2j guard (11 args) -> int.
fn om_mp2j_guard(rub_net:int, usd_net:int, eur_net:int, rub_eq:int, slip_abs:int, max_slip:int, residual:int, signer_a:int, signer_b:int, q_epoch:int, cur_epoch:int) -> int
  = (rub_net < 0 || rub_net > 1073741823 || usd_net < 0 || usd_net > 10000000 || eur_net < 0 || eur_net > 10000000 || rub_eq < 0 || (rub_net + usd_net * 90 + eur_net * 100) != rub_eq || slip_abs < 0 || max_slip < 0 || max_slip > 500 || slip_abs > max_slip || residual != 0) ? 74 :
    ((signer_a <= 0 || signer_b <= 0 || signer_a == signer_b || q_epoch <= 0 || cur_epoch <= 0 || q_epoch != cur_epoch) ? 75 : 0);

/// Implements om selftest mp2j (no args) -> int.
fn om_selftest_mp2j() -> int
  = ((om_mp2j_guard(1000, 10, 5, 2400, 12, 50, 0, 101, 202, 9, 9) != 0) ? 10 :
     ((om_mp2j_guard(1000, 10, 5, 2401, 12, 50, 0, 101, 202, 9, 9) != 74) ? 10 :
     ((om_mp2j_guard(1000, 10, 5, 2400, 51, 50, 0, 101, 202, 9, 9) != 74) ? 10 :
     ((om_mp2j_guard(1000, 10, 5, 2400, 12, 50, 1, 101, 202, 9, 9) != 74) ? 10 :
     ((om_mp2j_guard(1000, 10, 5, 2400, 12, 50, 0, 101, 101, 9, 9) != 75) ? 10 :
     ((om_mp2j_guard(1000, 10, 5, 2400, 12, 50, 0, 101, 202, 8, 9) != 75) ? 10 : 0))))));

/// Implements om mp2k guard (11 args) -> int.
fn om_mp2k_guard(idem_key:int, prev_key:int, req_ep:int, exp_ep:int, gross:int, net:int, tax:int, fee:int, debit_sum:int, credit_sum:int, reserve:int) -> int
  = (idem_key <= 0 || prev_key <= 0 || idem_key == prev_key || req_ep <= 0 || exp_ep <= 0 || req_ep > exp_ep) ? 76 :
    ((gross <= 0 || gross > 1073741823 || net < 0 || tax < 0 || fee < 0 || (net + tax + fee) != gross) ? 77 :
    ((debit_sum < 0 || credit_sum < 0 || debit_sum != credit_sum || reserve < 100) ? 78 : 0));

/// Implements om selftest mp2k (no args) -> int.
fn om_selftest_mp2k() -> int
  = ((om_mp2k_guard(2001, 2000, 9, 10, 10000, 8450, 1300, 250, 5000, 5000, 1000) != 0) ? 10 :
     ((om_mp2k_guard(2000, 2000, 9, 10, 10000, 8450, 1300, 250, 5000, 5000, 1000) != 76) ? 10 :
     ((om_mp2k_guard(2001, 2000, 11, 10, 10000, 8450, 1300, 250, 5000, 5000, 1000) != 76) ? 10 :
     ((om_mp2k_guard(2001, 2000, 9, 10, 10000, 8451, 1300, 250, 5000, 5000, 1000) != 77) ? 10 :
     ((om_mp2k_guard(2001, 2000, 9, 10, 10000, 8450, 1300, 250, 5000, 4999, 1000) != 78) ? 10 :
     ((om_mp2k_guard(2001, 2000, 9, 10, 10000, 8450, 1300, 250, 5000, 5000, 99) != 78) ? 10 : 0))))));

/// Implements om mp2l guard (11 args) -> int.
fn om_mp2l_guard(prev_tick:int, dt_ticks:int, next_tick:int, max_step:int, seq:int, expected_seq:int, prev_ep:int, cur_ep:int, spent:int, remaining:int, total:int) -> int
  = (prev_tick < 0 || prev_tick > 1073741823 || dt_ticks <= 0 || max_step <= 0 || max_step > 10000 || dt_ticks > max_step || next_tick != (prev_tick + dt_ticks)) ? 79 :
    ((seq < 0 || expected_seq < 0 || seq != expected_seq || prev_ep <= 0 || cur_ep < prev_ep) ? 80 :
    ((spent < 0 || remaining < 0 || total < 0 || total > 1073741823 || (spent + remaining) != total) ? 81 : 0));

/// Implements om selftest mp2l (no args) -> int.
fn om_selftest_mp2l() -> int
  = ((om_mp2l_guard(100, 16, 116, 60, 42, 42, 9, 9, 300, 700, 1000) != 0) ? 10 :
     ((om_mp2l_guard(100, 16, 115, 60, 42, 42, 9, 9, 300, 700, 1000) != 79) ? 10 :
     ((om_mp2l_guard(100, 61, 161, 60, 42, 42, 9, 9, 300, 700, 1000) != 79) ? 10 :
     ((om_mp2l_guard(100, 16, 116, 60, 41, 42, 9, 9, 300, 700, 1000) != 80) ? 10 :
     ((om_mp2l_guard(100, 16, 116, 60, 42, 42, 9, 8, 300, 700, 1000) != 80) ? 10 :
     ((om_mp2l_guard(100, 16, 116, 60, 42, 42, 9, 9, 301, 700, 1000) != 81) ? 10 : 0))))));

/// Implements om tb expected (4 args) -> int.
fn om_tb_expected(tb:int, ref:int, cost:int, cap:int) -> int
  = ((tb + ref - cost) > cap) ? cap : (tb + ref - cost);

/// Implements om mp2m guard (11 args) -> int.
fn om_mp2m_guard(req_mask:int, avail_mask:int, work_us:int, budget_us:int, slack_us:int, tokens_before:int, refill:int, cost:int, burst_cap:int, tokens_after:int, reserved:int) -> int
  = (req_mask < 0 || avail_mask < 0 || req_mask > 1073741823 || avail_mask > 1073741823 || (req_mask & avail_mask) != req_mask) ? 82 :
    ((work_us < 0 || budget_us <= 0 || work_us > 10000000 || budget_us > 10000000 || work_us > budget_us || slack_us != (budget_us - work_us)) ? 83 :
    ((reserved != 0 || burst_cap <= 0 || burst_cap > 10000000 || tokens_before < 0 || tokens_before > burst_cap || refill < 0 || refill > 1000000 || cost < 0 || cost > (tokens_before + refill) || tokens_after < 0 || tokens_after > burst_cap || tokens_after != om_tb_expected(tokens_before, refill, cost, burst_cap)) ? 84 : 0));

/// Implements om selftest mp2m (no args) -> int.
fn om_selftest_mp2m() -> int
  = ((om_mp2m_guard(13, 15, 14200, 16667, 2467, 80, 30, 10, 100, 100, 0) != 0) ? 10 :
     ((om_mp2m_guard(16, 15, 14200, 16667, 2467, 80, 30, 10, 100, 100, 0) != 82) ? 10 :
     ((om_mp2m_guard(13, 15, 16668, 16667, 0, 80, 30, 10, 100, 100, 0) != 83) ? 10 :
     ((om_mp2m_guard(13, 15, 14200, 16667, 2466, 80, 30, 10, 100, 100, 0) != 83) ? 10 :
     ((om_mp2m_guard(13, 15, 14200, 16667, 2467, 80, 30, 10, 100, 99, 0) != 84) ? 10 :
     ((om_mp2m_guard(13, 15, 14200, 16667, 2467, 80, 10, 95, 100, 0, 0) != 84) ? 10 : 0))))));

/// Implements om clamp sat (3 args) -> int.
fn om_clamp_sat(val:int, lo:int, hi:int) -> int
  = (val < lo) ? lo : ((val > hi) ? hi : val);

/// Implements om mp2n guard (11 args) -> int.
fn om_mp2n_guard(head:int, tail:int, len:int, cap:int, val:int, lo:int, hi:int, clamped:int, handle_gen:int, slot_gen:int, slot_alive:int) -> int
  = (cap <= 0 || cap > 1048576 || head < 0 || head >= cap || tail < 0 || tail >= cap || len < 0 || len > cap || tail != ((head + len) % cap)) ? 85 :
    ((val < 0 || val > 1073741823 || lo < 0 || hi < lo || hi > 1073741823 || clamped != om_clamp_sat(val, lo, hi)) ? 86 :
    ((handle_gen <= 0 || slot_gen <= 0 || slot_alive != 1 || handle_gen != slot_gen) ? 87 : 0));

/// Implements om selftest mp2n (no args) -> int.
fn om_selftest_mp2n() -> int
  = ((om_mp2n_guard(60, 4, 8, 64, 1500, 100, 1000, 1000, 7, 7, 1) != 0) ? 10 :
     ((om_mp2n_guard(60, 5, 8, 64, 1500, 100, 1000, 1000, 7, 7, 1) != 85) ? 10 :
     ((om_mp2n_guard(64, 4, 8, 64, 1500, 100, 1000, 1000, 7, 7, 1) != 85) ? 10 :
     ((om_mp2n_guard(60, 4, 8, 64, 1500, 100, 1000, 999, 7, 7, 1) != 86) ? 10 :
     ((om_mp2n_guard(60, 4, 8, 64, 1500, 100, 1000, 1000, 6, 7, 1) != 87) ? 10 :
     ((om_mp2n_guard(60, 4, 8, 64, 1500, 100, 1000, 1000, 7, 7, 0) != 87) ? 10 : 0))))));

/// Implements om chain next (3 args) -> int.
fn om_chain_next(prev_hash:int, seq:int, payload_len:int) -> int
  = ((prev_hash * 131 + seq * 31 + payload_len * 17 + 7) % 1000000007) + 1;

/// Implements om bit8 (1 arg) -> int.
fn om_bit8(n:int) -> int
  = (n == 0) ? 1 :
    ((n == 1) ? 2 :
    ((n == 2) ? 4 :
    ((n == 3) ? 8 :
    ((n == 4) ? 16 :
    ((n == 5) ? 32 :
    ((n == 6) ? 64 :
    ((n == 7) ? 128 : 0)))))));

/// Implements om mp2o guard (11 args) -> int.
fn om_mp2o_guard(prev_hash:int, seq:int, prev_seq:int, payload_len:int, next_hash:int, p0:int, p1:int, p2:int, free_part:int, total_cap:int, trans_cfg:int) -> int
  = (prev_hash <= 0 || prev_hash > 1000000007 || seq <= 0 || prev_seq < 0 || seq != (prev_seq + 1) || payload_len < 0 || payload_len > 1048576 || next_hash <= 0 || next_hash != om_chain_next(prev_hash, seq, payload_len)) ? 88 :
    ((total_cap <= 0 || total_cap > 1073741823 || p0 < 0 || p1 < 0 || p2 < 0 || free_part < 0 || (p0 + p1 + p2 + free_part) != total_cap) ? 89 :
    ((trans_cfg < 0 || (trans_cfg % 16) > 7 || ((trans_cfg / 16) % 16) > 7 || (trans_cfg / 256) <= 0 || (trans_cfg / 256) > 255 || (((trans_cfg / 256) & om_bit8((trans_cfg / 16) % 16)) == 0)) ? 90 : 0));

/// Implements om selftest mp2o (no args) -> int.
fn om_selftest_mp2o() -> int
  = ((om_mp2o_guard(42, 5, 4, 128, 7841, 100, 200, 50, 650, 1000, 1569) != 0) ? 10 :
     ((om_mp2o_guard(42, 4, 4, 128, 7841, 100, 200, 50, 650, 1000, 1569) != 88) ? 10 :
     ((om_mp2o_guard(42, 5, 4, 128, 0, 100, 200, 50, 650, 1000, 1569) != 88) ? 10 :
     ((om_mp2o_guard(42, 5, 4, 128, 7841, 100, 200, 50, 649, 1000, 1569) != 89) ? 10 :
     ((om_mp2o_guard(42, 5, 4, 128, 7841, 100, 200, 50, 650, 1000, 1601) != 90) ? 10 :
     ((om_mp2o_guard(42, 5, 4, 128, 7841, 100, 200, 50, 650, 1000, 33) != 90) ? 10 : 0))))));

/// Implements om pow2 cap (1 arg) -> int.
fn om_pow2_cap(attempt:int) -> int
  = (attempt == 0) ? 1 :
    ((attempt == 1) ? 2 :
    ((attempt == 2) ? 4 :
    ((attempt == 3) ? 8 :
    ((attempt == 4) ? 16 :
    ((attempt == 5) ? 32 :
    ((attempt == 6) ? 64 :
    ((attempt == 7) ? 128 :
    ((attempt == 8) ? 256 :
    ((attempt == 9) ? 512 : 1024)))))))));

/// Implements om backoff cap (3 args) -> int.
fn om_backoff_cap(attempt:int, base_delay:int, max_delay:int) -> int
  = ((base_delay * om_pow2_cap(attempt)) > max_delay) ? max_delay : (base_delay * om_pow2_cap(attempt));

/// Implements om mp2p guard (11 args) -> int.
fn om_mp2p_guard(seen_hw:int, req_id:int, window:int, max_step:int, attempt:int, base_delay:int, max_delay:int, delay_out:int, expected_rev:int, current_rev:int, fence_cfg:int) -> int
  = (seen_hw <= 0 || window <= 0 || max_step <= 0 || window > 1048576 || max_step > 1048576 || req_id <= 0 || (seen_hw > window && req_id < (seen_hw - window)) || req_id > (seen_hw + max_step)) ? 91 :
    ((base_delay <= 0 || max_delay < base_delay || max_delay > 10000000 || attempt < 0 || attempt > 10 || delay_out != om_backoff_cap(attempt, base_delay, max_delay)) ? 92 :
    ((fence_cfg < 0 || current_rev < 0 || current_rev >= 1023 || expected_rev != current_rev || (fence_cfg % 1024) != (current_rev + 1) || ((fence_cfg / 1024) % 1024) <= 0 || (fence_cfg / 1048576) <= 0 || (fence_cfg / 1048576) > 1023 || ((fence_cfg / 1024) % 1024) != (fence_cfg / 1048576)) ? 93 : 0));

/// Implements om selftest mp2p (no args) -> int.
fn om_selftest_mp2p() -> int
  = ((om_mp2p_guard(100, 102, 16, 8, 3, 50, 500, 400, 7, 7, 5248008) != 0) ? 10 :
     ((om_mp2p_guard(100, 83, 16, 8, 3, 50, 500, 400, 7, 7, 5248008) != 91) ? 10 :
     ((om_mp2p_guard(100, 109, 16, 8, 3, 50, 500, 400, 7, 7, 5248008) != 91) ? 10 :
     ((om_mp2p_guard(100, 102, 16, 8, 3, 50, 500, 399, 7, 7, 5248008) != 92) ? 10 :
     ((om_mp2p_guard(100, 102, 16, 8, 11, 50, 500, 500, 7, 7, 5248008) != 92) ? 10 :
     ((om_mp2p_guard(100, 102, 16, 8, 3, 50, 500, 400, 6, 7, 5248008) != 93) ? 10 : 0))))));

/// Implements om cb next (5 args) -> int.
fn om_cb_next(from_s:int, failures:int, threshold:int, elapsed:int, cooldown:int) -> int
  = (from_s == 0) ? ((failures >= threshold) ? 1 : 0) :
    ((from_s == 1) ? ((elapsed >= cooldown) ? 2 : 1) :
    ((from_s == 2) ? ((failures == 0) ? 0 : 1) : 99));

/// Initializes om tb2 new (4 args) -> int.
fn om_tb2_new(tokens:int, elapsed:int, rate:int, cap:int) -> int
  = ((tokens + elapsed * rate) > cap) ? cap : (tokens + elapsed * rate);

/// Implements om mp2q guard (11 args) -> int.
fn om_mp2q_guard(cb_cfg:int, failures:int, threshold:int, elapsed:int, cooldown:int, tokens:int, rate:int, cap:int, cost:int, prev_count:int, sw_cfg:int) -> int
  = (cb_cfg < 0 || (cb_cfg % 4) > 2 || (cb_cfg / 4) > 2 || threshold <= 0 || cooldown <= 0 || failures < 0 || elapsed < 0 || (cb_cfg / 4) != om_cb_next(cb_cfg % 4, failures, threshold, elapsed, cooldown)) ? 94 :
    ((cap <= 0 || cap > 10000000 || tokens < 0 || tokens > cap || rate < 0 || rate > 100000 || elapsed > 100000 || cost < 0 || cost > om_tb2_new(tokens, elapsed, rate, cap)) ? 95 :
    ((prev_count < 0 || prev_count > 100000 || sw_cfg < 0 || ((sw_cfg / 64) % 64) <= 0 || ((sw_cfg / 4096) % 64) > ((sw_cfg / 64) % 64) || (sw_cfg / 262144) <= 0 || (sw_cfg / 262144) > 1000 || (((prev_count * (((sw_cfg / 64) % 64) - ((sw_cfg / 4096) % 64))) / ((sw_cfg / 64) % 64)) + (sw_cfg % 64)) > (sw_cfg / 262144)) ? 96 : 0));

/// Implements om selftest mp2q (no args) -> int.
fn om_selftest_mp2q() -> int
  = ((om_mp2q_guard(4, 5, 5, 10, 30, 20, 2, 100, 35, 40, 10549140) != 0) ? 10 :
     ((om_mp2q_guard(0, 5, 5, 10, 30, 20, 2, 100, 35, 40, 10549140) != 94) ? 10 :
     ((om_mp2q_guard(9, 0, 5, 29, 30, 20, 2, 100, 35, 40, 10549140) != 94) ? 10 :
     ((om_mp2q_guard(4, 5, 5, 10, 30, 20, 2, 100, 41, 40, 10549140) != 95) ? 10 :
     ((om_mp2q_guard(4, 5, 5, 10, 30, 20, 2, 100, 35, 42, 10549140) != 96) ? 10 :
     ((om_mp2q_guard(4, 5, 5, 10, 30, 20, 2, 100, 35, 40, 10549141) != 96) ? 10 : 0))))));

/// Implements om wm action (3 args) -> int.
fn om_wm_action(depth:int, warn_wm:int, crit_wm:int) -> int
  = (depth <= warn_wm) ? 0 : ((depth <= crit_wm) ? 1 : 2);

/// Implements om mp2r guard (11 args) -> int.
fn om_mp2r_guard(now_ts:int, lease_exp:int, ttl:int, max_ttl:int, new_exp:int, abc_xor:int, seed:int, mask:int, acc:int, depth:int, wm_cfg:int) -> int
  = (now_ts < 0 || lease_exp <= now_ts || ttl <= 0 || max_ttl <= 0 || ttl > max_ttl || new_exp != (now_ts + ttl)) ? 97 :
    ((mask <= 0 || mask > 65535 || abc_xor < 0 || seed < 0 || acc < 0 || acc != ((abc_xor ^ seed) & mask)) ? 98 :
    ((depth < 0 || depth > 100000 || wm_cfg < 0 || (wm_cfg % 1024) <= 0 || ((wm_cfg / 1024) % 1024) < (wm_cfg % 1024) || (wm_cfg / 1048576) > 2 || (wm_cfg / 1048576) != om_wm_action(depth, wm_cfg % 1024, (wm_cfg / 1024) % 1024)) ? 99 : 0));

/// Implements om selftest mp2r (no args) -> int.
fn om_selftest_mp2r() -> int
  = ((om_mp2r_guard(100, 150, 60, 120, 160, 42, 15, 255, 37, 50, 92220) != 0) ? 10 :
     ((om_mp2r_guard(150, 150, 60, 120, 210, 42, 15, 255, 37, 50, 92220) != 97) ? 10 :
     ((om_mp2r_guard(100, 150, 121, 120, 221, 42, 15, 255, 37, 50, 92220) != 97) ? 10 :
     ((om_mp2r_guard(100, 150, 60, 120, 160, 42, 15, 0, 0, 50, 92220) != 98) ? 10 :
     ((om_mp2r_guard(100, 150, 60, 120, 160, 42, 15, 255, 36, 50, 92220) != 98) ? 10 :
     ((om_mp2r_guard(100, 150, 60, 120, 160, 42, 15, 255, 37, 70, 92220) != 99) ? 10 : 0))))));

/// Executes om ema step (4 args) -> int.
fn om_ema_step(alpha:int, scale:int, sample:int, prev:int) -> int
  = (alpha * sample + (scale - alpha) * prev) / scale;

/// Implements om mp2s guard (11 args) -> int.
fn om_mp2s_guard(acks:int, total_nodes:int, head:int, tail:int, cap:int, count:int, alpha:int, scale:int, sample:int, prev:int, next_ema:int) -> int
  = (total_nodes <= 0 || total_nodes > 100000 || acks < 0 || acks > total_nodes || (acks * 2) <= total_nodes) ? 100 :
    ((cap <= 0 || cap > 1048576 || head < 0 || head >= cap || tail < 0 || tail >= cap || count < 0 || count >= cap || count != ((head - tail + cap) % cap)) ? 101 :
    ((scale <= 0 || scale > 10000 || alpha < 0 || alpha > scale || sample < 0 || sample > 1000000 || prev < 0 || prev > 1000000 || next_ema < 0 || next_ema != om_ema_step(alpha, scale, sample, prev)) ? 102 : 0));

/// Implements om selftest mp2s (no args) -> int.
fn om_selftest_mp2s() -> int
  = ((om_mp2s_guard(3, 5, 4, 60, 64, 8, 25, 100, 200, 100, 125) != 0) ? 10 :
     ((om_mp2s_guard(2, 5, 4, 60, 64, 8, 25, 100, 200, 100, 125) != 100) ? 10 :
     ((om_mp2s_guard(2, 4, 4, 60, 64, 8, 25, 100, 200, 100, 125) != 100) ? 10 :
     ((om_mp2s_guard(3, 5, 4, 60, 64, 9, 25, 100, 200, 100, 125) != 101) ? 10 :
     ((om_mp2s_guard(3, 5, 4, 60, 64, 8, 101, 100, 200, 100, 125) != 102) ? 10 :
     ((om_mp2s_guard(3, 5, 4, 60, 64, 8, 25, 100, 200, 100, 124) != 102) ? 10 : 0))))));

/// Implements om lamport next (2 args) -> int.
fn om_lamport_next(local_ts:int, remote_ts:int) -> int
  = ((local_ts > remote_ts) ? local_ts : remote_ts) + 1;

/// Implements om mp2t guard (11 args) -> int.
fn om_mp2t_guard(base_epoch:int, new_epoch:int, delta_bytes:int, max_delta:int, total:int, weight:int, sum_weights:int, share:int, local_ts:int, remote_ts:int, next_ts:int) -> int
  = (base_epoch < 0 || new_epoch <= base_epoch || delta_bytes < 0 || max_delta <= 0 || max_delta > 1073741823 || delta_bytes > max_delta) ? 103 :
    ((total < 0 || total > 10000000 || sum_weights <= 0 || sum_weights > 100000 || weight < 0 || weight > sum_weights || share < 0 || share != ((total * weight) / sum_weights)) ? 104 :
    ((local_ts < 0 || remote_ts < 0 || next_ts <= 0 || next_ts != om_lamport_next(local_ts, remote_ts)) ? 105 : 0));

/// Implements om selftest mp2t (no args) -> int.
fn om_selftest_mp2t() -> int
  = ((om_mp2t_guard(10, 11, 4096, 8192, 1000, 3, 10, 300, 42, 50, 51) != 0) ? 10 :
     ((om_mp2t_guard(10, 10, 4096, 8192, 1000, 3, 10, 300, 42, 50, 51) != 103) ? 10 :
     ((om_mp2t_guard(10, 11, 8193, 8192, 1000, 3, 10, 300, 42, 50, 51) != 103) ? 10 :
     ((om_mp2t_guard(10, 11, 4096, 8192, 1000, 3, 0, 300, 42, 50, 51) != 104) ? 10 :
     ((om_mp2t_guard(10, 11, 4096, 8192, 1000, 3, 10, 301, 42, 50, 51) != 104) ? 10 :
     ((om_mp2t_guard(10, 11, 4096, 8192, 1000, 3, 10, 300, 42, 50, 50) != 105) ? 10 : 0))))));

/// Implements om hist idx (3 args) -> int.
fn om_hist_idx(val:int, width:int, num_buckets:int) -> int
  = ((val / width) >= num_buckets) ? (num_buckets - 1) : (val / width);

/// Implements om hyst next (4 args) -> int.
fn om_hyst_next(val:int, low_th:int, high_th:int, prev_state:int) -> int
  = (val >= high_th) ? 1 : ((val <= low_th) ? 0 : prev_state);

/// Implements om mp2u guard (11 args) -> int.
fn om_mp2u_guard(val:int, width:int, num_buckets:int, idx:int, primary_hash:int, replica_hash:int, replica_lag:int, max_lag:int, low_th:int, high_th:int, hyst_cfg:int) -> int
  = (val < 0 || val > 1000000 || width <= 0 || width > 100000 || num_buckets <= 0 || num_buckets > 10000 || idx < 0 || idx != om_hist_idx(val, width, num_buckets)) ? 106 :
    ((primary_hash <= 0 || replica_hash <= 0 || primary_hash != replica_hash || replica_lag < 0 || max_lag < 0 || replica_lag > max_lag) ? 107 :
    ((low_th < 0 || high_th <= low_th || high_th > 1000000 || hyst_cfg < 0 || hyst_cfg > 3 || (hyst_cfg / 2) != om_hyst_next(val, low_th, high_th, hyst_cfg % 2)) ? 108 : 0));

/// Implements om selftest mp2u (no args) -> int.
fn om_selftest_mp2u() -> int
  = ((om_mp2u_guard(35, 10, 10, 3, 777, 777, 2, 5, 20, 50, 3) != 0) ? 10 :
     ((om_mp2u_guard(35, 0, 10, 3, 777, 777, 2, 5, 20, 50, 3) != 106) ? 10 :
     ((om_mp2u_guard(35, 10, 10, 4, 777, 777, 2, 5, 20, 50, 3) != 106) ? 10 :
     ((om_mp2u_guard(35, 10, 10, 3, 777, 778, 2, 5, 20, 50, 3) != 107) ? 10 :
     ((om_mp2u_guard(35, 10, 10, 3, 777, 777, 6, 5, 20, 50, 3) != 107) ? 10 :
     ((om_mp2u_guard(35, 10, 10, 3, 777, 777, 2, 5, 20, 50, 1) != 108) ? 10 : 0))))));

/// Initializes om tb3 new (4 args) -> int.
fn om_tb3_new(tokens:int, elapsed:int, rate:int, cap:int) -> int
  = ((tokens + elapsed * rate) > cap) ? cap : (tokens + elapsed * rate);

/// Implements om abs diff (2 args) -> int.
fn om_abs_diff(x:int, y:int) -> int
  = (x >= y) ? (x - y) : (y - x);

/// Implements om merkle pair (3 args) -> int.
fn om_merkle_pair(a:int, b:int, salt:int) -> int
  = ((((a < b) ? a : b) * 131 + ((a < b) ? b : a) * 31 + salt * 17 + 13) % 1000000007) + 1;

/// Implements om mp2v guard (11 args) -> int.
fn om_mp2v_guard(tb_cfg:int, elapsed:int, rate:int, cost:int, curr:int, prev:int, step_cfg:int, a:int, b:int, salt:int, parent:int) -> int
  = (tb_cfg < 0 || (tb_cfg / 1024) <= 0 || (tb_cfg / 1024) > 1023 || (tb_cfg % 1024) > (tb_cfg / 1024) || elapsed < 0 || elapsed > 10000 || rate < 0 || rate > 10000 || cost < 0 || cost > om_tb3_new(tb_cfg % 1024, elapsed, rate, tb_cfg / 1024)) ? 109 :
    ((step_cfg < 0 || curr < 0 || prev < 0 || (step_cfg % 1024) <= 0 || ((step_cfg / 1024) % 1024) > (step_cfg / 1048576) || (step_cfg / 1048576) > 1023 || curr < ((step_cfg / 1024) % 1024) || curr > (step_cfg / 1048576) || om_abs_diff(curr, prev) > (step_cfg % 1024)) ? 110 :
    ((a <= 0 || b <= 0 || salt <= 0 || parent <= 0 || parent != om_merkle_pair(a, b, salt)) ? 111 : 0));

/// Implements om selftest mp2v (no args) -> int.
fn om_selftest_mp2v() -> int
  = ((om_mp2v_guard(102420, 5, 4, 35, 120, 110, 209766415, 17, 9, 3, 1771) != 0) ? 10 :
     ((om_mp2v_guard(102420, 5, 4, 41, 120, 110, 209766415, 17, 9, 3, 1771) != 109) ? 10 :
     ((om_mp2v_guard(102420, 5, 4, 35, 126, 110, 209766415, 17, 9, 3, 1771) != 110) ? 10 :
     ((om_mp2v_guard(102420, 5, 4, 35, 201, 195, 209766415, 17, 9, 3, 1771) != 110) ? 10 :
     ((om_mp2v_guard(102420, 5, 4, 35, 120, 110, 209766415, 9, 17, 3, 1771) != 0) ? 10 :
     ((om_mp2v_guard(102420, 5, 4, 35, 120, 110, 209766415, 17, 9, 3, 1770) != 111) ? 10 : 0))))));

/// Implements om 2pc ok (2 args) -> int.
fn om_2pc_ok(prev_state:int, next_state:int) -> int
  = ((prev_state == 0 && (next_state == 1 || next_state == 3)) ||
     (prev_state == 1 && (next_state == 2 || next_state == 3))) ? 1 : 0;

/// Implements om pow2 w (1 arg) -> int.
fn om_pow2_w(attempt:int) -> int
  = (attempt <= 0) ? 1 :
    ((attempt == 1) ? 2 :
    ((attempt == 2) ? 4 :
    ((attempt == 3) ? 8 :
    ((attempt == 4) ? 16 :
    ((attempt == 5) ? 32 :
    ((attempt == 6) ? 64 :
    ((attempt == 7) ? 128 :
    ((attempt == 8) ? 256 :
    ((attempt == 9) ? 512 :
    ((attempt == 10) ? 1024 :
    ((attempt == 11) ? 2048 :
    ((attempt == 12) ? 4096 : 8192))))))))))));

/// Implements om backoff capped (3 args) -> int.
fn om_backoff_capped(base:int, attempt:int, max_delay:int) -> int
  = (attempt >= 14) ? max_delay :
    (((base * om_pow2_w(attempt)) >= max_delay) ? max_delay : (base * om_pow2_w(attempt)));

/// Implements om mp2w guard (11 args) -> int.
fn om_mp2w_guard(prev_state:int, next_state:int, tx_epoch:int, exp_epoch:int, used:int, budget:int, thr_cfg:int, rep_burn:int, alert_flag:int, bo_cfg:int, dl_cfg:int) -> int
  = (tx_epoch <= 0 || tx_epoch != exp_epoch || om_2pc_ok(prev_state, next_state) == 0) ? 112 :
    ((used < 0 || budget <= 0 || (thr_cfg % 16384) <= 0 || (thr_cfg / 16384) < (thr_cfg % 16384) || (thr_cfg / 16384) > 10000 || rep_burn != ((used * 10000) / budget) || alert_flag != (((used * 10000) / budget) > (thr_cfg % 16384) ? 1 : 0)) ? 113 :
    (((bo_cfg % 1024) <= 0 || ((bo_cfg / 1024) % 64) < 0 || (bo_cfg / 65536) < 0 || (bo_cfg / 65536) > 20 || ((bo_cfg / 1024) % 64) > (bo_cfg / 65536) || (dl_cfg % 16384) <= 0 || (dl_cfg / 16384) != om_backoff_capped(bo_cfg % 1024, (bo_cfg / 1024) % 64, dl_cfg % 16384)) ? 114 : 0));

/// Implements om selftest mp2w (no args) -> int.
fn om_selftest_mp2w() -> int
  = ((om_mp2w_guard(1, 2, 7, 7, 75, 100, 147463000, 7500, 1, 330852, 13108200) != 0) ? 10 :
     ((om_mp2w_guard(0, 2, 7, 7, 75, 100, 147463000, 7500, 1, 330852, 13108200) != 112) ? 10 :
     ((om_mp2w_guard(3, 2, 7, 7, 75, 100, 147463000, 7500, 1, 330852, 13108200) != 112) ? 10 :
     ((om_mp2w_guard(1, 2, 7, 7, 75, 100, 114697000, 7500, 1, 330852, 13108200) != 113) ? 10 :
     ((om_mp2w_guard(1, 2, 7, 7, 75, 100, 147463000, 7500, 0, 330852, 13108200) != 113) ? 10 :
     ((om_mp2w_guard(1, 2, 7, 7, 75, 100, 147463000, 7500, 1, 330852, 13124584) != 114) ? 10 : 0))))));

/// Implements om ring used (3 args) -> int.
fn om_ring_used(head:int, tail:int, cap:int) -> int
  = (head - tail + cap) % cap;

/// Implements om mp2x guard (11 args) -> int.
fn om_mp2x_guard(acks:int, total_nodes:int, now:int, old_exp:int, new_exp:int, max_ttl:int, head:int, tail:int, cap:int, push_n:int, exp_used:int) -> int
  = (total_nodes <= 0 || acks < 0 || acks > total_nodes || (acks * 2) <= total_nodes) ? 115 :
    ((now < 0 || old_exp <= 0 || max_ttl <= 0 || now >= old_exp || new_exp <= old_exp || (new_exp - now) > max_ttl) ? 116 :
    ((cap <= 0 || head < 0 || tail < 0 || head >= cap || tail >= cap || push_n <= 0 || om_ring_used(head, tail, cap) != exp_used || om_ring_used(head, tail, cap) >= cap || (om_ring_used(head, tail, cap) + push_n) > cap) ? 117 : 0));

/// Implements om selftest mp2x (no args) -> int.
fn om_selftest_mp2x() -> int
  = ((om_mp2x_guard(3, 5, 100, 150, 200, 120, 2, 6, 8, 1, 4) != 0) ? 10 :
     ((om_mp2x_guard(2, 5, 100, 150, 200, 120, 2, 6, 8, 1, 4) != 115) ? 10 :
     ((om_mp2x_guard(3, 5, 150, 150, 200, 120, 2, 6, 8, 1, 4) != 116) ? 10 :
     ((om_mp2x_guard(3, 5, 100, 150, 230, 120, 2, 6, 8, 1, 4) != 116) ? 10 :
     ((om_mp2x_guard(3, 5, 100, 150, 200, 120, 8, 6, 8, 1, 4) != 117) ? 10 :
     ((om_mp2x_guard(3, 5, 100, 150, 200, 120, 2, 6, 8, 5, 4) != 117) ? 10 : 0))))));

/// Implements om hyst y ok (4 args) -> int.
fn om_hyst_y_ok(hyst_cfg:int, val:int, low_t:int, high_t:int) -> int
  = (hyst_cfg < 0 || hyst_cfg > 3 || low_t < 0 || low_t >= high_t) ? 0 :
    (((hyst_cfg % 2) == 0) ? (((hyst_cfg / 2) == ((val >= high_t) ? 1 : 0)) ? 1 : 0) :
    (((hyst_cfg / 2) == ((val <= low_t) ? 0 : 1)) ? 1 : 0));

/// Implements om mp2y guard (11 args) -> int.
fn om_mp2y_guard(hyst_cfg:int, val:int, low_t:int, high_t:int, w_cfg:int, total:int, alloc_a:int, alloc_b:int, local_clk:int, remote_clk:int, next_cfg:int) -> int
  = (om_hyst_y_ok(hyst_cfg, val, low_t, high_t) == 0) ? 118 :
    ((w_cfg < 0 || (w_cfg % 1024) < 0 || (w_cfg / 1024) < 0 || ((w_cfg % 1024) + (w_cfg / 1024)) <= 0 || total < 0 || alloc_a < 0 || alloc_b < 0 || (alloc_a + alloc_b) > total || alloc_a != ((total * (w_cfg % 1024)) / ((w_cfg % 1024) + (w_cfg / 1024))) || alloc_b != ((total * (w_cfg / 1024)) / ((w_cfg % 1024) + (w_cfg / 1024)))) ? 119 :
    ((local_clk < 0 || remote_clk < 0 || next_cfg < 0 || (next_cfg / 16384) <= 0 || (((local_clk >= remote_clk) ? local_clk : remote_clk) + 1) > (next_cfg / 16384) || (next_cfg % 16384) != (((local_clk >= remote_clk) ? local_clk : remote_clk) + 1)) ? 120 : 0));

/// Implements om selftest mp2y (no args) -> int.
fn om_selftest_mp2y() -> int
  = ((om_mp2y_guard(2, 80, 30, 70, 7171, 100, 30, 70, 12, 19, 16384020) != 0) ? 10 :
     ((om_mp2y_guard(2, 60, 30, 70, 7171, 100, 30, 70, 12, 19, 16384020) != 118) ? 10 :
     ((om_mp2y_guard(1, 50, 30, 70, 7171, 100, 30, 70, 12, 19, 16384020) != 118) ? 10 :
     ((om_mp2y_guard(2, 80, 30, 70, 0, 100, 0, 0, 12, 19, 16384020) != 119) ? 10 :
     ((om_mp2y_guard(2, 80, 30, 70, 7171, 100, 31, 70, 12, 19, 16384020) != 119) ? 10 :
     ((om_mp2y_guard(2, 80, 30, 70, 7171, 100, 30, 70, 12, 19, 16384019) != 120) ? 10 : 0))))));

/// Implements om clamp z (2 args) -> int.
fn om_clamp_z(v:int, max_out:int) -> int
  = (v > max_out) ? max_out : ((v < (0 - max_out)) ? (0 - max_out) : v);

/// Implements om sib idx z (2 args) -> int.
fn om_sib_idx_z(depth:int, leaf_idx:int) -> int
  = (depth == 0) ? 0 : (((leaf_idx % 2) == 0) ? (leaf_idx + 1) : (leaf_idx - 1));

/// Implements om mp2z guard (11 args) -> int.
fn om_mp2z_guard(kp:int, err_b:int, max_out:int, out_b:int, new_nonce:int, min_seen:int, window:int, depth:int, max_depth:int, leaf_idx:int, sib_idx:int) -> int
  = (kp < 0 || err_b < 0 || err_b > 2000 || max_out <= 0 || max_out > 1000 || out_b < (1000 - max_out) || out_b > (1000 + max_out) || (out_b - 1000) != om_clamp_z(kp * (err_b - 1000), max_out)) ? 121 :
    ((window <= 0 || min_seen < 0 || new_nonce <= min_seen || (new_nonce - min_seen) >= window) ? 122 :
    ((depth < 0 || max_depth < 0 || max_depth > 13 || depth > max_depth || leaf_idx < 0 || leaf_idx >= om_pow2_w(depth) || sib_idx != om_sib_idx_z(depth, leaf_idx)) ? 123 : 0));

/// Implements om selftest mp2z (no args) -> int.
fn om_selftest_mp2z() -> int
  = ((om_mp2z_guard(4, 1012, 40, 1040, 105, 100, 16, 4, 12, 10, 11) != 0) ? 10 :
     ((om_mp2z_guard(4, 988, 40, 960, 105, 100, 16, 4, 12, 10, 11) != 0) ? 10 :
     ((om_mp2z_guard(4, 1012, 40, 1048, 105, 100, 16, 4, 12, 10, 11) != 121) ? 10 :
     ((om_mp2z_guard(4, 1012, 40, 1040, 100, 100, 16, 4, 12, 10, 11) != 122) ? 10 :
     ((om_mp2z_guard(4, 1012, 40, 1040, 116, 100, 16, 4, 12, 10, 11) != 122) ? 10 :
     ((om_mp2z_guard(4, 1012, 40, 1040, 105, 100, 16, 4, 12, 16, 17) != 123) ? 10 :
     ((om_mp2z_guard(4, 1012, 40, 1040, 105, 100, 16, 4, 12, 10, 10) != 123) ? 10 : 0)))))));

/// Implements om lerp aa (4 args) -> int.
fn om_lerp_aa(a:int, b:int, t:int, scale:int) -> int
  = (b >= a) ? (a + (((b - a) * t) / scale)) : (a - (((a - b) * t) / scale));

/// Implements om mp2aa guard (11 args) -> int.
fn om_mp2aa_guard(a:int, b:int, t:int, scale:int, rep_y:int, tb_cfg:int, dt:int, rate:int, rep_new:int, ep_cfg:int, digest:int) -> int
  = (a < 0 || b < 0 || scale <= 0 || t < 0 || t > scale || rep_y != om_lerp_aa(a, b, t, scale)) ? 124 :
    ((tb_cfg < 0 || (tb_cfg / 1024) <= 0 || (tb_cfg / 1024) > 1023 || (tb_cfg % 1024) > (tb_cfg / 1024) || dt < 0 || dt > 10000 || rate < 0 || rate > 10000 || rep_new != om_tb3_new(tb_cfg % 1024, dt, rate, tb_cfg / 1024)) ? 125 :
    ((ep_cfg < 0 || (ep_cfg / 1048576) > 1023 || ((ep_cfg / 1024) % 1024) <= (ep_cfg % 1024) || ((ep_cfg / 1024) % 1024) > (ep_cfg / 1048576) || digest <= 0) ? 126 : 0));

/// Implements om selftest mp2aa (no args) -> int.
fn om_selftest_mp2aa() -> int
  = ((om_mp2aa_guard(100, 200, 25, 100, 125, 51220, 5, 4, 40, 15740938, 99991) != 0) ? 10 :
     ((om_mp2aa_guard(200, 100, 25, 100, 175, 51220, 5, 4, 40, 15740938, 99991) != 0) ? 10 :
     ((om_mp2aa_guard(100, 200, 101, 100, 201, 51220, 5, 4, 40, 15740938, 99991) != 124) ? 10 :
     ((om_mp2aa_guard(100, 200, 25, 100, 125, 51220, 5, 4, 41, 15740938, 99991) != 125) ? 10 :
     ((om_mp2aa_guard(100, 200, 25, 100, 125, 51220, 5, 4, 40, 15738890, 99991) != 126) ? 10 :
     ((om_mp2aa_guard(100, 200, 25, 100, 125, 51220, 5, 4, 40, 15740938, 0) != 126) ? 10 : 0))))));

/// Implements om is pow2 ab (1 arg) -> int.
fn om_is_pow2_ab(s:int) -> int
  = (s == 1 || s == 2 || s == 4 || s == 8 || s == 16 || s == 32 || s == 64 || s == 128 || s == 256 || s == 512 || s == 1024 || s == 2048 || s == 4096 || s == 8192) ? 1 : 0;

/// Implements om bo jitter ab (4 args) -> int.
fn om_bo_jitter_ab(base:int, attempt:int, max_delay:int, jitter:int) -> int
  = ((om_backoff_capped(base, attempt, max_delay) + jitter) > max_delay) ? max_delay : (om_backoff_capped(base, attempt, max_delay) + jitter);

/// Implements om mp2ab guard (11 args) -> int.
fn om_mp2ab_guard(bo_cfg:int, jitter:int, max_delay:int, rep_delay:int, head:int, tail:int, size:int, rep_lag:int, dl_cfg:int, deadline:int, grace:int) -> int
  = (bo_cfg < 0 || (bo_cfg % 1024) <= 0 || (bo_cfg / 65536) > 20 || ((bo_cfg / 1024) % 64) > (bo_cfg / 65536) || max_delay <= 0 || max_delay > 16383 || (bo_cfg % 1024) > max_delay || jitter < 0 || jitter > (bo_cfg % 1024) || rep_delay < (bo_cfg % 1024) || rep_delay > max_delay || rep_delay != om_bo_jitter_ab(bo_cfg % 1024, (bo_cfg / 1024) % 64, max_delay, jitter)) ? 127 :
    ((om_is_pow2_ab(size) == 0 || head < 0 || tail < 0 || head < tail || (head - tail) >= size || rep_lag != ((head - tail) % size)) ? 128 :
    ((dl_cfg < 0 || (dl_cfg / 1024) > 1023 || (dl_cfg / 1024) < (dl_cfg % 1024) || deadline < 0 || grace < 0 || (dl_cfg / 1024) > (deadline + grace)) ? 129 : 0));

/// Implements om selftest mp2ab (no args) -> int.
fn om_selftest_mp2ab() -> int
  = ((om_mp2ab_guard(329828, 25, 1000, 425, 19, 12, 16, 7, 122980, 150, 10) != 0) ? 10 :
     ((om_mp2ab_guard(329828, 25, 1000, 426, 19, 12, 16, 7, 122980, 150, 10) != 127) ? 10 :
     ((om_mp2ab_guard(329828, 25, 1000, 425, 19, 12, 15, 7, 122980, 150, 10) != 128) ? 10 :
     ((om_mp2ab_guard(329828, 25, 1000, 425, 28, 12, 16, 0, 122980, 150, 10) != 128) ? 10 :
     ((om_mp2ab_guard(329828, 25, 1000, 425, 19, 12, 16, 7, 101500, 150, 10) != 129) ? 10 :
     ((om_mp2ab_guard(329828, 25, 1000, 425, 19, 12, 16, 7, 164964, 150, 10) != 129) ? 10 : 0))))));

/// Implements om crc seq ac (2 args) -> int.
fn om_crc_seq_ac(crc_in:int, seq:int) -> int
  = (crc_in * 131 + seq * 31 + 17) % 1000000007;

/// Implements om mp2ac guard (11 args) -> int.
fn om_mp2ac_guard(votes:int, total:int, prev_seq:int, seq:int, max_gap:int, crc_in:int, crc_out:int, inserted_at:int, now:int, ttl:int, rep_age:int) -> int
  = (total <= 0 || votes < 0 || votes > total || votes < ((total / 2) + 1)) ? 130 :
    ((prev_seq < 0 || max_gap <= 0 || seq <= prev_seq || (seq - prev_seq) > max_gap || crc_in < 0 || crc_out != om_crc_seq_ac(crc_in, seq)) ? 131 :
    ((inserted_at < 0 || now < inserted_at || ttl <= 0 || (now - inserted_at) > ttl || rep_age != (now - inserted_at)) ? 132 : 0));

/// Implements om selftest mp2ac (no args) -> int.
fn om_selftest_mp2ac() -> int
  = ((om_mp2ac_guard(3, 5, 10, 12, 4, 7, 1306, 100, 125, 30, 25) != 0) ? 10 :
     ((om_mp2ac_guard(2, 5, 10, 12, 4, 7, 1306, 100, 125, 30, 25) != 130) ? 10 :
     ((om_mp2ac_guard(3, 5, 10, 10, 4, 7, 1244, 100, 125, 30, 25) != 131) ? 10 :
     ((om_mp2ac_guard(3, 5, 10, 12, 4, 7, 1305, 100, 125, 30, 25) != 131) ? 10 :
     ((om_mp2ac_guard(3, 5, 10, 12, 4, 7, 1306, 126, 125, 30, 0) != 132) ? 10 :
     ((om_mp2ac_guard(3, 5, 10, 12, 4, 7, 1306, 100, 131, 30, 31) != 132) ? 10 : 0))))));

/// Implements om mp2ae guard (11 args) -> int.
fn om_mp2ae_guard(hyst_cfg:int, val:int, lo:int, hi:int, sum:int, count:int, max_win:int, rep_avg:int, key:int, shards:int, rep_slot:int) -> int
  = (om_hyst_y_ok(hyst_cfg, val, lo, hi) == 0) ? 133 :
    ((sum < 0 || sum > 1000000000 || max_win <= 0 || max_win > 10000 || count <= 0 || count > max_win || rep_avg != (sum / count)) ? 134 :
    ((key < 0 || key > 1000000000 || shards <= 0 || shards > 65536 || rep_slot < 0 || rep_slot >= shards || rep_slot != ((key * 2654435761) % shards)) ? 135 : 0));

/// Implements om selftest mp2ae (no args) -> int.
fn om_selftest_mp2ae() -> int
  = ((om_mp2ae_guard(2, 85, 30, 70, 450, 5, 16, 90, 42, 16, 10) != 0) ? 10 :
     ((om_mp2ae_guard(2, 65, 30, 70, 450, 5, 16, 90, 42, 16, 10) != 133) ? 10 :
     ((om_mp2ae_guard(2, 85, 30, 70, 450, 0, 16, 0, 42, 16, 10) != 134) ? 10 :
     ((om_mp2ae_guard(2, 85, 30, 70, 450, 5, 16, 91, 42, 16, 10) != 134) ? 10 :
     ((om_mp2ae_guard(2, 85, 30, 70, 450, 5, 16, 90, 42, 0, 0) != 135) ? 10 :
     ((om_mp2ae_guard(2, 85, 30, 70, 450, 5, 16, 90, 42, 16, 11) != 135) ? 10 : 0))))));

/// Implements om leaky af (4 args) -> int.
fn om_leaky_af(q:int, dt:int, drain:int, add:int) -> int
  = ((q > (dt * drain)) ? (q - (dt * drain)) : 0) + add;

/// Implements om mp2af guard (11 args) -> int.
fn om_mp2af_guard(q_cfg:int, dt:int, drain:int, add:int, rep_q:int, slot:int, bits:int, gen:int, wq_cfg:int, cost:int, max_burst:int) -> int
  = (q_cfg < 0 || (q_cfg / 1024) <= 0 || (q_cfg / 1024) > 1023 || (q_cfg % 1024) > (q_cfg / 1024) || dt < 0 || dt > 10000 || drain < 0 || drain > 10000 || add < 0 || add > (q_cfg / 1024) || om_leaky_af(q_cfg % 1024, dt, drain, add) > (q_cfg / 1024) || rep_q != om_leaky_af(q_cfg % 1024, dt, drain, add)) ? 136 :
    ((bits <= 0 || bits > 65536 || slot < 0 || slot >= bits || gen <= 0 || gen > 1000000) ? 137 :
    ((wq_cfg < 0 || (wq_cfg % 1024) <= 0 || (wq_cfg / 1024) <= 0 || (wq_cfg / 1024) > 1023 || max_burst <= 0 || ((wq_cfg % 1024) * (wq_cfg / 1024)) > max_burst || cost < 0 || cost > ((wq_cfg % 1024) * (wq_cfg / 1024))) ? 138 : 0));

/// Implements om selftest mp2af (no args) -> int.
fn om_selftest_mp2af() -> int
  = ((om_mp2af_guard(102430, 4, 5, 15, 25, 19, 64, 7, 25604, 80, 120) != 0) ? 10 :
     ((om_mp2af_guard(102430, 4, 5, 95, 105, 19, 64, 7, 25604, 80, 120) != 136) ? 10 :
     ((om_mp2af_guard(102430, 4, 5, 15, 26, 19, 64, 7, 25604, 80, 120) != 136) ? 10 :
     ((om_mp2af_guard(102430, 4, 5, 15, 25, 64, 64, 7, 25604, 80, 120) != 137) ? 10 :
     ((om_mp2af_guard(102430, 4, 5, 15, 25, 19, 64, 0, 25604, 80, 120) != 137) ? 10 :
     ((om_mp2af_guard(102430, 4, 5, 15, 25, 19, 64, 7, 25604, 101, 120) != 138) ? 10 : 0))))));

/// Implements om wm2 next ag (4 args) -> int.
fn om_wm2_next_ag(prev_st:int, level:int, low:int, high:int) -> int
  = (prev_st == 0) ? ((level >= high) ? 1 : 0) : ((level <= low) ? 0 : 1);

/// Implements om mp2ag guard (11 args) -> int.
fn om_mp2ag_guard(prev_tok:int, tok:int, ttl_rem:int, slack_b:int, wm_cfg:int, cap:int, level:int, st_cfg:int, frame_len:int, align:int, max_len:int) -> int
  = (prev_tok < 0 || tok <= prev_tok || tok > 1000000000 || ttl_rem < 0 || slack_b < 100 || slack_b > 100100 || ttl_rem < (slack_b - 100)) ? 139 :
    ((wm_cfg < 0 || cap <= 0 || cap > 1023 || (wm_cfg % 1024) >= (wm_cfg / 1024) || (wm_cfg / 1024) > cap || level < 0 || level > cap || st_cfg < 0 || st_cfg > 3 || (st_cfg / 2) != om_wm2_next_ag(st_cfg % 2, level, wm_cfg % 1024, wm_cfg / 1024)) ? 140 :
    ((align <= 0 || align > 8192 || om_is_pow2_ab(align) == 0 || max_len <= 0 || max_len > 1048576 || frame_len <= 0 || frame_len > max_len || (frame_len % align) != 0) ? 141 : 0));

/// Implements om selftest mp2ag (no args) -> int.
fn om_selftest_mp2ag() -> int
  = ((om_mp2ag_guard(10, 11, 50, 120, 81940, 100, 80, 2, 256, 64, 4096) != 0) ? 10 :
     ((om_mp2ag_guard(10, 10, 50, 120, 81940, 100, 80, 2, 256, 64, 4096) != 139) ? 10 :
     ((om_mp2ag_guard(10, 11, 50, 99, 81940, 100, 80, 2, 256, 64, 4096) != 139) ? 10 :
     ((om_mp2ag_guard(10, 11, 50, 120, 20560, 100, 80, 2, 256, 64, 4096) != 140) ? 10 :
     ((om_mp2ag_guard(10, 11, 50, 120, 81940, 100, 50, 2, 256, 64, 4096) != 140) ? 10 :
     ((om_mp2ag_guard(10, 11, 50, 120, 81940, 100, 80, 2, 250, 64, 4096) != 141) ? 10 :
     ((om_mp2ag_guard(10, 11, 50, 120, 81940, 100, 80, 2, 256, 48, 4096) != 141) ? 10 : 0)))))));

/// Implements om selftest b0 (no args) -> int.
fn om_selftest_b0() -> int
  = (om_selftest_fixed() != 0 || om_selftest_stream() != 0 || om_selftest_mp2d() != 0 || om_selftest_mp2e() != 0 || om_selftest_mp2f() != 0 || om_selftest_mp2g() != 0 || om_selftest_mp2h() != 0) ? 10 : 0;

/// Implements om selftest b1 (no args) -> int.
fn om_selftest_b1() -> int
  = (om_selftest_mp2i() != 0 || om_selftest_mp2j() != 0 || om_selftest_mp2k() != 0 || om_selftest_mp2l() != 0 || om_selftest_mp2m() != 0 || om_selftest_mp2n() != 0 || om_selftest_mp2o() != 0) ? 10 : 0;

/// Implements om selftest b2 (no args) -> int.
fn om_selftest_b2() -> int
  = (om_selftest_mp2p() != 0 || om_selftest_mp2q() != 0 || om_selftest_mp2r() != 0 || om_selftest_mp2s() != 0 || om_selftest_mp2t() != 0 || om_selftest_mp2u() != 0 || om_selftest_mp2v() != 0) ? 10 : 0;

/// Implements om selftest b3 (no args) -> int.
fn om_selftest_b3() -> int
  = (om_selftest_mp2w() != 0 || om_selftest_mp2x() != 0 || om_selftest_mp2y() != 0 || om_selftest_mp2z() != 0 || om_selftest_mp2aa() != 0 || om_selftest_mp2ab() != 0 || om_selftest_mp2ac() != 0 || om_selftest_mp2ae() != 0 || om_selftest_mp2af() != 0 || om_selftest_mp2ag() != 0) ? 10 : 0;

/// Implements om selftest (no args) -> int.
fn om_selftest() -> int
  = (om_selftest_b0() != 0 || om_selftest_b1() != 0 || om_selftest_b2() != 0 || om_selftest_b3() != 0) ? 10 : 0;

/// Executes om dispatch b0 (12 args) -> int.
fn om_dispatch_b0(mode:int, r0:int, r1:int, r2:int, r3:int, decl_total:int, exp_row_h:int, cur_unit:int, order_cfg:int, rev_atom:int, src_mask:int, expect_tag:int) -> int
  = (mode < 5) ?
      ((mode < 2) ?
        ((mode == 0) ? om_selftest() : om_verify(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag)) :
        ((mode == 2) ? om_composite_tag(r0, r1, r2, r3, cur_unit, order_cfg, rev_atom, src_mask) :
        ((mode == 3) ? om_stream_hash_step(r0, r1, r2, r3) : om_stream_row_check(r0, r1, r2, r3)))) :
      ((mode < 7) ?
        ((mode == 5) ? om_stream_finalize(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_stream_tag(r0, r1, r2, cur_unit, order_cfg, rev_atom, src_mask)) :
        ((mode == 7) ? om_migration_conserve(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) :
        ((mode == 8) ? om_fx_rounding_check(r0, r1, r2, r3, decl_total, exp_row_h) : om_adversarial_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag))));

/// Executes om dispatch b1 (12 args) -> int.
fn om_dispatch_b1(mode:int, r0:int, r1:int, r2:int, r3:int, decl_total:int, exp_row_h:int, cur_unit:int, order_cfg:int, rev_atom:int, src_mask:int, expect_tag:int) -> int
  = (mode < 14) ?
      ((mode < 12) ?
        ((mode == 10) ? om_mp2f_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_mp2g_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag)) :
        ((mode == 12) ? om_mp2h_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_mp2i_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag))) :
      ((mode < 16) ?
        ((mode == 14) ? om_mp2j_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_mp2k_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag)) :
        ((mode == 16) ? om_mp2l_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_mp2m_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag)));

/// Executes om dispatch b2 (12 args) -> int.
fn om_dispatch_b2(mode:int, r0:int, r1:int, r2:int, r3:int, decl_total:int, exp_row_h:int, cur_unit:int, order_cfg:int, rev_atom:int, src_mask:int, expect_tag:int) -> int
  = (mode < 22) ?
      ((mode < 20) ?
        ((mode == 18) ? om_mp2n_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_mp2o_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag)) :
        ((mode == 20) ? om_mp2p_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_mp2q_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag))) :
      ((mode < 24) ?
        ((mode == 22) ? om_mp2r_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_mp2s_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag)) :
        ((mode == 24) ? om_mp2t_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_mp2u_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag)));

/// Executes om dispatch b3 (12 args) -> int.
fn om_dispatch_b3(mode:int, r0:int, r1:int, r2:int, r3:int, decl_total:int, exp_row_h:int, cur_unit:int, order_cfg:int, rev_atom:int, src_mask:int, expect_tag:int) -> int
  = (mode < 30) ?
      ((mode < 28) ?
        ((mode == 26) ? om_mp2v_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_mp2w_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag)) :
        ((mode == 28) ? om_mp2x_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_mp2y_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag))) :
      ((mode < 32) ?
        ((mode == 30) ? om_mp2z_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_mp2aa_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag)) :
        ((mode == 32) ? om_mp2ab_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_mp2ac_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag)));

/// Verifies office math gate eval (12 args) -> int.
fn office_math_gate_eval(mode:int, r0:int, r1:int, r2:int, r3:int, decl_total:int, exp_row_h:int, cur_unit:int, order_cfg:int, rev_atom:int, src_mask:int, expect_tag:int) -> int
  = (mode < 0 || mode > 36) ? 11 :
    ((mode >= 34) ?
      ((mode == 34) ? om_mp2ae_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) :
      ((mode == 35) ? om_mp2af_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) :
       om_mp2ag_guard(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag))) :
    ((mode < 18) ?
      ((mode < 10) ? om_dispatch_b0(mode, r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_dispatch_b1(mode, r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag)) :
      ((mode < 26) ? om_dispatch_b2(mode, r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) : om_dispatch_b3(mode, r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag))));
