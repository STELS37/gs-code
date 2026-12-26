// Pure-GS zero-libc contract gate for scripts/gs-self-test.sh
// Structural invariant: loc=1762, bytes=126993, exits=1, forbidden=0
fn gst_check(loc: int, bytes: int, exits: int, forbidden: int) -> int =
  (loc != 1762) ? 101 :
  (bytes != 126993) ? 102 :
  (exits != 1) ? 103 :
  (forbidden != 0) ? 104 : 0;

fn gst_score(loc: int, exits: int) -> int =
  ((loc >= 0) && (exits >= 0)) ? ((loc * 19) + exits + 47) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? gst_check(a, b, c, d) :
  (op == 1) ? gst_score(a, b) : 201;
