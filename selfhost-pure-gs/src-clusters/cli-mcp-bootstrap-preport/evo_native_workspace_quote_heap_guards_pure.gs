fn quote_need_bytes(used: int, req_bytes: int, budget: int) -> int =
  (used + req_bytes) > budget ? ((used + req_bytes) - budget) : 0;

fn quote_release_bytes(atomic: int, entry_bytes: int, remaining: int) -> int =
  atomic == 1 ? entry_bytes : (entry_bytes < remaining ? entry_bytes : remaining);

fn reserve_decision(feasible: int, evicted_ns: int, max_allowed_ns: int) -> int =
  feasible == 0 ? 0 : (evicted_ns > max_allowed_ns ? 1 : 2);

fn shrink_valid(closed: int, new_bytes: int, extent: int) -> int =
  (closed == 0 && new_bytes <= extent) ? 1 : 0;

fn post_trim_admit(used: int, budget: int) -> int =
  used <= budget ? 1 : 0;

fn heap_less(pri_a: int, pri_b: int, order_a: int, order_b: int) -> int =
  (pri_a < pri_b || (pri_a == pri_b && order_a < order_b)) ? 1 : 0;

fn heap_parent_idx(i: int) -> int =
  i > 0 ? ((i - 1) / 2) : 0;

fn heap_left_child_valid(i: int, heap_len: int) -> int =
  ((i * 2) + 1) < heap_len ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int) -> int =
  op == 0 ? 31901 :
  op == 1 ? quote_need_bytes(a, b, c) :
  op == 2 ? quote_release_bytes(a, b, c) :
  op == 3 ? reserve_decision(a, b, c) :
  op == 4 ? shrink_valid(a, b, c) :
  op == 5 ? post_trim_admit(a, b) :
  op == 6 ? heap_less(a, b, c, d) :
  op == 7 ? heap_parent_idx(a) :
  op == 8 ? heap_left_child_valid(a, b) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d);
