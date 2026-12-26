// Pure-GS zero-libc policy core for test/helpers/mcp-elf-client.mjs
// Invariant: loc=249, bytes=8443, fns=2, classes=2, imports=4
fn sa_check(loc: int, bytes: int, fns: int, cls: int, imp: int) -> int =
  (loc != 249) ? 101 :
  (bytes != 8443) ? 102 :
  (fns != 2) ? 103 :
  (cls != 2) ? 104 :
  (imp != 4) ? 105 : 0;

fn sa_score(loc: int, fns: int) -> int =
  ((loc >= 0) && (fns >= 0)) ? ((loc * 41) + fns + 43) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? sa_check(a, b, c, d, e) :
  (op == 1) ? sa_score(a, b) : 201;
