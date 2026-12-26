fn decl_include_ok(has_existing: int, key_match: int) -> int =
  (has_existing == 0 || key_match != 0) ? 1 : 0;

fn decl_pool_step(has_entry: int, name_match: int, pool_size: int) -> int =
  (has_entry != 0 && name_match != 0) ? 1 :
  (pool_size >= 128 ? 3 : 2);

fn decl_template_step(has_known: int, templates_size: int) -> int =
  has_known != 0 ? 1 : (templates_size >= 64 ? 3 : 2);

fn decl_exec_step(has_exec: int, execs_size: int) -> int =
  has_exec != 0 ? 1 : (execs_size >= 8 ? 3 : 2);

fn cap_type_ok(cap_kind: int, is_obj: int, is_bool: int, is_big: int) -> int =
  cap_kind == 0 ? (is_obj != 0 ? 1 : 0) :
  (cap_kind == 1 ? (is_bool != 0 ? 1 : 0) :
  (cap_kind == 2 ? (is_big != 0 ? 1 : 0) : 0));

fn extent_complete(active: int, length: int) -> int =
  active == length ? 1 : 0;

fn cell_param_cnt(guarded: int, capture_len: int) -> int =
  3 + (guarded != 0 ? 1 : 0) + capture_len;

fn ints_get_mode(is_get: int, in_local: int, present_false: int) -> int =
  (is_get != 0 && in_local != 0) ? (present_false != 0 ? 2 : 1) : 0;

fn local_cells_cnt(scalar_cap_cnt: int, is_map: int) -> int =
  scalar_cap_cnt + (is_map == 0 ? 1 : 0);

fn evo_dense_fusion_decl(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? decl_include_ok(a, b) :
  (op == 1 ? decl_pool_step(a, b, c) :
  (op == 2 ? decl_template_step(a, b) :
  (op == 3 ? decl_exec_step(a, b) :
  (op == 4 ? cap_type_ok(a, b, c, d) :
  (op == 5 ? extent_complete(a, b) :
  (op == 6 ? cell_param_cnt(a, b) :
  (op == 7 ? ints_get_mode(a, b, c) :
  local_cells_cnt(a, b)))))))));
