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

/// Reports the first failing educational example, or exits zero.
effect(mmap, exit) fn main() -> int =
  let nested = learn_add(learn_multiply(2, 3), learn_multiply(4, 9)) in
  sys_exit(learn_total_price(3, 7, 4) != 25 ? 1 :
    nested != 42 ? 2 :
    learn_signed_case(0 - 17, 5) != 0 ? 3 :
    learn_precedence(7, 2, 5) != 0 ? 4 :
    iterate(learn_square_step, 5, 0) != 30 ? 5 :
    learn_score() != 42 ? 6 : 0);
