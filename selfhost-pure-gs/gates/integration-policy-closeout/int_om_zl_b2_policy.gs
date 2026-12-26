// Pure-GS zero-libc contract gate for integration/office-managers-zero-libc/batch2/verify_all.sh
// Structural invariant: loc=71, bytes=2595, exits=0, forbidden=0
fn om02_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 71) ? 101 :
  (bytes != 2595) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn om02_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 179) + exits + 223) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? om02_check(a, b, c, d) :
  (op == 1) ? om02_score(a, b) : 201;
