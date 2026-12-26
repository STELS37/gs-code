// Pure-GS zero-libc contract gate for integration/http/verify.mjs
// Structural invariant: loc=151, bytes=7576, exits=0, forbidden=0
fn hv_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 151) ? 101 :
  (bytes != 7576) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn hv_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 53) + exits + 83) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? hv_check(a, b, c, d) :
  (op == 1) ? hv_score(a, b) : 201;
