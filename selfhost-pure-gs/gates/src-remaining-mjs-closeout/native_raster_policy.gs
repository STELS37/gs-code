// Pure-GS zero-libc policy core for src/native-raster.mjs
// Invariant: loc=1937, bytes=100989, fns=99, classes=1, imports=12
fn srm_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 1937) ? 101 :
  (bytes != 100989) ? 102 :
  (fns != 99) ? 103 :
  (cls != 1) ? 104 :
  (imp != 12) ? 105 : 0;

fn srm_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 91) + fns + 152) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm_check(a, b, c, d, e) :
  (op == 1) ? srm_score(a, b) : 201;
