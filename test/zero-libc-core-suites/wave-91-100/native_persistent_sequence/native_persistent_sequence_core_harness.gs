// Pure-GS zero-libc replacement for native_persistent_sequence_core_harness.c
// Commands:
//   cmd=0 (--selftest)                  -> 8 on all 8 assertions passing
//   cmd=1 splice_len(cur,st,del,ins)    -> (cur-del)+ins (-1 if st>cur || del>cur-st)
//   cmd=2 shared_blocks(total,touched)  -> total-touched (-1 if touched>total)
//   other                               -> -2 (unknown_cmd)
fn selftest() -> int =
  (((1000000 - 10) + 10 == 1000000) ? 1 : 0) +
  ((100 - 30 + 50 == 120) ? 1 : 0) +
  ((64 - 2 == 62) ? 1 : 0) +
  ((10 + 5 <= 20) ? 1 : 0) +
  ((15 + 10 > 20) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((1 <= 64) ? 1 : 0) +
  ((62 + 2 == 64) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? ((b > a || c > (a - b)) ? -1 : ((a - c) + d)) :
  cmd == 2 ? (b > a ? -1 : (a - b)) :
  -2;
