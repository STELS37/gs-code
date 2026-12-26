// Pure-GS equivalent of wallet transfer (replaces legacy transfer.ts)
fn debit(balance: int, amount: int) -> int =
  (amount < 0 || amount > balance) ? -1 : (balance - amount);

fn transfer(balance: int, amount: int) -> int =
  debit(balance, amount);
