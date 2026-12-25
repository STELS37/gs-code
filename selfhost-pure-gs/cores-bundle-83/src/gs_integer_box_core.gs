fn opt_min(has_a:int, a:int, b:int) -> int =
  (has_a == 0 || b < a) ? b : a;

fn opt_max(has_a:int, a:int, b:int) -> int =
  (has_a == 0 || b > a) ? b : a;

fn is_int_literal(type_is_int:int, op_is_lit:int, op_is_neg:int, arg0_is_lit:int) -> int =
  (type_is_int != 0 && (op_is_lit != 0 || (op_is_neg != 0 && arg0_is_lit != 0))) ? 1 : 0;

fn is_cmp_op(cmp_op:int) -> int =
  (cmp_op >= 1 && cmp_op <= 5) ? 1 : 0;

fn flip_cmp_op(cmp_op:int) -> int =
  cmp_op == 1 ? 3 :
  cmp_op == 2 ? 4 :
  cmp_op == 3 ? 1 :
  cmp_op == 4 ? 2 :
  cmp_op == 5 ? 5 : 0;

fn update_lo(has_lo:int, lo:int, cmp_op:int, k:int) -> int =
  cmp_op == 3 ? opt_max(has_lo, lo, k + 1) :
  (cmp_op == 4 || cmp_op == 5) ? opt_max(has_lo, lo, k) : lo;

fn update_hi(has_hi:int, hi:int, cmp_op:int, k:int) -> int =
  cmp_op == 1 ? opt_min(has_hi, hi, k - 1) :
  (cmp_op == 2 || cmp_op == 5) ? opt_min(has_hi, hi, k) : hi;

fn update_has_lo(has_lo:int, cmp_op:int) -> int =
  (has_lo != 0 || cmp_op == 3 || cmp_op == 4 || cmp_op == 5) ? 1 : 0;

fn update_has_hi(has_hi:int, cmp_op:int) -> int =
  (has_hi != 0 || cmp_op == 1 || cmp_op == 2 || cmp_op == 5) ? 1 : 0;

fn is_box_empty(has_lo:int, lo:int, has_hi:int, hi:int) -> int =
  (has_lo != 0 && has_hi != 0 && lo > hi) ? 1 : 0;

fn classify_conjunct_op(op_code:int, type_is_bool:int, val_is_true:int) -> int =
  op_code == 1 ? 1 :
  (op_code == 2 && type_is_bool != 0 && val_is_true != 0) ? 2 :
  op_code == 3 ? 3 : 0;

fn is_extractable_bound(a_is_var:int, k_ok:int, in_box:int) -> int =
  (a_is_var != 0 && k_ok != 0 && in_box != 0) ? 1 : 0;

fn should_flip_bound(a_is_var:int, k_ok:int) -> int =
  (a_is_var == 0 || k_ok == 0) ? 1 : 0;

fn is_complete_after(cur_complete:int, is_supported:int) -> int =
  (cur_complete != 0 && is_supported != 0) ? 1 : 0;

fn box_width_inclusive(has_lo:int, lo:int, has_hi:int, hi:int) -> int =
  (has_lo == 0 || has_hi == 0) ? (0 - 1) :
  lo > hi ? 0 : (hi - lo + 1);

fn apply_bound_and_check_empty(has_lo:int, lo:int, has_hi:int, hi:int, cmp_op:int, k:int) -> int =
  let nhl = update_has_lo(has_lo, cmp_op) in
  let nlo = update_lo(has_lo, lo, cmp_op, k) in
  let nhh = update_has_hi(has_hi, cmp_op) in
  let nhi = update_hi(has_hi, hi, cmp_op, k) in
  is_box_empty(nhl, nlo, nhh, nhi);

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? opt_min(s1, s2, s3) :
  s0 == 1 ? opt_max(s1, s2, s3) :
  s0 == 2 ? is_int_literal(s1, s2, s3, s4) :
  s0 == 3 ? is_cmp_op(s1) :
  s0 == 4 ? flip_cmp_op(s1) :
  s0 == 5 ? update_lo(s1, s2, s3, s4) :
  s0 == 6 ? update_hi(s1, s2, s3, s4) :
  s0 == 7 ? update_has_lo(s1, s2) :
  s0 == 8 ? update_has_hi(s1, s2) :
  s0 == 9 ? is_box_empty(s1, s2, s3, s4) :
  s0 == 10 ? classify_conjunct_op(s1, s2, s3) :
  s0 == 11 ? is_extractable_bound(s1, s2, s3) :
  s0 == 12 ? should_flip_bound(s1, s2) :
  s0 == 13 ? is_complete_after(s1, s2) :
  s0 == 14 ? box_width_inclusive(s1, s2, s3, s4) :
  s0 == 15 ? apply_bound_and_check_empty(s1, s2, s3, s4, s5, s6) :
  0 - 1;
