fn min2(a: int, b: int) -> int = a < b ? a : b;

fn shape_repair_eligible(has_shape: int, repair: int) -> int =
  has_shape == 1 ? (repair == 1 ? 1 : 0) : 0;

fn direct_resident_skip(economy: int, ready: int, input_len: int) -> int =
  economy == 1 ? (ready == input_len ? 1 : 0) : 0;

fn prefix_add_term(coeff: int, run_val: int, denom: int) -> int =
  denom == 0 ? 0 : coeff * (run_val / denom);

fn moment_family_span_eligible(span_flag: int, terms_len: int, parts_len: int, economy: int, simple_ready_eq_rows: int, simple_lt_direct: int) -> int =
  span_flag == 1 ? (terms_len > 1 ? (parts_len > 1 ? (economy == 1 ? (simple_ready_eq_rows == 1 ? (simple_lt_direct == 1 ? 0 : 1) : 1) : 1) : 0) : 0) : 0;

fn union_find_merge_needed(root_a: int, root_b: int) -> int =
  root_a == root_b ? 0 : 1;

fn simple_cost_applicable(economy: int, terms_len: int, parts_len: int, cost_sum: int) -> int =
  economy == 0 ? (terms_len < parts_len ? cost_sum : 0) : 0;

fn span_accept_ok(economy: int, span_cost: int, orig_cost: int, simple_cost: int) -> int =
  economy == 1 ? 1 : (span_cost < min2(orig_cost, simple_cost) ? 1 : 0);

fn reduced_moment_indexed(any_support_indexed: int) -> int =
  any_support_indexed == 1 ? 1 : 0;

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? shape_repair_eligible(a1, a2) :
  (op == 2 ? direct_resident_skip(a1, a2, a3) :
  (op == 3 ? prefix_add_term(a1, a2, a3) :
  (op == 4 ? moment_family_span_eligible(a1, a2, a3, a4, a5, a6) :
  (op == 5 ? union_find_merge_needed(a1, a2) :
  (op == 6 ? simple_cost_applicable(a1, a2, a3, a4) :
  (op == 7 ? span_accept_ok(a1, a2, a3, a4) :
  (op == 8 ? reduced_moment_indexed(a1) : (0 - 1))))))));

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
