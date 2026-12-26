fn arr_bytes_step(prev_bytes: int, min_eq: int, wire_len: int, limit: int) -> int =
  (prev_bytes + (min_eq == 3 ? (wire_len + 2) : wire_len)) >= limit
    ? (prev_bytes + (min_eq == 3 ? (wire_len + 2) : wire_len))
    : (prev_bytes + (min_eq == 3 ? (wire_len + 2) : wire_len));

fn diff_range_merge(has_last: int, last_end: int, i: int, last_rm: int) -> int =
  (has_last != 0 && last_end == i) ? (last_rm + 1) : 1;

fn delta_edge_mode(lo: int, a: int, b: int, suffix: int) -> int =
  (lo == a && lo == b) ? 0 :
  ((a >= suffix && b >= suffix && (a - suffix) == (b - suffix) && (a - suffix) > lo) ? 2 : 1);

fn sparse_wins(sparse_len: int, sparse_bytes: int, lower: int, full_one_bytes: int) -> int =
  (sparse_len > 1 && (sparse_bytes < lower || sparse_bytes < full_one_bytes)) ? 1 : 0;

fn patch_vs_full(cost: int, full_bytes: int) -> int =
  cost < full_bytes ? 1 : 0;

fn edit_hdr_ok(exact_ok: int, len_match: int, is_arr: int, edits_len: int) -> int =
  (exact_ok != 0 && len_match != 0 && is_arr != 0 && edits_len > 0) ? 1 : 0;

fn edit_tuple_ok(at: int, remove: int, base_len: int, first: int, prev_end: int, insert_len: int) -> int =
  (at <= base_len && remove <= (base_len - at)
   && (first != 0 || at > prev_end)
   && (remove > 0 || insert_len > 0)) ? 1 : 0;

fn edit_produced_next(produced: int, at: int, prev_end: int, insert_len: int) -> int =
  at >= prev_end ? (produced + (at - prev_end) + insert_len) : 0;

fn edit_final_len(produced: int, base_len: int, end: int) -> int =
  base_len >= end ? (produced + (base_len - end)) : 0;

fn evo_seq_delta_plan(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? arr_bytes_step(a, b, c, d) :
  (op == 1 ? diff_range_merge(a, b, c, d) :
  (op == 2 ? delta_edge_mode(a, b, c, d) :
  (op == 3 ? sparse_wins(a, b, c, d) :
  (op == 4 ? patch_vs_full(a, b) :
  (op == 5 ? edit_hdr_ok(a, b, c, d) :
  (op == 6 ? edit_tuple_ok(a, b, c, d, e, f) :
  (op == 7 ? edit_produced_next(a, b, c, d) :
  edit_final_len(a, b, c)))))))));
