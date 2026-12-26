// Pure-GS zero-libc policy core for src/native-curve.mjs
// Invariant: loc=157, bytes=8028, fns=12, classes=0, imports=3
fn srm2_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 157) ? 101 :
  (bytes != 8028) ? 102 :
  (fns != 12) ? 103 :
  (cls != 0) ? 104 :
  (imp != 3) ? 105 : 0;

fn srm2_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 97) + fns + 234) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm2_check(a, b, c, d, e) :
  (op == 1) ? srm2_score(a, b) : 201;
