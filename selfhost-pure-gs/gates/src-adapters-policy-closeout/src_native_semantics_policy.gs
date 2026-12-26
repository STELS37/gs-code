// Pure-GS zero-libc policy core for src/native-semantics.mjs
// Invariant: loc=188, bytes=9862, fns=13, classes=0, imports=2
fn sa_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 188) ? 101 :
  (bytes != 9862) ? 102 :
  (fns != 13) ? 103 :
  (cls != 0) ? 104 :
  (imp != 2) ? 105 : 0;

fn sa_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 73) + fns + 79) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sa_check(a, b, c, d, e) :
  (op == 1) ? sa_score(a, b) : 201;
