// Pure-GS zero-libc policy core for src/native-machine-linux.mjs
// Invariant: loc=1444, bytes=90308, fns=58, classes=1, imports=18
fn srm_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 1444) ? 101 :
  (bytes != 90308) ? 102 :
  (fns != 58) ? 103 :
  (cls != 1) ? 104 :
  (imp != 18) ? 105 : 0;

fn srm_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 97) + fns + 169) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm_check(a, b, c, d, e) :
  (op == 1) ? srm_score(a, b) : 201;
