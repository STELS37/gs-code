fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn thumb_cmp_kind(h: int) -> int =
  (h < 0 || h > 65535) ? 0 :
  (h >= 10240 && h <= 12287) ? 1 :
  (h >= 17024 && h <= 17087) ? 2 :
  (h >= 17664 && h <= 17919) ? 3 : 0;

fn thumb_hi_cmp_ok(a: int, b: int) -> int =
  (a < 0 || a > 15 || b < 0 || b > 15) ? 0 :
  (a < 8 && b < 8) ? 0 : 1;

fn rv32_branch_funct_ok(funct: int) -> int =
  (funct == 0 || funct == 1 || funct == 4 || funct == 5) ? 1 : 0;

fn rv32_cmp_op_kind(b: int, has_const: int) -> int =
  (b < 0 || b > 31 || is_bool(has_const) == 0) ? 0 :
  (b == 31 && has_const == 1) ? 1 :
  (b == 0 && has_const == 0) ? 2 :
  (has_const == 0) ? 3 : 0;

fn x86_residue_test_cond(has_mask: int, v_zero: int, mask_le_i32: int) -> int =
  (is_bool(has_mask) == 0 || is_bool(v_zero) == 0 || is_bool(mask_le_i32) == 0) ? 0 :
  (has_mask == 1 && v_zero == 1 && mask_le_i32 == 1) ? 132 :
  (has_mask == 1) ? 132 : 134;

fn thumb_residue_fast_ok(has_mask: int, v_zero: int, mask_val: int) -> int =
  (is_bool(has_mask) == 0 || is_bool(v_zero) == 0 || mask_val < 0) ? 0 :
  (has_mask == 1 && v_zero == 1 && mask_val <= 255) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26802) ? (
    (op == 0) ? thumb_cmp_kind(a1) :
    (op == 1) ? thumb_hi_cmp_ok(a1, a2) :
    (op == 2) ? rv32_branch_funct_ok(a1) :
    (op == 3) ? rv32_cmp_op_kind(a1, a2) :
    (op == 4) ? x86_residue_test_cond(a1, a2, a3) :
    (op == 5) ? thumb_residue_fast_ok(a1, a2, a3) : 0
  ) : 0;
