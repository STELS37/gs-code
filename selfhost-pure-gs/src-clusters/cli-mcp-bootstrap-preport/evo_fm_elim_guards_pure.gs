// Pure-GS extraction: src/evolution.mjs:11846-11945 (nativeAffineProduct Fourier-Motzkin elimination/isolation/order guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn fm_diff_kind(op_code: int) -> int =
  op_code == 0 ? 0 :
  (op_code == 1 ? 1 :
  (op_code == 2 ? 2 : 3));

fn fm_isolate_slope_action(has_form: int, shifted_ok: int, shifted_coeff_one: int, dep_has_v: int) -> int =
  has_form != 0 ? (dep_has_v != 0 ? 0 : 1) :
  ((shifted_ok != 0 && shifted_coeff_one != 0 && dep_has_v == 0) ? 2 : 0);

fn fm_elim_candidate_eligible(all_pos_unit: int, all_neg_unit: int, pairs: int, max_pairs: int) -> int =
  ((all_pos_unit != 0 || all_neg_unit != 0) && pairs <= max_pairs) ? 1 : 0;

fn fm_elim_tier(all_pos_unit: int, all_neg_unit: int) -> int =
  (all_pos_unit != 0 && all_neg_unit != 0) ? 0 : 1;

fn fm_elim_coeff_rank(max_coeff: int) -> int =
  max_coeff > 1000000 ? 1000000 : max_coeff;

fn fm_elim_try_count(top_tier: int, cand_len: int) -> int =
  top_tier == 0 ? 1 : (cand_len > 3 ? 3 : cand_len);

fn fm_elim_step_budget(i: int, order_budget: int) -> int =
  i == 0 ? 0 : (order_budget == 0 ? 1 : 2);

fn fm_elim_reduced_ok(reduced_len: int, max_constraints: int) -> int =
  reduced_len <= max_constraints ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? fm_diff_kind(a) :
  op == 1 ? fm_isolate_slope_action(a, b, c, d) :
  op == 2 ? fm_elim_candidate_eligible(a, b, c, d) :
  op == 3 ? fm_elim_tier(a, b) :
  op == 4 ? fm_elim_coeff_rank(a) :
  op == 5 ? fm_elim_try_count(a, b) :
  op == 6 ? fm_elim_step_budget(a, b) :
  op == 7 ? fm_elim_reduced_ok(a, b) : 0;
