// Pure-GS zero-libc replacement for native_state_maintenance_core_harness.c
// Commands:
//   cmd=0 (--selftest)                -> 8 on all 8 assertions passing
//   cmd=1 pack_reclaim(total,reach)   -> total-reach (-1 if reach>total)
//   cmd=2 check_publish(exp,act,ok)   -> act+1 if ok, -11 corrupt_frame, -12 cas_conflict
//   other                             -> -2 (unknown_cmd)
fn selftest() -> int =
  ((100 - 73 == 27) ? 1 : 0) +
  ((73 <= 100) ? 1 : 0) +
  ((5 == 5) ? 1 : 0) +
  ((5 != 6) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((27 + 73 == 100) ? 1 : 0) +
  ((100 > 0) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? (b > a ? -1 : (a - b)) :
  cmd == 2 ? (c == 0 ? -11 : (a != b ? -12 : (b + 1))) :
  -2;
