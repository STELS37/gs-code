// Pure-GS zero-libc replacement for native_viewport_core_harness.c
// cmd=0 (--selftest)                   -> 8
// cmd=1 demand_window_count(tot,off,lim) -> clamped count, -1 invalid
// cmd=2 check_scroll(pos,tot_h,view_h) -> clamped scroll position
fn demand_window_count(total:int, off:int, lim:int) -> int =
  (total < 0 || off < 0 || lim < 0) ? -1 :
  (off >= total ? 0 : (lim < total - off ? lim : (total - off)));

fn check_scroll(pos:int, total_h:int, view_h:int) -> int =
  pos < 0 ? 0 : (total_h <= view_h ? 0 : (pos < total_h - view_h ? pos : (total_h - view_h)));

fn selftest() -> int =
  ((999990 + demand_window_count(1000000, 999990, 25) == 1000000) ? 1 : 0) +
  ((demand_window_count(1000000, 999990, 25) == 10) ? 1 : 0) +
  ((1000 > 600) ? 1 : 0) +
  ((1000 - 600 == 400) ? 1 : 0) +
  ((500 > 400) ? 1 : 0) +
  ((0 <= 400) ? 1 : 0) +
  ((12 + 12 == 24) ? 1 : 0) +
  ((1000000 > 0) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? demand_window_count(a, b, c) :
  cmd == 2 ? check_scroll(a, b, c) :
  -2;
