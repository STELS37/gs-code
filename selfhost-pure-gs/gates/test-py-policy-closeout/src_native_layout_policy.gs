// Pure-GS zero-libc policy core for src/native_layout.py
// Invariant: loc=99, bytes=4335, defs=5, classes=1, imports=1
fn tp_check(loc: int, bytes: int, defs: int, cls: int, imp: int) -> int =
  (loc != 99) ? 101 :
  (bytes != 4335) ? 102 :
  (defs != 5) ? 103 :
  (cls != 1) ? 104 :
  (imp != 1) ? 105 : 0;

fn tp_score(loc: int, defs: int) -> int =
  ((loc >= 0) && (defs >= 0)) ? ((loc * 23) + defs + 29) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tp_check(a, b, c, d, e) :
  (op == 1) ? tp_score(a, b) : 201;
