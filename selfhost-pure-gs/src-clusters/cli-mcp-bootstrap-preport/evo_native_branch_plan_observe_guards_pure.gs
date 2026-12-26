fn branch_sig_step(sig: int, choice_code: int) -> int =
  sig * 3 + ((choice_code == 1 || choice_code == 2) ? choice_code : 0);

fn branch_plan_cache_can_add(has_plan: int, plans_size: int) -> int =
  (has_plan == 0 && plans_size < 32) ? 1 : 0;

fn branch_plan_omissions(field_paths_len: int, selected_paths_len: int) -> int =
  field_paths_len >= selected_paths_len ? (field_paths_len - selected_paths_len) : 0;

fn observe_read_present(is_safe_int: int, index: int, coll_len: int) -> int =
  (is_safe_int == 1 && index >= 0 && index < coll_len) ? 1 : 0;

fn observe_fold_skip(has_keyed: int, is_fold_op: int, keyed_has_step: int) -> int =
  (has_keyed == 1 && is_fold_op == 1 && keyed_has_step == 1) ? 1 : 0;

fn observe_field_dispatch_mode(has_field: int, is_dynamic: int) -> int =
  has_field == 0 ? 0 : (is_dynamic == 1 ? 2 : 1);

fn row_step_should_eval(has_repair: int, mask_bit_set: int) -> int =
  (has_repair == 1 && mask_bit_set == 0) ? 0 : 1;

fn finish_incidence_keep(incidence: int, any_whole: int) -> int =
  (incidence == 1 && any_whole == 0) ? 1 : 0;

fn evo_native_branch_plan_observe_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  op == 1 ? branch_sig_step(a, b) :
  op == 2 ? branch_plan_cache_can_add(a, b) :
  op == 3 ? branch_plan_omissions(a, b) :
  op == 4 ? observe_read_present(a, b, c) :
  op == 5 ? observe_fold_skip(a, b, c) :
  op == 6 ? observe_field_dispatch_mode(a, b) :
  op == 7 ? row_step_should_eval(a, b) :
  op == 8 ? finish_incidence_keep(a, b) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  evo_native_branch_plan_observe_dispatch(op, a, b, c, d, e, f, g);
