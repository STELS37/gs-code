// Pure-GS deterministic core for integration/native-app/browser.mjs
// Batch 53 (legacy-convergence/b53)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn view_total(balance:int, savings:int) -> int =
  (balance >= 0 && savings >= 0) ? (balance + savings) : (0 - 1);

fn view_double_total(balance:int, savings:int) -> int =
  (balance >= 0 && savings >= 0) ? ((balance + savings) * 2) : (0 - 1);

fn view_available(balance:int, frozen:int) -> int =
  balance < 0 ? (0 - 1) : (frozen != 0 ? 0 : balance);

fn ledger_operation_count() -> int = 3;

fn is_open_ready(origin_match:int, op_count:int, expected_count:int, status_loaded:int) -> int =
  (origin_match != 0 && op_count == expected_count && status_loaded != 0) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5302 :
  s0 == 1 ? view_total(s1, s2) :
  s0 == 2 ? view_double_total(s1, s2) :
  s0 == 3 ? view_available(s1, s2) :
  s0 == 4 ? ledger_operation_count() :
  s0 == 5 ? is_open_ready(s1, s2, s3, s4) :
  0 - 1;
