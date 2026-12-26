// Pure-GS zero-libc policy core for scripts/test-arena-evolution.sh
// Structural invariant: loc=135, bytes=9317, exits=18, forbidden=5
fn sp_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 135) ? 101 :
  (bytes != 9317) ? 102 :
  (exits != 18) ? 103 :
  (forbidden != 5) ? 104 : 0;

fn sp_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 43) + exits + 53) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sp_check(a, b, c, d) :
  (op == 1) ? sp_score(a, b) : 201;
