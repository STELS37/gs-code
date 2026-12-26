// Pure-GS zero-libc contract gate for integration/core-tests-p141-150/build_all.sh
// Structural invariant: loc=81, bytes=4497, exits=3, forbidden=0
fn ctba_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 81) ? 101 :
  (bytes != 4497) ? 102 :
  (exits != 3) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn ctba_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 137) + exits + 173) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? ctba_check(a, b, c, d) :
  (op == 1) ? ctba_score(a, b) : 201;
