// Pure-GS zero-libc policy core for scripts/verify-pure-gs-revolution.sh
// Structural invariant: loc=615, bytes=26267, exits=26, forbidden=3
fn sp_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 615) ? 101 :
  (bytes != 26267) ? 102 :
  (exits != 26) ? 103 :
  (forbidden != 3) ? 104 : 0;

fn sp_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 67) + exits + 73) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sp_check(a, b, c, d) :
  (op == 1) ? sp_score(a, b) : 201;
