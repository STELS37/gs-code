// Pure-GS extraction: src/evolution.mjs:9746-9845 (predicate isolation & scaled witness guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn pred_skip_action(visited: int, is_and: int, is_true: int) -> int =
  visited != 0 ? 1 : (is_and != 0 ? 2 : (is_true != 0 ? 3 : 0));

fn bound_is_novel(is_exact: int, has_direct_var: int) -> int =
  (is_exact == 0 || has_direct_var == 0) ? 1 : 0;

fn scaled_cmp_eligible(is_cmp_op: int, args_len: int, all_int: int) -> int =
  (is_cmp_op != 0 && args_len == 2 && all_int != 0) ? 1 : 0;

fn scaled_cmp_route(cmp_code: int) -> int =
  cmp_code == 0 ? 1 : (cmp_code == 1 ? 2 : (cmp_code == 2 ? 3 : 4));

fn scaled_coeff_bound_dir(has_coeff: int, coeff_pos: int) -> int =
  has_coeff == 0 ? 0 : (coeff_pos != 0 ? 1 : 2);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? pred_skip_action(a, b, c) :
  op == 1 ? bound_is_novel(a, b) :
  op == 2 ? scaled_cmp_eligible(a, b, c) :
  op == 3 ? scaled_cmp_route(a) :
  op == 4 ? scaled_coeff_bound_dir(a, b) :
  99;
