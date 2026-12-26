// Pure-GS extraction: src/evolution.mjs:11246-11345 (observedChoiceResult tail, exactStructuralResult, dependentDisjunctionBranches, nativeConstructiveResults guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn cascade_eligible(pairwise_disjoint: int, all_satisfied: int) -> int =
  (pairwise_disjoint != 0 && all_satisfied != 0) ? 1 : 0;

fn fallback_wrap_kind(has_body: int, valid_is_false: int) -> int =
  has_body != 0 ? 0 : (valid_is_false != 0 ? 1 : 2);

fn exact_struct_type_ok(is_seq: int, is_choice: int) -> int =
  (is_seq != 0 || is_choice != 0) ? 1 : 0;

fn exact_struct_clause_apply(is_contract: int, exact_type_eq: int) -> int =
  (is_contract == 0 && exact_type_eq != 0) ? 1 : 0;

fn flatten_or_valid(arm_count: int) -> int =
  (arm_count >= 2 && arm_count <= 8) ? 1 : 0;

fn disj_row_split_ok(is_contract: int, op_is_or: int, arms_valid: int, all_deps: int) -> int =
  (is_contract == 0 && op_is_or != 0 && arms_valid != 0 && all_deps != 0) ? 1 : 0;

fn constructive_assumption_row(is_contract: int, guard_is_true: int, has_preds_array: int) -> int =
  (is_contract != 0 && guard_is_true != 0 && has_preds_array != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? cascade_eligible(a, b) :
  op == 1 ? fallback_wrap_kind(a, b) :
  op == 2 ? exact_struct_type_ok(a, b) :
  op == 3 ? exact_struct_clause_apply(a, b) :
  op == 4 ? flatten_or_valid(a) :
  op == 5 ? disj_row_split_ok(a, b, c, d) :
  op == 6 ? constructive_assumption_row(a, b, c) : 0;
