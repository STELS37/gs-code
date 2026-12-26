fn prep_has_fold_demand(has_demand: int) -> int =
  has_demand != 0 ? 1 : 0;

fn prep_has_fold_slot(has_slot: int) -> int =
  has_slot != 0 ? 1 : 0;

fn prep_stride_val(start: int, end: int, slope: int) -> int =
  (end - start) == 1 ? 0 : slope;

fn prep_origin_val(slope: int, start: int, intercept: int) -> int =
  slope * start + intercept;

fn prep_slot_kind_metric(is_sample: int, has_moment_part: int) -> int =
  is_sample != 0 ? 1 : (has_moment_part != 0 ? 2 : 3);

fn prep_any_reduction(closed_red: int, moment_red: int) -> int =
  (closed_red != 0 || moment_red != 0) ? 1 : 0;

fn prep_direct_values(outputs_len: int, remaining_len: int) -> int =
  (outputs_len == 0 && remaining_len == 0) ? 1 : 0;

fn prep_elim_add(eliminated: int, node_len: int) -> int =
  eliminated + node_len;

fn evo_alg_graph_prep(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? prep_has_fold_demand(a) :
  (op == 1 ? prep_has_fold_slot(a) :
  (op == 2 ? prep_stride_val(a, b, c) :
  (op == 3 ? prep_origin_val(a, b, c) :
  (op == 4 ? prep_slot_kind_metric(a, b) :
  (op == 5 ? prep_any_reduction(a, b) :
  (op == 6 ? prep_direct_values(a, b) :
  prep_elim_add(a, b))))))));
