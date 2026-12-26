// Pure-GS zero-libc policy core for src/zero-dep-schema.mjs
// Invariant: loc=288, bytes=12661, fns=0, classes=14, imports=0
fn sa_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 288) ? 101 :
  (bytes != 12661) ? 102 :
  (fns != 0) ? 103 :
  (cls != 14) ? 104 :
  (imp != 0) ? 105 : 0;

fn sa_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 103) + fns + 107) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sa_check(a, b, c, d, e) :
  (op == 1) ? sa_score(a, b) : 201;
