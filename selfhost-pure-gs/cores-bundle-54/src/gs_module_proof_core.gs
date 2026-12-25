fn mp_acceptance(has_top:int, has_nested:int) -> int =
  (has_top == 1) ? 1 : ((has_nested == 1) ? 2 : 0);

fn mp_compile_mask(schema_ok:int, base_eq:int, goals_arr:int, goals_len:int, bad_goal:int, non_app:int, before_ref:int) -> int =
  ((schema_ok == 1) ? ((base_eq == 1) ? 1 : 0) : 0) +
  ((goals_arr == 1) ? ((goals_len >= 1) ? ((goals_len <= 32) ? 2 : 0) : 0) : 0) +
  ((bad_goal == 0) ? 4 : 0) +
  ((non_app == 0) ? 8 : 0) +
  ((before_ref == 0) ? 16 : 0);

fn mp_create_status(all_proven:int, all_certs:int) -> int =
  (all_proven == 0) ? 2 : ((all_certs == 1) ? 1 : 3);

fn mp_active_goals_status(active_count:int) -> int =
  (active_count > 0) ? 1 : 0;

fn mp_bind_ok(prog_ok:int, beh_ok:int, has_p:int, schema_ok:int, has_anchor:int, has_base:int, rev_ok:int, base_match:int, cand_match:int, own_ok:int, goals_len:int, certs_match:int, bad_cert:int) -> int =
  (prog_ok == 1) ?
  ((beh_ok == 1) ?
  ((has_p == 1) ?
  ((schema_ok == 1) ?
  ((has_anchor == 1) ?
  ((has_base == 1) ?
  ((rev_ok == 1) ?
  ((base_match == 1) ?
  ((cand_match == 1) ?
  ((own_ok == 1) ?
  ((goals_len >= 1) ?
  ((goals_len <= 32) ?
  ((certs_match == 1) ?
  ((bad_cert == 0) ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0;

fn mp_fenced_ok(has_state:int, count_safe:int, count_val:int, status_match:int, active_ok:int, has_lifecycle:int, hash_match:int) -> int =
  let c_bool = (count_val > 0) ? 1 : 0 in
  (has_state == 1) ?
  ((count_safe == 1) ?
  ((status_match == 1) ?
  ((active_ok == 1) ?
  ((c_bool == has_lifecycle) ?
  ((hash_match == 1) ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn mp_verify_mask(rev_eq:int, schema_eq:int, cand_len:int, base_len:int, prefix_bad:int, is_unchecked:int, has_ensures:int, hash_eq:int, bad_ver:int) -> int =
  let unchecked_ok = ((is_unchecked == 1) ? ((has_ensures == 1) ? 0 : 1) : 1) in
  ((rev_eq == 1) ? ((schema_eq == 1) ? 1 : 0) : 0) +
  ((cand_len > base_len) ? ((prefix_bad == 0) ? 2 : 0) : 0) +
  ((unchecked_ok == 1) ? 4 : 0) +
  ((hash_eq == 1) ? 8 : 0) +
  ((bad_ver == 0) ? 16 : 0);

fn dispatch(op:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int) -> int =
  (op == 1) ? mp_acceptance(s1, s2) :
  (op == 2) ? mp_compile_mask(s1, s2, s3, s4, s5, s6, s7) :
  (op == 3) ? mp_create_status(s1, s2) :
  (op == 4) ? mp_active_goals_status(s1) :
  (op == 5) ? mp_bind_ok(s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11, s12, s13) :
  (op == 6) ? mp_fenced_ok(s1, s2, s3, s4, s5, s6, s7) :
  (op == 7) ? mp_verify_mask(s1, s2, s3, s4, s5, s6, s7, s8, s9) : 0;
