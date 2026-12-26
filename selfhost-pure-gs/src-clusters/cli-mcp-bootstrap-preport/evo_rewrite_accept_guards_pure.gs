// Pure-GS extraction: src/evolution.mjs:6746-6845 (rewrite acceptance + planNativeArithmetic guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn rw_gate(has_id: int, cost: int) -> int =
  (has_id == 1 && cost > 0) ? 1 : 0;

fn strict_imp(cand: int, cur: int) -> int =
  cand < cur ? 1 : 0;

fn outer_cont(prev: int, prop: int) -> int =
  (prev > 0 && prop < prev) ? 1 : 0;

fn plan_imp(has_model: int, m_imp: int, score: int, orig: int) -> int =
  has_model == 1 ? (m_imp == 1 ? 1 : 0) : (score < orig ? 1 : 0);

fn plan_entry(is_reg: int, is_op: int, cached: int) -> int =
  (is_reg == 0 || is_op == 0) ? 0 : (cached == 1 ? 2 : 1);

fn budget_fb(is_b_err: int, has_model: int) -> int =
  is_b_err == 0 ? 0 : (has_model == 1 ? 2 : 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? rw_gate(a, b) :
  op == 1 ? strict_imp(a, b) :
  op == 2 ? outer_cont(a, b) :
  op == 3 ? plan_imp(a, b, c, d) :
  op == 4 ? plan_entry(a, b, c) :
  op == 5 ? budget_fb(a, b) :
  99;
