// Pure-GS zero-libc contract gate for integration/native-app/visual-review.mjs
// Structural invariant: loc=97, bytes=5532, exits=0, forbidden=0
fn nvrev_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 97) ? 101 :
  (bytes != 5532) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn nvrev_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 89) + exits + 127) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? nvrev_check(a, b, c, d) :
  (op == 1) ? nvrev_score(a, b) : 201;
