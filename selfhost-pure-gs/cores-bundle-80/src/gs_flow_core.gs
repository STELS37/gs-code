fn flow_context_status(has_flow: int) -> int =
  (has_flow != 0) ? 1 : 0;

fn containment_edge_included(is_contains: int) -> int =
  (is_contains != 0) ? 1 : 0;

fn flow_edge_incident(from_in_ids: int, to_in_ids: int) -> int =
  ((from_in_ids != 0) || (to_in_ids != 0)) ? 1 : 0;

fn is_adjacent_port(in_ids: int, in_neighbours: int) -> int =
  ((in_ids == 0) && (in_neighbours != 0)) ? 1 : 0;

fn trace_validate(has_flow: int, dir_code: int, has_port: int) -> int =
  (has_flow == 0) ? 10
  : ((dir_code != 0) && (dir_code != 1)) ? 11
  : (has_port == 0) ? 12
  : 1;

fn trace_traversal_mode(dir_code: int) -> int =
  (dir_code == 0) ? 0
  : (dir_code == 1) ? 1
  : 255;

fn select_flow_validate(match_count: int) -> int =
  (match_count >= 1) ? 1 : 20;

fn boundary_match(owner_in_scope: int) -> int =
  (owner_in_scope != 0) ? 1 : 0;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (mode == 0) ? flow_context_status(a1)
  : (mode == 1) ? containment_edge_included(a1)
  : (mode == 2) ? flow_edge_incident(a1, a2)
  : (mode == 3) ? is_adjacent_port(a1, a2)
  : (mode == 4) ? trace_validate(a1, a2, a3)
  : (mode == 5) ? trace_traversal_mode(a1)
  : (mode == 6) ? select_flow_validate(a1)
  : (mode == 7) ? boundary_match(a1)
  : 255;
