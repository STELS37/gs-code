// Pure-GS zero-libc policy core for src/generated/native_motion.py
// Invariant: loc=32, bytes=1243, fns=3, classes=1, imports=0
fn sa_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 32) ? 101 :
  (bytes != 1243) ? 102 :
  (fns != 3) ? 103 :
  (cls != 1) ? 104 :
  (imp != 0) ? 105 : 0;

fn sa_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 23) + fns + 29) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sa_check(a, b, c, d, e) :
  (op == 1) ? sa_score(a, b) : 201;
