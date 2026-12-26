// Pure-GS extraction: src/mcp-stdio.mjs:8086-8185 (machine control refine & ITE guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn vocab_match_ok(tok_vocab: int, model_vocab: int) -> int =
  tok_vocab == model_vocab ? 1 : 0;

fn computed_guard_unsat(is_lt: int, truth: int, lo_sign: int, hi_sign: int) -> int =
  is_lt != 0 ? (truth != 0 ? (lo_sign != 1 ? 1 : 0) : (hi_sign == 1 ? 1 : 0)) :
  truth != 0 ? ((lo_sign == 2 || hi_sign == 1) ? 1 : 0) :
  ((lo_sign == 0 && hi_sign == 0) ? 1 : 0);

fn lt_refine_unsat(truth: int, l: int, h: int, m: int, n: int) -> int =
  truth != 0 ? (n == 0 ? 1 : ((l > (n - 1) || (l + 1) > n || l > h || m > n) ? 1 : 0)) :
  ((l > h || m > n || m > h || l > n) ? 1 : 0);

fn eq_refine_unsat(truth: int, l: int, h: int, m: int, n: int) -> int =
  truth != 0 ? ((l > n || m > h) ? 1 : 0) :
  ((l == h && m == n && l == m) ? 1 : 0);

fn ctrl_work_ok(work: int) -> int =
  work <= 100000 ? 1 : 0;

fn ite_short_circuit(c_kind: int, a_eq_b: int, a_yes_b_no: int) -> int =
  c_kind == 1 ? 1 :
  c_kind == 2 ? 2 :
  a_eq_b != 0 ? 3 :
  a_yes_b_no != 0 ? 4 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? vocab_match_ok(a, b) :
  op == 1 ? computed_guard_unsat(a, b, c, d) :
  op == 2 ? lt_refine_unsat(a, b, c, d, e) :
  op == 3 ? eq_refine_unsat(a, b, c, d, e) :
  op == 4 ? ctrl_work_ok(a) :
  op == 5 ? ite_short_circuit(a, b, c) : 0;
