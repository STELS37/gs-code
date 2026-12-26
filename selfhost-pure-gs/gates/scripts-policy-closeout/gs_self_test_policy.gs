// Pure-GS zero-libc policy core for scripts/gs-self-test.sh
// Structural invariant: loc=1762, bytes=126993, exits=1, forbidden=2
fn sp_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 1762) ? 101 :
  (bytes != 126993) ? 102 :
  (exits != 1) ? 103 :
  (forbidden != 2) ? 104 : 0;

fn sp_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 31) + exits + 47) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sp_check(a, b, c, d) :
  (op == 1) ? sp_score(a, b) : 201;
