fn max2(a: int, b: int) -> int = a > b ? a : b;

fn min2(a: int, b: int) -> int = a < b ? a : b;

fn potential_repair_eligible(is_leaf: int, has_rows: int, has_incidence: int, is_whole: int) -> int =
  is_leaf == 1 ? (has_rows == 1 ? (has_incidence == 1 ? (is_whole == 0 ? 1 : 0) : 0) : 0) : 0;

fn potential_missing_cap(popcount_n: int, count: int) -> int =
  min2(popcount_n, count);

fn inspect_route(missing: int, height: int, descend: int) -> int =
  missing == 0 ? 0 : (height == 1 ? 1 : (descend == 1 ? 2 : 3));

fn frontier_descend_ok(frontier_len: int) -> int =
  frontier_len < 7 ? 1 : 0;

fn narrow_frontier_ok(unresolved_len: int, all_have_prior: int, probes: int) -> int =
  unresolved_len > 0 ? (unresolved_len <= 2 ? (all_have_prior == 1 ? ((probes + 2) <= 31 ? 1 : 0) : 0) : 0) : 0;

fn quote_repair_only(repair_only_flag: int, unresolved_len: int) -> int =
  repair_only_flag == 1 ? (unresolved_len == 0 ? 1 : 0) : 0;

fn sample_estimated_add(has_prior: int, node_len: int, rows: int, dirty: int) -> int =
  has_prior == 0 ? node_len : (rows == 0 ? node_len : max2(1, (node_len * dirty + rows - 1) / rows));

fn quote_missing_clamp(input_len: int, estimated: int) -> int =
  min2(input_len, estimated);

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? potential_repair_eligible(a1, a2, a3, a4) :
  (op == 2 ? potential_missing_cap(a1, a2) :
  (op == 3 ? inspect_route(a1, a2, a3) :
  (op == 4 ? frontier_descend_ok(a1) :
  (op == 5 ? narrow_frontier_ok(a1, a2, a3) :
  (op == 6 ? quote_repair_only(a1, a2) :
  (op == 7 ? sample_estimated_add(a1, a2, a3, a4) :
  (op == 8 ? quote_missing_clamp(a1, a2) : (0 - 1))))))));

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
