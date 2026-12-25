// Pure-GS zero-libc wallet ledger (replaces legacy python-wallet/*.py).
fn debit(balance:int, amount:int) -> int =
  (amount >= 0 && amount <= balance) ? (balance - amount) : -1;

fn preview(balance:int, amount:int) -> int = balance - amount;
