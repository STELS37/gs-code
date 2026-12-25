fn should_lower_bool(target_found:int, is_bool:int) -> int =
  (target_found == 1) ? ((is_bool == 1) ? 1 : 0) : 0;

fn wrapper_result_int(call_bool:int) -> int =
  (call_bool == 1) ? 1 : 0;

fn domain_uses_bool_lowering(has_obs:int) -> int =
  (has_obs == 0) ? 1 : 0;

fn guard_decision(req_count:int, all_ctrl_region:int) -> int =
  (req_count == 0) ? 0 :
  ((all_ctrl_region == 1) ? 1 : 2);

fn guard_output(pred_ok:int) -> int =
  (pred_ok == 1) ? 1 : 0;

fn and_reduce(a:int, b:int) -> int =
  (a == 1) ? ((b == 1) ? 1 : 0) : 0;

fn entry_suffix_steps(collisions:int) -> int =
  collisions;

fn fn_count_after_lower(orig_count:int, did_lower:int) -> int =
  (did_lower == 1) ? (orig_count + 1) : orig_count;

fn guard_fn_count() -> int = 1;

fn abi_result_kind(is_bool:int, has_obs:int) -> int =
  (is_bool == 1) ? ((has_obs == 0) ? 1 : 0) : 2;

fn guard_ensures_count() -> int = 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? should_lower_bool(a, b) :
  (mode == 1) ? wrapper_result_int(a) :
  (mode == 2) ? domain_uses_bool_lowering(a) :
  (mode == 3) ? guard_decision(a, b) :
  (mode == 4) ? guard_output(a) :
  (mode == 5) ? and_reduce(a, b) :
  (mode == 6) ? entry_suffix_steps(a) :
  (mode == 7) ? fn_count_after_lower(a, b) :
  (mode == 8) ? guard_fn_count() :
  (mode == 9) ? abi_result_kind(a, b) :
  (mode == 10) ? guard_ensures_count() : 0;
