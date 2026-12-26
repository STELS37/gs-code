// Pure-GS zero-libc contract gate for integration/office-managers-zero-libc/verify_all.sh
// Structural invariant: loc=72, bytes=2846, exits=0, forbidden=0
fn omva_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 72) ? 101 :
  (bytes != 2846) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn omva_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 173) + exits + 211) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? omva_check(a, b, c, d) :
  (op == 1) ? omva_score(a, b) : 201;
