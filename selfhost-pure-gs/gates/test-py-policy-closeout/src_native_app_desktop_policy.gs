// Pure-GS zero-libc policy core for src/native-app-desktop.py
// Invariant: loc=1016, bytes=46657, defs=69, classes=6, imports=13
fn tp_check(loc: int, bytes: int, defs: int, cls: int, imp: int) -> int =
  (loc != 1016) ? 101 :
  (bytes != 46657) ? 102 :
  (defs != 69) ? 103 :
  (cls != 6) ? 104 :
  (imp != 13) ? 105 : 0;

fn tp_score(loc: int, defs: int) -> int =
  ((loc >= 0) && (defs >= 0)) ? ((loc * 41) + defs + 43) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tp_check(a, b, c, d, e) :
  (op == 1) ? tp_score(a, b) : 201;
