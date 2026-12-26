fn min2(a: int, b: int) -> int = a < b ? a : b;

fn choose_original_flag(economy: int, use_original: int, terms_len: int, parts_len: int) -> int =
  economy == 1 ? (use_original == 1 ? 1 : 0) : (terms_len >= parts_len ? 1 : 0);

fn span_rejection_inc(span_flag: int, moments_size: int, parts_len: int) -> int =
  span_flag == 1 ? (moments_size >= parts_len ? 1 : 0) : 0;

fn span_stats_emit(span_width: int) -> int =
  span_width > 0 ? 1 : 0;

fn economy_direct_add(economy: int, parts_len: int) -> int =
  economy == 1 ? parts_len : 0;

fn repeated_reads_cap(is_basis: int, raw_count: int) -> int =
  is_basis == 1 ? (min2(2, raw_count) > 1 ? 1 : 0) : 0;

fn validation_weakmap_enabled(read_laws: int, demands_len: int) -> int =
  read_laws == 1 ? (demands_len > 1 ? 1 : 0) : 0;

fn span_suffix_needed(offset: int, count: int, node_len: int) -> int =
  offset == 0 ? (count == node_len ? 0 : 1) : 1;

fn same_repair_header_ok(same_ref: int, both_present: int, same_mask: int, same_size: int) -> int =
  same_ref == 1 ? 1 : (both_present == 1 ? (same_mask == 1 ? (same_size == 1 ? 1 : 0) : 0) : 0);

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? choose_original_flag(a1, a2, a3, a4) :
  (op == 2 ? span_rejection_inc(a1, a2, a3) :
  (op == 3 ? span_stats_emit(a1) :
  (op == 4 ? economy_direct_add(a1, a2) :
  (op == 5 ? repeated_reads_cap(a1, a2) :
  (op == 6 ? validation_weakmap_enabled(a1, a2) :
  (op == 7 ? span_suffix_needed(a1, a2, a3) :
  (op == 8 ? same_repair_header_ok(a1, a2, a3, a4) : (0 - 1))))))));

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
