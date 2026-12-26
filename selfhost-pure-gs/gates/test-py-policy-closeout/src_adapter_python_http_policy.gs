// Pure-GS zero-libc policy core for src/adapters/python_http.py
// Invariant: loc=175, bytes=8018, defs=7, classes=0, imports=1
fn tp_check(loc: int, bytes: int, defs: int, cls: int, imp: int) -> int =
  (loc != 175) ? 101 :
  (bytes != 8018) ? 102 :
  (defs != 7) ? 103 :
  (cls != 0) ? 104 :
  (imp != 1) ? 105 : 0;

fn tp_score(loc: int, defs: int) -> int =
  ((loc >= 0) && (defs >= 0)) ? ((loc * 59) + defs + 61) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tp_check(a, b, c, d, e) :
  (op == 1) ? tp_score(a, b) : 201;
