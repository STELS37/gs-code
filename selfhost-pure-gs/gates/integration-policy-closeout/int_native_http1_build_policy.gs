// Pure-GS zero-libc contract gate for integration/native-http1/build.mjs
// Structural invariant: loc=79, bytes=5229, exits=0, forbidden=0
fn nh1b_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 79) ? 101 :
  (bytes != 5229) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn nh1b_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 149) + exits + 181) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? nh1b_check(a, b, c, d) :
  (op == 1) ? nh1b_score(a, b) : 201;
