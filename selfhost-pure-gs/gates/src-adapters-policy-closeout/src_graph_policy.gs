// Pure-GS zero-libc policy core for src/graph.mjs
// Invariant: loc=106, bytes=6639, fns=6, classes=0, imports=7
fn sa_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 106) ? 101 :
  (bytes != 6639) ? 102 :
  (fns != 6) ? 103 :
  (cls != 0) ? 104 :
  (imp != 7) ? 105 : 0;

fn sa_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 67) + fns + 71) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sa_check(a, b, c, d, e) :
  (op == 1) ? sa_score(a, b) : 201;
