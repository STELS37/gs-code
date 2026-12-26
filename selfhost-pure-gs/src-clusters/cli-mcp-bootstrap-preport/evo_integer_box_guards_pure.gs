fn max2(a: int, b: int) -> int = a > b ? a : b;
fn min2(a: int, b: int) -> int = a < b ? a : b;

fn flip_op(op: int) -> int =
  op == 0 ? 2
  : op == 1 ? 3
  : op == 2 ? 0
  : op == 3 ? 1
  : op == 4 ? 4
  : op;

fn eff_op(op: int, swapped: int) -> int = swapped == 1 ? flip_op(op) : op;
fn is_cmp_op(op: int) -> int = op >= 0 && op <= 4 ? 1 : 0;

fn new_lo(op: int, has_lo: int, lo: int, k: int) -> int =
  op == 2 ? (has_lo == 1 ? max2(lo, k + 1) : k + 1)
  : (op == 3 || op == 4) ? (has_lo == 1 ? max2(lo, k) : k)
  : lo;

fn new_has_lo(op: int, has_lo: int) -> int =
  (op == 2 || op == 3 || op == 4) ? 1 : has_lo;

fn new_hi(op: int, has_hi: int, hi: int, k: int) -> int =
  op == 0 ? (has_hi == 1 ? min2(hi, k - 1) : k - 1)
  : (op == 1 || op == 4) ? (has_hi == 1 ? min2(hi, k) : k)
  : hi;

fn new_has_hi(op: int, has_hi: int) -> int =
  (op == 0 || op == 1 || op == 4) ? 1 : has_hi;

fn is_empty(hlo: int, lo: int, hhi: int, hi: int) -> int =
  hlo == 1 && hhi == 1 && lo > hi ? 1 : 0;

fn main(mode: int, op: int, swapped: int, has_lo: int, lo: int, has_hi: int, hi: int, k: int) -> int =
  mode == 1 ? is_cmp_op(eff_op(op, swapped))
  : mode == 2 ? eff_op(op, swapped)
  : mode == 3 ? new_has_lo(eff_op(op, swapped), has_lo)
  : mode == 4 ? new_lo(eff_op(op, swapped), has_lo, lo, k)
  : mode == 5 ? new_has_hi(eff_op(op, swapped), has_hi)
  : mode == 6 ? new_hi(eff_op(op, swapped), has_hi, hi, k)
  : mode == 7 ? is_empty(
      new_has_lo(eff_op(op, swapped), has_lo),
      new_lo(eff_op(op, swapped), has_lo, lo, k),
      new_has_hi(eff_op(op, swapped), has_hi),
      new_hi(eff_op(op, swapped), has_hi, hi, k)
    )
  : mode == 8 ? (
      is_cmp_op(eff_op(op, swapped)) == 0 ? 101
      : is_empty(
          new_has_lo(eff_op(op, swapped), has_lo),
          new_lo(eff_op(op, swapped), has_lo, lo, k),
          new_has_hi(eff_op(op, swapped), has_hi),
          new_hi(eff_op(op, swapped), has_hi, hi, k)
        ) == 1 ? 102
      : 0
    )
  : 999999;
