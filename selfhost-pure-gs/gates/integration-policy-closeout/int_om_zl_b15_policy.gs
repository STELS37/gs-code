// Pure-GS zero-libc contract gate for integration/office-managers-zero-libc/batch15/verify_all.sh
// Structural invariant: loc=70, bytes=2709, exits=0, forbidden=0
fn om15_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 70) ? 101 :
  (bytes != 2709) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn om15_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 211) + exits + 251) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? om15_check(a, b, c, d) :
  (op == 1) ? om15_score(a, b) : 201;
