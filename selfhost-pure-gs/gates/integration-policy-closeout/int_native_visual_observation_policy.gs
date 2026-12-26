// Pure-GS zero-libc contract gate for integration/native-app/visual-observation.mjs
// Structural invariant: loc=109, bytes=6059, exits=0, forbidden=0
fn nvo_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 109) ? 101 :
  (bytes != 6059) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn nvo_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 71) + exits + 103) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? nvo_check(a, b, c, d) :
  (op == 1) ? nvo_score(a, b) : 201;
