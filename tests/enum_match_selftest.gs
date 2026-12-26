// tests/enum_match_selftest.gs
// Live verification for native `enum` declarations and exhaustive `match`
// (including literal subject, order-independent arms, nested match, and struct field match).
// Returns 0 on full pass, or failing case ID (1..7).

enum Color { Red, Green, Blue }
struct Item { kind: int, val: int }

fn color_code(c:int) -> int =
  match c {
    Red => 10,
    Green => 20,
    Blue => 30
  };

fn case_lit_match() -> int =
  match Green { Red => 1, Green => 42, Blue => 9 };

fn case_order_indep(c:int) -> int =
  match c { Blue => 3, Red => 1, Green => 2 };

effect(mmap)
fn case_struct_match() -> int =
  let a = Item { kind: Green, val: 7 } in
  let b = Item { kind: Blue, val: 9 } in
  (match a.kind { Red => 0, Green => a.val, Blue => 1 }) * 10 +
  (match b.kind { Red => 0, Green => 1, Blue => b.val });

fn case_nested_match(c1:int, c2:int) -> int =
  match c1 {
    Red => 100,
    Green => match c2 { Red => 1, Green => 2, Blue => 3 },
    Blue => 200
  };

effect(mmap)
fn main() -> int =
  color_code(Red) != 10 ? 1 :
  color_code(Green) != 20 ? 2 :
  color_code(Blue) != 30 ? 3 :
  case_lit_match() != 42 ? 4 :
  case_order_indep(Blue) != 3 ? 5 :
  case_struct_match() != 79 ? 6 :
  case_nested_match(Green, Blue) != 3 ? 7 :
  0;
