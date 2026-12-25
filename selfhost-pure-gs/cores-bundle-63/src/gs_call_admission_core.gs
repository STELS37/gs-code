fn total_fast_path(is_equiv:int, is_partial_callee:int) -> int =
  (is_equiv == 1 || is_partial_callee == 0) ? 1 : 0;

fn iteration_allowed(is_iter:int, callee_total:int) -> int =
  (is_iter == 1 && callee_total == 0) ? 0 : 1;

fn project_keep_requires(admitted:int, is_entry:int) -> int =
  (admitted == 0 || is_entry == 1) ? 1 : 0;

fn proof_status_ok(is_call_safe:int) -> int =
  is_call_safe == 1 ? 1 : 0;

fn cert_verified_ok(is_verified:int, is_call_safe_claim:int) -> int =
  (is_verified == 1 && is_call_safe_claim == 1) ? 1 : 0;

fn admitted_result_code(total_equiv:int, partial_callee:int, closure_ready:int, proof_safe:int, cert_ok:int, composed_equiv:int) -> int =
  total_equiv == 1 ? 1 :
  partial_callee == 0 ? 2 :
  closure_ready == 0 ? 3 :
  proof_safe == 0 ? 4 :
  cert_ok == 0 ? 5 :
  composed_equiv == 0 ? 6 :
  7;

fn dep_count(reachable_count:int) -> int =
  reachable_count > 0 ? (reachable_count - 1) : 0;

fn cache_hit(has_cache:int, has_key:int) -> int =
  (has_cache == 1 && has_key == 1) ? 1 : 0;

fn cmp_name(a:int, b:int) -> int =
  a < b ? (0 - 1) : (a > b ? 1 : 0);

fn dispatch(op:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int) -> int =
  op == 1 ? total_fast_path(s1, s2) :
  op == 2 ? iteration_allowed(s1, s2) :
  op == 3 ? project_keep_requires(s1, s2) :
  op == 4 ? proof_status_ok(s1) :
  op == 5 ? cert_verified_ok(s1, s2) :
  op == 6 ? admitted_result_code(s1, s2, s3, s4, s5, s6) :
  op == 7 ? dep_count(s1) :
  op == 8 ? cache_hit(s1, s2) :
  op == 9 ? cmp_name(s1, s2) :
  op == 10 ? 100000 :
  op == 11 ? 200000 :
  op == 12 ? 20000 :
  (0 - 99);
