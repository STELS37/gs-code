// Pure-GS extraction: src/evolution.mjs:8846-8945 (native decision graph leaf/atom/ite guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn leaf_tick_cost(key_len: int) -> int =
  1 + (key_len + 63) / 64;

fn visit_kind(is_memo: int, is_int_arith: int, is_bool_lit: int, is_bool_var: int, op_code: int) -> int =
  is_memo != 0 ? 0 :
  (is_int_arith != 0 ? 1 :
  (is_bool_lit != 0 ? 2 :
  (is_bool_var != 0 ? 3 : op_code)));

fn cmp_canon_op(raw_op: int) -> int =
  (raw_op == 1 || raw_op == 2) ? 1 : 2;

fn bool_eq_result(a: int, b: int, is_eq: int) -> int =
  is_eq != 0 ? (a == b ? 1 : 0) : (a != b ? 1 : 0);

fn bool_ite_eval(c: int, t: int, e: int) -> int =
  c != 0 ? t : e;

fn leaf_cache_alloc(has_key: int) -> int =
  has_key != 0 ? 0 : 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? leaf_tick_cost(a) :
  op == 1 ? visit_kind(a, b, c, d, e) :
  op == 2 ? cmp_canon_op(a) :
  op == 3 ? bool_eq_result(a, b, c) :
  op == 4 ? bool_ite_eval(a, b, c) :
  op == 5 ? leaf_cache_alloc(a) :
  99;
