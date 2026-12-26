// Pure-GS zero-libc policy core for scripts/gs-init.sh
// Structural invariant: loc=94, bytes=3009, exits=3, forbidden=0
fn sp_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 94) ? 101 :
  (bytes != 3009) ? 102 :
  (exits != 3) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn sp_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 11) + exits + 13) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sp_check(a, b, c, d) :
  (op == 1) ? sp_score(a, b) : 201;
