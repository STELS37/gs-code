// Pure-GS deterministic core for examples/http-wallet/frontend/api.ts
// Batch 49 (legacy-convergence/b49)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn is_http_ok(status:int) -> int =
  (status >= 200 && status <= 299) ? 1 : 0;

fn is_valid_balance(balance:int) -> int =
  balance >= 0 ? 1 : 0;

fn load_balance_outcome(status:int, has_balance:int, balance:int) -> int =
  (status < 200 || status > 299) ? (0 - 1) :
  has_balance == 0 ? (0 - 2) :
  balance;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 4901 :
  s0 == 1 ? is_http_ok(s1) :
  s0 == 2 ? is_valid_balance(s1) :
  s0 == 3 ? load_balance_outcome(s1, s2, s3) :
  0 - 1;
