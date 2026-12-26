fn traverse_is_leaf(flat: int, height: int) -> int =
  (flat == 1 || height == 1) ? 1 : 0;

fn reverse_visit_right(end: int, split: int) -> int =
  end > split ? 1 : 0;

fn reverse_visit_left(start: int, split: int) -> int =
  start < split ? 1 : 0;

fn reverse_right_start(start: int, split: int) -> int =
  start > split ? (start - split) : 0;

fn reverse_left_end(split: int, end: int) -> int =
  split < end ? split : end;

fn word_span_valid(start: int, count: int, offset: int, src_len: int, dst_len: int) -> int =
  (count <= src_len && start <= (src_len - count) && count <= dst_len && offset <= (dst_len - count)) ? 1 : 0;

fn word_span_fast_copy(same_ctor: int, is_i32_or_u32: int, proved_i64: int) -> int =
  (same_ctor == 1 && (is_i32_or_u32 == 1 || proved_i64 == 1)) ? 1 : 0;

fn u32_word_admit(v: int) -> int =
  v <= 4294967295 ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  op == 0 ? 31902 :
  op == 1 ? traverse_is_leaf(a, b) :
  op == 2 ? reverse_visit_right(a, b) :
  op == 3 ? reverse_visit_left(a, b) :
  op == 4 ? reverse_right_start(a, b) :
  op == 5 ? reverse_left_end(a, b) :
  op == 6 ? word_span_valid(a, b, c, d, e) :
  op == 7 ? word_span_fast_copy(a, b, c) :
  op == 8 ? u32_word_admit(a) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e);
