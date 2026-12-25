fn validate_isolate_option(is_bool:int) -> int =
  (is_bool == 1) ? 1 : 0;

fn validate_declaration_ordinal(ord_valid:int) -> int =
  (ord_valid == 1) ? 1 : 0;

fn validate_requirement_inventory(clause_count:int, fn_req_count:int) -> int =
  (clause_count == fn_req_count) ? 1 : 0;

fn validate_guard_hash_match(has_actual:int, hash_match:int) -> int =
  (has_actual == 1 && hash_match == 1) ? 1 : 0;

fn select_output_demand_kind(has_body:int, is_len_fn:int, is_elem_fn:int, width:int) -> int =
  (has_body == 0 || (is_len_fn == 0 && is_elem_fn == 0)) ? 0 :
  (is_len_fn == 1 && width == 8) ? 1 :
  (is_len_fn == 1) ? 2 :
  (width == 8) ? 3 : 4;

fn validate_output_hash_match(all_match:int) -> int =
  (all_match == 1) ? 1 : 0;

fn compute_admission_offset(has_guard:int, admission_len:int) -> int =
  (has_guard == 1 && admission_len >= 0) ? admission_len : 0;

fn compute_demand_count(has_output:int, demand_len:int) -> int =
  (has_output == 1 && demand_len >= 0) ? demand_len : 1;

fn compute_entry_offset(base_off:int, s1:int, s2:int, s3:int, idx:int) -> int =
  (idx == 0) ? base_off :
  (idx == 1) ? (base_off + s1) :
  (idx == 2) ? (base_off + s1 + s2) :
  (idx == 3) ? (base_off + s1 + s2 + s3) : (0 - 1);

fn compute_kernel_total_size(adm_len:int, has_guard:int, sz0:int, sz1:int, sz2:int, count:int) -> int =
  let a = (has_guard == 1) ? adm_len : 0 in
  (count == 1) ? (a + sz0) :
  (count == 2) ? (a + sz0 + sz1) :
  (count == 3) ? (a + sz0 + sz1 + sz2) : (0 - 1);

fn compute_decl_run_index(has_output:int, decl_len:int, ord:int, demand_idx:int) -> int =
  (has_output == 1) ? (decl_len + demand_idx) : ord;

fn validate_isolation_boundary(isolate:int, runtime_iso:int) -> int =
  (isolate == 1 && runtime_iso == 0) ? 0 : 1;

fn compute_guard_check(has_guard_name:int, clause_count:int, req_count:int, actual_ok:int, hash_match:int) -> int =
  (has_guard_name == 0) ? 1 :
  (clause_count == req_count && actual_ok == 1 && hash_match == 1) ? 1 : 0;

fn validate_full_borrowed_plan(is_bool:int, ord_valid:int, guard_ok:int, output_ok:int, isolate:int, runtime_iso:int) -> int =
  (is_bool == 1 && ord_valid == 1 && guard_ok == 1 && output_ok == 1 &&
   validate_isolation_boundary(isolate, runtime_iso) == 1) ? 1 : 0;

fn compute_entrypoint_slot_kind(has_guard:int, i:int) -> int =
  ((has_guard == 1) ? 10 : 0) + ((i == 0) ? 1 : 2);

fn compute_requires_slice_len(start_pos:int, end_pos:int) -> int =
  (start_pos >= 0 && end_pos >= start_pos) ? (end_pos - start_pos) : (0 - 1);

fn dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 0) ? validate_isolate_option(s1) :
  (s0 == 1) ? validate_declaration_ordinal(s1) :
  (s0 == 2) ? validate_requirement_inventory(s1, s2) :
  (s0 == 3) ? validate_guard_hash_match(s1, s2) :
  (s0 == 4) ? select_output_demand_kind(s1, s2, s3, s4) :
  (s0 == 5) ? validate_output_hash_match(s1) :
  (s0 == 6) ? compute_admission_offset(s1, s2) :
  (s0 == 7) ? compute_demand_count(s1, s2) :
  (s0 == 8) ? compute_entry_offset(s1, s2, s3, s4, s5) :
  (s0 == 9) ? compute_kernel_total_size(s1, s2, s3, s4, s5, s6) :
  (s0 == 10) ? compute_decl_run_index(s1, s2, s3, s4) :
  (s0 == 11) ? validate_isolation_boundary(s1, s2) :
  (s0 == 12) ? compute_guard_check(s1, s2, s3, s4, s5) :
  (s0 == 13) ? validate_full_borrowed_plan(s1, s2, s3, s4, s5, s6) :
  (s0 == 14) ? compute_entrypoint_slot_kind(s1, s2) :
  (s0 == 15) ? compute_requires_slice_len(s1, s2) : (0 - 1);
