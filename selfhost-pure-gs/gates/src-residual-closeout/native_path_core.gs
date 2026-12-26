// Pure-GS port of src/native-path.mjs arity and contour topology state machine
// Core ID: 9302
// kind: 0=move, 1=line, 2=cubic, 3=close; state: 0=closed, 1=open_empty, 2=open_drawing
// ABI: mode (0=selftest, 1=arity, 2=transition, 3=core_id, other=11), a, b

fn p_arity(kind:int) -> int =
  kind == 0 ? 2 :
  (kind == 1 ? 2 :
  (kind == 2 ? 6 :
  (kind == 3 ? 0 : -1)));

fn p_step(state:int, kind:int) -> int =
  (kind < 0 || kind > 3) ? -5 :
  (kind == 0 ? (state != 0 ? -2 : 1) :
  (kind == 3 ? (state != 2 ? -3 : 0) :
  (state == 0 ? -4 : 2)));

fn selftest() -> int =
  (p_arity(0) != 2 ? 10 :
  (p_arity(1) != 2 ? 10 :
  (p_arity(2) != 6 ? 10 :
  (p_arity(3) != 0 ? 10 :
  (p_arity(7) != -1 ? 10 :
  (p_step(0, 0) != 1 ? 10 :
  (p_step(1, 0) != -2 ? 10 :
  (p_step(1, 1) != 2 ? 10 :
  (p_step(1, 3) != -3 ? 10 :
  (p_step(2, 3) != 0 ? 10 :
  (p_step(0, 1) != -4 ? 10 :
  (p_step(0, 9) != -5 ? 10 : 0))))))))))));

fn main(mode:int, a:int, b:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? p_arity(a) :
  (mode == 2 ? p_step(a, b) :
  (mode == 3 ? 9302 : 11)));
