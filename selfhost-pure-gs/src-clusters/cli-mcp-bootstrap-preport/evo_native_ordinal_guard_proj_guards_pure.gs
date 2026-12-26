fn min2(a: int, b: int) -> int = a < b ? a : b;

fn memo_moment_ok(has_source: int, incremental: int, has_budget: int) -> int =
  has_source == 1 ? (incremental == 1 ? (has_budget == 1 ? 1 : 0) : 0) : 0;

fn memo_project_precheck(incremental: int, is_total: int, is_persistent: int, storage_len: int) -> int =
  incremental == 1 ? (is_total == 1 ? (is_persistent == 1 ? (storage_len > 0 ? 1 : 0) : 0) : 0) : 0;

fn memo_project_obs_route(obs_blocks: int, op_kind: int, obs_filters: int) -> int =
  obs_blocks == 0 ? 0 : (op_kind == 0 ? 1 : (op_kind == 1 ? 1 : (op_kind == 2 ? (obs_filters == 1 ? 1 : 0) : 0)));

fn memo_project_limit(budget: int) -> int =
  min2(65536, budget / 8);

fn memo_project_prefix_ok(prefix_len: int, limit: int) -> int =
  (2 * prefix_len + 256) <= limit ? 1 : 0;

fn memo_project_guard_needed(op_kind: int, indexed: int) -> int =
  op_kind == 2 ? (indexed == 1 ? 1 : 0) : 0;

fn memo_project_key_mode(has_guard: int, indexed: int) -> int =
  has_guard == 1 ? 2 : (indexed == 1 ? 1 : 0);

fn memo_project_eval_guard(index_only: int, has_evidence: int, interval_hit: int) -> int =
  index_only == 0 ? 1 : (has_evidence == 1 ? (interval_hit == 1 ? 0 : 1) : 1);

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? memo_moment_ok(a1, a2, a3) :
  (op == 2 ? memo_project_precheck(a1, a2, a3, a4) :
  (op == 3 ? memo_project_obs_route(a1, a2, a3) :
  (op == 4 ? memo_project_limit(a1) :
  (op == 5 ? memo_project_prefix_ok(a1, a2) :
  (op == 6 ? memo_project_guard_needed(a1, a2) :
  (op == 7 ? memo_project_key_mode(a1, a2) :
  (op == 8 ? memo_project_eval_guard(a1, a2, a3) : (0 - 1))))))));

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
