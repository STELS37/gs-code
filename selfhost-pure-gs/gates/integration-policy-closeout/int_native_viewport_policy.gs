// Pure-GS zero-libc contract gate for integration/native-app/viewport.mjs
// Structural invariant: loc=121, bytes=10253, exits=0, forbidden=0
fn nv_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 121) ? 101 :
  (bytes != 10253) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn nv_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 59) + exits + 89) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? nv_check(a, b, c, d) :
  (op == 1) ? nv_score(a, b) : 201;
