fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn joint_visit_gate(exhausted: int, topo_steps: int, budget: int) -> int =
  (is_bool(exhausted) == 0 || topo_steps < 0 || budget < 0) ? 0 :
  (exhausted == 1 || topo_steps >= budget) ? 0 : 1;

fn joint_coverage_prune(can_cover_all: int, sites_len: int, start_idx: int, remaining: int) -> int =
  (is_bool(can_cover_all) == 0 || sites_len < 0 || start_idx < 0 || remaining < 0 || start_idx > sites_len) ? 0 :
  (can_cover_all == 0 || (sites_len - start_idx) < remaining) ? 1 : 0;

fn joint_remaining_action(remaining: int, covered_eq_req: int) -> int =
  (remaining < 0 || is_bool(covered_eq_req) == 0) ? 0 :
  (remaining > 0) ? 3 :
  (covered_eq_req == 1) ? 1 : 2;

fn joint_width_bounds_ok(width: int, max_sites: int, literal_len: int) -> int =
  (width < 0 || max_sites < 0 || literal_len < 0) ? 0 :
  (width >= 2 && width <= max_sites && width <= literal_len) ? 1 : 0;

fn joint_expressions_gate(failed_size: int, max_sites: int) -> int =
  (failed_size < 0 || max_sites < 0) ? 0 :
  (failed_size >= 2 && failed_size <= max_sites) ? 1 : 0;

fn joint_expr_variant_add(same_key: int) -> int =
  (is_bool(same_key) == 0) ? 0 :
  (same_key == 0) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26702) ? (
    (op == 0) ? joint_visit_gate(a1, a2, a3) :
    (op == 1) ? joint_coverage_prune(a1, a2, a3, a4) :
    (op == 2) ? joint_remaining_action(a1, a2) :
    (op == 3) ? joint_width_bounds_ok(a1, a2, a3) :
    (op == 4) ? joint_expressions_gate(a1, a2) :
    (op == 5) ? joint_expr_variant_add(a1) : 0
  ) : 0;
