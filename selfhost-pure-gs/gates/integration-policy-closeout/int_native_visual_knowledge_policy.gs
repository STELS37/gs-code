// Pure-GS zero-libc contract gate for integration/native-app/visual-knowledge.mjs
// Structural invariant: loc=116, bytes=6836, exits=0, forbidden=0
fn nvk_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 116) ? 101 :
  (bytes != 6836) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn nvk_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 67) + exits + 101) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? nvk_check(a, b, c, d) :
  (op == 1) ? nvk_score(a, b) : 201;
