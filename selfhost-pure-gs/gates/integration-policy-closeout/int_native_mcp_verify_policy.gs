// Pure-GS zero-libc contract gate for integration/native-mcp-zero-libc/verify.sh
// Structural invariant: loc=105, bytes=5443, exits=5, forbidden=0
fn nmv_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 105) ? 101 :
  (bytes != 5443) ? 102 :
  (exits != 5) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn nmv_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 73) + exits + 107) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? nmv_check(a, b, c, d) :
  (op == 1) ? nmv_score(a, b) : 201;
