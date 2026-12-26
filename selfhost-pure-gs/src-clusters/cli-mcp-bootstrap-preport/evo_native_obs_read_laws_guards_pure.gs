fn obs_compile_route(is_ints_get3: int, is_ints_len1: int, is_lazy2: int, has_strict: int) -> int =
  is_ints_get3 != 0 ? 1 : (is_ints_len1 != 0 ? 2 : (is_lazy2 != 0 ? 3 : (has_strict != 0 ? 4 : 0)));

fn obs_strict_rule_ok(has_rule: int, all_scalar_args: int, has_fn: int, arity_eq: int, arity: int) -> int =
  (has_rule != 0 && all_scalar_args != 0 && has_fn != 0 && arity_eq != 0 && (arity == 1 || arity == 2)) ? 1 : 0;

fn obs_law_budget_ok(depth: int, work_next: int) -> int =
  (depth <= 128 && work_next <= 4096) ? 1 : 0;

fn obs_law_intern_next(existing_id: int, size: int) -> int =
  existing_id > 0 ? existing_id : (size + 1);

fn obs_law_var_varies(at: int, varying_slot: int) -> int =
  at == varying_slot ? 1 : 0;

fn obs_law_get_varies(base_varies: int, idx_varies: int, prev_varies: int) -> int =
  (prev_varies != 0 || base_varies != 0 || idx_varies != 0) ? 1 : 0;

fn obs_law_lazy_choice_varies(prev_varies: int, identical: int, guard_varies: int) -> int =
  (prev_varies != 0 || (identical == 0 && guard_varies != 0)) ? 1 : 0;

fn obs_law_lazy_branch_route(identical: int, guard_len_eq: int) -> int =
  identical != 0 ? (guard_len_eq != 0 ? 1 : 2) : 3;

fn evo_obs_read_laws(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? obs_compile_route(a, b, c, d) :
  (op == 1 ? obs_strict_rule_ok(a, b, c, d, e) :
  (op == 2 ? obs_law_budget_ok(a, b) :
  (op == 3 ? obs_law_intern_next(a, b) :
  (op == 4 ? obs_law_var_varies(a, b) :
  (op == 5 ? obs_law_get_varies(a, b, c) :
  (op == 6 ? obs_law_lazy_choice_varies(a, b, c) :
  obs_law_lazy_branch_route(a, b))))))));
