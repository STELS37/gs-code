// Pure-GS zero-libc policy core for src/native-source-view.mjs
// Invariant: loc=1000, bytes=56633, fns=64, classes=0, imports=14
fn srm_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 1000) ? 101 :
  (bytes != 56633) ? 102 :
  (fns != 64) ? 103 :
  (cls != 0) ? 104 :
  (imp != 14) ? 105 : 0;

fn srm_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 115) + fns + 220) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm_check(a, b, c, d, e) :
  (op == 1) ? srm_score(a, b) : 201;
