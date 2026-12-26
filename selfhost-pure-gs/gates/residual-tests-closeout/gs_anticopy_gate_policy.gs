// Pure-GS zero-libc contract gate for scripts/gs-anticopy-gate.sh
// Structural invariant: loc=177, bytes=6922, exits=9, forbidden=0
fn ac_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 177) ? 101 :
  (bytes != 6922) ? 102 :
  (exits != 9) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn ac_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 3) + exits + 11) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? ac_check(a, b, c, d) :
  (op == 1) ? ac_score(a, b) : 201;
