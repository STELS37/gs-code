// Pure-GS zero-libc port of src/mcp-stdio.mjs resident timing & calibration guards (W90).
// Mirrors lines 2961-3080. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: timing_options_ok(mode_known, fusion_bool, is_resident) -> 1 ok, 0 reject
//   mode=2: alternate_fusion_needed(is_scalar, incumbent_fusion, has_fusion_or_rec) -> 1 add, 0 skip
//   mode=3: corpus_shape_ok(is_array, len, both_nonempty, all_uint8) -> 1 ok, 0 reject
//   mode=4: corpus_distinct_ok(ids_equal) -> 1 ok, 0 reject
//   mode=5: repeat_count_ok(is_safe_int, repeats) -> 1 ok (5..31), 0 reject
//   mode=6: timing_body_ok(exact_schema_ok, elapsed_pos, ctx_match, repeats_ok, sel_known, corpora_ok) -> 1 ok, 0 reject
//   mode=7: timing_corpus_row_ok(exact_keys, hex64_ok, frames_pos, meas_len_match) -> 1 ok, 0 reject
//   mode=8: timing_meas_ok(exact_keys, id_match, is_array, len_match, all_pos_safe_int) -> 1 ok, 0 reject
//   mode=9: saving_ns_calc(q25_ns, upper_bps) -> floor(q25_ns * max(0, 10000 - upper_bps) / 10000)
//   mode=10: pass_candidate_idx(pass_i, j, ci, n) -> interleaved counterbalanced index

fn timing_options_ok(mode_known:int, fusion_bool:int, is_resident:int) -> int =
  (mode_known != 0 && fusion_bool != 0 && is_resident != 0) ? 1 : 0;

fn alternate_fusion_needed(is_scalar:int, incumbent_fusion:int, has_fusion_or_rec:int) -> int =
  (is_scalar == 0 && (incumbent_fusion == 0 || has_fusion_or_rec != 0)) ? 1 : 0;

fn corpus_shape_ok(is_array:int, len:int, both_nonempty:int, all_uint8:int) -> int =
  (is_array != 0 && len == 2 && both_nonempty != 0 && all_uint8 != 0) ? 1 : 0;

fn corpus_distinct_ok(ids_equal:int) -> int =
  ids_equal == 0 ? 1 : 0;

fn repeat_count_ok(is_safe_int:int, repeats:int) -> int =
  (is_safe_int != 0 && repeats >= 5 && repeats <= 31) ? 1 : 0;

fn timing_body_ok(exact_schema_ok:int, elapsed_pos:int, ctx_match:int, repeats_ok:int, sel_known:int, corpora_ok:int) -> int =
  (exact_schema_ok != 0 && elapsed_pos != 0 && ctx_match != 0 && repeats_ok != 0 && sel_known != 0 && corpora_ok != 0) ? 1 : 0;

fn timing_corpus_row_ok(exact_keys:int, hex64_ok:int, frames_pos:int, meas_len_match:int) -> int =
  (exact_keys != 0 && hex64_ok != 0 && frames_pos != 0 && meas_len_match != 0) ? 1 : 0;

fn timing_meas_ok(exact_keys:int, id_match:int, is_array:int, len_match:int, all_pos_safe_int:int) -> int =
  (exact_keys != 0 && id_match != 0 && is_array != 0 && len_match != 0 && all_pos_safe_int != 0) ? 1 : 0;

fn saving_ns_calc(q25_ns:int, upper_bps:int) -> int =
  upper_bps >= 10000 ? 0 : (q25_ns * (10000 - upper_bps)) / 10000;

fn pass_candidate_idx(pass_i:int, j:int, ci:int, n:int) -> int =
  n <= 0 ? 0 : (((pass_i % 2 != 0 ? n - 1 - j : j) + pass_i + ci) % n);

fn selftest() -> int =
  timing_options_ok(1, 1, 1) != 1 ? 1 :
  (timing_options_ok(0, 1, 1) != 0 ? 2 :
  (alternate_fusion_needed(0, 0, 0) != 1 ? 3 :
  (alternate_fusion_needed(1, 0, 1) != 0 ? 4 :
  (corpus_shape_ok(1, 2, 1, 1) != 1 ? 5 :
  (corpus_shape_ok(1, 3, 1, 1) != 0 ? 6 :
  (corpus_distinct_ok(1) != 0 ? 7 :
  (repeat_count_ok(1, 5) != 1 ? 8 :
  (repeat_count_ok(1, 4) != 0 ? 9 :
  (repeat_count_ok(1, 32) != 0 ? 10 :
  (timing_body_ok(1, 1, 1, 1, 1, 1) != 1 ? 11 :
  (timing_corpus_row_ok(1, 1, 1, 1) != 1 ? 12 :
  (timing_meas_ok(1, 1, 1, 1, 0) != 0 ? 13 :
  (saving_ns_calc(10000, 9500) != 500 ? 14 :
  (pass_candidate_idx(1, 0, 0, 3) != 0 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? timing_options_ok(a, b, c) :
  (mode == 2 ? alternate_fusion_needed(a, b, c) :
  (mode == 3 ? corpus_shape_ok(a, b, c, d) :
  (mode == 4 ? corpus_distinct_ok(a) :
  (mode == 5 ? repeat_count_ok(a, b) :
  (mode == 6 ? timing_body_ok(a, b, c, d, e, f) :
  (mode == 7 ? timing_corpus_row_ok(a, b, c, d) :
  (mode == 8 ? timing_meas_ok(a, b, c, d, e) :
  (mode == 9 ? saving_ns_calc(a, b) :
  (mode == 10 ? pass_candidate_idx(a, b, c, d) : -99))))))))));
