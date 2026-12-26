// Pure-GS zero-libc contract gate for integration/native-app/keyed.mjs
// Structural invariant: loc=84, bytes=6514, exits=0, forbidden=0
fn nkey_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 84) ? 101 :
  (bytes != 6514) ? 102 :
  (exits != 0) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn nkey_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 131) + exits + 167) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? nkey_check(a, b, c, d) :
  (op == 1) ? nkey_score(a, b) : 201;
