// Pure-GS zero-libc policy core for src/native-module-index.mjs
// Invariant: loc=175, bytes=8508, fns=11, classes=0, imports=2
fn sa_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 175) ? 101 :
  (bytes != 8508) ? 102 :
  (fns != 11) ? 103 :
  (cls != 0) ? 104 :
  (imp != 2) ? 105 : 0;

fn sa_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 97) + fns + 101) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sa_check(a, b, c, d, e) :
  (op == 1) ? sa_score(a, b) : 201;
