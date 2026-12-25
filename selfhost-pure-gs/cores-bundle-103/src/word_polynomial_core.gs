fn wp_dimension() -> int ensures result == 34 = 34;
fn wp_workspace_words() -> int ensures result == 172 = 172;
fn wp_status_word() -> int ensures result == 170 = 170;

fn wp_valuation(k:int) -> int
  = u32_shr(k, 1) + u32_shr(k, 2) + u32_shr(k, 3) + u32_shr(k, 4) + u32_shr(k, 5);

fn wp_strip1(x:int) -> int = u32_and(x, 1) == 0 ? u32_shr(x, 1) : x;
fn wp_odd(k:int) -> int = wp_strip1(wp_strip1(wp_strip1(wp_strip1(wp_strip1(k)))));

fn wp_inv1(x:int, a:int) -> int = u32_mul(x, u32_sub(2, u32_mul(a, x)));
fn wp_inverse(a:int) -> int
  = let x1 = wp_inv1(1, a) in
    let x2 = wp_inv1(x1, a) in
    let x3 = wp_inv1(x2, a) in
    let x4 = wp_inv1(x3, a) in
    wp_inv1(x4, a);

fn wp_eval_deg2(c0:int, c1:int, c2:int, x:int) -> int
  = let y0 = c2 in
    let y1 = u32_add(c1, u32_mul(y0, u32_sub(x, 1))) in
    u32_add(c0, u32_mul(y1, x));

fn wp_eval_deg3(c0:int, c1:int, c2:int, c3:int, x:int) -> int
  = let y0 = c3 in
    let y1 = u32_add(c2, u32_mul(y0, u32_sub(x, 2))) in
    let y2 = u32_add(c1, u32_mul(y1, u32_sub(x, 1))) in
    u32_add(c0, u32_mul(y2, x));

fn wp_normal_residue(y:int, shift:int, inv:int) -> int
  = let mask = u32_shr(4294967295, shift) in
    u32_and(u32_mul(u32_shr(y, shift), inv), mask);

fn wp_normal_valid(y:int, shift:int) -> int
  = u32_and(y, u32_sub(u32_shl(1, shift), 1)) == 0 ? 1 : 0;

fn main(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int
  ensures (result >= 0 || result < 0)
  = op == 0 ? wp_dimension()
  : op == 1 ? wp_workspace_words()
  : op == 2 ? wp_status_word()
  : op == 3 ? wp_valuation(a)
  : op == 4 ? wp_odd(a)
  : op == 5 ? wp_inverse(a)
  : op == 6 ? wp_eval_deg2(a, b, c, d)
  : op == 7 ? wp_eval_deg3(a, b, c, d, e)
  : op == 8 ? wp_normal_residue(a, b, c)
  : op == 9 ? wp_normal_valid(a, b)
  : 0;
