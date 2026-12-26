fn prog_anchor_ok(module_anchor: int, has_genesis: int, recovered: int, layout_sem_eq: int) -> int =
  (module_anchor == 0 || (has_genesis != 0 && (recovered != 0 || layout_sem_eq != 0))) ? 1 : 0;

fn prog_fn_loc_ok(is_safe_int: int, ordinal: int, start: int, count: int) -> int =
  (is_safe_int != 0 && ordinal >= start && ordinal < start + count) ? 1 : 0;

fn prog_has_parent(revision: int) -> int =
  revision > 0 ? 1 : 0;

fn prog_obj_loc_cache_hit(has_last: int, ordinal: int, start: int, count: int) -> int =
  (has_last != 0 && ordinal >= start && ordinal < start + count) ? 1 : 0;

fn prog_obj_loc_ok(has_row: int, ordinal: int, row_start: int) -> int =
  (has_row != 0 && ordinal >= row_start) ? 1 : 0;

fn prog_pack_header_ok(has_payload: int, has_row: int, root_eq: int, sem_eq: int, receipt_eq: int, objs_is_arr: int, len_eq: int) -> int =
  (has_payload != 0 && has_row != 0 && root_eq != 0 && sem_eq != 0 && receipt_eq != 0 && objs_is_arr != 0 && len_eq != 0) ? 1 : 0;

fn prog_pack_chunk_size(uses_shared: int) -> int =
  uses_shared != 0 ? 65536 : 1024;

fn prog_pack_item_ok(pos_eq: int, has_fn_name: int, is_fn_kind: int, fn_name_eq: int) -> int =
  (pos_eq != 0 && (has_fn_name == 0 || (is_fn_kind != 0 && fn_name_eq != 0))) ? 1 : 0;

fn cli_prog_row_pack(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? prog_anchor_ok(a, b, c, d) :
  (op == 1 ? prog_fn_loc_ok(a, b, c, d) :
  (op == 2 ? prog_has_parent(a) :
  (op == 3 ? prog_obj_loc_cache_hit(a, b, c, d) :
  (op == 4 ? prog_obj_loc_ok(a, b, c) :
  (op == 5 ? prog_pack_header_ok(a, b, c, d, e, f, g) :
  (op == 6 ? prog_pack_chunk_size(a) :
  prog_pack_item_ok(a, b, c, d))))))));
