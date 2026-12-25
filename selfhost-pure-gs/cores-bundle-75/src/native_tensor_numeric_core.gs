fn check_view_compat(is_view_a:int, is_view_b:int, elem_a:int, elem_b:int) -> int =
  (is_view_a == 1) ? ((is_view_b == 1) ? ((elem_a >= 1) ? ((elem_a == elem_b) ? 1 : 0) : 0) : 0) : 0;

fn check_slice_bounds(a_start:int, b_start:int, count:int, a_len:int, b_len:int) -> int =
  ((a_start + count) <= a_len) ? (((b_start + count) <= b_len) ? 1 : 0) : 0;

fn same_slice_fast(same_ref:int, a_start:int, b_start:int) -> int =
  (same_ref == 1) ? ((a_start == b_start) ? 1 : 0) : 0;

fn slice_byte_offset(base_off:int, start:int, width:int) -> int =
  base_off + (start * width);

fn slice_byte_count(count:int, width:int) -> int =
  count * width;

fn encode_kind(is_neg_zero:int, is_nan:int, is_pos_inf:int, is_neg_inf:int) -> int =
  (is_neg_zero == 1) ? 1 :
  (is_nan == 1) ? 2 :
  (is_pos_inf == 1) ? 3 :
  (is_neg_inf == 1) ? 4 : 0;

fn valid_special_tag(tag_id:int) -> int =
  (tag_id >= 1) ? ((tag_id <= 5) ? 1 : 0) : 0;

fn decode_tag_ok(is_num:int, tag_id:int) -> int =
  (is_num == 1) ? 1 : valid_special_tag(tag_id);

fn score_is_masked(j:int, count:int) -> int =
  (j >= count) ? 1 : 0;

fn linear_index(row:int, stride:int, col:int) -> int =
  (row * stride) + col;

fn join_fast_single(parts_len:int) -> int =
  (parts_len == 1) ? 1 : 0;

fn parts_adjacent(is_f32:int, same_buf:int, part_off:int, expected_off:int) -> int =
  (is_f32 == 1) ? ((same_buf == 1) ? ((part_off == expected_off) ? 1 : 0) : 0) : 0;

fn next_offset(offset:int, byte_len:int) -> int =
  offset + byte_len;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? check_view_compat(a, b, c, d) :
  (mode == 1) ? check_slice_bounds(a, b, c, d, e) :
  (mode == 2) ? same_slice_fast(a, b, c) :
  (mode == 3) ? slice_byte_offset(a, b, c) :
  (mode == 4) ? slice_byte_count(a, b) :
  (mode == 5) ? encode_kind(a, b, c, d) :
  (mode == 6) ? valid_special_tag(a) :
  (mode == 7) ? decode_tag_ok(a, b) :
  (mode == 8) ? score_is_masked(a, b) :
  (mode == 9) ? linear_index(a, b, c) :
  (mode == 10) ? join_fast_single(a) :
  (mode == 11) ? parts_adjacent(a, b, c, d) :
  (mode == 12) ? next_offset(a, b) : 0;
