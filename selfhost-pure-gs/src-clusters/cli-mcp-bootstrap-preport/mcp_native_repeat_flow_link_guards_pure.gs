fn max2(a: int, b: int) -> int = a > b ? a : b;

fn power_flow_method(dynamic: int, is_translation: int) -> int =
  dynamic == 1 ? 2 : (is_translation == 1 ? 1 : 0);

fn repeat_count_nonneg_ok(is_closed: int, count_nonneg: int) -> int =
  is_closed == 0 ? 1 : (count_nonneg == 1 ? 1 : 0);

fn estimate_per_step(graph_bytes: int, nodes: int) -> int =
  max2(1024, graph_bytes * 8 + nodes * 512);

fn admit_repeat_expansion_ok(count: int, per_step: int, available: int) -> int =
  (count * per_step) <= (available / 4) ? 1 : 0;

fn reduce_flow_bytes(expanded_bytes: int, locals_len: int) -> int =
  expanded_bytes + locals_len * 64;

fn reduce_flow_accept(cand_depth: int, cand_bytes: int, base_bytes: int) -> int =
  cand_depth < 128 ? (cand_bytes < base_bytes ? 1 : 0) : 0;

fn inline_legacy_needed(locals_len: int) -> int =
  locals_len > 0 ? 1 : 0;

fn link_composition_ok(in_parents: int, is_app_comp: int, is_obj: int, keys_len: int) -> int =
  in_parents == 0 ? (is_app_comp == 1 ? (is_obj == 1 ? (keys_len > 0 ? 1 : 0) : 0) : 0) : 0;

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? power_flow_method(a1, a2) :
  (op == 2 ? repeat_count_nonneg_ok(a1, a2) :
  (op == 3 ? estimate_per_step(a1, a2) :
  (op == 4 ? admit_repeat_expansion_ok(a1, a2, a3) :
  (op == 5 ? reduce_flow_bytes(a1, a2) :
  (op == 6 ? reduce_flow_accept(a1, a2, a3) :
  (op == 7 ? inline_legacy_needed(a1) :
  (op == 8 ? link_composition_ok(a1, a2, a3, a4) : (0 - 1))))))));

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
