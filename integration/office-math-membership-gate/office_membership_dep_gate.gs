// office_membership_dep_gate.gs
// Direction 2 (Mathematics): Exact Row-Level Membership, Dependency Graph &
// Cross-Module Invariant Verifier for the Office Application (pure-GS, zero-libc).
//
// Scalar ABI (12 non-negative 31-bit int inputs -> 1 int result, LE64 stdin -> LE64 stdout):
//   mode:        0 = selftest (positive + core negative mutations)
//                1 = verify   (returns 0=OFFICE_MATH_PASS or fail-closed code)
//                2 = emit_tag (31-bit composite cross-module digest)
//   row0..row3:  packed (amt:14b [0..13]) | (row_id:6b [14..19]) | (src_h:10b [20..29])
//                Each row binds amount (1..10000) + unique row_id (1..63) + source hash (1..1023).
//   decl_total:  declared aggregate total sum across row0..row3
//   exp_row_h:   expected order/identity-sensitive row-membership digest (31-bit)
//   cur_unit:    packed (doc_curr:3b [0..2]) | (exp_curr:3b [3..5]) |
//                       (doc_unit:3b [6..8]) | (exp_unit:3b [9..11]) |
//                       (doc_tax:8b [12..19]) | (exp_tax:8b [20..27]) |
//                       (row_curr_mismatch:1b [28])
//   order_cfg:   packed (prereq_mask:8b [0..7]) | (step_bit:8b [8..15]) |
//                       (done_mask:8b [16..23]) | (forbid_edge:1b [24]) |
//                       (dup_step:1b [25])
//   rev_atom:    packed (doc_rev:8b [0..7]) | (ctx_rev:8b [8..15]) |
//                       (phase:3b [16..18]) | (wal_ok:1b [19]) |
//                       (rows_ok:1b [20]) | (audit_ok:1b [21]) |
//                       (lock_held:1b [22])
//   src_mask:    bitmask of valid source identity attestations (bits 0..3; must be 15)
//   expect_tag:  expected composite cross-module digest (31-bit)
//
// Return codes (mode 0 / mode 1):
//   0  = OFFICE_MATH_PASS
//   10 = ERR_SELFTEST_FAIL
//   11 = ERR_INVALID_MODE
//   21 = ERR_ROW_TOTAL_MISMATCH
//   22 = ERR_ROW_MEMBERSHIP_SWAP
//   23 = ERR_ROW_SOURCE_ID_TAMPER
//   24 = ERR_ROW_NEGATIVE_OR_OVERFLOW
//   31 = ERR_CURRENCY_MISMATCH
//   32 = ERR_UNIT_MISMATCH
//   33 = ERR_TAX_RATE_DRIFT
//   34 = ERR_ORDER_PREREQ_MISSING
//   35 = ERR_ORDER_FORBIDDEN_EDGE
//   36 = ERR_ORDER_DUPLICATE_STEP
//   41 = ERR_STALE_CONTEXT_REV
//   42 = ERR_FUTURE_CONTEXT_REV
//   43 = ERR_PARTIAL_WRITE_WAL
//   44 = ERR_PARTIAL_WRITE_AUDIT
//   45 = ERR_MISSING_LOCK_OR_PHASE
//   46 = ERR_CROSS_MODULE_TAG_MISMATCH

fn om_m31(x:int) -> int
  = x & 2147483647;

fn om_mix(acc:int, v:int, k:int) -> int
  = om_m31((acc * 16777619) ^ (om_m31(v) + k));

fn om_amt(r:int) -> int = r & 16383;
fn om_rid(r:int) -> int = (r >> 14) & 63;
fn om_src(r:int) -> int = (r >> 20) & 1023;

fn om_row_hash_one(acc:int, r:int, salt:int) -> int
  = om_mix(om_mix(om_mix(acc, om_amt(r), salt), om_rid(r), salt + 7), om_src(r), salt + 13);

fn om_rows_digest(r0:int, r1:int, r2:int, r3:int) -> int
  = om_row_hash_one(
      om_row_hash_one(
        om_row_hash_one(
          om_row_hash_one(216613626, r0, 11),
          r1, 31),
        r2, 53),
      r3, 97);

fn om_rows_valid_bounds(r0:int, r1:int, r2:int, r3:int) -> int
  = (r0 < 0 || r1 < 0 || r2 < 0 || r3 < 0 ||
     om_amt(r0) <= 0 || om_amt(r1) <= 0 || om_amt(r2) <= 0 || om_amt(r3) <= 0 ||
     om_amt(r0) > 10000 || om_amt(r1) > 10000 || om_amt(r2) > 10000 || om_amt(r3) > 10000 ||
     om_rid(r0) == 0 || om_rid(r1) == 0 || om_rid(r2) == 0 || om_rid(r3) == 0 ||
     om_rid(r0) == om_rid(r1) || om_rid(r0) == om_rid(r2) || om_rid(r0) == om_rid(r3) ||
     om_rid(r1) == om_rid(r2) || om_rid(r1) == om_rid(r3) || om_rid(r2) == om_rid(r3)) ? 0 : 1;

fn om_check_rows(r0:int, r1:int, r2:int, r3:int, decl_total:int, exp_row_h:int, src_mask:int) -> int
  = (om_rows_valid_bounds(r0, r1, r2, r3) == 0) ? 24 :
    ((src_mask != 15 || om_src(r0) == 0 || om_src(r1) == 0 || om_src(r2) == 0 || om_src(r3) == 0) ? 23 :
    (((om_amt(r0) + om_amt(r1) + om_amt(r2) + om_amt(r3)) != decl_total) ? 21 :
    ((om_rows_digest(r0, r1, r2, r3) != exp_row_h) ? 22 : 0)));

fn om_check_units(cur_unit:int) -> int
  = (((cur_unit & 7) != ((cur_unit >> 3) & 7)) || (((cur_unit >> 28) & 1) != 0) || (cur_unit & 7) == 0) ? 31 :
    ((((cur_unit >> 6) & 7) != ((cur_unit >> 9) & 7) || ((cur_unit >> 6) & 7) == 0) ? 32 :
    ((((cur_unit >> 12) & 255) != ((cur_unit >> 20) & 255)) ? 33 : 0));

fn om_check_order(order_cfg:int) -> int
  = (((order_cfg >> 24) & 1) != 0) ? 35 :
    ((((order_cfg >> 25) & 1) != 0) ? 36 :
    (((order_cfg & 255) & (((order_cfg >> 16) & 255) ^ 255)) != 0 || ((order_cfg >> 8) & 255) == 0) ? 34 : 0);

fn om_check_rev_atom(rev_atom:int) -> int
  = ((((rev_atom >> 8) & 255) < (rev_atom & 255)) ? 41 :
    ((((rev_atom >> 8) & 255) > (rev_atom & 255)) ? 42 :
    ((((rev_atom >> 19) & 1) == 0 && (((rev_atom >> 20) & 1) != 0 || ((rev_atom >> 21) & 1) != 0)) ? 43 :
    ((((rev_atom >> 19) & 1) == 0 || ((rev_atom >> 20) & 1) == 0 || ((rev_atom >> 21) & 1) == 0) ? 44 :
    ((((rev_atom >> 16) & 7) != 2 || ((rev_atom >> 22) & 1) == 0) ? 45 : 0)))));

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

fn om_verify(r0:int, r1:int, r2:int, r3:int, decl_total:int, exp_row_h:int, cur_unit:int, order_cfg:int, rev_atom:int, src_mask:int, expect_tag:int) -> int
  = (let c_row = om_check_rows(r0, r1, r2, r3, decl_total, exp_row_h, src_mask) in
     (c_row != 0) ? c_row :
     (let c_uni = om_check_units(cur_unit) in
      (c_uni != 0) ? c_uni :
      (let c_ord = om_check_order(order_cfg) in
       (c_ord != 0) ? c_ord :
       (let c_rev = om_check_rev_atom(rev_atom) in
        (c_rev != 0) ? c_rev :
        ((expect_tag != om_composite_tag(r0, r1, r2, r3, cur_unit, order_cfg, rev_atom, src_mask)) ? 46 : 0)))));

fn om_row(amt:int, rid:int, src:int) -> int
  = amt | (rid << 14) | (src << 20);

fn om_st_case(r0:int, r1:int, total:int, exp_h:int, cu:int, oc:int, ra:int, sm:int, tag:int) -> int
  = om_verify(r0, r1, om_row(300, 3, 303), om_row(400, 4, 404), total, exp_h, cu, oc, ra, sm, tag);

fn om_selftest() -> int
  = (let r0 = om_row(100, 1, 101) in
     let r1 = om_row(200, 2, 202) in
     let r2 = om_row(300, 3, 303) in
     let r3 = om_row(400, 4, 404) in
     let h_ok = om_rows_digest(r0, r1, r2, r3) in
     let cu_ok = 1 | (1 << 3) | (1 << 6) | (1 << 9) | (20 << 12) | (20 << 20) in
     let oc_ok = 15 | (16 << 8) | (15 << 16) in
     let ra_ok = 8 | (8 << 8) | (2 << 16) | (1 << 19) | (1 << 20) | (1 << 21) | (1 << 22) in
     let t_ok = om_composite_tag(r0, r1, r2, r3, cu_ok, oc_ok, ra_ok, 15) in
     let r0_swap = om_row(150, 1, 101) in
     let r1_swap = om_row(150, 2, 202) in
     let ra_stale = 8 | (7 << 8) | (2 << 16) | (1 << 19) | (1 << 20) | (1 << 21) | (1 << 22) in
     (om_st_case(r0, r1, 1000, h_ok, cu_ok, oc_ok, ra_ok, 15, t_ok) != 0) ? 10 :
     ((om_st_case(r0_swap, r1_swap, 1000, h_ok, cu_ok, oc_ok, ra_ok, 15, t_ok) != 22) ? 10 :
     ((om_st_case(r0, r1, 1000, h_ok, cu_ok, oc_ok, ra_stale, 15, t_ok) != 41) ? 10 :
     ((om_st_case(r0, r1, 1000, h_ok, cu_ok, oc_ok, ra_ok, 14, t_ok) != 23) ? 10 : 0))));

fn office_math_gate_eval(mode:int, r0:int, r1:int, r2:int, r3:int, decl_total:int, exp_row_h:int, cur_unit:int, order_cfg:int, rev_atom:int, src_mask:int, expect_tag:int) -> int
  = (mode == 0) ? om_selftest() :
    ((mode == 1) ? om_verify(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) :
    ((mode == 2) ? om_composite_tag(r0, r1, r2, r3, cur_unit, order_cfg, rev_atom, src_mask) : 11));
