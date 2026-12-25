fn is_valid_outcome(is_obj:int, kind_code:int, has_value:int, has_name:int, has_message:int) -> int =
  is_obj == 0 ? 0 :
  (kind_code == 1 && has_value != 0) ? 1 :
  (kind_code == 2 && has_name != 0 && has_message != 0) ? 1 : 0;

fn validate_index_item(has_item:int, id_is_nonempty_str:int, is_dup:int) -> int =
  (has_item != 0 && id_is_nonempty_str != 0 && is_dup == 0) ? 1 : 0;

fn validate_oracle(schema_ok:int, scenario_count:int) -> int =
  (schema_ok != 0 && scenario_count > 0) ? 1 : 0;

fn validate_scenario_expected(before_ok:int, has_after:int, after_ok:int) -> int =
  before_ok == 0 ? 0 :
  has_after == 0 ? 1 :
  after_ok != 0 ? 1 : 0;

fn validate_receipt(schema_ok:int, hash_match:int, is_arr:int) -> int =
  (schema_ok != 0 && hash_match != 0 && is_arr != 0) ? 1 : 0;

fn validate_observation_item(is_declared:int, outcome_ok:int) -> int =
  (is_declared != 0 && outcome_ok != 0) ? 1 : 0;

fn classify_case_status(has_obs:int, same_as_exp:int) -> int =
  has_obs == 0 ? 0 :
  same_as_exp != 0 ? 1 : 2;

fn classify_case_mode(has_after:int) -> int =
  has_after != 0 ? 1 : 0;

fn is_case_failure(base_st:int, cand_st:int) -> int =
  (base_st == 2 || cand_st == 2) ? 1 : 0;

fn is_case_missing(base_st:int, cand_st:int) -> int =
  (base_st == 0 || cand_st == 0) ? 1 : 0;

fn compute_overall_status(failures_len:int, comp_errs_len:int, missing_len:int) -> int =
  (failures_len != 0 || comp_errs_len != 0) ? 0 :
  missing_len != 0 ? 1 : 2;

fn compute_compiler_error_total(before_errs:int, after_errs:int) -> int =
  before_errs + after_errs;

fn compute_expected_after_source(has_after:int) -> int =
  has_after != 0 ? 1 : 0;

fn evaluate_pair_case(has_obs_b:int, same_b:int, has_obs_c:int, same_c:int) -> int =
  let b = classify_case_status(has_obs_b, same_b) in
  let c = classify_case_status(has_obs_c, same_c) in
  is_case_failure(b, c) != 0 ? 0 :
  is_case_missing(b, c) != 0 ? 1 : 2;

fn count_passed_cases(total_cases:int, failures:int, missing:int) -> int =
  total_cases > (failures + missing) ? (total_cases - failures - missing) : 0;

fn is_behavior_gate_pass(failures_len:int, comp_errs_len:int, missing_len:int) -> int =
  (failures_len == 0 && comp_errs_len == 0 && missing_len == 0) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? is_valid_outcome(s1, s2, s3, s4, s5) :
  s0 == 1 ? validate_index_item(s1, s2, s3) :
  s0 == 2 ? validate_oracle(s1, s2) :
  s0 == 3 ? validate_scenario_expected(s1, s2, s3) :
  s0 == 4 ? validate_receipt(s1, s2, s3) :
  s0 == 5 ? validate_observation_item(s1, s2) :
  s0 == 6 ? classify_case_status(s1, s2) :
  s0 == 7 ? classify_case_mode(s1) :
  s0 == 8 ? is_case_failure(s1, s2) :
  s0 == 9 ? is_case_missing(s1, s2) :
  s0 == 10 ? compute_overall_status(s1, s2, s3) :
  s0 == 11 ? compute_compiler_error_total(s1, s2) :
  s0 == 12 ? compute_expected_after_source(s1) :
  s0 == 13 ? evaluate_pair_case(s1, s2, s3, s4) :
  s0 == 14 ? count_passed_cases(s1, s2, s3) :
  s0 == 15 ? is_behavior_gate_pass(s1, s2, s3) :
  0 - 1;
