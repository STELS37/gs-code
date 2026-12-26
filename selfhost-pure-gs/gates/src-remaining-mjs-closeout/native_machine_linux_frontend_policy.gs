// Pure-GS zero-libc policy core for src/native-machine-linux-frontend.mjs
// Invariant: loc=882, bytes=58084, fns=57, classes=0, imports=11
fn srm_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 882) ? 101 :
  (bytes != 58084) ? 102 :
  (fns != 57) ? 103 :
  (cls != 0) ? 104 :
  (imp != 11) ? 105 : 0;

fn srm_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 121) + fns + 237) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm_check(a, b, c, d, e) :
  (op == 1) ? srm_score(a, b) : 201;
