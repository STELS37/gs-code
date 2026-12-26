// Pure-GS extraction: src/evolution.mjs:13846-13945 (simplifyNativeExpression + mapNativeExpressionGraph guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn dag_visit_action(has_val: int, reuse_hit: int, ready: int, is_active: int) -> int =
  has_val == 1 ? 1 :
  reuse_hit == 1 ? 2 :
  ready == 1 ? 3 :
  is_active == 1 ? 9 : 4;

fn record_shape_ok(is_obj: int, is_arr: int, key_len: int, exp_len: int, all_own: int) -> int =
  (is_obj == 1 && is_arr == 0 && key_len == exp_len && all_own == 1) ? 1 : 0;

fn simplify_pass_gate(has_root: int, has_assumptions: int) -> int =
  has_root == 0 ? 0 :
  has_assumptions == 1 ? 2 : 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? dag_visit_action(a, b, c, d) :
  op == 1 ? record_shape_ok(a, b, c, d, e) :
  op == 2 ? simplify_pass_gate(a, b) : 9;
