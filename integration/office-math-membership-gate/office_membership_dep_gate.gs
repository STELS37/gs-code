// Office-wide Row-Level Membership, Dependency DAG, Revision & Atomicity Gate (MP-2b).
// Pure-GS, zero-libc, deterministic ELF64 (--scalars 12 --scalar-result).
// Supports fixed 4-row batches (modes 1..2) AND arbitrary-length O(1)-state
// streaming transactions (modes 3..6, e.g. 2,048+ rows).
//
// Inputs (mode, r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag):
//   mode = 0: self-test (returns 0 on pass, 10 on fail)
//   mode = 1: verify 4-row fixed batch (returns 0 on pass, else explicit error code)
//   mode = 2: compute 31-bit composite cross-module tag for 4-row fixed batch
//   mode = 3: stream_hash_step(acc_hash=r0, row=r1, row_idx=r2, salt=r3) -> next 31-bit acc_hash
//   mode = 4: stream_row_check(row=r0, row_idx=r1, exp_idx=r2, src_ok=r3) -> 0/23/24/26
//   mode = 5: stream_finalize(acc_hash=r0, exp_hash=r1, acc_total=r2, decl_total=r3,
//                             acc_count=decl_total, exp_count=exp_row_h,
//                             cur_unit, order_cfg, rev_atom, src_mask, expect_tag) -> 0 or error code
//   mode = 6: stream_emit_tag(acc_hash=r0, acc_total=r1, acc_count=r2,
//                             cur_unit, order_cfg, rev_atom, src_mask) -> 31-bit composite tag
//
// All scalar inputs fit non-negative 30-bit integers [0, 2^30-1]:
//   row:         (amt:14b [0..13]) | (rid:6b [14..19]) | (src:10b [20..29])
//   cur_unit:    (doc_curr:3b [0..2]) | (exp_curr:3b [3..5]) |
//                (doc_unit:3b [6..8]) | (exp_unit:3b [9..11]) |
//                (doc_tax:8b [12..19]) | (exp_tax:8b [20..27]) |
//                (row_curr_mismatch:1b [28])
//   order_cfg:   (prereq_mask:8b [0..7]) | (step_bit:8b [8..15]) |
//                (done_mask:8b [16..23]) | (forbid_edge:1b [24]) |
//                (dup_step:1b [25]) | (unknown_dep:1b [26])
//   rev_atom:    (doc_rev:8b [0..7]) | (ctx_rev:8b [8..15]) |
//                (phase:3b [16..18]) | (wal_ok:1b [19]) |
//                (rows_ok:1b [20]) | (audit_ok:1b [21]) |
//                (lock_held:1b [22])
//   src_mask:    bitmask of valid source identity attestations (bits 0..3; must be 15)
//   expect_tag:  expected composite cross-module digest (31-bit)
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

fn om_m31(x:int) -> int
  = x & 2147483647;

fn om_mix(acc:int, v:int, k:int) -> int
  = om_m31((acc * 16777619) ^ (om_m31(v) + k));

fn om_amt(r:int) -> int = r & 16383;
fn om_rid(r:int) -> int = (r >> 14) & 63;
fn om_src(r:int) -> int = (r >> 20) & 1023;

fn om_row(amt:int, rid:int, src:int) -> int
  = amt | (rid << 14) | (src << 20);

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
  = (((order_cfg >> 26) & 1) != 0) ? 37 :
    ((((order_cfg >> 24) & 1) != 0) ? 35 :
    ((((order_cfg >> 25) & 1) != 0) ? 36 :
    (((order_cfg & 255) & (((order_cfg >> 16) & 255) ^ 255)) != 0 || ((order_cfg >> 8) & 255) == 0) ? 34 : 0));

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

fn om_check_common(cur_unit:int, order_cfg:int, rev_atom:int) -> int
  = (let c_uni = om_check_units(cur_unit) in
     (c_uni != 0) ? c_uni :
     (let c_ord = om_check_order(order_cfg) in
      (c_ord != 0) ? c_ord : om_check_rev_atom(rev_atom)));

fn om_verify(r0:int, r1:int, r2:int, r3:int, decl_total:int, exp_row_h:int, cur_unit:int, order_cfg:int, rev_atom:int, src_mask:int, expect_tag:int) -> int
  = (let c_row = om_check_rows(r0, r1, r2, r3, decl_total, exp_row_h, src_mask) in
     (c_row != 0) ? c_row :
     (let c_com = om_check_common(cur_unit, order_cfg, rev_atom) in
      (c_com != 0) ? c_com :
      ((expect_tag != om_composite_tag(r0, r1, r2, r3, cur_unit, order_cfg, rev_atom, src_mask)) ? 46 : 0)));

fn om_stream_hash_step(acc:int, row:int, row_idx:int, salt:int) -> int
  = om_mix(om_row_hash_one(acc, row, 11 + (row_idx & 1023) + (salt & 127)), row_idx, 97);

fn om_stream_row_check(row:int, row_idx:int, exp_idx:int, src_ok:int) -> int
  = (row < 0 || om_amt(row) <= 0 || om_amt(row) > 10000 || om_rid(row) == 0) ? 24 :
    ((src_ok == 0 || om_src(row) == 0) ? 23 :
    ((row_idx != exp_idx) ? 26 : 0));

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

fn om_stream_finalize(acc_h:int, exp_h:int, acc_tot:int, decl_tot:int, acc_cnt:int, exp_cnt:int, cur_unit:int, order_cfg:int, rev_atom:int, src_mask:int, expect_tag:int) -> int
  = (acc_cnt <= 0 || acc_cnt != exp_cnt) ? 25 :
    ((src_mask != 15) ? 23 :
    ((acc_tot != decl_tot) ? 21 :
    ((om_m31(acc_h) != om_m31(exp_h)) ? 22 :
    (let c_com = om_check_common(cur_unit, order_cfg, rev_atom) in
     (c_com != 0) ? c_com :
     ((expect_tag != om_stream_tag(acc_h, acc_tot, acc_cnt, cur_unit, order_cfg, rev_atom, src_mask)) ? 46 : 0)))));

fn om_st_case(r0:int, r1:int, total:int, exp_h:int, cu:int, oc:int, ra:int, sm:int, tag:int) -> int
  = om_verify(r0, r1, om_row(300, 3, 303), om_row(400, 4, 404), total, exp_h, cu, oc, ra, sm, tag);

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

fn om_selftest() -> int
  = (om_selftest_fixed() != 0) ? 10 : om_selftest_stream();

fn office_math_gate_eval(mode:int, r0:int, r1:int, r2:int, r3:int, decl_total:int, exp_row_h:int, cur_unit:int, order_cfg:int, rev_atom:int, src_mask:int, expect_tag:int) -> int
  = (mode == 0) ? om_selftest() :
    ((mode == 1) ? om_verify(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) :
    ((mode == 2) ? om_composite_tag(r0, r1, r2, r3, cur_unit, order_cfg, rev_atom, src_mask) :
    ((mode == 3) ? om_stream_hash_step(r0, r1, r2, r3) :
    ((mode == 4) ? om_stream_row_check(r0, r1, r2, r3) :
    ((mode == 5) ? om_stream_finalize(r0, r1, r2, r3, decl_total, exp_row_h, cur_unit, order_cfg, rev_atom, src_mask, expect_tag) :
    ((mode == 6) ? om_stream_tag(r0, r1, r2, cur_unit, order_cfg, rev_atom, src_mask) : 11))))));
