// Pure-GS zero-libc policy core for src/native_affine.py
// Invariant: loc=156, bytes=5485, defs=12, classes=1, imports=1
fn tp_check(loc: int, bytes: int, defs: int, cls: int, imp: int) -> int =
  (loc != 156) ? 101 :
  (bytes != 5485) ? 102 :
  (defs != 12) ? 103 :
  (cls != 1) ? 104 :
  (imp != 1) ? 105 : 0;

fn tp_score(loc: int, defs: int) -> int =
  ((loc >= 0) && (defs >= 0)) ? ((loc * 11) + defs + 13) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tp_check(a, b, c, d, e) :
  (op == 1) ? tp_score(a, b) : 201;
