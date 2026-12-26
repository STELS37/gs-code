// Pure-GS port of src/evolution.mjs:19646-19745 (W252)
// Affine extent guards, matrix-power stack frame layout & parameter/extent emission checks

fn nonnegative_ok(has_n: int, n_ge0: int) -> int =
  (has_n != 0 && n_ge0 != 0) ? 1 : 0;

fn stack_layout_bytes(slots_count: int, has_matrix: int, mat_width: int) -> int =
  8 * slots_count + (has_matrix != 0 ? (24 * mat_width * mat_width + 8) : 0);

fn matrix_cell_offset(base: int, i: int, j: int, w: int) -> int =
  base + 4 * (i * (2 * w) + j);

fn matrix_init_val(is_power: int, i: int, j: int, w: int, mat_ij: int) -> int =
  is_power == 0 ? (i == j ? 1 : 0) :
  j < w ? mat_ij :
  (i == (j - w) ? 1 : 0);

fn param_load_mode(is_len: int, word_flag: int, rep_code: int) -> int =
  is_len != 0 ? 1 :
  (word_flag != 0 || rep_code == 1) ? 2 :
  rep_code == 2 ? 3 :
  4;

fn scalar_load_mode(kind_code: int) -> int =
  kind_code == 1 ? 1 :
  kind_code == 2 ? 2 :
  kind_code == 3 ? 3 :
  9601;

fn extent_check(base: int, count: int, rsi: int, width_val: int) -> int =
  (base + count) > rsi ? 9701 :
  (base + count) > 4294967296 ? 9702 :
  width_val < 8 ? 9703 :
  width_val > count ? 9704 :
  1;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? nonnegative_ok(a1, a2) :
  op == 2 ? stack_layout_bytes(a1, a2, a3) :
  op == 3 ? matrix_cell_offset(a1, a2, a3, a4) :
  op == 4 ? matrix_init_val(a1, a2, a3, a4, a5) :
  op == 5 ? param_load_mode(a1, a2, a3) :
  op == 6 ? scalar_load_mode(a1) :
  op == 7 ? extent_check(a1, a2, a3, a4) :
  9999;
