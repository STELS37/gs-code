// Pure-GS zero-libc contract gate for integration/native-app/visual-revision.mjs
// Structural invariant: loc=121, bytes=8152, exits=0, forbidden=0
fn nvr_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 121) ? 101 :
  (bytes != 8152) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn nvr_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 61) + exits + 97) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? nvr_check(a, b, c, d) :
  (op == 1) ? nvr_score(a, b) : 201;
