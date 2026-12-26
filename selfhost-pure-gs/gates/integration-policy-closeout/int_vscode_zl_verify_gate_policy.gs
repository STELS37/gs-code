// Pure-GS zero-libc contract gate for integration/vscode-zero-libc/gate/verify_gate.sh
// Structural invariant: loc=95, bytes=3524, exits=5, forbidden=0
fn vszl_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 95) ? 101 :
  (bytes != 3524) ? 102 :
  (exits != 5) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn vszl_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 103) + exits + 139) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? vszl_check(a, b, c, d) :
  (op == 1) ? vszl_score(a, b) : 201;
