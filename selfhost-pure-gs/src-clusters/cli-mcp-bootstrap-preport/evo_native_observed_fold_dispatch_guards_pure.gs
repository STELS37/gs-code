fn block_sparse_repair_ok(has_repair: int, sparse_flag: int) -> int =
  (has_repair == 1 && sparse_flag == 1) ? 1 : 0;

fn block_reused_rows(count: int, visited: int) -> int =
  count >= visited ? (count - visited) : 0;

fn observed_fold_precheck_ok(incremental: int, observed_blocks: int, is_persistent: int, storage_len: int, is_bigint_seed: int) -> int =
  (incremental == 1 && observed_blocks == 1 && is_persistent == 1 && storage_len > 0 && is_bigint_seed == 1) ? 1 : 0;

fn observed_fold_typed_flag(param1_not_int: int, any_rest_non_basic: int) -> int =
  (param1_not_int == 1 || any_rest_non_basic == 1) ? 1 : 0;

fn observed_fold_plan_route(has_plan: int, has_keyed: int, has_typed_region: int) -> int =
  has_plan == 1 ? 1 : (has_keyed == 1 ? 2 : (has_typed_region == 1 ? 3 : 0));

fn observed_fold_affine_offset_kind(is_add_op: int, arg0_is_acc: int, arg1_is_acc: int) -> int =
  is_add_op == 0 ? 0 : (arg0_is_acc == 1 ? 1 : (arg1_is_acc == 1 ? 2 : 0));

fn observed_fold_ctx_kind(has_keyed: int, typed_region: int) -> int =
  (has_keyed == 1 || typed_region == 1) ? 1 : 0;

fn observed_fold_quote_eligible(retain_evidence: int, scope_budget: int, input_len: int, has_binding: int, has_ns_id: int) -> int =
  (retain_evidence == 1 && scope_budget > 0 && input_len > 0 && has_binding == 1 && has_ns_id == 1) ? 1 : 0;

fn evo_native_observed_fold_dispatch_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  op == 1 ? block_sparse_repair_ok(a, b) :
  op == 2 ? block_reused_rows(a, b) :
  op == 3 ? observed_fold_precheck_ok(a, b, c, d, e) :
  op == 4 ? observed_fold_typed_flag(a, b) :
  op == 5 ? observed_fold_plan_route(a, b, c) :
  op == 6 ? observed_fold_affine_offset_kind(a, b, c) :
  op == 7 ? observed_fold_ctx_kind(a, b) :
  op == 8 ? observed_fold_quote_eligible(a, b, c, d, e) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  evo_native_observed_fold_dispatch_dispatch(op, a, b, c, d, e, f, g);
