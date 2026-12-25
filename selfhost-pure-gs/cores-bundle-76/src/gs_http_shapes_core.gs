fn is_valid_type(type_code:int) -> int =
  (type_code >= 1 && type_code <= 5) ? 1 : 0;

fn is_valid_evidence(has_file:int, start:int, end:int, line:int, col:int) -> int =
  (has_file != 0 && start >= 0 && end >= start && line > 0 && col > 0) ? 1 : 0;

fn is_valid_shapes_header(is_undef:int, schema_ok:int, role_code:int, kind_code:int, complete_is_bool:int, objs_is_arr:int) -> int =
  is_undef != 0 ? 1 :
  (schema_ok != 0 && (role_code == 1 || role_code == 2) && role_code == kind_code && complete_is_bool != 0 && objs_is_arr != 0) ? 1 : 0;

fn is_valid_object(has_obj:int, evidence_ok:int, fields_is_arr:int) -> int =
  (has_obj != 0 && evidence_ok != 0 && fields_is_arr != 0) ? 1 : 0;

fn is_valid_field(has_field:int, name_is_str:int, is_dup:int, type_code:int, req_is_bool:int) -> int =
  (has_field != 0 && name_is_str != 0 && is_dup == 0 && is_valid_type(type_code) != 0 && req_is_bool != 0) ? 1 : 0;

fn classify_field_issue(has_received:int, demand_req:int, recv_req:int, demand_type:int, recv_type:int) -> int =
  (has_received == 0 || (demand_req != 0 && recv_req == 0)) ? (demand_req != 0 ? 1 : 0) :
  (demand_type != 5 && recv_type != 5 && demand_type != recv_type) ? 2 : 0;

fn is_pair_available(exp_obj_count:int, obs_obj_count:int) -> int =
  (exp_obj_count > 0 && obs_obj_count > 0) ? 1 : 0;

fn is_pair_known(available:int, exp_complete:int, obs_complete:int) -> int =
  (available != 0 && exp_complete != 0 && obs_complete != 0) ? 1 : 0;

fn is_unknown_type_pair(demand_type:int, recv_type:int) -> int =
  (demand_type == 5 || recv_type == 5) ? 1 : 0;

fn classify_response_status(issues_len:int, available:int, known:int, unknown_types:int) -> int =
  issues_len != 0 ? 0 :
  (available == 0 || known == 0 || unknown_types != 0) ? 1 : 2;

fn expected_kind_for_role(role_code:int) -> int =
  role_code == 1 ? 1 :
  role_code == 2 ? 2 : 0;

fn is_missing_field_issue(issue_code:int) -> int =
  issue_code == 1 ? 1 : 0;

fn is_type_mismatch_issue(issue_code:int) -> int =
  issue_code == 2 ? 1 : 0;

fn evaluate_response_check(issues_len:int, exp_obj_len:int, obs_obj_len:int, exp_complete:int, obs_complete:int, has_unknown:int) -> int =
  let avail = is_pair_available(exp_obj_len, obs_obj_len) in
  let known = is_pair_known(avail, exp_complete, obs_complete) in
  classify_response_status(issues_len, avail, known, has_unknown);

fn is_field_compatible(has_received:int, demand_req:int, recv_req:int, demand_type:int, recv_type:int) -> int =
  classify_field_issue(has_received, demand_req, recv_req, demand_type, recv_type) == 0 ? 1 : 0;

fn is_strict_match(has_received:int, demand_req:int, recv_req:int, demand_type:int, recv_type:int) -> int =
  (is_field_compatible(has_received, demand_req, recv_req, demand_type, recv_type) != 0 && is_unknown_type_pair(demand_type, recv_type) == 0) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? is_valid_type(s1) :
  s0 == 1 ? is_valid_evidence(s1, s2, s3, s4, s5) :
  s0 == 2 ? is_valid_shapes_header(s1, s2, s3, s4, s5, s6) :
  s0 == 3 ? is_valid_object(s1, s2, s3) :
  s0 == 4 ? is_valid_field(s1, s2, s3, s4, s5) :
  s0 == 5 ? classify_field_issue(s1, s2, s3, s4, s5) :
  s0 == 6 ? is_pair_available(s1, s2) :
  s0 == 7 ? is_pair_known(s1, s2, s3) :
  s0 == 8 ? is_unknown_type_pair(s1, s2) :
  s0 == 9 ? classify_response_status(s1, s2, s3, s4) :
  s0 == 10 ? expected_kind_for_role(s1) :
  s0 == 11 ? is_missing_field_issue(s1) :
  s0 == 12 ? is_type_mismatch_issue(s1) :
  s0 == 13 ? evaluate_response_check(s1, s2, s3, s4, s5, s6) :
  s0 == 14 ? is_field_compatible(s1, s2, s3, s4, s5) :
  s0 == 15 ? is_strict_match(s1, s2, s3, s4, s5) :
  0 - 1;
