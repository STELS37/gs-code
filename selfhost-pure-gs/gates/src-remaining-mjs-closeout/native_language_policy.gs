// Pure-GS zero-libc policy core for src/native-language.mjs
// Invariant: loc=3073, bytes=162906, fns=160, classes=5, imports=16
fn srm_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 3073) ? 101 :
  (bytes != 162906) ? 102 :
  (fns != 160) ? 103 :
  (cls != 5) ? 104 :
  (imp != 16) ? 105 : 0;

fn srm_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 85) + fns + 135) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm_check(a, b, c, d, e) :
  (op == 1) ? srm_score(a, b) : 201;
