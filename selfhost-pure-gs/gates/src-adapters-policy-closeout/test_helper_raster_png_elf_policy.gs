// Pure-GS zero-libc policy core for test/helpers/raster-png-decode-elf.mjs
// Invariant: loc=104, bytes=4018, fns=10, classes=1, imports=5
fn sa_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 104) ? 101 :
  (bytes != 4018) ? 102 :
  (fns != 10) ? 103 :
  (cls != 1) ? 104 :
  (imp != 5) ? 105 : 0;

fn sa_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 47) + fns + 53) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sa_check(a, b, c, d, e) :
  (op == 1) ? sa_score(a, b) : 201;
