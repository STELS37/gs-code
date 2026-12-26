// Pure-GS extraction: src/evolution.mjs:10546-10645 (piecewise dynamic-shape vector construction inside fixedVectorResult)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn branch_shape_in_range(n_neg: int, n: int) -> int =
  (n_neg == 0 && n <= 16) ? 1 : 0;

fn branch_shape_update(has_prev: int, prev_eq_n: int, is_contract: int) -> int =
  has_prev == 0 ? 1 :
  prev_eq_n == 0 ? 9 :
  is_contract == 0 ? 2 : 0;

fn piecewise_branches_ok(conflict: int, branch_len: int, has_task_shape: int) -> int =
  (conflict == 0 && branch_len >= 2 && branch_len <= 8 && has_task_shape != 0) ? 1 : 0;

fn empty_width_skip(b_width: int) -> int =
  b_width == 0 ? 1 : 0;

fn observed_idx_ok(has_i: int, i_neg: int, i: int, b_shape: int) -> int =
  (has_i != 0 && i_neg == 0 && i < b_shape) ? 1 : 0;

fn shape_dense_ok(shape: int, base_width: int, observed_size: int) -> int =
  shape <= base_width + observed_size ? 1 : 0;

fn fallback_base_shape_ok(force: int, has_base_width: int) -> int =
  (force == 0 && has_base_width != 0) ? 1 : 0;

fn synth_acc_mode(synthetic_baseline: int) -> int =
  synthetic_baseline != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? branch_shape_in_range(a, b) :
  op == 1 ? branch_shape_update(a, b, c) :
  op == 2 ? piecewise_branches_ok(a, b, c) :
  op == 3 ? empty_width_skip(a) :
  op == 4 ? observed_idx_ok(a, b, c, d) :
  op == 5 ? shape_dense_ok(a, b, c) :
  op == 6 ? fallback_base_shape_ok(a, b) :
  op == 7 ? synth_acc_mode(a) : 0;
