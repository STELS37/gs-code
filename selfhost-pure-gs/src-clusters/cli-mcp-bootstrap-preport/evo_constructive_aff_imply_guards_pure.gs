// Pure-GS extraction: src/evolution.mjs:13746-13845 (checkAffineImplied + pathSimplify guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn check_affine_implied(op: int, has_lo: int, lo: int, has_hi: int, hi: int, target: int) -> int =
  op == 0 ? ((has_lo == 1 && lo >= target) ? 1 : (has_hi == 1 && hi < target) ? 0 : 2) :
  op == 1 ? ((has_lo == 1 && lo > target) ? 1 : (has_hi == 1 && hi <= target) ? 0 : 2) :
  op == 2 ? ((has_hi == 1 && hi <= target) ? 1 : (has_lo == 1 && lo > target) ? 0 : 2) :
  op == 3 ? ((has_hi == 1 && hi < target) ? 1 : (has_lo == 1 && lo >= target) ? 0 : 2) :
  op == 4 ? ((has_lo == 1 && has_hi == 1 && lo == target && hi == target) ? 1 :
             ((has_lo == 1 && lo > target) || (has_hi == 1 && hi < target)) ? 0 : 2) :
  op == 5 ? ((has_lo == 1 && has_hi == 1 && lo == target && hi == target) ? 0 :
             ((has_lo == 1 && lo > target) || (has_hi == 1 && hi < target)) ? 1 : 2) : 9;

fn path_var_collapse(is_var_int: int, has_lo: int, lo: int, has_hi: int, hi: int, visits: int, max_visits: int) -> int =
  visits > max_visits ? 2 :
  (is_var_int == 1 && has_lo == 1 && has_hi == 1 && lo == hi) ? 1 : 0;

fn path_bool_known(known_p: int, known_v: int, is_not: int, inner_p: int, inner_v: int) -> int =
  known_p == 1 ? (known_v != 0 ? 1 : 0) :
  (is_not == 1 && inner_p == 1) ? (inner_v != 0 ? 0 : 1) : 2;

fn main(mode: int, op: int, has_lo: int, lo: int, has_hi: int, hi: int, target: int, flag: int) -> int =
  mode == 0 ? check_affine_implied(op, has_lo, lo, has_hi, hi, target) :
  mode == 1 ? path_var_collapse(op, has_lo, lo, has_hi, hi, target, flag) :
  mode == 2 ? path_bool_known(has_lo, lo, op, has_hi, hi) : 9;
