// Pure-GS zero-libc policy core for src/selfhost/describe.mjs
// Invariant: loc=153, bytes=9803, fns=2, classes=0, imports=5
fn srm2_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 153) ? 101 :
  (bytes != 9803) ? 102 :
  (fns != 2) ? 103 :
  (cls != 0) ? 104 :
  (imp != 5) ? 105 : 0;

fn srm2_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 105) + fns + 257) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm2_check(a, b, c, d, e) :
  (op == 1) ? srm2_score(a, b) : 201;
