fn classify_coeff(is_neg:int, mag:int, has_pos:int, has_neg:int) -> int =
  mag == 0 ? 0 :
  is_neg == 0 ? (mag == 1 ? (has_pos == 0 ? 1 : 3) : 3) :
  (mag == 1 ? (has_neg == 0 ? 2 : 3) : 3);
fn empty_row_action(has_pos:int, has_neg:int, b_is_neg:int) -> int =
  has_pos == 0 ? (has_neg == 0 ? (b_is_neg != 0 ? 2 : 1) : 0) : 0;
fn relax_edge(df:int, w:int, dt:int) -> int = df + w < dt ? 1 : 0;
fn relaxed_dist(df:int, w:int, dt:int) -> int = df + w < dt ? df + w : dt;
fn pass_done(last_set:int) -> int = last_set == 0 ? 1 : 0;
fn cycle_step_ok(has_pred:int, clen:int, verts:int) -> int =
  has_pred != 0 ? (clen < verts ? 1 : 0) : 0;
fn cycle_total_unsat(is_neg:int, mag:int) -> int =
  is_neg != 0 ? (mag > 0 ? 1 : 0) : 0;
fn cert_pivot_ok(certs:int, pivot:int, origin:int) -> int =
  certs == 0 ? 1 : (pivot != origin ? 1 : 0);
fn shift_potential(dv:int, dorig:int) -> int = dv >= dorig ? dv - dorig : 0;
fn charge_cost(bits:int) -> int =
  bits == 0 ? 1 :
  bits <= 64 ? 2 :
  bits <= 128 ? 3 :
  bits <= 192 ? 4 : 5;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? classify_coeff(a, b, c, d) :
  op == 1 ? empty_row_action(a, b, c) :
  op == 2 ? relax_edge(a, b, c) :
  op == 3 ? relaxed_dist(a, b, c) :
  op == 4 ? pass_done(a) :
  op == 5 ? cycle_step_ok(a, b, c) :
  op == 6 ? cycle_total_unsat(a, b) :
  op == 7 ? cert_pivot_ok(a, b, c) :
  op == 8 ? shift_potential(a, b) :
  op == 9 ? charge_cost(a) : 999;
