fn is_ints_op(op_is_ints:int) -> int =
  (op_is_ints == 1) ? 1 : 0;

fn can_fold_intrinsic(has_callee:int, is_int_or_bool:int, child_cnt:int, all_scalar_lit:int) -> int =
  (has_callee == 0 && is_int_or_bool == 1 && child_cnt > 0 && all_scalar_lit == 1) ? 1 : 0;

fn is_foldable_value_type(is_bigint:int, is_bool:int) -> int =
  (is_bigint == 1 || is_bool == 1) ? 1 : 0;

fn is_constant_array_result(all_int_lit:int) -> int =
  (all_int_lit == 1) ? 1 : 0;

fn is_rewritable_node(is_call:int, is_iter:int, has_fn:int) -> int =
  ((is_call == 1 || is_iter == 1) && has_fn == 1) ? 1 : 0;

fn compute_owner_param_index(res_is_ints:int, first_ints_idx:int) -> int =
  (res_is_ints == 1 && first_ints_idx != 999) ? first_ints_idx : (0 - 1);

fn compute_arg_scan_start(is_iter:int) -> int =
  (is_iter == 1) ? 2 : 0;

fn is_specializable_arg(idx:int, is_iter:int, owner_idx:int, param_is_ints:int, is_const_arr:int) -> int =
  let start = (is_iter == 1) ? 2 : 0 in
  (idx >= start && idx != owner_idx && param_is_ints == 1 && is_const_arr == 1) ? 1 : 0;

fn compute_remaining_param_count(total_params:int, removed_const:int) -> int =
  (total_params >= removed_const && removed_const >= 0) ? (total_params - removed_const) : (0 - 1);

fn compute_roots_body_idx() -> int = 0;

fn compute_roots_requires_end(req_len:int) -> int =
  (req_len >= 0) ? (1 + req_len) : (0 - 1);

fn compute_roots_total(req_len:int, ens_len:int) -> int =
  (req_len >= 0 && ens_len >= 0) ? (1 + req_len + ens_len) : (0 - 1);

fn should_validate_program(changed:int) -> int =
  (changed == 1) ? 1 : 0;

fn compute_next_serial(cur_serial:int, collisions:int) -> int =
  (cur_serial >= 0 && collisions >= 0) ? (cur_serial + collisions + 1) : (0 - 1);

fn needs_args_clone(args_def:int, all_same:int) -> int =
  (args_def == 0 || all_same == 1) ? 0 : 1;

fn should_specialize(selected_cnt:int, in_cache:int) -> int =
  (selected_cnt == 0) ? 0 :
  (in_cache == 1) ? 2 : 1;

fn dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 0) ? is_ints_op(s1) :
  (s0 == 1) ? can_fold_intrinsic(s1, s2, s3, s4) :
  (s0 == 2) ? is_foldable_value_type(s1, s2) :
  (s0 == 3) ? is_constant_array_result(s1) :
  (s0 == 4) ? is_rewritable_node(s1, s2, s3) :
  (s0 == 5) ? compute_owner_param_index(s1, s2) :
  (s0 == 6) ? compute_arg_scan_start(s1) :
  (s0 == 7) ? is_specializable_arg(s1, s2, s3, s4, s5) :
  (s0 == 8) ? compute_remaining_param_count(s1, s2) :
  (s0 == 9) ? compute_roots_body_idx() :
  (s0 == 10) ? compute_roots_requires_end(s1) :
  (s0 == 11) ? compute_roots_total(s1, s2) :
  (s0 == 12) ? should_validate_program(s1) :
  (s0 == 13) ? compute_next_serial(s1, s2) :
  (s0 == 14) ? needs_args_clone(s1, s2) :
  (s0 == 15) ? should_specialize(s1, s2) : (0 - 1);
