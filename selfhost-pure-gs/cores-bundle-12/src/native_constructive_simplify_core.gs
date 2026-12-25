// Pure-GS algebraic, lattice (min/max), comparison & boolean simplifier kernel extracted from:
//   /srv/projects/gs-code/src/native-constructive-simplify.mjs (34,223 B, 844 L, io_hits=0)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc static ELF64, seccomp-BPF).
// Keep op in a0 and sub >= 0 in a1; signed/data args live in a2..a15.
// Zero division/modulo/bitwise/recursion for stack101-s3-unblock/gen4 compatibility.

fn cs_eval_cmp(op: int, c: int) -> int =
  op == 1 ? (c == 0 ? 1 : 0) :
  op == 2 ? (c != 0 ? 1 : 0) :
  op == 3 ? (c < 0 ? 1 : 0) :
  op == 4 ? (c <= 0 ? 1 : 0) :
  op == 5 ? (c > 0 ? 1 : 0) :
  op == 6 ? (c >= 0 ? 1 : 0) :
  -1;

fn cs_cmp_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? cs_eval_cmp(a2, a3) :
  sub == 1 ? (
    a2 == 1 ? 2 :
    a2 == 2 ? 1 :
    a2 == 3 ? 6 :
    a2 == 4 ? 5 :
    a2 == 5 ? 4 :
    a2 == 6 ? 3 : 0
  ) :
  sub == 2 ? cs_eval_cmp(a2, a3 - a4) :
  sub == 3 ? cs_eval_cmp(a2, 0) :
  0;

fn cs_ext_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (
    a3 != 1 && a4 != 1 ? 0 :
    (a2 == 5 || a2 == 6 ? (a3 == 1 ? 1 : 2) :
     (a2 == 3 || a2 == 4 ? (a3 == 1 ? 2 : 1) : 0))
  ) :
  sub == 1 ? (
    a2 == 1 ? (a3 >= a4 ? a3 : a4) :
    a2 == 2 ? (a3 <= a4 ? a3 : a4) : 0
  ) :
  sub == 2 ? (
    a2 == 1 ? (a3 >= 0 ? 1 : 2) :
    a2 == 2 ? (a3 <= 0 ? 1 : 2) : 0
  ) :
  sub == 3 ? (a2 <= 32 ? 1 : 0) :
  0;

fn cs_ring_op(sub: int, a2: int, a3: int) -> int =
  sub == 0 ? 0 - a2 :
  sub == 1 ? a2 + a3 :
  sub == 2 ? a2 - a3 :
  sub == 3 ? a2 * a3 :
  0;

fn cs_if_code(tv: int, fv: int) -> int =
  tv < 0 || fv < 0 ? -1 :
  tv == 1 && fv == 1 ? 1 :
  tv == 0 && fv == 0 ? 0 :
  tv == 1 ? 2 : 3;

fn cs_if_op(sub: int, a2: int, a3: int, a4: int, a5: int) -> int =
  sub == 0 ? cs_if_code(cs_eval_cmp(a2, a3 - a5), cs_eval_cmp(a2, a4 - a5)) :
  sub == 1 ? cs_if_code(cs_eval_cmp(a2, a3 - a4), cs_eval_cmp(a2, a3 - a5)) :
  sub == 2 ? (
    a2 == 0 ? 1 :
    (a2 + a4 == 1 && a3 >= 3 ? 2 : 0)
  ) :
  sub == 3 ? (a2 + a3 < a4 ? 1 : 0) :
  0;

fn cs_bool_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  sub == 0 ? (a2 == 1 ? (a3 == 1 ? 0 : 1) : -1) :
  sub == 1 ? (
    a2 == 1 ? (a3 == 1 ? 3 : 0) :
    a4 == 1 ? (a5 == 1 ? 2 : 0) :
    a6 == 1 ? 2 :
    a7 == 1 ? 0 : 4
  ) :
  sub == 2 ? (
    a2 == 1 ? (a3 == 1 ? 1 : 3) :
    a4 == 1 ? (a5 == 1 ? 1 : 2) :
    a6 == 1 ? 2 :
    a7 == 1 ? 1 : 4
  ) :
  sub == 3 ? (
    a2 == 1 && a4 == 1 ? (a3 == a5 ? 1 : 0) :
    a6 == 1 ? 1 : 4
  ) :
  0;

fn cs_const_op(sub: int, a2: int, a3: int) -> int =
  sub == 0 ? (a2 >= 0 && a2 < a3 ? 1 : 0) :
  sub == 1 ? 32 :
  sub == 2 ? 512 :
  sub == 3 ? 64 :
  0;

fn native_constructive_simplify_core(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? cs_cmp_op(a1, a2, a3, a4) :
  op == 2 ? cs_ext_op(a1, a2, a3, a4) :
  op == 3 ? cs_ring_op(a1, a2, a3) :
  op == 4 ? cs_if_op(a1, a2, a3, a4, a5) :
  op == 5 ? cs_bool_op(a1, a2, a3, a4, a5, a6, a7) :
  op == 6 ? cs_const_op(a1, a2, a3) :
  0;
