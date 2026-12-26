fn cover_full_or_leaf(lo: int, hi: int, node_len: int, node_h: int) -> int =
  ((lo == 0 && hi == node_len) || node_h == 1) ? 1 : 0;

fn cover_right_lo(lo: int, split: int) -> int =
  lo >= split ? (lo - split) : 0;

fn cover_left_hi(hi: int, split: int) -> int =
  hi <= split ? hi : split;

fn cmp_step_span(l_hi: int, l_lo: int, r_hi: int, r_lo: int) -> int =
  (l_hi >= l_lo && r_hi >= r_lo) ?
    ((l_hi - l_lo) <= (r_hi - r_lo) ? (l_hi - l_lo) : (r_hi - r_lo)) :
  0;

fn ordered_use_binary_fallback(is_packed: int, stride: int) -> int =
  (is_packed == 0 || stride > 2) ? 1 : 0;

fn ordered_aligned_end(end: int, stride: int) -> int =
  (end > 0 && stride > 0) ? ((end - 1) - ((end - 1) % stride)) : 0;

fn ordered_leaf_start(offset: int, stride: int) -> int =
  stride > 0 ? ((stride - (offset % stride)) % stride) : 0;

fn ordered_rank_valid(rank: int, count: int) -> int =
  rank <= count ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32502 :
  op == 1 ? cover_full_or_leaf(a, b, c, d) :
  op == 2 ? cover_right_lo(a, b) :
  op == 3 ? cover_left_hi(a, b) :
  op == 4 ? cmp_step_span(a, b, c, d) :
  op == 5 ? ordered_use_binary_fallback(a, b) :
  op == 6 ? ordered_aligned_end(a, b) :
  op == 7 ? ordered_leaf_start(a, b) :
  op == 8 ? ordered_rank_valid(a, b) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
