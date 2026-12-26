// tests/struct_field_selftest.gs
// Live verification for native `struct` declarations, literals, `.field` read/write,
// nested literals, cross-function passing, and immutable functional update `..base`.
// Returns 0 on full pass, or failing case ID (1..6).

struct Point { px: int, py: int }
struct Box3 { bx: int, by: int, bz: int }

fn sum_pt(p: int) -> int = p.px + p.py;

effect(mmap)
fn case_lit_and_read() -> int =
  let p = Point { px: 12, py: 30 } in
  sum_pt(p);

effect(mmap)
fn case_field_write() -> int =
  let p = Point { px: 1, py: 2 } in {
    p.px = 20;
    p.py = 22;
    p.px + p.py
  };

effect(mmap)
fn case_inline_dot() -> int =
  Point { px: 7, py: 5 }.px + Point { px: 3, py: 9 }.py;

effect(mmap)
fn case_func_update() -> int =
  let p = Point { px: 10, py: 20 } in
  let q = Point { ..p, px: 99 } in
  (p.px == 10 && p.py == 20 && q.px == 99 && q.py == 20) ? 1 : 0;

effect(mmap)
fn case_box3_nested() -> int =
  let p = Point { px: Box3 { bx: 3, by: 4, bz: 5 }.bz, py: 9 } in
  p.px * 10 + p.py;

effect(mmap)
fn case_trailing_comma() -> int =
  let b = Box3 { bx: 1, by: 2, bz: 3, } in
  b.bx + b.by + b.bz;

effect(mmap)
fn main() -> int =
  case_lit_and_read() != 42 ? 1 :
  case_field_write() != 42 ? 2 :
  case_inline_dot() != 16 ? 3 :
  case_func_update() != 1 ? 4 :
  case_box3_nested() != 59 ? 5 :
  case_trailing_comma() != 6 ? 6 :
  0;
