// Pure-GS extraction: src/evolution.mjs:12046-12145 (nativeLinearProduct & simplifyAffine guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn lin_prod_eligible(fields_len: int) -> int =
  fields_len >= 2 ? 1 : 0;

fn lin_scale_kind(k_zero: int, k_one: int, k_neg_one: int, is_int: int) -> int =
  k_zero != 0 ? 0 :
  (k_one != 0 ? 1 :
  (k_neg_one != 0 ? 2 :
  (is_int != 0 ? 3 : 4)));

fn lin_collect_step_ok(aborted: int, steps: int) -> int =
  (aborted == 0 && steps < 256) ? 1 : 0;

fn lin_collect_int_ok(val_len: int) -> int =
  val_len <= 128 ? 1 : 0;

fn lin_collect_op_kind(type_is_int: int, op_code: int) -> int =
  type_is_int == 0 ? 0 :
  (op_code == 0 ? 1 :
  (op_code == 1 ? 2 :
  (op_code == 2 ? 3 :
  (op_code == 3 ? 4 : 0))));

fn lin_mul_fold_side(a_int: int, a_short: int, b_int: int, b_short: int) -> int =
  (a_int != 0 && a_short != 0) ? 1 :
  ((b_int != 0 && b_short != 0) ? 2 : 0);

fn lin_term_acc_mode(has_acc: int, coeff_pos: int) -> int =
  has_acc == 0 ? 0 : (coeff_pos != 0 ? 1 : 2);

fn lin_const_tail_mode(const_sign: int) -> int =
  const_sign == 1 ? 1 : (const_sign == 2 ? 2 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? lin_prod_eligible(a) :
  op == 1 ? lin_scale_kind(a, b, c, d) :
  op == 2 ? lin_collect_step_ok(a, b) :
  op == 3 ? lin_collect_int_ok(a) :
  op == 4 ? lin_collect_op_kind(a, b) :
  op == 5 ? lin_mul_fold_side(a, b, c, d) :
  op == 6 ? lin_term_acc_mode(a, b) :
  op == 7 ? lin_const_tail_mode(a) : 0;
