fn tcal_number_kind(is_num: int, is_neg_zero: int, is_pos_inf: int, is_neg_inf: int, is_nan: int) -> int =
  (is_num == 1) ? 1 :
  (is_neg_zero == 1) ? 2 :
  (is_pos_inf == 1) ? 3 :
  (is_neg_inf == 1) ? 4 :
  (is_nan == 1) ? 5 : 0;

fn tcal_len_eq(ref_len: int, cand_len: int) -> int =
  (ref_len == cand_len) ? 1 : 0;

fn tcal_nonfinite_class(both_finite: int, same: int) -> int =
  (both_finite == 1) ? 0 : ((same == 1) ? 1 : 2);

fn tcal_signed_zero_change(a_zero: int, b_zero: int, same: int) -> int =
  (a_zero == 1) ? ((b_zero == 1) ? ((same == 0) ? 1 : 0) : 0) : 0;

fn tcal_rel_l2_mode(finite_elems: int, norm_nonzero: int, sum_zero: int) -> int =
  (finite_elems == 0) ? 0 :
  (norm_nonzero == 1) ? 1 :
  (sum_zero == 1) ? 2 : 3;

fn tcal_violation_check(is_null: int, actual: int, limit: int) -> int =
  (is_null == 1) ? 1 : ((actual > limit) ? 1 : 0);

fn tcal_nonfinite_violation(mismatches: int) -> int =
  (mismatches >= 1) ? 1 : 0;

fn tcal_input_rank2_ok(has_input: int, shape_len: int) -> int =
  (has_input == 1) ? ((shape_len == 2) ? 1 : 0) : 0;

fn tcal_request_ok(output_budget_keys: int, cases_len: int, bad_case_count: int, candidates_len: int, demand_includes: int) -> int =
  (output_budget_keys >= 1) ?
    ((cases_len >= 1) ?
      ((bad_case_count == 0) ?
        ((candidates_len >= 1) ?
          ((demand_includes == 1) ? 1 : 0)
        : 0)
      : 0)
    : 0)
  : 0;

fn tcal_outputs_demand_ok(is_def: int, is_arr: int, len: int, unique_len: int, unknown_count: int) -> int =
  (is_def == 0) ? 1 :
  (is_arr == 1) ?
    ((len >= 1) ?
      ((unique_len == len) ?
        ((unknown_count == 0) ? 1 : 0)
      : 0)
    : 0)
  : 0;

fn tcal_fp32_storage_bytes(rows: int, cols: int) -> int =
  (rows * cols) * 4;

fn tcal_candidate_cfg_ok(truthy: int, is_obj: int, is_arr: int, unknown_keys: int, is_dup: int) -> int =
  (truthy == 1) ?
    ((is_obj == 1) ?
      ((is_arr == 0) ?
        ((unknown_keys == 0) ?
          ((is_dup == 0) ? 1 : 0)
        : 0)
      : 0)
    : 0)
  : 0;

fn tcal_candidate_group_size(format_int4: int, format_int8: int, has_group: int, group_size: int) -> int =
  (has_group == 1) ? group_size :
  ((format_int4 == 1) ? 64 : ((format_int8 == 1) ? 64 : 0));

fn tcal_case_accepted(parity_changed: int, violated_len: int) -> int =
  (parity_changed == 0) ? ((violated_len == 0) ? 1 : 0) : 0;

fn tcal_report_status(overflow: int, weight_viol_len: int, accepted: int, exec_equal: int) -> int =
  (overflow == 1) ? 0 :
  (weight_viol_len >= 1) ? 1 :
  (accepted == 1) ? 2 :
  (exec_equal == 1) ? 3 : 4;

fn tcal_select_better(accepted: int, cand_bytes: int, sel_bytes: int, has_packed: int, cand_l2: int, sel_l2: int, key_lt: int) -> int =
  (accepted == 0) ? 0 :
  (cand_bytes < sel_bytes) ? 1 :
  ((has_packed == 1) ?
    ((cand_bytes == sel_bytes) ?
      ((cand_l2 < sel_l2) ? 1 :
        ((cand_l2 == sel_l2) ? ((key_lt == 1) ? 1 : 0) : 0))
    : 0)
  : 0);

fn tcal_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tcal_number_kind(a, b, c, d, e) :
  (op == 1) ? tcal_len_eq(a, b) :
  (op == 2) ? tcal_nonfinite_class(a, b) :
  (op == 3) ? tcal_signed_zero_change(a, b, c) :
  (op == 4) ? tcal_rel_l2_mode(a, b, c) :
  (op == 5) ? tcal_violation_check(a, b, c) :
  (op == 6) ? tcal_nonfinite_violation(a) :
  (op == 7) ? tcal_input_rank2_ok(a, b) :
  (0 - 1);

fn tcal_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? tcal_request_ok(a, b, c, d, e) :
  (op == 9) ? tcal_outputs_demand_ok(a, b, c, d, e) :
  (op == 10) ? tcal_fp32_storage_bytes(a, b) :
  (op == 11) ? tcal_candidate_cfg_ok(a, b, c, d, e) :
  (op == 12) ? tcal_candidate_group_size(a, b, c, d) :
  (op == 13) ? tcal_case_accepted(a, b) :
  (op == 14) ? tcal_report_status(a, b, c, d) :
  (op == 15) ? tcal_select_better(a, b, c, d, e, f, g) :
  (0 - 1);

fn tcal_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? tcal_dispatch_lo(op, a, b, c, d, e, f, g) :
    tcal_dispatch_hi(op, a, b, c, d, e, f, g);
