// Pure-GS zero-libc policy core for src/native-primary-directory.mjs
// Invariant: loc=866, bytes=42219, fns=73, classes=0, imports=5
fn srm_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 866) ? 101 :
  (bytes != 42219) ? 102 :
  (fns != 73) ? 103 :
  (cls != 0) ? 104 :
  (imp != 5) ? 105 : 0;

fn srm_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 127) + fns + 254) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm_check(a, b, c, d, e) :
  (op == 1) ? srm_score(a, b) : 201;
