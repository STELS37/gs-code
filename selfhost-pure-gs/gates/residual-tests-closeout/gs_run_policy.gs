// Pure-GS zero-libc contract gate for scripts/gs-run.sh
// Structural invariant: loc=261, bytes=8809, exits=12, forbidden=0
fn gr_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 261) ? 101 :
  (bytes != 8809) ? 102 :
  (exits != 12) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn gr_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 17) + exits + 43) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? gr_check(a, b, c, d) :
  (op == 1) ? gr_score(a, b) : 201;
