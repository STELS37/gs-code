// Pure-GS zero-libc policy core for scripts/gs-selfhost-bootstrap.sh
// Structural invariant: loc=5, bytes=415, exits=0, forbidden=0
fn sp_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 5) ? 101 :
  (bytes != 415) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn sp_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 19) + exits + 37) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sp_check(a, b, c, d) :
  (op == 1) ? sp_score(a, b) : 201;
