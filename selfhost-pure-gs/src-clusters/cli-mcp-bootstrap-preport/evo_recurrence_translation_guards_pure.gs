// Pure-GS port of src/evolution.mjs:19246-19345 (W248)
// Recurrence interchange, closed-form translation, affine coupling & const-fold guards

fn recurrence_loop_gate(loop_fusion: int, all_inv: int, top: int, phases_len: int, has_rec: int, has_ckey: int, is_const_c: int) -> int =
  (loop_fusion == 0 || all_inv == 0) ? 9101 :
  (top != 0 && phases_len == 0 && has_rec == 0 && has_ckey != 0 && (is_const_c == 0 || is_const_c == 2)) ? 20 :
  (is_const_c == 1 || is_const_c == 2) ? 10 :
  9102;

fn vector_output_gate(count: int, phases_len: int, outputs_len: int, has_rec: int, is_iter_owner: int) -> int =
  (count == 0 || phases_len == 0 || outputs_len == 0) ? 9201 :
  (phases_len > 1 || has_rec != 0 || is_iter_owner != 0) ? 1 :
  9202;

fn translation_pick(op_code: int, match_a0: int, match_a1: int) -> int =
  match_a0 != 0 ? 21 :
  (op_code != 2 && match_a1 != 0) ? 22 :
  0;

fn translation_classify(same_id: int, op_code: int, match_a0: int, match_a1: int, uses_state_d: int, uses_round_d: int) -> int =
  same_id != 0 ? 10 :
  (op_code < 1 || op_code > 3) ? 9301 :
  translation_pick(op_code, match_a0, match_a1) == 0 ? 9302 :
  (uses_state_d != 0 || uses_round_d != 0) ? 9303 :
  translation_pick(op_code, match_a0, match_a1);

fn closed_form_budget(carriers_len: int, all_laws_ok: int, nodes_len: int, outputs_ok: int) -> int =
  carriers_len <= 0 ? 9401 :
  all_laws_ok == 0 ? 9402 :
  (nodes_len + 5 * carriers_len + 4) >= 256 ? 9403 :
  outputs_ok == 0 ? 9404 :
  1;

fn affine_coupled_gate(has_affine: int, coupled: int, has_matrix: int, is_const_r: int, mat_width: int, moments_ok: int) -> int =
  has_affine == 0 ? 9501 :
  (coupled != 0 && (has_matrix == 0 || (is_const_r == 0 && mat_width > 4))) ? 9502 :
  moments_ok == 0 ? 9503 :
  1;

fn const_fold_step(op_code: int, has_a: int, val_a: int, has_b: int, val_b: int) -> int =
  op_code == 1 ? (
    (has_a != 0 && val_a == 0) ? 100 :
    (has_b != 0 && val_b == 0) ? 101 :
    (has_a != 0 && has_b != 0) ? (200 + val_a + val_b) :
    1
  ) :
  op_code == 2 ? (
    ((has_a != 0 && val_a == 0) || (has_b != 0 && val_b == 0)) ? 102 :
    (has_a != 0 && val_a == 1) ? 100 :
    (has_b != 0 && val_b == 1) ? 101 :
    (has_a != 0 && has_b != 0) ? (300 + val_a * val_b) :
    2
  ) :
  9601;

fn power_parity_mode(n: int) -> int =
  n <= 0 ? 9701 :
  n == 1 ? 1 :
  (n - (n / 2) * 2) == 0 ? 2 :
  3;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? recurrence_loop_gate(a1, a2, a3, a4, a5, a6, a7) :
  op == 2 ? vector_output_gate(a1, a2, a3, a4, a5) :
  op == 3 ? translation_classify(a1, a2, a3, a4, a5, a6) :
  op == 4 ? closed_form_budget(a1, a2, a3, a4) :
  op == 5 ? affine_coupled_gate(a1, a2, a3, a4, a5, a6) :
  op == 6 ? const_fold_step(a1, a2, a3, a4, a5) :
  op == 7 ? power_parity_mode(a1) :
  9999;
