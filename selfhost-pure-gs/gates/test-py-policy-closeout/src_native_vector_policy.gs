// Pure-GS zero-libc policy core for src/native_vector.py
// Invariant: loc=55, bytes=2482, defs=4, classes=1, imports=1
fn tp_check(loc: int, bytes: int, defs: int, cls: int, imp: int) -> int =
  (loc != 55) ? 101 :
  (bytes != 2482) ? 102 :
  (defs != 4) ? 103 :
  (cls != 1) ? 104 :
  (imp != 1) ? 105 : 0;

fn tp_score(loc: int, defs: int) -> int =
  ((loc >= 0) && (defs >= 0)) ? ((loc * 17) + defs + 19) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tp_check(a, b, c, d, e) :
  (op == 1) ? tp_score(a, b) : 201;
