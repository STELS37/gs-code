fn sel_bsearch_step(lo: int, hi: int, mid: int, value: int, target: int) -> int =
  value < target ? (((mid + 1) * 10000) + hi) : ((lo * 10000) + mid);

fn sel_iter_mono(value: int, previous: int, records: int) -> int =
  (value > previous && value <= records) ? value : 0;

fn sel_iter_end(offset: int, size: int, page: int, cells: int) -> int =
  (offset + size) < ((page + 1) * cells) ? (offset + size) : ((page + 1) * cells);

fn sel_proj_ok(proj_rec: int, records: int, groups: int, dir_objects: int, ext_vals: int, val_count: int) -> int =
  (proj_rec == records && groups == dir_objects && ext_vals == val_count) ? 1 : 0;

fn sel_remember_bytes(is_str: int, key_len: int) -> int =
  (is_str != 0 ? (key_len * 2) : 8) <= 2048
    ? ((is_str != 0 ? (key_len * 2) : 8) + 160) : 0;

fn sel_remember_action(has_key: int, cache_size: int, cap: int) -> int =
  has_key != 0 ? 1 : (cache_size == cap ? 3 : 2);

fn sel_get_many_mode(closed: int, keys_len: int) -> int =
  closed != 0 ? 0 : (keys_len < 8 ? 1 : 2);

fn sel_get_many_route(is_undef: int, has_cached: int, has_pending: int) -> int =
  is_undef != 0 ? 0 : (has_cached != 0 ? 1 : (has_pending != 0 ? 2 : 3));

fn sel_domain_ok(valid_domain: int) -> int =
  valid_domain != 0 ? 1 : 0;

fn cli_shared_sel_reader(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? sel_bsearch_step(a, b, c, d, e) :
  (op == 1 ? sel_iter_mono(a, b, c) :
  (op == 2 ? sel_iter_end(a, b, c, d) :
  (op == 3 ? sel_proj_ok(a, b, c, d, e, f) :
  (op == 4 ? sel_remember_bytes(a, b) :
  (op == 5 ? sel_remember_action(a, b, c) :
  (op == 6 ? sel_get_many_mode(a, b) :
  (op == 7 ? sel_get_many_route(a, b, c) :
  sel_domain_ok(a)))))))));
