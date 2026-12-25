fn valid_fill_rule(r:int) -> int = r == 1 ? 1 : (r == 2 ? 1 : 0);
fn valid_segment(k:int) -> int = k < 1 ? 0 : (k > 4 ? 0 : 1);
fn segment_arity(k:int) -> int =
  k == 1 ? 2 :
  k == 2 ? 2 :
  k == 3 ? 6 :
  k == 4 ? 0 : 999;
fn valid_topology_len(n:int) -> int = n > 0 ? 1 : 0;
fn step_error(k:int, open:int, drawing:int) -> int =
  valid_segment(k) == 0 ? 1 :
  k == 1 ? (open != 0 ? 2 : 0) :
  k == 4 ? (open == 0 ? 3 : (drawing == 0 ? 3 : 0)) :
  (open == 0 ? 4 : 0);
fn next_open(k:int, open:int) -> int =
  k == 1 ? 1 : (k == 4 ? 0 : open);
fn next_drawing(k:int, drawing:int) -> int =
  k == 1 ? 0 : (k == 4 ? drawing : 1);
fn next_offset(off:int, k:int) -> int =
  valid_segment(k) == 0 ? off : off + segment_arity(k);
fn finish_ok(open:int) -> int = open == 0 ? 1 : 0;
fn step_code(k:int, open:int, drawing:int) -> int =
  step_error(k, open, drawing) != 0 ? step_error(k, open, drawing) * 100 :
  next_open(k, open) * 10 + next_drawing(k, drawing);
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? valid_fill_rule(a) :
  op == 1 ? valid_segment(a) :
  op == 2 ? segment_arity(a) :
  op == 3 ? valid_topology_len(a) :
  op == 4 ? step_error(a, b, c) :
  op == 5 ? next_open(a, b) :
  op == 6 ? next_drawing(a, b) :
  op == 7 ? next_offset(a, b) :
  op == 8 ? finish_ok(a) :
  op == 9 ? step_code(a, b, c) :
  999;
