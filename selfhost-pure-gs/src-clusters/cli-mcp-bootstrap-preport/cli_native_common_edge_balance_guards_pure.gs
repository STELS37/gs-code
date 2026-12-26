fn edge_shared_skip_len(l_len: int, xo: int, limit: int, matched: int) -> int =
  (l_len >= xo && limit >= matched) ?
    ((l_len - xo) < (limit - matched) ? (l_len - xo) : (limit - matched)) :
  0;

fn edge_expand_left(l_h: int, r_h: int, l_len: int, r_len: int) -> int =
  (l_h != 1 && (r_h == 1 || l_len >= r_len)) ? 1 : 0;

fn edge_expand_right(l_h: int, r_h: int, l_len: int, r_len: int) -> int =
  (r_h != 1 && (l_h == 1 || r_len >= l_len)) ? 1 : 0;

fn edge_leaf_step_len(l_rem: int, r_rem: int, lim_rem: int) -> int =
  (l_rem < r_rem ? l_rem : r_rem) < lim_rem ?
    (l_rem < r_rem ? l_rem : r_rem) :
  lim_rem;

fn share_leaf_geom_ok(node_len: int, values_len: int, block_size: int) -> int =
  (node_len == values_len && node_len <= block_size) ? 1 : 0;

fn share_branch_geom_ok(node_len: int, l_len: int, r_len: int, node_h: int, l_h: int, r_h: int) -> int =
  (node_len == (l_len + r_len) &&
   node_h == (1 + (l_h >= r_h ? l_h : r_h)) &&
   (l_h >= r_h ? (l_h - r_h) : (r_h - l_h)) <= 1) ? 1 : 0;

fn cmp_range_valid(is_a: int, is_b: int, start: int, end: int, other_start: int, a_len: int, b_len: int) -> int =
  (is_a == 1 && is_b == 1 && end >= start && end <= a_len && (other_start + end - start) <= b_len) ? 1 : 0;

fn cmp_range_trivial(same_ref: int, start: int, end: int, other_start: int) -> int =
  ((same_ref == 1 && start == other_start) || start == end) ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32302 :
  op == 1 ? edge_shared_skip_len(a, b, c, d) :
  op == 2 ? edge_expand_left(a, b, c, d) :
  op == 3 ? edge_expand_right(a, b, c, d) :
  op == 4 ? edge_leaf_step_len(a, b, c) :
  op == 5 ? share_leaf_geom_ok(a, b, c) :
  op == 6 ? share_branch_geom_ok(a, b, c, d, e, f) :
  op == 7 ? cmp_range_valid(a, b, c, d, e, f, g) :
  op == 8 ? cmp_range_trivial(a, b, c, d) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
