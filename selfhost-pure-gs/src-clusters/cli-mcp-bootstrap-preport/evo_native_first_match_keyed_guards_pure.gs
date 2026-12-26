fn min2(a: int, b: int) -> int = a < b ? a : b;

fn ordinal_guard_bytes(guard: int, interval_bytes: int) -> int =
  64 + (guard == 1 ? interval_bytes + 16 : 0);

fn ordinal_guard_read(guard: int, prior_ok: int, contains: int, input_len: int) -> int =
  prior_ok == 0 ? 0 : (guard == 0 ? 1 : (contains == 1 ? 1000 + input_len : 2));

fn first_match_limit(budget: int) -> int =
  min2(65536, budget / 8);

fn first_match_prefix_ok(budget: int, prefix_len: int, captures_bytes: int) -> int =
  budget > 0 ? (captures_bytes <= first_match_limit(budget) ? (2 * prefix_len + 256 <= first_match_limit(budget) ? 1 : 0) : 0) : 0;

fn first_match_admit(incremental: int, has_budget: int, seed_nonneg: int, total_ok: int, law_and_persist_ok: int) -> int =
  incremental == 1 ? (has_budget == 1 ? (total_ok == 1 ? (law_and_persist_ok == 1 ? (seed_nonneg == 1 ? 2 : 1) : 0) : 0) : 0) : 0;

fn first_match_combine_first(left_len: int, right_first: int) -> int =
  right_first == 0 ? 0 : left_len + right_first;

fn keyed_identity_admit(incremental: int, keyed_folds: int, budget: int, total_ok: int, plan_ok: int, key_len: int) -> int =
  incremental == 1 ? (keyed_folds == 1 ? (total_ok == 1 ? (plan_ok == 1 ? (budget / 2 >= 1024 ? (2 * key_len + 512 <= budget / 2 ? budget / 2 : 0) : 0) : 0) : 0) : 0) : 0;

fn keyed_fold_skip(storage_len: int, plan_kind: int, seed_flag: int, rejected: int) -> int =
  storage_len == 0 ? 1 : (rejected == 1 ? 1 : (plan_kind == 1 ? (seed_flag == 1 ? 1 : 0) : (plan_kind == 2 ? (seed_flag == 1 ? 1 : 0) : (plan_kind == 3 ? (seed_flag == 0 ? 1 : 0) : 0))));

fn first_match_node_key(existing_id: int, create_flag: int, next_node: int) -> int =
  existing_id > 0 ? existing_id : (create_flag == 1 ? next_node + 1 : 0);

fn dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  op == 0 ? ordinal_guard_bytes(a, b) :
  op == 1 ? ordinal_guard_read(a, b, c, d) :
  op == 2 ? first_match_limit(a) :
  op == 3 ? first_match_prefix_ok(a, b, c) :
  op == 4 ? first_match_admit(a, b, c, d, e) :
  op == 5 ? first_match_combine_first(a, b) :
  op == 6 ? keyed_identity_admit(a, b, c, d, e, f) :
  op == 7 ? keyed_fold_skip(a, b, c, d) :
  op == 8 ? first_match_node_key(a, b, c) :
  0 - 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op < 0 ? 0 - 1 :
  op > 8 ? 0 - 1 :
  a < 0 ? 0 - 1 :
  b < 0 ? 0 - 1 :
  c < 0 ? 0 - 1 :
  d < 0 ? 0 - 1 :
  e < 0 ? 0 - 1 :
  f < 0 ? 0 - 1 :
  g < 0 ? 0 - 1 :
  dispatch(op, a, b, c, d, e, f);
