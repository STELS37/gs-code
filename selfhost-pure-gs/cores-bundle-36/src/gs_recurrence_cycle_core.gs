// Pure-GS recurrence cycle discovery & event-phase partition policy core
// Extracted from gs-code/src/native-recurrence-cycle.mjs (10,913 B, 208 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: rc_tick_ok(work, delta)                                  // work + delta <= 100000
//   1: rc_examined_ok(examined)                                 // examined + 1 <= 384
//   2: rc_attempts_ok(attempts)                                 // attempts < 24
//   3: rc_period_ok(period)                                     // 1 <= period <= 8
//   4: rc_cycles_cap_ok(cycles_len)                             // cycles_len < 16
//   5: rc_const_pred_truth(is_lt, is_neg, is_zero)              // lt ? v<0 : v==0
//   6: rc_opposite_conflict(want_truth, has_opp, opp_truth)     // 1 if allowed, 0 if skip
//   7: rc_cert_match(next_const, next_truth, p_truth, key_eq)   // direct cert match
//   8: rc_allow_drift(period)                                   // period > 1
//   9: rc_skip_trivial_cycle(stable_only, period, has_k, all0)  // skip single-leaf zero drift
//  10: rc_accept_cycle(stable_only, finite, already_seen)       // (!stableOnly||finite)&&!seen
//  11: rc_extend_frontier(period, accepted, finite)             // period<8 && !(accepted&&!finite)
//  12: rc_cut_count_ok(cuts_len)                                // 1 <= cuts_len <= 3 (2^n <= 8)
//  13: rc_pow2_cuts(cuts_len)                                   // 1,2,4,8 for 0..3 else 0
//  14: rc_dag_collapse(yes, no)                                 // yes == no -> 1
//  15: rc_stride_ok(len_is_1, powers_empty, nonzero)            // uniform constant drift stride

fn rc_tick_ok(work: int, delta: int) -> int =
  (work + delta <= 100000) ? 1 : 0;

fn rc_examined_ok(examined: int) -> int =
  (examined < 384) ? 1 : 0;

fn rc_attempts_ok(attempts: int) -> int =
  (attempts < 24) ? 1 : 0;

fn rc_period_ok(period: int) -> int =
  (period >= 1 && period <= 8) ? 1 : 0;

fn rc_cycles_cap_ok(cycles_len: int) -> int =
  (cycles_len < 16) ? 1 : 0;

fn rc_const_pred_truth(is_lt: int, is_neg: int, is_zero: int) -> int =
  (is_lt == 1) ? ((is_neg == 1) ? 1 : 0) : ((is_zero == 1) ? 1 : 0);

fn rc_opposite_conflict(want_truth: int, has_opp: int, opp_truth: int) -> int =
  (want_truth == 1 && has_opp == 1 && opp_truth == 1) ? 0 : 1;

fn rc_cert_match(next_const: int, next_truth: int, p_truth: int, key_eq: int) -> int =
  ((next_const == 1 && next_truth == p_truth) || key_eq == 1) ? 1 : 0;

fn rc_allow_drift(period: int) -> int =
  (period > 1) ? 1 : 0;

fn rc_skip_trivial_cycle(stable_only: int, period: int, has_k: int, all0: int) -> int =
  (stable_only == 0 && period == 1 && has_k == 1 && all0 == 1) ? 1 : 0;

fn rc_accept_cycle(stable_only: int, finite: int, already_seen: int) -> int =
  ((stable_only == 0 || finite == 1) && already_seen == 0) ? 1 : 0;

fn rc_extend_frontier(period: int, accepted: int, finite: int) -> int =
  (period < 8 && (accepted == 0 || finite == 1)) ? 1 : 0;

fn rc_cut_count_ok(cuts_len: int) -> int =
  (cuts_len >= 1 && cuts_len <= 3) ? 1 : 0;

fn rc_pow2_cuts(cuts_len: int) -> int =
  (cuts_len == 0) ? 1 :
  ((cuts_len == 1) ? 2 :
  ((cuts_len == 2) ? 4 :
  ((cuts_len == 3) ? 8 : 0)));

fn rc_dag_collapse(yes: int, no: int) -> int =
  (yes == no) ? 1 : 0;

fn rc_stride_ok(len_is_1: int, powers_empty: int, nonzero: int) -> int =
  (len_is_1 == 1 && powers_empty == 1 && nonzero == 1) ? 1 : 0;

fn rc_lo(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 0) ? rc_tick_ok(s1, s2) :
  ((op == 1) ? rc_examined_ok(s1) :
  ((op == 2) ? rc_attempts_ok(s1) :
  ((op == 3) ? rc_period_ok(s1) :
  ((op == 4) ? rc_cycles_cap_ok(s1) :
  ((op == 5) ? rc_const_pred_truth(s1, s2, s3) :
  ((op == 6) ? rc_opposite_conflict(s1, s2, s3) : rc_cert_match(s1, s2, s3, s4)))))));

fn rc_hi(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 8) ? rc_allow_drift(s1) :
  ((op == 9) ? rc_skip_trivial_cycle(s1, s2, s3, s4) :
  ((op == 10) ? rc_accept_cycle(s1, s2, s3) :
  ((op == 11) ? rc_extend_frontier(s1, s2, s3) :
  ((op == 12) ? rc_cut_count_ok(s1) :
  ((op == 13) ? rc_pow2_cuts(s1) :
  ((op == 14) ? rc_dag_collapse(s1, s2) :
  ((op == 15) ? rc_stride_ok(s1, s2, s3) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? rc_lo(op, s1, s2, s3, s4) : rc_hi(op, s1, s2, s3, s4);
