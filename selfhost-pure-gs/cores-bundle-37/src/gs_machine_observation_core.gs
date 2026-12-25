// Pure-GS machine observation mining, reduction scoring & placement policy core
// Extracted from gs-code/src/native-machine-observation.mjs (10,748 B, 229 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: mo_better(aw, ab, bw, bb)                                // aw<bw || (aw==bw && ab<bb)
//   1: mo_useful(len, deg, abs_coeff)                           // useful polynomial check
//   2: mo_proposal_admit(useful, len, max_deg)                  // useful && len<=24 && maxDeg<=32
//   3: mo_common_factor_ok(deg)                                 // deg >= 2
//   4: mo_mine_work_ok(work)                                    // work <= 12000
//   5: mo_mine_score(uses, work)                                // min(12, uses) * work
//   6: mo_proposal_keep(uses)                                   // uses >= 2
//   7: mo_reduce_work_ok(work, terms_sz, obs_len)               // work+t+o<=4096 && t<=128
//   8: mo_reduce_accept(uses, sw, sb, bw, bb, best_uses)        // accept improved reduction
//   9: mo_term_work(deg, abs_coeff, is_neg_one)                 // per-term op weight
//  10: mo_obs_skip(modular, leaf_only)                          // modular && !leafOnly
//  11: mo_use_in_range(index, arity, obs_len)                   // arity <= index < arity+obs_len
//  12: mo_min(a, b)
//  13: mo_max0_sub1(n)                                          // max(0, n-1)
//  14: mo_abs_ge(abs_a, abs_b)                                  // abs_a >= abs_b

fn mo_better(aw: int, ab: int, bw: int, bb: int) -> int =
  (aw < bw || (aw == bw && ab < bb)) ? 1 : 0;

fn mo_useful(len: int, deg: int, abs_coeff: int) -> int =
  (len > 1 || (len == 1 && deg > 0 && (deg > 1 || abs_coeff > 1))) ? 1 : 0;

fn mo_proposal_admit(useful: int, len: int, max_deg: int) -> int =
  (useful == 1 && len <= 24 && max_deg <= 32) ? 1 : 0;

fn mo_common_factor_ok(deg: int) -> int =
  (deg >= 2) ? 1 : 0;

fn mo_mine_work_ok(work: int) -> int =
  (work <= 12000) ? 1 : 0;

fn mo_mine_score(uses: int, work: int) -> int =
  ((uses < 12) ? uses : 12) * work;

fn mo_proposal_keep(uses: int) -> int =
  (uses >= 2) ? 1 : 0;

fn mo_reduce_work_ok(work: int, terms_sz: int, obs_len: int) -> int =
  (work + terms_sz + obs_len <= 4096 && terms_sz <= 128) ? 1 : 0;

fn mo_reduce_accept(uses: int, sw: int, sb: int, bw: int, bb: int, best_uses: int) -> int =
  (uses == 1 && (mo_better(sw, sb, bw, bb) == 1 || (best_uses == 0 && sw == bw))) ? 1 : 0;

fn mo_term_work(deg: int, abs_coeff: int, is_neg_one: int) -> int =
  ((deg > 1) ? deg - 1 : 0) +
  ((abs_coeff > 1 && deg > 0) ? 1 : 0) +
  ((is_neg_one == 1 && deg > 0) ? 1 : 0);

fn mo_obs_skip(modular: int, leaf_only: int) -> int =
  (modular == 1 && leaf_only == 0) ? 1 : 0;

fn mo_use_in_range(index: int, arity: int, obs_len: int) -> int =
  (index >= arity && index < arity + obs_len) ? 1 : 0;

fn mo_min(a: int, b: int) -> int =
  (a < b) ? a : b;

fn mo_max0_sub1(n: int) -> int =
  (n > 1) ? n - 1 : 0;

fn mo_abs_ge(abs_a: int, abs_b: int) -> int =
  (abs_a >= abs_b) ? 1 : 0;

fn mo_lo(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 0) ? mo_better(s1, s2, s3, s4) :
  ((op == 1) ? mo_useful(s1, s2, s3) :
  ((op == 2) ? mo_proposal_admit(s1, s2, s3) :
  ((op == 3) ? mo_common_factor_ok(s1) :
  ((op == 4) ? mo_mine_work_ok(s1) :
  ((op == 5) ? mo_mine_score(s1, s2) :
  ((op == 6) ? mo_proposal_keep(s1) : mo_reduce_work_ok(s1, s2, s3)))))));

fn mo_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int) -> int =
  (op == 8) ? mo_reduce_accept(s1, s2, s3, s4, s5, s6) :
  ((op == 9) ? mo_term_work(s1, s2, s3) :
  ((op == 10) ? mo_obs_skip(s1, s2) :
  ((op == 11) ? mo_use_in_range(s1, s2, s3) :
  ((op == 12) ? mo_min(s1, s2) :
  ((op == 13) ? mo_max0_sub1(s1) :
  ((op == 14) ? mo_abs_ge(s1, s2) : -1))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? mo_lo(op, s1, s2, s3, s4) : mo_hi(op, s1, s2, s3, s4, s5, s6);
