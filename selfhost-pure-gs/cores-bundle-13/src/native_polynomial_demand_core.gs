// Pure-GS demand algebra, bounds, moment arithmetic & cost kernel extracted from:
//   /srv/projects/gs-code/src/native-polynomial-demand.mjs (30,731 B, 624 L, io_hits=0)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc static ELF64, seccomp-BPF).
// Keep op in a0 and sub >= 0 in a1; signed/data args live in a2..a15.
// Zero division/modulo/bitwise/recursion for stack101-s3-unblock/gen4 compatibility.

fn pd_elig_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int) -> int =
  sub == 0 ? (a2 == 1 && a3 == 0 && a4 == 1 && a5 == 1 && a6 == 1 ? 1 : 0) :
  sub == 1 ? ((a2 == 1 || a2 == 2 || a2 == 3) && (a3 == 1 || a3 == 2) ? 1 : 0) :
  sub == 2 ? (a3 == 1 && (a2 == 1 || a4 == a5) ? 1 : 0) :
  sub == 3 ? (a2 == 1 && a3 == a4 && a5 == 1 ? 1 : 0) :
  0;

fn pd_bounds_op(
  sub: int, a2: int, a3: int, a4: int,
  a5: int, a6: int, a7: int, a8: int, a9: int
) -> int =
  sub == 0 ? a2 + a3 * a4 :
  sub == 1 ? (a3 - a2 <= 1 ? 0 : a4) :
  sub == 2 ? a2 - a3 * a4 :
  sub == 3 ? (
    a2 < 0 || a3 < a2 || a4 != 1 || a5 != 1 || a6 != 1 ? 0 :
    (a2 == a3 ? 1 :
      (a7 >= 0 && a7 < a9 &&
       a7 + a8 * (a3 - a2 - 1) >= 0 &&
       a7 + a8 * (a3 - a2 - 1) < a9 ? 1 : 0))
  ) :
  0;

fn pd_cache_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (a2 == 1 && a3 > a4 ? 1 : 0) :
  sub == 1 ? (a2 == 1 && a3 >= a4 ? 1 : 0) :
  sub == 2 ? (a3 - a2 > 1 && a4 == 0 ? 1 : 0) :
  sub == 3 ? (a2 == 1 && a3 > a4 ? 1 : 0) :
  0;

fn pd_moment_op(sub: int, a2: int, a3: int) -> int =
  sub == 0 ? a2 * a3 :
  sub == 1 ? a2 * a2 * a3 :
  sub == 2 ? a2 * a2 * a2 * a3 :
  sub == 3 ? a2 * a3 :
  0;

fn pd_sweep_op(sub: int, a2: int, a3: int, a4: int, a5: int) -> int =
  sub == 0 ? (a2 < a3 ? 1 : 0) :
  sub == 1 ? (a2 == 1 && a3 == a4 && a5 == 1 ? 1 : 0) :
  sub == 2 ? (a3 - a2) * a4 :
  sub == 3 ? (a2 >= a3 ? a2 : a3) :
  0;

fn pd_cost_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? 64 + a2 * 32 :
  sub == 1 ? (a2 == a3 || a4 == 0 ? 1 : 0) :
  sub == 2 ? (a2 == 0 ? 1 : 0) :
  sub == 3 ? (a2 == 1 && a3 == 0 ? 1 : 0) :
  0;

fn native_polynomial_demand_core(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? pd_elig_op(a1, a2, a3, a4, a5, a6) :
  op == 2 ? pd_bounds_op(a1, a2, a3, a4, a5, a6, a7, a8, a9) :
  op == 3 ? pd_cache_op(a1, a2, a3, a4) :
  op == 4 ? pd_moment_op(a1, a2, a3) :
  op == 5 ? pd_sweep_op(a1, a2, a3, a4, a5) :
  op == 6 ? pd_cost_op(a1, a2, a3, a4) :
  0;
