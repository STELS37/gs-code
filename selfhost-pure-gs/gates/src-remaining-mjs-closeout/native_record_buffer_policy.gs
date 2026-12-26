// Pure-GS zero-libc policy core for src/native-record-buffer.mjs
// Invariant: loc=3564, bytes=203558, fns=162, classes=1, imports=14
fn srm_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 3564) ? 101 :
  (bytes != 203558) ? 102 :
  (fns != 162) ? 103 :
  (cls != 1) ? 104 :
  (imp != 14) ? 105 : 0;

fn srm_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 79) + fns + 118) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm_check(a, b, c, d, e) :
  (op == 1) ? srm_score(a, b) : 201;
