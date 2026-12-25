// Pure-GS decision/validation/bounds/cost kernel extracted from:
//   /srv/projects/gs-code/src/native-tensor-qwen4.mjs (42,264 B, 589 L, io_hits=0)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc static ELF64, seccomp-BPF).
// Keep op in a0 and sub >= 0 in a1; signed/data args live in a2..a15.
// Zero division/modulo/bitwise/recursion for stack101-s3-unblock/gen4 compatibility.

fn q4_config_op(
  sub: int, a2: int, a3: int, a4: int, a5: int, a6: int,
  a7: int, a8: int, a9: int, a10: int, a11: int, a12: int
) -> int =
  sub == 0 ? (a2 > 0 ? 1 : 0) :
  sub == 1 ? (
    a2 == 1 && a3 > 0 && a4 > 0 && a5 > 0 && a6 > 0 &&
    a7 > 0 && a8 > 0 && a9 > 0 && a10 == a6 * a5 &&
    a11 == a8 && a12 == 1 ? 1 : 0
  ) :
  sub == 2 ? (a2 == 1 && a3 > 0 && a3 <= a4 ? 1 : 0) :
  sub == 3 ? (a2 == 1 && a3 >= 0 && a3 < a4 ? 1 : 0) :
  0;

fn q4_bounds_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int) -> int =
  sub == 0 ? (a2 == 1 ? 1 : (a3 != 1 ? 2 : (a4 == 1 && a5 != a6 ? 3 : 0))) :
  sub == 1 ? (a2 > 0 && a3 + a2 <= a4 && a5 == a2 && a6 == 1 ? 1 : 0) :
  sub == 2 ? (a2 == 1 && a3 > 0 && a4 + a3 <= a5 && a6 == 1 ? 1 : 0) :
  sub == 3 ? (a2 >= 0 && a2 < a3 ? 1 : 0) :
  0;

fn q4_batch_op(
  sub: int, a2: int, a3: int, a4: int, a5: int, a6: int,
  a7: int, a8: int, a9: int, a10: int, a11: int, a12: int
) -> int =
  sub == 0 ? (
    a2 > 0 && (a3 == 1 || a3 == 2) && a4 == 1 && a5 == 1 && a6 == 1 && a7 > 0 ? 1 : 0
  ) :
  sub == 1 ? (a2 == 1 && a3 == a4 ? 1 : 0) :
  sub == 2 ? (a2 == 1 && a3 == a4 && a5 == a6 ? 1 : 0) :
  sub == 3 ? (
    a2 == 1 ? 1 :
    (a3 == 1 && a4 == 1 && a5 == a6 && a7 == a8 && a9 == a10 && a11 == 1 && (a9 != 1 || a12 == 1) ? 1 : 0)
  ) :
  0;

fn q4_cost_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (a2 > a3 ? a2 - a3 : 0) :
  sub == 1 ? (a2 > a3 ? (a2 - a3) * a4 : 0) :
  sub == 2 ? (a2 > a3 ? a2 - a3 : 0) :
  sub == 3 ? (a2 == 1 ? a3 : (a2 == 2 ? a4 : 0)) :
  0;

fn q4_route_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (a2 == 1 || a3 == 1 ? 1 : 0) :
  sub == 1 ? (a2 > 0 && a3 > 0 ? 1 : 0) :
  sub == 2 ? (a2 == 0 || a3 < a4 ? 1 : 0) :
  sub == 3 ? (a2 == 1 && a3 == 1 && a4 > 0 ? 1 : 0) :
  0;

fn q4_helper_op(sub: int, a2: int, a3: int) -> int =
  sub == 0 ? a2 - a3 :
  sub == 1 ? 33554432 :
  sub == 2 ? 8192 :
  sub == 3 ? a2 * a3 :
  0;

fn native_tensor_qwen4_core(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? q4_config_op(a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11, a12) :
  op == 2 ? q4_bounds_op(a1, a2, a3, a4, a5, a6) :
  op == 3 ? q4_batch_op(a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11, a12) :
  op == 4 ? q4_cost_op(a1, a2, a3, a4) :
  op == 5 ? q4_route_op(a1, a2, a3, a4) :
  op == 6 ? q4_helper_op(a1, a2, a3) :
  0;
