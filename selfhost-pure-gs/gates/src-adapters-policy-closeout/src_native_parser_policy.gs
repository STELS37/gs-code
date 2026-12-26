// Pure-GS zero-libc policy core for src/native-parser.mjs
// Invariant: loc=328, bytes=19124, fns=13, classes=0, imports=5
fn sa_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 328) ? 101 :
  (bytes != 19124) ? 102 :
  (fns != 13) ? 103 :
  (cls != 0) ? 104 :
  (imp != 5) ? 105 : 0;

fn sa_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 83) + fns + 89) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sa_check(a, b, c, d, e) :
  (op == 1) ? sa_score(a, b) : 201;
