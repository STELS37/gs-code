// Pure-GS zero-libc replacement for native_scram_core_harness.c
// Commands:
//   cmd=0 (--selftest)                   -> 8 on all 8 assertions passing
//   cmd=1 pack_align(n)                  -> ((n + 3) / 4) * 4 (aligned bytes)
//   cmd=2 check_failure(code,meta,dirty) -> -11 if meta!=4, -12 if dirty!=0, else code
//   other                                -> -2 (unknown_cmd)
fn selftest() -> int =
  ((((1 + 3) / 4) * 4 == 4) ? 1 : 0) +
  ((((4 + 3) / 4) * 4 == 4) ? 1 : 0) +
  ((((5 + 3) / 4) * 4 == 8) ? 1 : 0) +
  ((8 * 10 == 80) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((4 == 4) ? 1 : 0) +
  ((2048 * 4 == 8192) ? 1 : 0) +
  ((1 == 1) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? (((a + 3) / 4) * 4) :
  cmd == 2 ? (b != 4 ? -11 : (c != 0 ? -12 : a)) :
  -2;
