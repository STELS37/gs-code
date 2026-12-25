import std/math
fn app_main(balance:int, debit:int) -> int =
  let ok = debit <= balance ? 1 : 0 in
  ok == 1 ? std_max(balance - debit, 0) : (0 - 1);
