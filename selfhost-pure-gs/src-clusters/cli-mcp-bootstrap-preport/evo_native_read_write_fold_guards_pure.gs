fn read_whole_valid(changed_non_null: int, changed_len: int) -> int =
  (changed_non_null == 1 && changed_len == 0) ? 1 : 0;

fn read_non_repair_valid(length_changed: int, affected: int, is_exact: int) -> int =
  (length_changed == 0 && affected == 0) ? 1 : (is_exact == 1 ? 2 : 0);

fn read_outcome(valid: int, mask_non_zero: int) -> int =
  valid == 0 ? 0 : (mask_non_zero == 1 ? 2 : 1);

fn write_cost(facts_size: int, val_bytes: int, has_children: int, extra_bytes: int, prefix_len: int, payload_bytes: int) -> int =
  96 + 64 * facts_size + val_bytes + (has_children == 1 ? 64 : 0) + extra_bytes + 2 * prefix_len + 192 + payload_bytes;

fn write_retention_action(cost_initial: int, cost_stripped: int, cost_cov_only: int, limit: int, has_rows: int) -> int =
  cost_initial <= limit ? 1 :
  (has_rows == 1 && cost_stripped <= limit) ? 2 :
  cost_cov_only <= limit ? 3 : 0;

fn fold_context_enabled(single_snapshot: int, has_pull: int, retain_evidence: int, scope_budget: int) -> int =
  (single_snapshot == 0 && (has_pull == 0 || retain_evidence == 1) && scope_budget > 0) ? 1 : 0;

fn fold_kernel_compiled(is_affine: int, has_offset: int, is_unit_mul: int, has_mul: int, has_transition: int) -> int =
  is_affine == 1 ? ((has_offset == 1 && (is_unit_mul == 1 || has_mul == 1)) ? 1 : 0) :
  (has_transition == 1 ? 1 : 0);

fn fold_open_detailed(has_context: int, is_unit_mul: int, count: int) -> int =
  (has_context == 1 && is_unit_mul == 1 && count <= 256) ? 1 : 0;

fn evo_native_read_write_fold_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  op == 1 ? read_whole_valid(a, b) :
  op == 2 ? read_non_repair_valid(a, b, c) :
  op == 3 ? read_outcome(a, b) :
  op == 4 ? write_cost(a, b, c, d, e, f) :
  op == 5 ? write_retention_action(a, b, c, d, e) :
  op == 6 ? fold_context_enabled(a, b, c, d) :
  op == 7 ? fold_kernel_compiled(a, b, c, d, e) :
  op == 8 ? fold_open_detailed(a, b, c) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  evo_native_read_write_fold_dispatch(op, a, b, c, d, e, f, g);
