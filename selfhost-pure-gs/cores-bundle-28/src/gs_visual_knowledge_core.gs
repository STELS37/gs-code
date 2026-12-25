// Pure-GS visual knowledge anchor, operator, recipe, evidence, retry & donor ranking core
// Extracted from gs-code/src/native-visual-knowledge.mjs (15,116 B, 254 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: vk_is_anchor(anchor_id)
//   1: vk_op_arity(op_id)
//   2: vk_op_is_bool(op_id)
//   3: vk_op_is_int(op_id)
//   4: vk_recipe_valid(keys, schema_ok, gap_ok, kinds_len, rem_len, add_len, trig_eq)
//   5: vk_evidence_valid(cases, clean, active, outcome_code, removed, added)
//   6: vk_evidence_outcome(removed, added)
//   7: vk_retry_allowed(attempt)
//   8: vk_search_truncated(attempted, budget)
//   9: vk_donor_compare(reg_a, sup_a, rem_a, reg_b, sup_b, rem_b)
//  10: vk_learning_eligible(single_edit, status_obs_imp, active_repaired, recipes_len)
//  11: vk_suggestion_admitted(donor_support)

fn vk_is_anchor(anchor_id: int) -> int =
  (anchor_id >= 1 && anchor_id <= 9) ? 1 : 0;

fn vk_op_arity(op_id: int) -> int =
  (op_id >= 1 && op_id <= 6) ? 2 :
  ((op_id == 7) ? 1 : 0);

fn vk_op_is_bool(op_id: int) -> int =
  (op_id >= 1 && op_id <= 3) ? 1 : 0;

fn vk_op_is_int(op_id: int) -> int =
  (op_id >= 4 && op_id <= 7) ? 1 : 0;

fn vk_recipe_valid(keys: int, schema_ok: int, gap_ok: int, kinds_len: int, rem_len: int, add_len: int, trig_eq: int) -> int =
  (keys == 6 && schema_ok == 1 && gap_ok == 1 && kinds_len == 2 && (rem_len > 0 || add_len > 0) && trig_eq == 1) ? 1 : 0;

fn vk_evidence_outcome(removed: int, added: int) -> int =
  (added > 0) ? 2 :
  ((removed > 0) ? 1 : 0);

fn vk_evidence_valid(cases: int, clean: int, active: int, outcome_code: int, removed: int, added: int) -> int =
  (cases > 0 && clean <= cases && active <= cases && outcome_code == vk_evidence_outcome(removed, added)) ? 1 : 0;

fn vk_retry_allowed(attempt: int) -> int =
  (attempt < 16) ? 1 : 0;

fn vk_search_truncated(attempted: int, budget: int) -> int =
  (budget > 0) ? ((attempted >= budget) ? 1 : 0) :
  ((attempted >= 16) ? 1 : 0);

fn vk_donor_compare(reg_a: int, sup_a: int, rem_a: int, reg_b: int, sup_b: int, rem_b: int) -> int =
  (reg_a < reg_b) ? -1 :
  ((reg_a > reg_b) ? 1 :
  ((sup_a > sup_b) ? -1 :
  ((sup_a < sup_b) ? 1 :
  ((rem_a < rem_b) ? -1 :
  ((rem_a > rem_b) ? 1 : 0)))));

fn vk_learning_eligible(single_edit: int, status_obs_imp: int, active_repaired: int, recipes_len: int) -> int =
  (single_edit == 1 && status_obs_imp == 1 && active_repaired == 1 && recipes_len > 0) ? 1 : 0;

fn vk_suggestion_admitted(donor_support: int) -> int =
  (donor_support > 0) ? 1 : 0;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? vk_is_anchor(s1) :
  ((op == 1) ? vk_op_arity(s1) :
  ((op == 2) ? vk_op_is_bool(s1) :
  ((op == 3) ? vk_op_is_int(s1) :
  ((op == 4) ? vk_recipe_valid(s1, s2, s3, s4, s5, s6, s7) :
  ((op == 5) ? vk_evidence_valid(s1, s2, s3, s4, s5, s6) :
  ((op == 6) ? vk_evidence_outcome(s1, s2) :
  ((op == 7) ? vk_retry_allowed(s1) :
  ((op == 8) ? vk_search_truncated(s1, s2) :
  ((op == 9) ? vk_donor_compare(s1, s2, s3, s4, s5, s6) :
  ((op == 10) ? vk_learning_eligible(s1, s2, s3, s4) :
  ((op == 11) ? vk_suggestion_admitted(s1) : -1)))))))))));
