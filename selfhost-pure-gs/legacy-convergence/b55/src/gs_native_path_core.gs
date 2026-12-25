// Pure-GS deterministic core for src/native-path.mjs
// Batch 55 (legacy-convergence/b55)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn fill_rule_count() -> int = 2;

// segment kind: 0=move, 1=line, 2=cubic, 3=close
fn segment_arity(kind:int) -> int =
  kind == 0 ? 2 :
  kind == 1 ? 2 :
  kind == 2 ? 6 :
  kind == 3 ? 0 :
  0 - 1;

fn coord_point_index(index:int) -> int =
  index < 0 ? (0 - 1) : (index / 2);

// axis: 0=x, 1=y
fn coord_axis(index:int) -> int =
  index < 0 ? (0 - 1) : (index - ((index / 2) * 2));

// contour transition: returns next_state (0=closed, 1=open_empty, 2=open_drawing) or -1 on error
fn contour_step(state:int, kind:int) -> int =
  kind == 0 ? (state == 0 ? 1 : (0 - 1)) :
  kind == 3 ? (state == 2 ? 0 : (0 - 1)) :
  ((kind == 1 || kind == 2) ? ((state == 1 || state == 2) ? 2 : (0 - 1)) : (0 - 1));

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5501 :
  s0 == 1 ? fill_rule_count() :
  s0 == 2 ? segment_arity(s1) :
  s0 == 3 ? coord_point_index(s1) :
  s0 == 4 ? coord_axis(s1) :
  s0 == 5 ? contour_step(s1, s2) :
  0 - 1;
