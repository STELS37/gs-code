// Pure-GS extraction: src/evolution.mjs:14446-14545 (moment specialization, contribution & cache guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn moment_plan_valid(has_plan: int, is_scalar: int, seed_len: int, width: int, unit_mul: int, unit_ok: int) -> int =
  has_plan == 0 ? 0 :
  (is_scalar == 0 && seed_len != width) ? 0 :
  (unit_mul == 0 && unit_ok == 0) ? 0 : 1;

fn moment_separable(has_prefix: int, has_index_power: int) -> int =
  (has_prefix == 1 && has_index_power == 0) ? 1 : 0;

fn moment_contrib(val: int, p: int, sign: int) -> int =
  (p == 1 ? val : (p == 2 ? val * val : val * val * val)) * sign;

fn moment_index_shift(contrib: int, idx: int, j: int) -> int =
  j == 0 ? contrib : (j == 1 ? contrib * idx : contrib * idx * idx);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? moment_plan_valid(a, b, c, d, e, f) :
  op == 1 ? moment_separable(a, b) :
  op == 2 ? moment_contrib(a, b, c) :
  op == 3 ? moment_index_shift(a, b, c) :
  op == 4 ? (a == 1 ? 1 : 2) : 9;
