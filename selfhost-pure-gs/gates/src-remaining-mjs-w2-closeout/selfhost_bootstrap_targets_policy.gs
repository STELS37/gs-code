// Pure-GS zero-libc policy core for src/selfhost/bootstrap-targets.mjs
// Invariant: loc=250, bytes=22756, fns=3, classes=0, imports=8
fn srm2_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 250) ? 101 :
  (bytes != 22756) ? 102 :
  (fns != 3) ? 103 :
  (cls != 0) ? 104 :
  (imp != 8) ? 105 : 0;

fn srm2_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 89) + fns + 211) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm2_check(a, b, c, d, e) :
  (op == 1) ? srm2_score(a, b) : 201;
