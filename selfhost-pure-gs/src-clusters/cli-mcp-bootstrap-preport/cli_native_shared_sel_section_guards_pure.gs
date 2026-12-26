fn sel_write_step(stat_size: int, base: int, key_inserted: int, is_external: int, tuple_cnt: int, prev_cnt: int) -> int =
  (stat_size == base && key_inserted != 0)
    ? (is_external != 0 ? (prev_cnt + tuple_cnt) : prev_cnt)
    : 0;

fn sel_values_bytes(count: int, block_bytes: int) -> int =
  block_bytes == 0 ? 0 :
  ((count * 4) + ((count == 0 ? 0 : (((count * 4) + block_bytes - 1) / block_bytes)) * 32));

fn sel_flush_ok(emitted: int, count: int, pages: int, digests_len: int) -> int =
  (emitted == count && (pages * 32) == digests_len) ? 1 : 0;

fn sel_desc_ok(schema_ok: int, records: int, dir_ok: int, val_count: int, val_bytes: int, block_bytes: int) -> int =
  (schema_ok != 0 && records >= 1 && dir_ok != 0 && block_bytes > 0
   && val_bytes == ((val_count * 4) + ((val_count == 0 ? 0 : (((val_count * 4) + block_bytes - 1) / block_bytes)) * 32)))
    ? 1 : 0;

fn sel_tuple_ok(first: int, count: int, offset: int, is_neg_one: int, records: int, val_count: int) -> int =
  (first == 0 || first > records || count == 0 || count > records) ? 0 :
  (is_neg_one != 0 ? ((first + count - 1) <= records ? 1 : 0) :
  (count == 1 ? 1 :
  (count == 2 ? ((offset > first && offset <= records) ? 1 : 0) :
  ((val_count >= count && offset <= (val_count - count)) ? 1 : 0))));

fn sel_meta_ok(meta_rec: int, records: int, meta_vals: int, val_count: int, dom_groups: int, dom_entries: int, dir_objects: int) -> int =
  (meta_rec == records && meta_vals == val_count && dom_groups <= dom_entries && dom_groups == dir_objects) ? 1 : 0;

fn sel_cache_step(closed: int, in_cache: int, cache_size: int, capacity: int) -> int =
  closed != 0 ? 0 :
  (in_cache != 0 ? 1 :
  (cache_size == capacity ? 3 : 2));

fn sel_view_kind(has_tuple: int, is_neg_one: int, size: int) -> int =
  has_tuple == 0 ? 0 :
  (is_neg_one != 0 ? 1 :
  (size == 2 ? 2 : 3));

fn sel_bsearch_page(offset: int, mid: int, cells: int, cur_page: int) -> int =
  cells == 0 ? 0 :
  ((((offset + mid) / cells) * 1000) + (((offset + mid) / cells) != cur_page ? 1 : 0));

fn cli_shared_sel_section(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? sel_write_step(a, b, c, d, e, f) :
  (op == 1 ? sel_values_bytes(a, b) :
  (op == 2 ? sel_flush_ok(a, b, c, d) :
  (op == 3 ? sel_desc_ok(a, b, c, d, e, f) :
  (op == 4 ? sel_tuple_ok(a, b, c, d, e, f) :
  (op == 5 ? sel_meta_ok(a, b, c, d, e, f, g) :
  (op == 6 ? sel_cache_step(a, b, c, d) :
  (op == 7 ? sel_view_kind(a, b, c) :
  sel_bsearch_page(a, b, c, d)))))))));
