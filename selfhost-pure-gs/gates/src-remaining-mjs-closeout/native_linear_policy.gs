// Pure-GS zero-libc policy core for src/native-linear.mjs
// Invariant: loc=504, bytes=23133, fns=17, classes=1, imports=5
fn srm_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 504) ? 101 :
  (bytes != 23133) ? 102 :
  (fns != 17) ? 103 :
  (cls != 1) ? 104 :
  (imp != 5) ? 105 : 0;

fn srm_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 139) + fns + 288) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm_check(a, b, c, d, e) :
  (op == 1) ? srm_score(a, b) : 201;
