// Pure-GS equivalent of wallet preview (replaces legacy view.ts)
fn debit(balance: int, amount: int) -> int =
  (amount < 0 || amount > balance) ? -1 : (balance - amount);

fn transfer(balance: int, amount: int) -> int =
  debit(balance, amount);

fn preview(balance: int, amount: int) -> int =
  transfer(balance, amount);
