// Pure-GS zero-libc contract gate for scripts/gs-cli-sweep-check.sh
// Structural invariant: loc=203, bytes=5615, exits=15, forbidden=0
fn sw_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 203) ? 101 :
  (bytes != 5615) ? 102 :
  (exits != 15) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn sw_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 5) + exits + 17) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sw_check(a, b, c, d) :
  (op == 1) ? sw_score(a, b) : 201;
