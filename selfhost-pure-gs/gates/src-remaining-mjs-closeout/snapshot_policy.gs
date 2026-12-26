// Pure-GS zero-libc policy core for src/snapshot.mjs
// Invariant: loc=1308, bytes=68524, fns=79, classes=0, imports=7
fn srm_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 1308) ? 101 :
  (bytes != 68524) ? 102 :
  (fns != 79) ? 103 :
  (cls != 0) ? 104 :
  (imp != 7) ? 105 : 0;

fn srm_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 103) + fns + 186) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm_check(a, b, c, d, e) :
  (op == 1) ? srm_score(a, b) : 201;
