// Pure-GS zero-libc policy core for src/native-proof.mjs
// Invariant: loc=7064, bytes=377947, fns=351, classes=1, imports=22
fn srm_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 7064) ? 101 :
  (bytes != 377947) ? 102 :
  (fns != 351) ? 103 :
  (cls != 1) ? 104 :
  (imp != 22) ? 105 : 0;

fn srm_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 73) + fns + 101) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm_check(a, b, c, d, e) :
  (op == 1) ? srm_score(a, b) : 201;
