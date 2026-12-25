fn is_literal_op(op_code:int) -> int =
  op_code == 1 ? 1 : 0;

fn is_var_op(op_code:int) -> int =
  op_code == 2 ? 1 : 0;

fn is_mul_op(op_code:int) -> int =
  op_code == 5 ? 1 : 0;

fn width_mask_32() -> int =
  4294967295;

fn intern_node_id(has_intern:int, existing_id:int, next_id:int) -> int =
  has_intern != 0 ? existing_id : next_id;

fn next_node_id(has_intern:int, cur_id:int) -> int =
  has_intern != 0 ? cur_id : (cur_id + 1);

fn should_use_seen(has_seen:int) -> int =
  has_seen != 0 ? 1 : 0;

fn classify_intern_key_kind(op_code:int) -> int =
  op_code == 1 ? 1 :
  op_code == 2 ? 2 :
  (op_code >= 3 && op_code <= 6) ? 3 : 0;

fn should_emit_opt_roots(optimize:int) -> int =
  optimize != 0 ? 1 : 0;

fn should_add_plan_root(optimize:int, has_plan:int) -> int =
  (optimize != 0 && has_plan != 0) ? 1 : 0;

fn should_add_learned_root(optimize:int, has_rewrites:int, research_rules_len:int) -> int =
  (optimize != 0 && has_rewrites != 0 && research_rules_len > 0) ? 1 : 0;

fn is_factor_last_candidate(root_op:int, a_op:int, b_op:int, a0_op:int, a1_op:int) -> int =
  (root_op == 5 && a_op == 5 && b_op != 1 && (a0_op == 1 || a1_op == 1)) ? 1 : 0;

fn count_factor_last_roots(root_op:int, l_op:int, r_op:int, l0_op:int, l1_op:int, r0_op:int, r1_op:int) -> int =
  is_factor_last_candidate(root_op, l_op, r_op, l0_op, l1_op) +
  is_factor_last_candidate(root_op, r_op, l_op, r0_op, r1_op);

fn factor_last_pick_const(a0_op:int, a1_op:int) -> int =
  a0_op == 1 ? 0 :
  a1_op == 1 ? 1 : (0 - 1);

fn count_base_candidate_roots(optimize:int, has_plan:int, has_rewrites:int, research_rules_len:int) -> int =
  1 + should_add_plan_root(optimize, has_plan) + should_add_learned_root(optimize, has_rewrites, research_rules_len);

fn is_plan_gate_valid(width:int, root_op:int) -> int =
  (width > 0 && root_op >= 1 && root_op <= 6) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? is_literal_op(s1) :
  s0 == 1 ? is_var_op(s1) :
  s0 == 2 ? is_mul_op(s1) :
  s0 == 3 ? width_mask_32() :
  s0 == 4 ? intern_node_id(s1, s2, s3) :
  s0 == 5 ? next_node_id(s1, s2) :
  s0 == 6 ? should_use_seen(s1) :
  s0 == 7 ? classify_intern_key_kind(s1) :
  s0 == 8 ? should_emit_opt_roots(s1) :
  s0 == 9 ? should_add_plan_root(s1, s2) :
  s0 == 10 ? should_add_learned_root(s1, s2, s3) :
  s0 == 11 ? is_factor_last_candidate(s1, s2, s3, s4, s5) :
  s0 == 12 ? count_factor_last_roots(s1, s2, s3, s4, s5, s6, s7) :
  s0 == 13 ? factor_last_pick_const(s1, s2) :
  s0 == 14 ? count_base_candidate_roots(s1, s2, s3, s4) :
  s0 == 15 ? is_plan_gate_valid(s1, s2) :
  0 - 1;
