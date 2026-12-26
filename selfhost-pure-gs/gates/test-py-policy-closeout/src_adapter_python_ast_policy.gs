// Pure-GS zero-libc policy core for src/adapters/python_ast.py
// Invariant: loc=210, bytes=9307, defs=11, classes=0, imports=10
fn tp_check(loc: int, bytes: int, defs: int, cls: int, imp: int) -> int =
  (loc != 210) ? 101 :
  (bytes != 9307) ? 102 :
  (defs != 11) ? 103 :
  (cls != 0) ? 104 :
  (imp != 10) ? 105 : 0;

fn tp_score(loc: int, defs: int) -> int =
  ((loc >= 0) && (defs >= 0)) ? ((loc * 47) + defs + 53) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tp_check(a, b, c, d, e) :
  (op == 1) ? tp_score(a, b) : 201;
