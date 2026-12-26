fn prog_pos_valid(has_pos: int, has_row: int, ordinal: int, start: int, count: int) -> int =
  (has_pos != 0 && has_row != 0 && ordinal < start + count) ? 1 : 0;

fn prog_load_item_route(has_page: int, last_rev_eq: int, rev_le_restored: int, checked: int) -> int =
  has_page != 0 ? 1 : (last_rev_eq != 0 ? 2 : ((rev_le_restored != 0 && checked == 0) ? 3 : 4));

fn prog_page_item_ok(is_arr: int, len_eq_2: int, key_eq: int) -> int =
  (is_arr != 0 && len_eq_2 != 0 && key_eq != 0) ? 1 : 0;

fn prog_prefetch_skip(keys_len: int) -> int =
  keys_len < 2 ? 1 : 0;

fn prog_prefetch_clear(pref_size: int, sel_len: int) -> int =
  (pref_size + sel_len > 2048) ? 1 : 0;

fn prog_obj_verified(has_pos: int, pos_nonneg: int) -> int =
  (has_pos != 0 && pos_nonneg != 0) ? 1 : 0;

fn prog_task_state_route(is_forgotten: int, is_active: int) -> int =
  is_forgotten != 0 ? 1 : (is_active != 0 ? 2 : 3);

fn prog_handoff_state_route(is_forgotten: int, has_accepted: int) -> int =
  is_forgotten != 0 ? 1 : (has_accepted != 0 ? 2 : 3);

fn cli_prog_obj_page(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? prog_pos_valid(a, b, c, d, e) :
  (op == 1 ? prog_load_item_route(a, b, c, d) :
  (op == 2 ? prog_page_item_ok(a, b, c) :
  (op == 3 ? prog_prefetch_skip(a) :
  (op == 4 ? prog_prefetch_clear(a, b) :
  (op == 5 ? prog_obj_verified(a, b) :
  (op == 6 ? prog_task_state_route(a, b) :
  prog_handoff_state_route(a, b))))))));
