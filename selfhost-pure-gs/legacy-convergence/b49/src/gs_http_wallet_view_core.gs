// Pure-GS deterministic core for examples/http-wallet/frontend/view.ts
// Batch 49 (legacy-convergence/b49)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn digit_count(n:int) -> int =
  n < 10 ? 1 :
  n < 100 ? 2 :
  n < 1000 ? 3 :
  n < 10000 ? 4 :
  n < 100000 ? 5 :
  n < 1000000 ? 6 :
  n < 10000000 ? 7 :
  n < 100000000 ? 8 :
  n < 1000000000 ? 9 :
  10;

fn render_balance_value(status:int, has_balance:int, balance:int) -> int =
  (status >= 200 && status <= 299 && has_balance != 0 && balance >= 0) ? balance : (0 - 1);

fn is_renderable(status:int, balance:int) -> int =
  (status >= 200 && status <= 299 && balance >= 0) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 4902 :
  s0 == 1 ? render_balance_value(s1, s2, s3) :
  s0 == 2 ? digit_count(s1) :
  s0 == 3 ? is_renderable(s1, s2) :
  0 - 1;
