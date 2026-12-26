// Pure-GS zero-libc policy core for src/generated/native_affine.py
// Invariant: loc=59, bytes=2030, defs=6, classes=1, imports=0
fn tp_check(loc: int, bytes: int, defs: int, cls: int, imp: int) -> int =
  (loc != 59) ? 101 :
  (bytes != 2030) ? 102 :
  (defs != 6) ? 103 :
  (cls != 1) ? 104 :
  (imp != 0) ? 105 : 0;

fn tp_score(loc: int, defs: int) -> int =
  ((loc >= 0) && (defs >= 0)) ? ((loc * 83) + defs + 89) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tp_check(a, b, c, d, e) :
  (op == 1) ? tp_score(a, b) : 201;
