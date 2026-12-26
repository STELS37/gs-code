// Pure-GS zero-libc policy core for integration/native-app/desktop.py
// Invariant: loc=653, bytes=30574, defs=39, classes=0, imports=6
fn tp_check(loc: int, bytes: int, defs: int, cls: int, imp: int) -> int =
  (loc != 653) ? 101 :
  (bytes != 30574) ? 102 :
  (defs != 39) ? 103 :
  (cls != 0) ? 104 :
  (imp != 6) ? 105 : 0;

fn tp_score(loc: int, defs: int) -> int =
  ((loc >= 0) && (defs >= 0)) ? ((loc * 73) + defs + 79) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tp_check(a, b, c, d, e) :
  (op == 1) ? tp_score(a, b) : 201;
