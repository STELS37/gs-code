// Pure-GS port of src/evolution.mjs:19546-19645 (W251)
// Vector scheduling temporaries, register budget, broadcast pinning & affine lower-bound guards

fn vector_temporaries(op_code: int) -> int =
  op_code == 1 ? 2 :
  op_code == 2 ? 2 :
  op_code == 3 ? 3 :
  0;

fn schedule_budget(masked: int, lanes: int, multi_carriers: int) -> int =
  ((masked != 0 && lanes == 8) ? 15 : 16) - (multi_carriers != 0 ? 1 : 0);

fn cost_better(has_found: int, cand_peak: int, budget: int, found_peak: int, cand_reused: int, found_reused: int) -> int =
  cand_peak > budget ? 0 :
  has_found == 0 ? 1 :
  cand_peak < found_peak ? 1 :
  (cand_peak == found_peak && cand_reused > found_reused) ? 1 :
  0;

fn pin_priority(op_class: int) -> int =
  op_class == 1 ? 4 :
  op_class == 2 ? 3 :
  2;

fn retain_broadcast_gate(has_rec: int, is_const_count: int, count_val: int, lanes: int) -> int =
  (has_rec != 0 || is_const_count == 0 || count_val > lanes) ? 1 : 0;

fn affine_lower_step(has_interval: int, coeff_neg: int, lo: int, hi: int) -> int =
  has_interval == 0 ? 9601 :
  coeff_neg != 0 ? hi :
  lo;

fn node_weight_min(temps: int, args_len: int) -> int =
  (1 + temps) > (args_len + temps) ? (1 + temps) : (args_len + temps);

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? vector_temporaries(a1) :
  op == 2 ? schedule_budget(a1, a2, a3) :
  op == 3 ? cost_better(a1, a2, a3, a4, a5, a6) :
  op == 4 ? pin_priority(a1) :
  op == 5 ? retain_broadcast_gate(a1, a2, a3, a4) :
  op == 6 ? affine_lower_step(a1, a2, a3, a4) :
  op == 7 ? node_weight_min(a1, a2) :
  9999;
