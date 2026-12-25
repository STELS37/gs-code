import std/policy-eval
fn app_main(actor_role:int, approvals:int) -> int =
  let ok = std_bool_all3(
    std_role_ge(actor_role, 3),
    std_quorum_ok(approvals, 2),
    std_in_range(actor_role, 1, 5)
  ) in
  ok == 1 ? actor_role * 10 + approvals : 0;
