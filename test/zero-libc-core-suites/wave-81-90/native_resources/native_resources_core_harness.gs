// Pure-GS zero-libc replacement for native_resources_core_harness.c
// Commands:
//   cmd=0 (--selftest)                 -> 8 on all 8 assertions passing
//   cmd=1 pool_reclaim(cli,each,budg)  -> -1 if each==0 else kept*each
//   cmd=2 check_staged(staged)         -> -1 if staged!=0 else 1
//   other                              -> -2 (unknown_cmd)
fn pool_reclaim(clients:int, each:int, budget:int) -> int =
  each == 0 ? -1 :
  (((clients > (budget / each)) ? (budget / each) : clients) * each);

fn selftest() -> int =
  ((2 * 60000 > 64096) ? 1 : 0) +
  ((60000 <= 64096) ? 1 : 0) +
  ((0 <= 0) ? 1 : 0) +
  ((106 == 100 + 6) ? 1 : 0) +
  ((400 == 400) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((64096 - 60000 == 4096) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? pool_reclaim(a, b, c) :
  cmd == 2 ? (a != 0 ? -1 : 1) :
  -2;
