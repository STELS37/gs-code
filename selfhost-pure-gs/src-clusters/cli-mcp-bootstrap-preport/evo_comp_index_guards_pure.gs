// Pure-GS extraction: src/evolution.mjs:8946-9045 (encode symmetry & nativeComputationIndex cache guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn sym_op_mode(op_code: int) -> int =
  op_code == 1 ? 1 :
  (op_code == 2 ? 2 :
  (op_code == 3 ? 3 : 0));

fn encode_tick_cost(left_len: int, right_len: int) -> int =
  (left_len + right_len + 63) / 64;

fn args_reverse_needed(left_gt_right: int) -> int =
  left_gt_right != 0 ? 1 : 0;

fn non_prod_ops(operations: int, products: int, calls: int) -> int =
  operations >= products + calls ? operations - products - calls : 0;

fn index_total_ok(has_cur: int, is_total: int, all_deps_ok: int) -> int =
  has_cur != 0 ? 0 : ((is_total != 0 && all_deps_ok != 0) ? 1 : 0);

fn summary_cache_reuse(has_entry: int, dep_mismatch: int) -> int =
  (has_entry != 0 && dep_mismatch == 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? sym_op_mode(a) :
  op == 1 ? encode_tick_cost(a, b) :
  op == 2 ? args_reverse_needed(a) :
  op == 3 ? non_prod_ops(a, b, c) :
  op == 4 ? index_total_ok(a, b, c) :
  op == 5 ? summary_cache_reuse(a, b) :
  99;
