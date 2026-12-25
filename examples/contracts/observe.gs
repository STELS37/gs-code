// Pure-GS zero-libc wallet contract observer (replaces legacy observe.mjs).
fn wallet_debit(balance:int, amount:int) -> int =
  (amount >= 0 && amount <= balance) ? (balance - amount) : -1;

fn wallet_preview(balance:int, amount:int) -> int =
  (amount >= 0) ? (balance - amount) : -1;

fn observe_contract(balance:int, amount:int, op:int) -> int =
  op == 0 ? wallet_debit(balance, amount) : wallet_preview(balance, amount);
