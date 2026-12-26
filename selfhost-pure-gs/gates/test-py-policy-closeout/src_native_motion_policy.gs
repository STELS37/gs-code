// Pure-GS zero-libc policy core for src/native_motion.py
// Invariant: loc=94, bytes=3386, defs=9, classes=2, imports=1
fn tp_check(loc: int, bytes: int, defs: int, cls: int, imp: int) -> int =
  (loc != 94) ? 101 :
  (bytes != 3386) ? 102 :
  (defs != 9) ? 103 :
  (cls != 2) ? 104 :
  (imp != 1) ? 105 : 0;

fn tp_score(loc: int, defs: int) -> int =
  ((loc >= 0) && (defs >= 0)) ? ((loc * 31) + defs + 37) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tp_check(a, b, c, d, e) :
  (op == 1) ? tp_score(a, b) : 201;
