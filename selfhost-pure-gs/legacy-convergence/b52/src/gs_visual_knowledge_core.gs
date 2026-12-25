// Pure-GS deterministic core for integration/native-app/visual-knowledge.mjs
// Batch 52 (legacy-convergence/b52)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn ratio_3_to_2_eq(first_w:int, second_w:int) -> int =
  (first_w > 0 && second_w > 0 && 3 * first_w == 2 * second_w) ? 1 : 0;

fn horizontal_pair_ok(first_left:int, first_right:int, second_left:int, second_right:int, frame_w:int, gap:int) -> int =
  (first_left == 0 && second_left == first_right + gap && second_right == frame_w && first_right > first_left && second_right > second_left) ? 1 : 0;

fn stock_receive(stock:int, qty:int) -> int =
  (stock >= 0 && qty >= 0) ? (stock + qty) : (0 - 1);

fn stock_dispatch(stock:int, qty:int) -> int =
  (stock >= 0 && qty >= 0 && qty <= stock) ? (stock - qty) : (0 - 1);

fn warehouse_widths_ok(zeta_w:int, alpha_w:int, qty_w:int) -> int =
  (zeta_w >= 400 && alpha_w >= 400 && qty_w >= 100) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5201 :
  s0 == 1 ? ratio_3_to_2_eq(s1, s2) :
  s0 == 2 ? horizontal_pair_ok(s1, s2, s3, s4, s5, s6) :
  s0 == 3 ? stock_receive(s1, s2) :
  s0 == 4 ? stock_dispatch(s1, s2) :
  s0 == 5 ? warehouse_widths_ok(s1, s2, s3) :
  0 - 1;
