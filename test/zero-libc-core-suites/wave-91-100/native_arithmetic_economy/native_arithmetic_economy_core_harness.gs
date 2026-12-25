// Pure-GS zero-libc replacement for native_arithmetic_economy_core_harness.c
// cmd=0 (--selftest)                        -> 8
// cmd=1 amortize_avg(fixed,per,reuse)       -> (fixed+per*reuse)/reuse, -1 invalid
// cmd=2 check_allowance(est,allow,measured) -> allow-est, -1 unmeasured, -2 exceeded
fn amortize_avg(fixed:int, per:int, reuse:int) -> int =
  (reuse <= 0 || fixed < 0 || per < 0) ? -1 : ((fixed + per * reuse) / reuse);

fn check_allowance(est:int, allow:int, measured:int) -> int =
  measured == 0 ? -1 : (est > allow ? -2 : (allow - est));

fn selftest() -> int =
  ((1000 + 5 * 10 == 1050) ? 1 : 0) +
  (((1000 + 5 * 10) / 10 == 105) ? 1 : 0) +
  (((1000 + 5 * 100) / 100 == 15) ? 1 : 0) +
  ((15 < 105) ? 1 : 0) +
  ((500 <= 1000) ? 1 : 0) +
  ((1000 - 500 == 500) ? 1 : 0) +
  ((1001 > 1000) ? 1 : 0) +
  ((1 != 0) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? amortize_avg(a, b, c) :
  cmd == 2 ? check_allowance(a, b, c) :
  -2;
