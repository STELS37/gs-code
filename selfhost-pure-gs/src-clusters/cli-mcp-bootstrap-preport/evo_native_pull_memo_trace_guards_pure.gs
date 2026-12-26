fn pull_index_valid(is_safe_int: int, index: int) -> int =
  (is_safe_int == 1 && index < 4294967295) ? 1 : 0;

fn pull_cache_hit_is_row(has_cached: int, has_scratch: int, cached_row_eq: int) -> int =
  (has_cached == 1 && (has_scratch == 0 || cached_row_eq == 0)) ? 0 : 1;

fn pull_forward_eligible(has_scratch: int, cap: int, bytes: int) -> int =
  (has_scratch == 1 && cap >= bytes && (cap - bytes) >= 256) ? 1 : 0;

fn pull_trace_needed(admit: int, forward: int, retain_ev: int) -> int =
  ((admit == 1 || forward == 1) && retain_ev == 1) ? 1 : 0;

fn pull_memo_entry_size(val_bytes: int, trace_bytes: int) -> int =
  128 + val_bytes + trace_bytes;

fn pull_scratch_fit(size: int, cap: int, bytes: int) -> int =
  (cap >= bytes && size <= (cap - bytes)) ? 1 : 0;

fn pull_prep_eligible(res_ok: int, reqs_len: int, is_candidate: int, is_total: int) -> int =
  (res_ok == 1 && reqs_len == 0 && is_candidate == 1 && is_total == 1) ? 1 : 0;

fn pull_shared_hit_diff_consumer(known_consumer: int, consumer: int) -> int =
  known_consumer != consumer ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32801 :
  op == 1 ? pull_index_valid(a, b) :
  op == 2 ? pull_cache_hit_is_row(a, b, c) :
  op == 3 ? pull_forward_eligible(a, b, c) :
  op == 4 ? pull_trace_needed(a, b, c) :
  op == 5 ? pull_memo_entry_size(a, b) :
  op == 6 ? pull_scratch_fit(a, b, c) :
  op == 7 ? pull_prep_eligible(a, b, c, d) :
  op == 8 ? pull_shared_hit_diff_consumer(a, b) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
