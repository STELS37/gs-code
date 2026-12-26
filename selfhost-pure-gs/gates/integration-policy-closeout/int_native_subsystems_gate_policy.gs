// Pure-GS zero-libc contract gate for integration/native-subsystems-zero-libc/gate/verify_gate.sh
// Structural invariant: loc=86, bytes=2293, exits=0, forbidden=0
fn nssg_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 86) ? 101 :
  (bytes != 2293) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn nssg_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 113) + exits + 157) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? nssg_check(a, b, c, d) :
  (op == 1) ? nssg_score(a, b) : 201;
