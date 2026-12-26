// Pure-GS zero-libc contract gate for scripts/gs-init.sh
// Structural invariant: loc=94, bytes=3009, exits=3, forbidden=0
fn gi_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 94) ? 101 :
  (bytes != 3009) ? 102 :
  (exits != 3) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn gi_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 13) + exits + 41) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? gi_check(a, b, c, d) :
  (op == 1) ? gi_score(a, b) : 201;
