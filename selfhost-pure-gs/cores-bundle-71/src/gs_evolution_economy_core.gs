fn is_natural(x:int) -> int = x >= 0 ? 1 : 0;
fn timing_body_valid(schema_ok:int, ids_ok:int, wall_ns:int, cpu_ns:int, ev_bytes:int, key_eq:int) -> int =
  schema_ok == 0 ? 0 :
  ids_ok == 0 ? 0 :
  wall_ns < 0 ? 0 :
  cpu_ns < 0 ? 0 :
  ev_bytes < 0 ? 0 :
  key_eq == 0 ? 0 : 1;
fn is_verification_timing(kind_ok:int, schema_ok:int) -> int =
  kind_ok == 0 ? 0 : schema_ok == 0 ? 0 : 1;
fn cpu_ns_from_us(user_us:int, sys_us:int) -> int = (user_us + sys_us) * 1000;
fn budget_ns(budget_ms:int) -> int = budget_ms * 1000000;
fn value_ns(value_per_case_ms:int) -> int = value_per_case_ms * 1000000;
fn work_route(automatic:int, samples_len:int) -> int =
  automatic == 0 ? 0 : samples_len == 0 ? 1 : 2;
fn effective_cost_ns(max_wall_ns:int) -> int = max_wall_ns >= 1 ? max_wall_ns : 1;
fn effective_cases(local_cases:int) -> int = local_cases >= 1 ? local_cases : 1;
fn assigned_benefit_ns(value_per_case_ms:int, local_cases:int) -> int =
  value_ns(value_per_case_ms) * effective_cases(local_cases);
fn candidate_net_clamped(benefit_ns:int, cost_ns:int) -> int =
  benefit_ns >= cost_ns ? benefit_ns - cost_ns : 0;
fn candidate_profitable(benefit_ns:int, cost_ns:int) -> int =
  benefit_ns > cost_ns ? 1 : 0;
fn evaluator_basis(any_same_eval:int) -> int = any_same_eval != 0 ? 1 : 0;
fn should_explore(explore_opt:int, budget_ms:int, selected_len:int, unknown_len:int) -> int =
  explore_opt == 0 ? 0 :
  budget_ms <= 0 ? 0 :
  selected_len != 0 ? 0 :
  unknown_len > 0 ? 1 : 0;
fn fits_budget(cost_ns:int, budget_ms:int) -> int =
  cost_ns <= budget_ns(budget_ms) ? 1 : 0;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? is_natural(a) :
  op == 1 ? timing_body_valid(a, b, c, d, e, f) :
  op == 2 ? is_verification_timing(a, b) :
  op == 3 ? cpu_ns_from_us(a, b) :
  op == 4 ? budget_ns(a) :
  op == 5 ? value_ns(a) :
  op == 6 ? work_route(a, b) :
  op == 7 ? effective_cost_ns(a) :
  op == 8 ? effective_cases(a) :
  op == 9 ? assigned_benefit_ns(a, b) :
  op == 10 ? candidate_net_clamped(a, b) :
  op == 11 ? candidate_profitable(a, b) :
  op == 12 ? evaluator_basis(a) :
  op == 13 ? should_explore(a, b, c, d) :
  op == 14 ? fits_budget(a, b) : 0;
