// Pure-GS MoE configuration, routing tie-break, liveness & metrics core
// Extracted from gs-code/src/native-tensor-moe.mjs (9,879 B, 166 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: moe_graph_evict(cache_size)                    // size > 4
//   1: moe_config_dims_ok(h, d, E, K, sd)             // E<=2^24, K<=E, sd>=0
//   2: moe_config_bytes_ok(h, d, E, sd, max_safe)     // h*d*4, h*E*4, h*sd*4 <= max_safe
//   3: moe_input_rows_ok(len, h, m)                   // h>0 && m>0 && m*h==len
//   4: moe_prob_rows_out_len(len, E, m, K)            // m*K if valid else 0
//   5: moe_topk_skip(top_len, K, p, tail_p)           // top_len==K && p<=tail_p
//   6: moe_topk_pop(top_len, K)                       // top_len > K
//   7: moe_norm_valid(total_pos, total_finite)        // total>0 && finite
//   8: moe_selected_evals(m, K)                       // m * K
//   9: moe_dense_evals(m, E)                          // m * E
//  10: moe_skipped_evals(m, E, K)                     // m * (E - K)
//  11: moe_shared_calls(shared_d)                     // shared_d > 0 ? 1 : 0
//  12: moe_pending_peak(pending, byte_len, prev_peak) // max(prev_peak, pending+byte_len)
//  13: moe_block_release(remaining)                   // remaining - 1 == 0
//  14: moe_input_copy_bytes(rows, h)                  // rows==1 ? 0 : rows*h*4
//  15: moe_reduction_complete(pending, rank_eq_k)     // pending==0 && rank_eq_k

fn moe_max2(a: int, b: int) -> int =
  (b > a) ? b : a;

fn moe_graph_evict(cache_size: int) -> int =
  (cache_size > 4) ? 1 : 0;

fn moe_config_dims_ok(h: int, d: int, E: int, K: int, sd: int) -> int =
  (h > 0 && d > 0 && E > 0 && K > 0 && E <= 16777216 && K <= E && sd >= 0) ? 1 : 0;

fn moe_config_bytes_ok(h: int, d: int, E: int, sd: int, max_safe: int) -> int =
  (h * d * 4 <= max_safe && h * E * 4 <= max_safe && h * sd * 4 <= max_safe) ? 1 : 0;

fn moe_input_rows_ok(len: int, h: int, m: int) -> int =
  (h > 0 && m > 0 && m * h == len) ? 1 : 0;

fn moe_prob_rows_out_len(len: int, E: int, m: int, K: int) -> int =
  (E > 0 && K > 0 && m > 0 && m * E == len) ? m * K : 0;

fn moe_topk_skip(top_len: int, K: int, p: int, tail_p: int) -> int =
  (top_len == K && p <= tail_p) ? 1 : 0;

fn moe_topk_pop(top_len: int, K: int) -> int =
  (top_len > K) ? 1 : 0;

fn moe_norm_valid(total_pos: int, total_finite: int) -> int =
  (total_pos != 0 && total_finite != 0) ? 1 : 0;

fn moe_selected_evals(m: int, K: int) -> int =
  m * K;

fn moe_dense_evals(m: int, E: int) -> int =
  m * E;

fn moe_skipped_evals(m: int, E: int, K: int) -> int =
  m * (E - K);

fn moe_shared_calls(shared_d: int) -> int =
  (shared_d > 0) ? 1 : 0;

fn moe_pending_peak(pending: int, byte_len: int, prev_peak: int) -> int =
  moe_max2(prev_peak, pending + byte_len);

fn moe_block_release(remaining: int) -> int =
  (remaining - 1 == 0) ? 1 : 0;

fn moe_input_copy_bytes(rows: int, h: int) -> int =
  (rows == 1) ? 0 : rows * h * 4;

fn moe_reduction_complete(pending: int, rank_eq_k: int) -> int =
  (pending == 0 && rank_eq_k != 0) ? 1 : 0;

fn moe_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int) -> int =
  (op == 0) ? moe_graph_evict(s1) :
  ((op == 1) ? moe_config_dims_ok(s1, s2, s3, s4, s5) :
  ((op == 2) ? moe_config_bytes_ok(s1, s2, s3, s4, s5) :
  ((op == 3) ? moe_input_rows_ok(s1, s2, s3) :
  ((op == 4) ? moe_prob_rows_out_len(s1, s2, s3, s4) :
  ((op == 5) ? moe_topk_skip(s1, s2, s3, s4) :
  ((op == 6) ? moe_topk_pop(s1, s2) : moe_norm_valid(s1, s2)))))));

fn moe_hi(op: int, s1: int, s2: int, s3: int) -> int =
  (op == 8) ? moe_selected_evals(s1, s2) :
  ((op == 9) ? moe_dense_evals(s1, s2) :
  ((op == 10) ? moe_skipped_evals(s1, s2, s3) :
  ((op == 11) ? moe_shared_calls(s1) :
  ((op == 12) ? moe_pending_peak(s1, s2, s3) :
  ((op == 13) ? moe_block_release(s1) :
  ((op == 14) ? moe_input_copy_bytes(s1, s2) :
  ((op == 15) ? moe_reduction_complete(s1, s2) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? moe_lo(op, s1, s2, s3, s4, s5) : moe_hi(op, s1, s2, s3);
