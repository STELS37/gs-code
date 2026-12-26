// Pure-GS zero-libc contract gate for scripts/gs-doctor.sh
// Structural invariant: loc=1990, bytes=88351, exits=62, forbidden=0
fn dr_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 1990) ? 101 :
  (bytes != 88351) ? 102 :
  (exits != 62) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn dr_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 11) + exits + 29) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? dr_check(a, b, c, d) :
  (op == 1) ? dr_score(a, b) : 201;
