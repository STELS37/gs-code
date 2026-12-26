// Pure-GS zero-libc contract gate for integration/http-zero-libc/gate/verify_gate.sh
// Structural invariant: loc=95, bytes=3530, exits=5, forbidden=0
fn htzl_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 95) ? 101 :
  (bytes != 3530) ? 102 :
  (exits != 5) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn htzl_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 101) + exits + 137) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? htzl_check(a, b, c, d) :
  (op == 1) ? htzl_score(a, b) : 201;
