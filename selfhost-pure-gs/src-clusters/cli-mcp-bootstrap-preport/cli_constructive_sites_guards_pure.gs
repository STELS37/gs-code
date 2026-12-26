fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn constructive_joint_mode(has_comp_sites: int, req_size: int, max_sites: int, all_projected: int) -> int =
  (is_bool(has_comp_sites) == 0 || req_size < 0 || max_sites < 0 || is_bool(all_projected) == 0) ? 0 :
  (has_comp_sites == 1) ? 1 :
  (req_size > 1 && req_size <= max_sites && all_projected == 1) ? 2 : 3;

fn constructive_alt_emit(has_op: int, hash_dup: int) -> int =
  (is_bool(has_op) == 0 || is_bool(hash_dup) == 0) ? 0 :
  (has_op == 1 && hash_dup == 0) ? 1 : 0;

fn sites_compact_mode(has_graph: int, expanded_nodes: int) -> int =
  (is_bool(has_graph) == 0 || expanded_nodes < 0) ? 0 :
  (has_graph == 1 && expanded_nodes > 262144) ? 1 : 0;

fn site_include_flag(is_lit: int, variant_len: int) -> int =
  (is_bool(is_lit) == 0 || variant_len < 0) ? 0 :
  (is_lit == 1 || variant_len > 0) ? 1 : 0;

fn candidate_concrete_emit(same_node: int, seen_key: int) -> int =
  (is_bool(same_node) == 0 || is_bool(seen_key) == 0) ? 0 :
  (same_node == 0 && seen_key == 0) ? 1 : 0;

fn joint_region_add_parent(in_region: int) -> int =
  (is_bool(in_region) == 0) ? 0 :
  (in_region == 0) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26502) ? (
    (op == 0) ? constructive_joint_mode(a1, a2, a3, a4) :
    (op == 1) ? constructive_alt_emit(a1, a2) :
    (op == 2) ? sites_compact_mode(a1, a2) :
    (op == 3) ? site_include_flag(a1, a2) :
    (op == 4) ? candidate_concrete_emit(a1, a2) :
    (op == 5) ? joint_region_add_parent(a1) : 0
  ) : 0;
