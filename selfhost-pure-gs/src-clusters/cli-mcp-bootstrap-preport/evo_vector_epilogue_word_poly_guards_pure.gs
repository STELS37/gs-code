fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn tail_mask_mode(lanes: int, masked: int, is_index: int) -> int =
  (is_bool(masked) == 0 || is_bool(is_index) == 0) ? 0 :
  (lanes != 8 && lanes != 16) ? 0 :
  (masked == 0) ? ((lanes == 16 && is_index == 1) ? 4 : 3) :
  (lanes == 8) ? 1 : 2;

fn recurrence_clock_init(has_rec: int, carrier_count: int) -> int =
  (is_bool(has_rec) == 0 || carrier_count < 0) ? 0 :
  (has_rec == 0) ? 0 :
  (carrier_count > 0) ? 1 : 2;

fn carrier_transfer_mode(carrier_count: int, dst_eq_src: int) -> int =
  (carrier_count < 0 || is_bool(dst_eq_src) == 0) ? 0 :
  (carrier_count == 0) ? 0 :
  (carrier_count == 1) ? ((dst_eq_src == 1) ? 1 : 2) : 3;

fn epilogue_cleanup_flags(lanes: int, masked: int, has_cmp: int, has_index: int) -> int =
  ((lanes != 8 && lanes != 16) || is_bool(masked) == 0 || is_bool(has_cmp) == 0 || is_bool(has_index) == 0) ? 0 :
  (((lanes == 16 && masked == 1) ? 1 : 0) +
   ((lanes == 16 && has_cmp == 1) ? 2 : 0) +
   ((lanes == 16) ? 4 : 0) +
   ((has_index == 1 || (masked == 1 && lanes == 8)) ? 8 : 0));

fn word_poly_node_class(is_state: int, is_round: int, is_const: int, uses_state: int, uses_round: int, is_arith: int) -> int =
  (is_bool(is_state) == 0 || is_bool(is_round) == 0 || is_bool(is_const) == 0 ||
   is_bool(uses_state) == 0 || is_bool(uses_round) == 0 || is_bool(is_arith) == 0) ? 0 :
  (is_state == 1) ? 1 :
  (is_round == 1) ? 2 :
  (is_const == 1) ? 3 :
  (uses_state == 0 && uses_round == 0) ? 4 :
  (is_arith == 1) ? 5 : 0;

fn dying_reg_reuse(is_pinned: int, remaining_eq_uses: int, has_dying: int) -> int =
  (is_bool(is_pinned) == 0 || is_bool(remaining_eq_uses) == 0 || is_bool(has_dying) == 0) ? 0 :
  (is_pinned == 1) ? 0 :
  (has_dying == 1 && remaining_eq_uses == 1) ? 1 : 2;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 25501) ? (
    (op == 0) ? tail_mask_mode(a1, a2, a3) :
    (op == 1) ? recurrence_clock_init(a1, a2) :
    (op == 2) ? carrier_transfer_mode(a1, a2) :
    (op == 3) ? epilogue_cleanup_flags(a1, a2, a3, a4) :
    (op == 4) ? word_poly_node_class(a1, a2, a3, a4, a5, a6) :
    (op == 5) ? dying_reg_reuse(a1, a2, a3) : 0
  ) : 0;
