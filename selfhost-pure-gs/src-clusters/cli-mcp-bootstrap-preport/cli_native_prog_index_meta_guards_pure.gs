fn prog_exec_binding_row_ok(len_eq_2: int, name_nonempty: int, strictly_asc: int, hash_ok: int) -> int =
  (len_eq_2 != 0 && name_nonempty != 0 && strictly_asc != 0 && hash_ok != 0) ? 1 : 0;

fn prog_reused_goal_ok(in_active: int, is_retired: int, is_changed: int, is_bound: int) -> int =
  (in_active != 0 && is_retired == 0 && is_changed == 0 && is_bound == 0) ? 1 : 0;

fn prog_exec_bindings_ok(is_arr: int, rows_ok: int, reused_ordered: int, reused_ok: int, counts_eq: int) -> int =
  (is_arr != 0 && rows_ok != 0 && reused_ordered != 0 && reused_ok != 0 && counts_eq != 0) ? 1 : 0;

fn prog_index_header_ok(has_payload: int, root_ok: int, sem_ok: int, objs_is_arr: int) -> int =
  (has_payload != 0 && root_ok != 0 && sem_ok != 0 && objs_is_arr != 0) ? 1 : 0;

fn prog_index_item_ok(len_eq_2: int, hash_match: int, is_compact: int, is_dup: int, is_fn: int, fn_name_ok: int) -> int =
  (len_eq_2 != 0 && hash_match != 0 && (is_compact != 0 || is_dup == 0) && (is_fn == 0 || fn_name_ok != 0)) ? 1 : 0;

fn prog_meta_header_ok(has_payload: int, rev_eq_rows: int, root_ok: int, sem_ok: int) -> int =
  (has_payload != 0 && rev_eq_rows != 0 && root_ok != 0 && sem_ok != 0) ? 1 : 0;

fn prog_meta_recovery_route(is_preindexed: int, is_shared: int, is_packed: int) -> int =
  is_preindexed != 0 ? 1 : (is_shared != 0 ? 2 : (is_packed != 0 ? 3 : 0));

fn prog_meta_module_anchor(rev_pos: int, is_recovered: int, anchor_true: int, has_layout: int) -> int =
  (rev_pos != 0 && (is_recovered != 0 ? anchor_true != 0 : has_layout != 0)) ? 1 : 0;

fn cli_prog_index_meta(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? prog_exec_binding_row_ok(a, b, c, d) :
  (op == 1 ? prog_reused_goal_ok(a, b, c, d) :
  (op == 2 ? prog_exec_bindings_ok(a, b, c, d, e) :
  (op == 3 ? prog_index_header_ok(a, b, c, d) :
  (op == 4 ? prog_index_item_ok(a, b, c, d, e, f) :
  (op == 5 ? prog_meta_header_ok(a, b, c, d) :
  (op == 6 ? prog_meta_recovery_route(a, b, c) :
  prog_meta_module_anchor(a, b, c, d))))))));
