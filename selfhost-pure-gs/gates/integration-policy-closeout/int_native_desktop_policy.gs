// Pure-GS zero-libc contract gate for integration/native-app/desktop.py
// Structural invariant: loc=653, bytes=30574, exits=8, forbidden=0
fn nd_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 653) ? 101 :
  (bytes != 30574) ? 102 :
  (exits != 8) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn nd_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 43) + exits + 73) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? nd_check(a, b, c, d) :
  (op == 1) ? nd_score(a, b) : 201;
