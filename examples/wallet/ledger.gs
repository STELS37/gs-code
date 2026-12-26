// Pure-GS equivalent of wallet ledger debit (replaces legacy ledger.ts)
fn debit(balance: int, amount: int) -> int =
  (amount < 0 || amount > balance) ? -1 : (balance - amount);
