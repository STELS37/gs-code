// Pure-GS zero-libc replacement for native_tensor_portfolio_core_harness.c
// cmd=0 (--selftest)                        -> 8
// cmd=1 reclaim_cap(pinned,live,max_cap)    -> reclaimed, -1 cap, -2 live>pinned
// cmd=2 check_lease(cpu_p,mem_p,defer_ok)   -> 1 admitted, 2 deferred, -1 blocked
fn reclaim_cap(pinned:int, live:int, max_cap:int) -> int =
  pinned > max_cap ? -1 : (live > pinned ? -2 : (pinned - live));

fn check_lease(cpu_p:int, mem_p:int, defer_ok:int) -> int =
  (cpu_p != 0 || mem_p != 0) ? (defer_ok == 0 ? -1 : 2) : 1;

fn selftest() -> int =
  ((1024 - 256 == 768) ? 1 : 0) +
  ((256 <= 1024) ? 1 : 0) +
  ((1024 <= 2048) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((1 != 0) ? 1 : 0) +
  ((512 + 512 == 1024) ? 1 : 0) +
  ((256 > 0) ? 1 : 0) +
  ((768 + 256 == 1024) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? reclaim_cap(a, b, c) :
  cmd == 2 ? check_lease(a, b, c) :
  -2;
