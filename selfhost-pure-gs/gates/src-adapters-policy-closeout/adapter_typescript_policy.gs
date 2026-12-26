// Pure-GS zero-libc policy core for src/adapters/typescript.mjs
// Invariant: loc=2556, bytes=123867, fns=95, classes=1, imports=7
fn sa_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 2556) ? 101 :
  (bytes != 123867) ? 102 :
  (fns != 95) ? 103 :
  (cls != 1) ? 104 :
  (imp != 7) ? 105 : 0;

fn sa_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 11) + fns + 13) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sa_check(a, b, c, d, e) :
  (op == 1) ? sa_score(a, b) : 201;
