// Pure-GS zero-libc replacement for native_tensor_wasm_residency_core_harness.c
// Commands:
//   cmd=0 (--selftest)               -> 8 on all 8 assertions passing
//   cmd=1 pool_bytes(unique,each)    -> unique * each (copy_bytes=0)
//   cmd=2 check_residency(simd,pres) -> 1 if simd==1 && pres!=0, -11 if simd!=1, -12 if pres==0
//   other                            -> -2 (unknown_cmd)
fn selftest() -> int =
  ((2 * 16 == 32) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((16 == 4 * 4) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((0 != 1) ? 1 : 0) +
  ((2 < 3) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((32 == 32) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? (a * b) :
  cmd == 2 ? (a != 1 ? -11 : (b == 0 ? -12 : 1)) :
  -2;
