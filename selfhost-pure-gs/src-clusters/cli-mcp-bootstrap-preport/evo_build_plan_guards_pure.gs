// Pure-GS extraction: src/evolution.mjs:6546-6645 (graphCost + buildPlan guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn tick_ok(work: int, delta: int) -> int =
  (work > 20000 || delta > 20000 || work + delta > 20000) ? 0 : (work + delta);

fn charge_cost(bit_len: int) -> int =
  bit_len > 4294967232 ? 0 : (1 + ((bit_len + 63) / 64));

fn max2(a: int, b: int) -> int = a >= b ? a : b;

fn depth_ok(ld: int, rd: int) -> int =
  (ld >= 384 || rd >= 384) ? 0 : (1 + max2(ld, rd));

fn graph_cost(arith: int, shared_cnt: int, binding_cost: int) -> int =
  arith + shared_cnt * binding_cost;

// op_kind: 0=neg, 1=add, 2=sub, 3=mul
// xk/yk: 0=nonlit, 1=zero, 2=one, 3=neg1, 4=other_lit
// ret: 0=keep, 1=const_fold, 2=ret_a, 3=ret_b, 4=lit0, 5=neg_b, 6=neg_a, 7=dbl_neg, 99=inv
fn fold_rule(opk: int, xk: int, yk: int, same: int) -> int =
  opk == 0 ? (xk > 0 ? 1 : (same == 1 ? 7 : 0)) :
  (opk == 1 ? ((xk > 0 && yk > 0) ? 1 : (xk == 1 ? 3 : (yk == 1 ? 2 : 0))) :
  (opk == 2 ? ((xk > 0 && yk > 0) ? 1 : (same == 1 ? 4 : (yk == 1 ? 2 : (xk == 1 ? 5 : 0)))) :
  (opk == 3 ? ((xk > 0 && yk > 0) ? 1 : ((xk == 1 || yk == 1) ? 4 : (xk == 2 ? 3 : (yk == 2 ? 2 : (xk == 3 ? 5 : (yk == 3 ? 6 : 0)))))) :
  99)));

fn swap_comm(opk: int, aid: int, bid: int) -> int =
  ((opk == 1 || opk == 3) && aid > bid) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? tick_ok(a, b) :
  op == 1 ? charge_cost(a) :
  op == 2 ? depth_ok(a, b) :
  op == 3 ? graph_cost(a, b, c) :
  op == 4 ? fold_rule(a, b, c, d) :
  op == 5 ? swap_comm(a, b, c) :
  99;
