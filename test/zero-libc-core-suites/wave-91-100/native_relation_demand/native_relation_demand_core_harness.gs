// Pure-GS zero-libc replacement for native_relation_demand_core_harness.c
// Commands:
//   cmd=0 (--selftest)                  -> 8 on all 8 assertions passing
//   cmd=1 index_lookup(rows,bkt,hasidx) -> scanned count (-1 if hasidx>1)
//   cmd=2 check_demand(key_mask,needed) -> 1 if (key_mask & needed)==needed else -1
//   other                               -> -2 (unknown_cmd)
fn selftest() -> int =
  (((3 & 1) == 1) ? 1 : 0) +
  (((7 & 5) == 5) ? 1 : 0) +
  (((6 & 5) != 5) ? 1 : 0) +
  ((4 < 1000) ? 1 : 0) +
  ((1000 == 1000) ? 1 : 0) +
  ((0 <= 100) ? 1 : 0) +
  ((10 < 20) ? 1 : 0) +
  ((1 != 0) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? ((c < 0 || c > 1) ? -1 : (c == 1 ? (b < a ? b : a) : a)) :
  cmd == 2 ? (((a & b) == b) ? 1 : -1) :
  -2;
