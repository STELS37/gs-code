// Pure-GS zero-libc policy core for src/native-raster-pixels.mjs
// Invariant: loc=108, bytes=4406, fns=8, classes=0, imports=1
fn srm2_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 108) ? 101 :
  (bytes != 4406) ? 102 :
  (fns != 8) ? 103 :
  (cls != 0) ? 104 :
  (imp != 1) ? 105 : 0;

fn srm2_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 145) + fns + 372) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm2_check(a, b, c, d, e) :
  (op == 1) ? srm2_score(a, b) : 201;
