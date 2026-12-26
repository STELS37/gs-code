// Pure-GS zero-libc contract gate for integration/office-managers-zero-libc/batch9/verify_all.sh
// Structural invariant: loc=70, bytes=2729, exits=0, forbidden=0
fn om09_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 70) ? 101 :
  (bytes != 2729) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn om09_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 181) + exits + 227) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? om09_check(a, b, c, d) :
  (op == 1) ? om09_score(a, b) : 201;
