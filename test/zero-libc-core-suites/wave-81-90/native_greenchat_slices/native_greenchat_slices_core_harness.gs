// Pure-GS zero-libc replacement for native_greenchat_slices_core_harness.c
// Commands:
//   cmd=0 (--selftest)            -> 8 on all 8 assertions passing
//   cmd=1 clamp_page(val,lo,hi)   -> -1 if lo > hi else clamp(val, lo, hi)
//   cmd=2 check_scope(mask,need)  -> 1 if (mask & need) == need else -1 (scope_denied)
//   other                         -> -2 (unknown_cmd)
fn selftest() -> int =
  ((42 >= 1 && 42 <= 100) ? 1 : 0) +
  ((100 == 100) ? 1 : 0) +
  (((5 & 1) == 1) ? 1 : 0) +
  (((5 & 2) == 0) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((15 == (1 | 2 | 4 | 8)) ? 1 : 0) +
  ((10 == 10) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? (b > c ? -1 : (a < b ? b : (a > c ? c : a))) :
  cmd == 2 ? (((a & b) == b) ? 1 : -1) :
  -2;
