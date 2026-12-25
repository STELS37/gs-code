fn is_file_node(cat_code:int) -> int =
  cat_code == 1 ? 1 : 0;

fn is_unknown_file(in_known_files:int) -> int =
  in_known_files == 0 ? 1 : 0;

fn is_error_diag(cat_code:int) -> int =
  cat_code == 1 ? 1 : 0;

fn has_reason_unknown(unknown_len:int) -> int =
  unknown_len > 0 ? 1 : 0;

fn has_reason_boundaries(boundaries_len:int) -> int =
  boundaries_len > 0 ? 1 : 0;

fn has_reason_errors(error_diag_count:int) -> int =
  error_diag_count > 0 ? 1 : 0;

fn count_reasons(unknown_len:int, boundaries_len:int, error_diag_count:int) -> int =
  has_reason_unknown(unknown_len) + has_reason_boundaries(boundaries_len) + has_reason_errors(error_diag_count);

fn verification_scope(unknown_len:int, boundaries_len:int, error_diag_count:int) -> int =
  count_reasons(unknown_len, boundaries_len, error_diag_count) > 0 ? 1 : 0;

fn verification_file_count(scope:int, known_count:int, candidate_union_flow_count:int) -> int =
  scope != 0 ? known_count : candidate_union_flow_count;

fn is_graph_candidate(in_affected:int) -> int =
  in_affected != 0 ? 1 : 0;

fn should_escalate_full_project(unknown_len:int, boundaries_len:int, error_diag_count:int) -> int =
  verification_scope(unknown_len, boundaries_len, error_diag_count);

fn normalize_slash(char_code:int) -> int =
  char_code == 92 ? 47 : char_code;

fn is_impact_empty(changed_len:int, affected_len:int) -> int =
  (changed_len == 0 && affected_len == 0) ? 1 : 0;

fn reason_bitmask(unknown_len:int, boundaries_len:int, error_diag_count:int) -> int =
  has_reason_unknown(unknown_len) + 2 * has_reason_boundaries(boundaries_len) + 4 * has_reason_errors(error_diag_count);

fn classify_node_membership(in_changed:int, in_affected:int, is_file:int) -> int =
  (in_changed != 0 && in_affected != 0 && is_file != 0) ? 3 :
  in_affected != 0 ? 2 :
  is_file != 0 ? 1 : 0;

fn impact_gate_narrow(unknown_len:int, boundaries_len:int, error_diag_count:int, affected_len:int, known_len:int) -> int =
  (verification_scope(unknown_len, boundaries_len, error_diag_count) == 0 && affected_len < known_len) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? is_file_node(s1) :
  s0 == 1 ? is_unknown_file(s1) :
  s0 == 2 ? is_error_diag(s1) :
  s0 == 3 ? has_reason_unknown(s1) :
  s0 == 4 ? has_reason_boundaries(s1) :
  s0 == 5 ? has_reason_errors(s1) :
  s0 == 6 ? count_reasons(s1, s2, s3) :
  s0 == 7 ? verification_scope(s1, s2, s3) :
  s0 == 8 ? verification_file_count(s1, s2, s3) :
  s0 == 9 ? is_graph_candidate(s1) :
  s0 == 10 ? should_escalate_full_project(s1, s2, s3) :
  s0 == 11 ? normalize_slash(s1) :
  s0 == 12 ? is_impact_empty(s1, s2) :
  s0 == 13 ? reason_bitmask(s1, s2, s3) :
  s0 == 14 ? classify_node_membership(s1, s2, s3) :
  s0 == 15 ? impact_gate_narrow(s1, s2, s3, s4, s5) :
  0 - 1;
