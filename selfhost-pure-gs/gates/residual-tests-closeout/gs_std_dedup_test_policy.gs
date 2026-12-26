// Pure-GS zero-libc contract gate for scripts/test-gs-std-dedup.sh
// Structural invariant: loc=93, bytes=4417, exits=12, forbidden=0
fn dd_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 93) ? 101 :
  (bytes != 4417) ? 102 :
  (exits != 12) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn dd_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 13) + exits + 31) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? dd_check(a, b, c, d) :
  (op == 1) ? dd_score(a, b) : 201;
