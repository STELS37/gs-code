fn is_repair_candidate_status(status_code:int) -> int =
  (status_code == 1 || status_code == 2) ? 1 : 0;

fn is_admitted_repair(status_code:int, c_proven:int, t_proven:int, has_prev:int, has_compat:int, unexp:int, unres:int, added:int) -> int =
  (c_proven == 1 && t_proven == 1 &&
   (status_code == 2 ||
    (has_prev == 1 && has_compat == 0 && unexp == 0 && unres == 0 && added == 0))) ? 1 : 0;

fn select_receipt_status(status_code:int, admitted:int) -> int =
  (status_code != 1 && status_code != 2) ? 0 :
  (admitted == 0) ? 3 : status_code;

fn is_verified_receipt(status_code:int, admitted:int) -> int =
  ((status_code == 1 || status_code == 2) && admitted == 1) ? 1 : 0;

fn clamp_witness_count(unproven:int) -> int =
  (unproven > 4) ? 4 : unproven;

fn validate_roundtrip_hash(hash_match:int) -> int =
  (hash_match == 1) ? 1 : 0;

fn select_candidate_source(has_prev:int) -> int =
  (has_prev == 1) ? 1 : 0;

fn select_contracts_source(has_prev:int) -> int =
  (has_prev == 1) ? 1 : 0;

fn select_task_source(prev_has_task:int) -> int =
  (prev_has_task == 1) ? 1 : 0;

fn select_behavior_summary(has_beh:int) -> int =
  (has_beh == 1) ? 1 : 0;

fn get_repair_limit() -> int = 4;

fn get_expected_revision() -> int = 0;

fn compute_edited_count(has_prev:int, raw_cnt:int) -> int =
  (has_prev == 1) ? raw_cnt : 0;

fn need_witnesses_in_failure(status_code:int, has_tg:int) -> int =
  (status_code != 1 && status_code != 2 && has_tg == 1) ? 1 : 0;

fn compute_behavior_error_total(unexp:int, unres:int, added:int) -> int =
  unexp + unres + added;

fn evaluate_repair_gate(status_code:int, c_proven:int, t_proven:int, has_prev:int, has_compat:int, unexp:int, unres:int, added:int, rt_ok:int) -> int =
  (status_code != 1 && status_code != 2) ? 0 :
  (is_admitted_repair(status_code, c_proven, t_proven, has_prev, has_compat, unexp, unres, added) == 0) ? (0 - 1) :
  (rt_ok == 0) ? (0 - 2) : 1;

fn dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 0) ? is_repair_candidate_status(s1) :
  (s0 == 1) ? is_admitted_repair(s1, s2, s3, s4, s5, s6, s7, s8) :
  (s0 == 2) ? select_receipt_status(s1, s2) :
  (s0 == 3) ? is_verified_receipt(s1, s2) :
  (s0 == 4) ? clamp_witness_count(s1) :
  (s0 == 5) ? validate_roundtrip_hash(s1) :
  (s0 == 6) ? select_candidate_source(s1) :
  (s0 == 7) ? select_contracts_source(s1) :
  (s0 == 8) ? select_task_source(s1) :
  (s0 == 9) ? select_behavior_summary(s1) :
  (s0 == 10) ? get_repair_limit() :
  (s0 == 11) ? get_expected_revision() :
  (s0 == 12) ? compute_edited_count(s1, s2) :
  (s0 == 13) ? need_witnesses_in_failure(s1, s2) :
  (s0 == 14) ? compute_behavior_error_total(s1, s2, s3) :
  (s0 == 15) ? evaluate_repair_gate(s1, s2, s3, s4, s5, s6, s7, s8, s9) : (0 - 1);
