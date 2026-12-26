// Pure-GS extraction: src/evolution.mjs:13246-13345 (constructive sub/mul/affine folding guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn affine_improves(terms_size: int, has_const: int, raw_atoms: int) -> int =
  (terms_size + (has_const != 0 ? 1 : 0)) < raw_atoms ? 1 : 0;

fn sub_fast_kind(a_lit: int, b_lit: int, b_zero: int, a_zero: int, same_ab: int) -> int =
  (a_lit != 0 && b_lit != 0) ? 1 :
  b_zero != 0 ? 2 :
  a_zero != 0 ? 3 :
  same_ab != 0 ? 4 : 0;

fn mul_fast_kind(a_lit: int, b_lit: int, a_zero: int, b_zero: int, a_one: int, b_one: int, a_neg1: int) -> int =
  (a_lit != 0 && b_lit != 0) ? 1 :
  (a_zero != 0 || b_zero != 0) ? 2 :
  a_one != 0 ? 3 :
  b_one != 0 ? 4 :
  a_neg1 != 0 ? 5 : 0;

fn if_pushdown_ok(a_is_if: int, t_lit: int, f_lit: int, b_lit: int) -> int =
  (a_is_if != 0 && t_lit != 0 && f_lit != 0 && b_lit != 0) ? 1 : 0;

fn sub_lit_val(av: int, bv: int) -> int =
  av >= bv ? (av - bv) : 0;

fn mul_lit_val(av: int, bv: int) -> int =
  av * bv;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? affine_improves(a, b, c) :
  op == 1 ? sub_fast_kind(a, b, c, d, e) :
  op == 2 ? mul_fast_kind(a, b, c, d, e, f, g) :
  op == 3 ? if_pushdown_ok(a, b, c, d) :
  op == 4 ? sub_lit_val(a, b) :
  op == 5 ? mul_lit_val(a, b) : 0;
