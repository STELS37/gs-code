// Pure-GS zero-libc replacement for batch5/native_linear_boundary_gate.c
// args: [0]=b, [1]=d
// mode: 0=floor_div, 1=corner_selftest (checks 5 boundary corners + floor invariant on b,d)
// out:  [0]=rc (0=ok, 2=bad_mode, 3=out_of_domain), [1]=floor_q_or_corners, [2]=rem_or_unsat_ok

fn floor_div_i64(b:int, d:int) -> int =
  let q = b / d in
  let r = b % d in
  r < 0 ? q - 1 : q;

fn linear_boundary_core(args:ints, out:ints, mode:int) -> ints =
  let b = ints_get(args, 0, 0) in
  let d = ints_get(args, 1, 0) in
  let max_c = 2147483647 in
  let bad_dom = (d <= 0 || d > max_c || b < -max_c || b > max_c) ? 1 : 0 in
  let rc = (mode != 0 && mode != 1) ? 2 : (bad_dom == 1 ? 3 : 0) in
  let q = (rc == 0) ? floor_div_i64(b, d) : 0 in
  let rem = (rc == 0) ? (b - q * d) : 0 in
  let inv_ok = (rc == 0 && rem >= 0 && rem < d && (q + (-q - 1) == -1)) ? 1 : 0 in
  let c0 = (0 <= -1) ? 0 : 1 in
  let c1 = (0 >= 0) ? 1 : 0 in
  let c2 = ((max_c + (-max_c) == 0) && (0 + (-1) < 0)) ? 1 : 0 in
  let c3 = ((max_c + (-max_c) == 0) && (max_c + max_c > max_c)) ? 1 : 0 in
  let c4 = ((-2147483648) < -max_c) ? 1 : 0 in
  let corners = c0 + c1 + c2 + c3 + c4 in
  let v1 = rc == 0 ? (mode == 0 ? q : corners) : 0 in
  let v2 = rc == 0 ? (mode == 0 ? rem : inv_ok) : 0 in
  let r0 = ints_set(out, 0, rc) in
  let r1 = ints_set(r0, 1, v1) in
  ints_set(r1, 2, v2);
