// Pure-GS application composition, affine predicate & capacity kernel extracted from:
//   /srv/projects/gs-code/src/native-application-composition.mjs (29,449 B, 510 L, io_hits=0)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc static ELF64, seccomp-BPF).
// Keep op in a0 and sub >= 0 in a1; signed/data args live in a2..a15.
// Zero division/modulo/bitwise/recursion for stack101-s3-unblock/gen4 compatibility.

fn ac_cmp(op: int, n: int) -> int =
  op == 1 ? (n == 0 ? 1 : 0) :
  op == 2 ? (n != 0 ? 1 : 0) :
  op == 3 ? (n < 0 ? 1 : 0) :
  op == 4 ? (n <= 0 ? 1 : 0) :
  op == 5 ? (n > 0 ? 1 : 0) :
  op == 6 ? (n >= 0 ? 1 : 0) :
  -1;

fn ac_schema_op(sub: int, a2: int, a3: int) -> int =
  sub == 0 ? ac_cmp(a2, a3) :
  sub == 1 ? (
    a2 == 1 ? 2 :
    a2 == 2 ? 1 :
    a2 == 3 ? 6 :
    a2 == 4 ? 5 :
    a2 == 5 ? 4 :
    a2 == 6 ? 3 : 0
  ) :
  sub == 2 ? (a2 == 1 || a2 == 2 || a2 == 3 ? 1 : 0) :
  sub == 3 ? (a2 == 1 ? 1 : (a2 == 3 ? 2 : 0)) :
  0;

fn ac_pred_op(sub: int, a2: int, a3: int, a4: int, a5: int) -> int =
  sub == 0 ? (ac_cmp(a2, a3) == ac_cmp(a2, a4) ? 1 : 0) :
  sub == 1 ? (
    a3 != 0 && a4 != 0 &&
    (a2 == 1 || a2 == 2 || ((a3 > 0 ? 1 : 0) == (a4 > 0 ? 1 : 0))) ? 1 : 0
  ) :
  sub == 2 ? (a2 * a3 == a4 * a5 ? 1 : 0) :
  sub == 3 ? (a2 == 1 ? 1 : (a3 == 1 && a4 != 2 ? 2 : 0)) :
  0;

fn ac_cap_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (a2 >= 0 ? 1 : 0) :
  sub == 1 ? (a2 * 8 + a3 * 512 > 1024 ? a2 * 8 + a3 * 512 : 1024) :
  sub == 2 ? (a2 * a3 * 4 <= a4 ? 1 : 0) :
  sub == 3 ? (a2 < 128 && a3 < a4 ? 1 : 0) :
  0;

fn ac_flow_op(sub: int, a2: int, a3: int, a4: int, a5: int) -> int =
  sub == 0 ? a2 + a3 * 64 :
  sub == 1 ? (a2 == 1 || a3 == 1 ? 0 : 1) :
  sub == 2 ? (a2 == 0 && a3 == 1 && a4 == 1 && a5 > 0 ? 1 : 0) :
  sub == 3 ? (a2 == 1 && a3 == 1 && a4 >= 2 ? 1 : 0) :
  0;

fn ac_link_op(sub: int, a2: int, a3: int, a4: int, a5: int) -> int =
  sub == 0 ? (a2 == 1 && a3 == 0 && (a4 == 0 || a5 == 1) ? 1 : 0) :
  sub == 1 ? (a2 == 1 && a3 == 0 ? 1 : 0) :
  sub == 2 ? (a2 == 0 || a3 == 1 ? 1 : 0) :
  sub == 3 ? (a2 == 1 && a3 == 0 ? 1 : 0) :
  0;

fn ac_const_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (a2 == 1 && (a3 == 0 || a4 == 1) ? 1 : 0) :
  sub == 1 ? (a2 == 1 ? 2 : 0) :
  sub == 2 ? 1024 :
  sub == 3 ? 128 :
  0;

fn native_application_composition_core(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? ac_schema_op(a1, a2, a3) :
  op == 2 ? ac_pred_op(a1, a2, a3, a4, a5) :
  op == 3 ? ac_cap_op(a1, a2, a3, a4) :
  op == 4 ? ac_flow_op(a1, a2, a3, a4, a5) :
  op == 5 ? ac_link_op(a1, a2, a3, a4, a5) :
  op == 6 ? ac_const_op(a1, a2, a3, a4) :
  0;
