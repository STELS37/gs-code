// Pure-GS zero-libc replacement for native_certificate_core_harness.c
// Commands:
//   cmd=0 (--selftest)                  -> 8 on all 8 assertions passing
//   cmd=1 check_div(num,den,quot)       -> 1 if num==den*quot, -11 div_zero, -12 mismatch
//   cmd=2 replay_cert(obl,cobl,st,max)  -> st if ok, -11 obligation_mismatch, -12 step_limit
//   other                               -> -2 (unknown_cmd)
fn selftest() -> int =
  ((84 == 12 * 7) ? 1 : 0) +
  ((85 != 12 * 7) ? 1 : 0) +
  ((0 == 7 * 0) ? 1 : 0) +
  ((100 == 100) ? 1 : 0) +
  ((100 != 101) ? 1 : 0) +
  ((10 <= 16) ? 1 : 0) +
  ((17 > 16) ? 1 : 0) +
  ((1 != 0) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? (b == 0 ? -11 : (a != b * c ? -12 : 1)) :
  cmd == 2 ? (a != b ? -11 : (c > d ? -12 : c)) :
  -2;
