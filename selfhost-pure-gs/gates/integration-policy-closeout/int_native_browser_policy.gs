// Pure-GS zero-libc contract gate for integration/native-app/browser.mjs
// Structural invariant: loc=501, bytes=46951, exits=0, forbidden=0
fn nb_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 501) ? 101 :
  (bytes != 46951) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn nb_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 47) + exits + 79) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? nb_check(a, b, c, d) :
  (op == 1) ? nb_score(a, b) : 201;
