// Pure-GS extraction: src/evolution.mjs:12446-12545 (ne tighten/anti-parallel promote/dioph loop guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn ne_tighten_gate(supported: int, infeasible: int, has_any_row: int, has_ne: int, has_ineq: int) -> int =
  (supported == 0 || infeasible != 0 || has_any_row == 0) ? 0 :
  ((has_ne != 0 && has_ineq != 0) ? 1 : 2);

fn antiparallel_check_ok(ineq_len: int, not_promoted: int, has_mates: int, j_gt_i: int) -> int =
  (ineq_len >= 2 && not_promoted != 0 && has_mates != 0 && j_gt_i != 0) ? 1 : 0;

fn antiparallel_sum_action(is_int: int, sv_neg: int, sv_zero: int, eq_infeas: int, eq_ok: int) -> int =
  is_int == 0 ? 0 :
  (sv_neg != 0 ? 1 :
  (sv_zero == 0 ? 0 :
  (eq_infeas != 0 ? 1 :
  (eq_ok != 0 ? 2 : 0))));

fn subst_in_row_has_coeff(coeff_nonzero: int) -> int =
  coeff_nonzero != 0 ? 1 : 0;

fn dioph_loop_ok(cur_eqs_len: int, dioph_ok: int, next_step: int, max_steps: int) -> int =
  (cur_eqs_len == 0 || dioph_ok == 0) ? 0 :
  (next_step > max_steps ? 2 : 1);

fn antiparallel_cleanup_ok(infeasible: int, promoted_size: int) -> int =
  infeasible != 0 ? 0 :
  (promoted_size != 0 ? 1 : 2);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? ne_tighten_gate(a, b, c, d, e) :
  op == 1 ? antiparallel_check_ok(a, b, c, d) :
  op == 2 ? antiparallel_sum_action(a, b, c, d, e) :
  op == 3 ? subst_in_row_has_coeff(a) :
  op == 4 ? dioph_loop_ok(a, b, c, d) :
  op == 5 ? antiparallel_cleanup_ok(a, b) : 0;
