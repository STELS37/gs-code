// Pure-GS zero-libc contract gate for integration/src-adapters-stdlib-zero-libc/gate/verify_gate.sh
// Structural invariant: loc=80, bytes=2204, exits=0, forbidden=0
fn sdag_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 80) ? 101 :
  (bytes != 2204) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn sdag_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 139) + exits + 179) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sdag_check(a, b, c, d) :
  (op == 1) ? sdag_score(a, b) : 201;
