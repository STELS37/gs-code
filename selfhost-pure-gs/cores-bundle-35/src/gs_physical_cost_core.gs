// Pure-GS physical cost validation, interval selection & tensor footprint math core
// Extracted from gs-code/src/native-physical-cost.mjs (11,093 B, 206 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar
//
// Ops:
//   0: pc_fit_config_ok(min_shapes, max_shapes, max_err_pct)
//   1: pc_predict_int(w0, w1, w2, work, bytes)
//   2: pc_stable_window(lo_ns, hi_ns)
//   3: pc_axis_in_bounds(x, lo, hi)
//   4: pc_nearby_1d(ref_x, query_x)
//   5: pc_passive_record_ok(dims, ns, has_ret, ret_bytes)
//   6: pc_pred_breached(ns, lower_ns, upper_ns)
//   7: pc_refit_due(stable_win, rows_len, prior_rows_len, obs)
//   8: pc_profile_row_bytes(key_len, shape_len, meas_len)
//   9: pc_profile_total_bytes(rows_sum, has_model, rows_len)
//  10: pc_choose_beats(cand_upper, base_lower, best_upper)
//  11: pc_tensor_work(m, k, n)
//  12: pc_tensor_bytes(op_id, m, k, n, payload)
//  13: pc_m_regime(m)
//  14: pc_median3(a, b, c)
//  15: pc_err_ratio_ok(pred_ns, meas_ns, max_err_pct)

fn pc_sub1(v: int, step: int) -> int = (v >= step) ? (v - step) : v;

fn pc_mod4_hi(v: int) -> int =
  pc_sub1(pc_sub1(pc_sub1(pc_sub1(pc_sub1(v, 32768), 16384), 8192), 4096), 2048);

fn pc_mod4_mid(v: int) -> int =
  pc_sub1(pc_sub1(pc_sub1(pc_sub1(pc_sub1(pc_mod4_hi(v), 1024), 512), 256), 128), 64);

fn pc_mod4(v: int) -> int =
  pc_sub1(pc_sub1(pc_sub1(pc_sub1(pc_mod4_mid(v), 32), 16), 8), 4);

fn pc_fit_config_ok(min_shapes: int, max_shapes: int, max_err_pct: int) -> int =
  (min_shapes < 4) ? 0 :
  ((max_shapes < min_shapes) ? 0 :
   ((max_shapes > 128) ? 0 :
    ((max_err_pct < 100) ? 0 : 1)));

fn pc_predict_int(w0: int, w1: int, w2: int, work: int, bytes: int) -> int =
  w0 + w1 * work + w2 * bytes;

fn pc_stable_window(lo_ns: int, hi_ns: int) -> int =
  (lo_ns <= 0) ? 0 :
  ((hi_ns <= 3 * lo_ns) ? 1 : 0);

fn pc_axis_in_bounds(x: int, lo: int, hi: int) -> int =
  (x < lo) ? 0 : ((x > hi) ? 0 : 1);

fn pc_nearby_1d(ref_x: int, query_x: int) -> int =
  (ref_x <= 0) ? 0 :
  ((query_x <= 0) ? 0 :
   ((ref_x <= 2 * query_x) ? ((query_x <= 2 * ref_x) ? 1 : 0) : 0));

fn pc_passive_record_ok(dims: int, ns: int, has_ret: int, ret_bytes: int) -> int =
  (dims < 1) ? 0 :
  ((dims > 8) ? 0 :
   ((ns <= 0) ? 0 :
    ((has_ret != 0) ? ((ret_bytes < 0) ? 0 : 1) : 1)));

fn pc_pred_breached(ns: int, lower_ns: int, upper_ns: int) -> int =
  (10 * ns < 8 * lower_ns) ? 1 :
  ((4 * ns > 5 * upper_ns) ? 1 : 0);

fn pc_refit_due(stable_win: int, rows_len: int, prior_rows_len: int, obs: int) -> int =
  (stable_win == 0) ? 0 :
  ((rows_len < 6) ? 0 :
   ((prior_rows_len < 6) ? 1 :
    ((pc_mod4(obs) == 0) ? 1 : 0)));

fn pc_profile_row_bytes(key_len: int, shape_len: int, meas_len: int) -> int =
  (key_len < 0) ? (0 - 1) :
  ((shape_len < 0) ? (0 - 1) :
   ((meas_len < 0) ? (0 - 1) :
    (384 + 2 * key_len + 32 * shape_len + 64 * meas_len)));

fn pc_profile_total_bytes(rows_sum: int, has_model: int, rows_len: int) -> int =
  (rows_sum < 0) ? (0 - 1) :
  ((rows_len < 0) ? (0 - 1) :
   (512 + rows_sum + ((has_model != 0) ? (4096 + rows_len * 256) : 0)));

fn pc_choose_beats(cand_upper: int, base_lower: int, best_upper: int) -> int =
  (10 * cand_upper < 9 * base_lower) ? ((cand_upper < best_upper) ? 1 : 0) : 0;

fn pc_tensor_work(m: int, k: int, n: int) -> int =
  (m <= 0) ? (0 - 1) :
  ((k <= 0) ? (0 - 1) :
   ((n <= 0) ? (0 - 1) : (m * k * n)));

fn pc_tensor_bytes(op_id: int, m: int, k: int, n: int, payload: int) -> int =
  (m <= 0) ? (0 - 1) :
  ((k <= 0) ? (0 - 1) :
   ((n <= 0) ? (0 - 1) :
    ((op_id == 0) ? (4 * (m * k + m * n) + payload) :
     ((op_id == 1) ? (4 * (m * k + m * n + k * n)) :
      ((op_id == 2) ? (4 * (m * k + 2 * m * n + k * n)) : (0 - 1))))));

fn pc_m_regime(m: int) -> int =
  (m < 1) ? (0 - 1) :
  ((m == 1) ? 0 :
   ((m <= 16) ? 1 : 2));

fn pc_median3(a: int, b: int, c: int) -> int =
  (a <= b) ?
    ((b <= c) ? b : ((a <= c) ? c : a)) :
    ((a <= c) ? a : ((b <= c) ? c : b));

fn pc_err_ratio_ok(pred_ns: int, meas_ns: int, max_err_pct: int) -> int =
  (pred_ns <= 0) ? 0 :
  ((meas_ns <= 0) ? 0 :
   ((100 * pred_ns <= max_err_pct * meas_ns) ?
    ((100 * meas_ns <= max_err_pct * pred_ns) ? 1 : 0) : 0));

fn pc_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 0) ? pc_fit_config_ok(a, b, c) :
  ((op == 1) ? pc_predict_int(a, b, c, d, e) :
   ((op == 2) ? pc_stable_window(a, b) :
    ((op == 3) ? pc_axis_in_bounds(a, b, c) :
     ((op == 4) ? pc_nearby_1d(a, b) :
      ((op == 5) ? pc_passive_record_ok(a, b, c, d) :
       ((op == 6) ? pc_pred_breached(a, b, c) :
        pc_refit_due(a, b, c, d)))))));

fn pc_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 8) ? pc_profile_row_bytes(a, b, c) :
  ((op == 9) ? pc_profile_total_bytes(a, b, c) :
   ((op == 10) ? pc_choose_beats(a, b, c) :
    ((op == 11) ? pc_tensor_work(a, b, c) :
     ((op == 12) ? pc_tensor_bytes(a, b, c, d, e) :
      ((op == 13) ? pc_m_regime(a) :
       ((op == 14) ? pc_median3(a, b, c) :
        ((op == 15) ? pc_err_ratio_ok(a, b, c) : (0 - 999))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? pc_dispatch_lo(op, a, b, c, d, e) : pc_dispatch_hi(op, a, b, c, d, e);
