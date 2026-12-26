// Pure-GS zero-libc contract gate for integration/office-managers/gate/verify_gate.sh
// Structural invariant: loc=98, bytes=3443, exits=5, forbidden=0
fn omvg_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 98) ? 101 :
  (bytes != 3443) ? 102 :
  (exits != 5) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn omvg_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 79) + exits + 109) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? omvg_check(a, b, c, d) :
  (op == 1) ? omvg_score(a, b) : 201;
