// Pure-GS extraction: src/evolution.mjs:6646-6745 (horner, checkCandidate, squareCandidate guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn pivot_cmp(ca: int, ia: int, cb: int, ib: int, rev: int) -> int =
  ca > cb ? 1 : (cb > ca ? 0 :
    (ia == ib ? 2 :
      (rev == 1 ? (ia > ib ? 1 : 0) : (ia < ib ? 1 : 0))));

fn cand_accept(present: int, prop_r: int, cur_r: int, norm_eq: int) -> int =
  (present == 1 && prop_r < cur_r && norm_eq == 1) ? 1 : 0;

fn degree_ok(deg: int) -> int = deg <= 2 ? 1 : 0;
fn is_quad(deg: int) -> int = deg == 2 ? 1 : 0;
fn trailing_mul(prev_exp: int) -> int = prev_exp > 0 ? 1 : 0;
fn step_exp(prev_exp: int, cur_exp: int) -> int = prev_exp >= cur_exp ? (prev_exp - cur_exp) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? pivot_cmp(a, b, c, d, e) :
  op == 1 ? cand_accept(a, b, c, d) :
  op == 2 ? degree_ok(a) :
  op == 3 ? is_quad(a) :
  op == 4 ? trailing_mul(a) :
  op == 5 ? step_exp(a, b) :
  99;
