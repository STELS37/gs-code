// Executable GS language examples: arithmetic, functions, and control flow.
/// Calculates a total price with a fixed fee.
fn learn_total_price(quantity:int, unit_price:int, fee:int) -> int =
  quantity * unit_price + fee;

/// Multiplies two integers.
fn learn_multiply(a:int, b:int) -> int = a * b;

/// Adds two integers.
fn learn_add(a:int, b:int) -> int = a + b;

/// Checks signed division and remainder.
fn learn_signed_case(a:int, b:int) -> int =
  ((a / b) == (0 - 3) && (a % b) == (0 - 2)) ? 0 : 1;

/// Checks arithmetic precedence and branching.
fn learn_precedence(a:int, b:int, c:int) -> int =
  (a + b * c == 17) ? ((a + b) * c == 45 ? 0 : 2) : 1;

/// Adds the square of an index to a running total.
fn learn_square_step(acc:int, i:int) -> int = acc + i * i;

enum LearnColor { LearnRed, LearnGreen, LearnBlue }
struct LearnItem { kind: int, val: int }

/// Evaluates a record field using an exhaustive enumeration match.
effect(mmap) fn learn_score() -> int =
  let item = LearnItem { kind: LearnGreen, val: 42 } in
  match item.kind { LearnRed => 0, LearnGreen => item.val, LearnBlue => 1 };

/// Computes a positional weighted score from six integers.
fn learn_weighted_six(a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  a + 2 * b + 3 * c + 4 * d + 5 * e + 6 * f;

/// Limits a value to its inclusive bounds.
fn learn_clamp(value:int, low:int, high:int) -> int =
  value < low ? low : (value > high ? high : value);

/// Combines bounded percentages through nested calls.
fn learn_capped_sum(first:int, second:int) -> int =
  learn_clamp(learn_clamp(first, 0, 100) + learn_clamp(second, 0, 100), 0, 100);

/// Normalizes a signed cyclic offset for a positive period.
fn learn_wrap_offset(offset:int, period:int) -> int =
  ((offset % period) + period) % period;

/// Packs the low four bits of two values into one byte.
fn learn_pack_nibbles(high:int, low:int) -> int =
  ((high & 15) << 4) | (low & 15);

/// Multiplies the sequence accumulator by one plus its zero-based index.
fn learn_fold_product_step(acc:int, i:int) -> int = acc * (i + 1);

/// Returns n! for the bounded classroom domain 0..10.
fn learn_fold_product(n:int) -> int =
  n < 0 || n > 10 ? 0 - 1 : iterate(learn_fold_product_step, n, 1);

/// Scores all three enum alternatives, not just a single match arm.
fn learn_pick_color(kind:int, value:int) -> int =
  match kind { LearnRed => 0, LearnGreen => value, LearnBlue => 1 };

/// Reports the first failing educational example, or exits zero.
effect(mmap, exit) fn main() -> int =
  let nested = learn_add(learn_multiply(2, 3), learn_multiply(4, 9)) in
  sys_exit(learn_total_price(3, 7, 4) != 25 ? 1 :
    nested != 42 ? 2 :
    learn_signed_case(0 - 17, 5) != 0 ? 3 :
    learn_precedence(7, 2, 5) != 0 ? 4 :
    iterate(learn_square_step, 5, 0) != 30 ? 5 :
    learn_score() != 42 ? 6 :
    (learn_weighted_six(1, 2, 3, 4, 5, 6) != 91 ||
     learn_weighted_six(6, 5, 4, 3, 2, 1) != 56) ? 7 :
    (learn_capped_sum(40, 25) != 65 || learn_capped_sum(80, 30) != 100 ||
     learn_capped_sum(0 - 7, 20) != 20) ? 8 :
    (learn_wrap_offset(0 - 29, 12) != 7 || learn_wrap_offset(29, 12) != 5 ||
     learn_wrap_offset(0 - 24, 12) != 0) ? 9 :
    (learn_pack_nibbles(26, 22) != 166 || learn_pack_nibbles(3, 8) != 56) ? 10 :
    (learn_fold_product(0) != 1 || learn_fold_product(5) != 120 ||
     learn_fold_product(10) != 3628800 || learn_fold_product(11) != (0 - 1)) ? 11 :
    (learn_pick_color(LearnRed, 42) != 0 || learn_pick_color(LearnGreen, 42) != 42 ||
     learn_pick_color(LearnBlue, 42) != 1) ? 12 : 0);
