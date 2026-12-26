fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn frontier_node_action(is_known: int, is_required: int, child_changed: int, is_forced: int) -> int =
  (is_bool(is_known) == 0 || is_bool(is_required) == 0 || is_bool(child_changed) == 0 || is_bool(is_forced) == 0) ? 0 :
  (is_known == 1) ? 1 :
  (is_required == 1 && (child_changed == 0 || is_forced == 1)) ? 2 : 3;

fn complete_known_components_ok(seed_len: int, non_decl_count: int, component_sites: int) -> int =
  (seed_len <= 0 || non_decl_count < 0 || component_sites < 0) ? 0 :
  (non_decl_count <= component_sites) ? 1 : 0;

fn component_plans_gate(required_size: int, frontier_len: int, deferred: int) -> int =
  (required_size < 0 || frontier_len < 0 || is_bool(deferred) == 0) ? 0 :
  (required_size >= 2 && frontier_len > 0 && ((frontier_len == 1) ? 1 : 0) == deferred) ? 1 : 0;

fn component_plan_kind(frontier_len: int, component_sites: int, has_single_proj: int) -> int =
  (frontier_len <= 0 || component_sites < 0 || is_bool(has_single_proj) == 0) ? 0 :
  (frontier_len > component_sites) ? 0 :
  (frontier_len == 1 && has_single_proj == 1) ? 0 :
  (frontier_len == 1) ? 1 : 2;

fn component_refine_continue(unmet_len: int, selected_size: int, component_sites: int, added_count: int) -> int =
  (unmet_len < 0 || selected_size < 0 || component_sites < 0 || added_count < 0) ? 0 :
  (unmet_len > 0 && selected_size < component_sites && added_count > 0) ? 1 : 0;

fn component_fallback_ok(required_size: int, selected_size: int, component_sites: int, all_projected: int) -> int =
  (required_size < 0 || selected_size < 0 || component_sites < 0 || is_bool(all_projected) == 0) ? 0 :
  (required_size > selected_size && required_size <= component_sites && all_projected == 1) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26302) ? (
    (op == 0) ? frontier_node_action(a1, a2, a3, a4) :
    (op == 1) ? complete_known_components_ok(a1, a2, a3) :
    (op == 2) ? component_plans_gate(a1, a2, a3) :
    (op == 3) ? component_plan_kind(a1, a2, a3) :
    (op == 4) ? component_refine_continue(a1, a2, a3, a4) :
    (op == 5) ? component_fallback_ok(a1, a2, a3, a4) : 0
  ) : 0;
