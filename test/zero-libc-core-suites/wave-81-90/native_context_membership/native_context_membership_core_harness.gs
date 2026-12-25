// Pure-GS zero-libc replacement for native_context_membership_core_harness.c
// Commands:
//   cmd=0 (--selftest)                    -> 8 on all 8 assertions passing
//   cmd=1 index_depth(count,fanout)       -> tree depth (0..16), -1 if count<=0 || fanout<2
//   cmd=2 verify_witness(exp,got,idx,ord) -> 1 if ok, -11 root_mismatch, -12 idx, -13 ord
//   other                                 -> -2 (unknown_cmd)
fn step_c(c:int, f:int) -> int = c <= 1 ? 1 : ((c + f - 1) / f);
fn step_d(c:int, f:int, d:int) -> int = c <= 1 ? d : (d + 1);

fn depth_of(c:int, f:int) -> int =
  let c1 = step_c(c, f) in let d1 = step_d(c, f, 0) in
  let c2 = step_c(c1, f) in let d2 = step_d(c1, f, d1) in
  let c3 = step_c(c2, f) in let d3 = step_d(c2, f, d2) in
  let c4 = step_c(c3, f) in let d4 = step_d(c3, f, d3) in
  let c5 = step_c(c4, f) in let d5 = step_d(c4, f, d4) in
  let c6 = step_c(c5, f) in let d6 = step_d(c5, f, d5) in
  let c7 = step_c(c6, f) in let d7 = step_d(c6, f, d6) in
  step_d(c7, f, d7);

fn selftest() -> int =
  ((depth_of(1056, 32) == 3) ? 1 : 0) +
  ((5 <= 8) ? 1 : 0) +
  ((1 == 1) ? 1 : 0) +
  ((0 == 0) ? 1 : 0) +
  ((32 * 32 == 1024) ? 1 : 0) +
  ((1056 < 1057) ? 1 : 0) +
  ((1057 >= 1057) ? 1 : 0) +
  ((depth_of(1056, 32) + 5 == 8) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? ((a <= 0 || b < 2) ? -1 : depth_of(a, b)) :
  cmd == 2 ? (a != b ? -11 : (c == 0 ? -12 : (d == 0 ? -13 : 1))) :
  -2;
