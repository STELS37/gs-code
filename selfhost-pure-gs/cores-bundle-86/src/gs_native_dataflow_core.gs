fn should_add(seen:int) -> int = seen == 0 ? 1 : 0;
fn should_sift_up(i:int, pr:int, ir:int) -> int = i == 0 ? 0 : (pr <= ir ? 0 : 1);
fn left_child(i:int) -> int = i * 2 + 1;
fn right_child(i:int) -> int = i * 2 + 2;
fn has_left(i:int, n:int) -> int = left_child(i) < n ? 1 : 0;
fn pick_child(i:int, n:int, lr:int, rr:int) -> int =
  right_child(i) < n ? (rr < lr ? right_child(i) : left_child(i)) : left_child(i);
fn should_sift_down(i:int, n:int, last_r:int, child_r:int) -> int =
  has_left(i, n) == 0 ? 0 : (last_r <= child_r ? 0 : 1);
fn next_size_add(n:int, seen:int) -> int = seen != 0 ? n : n + 1;
fn next_size_pop(n:int) -> int = n > 0 ? n - 1 : 0;
fn pop_sift_needed(new_n:int) -> int = new_n > 1 ? 1 : 0;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? should_add(a) :
  op == 1 ? should_sift_up(a, b, c) :
  op == 2 ? left_child(a) :
  op == 3 ? right_child(a) :
  op == 4 ? has_left(a, b) :
  op == 5 ? pick_child(a, b, c, d) :
  op == 6 ? should_sift_down(a, b, c, d) :
  op == 7 ? next_size_add(a, b) :
  op == 8 ? next_size_pop(a) :
  op == 9 ? pop_sift_needed(a) :
  999;
