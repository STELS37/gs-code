fn mcp_tag() -> int = 30402;

fn arena_gap_better(gap_w: int, gap_off: int, best_w: int, best_off: int) -> int =
  (gap_w < best_w || (gap_w == best_w && gap_off < best_off)) ? 1 : 0;

fn arena_coalesce_left(prev_off: int, prev_words: int, gap_off: int) -> int =
  (prev_off + prev_words) == gap_off ? 1 : 0;

fn arena_coalesce_right(gap_off: int, gap_words: int, next_off: int) -> int =
  (gap_off + gap_words) == next_off ? 1 : 0;

fn arena_tail_trim(tail_off: int, tail_words: int, end_off: int) -> int =
  (tail_off + tail_words) == end_off ? 1 : 0;

fn parallel_moves_valid(unique_dsts: int, count: int, dst_is_scratch: int, src_is_scratch: int) -> int =
  (unique_dsts == count && dst_is_scratch == 0 && src_is_scratch == 0) ? 1 : 0;

fn recipe_valid(json_len: int, width: int, interp_is_signed: int) -> int =
  (json_len <= 4096 && (width == 32 || (width == 64 && interp_is_signed != 0))) ? 1 : 0;

fn fragment_graph_size_ok(json_len: int) -> int =
  json_len <= 65536 ? 1 : 0;

fn fragment_graph_bounds_ok(nodes_len: int, roots_len: int) -> int =
  (nodes_len >= 1 && nodes_len <= 2048 && roots_len >= 1 && roots_len <= 128) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? mcp_tag() :
  op == 1 ? arena_gap_better(a, b, c, d) :
  op == 2 ? arena_coalesce_left(a, b, c) :
  op == 3 ? arena_coalesce_right(a, b, c) :
  op == 4 ? arena_tail_trim(a, b, c) :
  op == 5 ? parallel_moves_valid(a, b, c, d) :
  op == 6 ? recipe_valid(a, b, c) :
  op == 7 ? fragment_graph_size_ok(a) :
  op == 8 ? fragment_graph_bounds_ok(a, b) :
  999;
