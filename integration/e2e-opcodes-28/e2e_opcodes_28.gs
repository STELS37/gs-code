fn op_helper(a:int, b:int) -> int = a * 2 + b;

fn op_fold_step(acc:int, i:int, x:int, y:int) -> int = acc + x + i + y;

fn op_concat_len(xs:ints) -> int = ints_len(ints_concat(xs, xs));

fn e2e_arith_cmp(y:int) -> int =
  ((10 + 7 == 17 && u32_add(4294967295, 1) == 0) ? 1 : 0) +
  ((10 - 7 == 3 && u32_sub(0, 1) == 4294967295) ? 1 : 0) +
  ((6 * 7 == 42 && u32_mul(2147483649, 2) == 2 && u32_mul_hi(65536, 65536) == 1) ? 1 : 0) +
  ((42 / 6 == 7 && (-7) / 2 == -3) ? 1 : 0) +
  ((43 % 6 == 1 && (-7) % 2 == -1) ? 1 : 0) +
  ((-5 + 5 == 0 && -2147483648 + 2147483648 == 0) ? 1 : 0) +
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
  ((u32_shl(1, 5) == 32 && u32_rotl(1, 4) == 16 && u32_rotl_pair(1, 2147483648, 1) == 3) ? 1 : 0) +
  ((u32_shr(64, 3) == 8 && u32_rotr(1, 1) == 2147483648) ? 1 : 0) +
  ((u32_not(0) == 4294967295 && u32_and(u32_not(0), 255) == 255 && u32(-1) == 4294967295) ? 1 : 0);

fn e2e_opcodes_28(xs:ints, y:int) -> int =
  e2e_arith_cmp(y) +
  e2e_logic_bits(y) +
  ((op_helper(3, 4) == 10 && text_len("abc") == 3 && text_at("abc", 0) == 97 && text_at("abc", 2) == 99 && text_at("abc", 3) == -1 && text_get("abc", 1, 42) == 98 && text_get("abc", -1, 42) == 42 && text_get("abc", 99, 42) == 42 && text_at("a\nb", 1) == 10 && text_at("a\tb", 1) == 9 && text_at("a\rb", 1) == 13 && text_at("a\"b", 1) == 34 && text_at("a\\b", 1) == 92 && text_at("a\0b", 1) == 0 && text_len("a\n\t\"\\b") == 6) ? 1 : 0) +
  ((ints_len(xs) == 3) ? 1 : 0) +
  ((ints_get(xs, 0, -1) == 10) ? 1 : 0) +
  ((ints_get(ints_set(xs, 1, 99), 1, -1) == 99 && ints_get(ints_set(xs, 1, 99), 2, -1) == 30 && ints_get(ints_set(ints_set(xs, 0, 77), 2, 88), 0, -1) == 77 && ints_get(ints_set(xs, 99, 777), 99, -1) == -1) ? 1 : 0) +
  ((op_concat_len(xs) == 6 && ints_get(ints_concat(xs, xs), 0, -1) == 10 && ints_get(ints_concat(xs, xs), 2, -1) == 30 && ints_get(ints_concat(xs, xs), 3, -1) == 10 && ints_get(ints_concat(xs, xs), 5, -1) == 30 && ints_get(ints_concat(xs, xs), 6, -1) == -1 && ints_get(ints_concat(xs, xs), -1, -1) == -1 && ints_len(ints_set(xs, 1, 99)) == 3 && ints_len(ints_concat(ints_set(xs, 0, 77), xs)) == 6) ? 1 : 0) +
  ((fold(op_fold_step, xs, 0, y) == 78) ? 1 : 0);
