// Pure-GS zero-libc contract gate for integration/native-https-client-zero-libc/run.sh
// Structural invariant: loc=74, bytes=3077, exits=4, forbidden=0
fn nhsr_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 74) ? 101 :
  (bytes != 3077) ? 102 :
  (exits != 4) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn nhsr_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 167) + exits + 199) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? nhsr_check(a, b, c, d) :
  (op == 1) ? nhsr_score(a, b) : 201;
