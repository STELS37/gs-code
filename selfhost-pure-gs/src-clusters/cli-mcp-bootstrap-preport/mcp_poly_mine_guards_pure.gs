// Pure-GS extraction: src/mcp-stdio.mjs:8586-8685 (interval rel flips & polynomial mining guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn better_weight(w0: int, b0: int, w1: int, b1: int) -> int =
  (w0 < w1 || (w0 == w1 && b0 < b1)) ? 1 : 0;

fn term_useful(tlen: int, deg: int, abs_c: int) -> int =
  (tlen > 1 || (tlen == 1 && deg > 0 && (deg > 1 || abs_c > 1))) ? 1 : 0;

fn proposal_admit(useful: int, tlen: int, max_deg: int) -> int =
  (useful == 1 && tlen <= 24 && max_deg <= 32) ? 1 : 0;

fn flip_rel(rel: int) -> int =
  rel == 0 ? 3 :
  rel == 1 ? 2 :
  rel == 2 ? 1 :
  rel == 3 ? 0 :
  rel == 4 ? 5 :
  rel == 5 ? 4 : 9;

fn swap_rel(rel: int) -> int =
  rel == 0 ? 2 :
  rel == 1 ? 3 :
  rel == 2 ? 0 :
  rel == 3 ? 1 :
  rel == 4 ? 4 :
  rel == 5 ? 5 : 9;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? better_weight(a, b, c, d) :
  op == 1 ? term_useful(a, b, c) :
  op == 2 ? proposal_admit(a, b, c) :
  op == 3 ? flip_rel(a) :
  op == 4 ? swap_rel(a) :
  op == 5 ? (a == 1 ? 1 : (b == 1 ? 2 : 0)) : 9;
