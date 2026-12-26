// Pure-GS extraction: src/evolution.mjs:12346-12445 (extractAffine/reduceNeRow/tightenWithNe/pred dispatch guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn extract_affine_form_ok(has_coeff: int, dep_has_v: int) -> int =
  (has_coeff != 0 && dep_has_v == 0) ? 1 : 0;

fn ne_empty_status(rhs_is_int: int, rhs_zero: int) -> int =
  (rhs_is_int != 0 && rhs_zero != 0) ? 1 : 0;

fn ne_gcd_action(g_gt_one: int, div_infeas: int, div_ok: int) -> int =
  g_gt_one == 0 ? 0 :
  (div_infeas != 0 ? 1 :
  (div_ok != 0 ? 2 : 0));

fn tighten_pass_ok(pass_idx: int, ne_len: int, ineq_len: int) -> int =
  (pass_idx < 4 && ne_len != 0 && ineq_len != 0) ? 1 : 0;

fn tighten_match_action(sig_pos: int, sig_neg: int, zero_check: int) -> int =
  ((sig_pos != 0 || sig_neg != 0) && zero_check != 0) ? 1 : 0;

fn pred_dispatch_status(supp_op: int, args_len: int, all_int: int, refl_same: int, ne_same: int) -> int =
  (supp_op == 0 || args_len != 2 || all_int == 0) ? 0 :
  (refl_same != 0 ? 1 :
  (ne_same != 0 ? 2 : 3));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? extract_affine_form_ok(a, b) :
  op == 1 ? ne_empty_status(a, b) :
  op == 2 ? ne_gcd_action(a, b, c) :
  op == 3 ? tighten_pass_ok(a, b, c) :
  op == 4 ? tighten_match_action(a, b, c) :
  op == 5 ? pred_dispatch_status(a, b, c, d, e) : 0;
