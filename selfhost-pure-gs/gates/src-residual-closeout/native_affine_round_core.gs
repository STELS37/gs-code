// Pure-GS port of src/native_affine.py rounded(n, d) exact signed half-up division
// Core ID: 9306
// ABI: mode (0=selftest, 1=rounded, 3=core_id, other=11), n, d

fn a_pos(n:int, d:int) -> int =
  n < 0 ? (0 - (((0 - n) + d / 2) / d)) : ((n + d / 2) / d);

fn a_round(n:int, d:int) -> int =
  d == 0 ? -999999 :
  (d < 0 ? a_pos(0 - n, 0 - d) : a_pos(n, d));

fn selftest() -> int =
  (a_round(5, 2) != 3 ? 10 :
  (a_round(-5, 2) != -3 ? 10 :
  (a_round(5, -2) != -3 ? 10 :
  (a_round(-5, -2) != 3 ? 10 :
  (a_round(4, 2) != 2 ? 10 :
  (a_round(0, 5) != 0 ? 10 :
  (a_round(7, 0) != -999999 ? 10 : 0)))))));

fn main(mode:int, n:int, d:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? a_round(n, d) :
  (mode == 3 ? 9306 : 11));
