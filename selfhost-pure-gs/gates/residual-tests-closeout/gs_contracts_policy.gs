// Pure-GS zero-libc contract gate for scripts/gs-contracts.sh
// Structural invariant: loc=309, bytes=12326, exits=3, forbidden=0
fn ct_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 309) ? 101 :
  (bytes != 12326) ? 102 :
  (exits != 3) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn ct_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 7) + exits + 23) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? ct_check(a, b, c, d) :
  (op == 1) ? ct_score(a, b) : 201;
