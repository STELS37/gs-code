// Pure-GS extraction: src/mcp-stdio.mjs:8686-8785 (polynomial mine/reduce budget & acceptance guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn proposal_score(uses: int, w0: int) -> int =
  (uses < 12 ? uses : 12) * w0;

fn reduce_accept(uses: int, better: int, best_uses: int, s0: int, best_s0: int) -> int =
  (uses == 1 && (better == 1 || (best_uses == 0 && s0 == best_s0))) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? (a < 12000 ? 1 : 0) :
  op == 1 ? proposal_score(a, b) :
  op == 2 ? ((a > 4096 || b > 128) ? 1 : 0) :
  op == 3 ? reduce_accept(a, b, c, d, e) :
  op == 4 ? ((a == 1 && b == 0) ? 1 : 0) :
  op == 5 ? (a >= 2 ? 1 : 0) : 9;
