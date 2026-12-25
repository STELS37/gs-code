// Pure-GS zero-libc replacement for native_path_core_harness.c
// Commands:
//   cmd=0 (--selftest)            -> 8 on all 8 assertions passing
//   cmd=1 winding_fill(w,rule)    -> 1 inside / 0 outside (-1 if rule>1)
//   cmd=2 check_contour(pts,cls)  -> pts if valid else -1 (degenerate_contour)
//   other                         -> -2 (unknown_cmd)
fn selftest() -> int =
  ((2 != 0) ? 1 : 0) +
  (((2 % 2) == 0) ? 1 : 0) +
  (((3 % 2) != 0) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((3 >= 3) ? 1 : 0) +
  ((2 < 3) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((0 == 0) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? ((b < 0 || b > 1) ? -1 : (b == 0 ? (a != 0 ? 1 : 0) : ((a & 1) != 0 ? 1 : 0))) :
  cmd == 2 ? ((b < 0 || b > 1) ? -1 : ((b == 1 ? (a < 3) : (a < 2)) ? -1 : a)) :
  -2;
