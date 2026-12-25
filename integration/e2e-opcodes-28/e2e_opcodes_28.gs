fn op_helper(a:int, b:int) -> int = a * 2 + b;

fn op_fold_step(acc:int, i:int, x:int, y:int) -> int = acc + x + i + y;

fn op_concat_len(xs:ints) -> int = ints_len(ints_concat(xs, xs));

fn e2e_arith_cmp(y:int) -> int =
  ((10 + 7 == 17) ? 1 : 0) +
  ((10 - 7 == 3) ? 1 : 0) +
  ((6 * 7 == 42) ? 1 : 0) +
  ((42 / 6 == 7) ? 1 : 0) +
  ((43 % 6 == 1) ? 1 : 0) +
  ((-5 + 5 == 0) ? 1 : 0) +
  ((!(y == 999)) ? 1 : 0) +
  ((y == 5) ? 1 : 0) +
  ((y != 6) ? 1 : 0) +
  ((y < 6) ? 1 : 0) +
  ((y <= 5) ? 1 : 0) +
  ((y > 4) ? 1 : 0) +
  ((y >= 5) ? 1 : 0);

fn e2e_logic_bits(y:int) -> int =
  ((y == 5 && 10 > 3) ? 1 : 0) +
  ((y == 9 || 10 > 3) ? 1 : 0) +
  ((((y > 0) ? 11 : 22) == 11) ? 1 : 0) +
  ((u32_and(255, 15) == 15) ? 1 : 0) +
  ((u32_or(240, 15) == 255) ? 1 : 0) +
  ((u32_xor(170, 255) == 85) ? 1 : 0) +
  ((u32_shl(1, 5) == 32) ? 1 : 0) +
  ((u32_shr(64, 3) == 8) ? 1 : 0) +
  ((u32_not(0) == 4294967295 && u32_and(u32_not(0), 255) == 255) ? 1 : 0);

fn e2e_opcodes_28(xs:ints, y:int) -> int =
  e2e_arith_cmp(y) +
  e2e_logic_bits(y) +
  ((op_helper(3, 4) == 10) ? 1 : 0) +
  ((ints_len(xs) == 3) ? 1 : 0) +
  ((ints_get(xs, 0, -1) == 10) ? 1 : 0) +
  ((ints_get(ints_set(xs, 1, 99), 1, -1) == 99 && ints_get(ints_set(xs, 1, 99), 2, -1) == 30 && ints_get(ints_set(ints_set(xs, 0, 77), 2, 88), 0, -1) == 77) ? 1 : 0) +
  ((op_concat_len(xs) == 6) ? 1 : 0) +
  ((fold(op_fold_step, xs, 0, y) == 78) ? 1 : 0);
