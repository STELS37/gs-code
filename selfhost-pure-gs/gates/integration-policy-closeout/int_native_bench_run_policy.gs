// Pure-GS zero-libc contract gate for integration/native-bench-zero-libc/run.sh
// Structural invariant: loc=85, bytes=4502, exits=1, forbidden=0
fn nbr_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 85) ? 101 :
  (bytes != 4502) ? 102 :
  (exits != 1) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn nbr_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 127) + exits + 163) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? nbr_check(a, b, c, d) :
  (op == 1) ? nbr_score(a, b) : 201;
