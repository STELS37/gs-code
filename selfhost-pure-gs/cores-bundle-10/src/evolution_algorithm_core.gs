// Pure-GS decision/validation/bounds/state kernel extracted from:
//   /srv/projects/gs-code/src/evolution-algorithm.mjs (44,681 B, 804 L, io_hits=0)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc static ELF64, seccomp-BPF).
// Keep op in a0 and sub >= 0 in a1; signed/data args live in a2..a15.
// Zero division/modulo/bitwise/recursion for stack101-s3-unblock/gen4 compatibility.

fn ea_closure_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (a2 + 1 <= 100000 ? 1 : 0) :
  sub == 1 ? (a2 == 1 && a3 == 1 && a4 == 1 ? 1 : 0) :
  sub == 2 ? 100000 : -1;

fn ea_accept_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int) -> int =
  sub == 0 ? (a2 == 1 && a3 == 1 && a4 == 1 && a5 != a6 ? 1 : 0) :
  sub == 1 ? (a2 == 0 && (a3 == 1 || a4 != a5) ? 0 : 1) : -1;

fn ea_decode_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int, a8: int, a9: int) -> int =
  sub == 0 ? (
    a2 == 1 && a3 == 1 && a4 == 1 && a5 == 1 &&
    a6 == 1 && a7 == 1 && a8 == 1 && a9 == 1 ? 1 : 0
  ) :
  sub == 1 ? (a2 == 1 && a3 == 1 && a4 == 1 && a5 == 1 ? 1 : 0) : -1;

fn ea_inst_op(sub: int, a2: int, a3: int, a4: int, a5: int) -> int =
  sub == 0 ? (a2 == 1 && a3 == 1 && a4 == 1 && a5 == 1 ? 1 : 0) :
  sub == 1 ? (a2 != a3 ? 1 : 0) : -1;

fn ea_goal_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (a2 == 1 ? 1 : 0) :
  sub == 1 ? (a2 == 1 && a3 > 0 ? 1 : 0) :
  sub == 2 ? (a2 == 1 && a3 == a4 ? 1 : 0) : -1;

fn ea_verify_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (a2 == 1 && (a3 == 0 || a4 == 1) ? 1 : 0) :
  sub == 1 ? (a2 == 1 ? 1 : (a3 == 1 ? 2 : 0)) :
  sub == 2 ? (a2 < a3 ? -1 : (a2 > a3 ? 1 : 0)) : -1;

fn evolution_algorithm_core(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? ea_closure_op(a1, a2, a3, a4) :
  op == 2 ? ea_accept_op(a1, a2, a3, a4, a5, a6) :
  op == 3 ? ea_decode_op(a1, a2, a3, a4, a5, a6, a7, a8, a9) :
  op == 4 ? ea_inst_op(a1, a2, a3, a4, a5) :
  op == 5 ? ea_goal_op(a1, a2, a3, a4) :
  op == 6 ? ea_verify_op(a1, a2, a3, a4) :
  -2;
