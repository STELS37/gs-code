// Pure-GS arithmetic timing feedback admission, validation & selection core
// Extracted from gs-code/src/native-arithmetic-feedback.mjs (15,990 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 signed i64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: af_samples_valid(samples)
//   1: af_repeats_valid(repeats)
//   2: af_measurements_valid(count)
//   3: af_budget_ok(unique_nodes, occurrences)
//   4: af_workload_ok(result_bits, max_input_bits, samples, total_input_bits)
//   5: af_receipt_consistent(sel_eq_inc, improved, lo_ps, med_ps, hi_ps, has_wl, has_shape)
//   6: af_eligible(is_incumbent, ratio_bps, upper_bps, min_gain_bps)
//   7: af_quantile_idx(length, q_code)  // q_code: 0=0%, 1=25%, 2=50%, 3=75%, 4=100%
//   8: af_ratio_le_bps(cand_t, cand_pen, base_t, base_pen, target_bps)
//   9: af_penalty(mem_weight, payload, peak_mem_weight, peak)
//  10: af_compare_candidates(ratio_a, upper_a, ratio_b, upper_b)
//  11: af_limits(which)

fn af_bool(c: int) -> int = (c == 0) ? 0 : 1;

fn af_and2(a: int, b: int) -> int = (a != 0) ? ((b != 0) ? 1 : 0) : 0;

fn af_samples_valid(samples: int) -> int =
  (samples >= 32) ? ((samples <= 1024) ? 1 : 0) : 0;

fn af_repeats_valid(repeats: int) -> int =
  (repeats >= 5) ? ((repeats <= 31) ? 1 : 0) : 0;

fn af_measurements_valid(count: int) -> int =
  (count >= 2) ? ((count <= 5) ? 1 : 0) : 0;

fn af_budget_ok(unique_nodes: int, occurrences: int) -> int =
  (unique_nodes <= 256) ? ((occurrences <= 8192) ? 1 : 0) : 0;

fn af_workload_ok(result_bits: int, max_input_bits: int, samples: int, total_input_bits: int) -> int =
  (result_bits <= 131072) ?
    ((max_input_bits <= 16384) ?
      ((samples * total_input_bits <= 67108864) ? 1 : 0) : 0) : 0;

fn af_receipt_consistent(sel_eq_inc: int, improved: int, lo_ps: int, med_ps: int, hi_ps: int, has_wl: int, has_shape: int) -> int =
  (((sel_eq_inc == 0) ? 1 : 0) == af_bool(improved)) ?
    ((lo_ps <= med_ps) ?
      ((med_ps <= hi_ps) ?
        ((af_bool(has_wl) == af_bool(has_shape)) ? 1 : 0) : 0) : 0) : 0;

fn af_eligible(is_incumbent: int, ratio_bps: int, upper_bps: int, min_gain_bps: int) -> int =
  (is_incumbent == 0) ?
    ((upper_bps <= 10000 - min_gain_bps) ?
      ((ratio_bps < 10000) ? 1 : 0) : 0) : 0;

fn af_div4_small(n: int) -> int =
  (n < 0) ? 0 :
  ((n < 4) ? 0 :
  ((n < 8) ? 1 :
  ((n < 12) ? 2 :
  ((n < 16) ? 3 :
  ((n < 20) ? 4 :
  ((n < 24) ? 5 :
  ((n < 28) ? 6 :
  ((n < 32) ? 7 :
  ((n < 36) ? 8 :
  ((n < 40) ? 9 :
  ((n < 44) ? 10 :
  ((n < 48) ? 11 :
  ((n < 52) ? 12 :
  ((n < 56) ? 13 :
  ((n < 60) ? 14 :
  ((n < 64) ? 15 : 16))))))))))))))));

fn af_quantile_idx(length: int, q_code: int) -> int =
  (length <= 1) ? 0 :
  ((q_code == 0) ? 0 :
  ((q_code == 1) ? af_div4_small(length - 1) :
  ((q_code == 2) ? af_div4_small((length - 1) * 2) :
  ((q_code == 3) ? af_div4_small((length - 1) * 3) :
  ((q_code == 4) ? (length - 1) : -1)))));

fn af_ratio_le_bps(cand_t: int, cand_pen: int, base_t: int, base_pen: int, target_bps: int) -> int =
  ((cand_t + cand_pen) * 10000 <= (base_t + base_pen) * target_bps) ? 1 : 0;

fn af_penalty(mem_weight: int, payload: int, peak_mem_weight: int, peak: int) -> int =
  mem_weight * payload + peak_mem_weight * peak;

fn af_compare_candidates(ratio_a: int, upper_a: int, ratio_b: int, upper_b: int) -> int =
  (ratio_a < ratio_b) ? -1 :
  ((ratio_a > ratio_b) ? 1 :
  ((upper_a < upper_b) ? -1 :
  ((upper_a > upper_b) ? 1 : 0)));

fn af_limits(which: int) -> int =
  (which == 0) ? 32 :
  ((which == 1) ? 1024 :
  ((which == 2) ? 5 :
  ((which == 3) ? 31 :
  ((which == 4) ? 256 :
  ((which == 5) ? 8192 :
  ((which == 6) ? 131072 :
  ((which == 7) ? 16384 :
  ((which == 8) ? 67108864 :
  ((which == 9) ? 10000 :
  ((which == 10) ? 8 : -1))))))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? af_samples_valid(s1) :
  ((op == 1) ? af_repeats_valid(s1) :
  ((op == 2) ? af_measurements_valid(s1) :
  ((op == 3) ? af_budget_ok(s1, s2) :
  ((op == 4) ? af_workload_ok(s1, s2, s3, s4) :
  ((op == 5) ? af_receipt_consistent(s1, s2, s3, s4, s5, s6, s7) :
  ((op == 6) ? af_eligible(s1, s2, s3, s4) :
  ((op == 7) ? af_quantile_idx(s1, s2) :
  ((op == 8) ? af_ratio_le_bps(s1, s2, s3, s4, s5) :
  ((op == 9) ? af_penalty(s1, s2, s3, s4) :
  ((op == 10) ? af_compare_candidates(s1, s2, s3, s4) :
  ((op == 11) ? af_limits(s1) : -1)))))))))));
