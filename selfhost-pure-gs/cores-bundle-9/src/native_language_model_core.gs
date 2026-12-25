// Pure-GS decision/validation/bounds/state kernel extracted from:
//   /srv/projects/gs-code/src/native-language-model.mjs (51,754 B, 705 L, io_hits=0)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc static ELF64, seccomp-BPF).
// Keep op in a0 and sub >= 0 in a1; signed/data args live in a2..a15.
// Zero division/modulo/bitwise/recursion for stack101-s3-unblock/gen4 compatibility.

fn nlm_compile_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int) -> int =
  sub == 0 ? (a2 > 0 ? 1 : 0) :
  sub == 1 ? (
    a2 > 0 && a2 <= 16777216 && a3 > 0 && a4 > 0 &&
    a5 >= 0 && a5 < a2 && a6 >= 0 && a6 < a2 ? 1 : 0
  ) :
  sub == 2 ? (a2 * a3 * 4) :
  sub == 3 ? (a2 == a3 ? 1 : 0) : -1;

fn nlm_plan_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (a2 > 0 && a3 >= 0 && a3 + a2 <= a4 ? 1 : 0) :
  sub == 1 ? (a2 == 0 || a2 == 1 ? 1 : 0) :
  sub == 2 ? (a2 >= 0 ? 1 : 0) :
  sub == 3 ? (a2 >= 0 ? 1 : 0) : -1;

fn nlm_session_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (a2 == 0 || a3 == a4 ? 1 : 0) :
  sub == 1 ? (a2 - a3) :
  sub == 2 ? (a2 + a3) : -1;

fn nlm_cache_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int) -> int =
  sub == 0 ? (a2 >= 0 && a3 >= 0 ? 1 : 0) :
  sub == 1 ? (a3 + a2 > a4 || (a6 > 0 && a5 >= a6) ? 1 : 0) :
  sub == 2 ? (a2 >= a3 ? a2 - a3 : 0) : -1;

fn nlm_route_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (a2 == 1 && a3 == 1 ? 2 : (a4 == 1 ? 1 : 0)) :
  sub == 1 ? (a2 == 1 ? (a3 == 1 ? 1 : 0) : (1 + a4 + (a3 == 1 ? 1 : 0))) : -1;

fn nlm_gen_op(sub: int, a2: int, a3: int, a4: int, a5: int) -> int =
  sub == 0 ? (a2 > 0 && a3 >= 0 && a3 + a2 <= a4 ? 1 : 0) :
  sub == 1 ? (a2 >= a3 ? a2 - a3 : 0) :
  sub == 2 ? (a2 == a3 || (a4 == 1 && a2 == a5) ? 1 : 0) : -1;

fn native_language_model_core(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? nlm_compile_op(a1, a2, a3, a4, a5, a6) :
  op == 2 ? nlm_plan_op(a1, a2, a3, a4) :
  op == 3 ? nlm_session_op(a1, a2, a3, a4) :
  op == 4 ? nlm_cache_op(a1, a2, a3, a4, a5, a6) :
  op == 5 ? nlm_route_op(a1, a2, a3, a4) :
  op == 6 ? nlm_gen_op(a1, a2, a3, a4, a5) :
  -2;
