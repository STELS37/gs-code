// Pure-GS zero-libc contract gate for integration/native-app/chromium.mjs
// Structural invariant: loc=87, bytes=4345, exits=0, forbidden=0
fn nchr_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 87) ? 101 :
  (bytes != 4345) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn nchr_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 109) + exits + 151) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? nchr_check(a, b, c, d) :
  (op == 1) ? nchr_score(a, b) : 201;
