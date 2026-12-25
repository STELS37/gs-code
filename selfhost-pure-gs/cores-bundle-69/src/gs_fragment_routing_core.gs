fn validate_owner_index(is_safe:int, owner:int, frag_cnt:int, in_ext:int) -> int =
  (is_safe == 1 && owner >= 0 && owner < frag_cnt && in_ext == 0) ? 1 : 0;

fn validate_routing_domain(schema_ok:int, order_ok:int) -> int =
  (schema_ok == 1 && order_ok == 1) ? 1 : 0;

fn validate_routing_row(keys_ok:int, is_arr:int, owners_len:int, keys_len:int) -> int =
  (keys_ok == 1 && is_arr == 1 && owners_len == keys_len) ? 1 : 0;

fn validate_remember_hint(is_safe:int, has_frag:int, in_ext:int, is_miss:int, has_prior:int, prior:int, has_exp:int, exp:int, owner:int) -> int =
  (is_safe == 0 || has_frag == 0 || in_ext == 1) ? (0 - 1) :
  (is_miss == 1) ? (0 - 2) :
  ((has_prior == 1 && prior != owner) || (has_exp == 1 && exp != owner)) ? (0 - 3) : owner;

fn route_owner_lookup(in_local:int, in_miss:int, in_foreign:int, has_b_owner:int, has_loc_owner:int) -> int =
  (in_local == 1) ? 1 :
  (in_miss == 1) ? 0 :
  (in_foreign == 1 && has_b_owner == 1) ? 2 :
  (has_loc_owner == 1) ? 3 : 4;

fn validate_observe_record(has_file:int) -> int =
  (has_file == 1) ? 1 : 0;

fn should_remember_edge_end(in_ext:int) -> int =
  (in_ext == 0) ? 1 : 0;

fn validate_observe_evidence(has_row:int) -> int =
  (has_row == 1) ? 1 : 0;

fn compute_rows_count(has_owner:int, foreign_cnt:int) -> int =
  (has_owner == 1 && foreign_cnt >= 0) ? (1 + foreign_cnt) : 0;

fn validate_field_selector(field_id:int) -> int =
  (field_id == 0 || field_id == 1) ? 1 : 0;

fn compute_route_state_code(schema_ok:int, order_ok:int, row_ok:int, owners_ok:int) -> int =
  (schema_ok == 0) ? (0 - 1) :
  (order_ok == 0) ? (0 - 2) :
  (row_ok == 0) ? (0 - 3) :
  (owners_ok == 0) ? (0 - 4) : 1;

fn check_ownership_consistency(prior_set:int, prior:int, exp_set:int, exp:int, owner:int) -> int =
  ((prior_set == 1 && prior != owner) || (exp_set == 1 && exp != owner)) ? 0 : 1;

fn is_boundary_eligible(frag_cnt:int, owner:int, is_ext:int) -> int =
  (frag_cnt > 0 && owner >= 0 && owner < frag_cnt && is_ext == 0) ? 1 : 0;

fn need_load_boundary(in_foreign:int, loaded:int) -> int =
  (in_foreign == 1 && loaded == 0) ? 1 : 0;

fn compute_unique_evidence_count(total_ev:int, dup_ev:int) -> int =
  (total_ev >= dup_ev && dup_ev >= 0) ? (total_ev - dup_ev) : (0 - 1);

fn compute_total_route_entries(node_keys:int, port_keys:int) -> int =
  (node_keys >= 0 && port_keys >= 0) ? (node_keys + port_keys) : (0 - 1);

fn dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 0) ? validate_owner_index(s1, s2, s3, s4) :
  (s0 == 1) ? validate_routing_domain(s1, s2) :
  (s0 == 2) ? validate_routing_row(s1, s2, s3, s4) :
  (s0 == 3) ? validate_remember_hint(s1, s2, s3, s4, s5, s6, s7, s8, s9) :
  (s0 == 4) ? route_owner_lookup(s1, s2, s3, s4, s5) :
  (s0 == 5) ? validate_observe_record(s1) :
  (s0 == 6) ? should_remember_edge_end(s1) :
  (s0 == 7) ? validate_observe_evidence(s1) :
  (s0 == 8) ? compute_rows_count(s1, s2) :
  (s0 == 9) ? validate_field_selector(s1) :
  (s0 == 10) ? compute_route_state_code(s1, s2, s3, s4) :
  (s0 == 11) ? check_ownership_consistency(s1, s2, s3, s4, s5) :
  (s0 == 12) ? is_boundary_eligible(s1, s2, s3) :
  (s0 == 13) ? need_load_boundary(s1, s2) :
  (s0 == 14) ? compute_unique_evidence_count(s1, s2) :
  (s0 == 15) ? compute_total_route_entries(s1, s2) : (0 - 1);
