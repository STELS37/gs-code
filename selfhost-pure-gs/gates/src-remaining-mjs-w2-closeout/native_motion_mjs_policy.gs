// Pure-GS zero-libc policy core for src/native-motion.mjs
// Invariant: loc=74, bytes=3081, fns=4, classes=0, imports=2
fn srm2_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 74) ? 101 :
  (bytes != 3081) ? 102 :
  (fns != 4) ? 103 :
  (cls != 0) ? 104 :
  (imp != 2) ? 105 : 0;

fn srm2_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 161) + fns + 418) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm2_check(a, b, c, d, e) :
  (op == 1) ? srm2_score(a, b) : 201;
