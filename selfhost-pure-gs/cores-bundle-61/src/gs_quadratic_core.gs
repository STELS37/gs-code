fn op_eval_quad(a:int, b:int, c:int, v:int) -> int =
  ((a * v) + b) * v + c;

fn op_disc_nonneg(a:int, b:int, c:int) -> int =
  ((b * b) >= (4 * a * c)) ? ((b * b) - (4 * a * c)) : 0;

fn op_disc_sign(a:int, b:int, c:int) -> int =
  ((b * b) >= (4 * a * c)) ? 1 : 0;

fn op_matrix_size(var_cnt:int) -> int =
  (var_cnt >= 1) ? (var_cnt + 1) : 0;

fn op_schur_entry(p:int, mij:int, mip:int, mpj:int) -> int =
  ((p * mij) >= (mip * mpj)) ? ((p * mij) - (mip * mpj)) : 0;

fn op_min_pair(left:int, right:int) -> int =
  (left < right) ? left : right;

fn op_pivot2(d0:int, d1:int) -> int =
  (d1 < d0) ? 1 : 0;

fn op_pivot3(d0:int, d1:int, d2:int) -> int =
  (d2 < ((d1 < d0) ? d1 : d0)) ? 2 : ((d1 < d0) ? 1 : 0);

fn op_pivot4(d0:int, d1:int, d2:int, d3:int) -> int =
  (d3 < ((d2 < ((d1 < d0) ? d1 : d0)) ? d2 : ((d1 < d0) ? d1 : d0))) ? 3 : op_pivot3(d0, d1, d2);

fn op_pivot_select(d0:int, d1:int, d2:int, d3:int, n:int) -> int =
  (n <= 1) ? 0 :
  (n == 2) ? op_pivot2(d0, d1) :
  (n == 3) ? op_pivot3(d0, d1, d2) : op_pivot4(d0, d1, d2, d3);

fn op_diag_action(diag_sign:int, has_offdiag:int) -> int =
  (diag_sign == 0) ? 0 :
  (diag_sign == 1) ? ((has_offdiag == 1) ? 0 : 1) : 2;

fn op_term_valid(powers_len:int, degree:int) -> int =
  (degree > 2) ? 0 :
  (powers_len == 0) ? 1 :
  (powers_len == 2) ? 1 :
  (powers_len == 4) ? 1 : 0;

fn op_interval_shape(a_sign:int, has_idx:int, d_nonneg:int, lo_gt_hi:int) -> int =
  (a_sign == 1) ? 0 :
  (has_idx == 0) ? 0 :
  (d_nonneg == 0) ? ((a_sign == 0) ? 2 : 1) :
  (lo_gt_hi == 1) ? ((a_sign == 0) ? 2 : 1) :
  ((a_sign == 0) ? 4 : 3);

fn op_isqrt_check(n:int, r:int) -> int =
  ((r * r) <= n) ? ((((r + 1) * (r + 1)) > n) ? 1 : 0) : 0;

fn dispatch_lo(op:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (op == 1) ? op_eval_quad(a, b, c, d) :
  (op == 2) ? op_disc_nonneg(a, b, c) :
  (op == 3) ? op_disc_sign(a, b, c) :
  (op == 4) ? op_matrix_size(a) :
  (op == 5) ? op_schur_entry(a, b, c, d) :
  (op == 6) ? op_min_pair(a, b) : 0;

fn dispatch_hi(op:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (op == 7) ? op_pivot_select(a, b, c, d, e) :
  (op == 8) ? op_diag_action(a, b) :
  (op == 9) ? op_term_valid(a, b) :
  (op == 10) ? op_interval_shape(a, b, c, d) :
  (op == 11) ? op_isqrt_check(a, b) : 0;

fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (op <= 6) ? dispatch_lo(op, a, b, c, d, e) : dispatch_hi(op, a, b, c, d, e);
