// Pure-GS zero-libc contract gate for integration/office-managers-zero-libc/batch16/verify_all.sh
// Structural invariant: loc=75, bytes=2973, exits=0, forbidden=0
fn om16_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 75) ? 101 :
  (bytes != 2973) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn om16_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 151) + exits + 191) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? om16_check(a, b, c, d) :
  (op == 1) ? om16_score(a, b) : 201;
