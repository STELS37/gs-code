// Pure-GS affine fold synthesis, budget, cost & algebra kernel extracted from:
//   /srv/projects/gs-code/src/native-fold-synthesis.mjs (31,812 B, 589 L, io_hits=0)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc static ELF64, seccomp-BPF).
// Keep op in a0 and sub >= 0 in a1; signed/data args live in a2..a15.
// Zero division/modulo/bitwise/recursion for stack101-s3-unblock/gen4 compatibility.

fn fs_min2(a: int, b: int) -> int = a < b ? a : b;

fn fs_elig_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int, a8: int) -> int =
  sub == 0 ? (a2 == 1 && a3 == 0 && a4 == 1 && a5 >= 3 && a6 == 1 && a7 == 1 ? 1 : 0) :
  sub == 1 ? (a2 == 1 && a3 == 0 && a4 == 1 && a5 >= 3 && a6 == 1 ? 1 : 0) :
  sub == 2 ? (a2 == 1 && a3 == 0 && a4 == 1 && a5 == 1 && a6 == 1 && a7 == a8 + 3 ? 1 : 0) :
  sub == 3 ? (a2 + a3 <= 100000 ? 1 : 0) :
  0;

fn fs_class_op(sub: int, a2: int, a3: int, a4: int, a5: int) -> int =
  sub == 0 ? (a2 == 1 && a3 == 0 && a4 == 1 ? 1 : 0) :
  sub == 1 ? (a2 == 0 ? 1 : 0) :
  sub == 2 ? (a2 <= 1 ? 1 : 0) :
  sub == 3 ? (a2 < 64 && a3 <= 128 && a4 <= 32 && a5 <= 16 ? 1 : 0) :
  0;

fn fs_cost_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? fs_min2(129, a2 == 1 ? a3 * a4 : (a2 == 2 ? a3 : (a2 == 3 ? a3 + a4 : 1))) :
  sub == 1 ? (a2 <= 128 ? 1 : 0) :
  sub == 2 ? fs_min2(65536, (a2 == 1 ? 8 : (a2 == 2 ? 3 : (a2 == 3 ? 2 : (a2 == 4 ? 0 : 1)))) + a3) :
  sub == 3 ? 8 + a2 :
  0;

fn fs_span_op(sub: int, a2: int, a3: int, a4: int, a5: int) -> int =
  sub == 0 ? (a2 > 0 && a2 <= 64 && a3 <= 64 && a4 == 1 && a5 == 1 ? 1 : 0) :
  sub == 1 ? (a2 < fs_min2(a3, a4) ? 1 : 0) :
  sub == 2 ? (a2 == 1 && a3 > 0 && a4 == 1 ? 1 : 0) :
  sub == 3 ? (a2 > 0 && a2 <= 8 ? 1 : 0) :
  0;

fn fs_budget_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (a2 + 1 <= 8192 ? 1 : 0) :
  sub == 1 ? (a2 <= 192 && a3 + 1 <= 16384 && a4 == 1 ? 1 : 0) :
  sub == 2 ? (a2 + a3 <= 16384 ? 1 : 0) :
  sub == 3 ? 64 :
  0;

fn fs_alg_op(sub: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  sub == 0 ? a3 * a2 :
  sub == 1 ? a3 * a2 + a4 :
  sub == 2 ? a2 * a4 + a3 :
  sub == 3 ? (a2 == 1 && a3 == 1 && a4 == 1 && a5 == 1 && a6 == 1 && a7 == 1 ? 1 : 0) :
  0;

fn native_fold_synthesis_core(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? fs_elig_op(a1, a2, a3, a4, a5, a6, a7, a8) :
  op == 2 ? fs_class_op(a1, a2, a3, a4, a5) :
  op == 3 ? fs_cost_op(a1, a2, a3, a4) :
  op == 4 ? fs_span_op(a1, a2, a3, a4, a5) :
  op == 5 ? fs_budget_op(a1, a2, a3, a4) :
  op == 6 ? fs_alg_op(a1, a2, a3, a4, a5, a6, a7) :
  0;
