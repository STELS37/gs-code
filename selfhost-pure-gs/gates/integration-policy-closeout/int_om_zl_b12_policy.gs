// Pure-GS zero-libc contract gate for integration/office-managers-zero-libc/batch12/verify_all.sh
// Structural invariant: loc=70, bytes=2700, exits=0, forbidden=0
fn om12_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 70) ? 101 :
  (bytes != 2700) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn om12_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 223) + exits + 257) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? om12_check(a, b, c, d) :
  (op == 1) ? om12_score(a, b) : 201;
