// Pure-GS zero-libc policy core for src/native-index-search.mjs
// Invariant: loc=136, bytes=7703, fns=3, classes=0, imports=2
fn srm2_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 136) ? 101 :
  (bytes != 7703) ? 102 :
  (fns != 3) ? 103 :
  (cls != 0) ? 104 :
  (imp != 2) ? 105 : 0;

fn srm2_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 121) + fns + 303) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm2_check(a, b, c, d, e) :
  (op == 1) ? srm2_score(a, b) : 201;
