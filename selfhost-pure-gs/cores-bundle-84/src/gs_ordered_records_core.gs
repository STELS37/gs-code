fn ord_before(ak:int, ao:int, bk:int, bo:int) -> int =
  ak < bk ? 1 : (ak == bk ? (ao < bo ? 1 : 0) : 0);

fn ord_left_child(i:int) -> int = 2 * i + 1;

fn ord_right_child(i:int) -> int = 2 * i + 2;

fn ord_has_left(i:int, n:int) -> int = 2 * i + 1 < n ? 1 : 0;

fn ord_has_right(i:int, n:int) -> int = 2 * i + 2 < n ? 1 : 0;

fn ord_pick_smaller_child(i:int, n:int, lk:int, lo:int, rk:int, ro:int) -> int =
  2 * i + 1 >= n ? n :
  (2 * i + 2 < n ? (ord_before(rk, ro, lk, lo) == 1 ? 2 * i + 2 : 2 * i + 1) : 2 * i + 1);

fn ord_should_swap_sift(ck:int, co:int, pk:int, po:int) -> int =
  ord_before(ck, co, pk, po);

fn ord_should_skip_empty_run(run_len:int) -> int =
  run_len == 0 ? 1 : 0;

fn ord_is_duplicate_key(result_len:int, last_key:int, cur_key:int) -> int =
  result_len > 0 ? (last_key == cur_key ? 1 : 0) : 0;

fn ord_duplicate_action(result_len:int, last_key:int, cur_key:int, has_combine:int) -> int =
  result_len > 0 ? (last_key == cur_key ? (has_combine != 0 ? 1 : 2) : 0) : 0;

fn ord_is_run_exhausted(next_idx:int, run_len:int) -> int =
  next_idx >= run_len ? 1 : 0;

fn ord_is_order_valid(next_key:int, cur_key:int) -> int =
  next_key >= cur_key ? 1 : 0;

fn ord_heap_pop_empty(heap_len:int) -> int =
  heap_len <= 1 ? 1 : 0;

fn ord_next_cursor_action(next_idx:int, run_len:int, cur_key:int, next_key:int, heap_len:int) -> int =
  next_idx >= run_len ? (heap_len <= 1 ? 0 : 1) :
  (next_key < cur_key ? 3 : 2);

fn ord_is_parent_of(p:int, i:int) -> int =
  i > 0 ? (2 * p + 1 == i ? 1 : (2 * p + 2 == i ? 1 : 0)) : 0;

fn ord_classify_merge_step(result_len:int, last_key:int, cur_key:int, has_combine:int, next_idx:int, run_len:int, next_key:int, heap_len:int) -> int =
  let d = ord_duplicate_action(result_len, last_key, cur_key, has_combine) in
  d == 2 ? 20 : d * 10 + ord_next_cursor_action(next_idx, run_len, cur_key, next_key, heap_len);

fn dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  s0 == 0 ? ord_before(s1, s2, s3, s4) :
  s0 == 1 ? ord_left_child(s1) :
  s0 == 2 ? ord_right_child(s1) :
  s0 == 3 ? ord_has_left(s1, s2) :
  s0 == 4 ? ord_has_right(s1, s2) :
  s0 == 5 ? ord_pick_smaller_child(s1, s2, s3, s4, s5, s6) :
  s0 == 6 ? ord_should_swap_sift(s1, s2, s3, s4) :
  s0 == 7 ? ord_should_skip_empty_run(s1) :
  s0 == 8 ? ord_is_duplicate_key(s1, s2, s3) :
  s0 == 9 ? ord_duplicate_action(s1, s2, s3, s4) :
  s0 == 10 ? ord_is_run_exhausted(s1, s2) :
  s0 == 11 ? ord_is_order_valid(s1, s2) :
  s0 == 12 ? ord_heap_pop_empty(s1) :
  s0 == 13 ? ord_next_cursor_action(s1, s2, s3, s4, s5) :
  s0 == 14 ? ord_is_parent_of(s1, s2) :
  s0 == 15 ? ord_classify_merge_step(s1, s2, s3, s4, s5, s6, s7, s8) :
  -1;
