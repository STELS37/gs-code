// Pure-GS arithmetic cost profile, width, liveness & ranking core
// Extracted from gs-code/src/native-arithmetic-cost.mjs (10,022 B, 195 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: ac_cap_width(n)
//   1: ac_op_output_bits(kind, a_bits, b_bits)        // 0=neg,1=add,2=sub,3=mul
//   2: ac_widths_inc(prev, curr)                      // curr > prev
//   3: ac_profile_dims_ok(n, add, sub, neg, sq, mul)  // 2<=n<=24, all equal n
//   4: ac_profile_params_ok(limb, def, mw, pw, bps)   // schema bounds
//   5: ac_intern_evict(size)                          // size >= 16
//   6: ac_sym_sum_round_num(a, b)                     // a + b + 1
//   7: ac_limb_bytes(limb_bits)                       // 32->4, 64->8, else 0
//   8: ac_payload_ceil_ok(bits, limb_bits, limbs)     // limbs == ceil(bits/limb_bits)
//   9: ac_rank(work, mem_w, payload, peak_w, peak)    // work + mw*payload + pw*peak
//  10: ac_improves(cand, base, min_gain_bps)          // strict < & bps threshold
//  11: ac_local_peak_step(held, child_peak, local_pk) // max(local_pk, held+child_pk)
//  12: ac_shared_live_drop(uses_left)                 // uses_left == 0
//  13: ac_input_source_code(bounded, min_b, def_b)    // 0=bound,1=min,2=workload
//  14: ac_position_branch(bits, first_w, last_w)      // 0=lo,1=mid,2=hi
//  15: ac_literal_sign_code(is_neg, is_zero, is_one)  // 0=zero,1=one,2=-1,3=neg,4=pos

fn ac_cap_width(n: int) -> int =
  (n <= 1) ? 1 : ((n >= 1073741824) ? 1073741824 : n);

fn ac_max2(a: int, b: int) -> int =
  (b > a) ? b : a;

fn ac_op_output_bits(kind: int, a_bits: int, b_bits: int) -> int =
  (kind == 0) ? a_bits :
  ((kind == 1 || kind == 2) ? ac_cap_width(ac_max2(a_bits, b_bits) + 1) :
  ((kind == 3) ? ac_cap_width(a_bits + b_bits) : -1));

fn ac_widths_inc(prev: int, curr: int) -> int =
  (curr > prev) ? 1 : 0;

fn ac_profile_dims_ok(n: int, add_l: int, sub_l: int, neg_l: int, sq_l: int, mul_l: int) -> int =
  (n >= 2 && n <= 24 && add_l == n && sub_l == n && neg_l == n && sq_l == n && mul_l == n) ? 1 : 0;

fn ac_profile_params_ok(limb_bits: int, def_bits: int, mem_w: int, peak_w: int, min_bps: int) -> int =
  ((limb_bits == 32 || limb_bits == 64) && def_bits >= 1 && def_bits <= 1048576 &&
   mem_w >= 0 && mem_w <= 1000000000 && peak_w >= 0 && peak_w <= 1000000000 &&
   min_bps >= 0 && min_bps <= 9999) ? 1 : 0;

fn ac_intern_evict(size: int) -> int =
  (size >= 16) ? 1 : 0;

fn ac_sym_sum_round_num(a: int, b: int) -> int =
  a + b + 1;

fn ac_limb_bytes(limb_bits: int) -> int =
  (limb_bits == 32) ? 4 : ((limb_bits == 64) ? 8 : 0);

fn ac_payload_ceil_ok(bits: int, limb_bits: int, limbs: int) -> int =
  ((limb_bits == 32 || limb_bits == 64) && bits >= 1 && limbs >= 1 &&
   limbs * limb_bits >= bits && (limbs - 1) * limb_bits < bits) ? 1 : 0;

fn ac_rank(work: int, mem_w: int, payload: int, peak_w: int, peak: int) -> int =
  work + mem_w * payload + peak_w * peak;

fn ac_improves(cand_rank: int, base_rank: int, min_bps: int) -> int =
  (cand_rank < base_rank && cand_rank * 10000 <= base_rank * (10000 - min_bps)) ? 1 : 0;

fn ac_local_peak_step(held: int, child_peak: int, local_peak: int) -> int =
  ac_max2(local_peak, held + child_peak);

fn ac_shared_live_drop(uses_left: int) -> int =
  (uses_left == 0) ? 1 : 0;

fn ac_input_source_code(bounded: int, min_bits: int, def_bits: int) -> int =
  (bounded != 0) ? 0 : ((min_bits > def_bits) ? 1 : 2);

fn ac_position_branch(bits: int, first_w: int, last_w: int) -> int =
  (bits <= first_w) ? 0 : ((bits >= last_w) ? 2 : 1);

fn ac_literal_sign_code(is_neg: int, is_zero: int, is_one: int) -> int =
  (is_zero != 0) ? 0 :
  ((is_one != 0) ? ((is_neg != 0) ? 2 : 1) :
  ((is_neg != 0) ? 3 : 4));

fn ac_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int) -> int =
  (op == 0) ? ac_cap_width(s1) :
  ((op == 1) ? ac_op_output_bits(s1, s2, s3) :
  ((op == 2) ? ac_widths_inc(s1, s2) :
  ((op == 3) ? ac_profile_dims_ok(s1, s2, s3, s4, s5, s6) :
  ((op == 4) ? ac_profile_params_ok(s1, s2, s3, s4, s5) :
  ((op == 5) ? ac_intern_evict(s1) :
  ((op == 6) ? ac_sym_sum_round_num(s1, s2) : ac_limb_bytes(s1)))))));

fn ac_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int) -> int =
  (op == 8) ? ac_payload_ceil_ok(s1, s2, s3) :
  ((op == 9) ? ac_rank(s1, s2, s3, s4, s5) :
  ((op == 10) ? ac_improves(s1, s2, s3) :
  ((op == 11) ? ac_local_peak_step(s1, s2, s3) :
  ((op == 12) ? ac_shared_live_drop(s1) :
  ((op == 13) ? ac_input_source_code(s1, s2, s3) :
  ((op == 14) ? ac_position_branch(s1, s2, s3) :
  ((op == 15) ? ac_literal_sign_code(s1, s2, s3) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? ac_lo(op, s1, s2, s3, s4, s5, s6) : ac_hi(op, s1, s2, s3, s4, s5);
