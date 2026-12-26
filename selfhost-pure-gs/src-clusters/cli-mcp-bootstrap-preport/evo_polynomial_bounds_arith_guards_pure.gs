// evo_polynomial_bounds_arith_guards_pure.gs — src/evolution.mjs:18246-18345
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: retain_lower(has_prev, prev, has_der, der) -> 1/0
// mode 2: retain_upper(has_prev, prev, has_der, der) -> 1/0
// mode 3: square_lower(has_pos_lo, has_neg_hi) -> 1/0
// mode 4: prod_sign(pos_x, neg_x, pos_y, neg_y) -> 1..4 or 0
// mode 5: arith_fold(op, same_ab, x0, y0, x1, y1) -> 0=none, 1=b, 2=a, 3=zero (op: 1=add, 2=sub, 3=mul)
// mode 6: swap_order(op, a_id, b_id) -> 1/0
fn evo_ret_lo(hp: int, pv: int, hd: int, dr: int) -> int =
  hd != 0 && (hp == 0 || dr > pv) ? 1 : 0;

fn evo_ret_hi(hp: int, pv: int, hd: int, dr: int) -> int =
  hd != 0 && (hp == 0 || dr < pv) ? 1 : 0;

fn evo_sq_lo(pl: int, nh: int) -> int =
  pl != 0 || nh != 0 ? 1 : 0;

fn evo_prod_sgn(px: int, nx: int, py: int, ny: int) -> int =
  px != 0 && py != 0 ? 1
  : nx != 0 && ny != 0 ? 2
  : px != 0 && ny != 0 ? 3
  : nx != 0 && py != 0 ? 4
  : 0;

fn evo_afold(op: int, sab: int, x0: int, y0: int, x1: int, y1: int) -> int =
  op == 1 ? (x0 != 0 ? 1 : y0 != 0 ? 2 : 0)
  : op == 2 ? (sab != 0 ? 3 : y0 != 0 ? 2 : 0)
  : op == 3 ? (x0 != 0 || y0 != 0 ? 3 : x1 != 0 ? 1 : y1 != 0 ? 2 : 0)
  : 0;

fn evo_swap(op: int, aid: int, bid: int) -> int =
  op != 2 && aid > bid ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_ret_lo(a, b, c, d)
  : mode == 2 ? evo_ret_hi(a, b, c, d)
  : mode == 3 ? evo_sq_lo(a, b)
  : mode == 4 ? evo_prod_sgn(a, b, c, d)
  : mode == 5 ? evo_afold(a, b, c, d, e, f)
  : mode == 6 ? evo_swap(a, b, c)
  : 0;
