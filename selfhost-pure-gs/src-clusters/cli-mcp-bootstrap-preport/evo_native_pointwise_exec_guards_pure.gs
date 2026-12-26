fn pw_cell_limit_ok(cells_next: int, reserve_ok: int) -> int =
  (cells_next <= 4096 && ((cells_next % 32) != 1 || reserve_ok != 0)) ? 1 : 0;

fn pw_cell_route(is_input: int, cached: int, i_ge_active: int, is_map: int) -> int =
  is_input != 0 ? 1 : (cached != 0 ? 2 : (i_ge_active != 0 ? 3 : (is_map != 0 ? 4 : 5)));

fn pw_sched_worth_it(scheduled: int) -> int =
  scheduled >= 64 ? 1 : 0;

fn pw_dense_cut_ok(output_cells: int, scheduled: int) -> int =
  (output_cells <= 4096 && output_cells * 4 <= scheduled) ? 1 : 0;

fn pw_updates_cut_ok(updates: int, scheduled: int) -> int =
  (updates * 4 <= scheduled) ? 1 : 0;

fn pw_stage_active_extent(count: int, length: int) -> int =
  count <= 0 ? 0 : (count < length ? count : length);

fn pw_visit_skip(is_obj: int, seen: int, visit_false: int, is_seq: int) -> int =
  (is_obj == 0 || seen != 0 || visit_false != 0 || is_seq != 0) ? 1 : 0;

fn pw_visit_scalar_elem_skip(elem_kind: int) -> int =
  (elem_kind == 1 || elem_kind == 2 || elem_kind == 3) ? 1 : 0;

fn evo_pointwise_exec(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? pw_cell_limit_ok(a, b) :
  (op == 1 ? pw_cell_route(a, b, c, d) :
  (op == 2 ? pw_sched_worth_it(a) :
  (op == 3 ? pw_dense_cut_ok(a, b) :
  (op == 4 ? pw_updates_cut_ok(a, b) :
  (op == 5 ? pw_stage_active_extent(a, b) :
  (op == 6 ? pw_visit_skip(a, b, c, d) :
  pw_visit_scalar_elem_skip(a))))))));
