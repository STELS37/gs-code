fn exact_moment_divisible(denom: int, total: int) -> int =
  denom == 1 ? 1 : (denom == 0 ? 0 : ((total % denom) == 0 ? 1 : 0));

fn measured_repair_match(measured_repair: int, patched_eq: int, blocks_eq: int, reused_zero: int, patched_unchanged: int) -> int =
  measured_repair == 1 ? (patched_eq == 1 ? (blocks_eq == 1 ? 1 : 0) : 0) : (reused_zero == 1 ? (patched_unchanged == 1 ? 1 : 0) : 0);

fn profile_cpu_ns_ok(ns: int) -> int =
  ns >= 100000 ? 1 : 0;

fn profile_bytes_formula(regime_len: int, profiles_bytes: int) -> int =
  256 + 2 * regime_len + profiles_bytes;

fn profile_budget_ok(bytes_val: int, budget: int) -> int =
  bytes_val <= (budget / 64) ? 1 : 0;

fn typed_obs_op_allowed(op_code: int) -> int =
  op_code <= 5 ? 1 : 0;

fn obs_proj_path_ok(is_scalar: int, is_keyed: int, is_region: int, has_calls: int) -> int =
  is_scalar == 1 ? 1 : (is_keyed == 1 ? 1 : (is_region == 1 ? (has_calls == 0 ? 1 : 0) : 0));

fn obs_proj_repair_small(items_len: int) -> int =
  items_len <= 256 ? 1 : 0;

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? exact_moment_divisible(a1, a2) :
  (op == 2 ? measured_repair_match(a1, a2, a3, a4, a5) :
  (op == 3 ? profile_cpu_ns_ok(a1) :
  (op == 4 ? profile_bytes_formula(a1, a2) :
  (op == 5 ? profile_budget_ok(a1, a2) :
  (op == 6 ? typed_obs_op_allowed(a1) :
  (op == 7 ? obs_proj_path_ok(a1, a2, a3, a4) :
  (op == 8 ? obs_proj_repair_small(a1) : (0 - 1))))))));

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op < 1 ? (0 - 1) :
  (op > 8 ? (0 - 1) :
  (a1 < 0 ? (0 - 1) :
  (a2 < 0 ? (0 - 1) :
  (a3 < 0 ? (0 - 1) :
  (a4 < 0 ? (0 - 1) :
  (a5 < 0 ? (0 - 1) :
  (a6 < 0 ? (0 - 1) :
  (a7 < 0 ? (0 - 1) : dispatch(op, a1, a2, a3, a4, a5, a6, a7)))))))));
