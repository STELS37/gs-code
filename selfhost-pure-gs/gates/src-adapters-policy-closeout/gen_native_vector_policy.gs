// Pure-GS zero-libc policy core for src/generated/native_vector.py
// Invariant: loc=30, bytes=1056, fns=3, classes=1, imports=0
fn sa_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 30) ? 101 :
  (bytes != 1056) ? 102 :
  (fns != 3) ? 103 :
  (cls != 1) ? 104 :
  (imp != 0) ? 105 : 0;

fn sa_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 31) + fns + 37) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sa_check(a, b, c, d, e) :
  (op == 1) ? sa_score(a, b) : 201;
