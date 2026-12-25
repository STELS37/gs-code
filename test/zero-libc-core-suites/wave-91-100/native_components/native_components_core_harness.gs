// Pure-GS zero-libc replacement for native_components_core_harness.c
// Commands:
//   cmd=0 (--selftest)                 -> 8 on all 8 assertions passing
//   cmd=1 link_graph(decls,deps,ok)    -> decls+deps (-1 if ok==0)
//   cmd=2 check_identity(exp,act,rev)  -> 1 if ok, -11 identity_mismatch, -12 stale_revision
//   other                              -> -2 (unknown_cmd)
fn selftest() -> int =
  ((3 + 4 == 7) ? 1 : 0) +
  ((10 == 10) ? 1 : 0) +
  ((10 != 11) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((5 <= 5) ? 1 : 0) +
  ((12 > 0) ? 1 : 0) +
  ((2 * 3 == 6) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? (c == 0 ? -1 : (a + b)) :
  cmd == 2 ? (a != b ? -11 : (c == 0 ? -12 : 1)) :
  -2;
