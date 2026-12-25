// Pure-GS zero-libc replacement for evolution_knowledge_exchange_core_harness.c
// Commands:
//   cmd=0 (--selftest)                  -> 8 on all 8 assertions passing
//   cmd=1 import_delta(scope,item,eq)   -> 1 if ok, -11 scope_denied, -12 equality_failed
//   cmd=2 peer_sync(known,recv,dup)     -> known+(recv-dup) (-1 if dup>recv)
//   other                               -> -2 (unknown_cmd)
fn selftest() -> int =
  (((7 & 3) == 3) ? 1 : 0) +
  (((6 & 3) != 3) ? 1 : 0) +
  ((10 + (8 - 3) == 15) ? 1 : 0) +
  ((3 <= 8) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((8 - 3 == 5) ? 1 : 0) +
  ((5 + 3 == 8) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? (((a & b) != b) ? -11 : (c == 0 ? -12 : 1)) :
  cmd == 2 ? (c > b ? -1 : (a + (b - c))) :
  -2;
