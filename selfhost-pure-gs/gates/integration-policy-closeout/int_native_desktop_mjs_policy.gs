// Pure-GS zero-libc contract gate for integration/native-app/desktop.mjs
// Structural invariant: loc=91, bytes=7173, exits=0, forbidden=0
fn ndmjs_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 91) ? 101 :
  (bytes != 7173) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn ndmjs_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 107) + exits + 149) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? ndmjs_check(a, b, c, d) :
  (op == 1) ? ndmjs_score(a, b) : 201;
