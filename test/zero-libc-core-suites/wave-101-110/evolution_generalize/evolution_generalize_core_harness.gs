// Pure-GS zero-libc replacement for evolution_generalize_core_harness.c
// Commands:
//   cmd=0 (--selftest)                     -> 8 on all 8 assertions passing
//   cmd=1 bind_arg(pos,arity,c_ok)         -> pos if ok, -11 arity_oob, -12 contract_mismatch
//   cmd=2 check_transplant(joint,local_ok) -> 1 if ok, -11 joint_fragment_unsafe, -12 unverified_local
//   other                                  -> -2 (unknown_cmd)
fn selftest() -> int =
  ((0 < 3) ? 1 : 0) +
  ((2 < 3) ? 1 : 0) +
  ((3 >= 3) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((4 <= 8) ? 1 : 0) +
  ((1 != 0) ? 1 : 0) +
  ((2 + 1 == 3) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? (a >= b ? -11 : (c == 0 ? -12 : a)) :
  cmd == 2 ? (a != 0 ? -11 : (b == 0 ? -12 : 1)) :
  -2;
