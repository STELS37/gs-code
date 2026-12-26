// Pure-GS zero-libc contract gate for integration/office-managers-zero-libc/batch18/verify_all.sh
// Structural invariant: loc=75, bytes=2884, exits=0, forbidden=0
fn om18_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 75) ? 101 :
  (bytes != 2884) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn om18_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 163) + exits + 197) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? om18_check(a, b, c, d) :
  (op == 1) ? om18_score(a, b) : 201;
