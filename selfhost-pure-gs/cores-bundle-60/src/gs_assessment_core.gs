fn op_bindings_header_valid(schema_ok:int, is_array:int) -> int =
  (schema_ok == 1) ? ((is_array == 1) ? 1 : 0) : 0;

fn op_binding_entry_valid(in_ops:int, not_dup:int, is_arr:int, len_pos:int) -> int =
  (in_ops == 1) ? ((not_dup == 1) ? ((is_arr == 1) ? ((len_pos == 1) ? 1 : 0) : 0) : 0) : 0;

fn op_target_valid(has_obj:int, file_str:int, name_str:int, keys_ok:int, cat_ok:int, ord_ok:int) -> int =
  (has_obj == 1) ? ((file_str == 1) ? ((name_str == 1) ? ((keys_ok == 1) ? ((cat_ok == 1) ? ((ord_ok == 1) ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn op_target_match_status(match_count:int) -> int =
  (match_count == 1) ? 1 : ((match_count > 1) ? 2 : 0);

fn op_operation_status(has_binding:int, all_resolved:int) -> int =
  (has_binding == 1) ? ((all_resolved == 1) ? 1 : 0) : 0;

fn op_case_flags(base_st:int, cand_st:int) -> int =
  (((base_st == 1) ? 1 : ((cand_st == 1) ? 1 : 0))) +
  (((base_st == 2) ? 2 : ((cand_st == 2) ? 2 : 0)));

fn op_op_unresolved(before_res:int, after_res:int) -> int =
  (before_res == 1) ? ((after_res == 1) ? 0 : 1) : 1;

fn op_assess_status(verif_st:int, unresolved_cnt:int) -> int =
  (verif_st == 2) ? 2 :
  ((verif_st == 1) ? 1 : ((unresolved_cnt > 0) ? 1 : 0));

fn op_seed_include(is_file_cat:int, has_detailed:int) -> int =
  (is_file_cat == 0) ? 1 : ((has_detailed == 0) ? 1 : 0);

fn op_path_source(in_calls:int, in_reached:int) -> int =
  (in_calls == 1) ? 2 : ((in_reached == 1) ? 1 : 0);

fn dispatch_lo(op:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (op == 1) ? op_bindings_header_valid(a, b) :
  (op == 2) ? op_binding_entry_valid(a, b, c, d) :
  (op == 3) ? op_target_valid(a, b, c, d, e, f) :
  (op == 4) ? op_target_match_status(a) :
  (op == 5) ? op_operation_status(a, b) : 0;

fn dispatch_hi(op:int, a:int, b:int) -> int =
  (op == 6) ? op_case_flags(a, b) :
  (op == 7) ? op_op_unresolved(a, b) :
  (op == 8) ? op_assess_status(a, b) :
  (op == 9) ? op_seed_include(a, b) :
  (op == 10) ? op_path_source(a, b) : 0;

fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (op <= 5) ? dispatch_lo(op, a, b, c, d, e, f) : dispatch_hi(op, a, b);
