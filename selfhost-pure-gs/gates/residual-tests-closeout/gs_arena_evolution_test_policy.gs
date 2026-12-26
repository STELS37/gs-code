// Pure-GS zero-libc contract gate for scripts/test-arena-evolution.sh
// Structural invariant: loc=135, bytes=9317, exits=18, forbidden=0
fn tae_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 135) ? 101 :
  (bytes != 9317) ? 102 :
  (exits != 18) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn tae_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 31) + exits + 61) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tae_check(a, b, c, d) :
  (op == 1) ? tae_score(a, b) : 201;
