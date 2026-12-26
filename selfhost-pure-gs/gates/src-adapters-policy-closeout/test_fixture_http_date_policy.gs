// Pure-GS zero-libc policy core for test/fixtures/native-http-date.mjs
// Invariant: loc=44, bytes=2605, fns=2, classes=0, imports=0
fn sa_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 44) ? 101 :
  (bytes != 2605) ? 102 :
  (fns != 2) ? 103 :
  (cls != 0) ? 104 :
  (imp != 0) ? 105 : 0;

fn sa_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 59) + fns + 61) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sa_check(a, b, c, d, e) :
  (op == 1) ? sa_score(a, b) : 201;
