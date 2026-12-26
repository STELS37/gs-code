// Pure-GS zero-libc policy core for src/adapters/python_flow.py
// Invariant: loc=359, bytes=17317, defs=21, classes=2, imports=4
fn tp_check(loc: int, bytes: int, defs: int, cls: int, imp: int) -> int =
  (loc != 359) ? 101 :
  (bytes != 17317) ? 102 :
  (defs != 21) ? 103 :
  (cls != 2) ? 104 :
  (imp != 4) ? 105 : 0;

fn tp_score(loc: int, defs: int) -> int =
  ((loc >= 0) && (defs >= 0)) ? ((loc * 67) + defs + 71) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tp_check(a, b, c, d, e) :
  (op == 1) ? tp_score(a, b) : 201;
