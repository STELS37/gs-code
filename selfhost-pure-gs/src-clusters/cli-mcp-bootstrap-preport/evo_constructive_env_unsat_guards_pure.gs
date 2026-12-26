// Pure-GS extraction: src/evolution.mjs:13646-13745 (affine env capacity, flip & UNSAT guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn aff_env_capacity_ok(aff_size: int, max_env: int) -> int =
  aff_size < (max_env * 4) ? 1 : 0;

fn flip_cmp_op(cmp_op: int) -> int =
  cmp_op == 0 ? 4 :
  cmp_op == 1 ? 5 :
  cmp_op == 4 ? 0 :
  cmp_op == 5 ? 1 :
  cmp_op == 2 ? 2 :
  cmp_op == 3 ? 3 : 0;

fn aff_bound_unsat(has_neg: int, lo_pos: int, lo_neg: int) -> int =
  (has_neg != 0 && (lo_pos + lo_neg) > 0) ? 1 : 0;

fn eq_norm_unsat(has_norm: int) -> int =
  has_norm == 0 ? 1 : 0;

fn diff_const_unsat(terms_size: int, cmp_res: int) -> int =
  (terms_size == 0 && cmp_res == 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? aff_env_capacity_ok(a, b) :
  op == 1 ? flip_cmp_op(a) :
  op == 2 ? aff_bound_unsat(a, b, c) :
  op == 3 ? eq_norm_unsat(a) :
  op == 4 ? diff_const_unsat(a, b) : 0;
