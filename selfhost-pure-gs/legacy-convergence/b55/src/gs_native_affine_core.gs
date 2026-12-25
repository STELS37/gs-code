// Pure-GS deterministic core for src/native-affine.mjs
// Batch 55 (legacy-convergence/b55)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn unit_scale() -> int = 1024;
fn grid_scale() -> int = 1048576;
fn slot_count() -> int = 6;

fn exact_round(n:int, d:int) -> int =
  d == 0 ? (0 - 1) :
  let nn = d < 0 ? (0 - n) : n in
  let dd = d < 0 ? (0 - d) : d in
  nn < 0 ? (0 - (((0 - nn) + (dd / 2)) / dd)) : ((nn + (dd / 2)) / dd);

fn intersect_other(a_axis:int, a_other:int, b_axis:int, b_other:int, bound:int) -> int =
  let num = a_other * (b_axis - a_axis) + (b_other - a_other) * (bound - a_axis) in
  let den = b_axis - a_axis in
  exact_round(num, den);

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5502 :
  s0 == 1 ? unit_scale() :
  s0 == 2 ? grid_scale() :
  s0 == 3 ? slot_count() :
  s0 == 4 ? exact_round(s1, s2) :
  s0 == 5 ? intersect_other(s1, s2, s3, s4, s5) :
  0 - 1;
